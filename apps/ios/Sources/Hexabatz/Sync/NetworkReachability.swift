import Foundation
import Network

/// Monitors LAN / path reachability for background sync drain.
@MainActor
final class NetworkReachability {
    static let shared = NetworkReachability()

    private(set) var isSatisfied = true
    private let monitor = NWPathMonitor()
    private let queue = DispatchQueue(label: "com.vincent.hexabatz.network")
    private var onChange: ((Bool) -> Void)?

    private init() {}

    func start(onChange: @escaping (Bool) -> Void) {
        self.onChange = onChange
        monitor.pathUpdateHandler = { [weak self] path in
            let satisfied = path.status == .satisfied
            Task { @MainActor in
                guard let self else { return }
                self.isSatisfied = satisfied
                self.onChange?(satisfied)
            }
        }
        monitor.start(queue: queue)
    }

    func stop() {
        monitor.cancel()
        onChange = nil
    }
}
