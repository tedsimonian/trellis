import SwiftUI
import UserNotifications

@main
struct TrellisApp: App {
    @StateObject private var session = JournalSession.live()

    init() {
        startIosCrashReports()
        ClerkGardenAuth.configureIfNeeded()
        UNUserNotificationCenter.current().delegate = TaskNoticeCenter.shared
    }

    var body: some Scene {
        WindowGroup {
            JournalRootView()
                .environmentObject(session)
        }
    }
}
