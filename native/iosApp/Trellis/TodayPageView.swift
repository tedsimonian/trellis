import PhotosUI
import SwiftUI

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
                    notDoneNote
                }
                if let photo = session.openedPhoto {
                    photoFull(photo)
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
            header
            if let task = session.todayTask {
                taskBlock(task)
            } else {
                emptyBlock
            }
            photos
            Spacer()
            if session.laterTaskWaiting {
                Text(JournalCopy.anotherTaskWaiting)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
                    .padding(.vertical, 18)
            }
            if let task = session.todayTask {
                FootnoteBlock(
                    notes: task.footnotes,
                    theme: session.theme,
                    onOpen: { session.openedFootnote = $0 }
                )
            }
        }
        .gesture(swipe)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .top) {
                if let weather = session.weather {
                    WeatherSketch(kind: weather.kind, ink: session.theme.ink)
                }
                Spacer()
                if let weather = session.weather {
                    Text("\(weather.word) \(weather.temperatureText(unit: session.settings.temperature))")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
            }
            Button {
                session.open(.diary)
            } label: {
                Text(JournalDayFormat.written(Date()))
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.plain)
        }
    }

    private func taskBlock(_ task: JournalCard) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            handwrittenTitle(task)
            if session.showsMore {
                Text(task.detail)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
            }
            if session.showsAction {
                Text(task.detail)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
            }
            HStack(spacing: 16) {
                WrittenLink(title: JournalCopy.seeMore, theme: session.theme) {
                    session.showsMore.toggle()
                }
                WrittenLink(title: task.actionName, theme: session.theme) {
                    session.showsAction.toggle()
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

    private var emptyBlock: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(JournalCopy.writtenTasksDone)
                .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
                .foregroundStyle(session.theme.ink)
            if session.offline {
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
            ForEach(session.photos) { photo in
                TapedPhotoView(photo: photo) {
                    session.openedPhoto = photo
                }
            }
        }
        .padding(.top, 8)
    }

    private var notDoneNote: some View {
        StickyNote(theme: session.theme) {
            Text(JournalCopy.whyNotDone)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
            CircledButton(title: JournalCopy.cannotDoThis, theme: session.theme) {
                session.keepNotDone(reason: JournalCopy.cannotDoThis)
            }
            CircledButton(title: JournalCopy.notEnoughTime, theme: session.theme) {
                session.keepNotDone(reason: JournalCopy.notEnoughTime)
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
                let reason = session.writtenReason.isEmpty ? JournalCopy.writtenReason : session.writtenReason
                session.keepNotDone(reason: reason)
            }
        }
    }

    private func photoFull(_ photo: TapedPhoto) -> some View {
        VStack {
            TapedPhotoView(photo: photo) {}
                .scaleEffect(3)
            CircledButton(title: JournalCopy.close, theme: session.theme) {
                session.openedPhoto = nil
            }
        }
        .padding(24)
        .background(session.theme.paper.opacity(0.96))
    }

    private func handwrittenTitle(_ task: JournalCard) -> some View {
        footnoteTitle(task)
            .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
            .foregroundStyle(session.theme.ink)
            .onTapGesture {
                session.openedFootnote = task.footnotes.first?.number
            }
    }

    private func footnoteTitle(_ task: JournalCard) -> Text {
        if task.footnotes.isEmpty {
            return Text(task.title)
        }
        let hits = footnoteHits(in: task)
        var cursor = task.title.startIndex
        var pieces: [Text] = []
        for (range, number) in hits {
            if range.lowerBound < cursor { continue }
            pieces.append(Text(String(task.title[cursor..<range.lowerBound])))
            pieces.append(Text(String(task.title[range])))
            pieces.append(
                Text("\(number)")
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .baselineOffset(8)
            )
            cursor = range.upperBound
        }
        pieces.append(Text(String(task.title[cursor...])))
        return pieces.reduce(Text(""), +)
    }

    private func footnoteHits(in task: JournalCard) -> [(Range<String.Index>, Int)] {
        let lower = task.title.lowercased()
        return task.footnotes.compactMap { note -> (Range<String.Index>, Int)? in
            guard let found = lower.range(of: note.word.lowercased()) else { return nil }
            let startOffset = lower.distance(from: lower.startIndex, to: found.lowerBound)
            let start = task.title.index(task.title.startIndex, offsetBy: startOffset)
            let end = task.title.index(start, offsetBy: note.word.count)
            return (start..<end, note.number)
        }
        .sorted { $0.0.lowerBound < $1.0.lowerBound }
    }

    private var swipe: some Gesture {
        DragGesture(minimumDistance: 40)
            .onEnded { value in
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
