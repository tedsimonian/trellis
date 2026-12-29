import PhotosUI
import Shared
import SwiftUI
import UIKit

struct TodayPageView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var pickerItem: PhotosPickerItem?

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: "",
            showsLeaf: false
        ) {
            ZStack {
                page
                if session.showsNotDone {
                    Color.black.opacity(0.18).ignoresSafeArea()
                    TodayNotDoneNote(pickerItem: $pickerItem)
                }
                if let note = session.openedFootnote {
                    Color.black.opacity(0.18).ignoresSafeArea()
                    TodayFootnoteNote(note: note)
                }
                if let photo = session.openedPhoto {
                    TodayFullPhoto(photo: photo)
                }
            }
        }
        .onAppear {
            Task { await session.refreshWeather() }
        }
        .onChange(of: pickerItem) { _, item in
            Task { await loadPhoto(item) }
        }
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: 10) {
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    header
                    if let task = session.todayTask {
                        taskBlock(task)
                    } else {
                        emptyBlock
                    }
                    photos
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollBounceBehavior(.basedOnSize)
            if session.todayPage.anotherTaskWaiting {
                Text(JournalCopy.anotherTaskWaiting)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
                    .padding(.vertical, 18)
            }
            if !UnsavedGardenKt.unsavedGardenIn(phone: session.phoneGarden()).plantsToChooseAgain.isEmpty {
                WrittenLink(title: JournalCopy.plantsNeedChoosing, theme: session.theme) {
                    session.open(.garden)
                }
            }
            WrittenLink(title: JournalCopy.settings, theme: session.theme) {
                session.open(.settings)
            }
        }
        .simultaneousGesture(swipe)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .top) {
                if let weather = session.weather {
                    WeatherSketch(kind: weather.kind, ink: session.theme.ink)
                    Spacer()
                    Text("\(weather.word) \(weather.temperatureText(unit: session.settings.temperature))")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
            }
            Button {
                session.open(.diary)
            } label: {
                Text(JournalDayFormat.written(session.checkedAt, timezone: session.gardenTimezone))
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
        }
    }

    private func taskBlock(_ task: JournalCard) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            TodayFootnoteTitle(task: task)
            if session.showsMore {
                Text(task.detail)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
            }
            if session.showsAction {
                Text(task.instructions)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
            }
            HStack(spacing: 16) {
                if !task.detail.isEmpty {
                    WrittenLink(title: JournalCopy.seeMore, theme: session.theme) {
                        session.showsMore.toggle()
                    }
                }
                if !task.instructions.isEmpty {
                    WrittenLink(title: task.actionName, theme: session.theme) {
                        session.showsAction.toggle()
                    }
                }
            }
            HStack(spacing: 12) {
                CircledButton(title: JournalCopy.didIt, theme: session.theme, action: session.markDone)
                CircledButton(title: JournalCopy.notDone, theme: session.theme) {
                    session.showsNotDone = true
                }
            }
            if session.offline {
                Text(JournalCopy.offlineTask)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
            }
        }
    }

    @ViewBuilder
    private var emptyBlock: some View {
        let page = session.todayPage
        if let line = emptyLine(page.kind) {
            emptyLines(line, offline: page.offline)
        }
    }

    /// Answers why today's page holds no task, or nil while the account is still being asked.
    private func emptyLine(_ kind: TodayPageKind) -> String? {
        switch kind {
        case .writtentasksdone: JournalCopy.writtenTasksDone
        case .notwrittenyet: JournalCopy.noTasksToday
        case .couldnotload: JournalCopy.couldNotLoad
        default: nil
        }
    }

    private func emptyLines(_ line: String, offline: Bool) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(line)
                .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
                .foregroundStyle(session.theme.ink)
            if offline {
                Text(JournalCopy.offlineMore)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                Text(JournalCopy.offlineAdvice)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
            }
        }
    }

    private var photos: some View {
        HStack(spacing: 8) {
            ForEach(session.photosForToday()) { photo in
                TapedPhotoView(photo: photo) {
                    session.openedPhoto = photo
                }
            }
        }
        .padding(.top, 8)
    }

    private var swipe: some Gesture {
        DragGesture(minimumDistance: 40)
            .onEnded { value in
                let scrolled = abs(value.translation.height) > abs(value.translation.width)
                guard !scrolled, session.todayTask != nil else { return }
                if value.translation.width > 60 {
                    session.markDone()
                } else if value.translation.width < -60 {
                    session.showsNotDone = true
                }
            }
    }

    private func loadPhoto(_ item: PhotosPickerItem?) async {
        guard let item, let data = try? await item.loadTransferable(type: Data.self) else { return }
        session.addPhoto(data)
    }
}

