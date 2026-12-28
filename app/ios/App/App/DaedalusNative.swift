import UIKit
import WebKit
import CoreMotion
import CoreHaptics
import Capacitor

// The game's native helper. Called from shim/native.js; the game itself never knows it is in an app.
//   tiltStart / tiltStop   CoreMotion attitude -> window.__dTilt(beta, gamma), the same numbers Safari gives (degrees)
//   haptic {kind, k}       knock (wall, landing), rim (tipping over a hole edge), drop (fell in a hole), win (finish hole)
//   roll {k, mat}          optional rolling texture (Core Haptics continuous), k 0..1, 0 stops it
//   saveSet / saveRemove   mirror of the page's localStorage, one file per key in Application Support (backed up by iCloud)
// The screen never dims while the app is open: tilting does not touch the screen.
@objc(DaedalusNative)
public class DaedalusNative: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DaedalusNative"
    public let jsName = "DaedalusNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "tiltStart", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "tiltStop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "roll", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveSet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveRemove", returnType: CAPPluginReturnPromise)
    ]

    // Safari sends orientation 60 times a second; same here so the feel matches the web build robert tuned.
    static let tiltHz = 60.0
    private let motion = CMMotionManager()
    private var tiltWanted = false

    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private let note = UINotificationFeedbackGenerator()
    private var engine: CHHapticEngine?
    private var rollPlayer: CHHapticAdvancedPatternPlayer?

    override public func load() {
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = true
            [self.light, self.medium, self.rigid, self.soft].forEach { $0.prepare() }
        }
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(appPaused), name: UIApplication.willResignActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appResumed), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc private func appPaused() {
        motion.stopDeviceMotionUpdates()
        stopRoll()
        UIApplication.shared.isIdleTimerDisabled = false
    }

    @objc private func appResumed() {
        UIApplication.shared.isIdleTimerDisabled = true
        if tiltWanted { startMotion() }
    }

    // MARK: tilt

    @objc func tiltStart(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.tiltWanted = true
            self.startMotion()
            call.resolve(["available": self.motion.isDeviceMotionAvailable])
        }
    }

    @objc func tiltStop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.tiltWanted = false
            self.motion.stopDeviceMotionUpdates()
            call.resolve()
        }
    }

    private func startMotion() {
        guard motion.isDeviceMotionAvailable, !motion.isDeviceMotionActive else { return }
        motion.deviceMotionUpdateInterval = 1.0 / DaedalusNative.tiltHz
        // xArbitraryZVertical: gravity-referenced pitch and roll, no compass needed (WebKit uses attitude the same way)
        motion.startDeviceMotionUpdates(using: .xArbitraryZVertical, to: .main) { [weak self] data, _ in
            guard let self = self, let a = data?.attitude, let web = self.bridge?.webView else { return }
            let beta = a.pitch * 180 / Double.pi, gamma = a.roll * 180 / Double.pi
            web.evaluateJavaScript(String(format: "window.__dTilt&&__dTilt(%.3f,%.3f)", beta, gamma), completionHandler: nil)
        }
    }

    // MARK: haptics

    @objc func haptic(_ call: CAPPluginCall) {
        let kind = call.getString("kind", "knock")
        let k = CGFloat(max(0, min(1, call.getDouble("k", 0.5))))
        DispatchQueue.main.async {
            switch kind {
            case "rim":
                self.light.impactOccurred(intensity: 0.25 + 0.5 * k)
            case "drop":
                self.soft.impactOccurred(intensity: 1)
            case "win":
                self.note.notificationOccurred(.success)
            default: // knock: bronze on wood, as hard as the hit
                if k > 0.6 { self.rigid.impactOccurred(intensity: k) } else { self.medium.impactOccurred(intensity: 0.3 + k) }
            }
            call.resolve()
        }
    }

    @objc func roll(_ call: CAPPluginCall) {
        let k = Float(max(0, min(1, call.getDouble("k", 0))))
        let mat = call.getString("mat", "birch")
        DispatchQueue.main.async {
            if k <= 0.01 { self.stopRoll() } else { self.setRoll(k, mat: mat) }
            call.resolve()
        }
    }

    private func setRoll(_ k: Float, mat: String) {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        // grain of the ground under the ball: sand and snow feel finer, mud duller, wood in between
        let grain: [String: Float] = ["sand": 0.7, "snow": 0.45, "mud": 0.1, "maple": 0.4, "oak": 0.3]
        let sharp: Float = grain[mat] ?? 0.35
        do {
            if engine == nil {
                let e = try CHHapticEngine()
                e.isAutoShutdownEnabled = true
                e.resetHandler = { [weak self] in self?.rollPlayer = nil; try? self?.engine?.start() }
                e.stoppedHandler = { [weak self] _ in self?.rollPlayer = nil }
                try e.start()
                engine = e
            }
            if rollPlayer == nil, let e = engine {
                let ev = CHHapticEvent(eventType: .hapticContinuous, parameters: [
                    CHHapticEventParameter(parameterID: .hapticIntensity, value: 1),
                    CHHapticEventParameter(parameterID: .hapticSharpness, value: sharp)
                ], relativeTime: 0, duration: 30)
                let p = try e.makeAdvancedPlayer(with: CHHapticPattern(events: [ev], parameters: []))
                p.loopEnabled = true
                try p.start(atTime: CHHapticTimeImmediate)
                rollPlayer = p
            }
            try rollPlayer?.sendParameters([
                CHHapticDynamicParameter(parameterID: .hapticIntensityControl, value: k, relativeTime: 0),
                CHHapticDynamicParameter(parameterID: .hapticSharpnessControl, value: sharp - 0.35, relativeTime: 0)
            ], atTime: CHHapticTimeImmediate)
        } catch {
            rollPlayer = nil
        }
    }

    private func stopRoll() {
        try? rollPlayer?.stop(atTime: CHHapticTimeImmediate)
        rollPlayer = nil
    }

    // MARK: saves

    @objc func saveSet(_ call: CAPPluginCall) {
        guard let key = call.getString("key"), let value = call.getString("value") else { call.reject("key and value needed"); return }
        SaveStore.shared.set(key, value)
        call.resolve()
    }

    @objc func saveRemove(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { call.reject("key needed"); return }
        SaveStore.shared.remove(key)
        call.resolve()
    }
}

