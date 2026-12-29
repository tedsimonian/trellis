import SwiftUI

@main
struct TrellisApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var session = JournalSession.live()

    init() {
        startIosCrashReports()
    }

    var body: some Scene {
        WindowGroup {
            JournalRootView()
                .environmentObject(session)
                .onAppear {
                    iosAppCameToFront()
                }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                iosAppCameToFront()
            }
            if phase == .background {
                iosAppLeftFront()
            }
        }
    }
}
