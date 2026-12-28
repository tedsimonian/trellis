import Shared
import Testing
@testable import Trellis

@Test func todaysCoachingHoldsNoSampleTasks() {
    #expect(TodayPlanKt.todaysCoaching().isEmpty)
}

@Test func sampleFrostAndWateringTasksLeaveThePage() {
    let frost = JournalBridge.releasedTask(
        id: "frost-cover",
        headline: "Cover the tomatoes tonight",
        body: "A frost is coming.",
        day: "2026-12-22"
    )
    let real = JournalBridge.releasedTask(
        id: "cover",
        headline: "Cover the seedlings",
        body: "A cold night is coming.",
        day: "2026-12-22"
    )
    let kept = JournalPageKt.withoutSampleCoaching(tasks: [frost, real])
    #expect(kept.map(\.id) == ["cover"])
}

@Test func notesAndHowToComeFromTheTask() {
    let task = JournalBridge.releasedTask(
        id: "pinch",
        headline: "Pinch the basil",
        body: "Take the growing tip.",
        day: "2026-12-22"
    )
    let notes = JournalPageKt.notesFor(task: task)
    #expect(notes.map(\.word) == ["pinch"])
    #expect(JournalPageKt.howToLink(headline: "Pinch the basil") == "How to pinch")
}
