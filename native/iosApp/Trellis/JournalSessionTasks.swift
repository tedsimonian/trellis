import Foundation
import Shared

extension JournalSession {
    func markDone() {
        guard let task = todayTask else { return }
        record(task: task, outcome: .done, reason: nil)
    }

    func keepNotDone(reason: String) {
        let kept = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let task = todayTask, !kept.isEmpty else { return }
        record(task: task, outcome: .notDone, reason: kept)
        showsNotDone = false
        writtenReason = ""
        shortNote = ""
    }

    func confirmPastChange() {
        showsChangeWarning = false
        changingPast = true
    }

    func leavePastChange() {
        showsChangeWarning = false
        changingPast = false
    }

    func changePast(dayId: String, lineId: UUID, outcome: TaskOutcome) {
        guard let dayIndex = diaryDays.firstIndex(where: { $0.id == dayId }),
              let lineIndex = diaryDays[dayIndex].lines.firstIndex(where: { $0.id == lineId })
        else { return }
        diaryDays[dayIndex].lines[lineIndex].outcome = outcome
        changingPast = false
        persist()
    }

    func flipPast(toOlder: Bool) {
        guard case let .past(dayId) = route else { return }
        let ordered = diaryDays.sorted { $0.date > $1.date }
        guard let index = ordered.firstIndex(where: { $0.id == dayId }) else { return }
        let nextIndex = toOlder ? index + 1 : index - 1
        guard ordered.indices.contains(nextIndex) else { return }
        route = .past(ordered[nextIndex].id)
    }

    func addPhoto(_ data: Data) {
        guard let taskId = todayTask?.id else { return }
        let tilts = [-7.0, 4.0, -3.0, 6.0]
        let tapedForTask = photos.filter { $0.taskId == taskId }.count
        let photo = TapedPhoto(
            id: UUID(),
            jpeg: data,
            tiltDegrees: tilts[tapedForTask % tilts.count],
            taskId: taskId
        )
        photos.append(photo)
        persist()
    }

    func refreshWeather() async {
        guard let place = garden.place else { return }
        let ownerId = ledger.ownerId
        let reading = await weatherService.reading(for: place, day: gardenDayKey)
        guard let reading, ledger.ownerId == ownerId, garden.place == place else { return }
        weather = reading
        persist()
    }

    func showPending(_ tasks: [JournalTask]) {
        pendingTasks = JournalPageKt.withoutSampleCoaching(tasks: tasks).map(JournalBridge.card)
    }

    func record(task: JournalCard, outcome: TaskOutcome, reason: String?) {
        let taped = photos.filter { $0.taskId == task.id || $0.taskId.isEmpty }
        pendingTasks.removeAll { $0.id == task.id }
        let key = gardenDayKey
        let line = DiaryLine(
            id: UUID(),
            taskId: task.id,
            title: task.title,
            outcome: outcome,
            reason: reason,
            note: shortNote.isEmpty ? nil : shortNote,
            photoJPEG: taped.last?.jpeg
        )
        if let index = diaryDays.firstIndex(where: { $0.id == key }) {
            diaryDays[index].lines.append(line)
        } else {
            diaryDays.append(
                JournalDiaryDay(
                    id: key,
                    date: JournalDayFormat.date(from: key, timezone: gardenTimezone),
                    weather: weather,
                    lines: [line]
                )
            )
        }
        persist()
        queueMark(line, day: key)
    }

    func queueMark(_ line: DiaryLine, day: String) {
        let mark = OfflineMark(
            taskKey: line.taskId,
            occurredAt: JournalBridge.isoNow(),
            answer: line.outcome == .done ? OfflineQueueKt.ANSWER_DONE : OfflineQueueKt.ANSWER_DECLINED,
            answeredOn: day,
            note: line.note,
            photoPath: nil,
            synced: false,
            reason: line.reason
        )
        offlineQueue.enqueue(mark: mark)
        persistMarks()
        Task { await syncAccount() }
    }
}
