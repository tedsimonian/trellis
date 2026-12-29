import Shared
import Testing

@Test func aFrostCoverIsRemindedInTheAfternoon() {
    let task = frostCoverTask()
    let planned = TaskNoticeKt.plannedTaskReminders(
        pending: [task],
        day: "2026-12-29",
        pageDay: "2026-12-29",
        alreadySent: Set<String>(),
    )
    #expect(planned.count == 1)
    #expect(planned.first?.hour == TaskNoticeKt.FROST_TASK_REMINDER_HOUR)
}

@Test func anAnsweredTaskDoesNotRemind() {
    let task = frostCoverTask(status: TaskNoticeStatus.completed)
    let planned = TaskNoticeKt.plannedTaskReminders(
        pending: [task],
        day: "2026-12-29",
        pageDay: "2026-12-29",
        alreadySent: Set<String>(),
    )
    #expect(planned.isEmpty)
}

private func frostCoverTask(status: String = TaskNoticeStatus.released) -> JournalTask {
    JournalTask(
        id: "cover",
        spaceId: "space-1",
        plantingId: "planting-1",
        headline: "Cover the tomatoes tonight",
        body: "A frost is coming.",
        instructions: "Put the cover on before dark.",
        successCriterion: "The tomatoes are covered.",
        templateId: "frost.protect.cover",
        status: status,
        windowStart: "2026-12-29T00:00:00Z",
        windowEnd: "2026-12-30T00:00:00Z",
        weatherDependent: true,
        diaryHeadline: nil,
        diaryNote: nil,
    )
}

private enum TaskNoticeStatus {
    static let released = "released"
    static let completed = "completed"
}
