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
        let ordered = diaryPages
        guard let index = ordered.firstIndex(where: { $0.id == dayId }) else { return }
        let nextIndex = toOlder ? index + 1 : index - 1
        guard ordered.indices.contains(nextIndex) else { return }
        route = .past(ordered[nextIndex].id)
    }

    func refreshWeather() async {
        guard let place = garden.place else { return }
        let ownerId = ledger.ownerId
        let reading = await weatherService.reading(for: place, day: gardenDayKey)
        guard ledger.ownerId == ownerId, garden.place == place else { return }
        weather = reading
        persist()
    }

    func showPending(_ tasks: [JournalTask]) {
        pendingTasks = JournalPageKt.withoutSampleCoaching(tasks: tasks).map(JournalBridge.card)
    }

    func record(task: JournalCard, outcome: TaskOutcome, reason: String?) {
        pendingTasks.removeAll { $0.id == task.id }
        let key = gardenDayKey
        let line = DiaryLine(
            id: UUID(),
            taskId: task.id,
            title: task.title,
            outcome: outcome,
            reason: reason,
            note: shortNote.isEmpty ? nil : shortNote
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
        photos = JournalPhotoKt.photosAnswered(photos: photos, taskId: task.id, day: key)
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
            photoPath: photoPath(taskId: line.taskId, day: day),
            synced: false,
            reason: line.reason
        )
        offlineQueue.enqueue(mark: mark)
        persistMarks()
        Task { await syncAccount() }
    }

    private func photoPath(taskId: String, day: String) -> String? {
        JournalPhotoKt.photosBesideTask(photos: photos, taskId: taskId, day: day)
            .last
            .map { JournalPhotoKt.photoFileName(photoId: $0.id) }
    }
}