private struct TodayNotDoneNote: View {
    @EnvironmentObject private var session: JournalSession
    @Binding var pickerItem: PhotosPickerItem?

    var body: some View {
        StickyNote(theme: session.theme) {
            Text(JournalCopy.whyNotDone)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
            CircledButton(title: JournalCopy.cannotDoThis, theme: session.theme) {
                session.writtenReason = JournalCopy.cannotDoThis
            }
            CircledButton(title: JournalCopy.notEnoughTime, theme: session.theme) {
                session.writtenReason = JournalCopy.notEnoughTime
            }
            TextField(JournalCopy.writtenReason, text: $session.writtenReason)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            TextField(JournalCopy.shortNote, text: $session.shortNote)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            PhotosPicker(selection: $pickerItem, matching: .images) {
                Text(JournalCopy.addAPhoto)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .underline()
                    .foregroundStyle(session.theme.ink)
            }
            CircledButton(title: JournalCopy.keepThisReason, theme: session.theme) {
                session.keepNotDone(reason: session.writtenReason)
            }
        }
    }
}

private struct TodayFootnoteNote: View {
    @EnvironmentObject private var session: JournalSession
    let note: Footnote

    var body: some View {
        StickyNote(theme: session.theme) {
            Text(note.word)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
            Text(note.meaning)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            CircledButton(title: JournalCopy.close, theme: session.theme) {
                session.openedFootnote = nil
            }
        }
    }
}

private struct TodayFullPhoto: View {
    @EnvironmentObject private var session: JournalSession
    let photo: TapedPhoto

    var body: some View {
        VStack {
            if let image = UIImage(data: photo.jpeg) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: .infinity, maxHeight: 420)
            }
            CircledButton(title: JournalCopy.close, theme: session.theme) {
                session.openedPhoto = nil
            }
        }
        .padding(24)
        .background(session.theme.paper.opacity(0.96))
    }
}

private struct TodayFootnoteTitle: View {
    @EnvironmentObject private var session: JournalSession
    let task: JournalCard

    var body: some View {
        footnoteTitle
            .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
            .foregroundStyle(session.theme.ink)
    }

    private var footnoteTitle: some View {
        let hits = footnoteHits(in: task)
        return WrappingHStack(spacing: 0) {
            titlePieces(hits: hits)
        }
    }

    @ViewBuilder
    private func titlePieces(hits: [(Range<String.Index>, Footnote)]) -> some View {
        if hits.isEmpty {
            Text(task.title)
        } else {
            let pieces = splitTitle(task.title, hits: hits)
            ForEach(Array(pieces.enumerated()), id: \.offset) { _, piece in
                if let note = piece.note {
                    Button {
                        session.openedFootnote = note
                    } label: {
                        Text(piece.text)
                            .underline(true, pattern: .dot)
                    }
                    .buttonStyle(.plain)
                } else {
                    Text(piece.text)
                }
            }
        }
    }

    private func footnoteHits(in task: JournalCard) -> [(Range<String.Index>, Footnote)] {
        let lower = task.title.lowercased()
        return task.footnotes.compactMap { note -> (Range<String.Index>, Footnote)? in
            guard let found = lower.range(of: note.word.lowercased()) else { return nil }
            let startOffset = lower.distance(from: lower.startIndex, to: found.lowerBound)
            let start = task.title.index(task.title.startIndex, offsetBy: startOffset)
            let end = task.title.index(start, offsetBy: note.word.count)
            return (start..<end, note)
        }
        .sorted { $0.0.lowerBound < $1.0.lowerBound }
    }

    private func splitTitle(
        _ title: String,
        hits: [(Range<String.Index>, Footnote)]
    ) -> [TitlePiece] {
        var pieces: [TitlePiece] = []
        var cursor = title.startIndex
        for (range, note) in hits {
            if range.lowerBound < cursor { continue }
            if cursor < range.lowerBound {
                pieces.append(TitlePiece(text: String(title[cursor..<range.lowerBound]), note: nil))
            }
            pieces.append(TitlePiece(text: String(title[range]), note: note))
            cursor = range.upperBound
        }
        if cursor < title.endIndex {
            pieces.append(TitlePiece(text: String(title[cursor...]), note: nil))
        }
        return pieces
    }
}

private struct TitlePiece {
    let text: String
    let note: Footnote?
}

private struct WrappingHStack<Content: View>: View {
    let spacing: CGFloat
    @ViewBuilder var content: Content

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: spacing) {
            content
        }
    }
}
