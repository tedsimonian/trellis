import Shared
import SwiftUI

private let dayCheckInterval = Duration.seconds(30)

struct JournalRootView: View {
    @EnvironmentObject private var session: JournalSession
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        Group {
            if session.accountCheck == AccountCheck.settled {
                page
            } else {
                AccountCheckView()
            }
        }
        .environmentObject(session)
        .environment(\.font, JournalFont.hand(JournalMeasure.handwrittenBody))
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            session.checkDay()
            Task { await session.syncAccount() }
        }
        .task { await watchDay() }
    }

    private func watchDay() async {
        while !Task.isCancelled {
            session.checkDay()
            try? await Task.sleep(for: dayCheckInterval)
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
