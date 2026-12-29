import SwiftUI

struct JournalRootView: View {
    @EnvironmentObject private var session: JournalSession
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        Group {
            if session.restoring {
                RestoringView()
            } else {
                page
            }
        }
        .environmentObject(session)
        .environment(\.font, JournalFont.hand(JournalMeasure.handwrittenBody))
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            Task { await session.syncAccount() }
        }
    }

    @ViewBuilder
    private var page: some View {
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
        }
    }
}

private struct RestoringView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(theme: session.theme, weather: nil, cornerLabel: "", showsLeaf: false) {
            PlantLoader(theme: session.theme)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}
