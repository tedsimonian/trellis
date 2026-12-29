import SwiftUI

struct GardenBookFlowView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.garden,
            showsLeaf: true,
            onLeaf: { session.open(.settings) },
            content: {
                switch session.route {
                case .garden:
                    GardenBookView()
                case .gardenAddPlant:
                    PlantAddView()
                case .gardenAddPlantStart:
                    PlantsStartView(forPendingPlant: true)
                case .gardenAddContainer:
                    GardenAddContainerView()
                case .gardenMoreContainers:
                    MoreContainersView()
                default:
                    EmptyView()
                }
            }
        )
    }
}

struct MoreContainersView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            journalTitle(JournalCopy.needAnotherContainer)
            Text(JournalCopy.needAnotherContainerHint)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            CircledButton(title: JournalCopy.yes, theme: session.theme) {
                session.garden.askedMoreContainers = true
                session.garden.pendingContainer = .blank()
                session.persistGarden()
                session.open(.gardenAddContainer)
            }
            CircledButton(title: JournalCopy.notNow, theme: session.theme) {
                session.garden.askedMoreContainers = true
                session.persistGarden()
                session.open(.garden)
            }
            Spacer()
        }
    }
}

struct GardenAddContainerView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        ContainerView()
            .onAppear {
                session.garden.addingFromBook = true
                session.persistGarden()
            }
    }
}
