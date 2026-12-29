import SwiftUI

struct SetupFlowView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: cornerLabel,
            showsLeaf: true
        ) {
            setupBody
        }
    }

    private var cornerLabel: String {
        switch session.route {
        case .setupTime: JournalCopy.time
        case .setupPlantsCatalogue: JournalCopy.catalogue
        case .setupContainer, .setupPlants, .setupPlantsAdd, .setupSpaceOutdoors:
            session.currentSpace.pageLabel
        case .setupSpaceGreenhouse:
            JournalCopy.greenhouse
        default:
            JournalCopy.garden
        }
    }

    @ViewBuilder
    private var setupBody: some View {
        switch session.route {
        case .setupLocation: LocationAskView()
        case .setupLocationTyped: LocationTypedView()
        case .setupStart: GardenStartView()
        case .setupDescribe: DescribeGardenView()
        case .setupSpace: SpaceKindView()
        case .setupSpaceOutdoors: OutdoorPlaceView()
        case .setupSpaceGreenhouse: JournalGreenhouseView()
        case .setupPlants: PlantsView()
        case .setupPlantsAdd: PlantAddView()
        case .setupPlantsCatalogue: PlantCatalogueView()
        case .setupPlantsStart: PlantsStartView()
        case .setupContainer: ContainerView()
        case .setupSpaces: SpacesView()
        case .setupTime: TimeView()
        case .setupReview: ReviewView()
        case .setupLoading: LoadingSetupView()
        default: EmptyView()
        }
    }
}

func journalTitle(_ text: String) -> some View {
    Text(text)
        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
}

struct JournalChoice {
    let title: String
    let selected: Bool
    let action: () -> Void
}

@MainActor
func choicePage(
    title: String,
    line: String,
    options: [JournalChoice],
    nextEnabled: Bool
) -> some View {
    ChoicePage(titleText: title, line: line, options: options, nextEnabled: nextEnabled)
}

struct ChoicePage: View {
    @EnvironmentObject private var session: JournalSession
    let titleText: String
    let line: String
    let options: [JournalChoice]
    let nextEnabled: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(titleText)
            Text(line)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            ForEach(Array(options.enumerated()), id: \.offset) { _, option in
                CircledButton(title: option.title, theme: session.theme, selected: option.selected) {
                    option.action()
                }
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: nextEnabled,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}
