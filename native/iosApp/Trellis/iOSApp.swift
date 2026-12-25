import SwiftUI

@main
struct TrellisApp: App {
    init() {
        startIosCrashReports()
    }

    var body: some Scene {
        WindowGroup {
            TodayView()
        }
    }
}
