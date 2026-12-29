import SwiftUI

struct JournalRootView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        Group {
            switch session.route {
            case .cover:
                CoverView()
            case .setupLocation, .setupLocationTyped, .setupSpace, .setupSpaceOutdoors,
                 .setupSpaceGreenhouse, .setupPlants, .setupPlantsAdd, .setupPlantsCatalogue,
                 .setupContainer, .setupSpaces, .setupTime, .setupReview, .setupLoading:
                SetupFlowView()
            case .today:
                TodayPageView()
            case .diary:
                DiaryView()
            case let .past(dayId):
                PastDayView(dayId: dayId)
            case .settings:
                switch session.settingsPane {
                case "garden":
                    GardenBookView()
                case "delete":
                    DeleteAccountView()
                default:
                    SettingsView()
                }
            case .settingsThemes:
                ThemesView()
            case .settingsUnits:
                UnitsView()
            case .settingsNotifications:
                NotificationsView()
            }
        }
        .environmentObject(session)
        .environment(\.font, JournalFont.hand(JournalMeasure.handwrittenBody))
        .onAppear {
            syncReminders()
        }
        .onChange(of: session.pendingTasks) { _, _ in
            syncReminders()
        }
        .onChange(of: session.settings.notificationsOn) { _, _ in
            syncReminders()
        }
        .onReceive(NotificationCenter.default.publisher(for: .NSSystemTimeZoneDidChange)) { _ in
            syncReminders()
        }
    }

    private func syncReminders() {
        let signedIn = session.sessionStore.read() != nil
        let day = gardenDayKey(session)
        TaskNotice.sync(
            on: signedIn && session.settings.notificationsOn,
            tasks: session.releasedTasks,
            day: day,
            pageDay: session.pendingDay,
            timeZone: gardenTimeZone(session),
        )
    }
}
