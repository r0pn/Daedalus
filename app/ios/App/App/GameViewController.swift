import UIKit
import WebKit
import Capacitor

// The one screen of the app: Capacitor's web view, full screen, portrait, no status bar, with the game's native helper.
// Saves are put back into the page before any of its scripts run (window.__dSaves), see DaedalusNative.swift and shim/native.js.
class GameViewController: CAPBridgeViewController {
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let config = super.webViewConfiguration(for: instanceConfiguration)
        let saves = SaveStore.shared.snapshotJSON()
        let script = WKUserScript(source: "window.__dSaves = \(saves);", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(script)
        return config
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(DaedalusNative())
        webView?.isOpaque = false
        webView?.backgroundColor = UIColor(red: 13 / 255, green: 9 / 255, blue: 6 / 255, alpha: 1)
        webView?.scrollView.isScrollEnabled = false
        webView?.scrollView.bounces = false
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    // a swipe from an edge during play first shows the bar instead of leaving the game
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }
}