// One file per localStorage key, in Application Support/saves. Plain files: they survive iOS clearing web data,
// go into the phone's iCloud backup, and can grow (the ball's skin will be saved here later).
final class SaveStore {
    static let shared = SaveStore()
    private let dir: URL
    private let queue = DispatchQueue(label: "daedalus.saves")

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        dir = base.appendingPathComponent("saves", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    }

    private func file(_ key: String) -> URL {
        let safe = key.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "key"
        return dir.appendingPathComponent(safe + ".txt")
    }

    func set(_ key: String, _ value: String) {
        queue.async { try? value.write(to: self.file(key), atomically: true, encoding: .utf8) }
    }

    func remove(_ key: String) {
        queue.async { try? FileManager.default.removeItem(at: self.file(key)) }
    }

    // every save as one JSON object, for the page to read before it starts
    func snapshotJSON() -> String {
        var all: [String: String] = [:]
        queue.sync {
            let names = (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
            for n in names where n.hasSuffix(".txt") {
                let enc = String(n.dropLast(4))
                guard let key = enc.removingPercentEncoding,
                      let v = try? String(contentsOf: dir.appendingPathComponent(n), encoding: .utf8) else { continue }
                all[key] = v
            }
        }
        guard let data = try? JSONSerialization.data(withJSONObject: all), let s = String(data: data, encoding: .utf8) else { return "{}" }
        // U+2028/2029 are legal in JSON but end a line in older JavaScript parsers
        return s.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }
}
