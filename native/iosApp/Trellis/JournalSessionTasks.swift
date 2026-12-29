import Foundation
import Shared

extension JournalSession {
    func markDone() {
        guard let task = todayTask else { return }
        record(task: task, outcome: .done, reason: nil)
        closeTask()
    }

    func keepNotDone(reason: String) {
        let kept = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let task = todayTask, !kept.isEmpty else { return }
        record(task: task, outcome: .notDone, reason: kept)
        closeTask()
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
        let day = gardenDayKey
        let reading = await weatherService.reading(for: place, day: day)
        guard let reading, ledger.ownerId == ownerId, garden.place == place else { return }
        heldWeather = reading
        heldWeatherDay = day
        persist()
    }

    private func closeTask() {
        showsMore = false
        showsAction = false
        showsNotDone = false
    }

    func record(task: JournalCard, outcome: TaskOutcome, reason: String?) {
        let taped = photos.filter { $0.taskId == task.id || $0.taskId.isEmpty }
        heldPage = HeldPageKt.pageWithoutTask(held: heldPage, taskId: task.id)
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
            answer: accountOutcome(of: line),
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

    private func accountOutcome(of line: DiaryLine) -> String {
        guard line.outcome == .notDone else { return OfflineQueueKt.ANSWER_DONE }
        return OfflineQueueKt.notDoneOutcome(reason: line.reason ?? "", notEnoughTime: JournalCopy.notEnoughTime)
    }
}
