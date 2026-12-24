import SwiftUI

@main
struct TrellisApp: App {
    @StateObject private var session = JournalSession.live()

    init() {
        startIosCrashReports()
    }

    var body: some Scene {
        WindowGroup {
            JournalRootView()
                .environmentObject(session)
                .onOpenURL { url in
                    _ = GoogleSignInClients.handle(url)
                }
        }
    }
}
