import SwiftUI

@main
struct TrellisApp: App {
    @StateObject private var session = JournalSession.live()

    init() {
        startIosCrashReports()
        ClerkGardenAuth.configureIfNeeded()
    }

    var body: some Scene {
        WindowGroup {
            JournalRootView()
                .environmentObject(session)
        }
    }
}
