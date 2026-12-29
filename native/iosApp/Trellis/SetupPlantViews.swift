import SwiftUI

struct PlantsView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var pendingPlant: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.whatWillGrow)
            ForEach(session.currentSpace.plants, id: \.self) { plant in
                Button {
                    pendingPlant = plant
                } label: {
                    Text("✓  \(plant)")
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
                nextEnabled: session.plantsReadyToKeep,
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
            if !session.catalogueFailed {
                WrittenLink(title: JournalCopy.pickAnotherPlant, theme: session.theme) {
                    session.open(session.garden.addingFromBook ? .setupPlantsCatalogue : .setupPlantsCatalogue)
                }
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
            } else if session.catalogueFailed {
                catalogueLoadFailed
            } else {
                let names = session.catalogue.recommended(
                    place: session.garden.place,
                    space: session.currentSpace
                )
                ForEach(names, id: \.self) { plant in
                    Button(action: { pickPlant(plant) }, label: {
                        Text(session.currentSpace.plants.contains(plant) ? "✓  \(plant)" : "-  \(plant)")
                            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                            .foregroundStyle(session.theme.ink)
                    })
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var catalogueLoadFailed: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(JournalCopy.couldNotLoadPlants)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
            WrittenLink(title: JournalCopy.tryAgain, theme: session.theme) {
                Task { await session.prepareCatalogue() }
            }
        }
    }

    private func pickPlant(_ plant: String) {
        guard session.catalogue.knows(plant) else { return }
        if session.garden.addingFromBook {
            session.holdPlantForStart(plant)
            if session.pendingPlantName == plant {
                session.open(.gardenAddPlantStart)
            }
        } else {
            session.addPlant(plant)
        }
    }
}

struct PlantCatalogueView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.nameAPlant)
            if session.catalogueLoading {
                PlantLoader(theme: session.theme)
            } else if session.catalogueFailed {
                Text(JournalCopy.couldNotLoadPlants)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
                WrittenLink(title: JournalCopy.tryAgain, theme: session.theme) {
                    Task { await session.prepareCatalogue() }
                }
            } else {
                TextField(JournalCopy.nameAPlant, text: $session.plantQuery)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                    }
                let matches = session.catalogue.named(session.plantQuery)
                if !session.plantQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && matches.isEmpty {
                    Text(JournalCopy.noPlantMatches)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                }
                ForEach(matches, id: \.self) { plant in
                    Button(
                        action: {
                            guard session.catalogue.knows(plant) else { return }
                            if session.garden.addingFromBook {
                                session.holdPlantForStart(plant)
                                if session.pendingPlantName == plant {
                                    session.open(.gardenAddPlantStart)
                                }
                            } else {
                                session.addPlant(plant)
                                session.open(.setupPlants)
                            }
                        },
                        label: {
                            Text("-  \(plant)")
                                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                                .foregroundStyle(session.theme.ink)
                        }
                    )
                    .buttonStyle(.plain)
                }
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
        .task { await session.prepareCatalogue() }
    }
}
