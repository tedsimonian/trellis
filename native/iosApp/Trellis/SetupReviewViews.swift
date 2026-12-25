import SwiftUI

struct TimeView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(spacing: 18) {
            journalTitle(JournalCopy.howMuchTime)
                .frame(maxWidth: .infinity)
            HStack(spacing: 18) {
                Button("-") {
                    session.garden.time.amount = max(JournalTime.minAmount, session.garden.time.amount - 1)
                    session.persistGarden()
                }
                Text("\(session.garden.time.amount)")
                    .font(JournalFont.hand(36, bold: true))
                Button("+") {
                    session.garden.time.amount = min(JournalTime.maxAmount, session.garden.time.amount + 1)
                    session.persistGarden()
                }
            }
            .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
            .foregroundStyle(session.theme.ink)
            HStack {
                Button("<") { cyclePeriod(-1) }
                Text(session.garden.time.period.title)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .underline()
                Button(">") { cyclePeriod(1) }
            }
            .foregroundStyle(session.theme.ink)
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }

    private func cyclePeriod(_ step: Int) {
        let all = TimePeriod.allCases
        guard let index = all.firstIndex(of: session.garden.time.period) else { return }
        let next = (index + step + all.count) % all.count
        session.garden.time.period = all[next]
        session.persistGarden()
    }
}

struct ReviewView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            journalTitle(JournalCopy.isThisCorrect)
            Text(session.garden.place?.label ?? "")
            ForEach(session.garden.spaces) { space in
                Text(space.heading)
                Text(space.plants.joined(separator: ", "))
                Text(space.container.summary(lengthUnit: session.settings.length))
            }
            Text(session.garden.time.summary)
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextTitle: JournalCopy.yes,
                onBack: session.goBack,
                onNext: { Task { await session.saveGarden() } }
            )
        }
        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
        .foregroundStyle(session.theme.ink)
    }
}

struct LoadingSetupView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(spacing: 18) {
            Spacer()
            GrowingPlant(theme: session.theme, stage: session.loadingStage)
            ProgressRule(theme: session.theme, progress: Double(session.loadingStage + 1) / 7)
            Text(saying)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
            Spacer()
        }
        .frame(maxWidth: .infinity)
    }

    private var saying: String {
        switch session.loadingStage {
        case 0: JournalCopy.buildingGarden
        case 1: JournalCopy.diggingOut
        case 2: JournalCopy.measuringSpace
        case 3: JournalCopy.organizingArea
        case 4: JournalCopy.fillingPots
        case 5: JournalCopy.settingTasks
        default: JournalCopy.generatingTasks
        }
    }
}
