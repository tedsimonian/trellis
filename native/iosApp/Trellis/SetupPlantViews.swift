import SwiftUI

struct PlantsView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.whatWillGrow)
            ForEach(session.currentSpace.plants, id: \.self) { plant in
                Button(action: { session.togglePlant(plant) }, label: {
                    Text("✓  \(plant)")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                })
                .buttonStyle(.plain)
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
    }

    private var recommendedPlants: some View {
        let names = session.catalogue.recommended(
            place: session.garden.place,
            space: session.currentSpace
        )
        return ForEach(names, id: \.self) { plant in
            Button(action: { session.addPlant(plant) }, label: {
                Text(session.currentSpace.plants.contains(plant) ? "✓  \(plant)" : "-  \(plant)")
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
            })
            .buttonStyle(.plain)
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
                        session.open(.setupPlants)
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
    }
}
