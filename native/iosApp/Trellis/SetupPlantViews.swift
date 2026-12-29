import SwiftUI

struct PlantsView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var pendingPlant: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.whatWillGrow)
            ForEach(Array(session.currentSpace.plants.enumerated()), id: \.element) { index, plant in
                Button {
                    pendingPlant = plant
                } label: {
                    Text("\(index == session.currentSpace.plants.count - 1 ? "–" : "✓")  \(plant)")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
                .buttonStyle(.plain)
            }
            if let name = pendingPlant {
                ConfirmAsk(
                    theme: session.theme,
                    ask: JournalCopy.removePlantAsk(name),
                    keep: JournalCopy.keepPlant,
                    act: JournalCopy.removePlant,
                    onKeep: { pendingPlant = nil },
                    onAct: {
                        session.removePlant(name)
                        pendingPlant = nil
                    }
                )
            }
            WrittenLink(title: JournalCopy.addAPlant, theme: session.theme) {
                session.open(.setupPlantsAdd)
            }
            if session.currentSpace.plants.count >= FreeAccount.plantLimit {
                Text(JournalCopy.plantLimit)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: !session.currentSpace.plants.isEmpty,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}

struct PlantAddView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.plantsForThisPlace)
            Text(
                JournalCopy.plantsForPlaceLine(
                    place: session.garden.place?.label ?? JournalCopy.location,
                    space: session.currentSpace.heading
                )
            )
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .foregroundStyle(session.theme.muted)
            recommendedPlants
            WrittenLink(title: JournalCopy.pickAnotherPlant, theme: session.theme) {
                session.open(.setupPlantsCatalogue)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
        .task { await session.prepareCatalogue() }
    }

    private var recommendedPlants: some View {
        Group {
            if session.catalogueLoading {
                PlantLoader(theme: session.theme)
            } else {
                let names = session.catalogue.recommended(
                    place: session.garden.place,
                    space: session.currentSpace
                )
                ForEach(names, id: \.self) { plant in
                    Button(action: { session.addPlant(plant) }, label: {
                        Text(session.currentSpace.plants.contains(plant) ? "✓  \(plant)" : "-  \(plant)")
                            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                            .foregroundStyle(session.theme.ink)
                    })
                    .buttonStyle(.plain)
                }
            }
        }
    }
}

struct PlantCatalogueView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.nameAPlant)
            TextField(JournalCopy.nameAPlant, text: $session.plantQuery)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .overlay(alignment: .bottom) {
                    Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                }
            ForEach(session.catalogue.named(session.plantQuery), id: \.self) { plant in
                Button(
                    action: {
                        session.addPlant(plant)
                        session.open(session.garden.addingFromBook ? .garden : .setupPlants)
                    },
                    label: {
                        Text("-  \(plant)")
                            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                            .foregroundStyle(session.theme.ink)
                    }
                )
                .buttonStyle(.plain)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
        .task { await session.prepareCatalogue() }
    }
}
