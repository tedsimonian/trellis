import SwiftUI

struct JournalRootView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        Group {
            switch session.route {
            case .cover:
                CoverView()
            case .setupLocation, .setupLocationTyped, .setupStart, .setupDescribe, .setupSpace,
                 .setupSpaceOutdoors, .setupSpaceGreenhouse, .setupPlants, .setupPlantsAdd,
                 .setupPlantsCatalogue, .setupPlantsStart, .setupContainer, .setupSpaces, .setupTime,
                 .setupReview, .setupLoading:
                SetupFlowView()
            case .garden, .gardenAddPlant, .gardenAddContainer, .gardenMoreContainers:
                GardenBookFlowView()
            case .today:
                TodayPageView()
            case .diary:
                DiaryView()
            case let .past(dayId):
                PastDayView(dayId: dayId)
            case .settings:
                switch session.settingsPane {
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
            case .settingsSharing:
                SharingView()
            }
        }
        .environmentObject(session)
        .environment(\.font, JournalFont.hand(JournalMeasure.handwrittenBody))
    }
}
