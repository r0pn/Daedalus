import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController() // Daedalus: our subclass registers the game's native helper and restores saves
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
