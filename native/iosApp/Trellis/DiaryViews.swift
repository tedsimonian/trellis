import SwiftUI

struct DiaryView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.thisBook,
            showsLeaf: true,
            onLeaf: { session.open(.today) },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.thisBook)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                        .foregroundStyle(session.theme.ink)
                    let days = session.diaryDays.sorted { $0.date > $1.date }
                    if days.isEmpty {
                        Text(JournalCopy.noEarlierPage)
                            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                            .foregroundStyle(session.theme.muted)
                    }
                    ForEach(days) { day in
                        Button(action: { session.open(.past(day.id)) }, label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(JournalDayFormat.written(day.date, timezone: session.gardenTimezone))
                                    .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
                                Text(day.lines.first?.title ?? JournalCopy.writtenTasksDone)
                                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                                    .foregroundStyle(session.theme.muted)
                            }
                        })
                        .buttonStyle(.plain)
                        .foregroundStyle(session.theme.ink)
                    }
                    Spacer()
                    SetupFooter(
                        theme: session.theme,
                        nextTitle: JournalCopy.todayWord,
                        onBack: { session.open(.today) },
                        onNext: { session.open(.today) }
                    )
                }
            }
        )
    }
}

struct PastDayView: View {
    @EnvironmentObject private var session: JournalSession
    let dayId: String

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: day?.weather,
            cornerLabel: "",
            showsLeaf: false
        ) {
            ZStack {
                pastPage
                if session.showsChangeWarning {
                    Color.black.opacity(0.18).ignoresSafeArea()
                    changeNote
                }
            }
        }
        .gesture(
            DragGesture(minimumDistance: 40).onEnded { value in
                if value.translation.width > 60 {
                    session.flipPast(toOlder: true)
                } else if value.translation.width < -60 {
                    session.flipPast(toOlder: false)
                }
            }
        )
    }

    private var day: JournalDiaryDay? {
        session.diaryDays.first { $0.id == dayId }
    }

    private var pastPage: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                if let weather = day?.weather {
                    WeatherSketch(kind: weather.kind, ink: session.theme.ink)
                    Spacer()
                    Text("\(weather.word) \(weather.temperatureText(unit: session.settings.temperature))")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                }
            }
            if let day {
                Text(JournalDayFormat.written(day.date, timezone: session.gardenTimezone))
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
                    .frame(maxWidth: .infinity)
                ForEach(day.lines) { line in
                    Text(line.title)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                    Text(answerLine(line))
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                    if let note = line.note {
                        Text(note)
                            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    }
                    if session.changingPast {
                        HStack {
                            CircledButton(title: JournalCopy.didIt, theme: session.theme) {
                                session.changePast(dayId: day.id, lineId: line.id, outcome: .done)
                            }
                            CircledButton(title: JournalCopy.notDone, theme: session.theme) {
                                session.changePast(dayId: day.id, lineId: line.id, outcome: .notDone)
                            }
                        }
                    }
                }
            }
            if !session.changingPast {
                CircledButton(title: JournalCopy.change, theme: session.theme) {
                    session.showsChangeWarning = true
                }
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextTitle: JournalCopy.diaryWord,
                onBack: { session.open(.diary) },
                onNext: { session.open(.diary) }
            )
        }
        .foregroundStyle(session.theme.ink)
    }

    private var changeNote: some View {
        StickyNote(theme: session.theme) {
            Text(JournalCopy.laterTasksRedo)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
            Text(JournalCopy.changeWarning)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            HStack {
                CircledButton(
                    title: JournalCopy.continueChange,
                    theme: session.theme,
                    action: session.confirmPastChange
                )
                CircledButton(title: JournalCopy.leaveIt, theme: session.theme, action: session.leavePastChange)
            }
        }
    }

    private func answerLine(_ line: DiaryLine) -> String {
        switch line.outcome {
        case .done: JournalCopy.didItLine
        case .notDone: line.reason.map { "\(JournalCopy.notDoneLine) \($0)" } ?? JournalCopy.notDoneLine
        }
    }
}
