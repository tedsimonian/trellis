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
    }
}
