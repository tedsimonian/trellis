import Shared
import Testing

@Test func samplePlanKeepsTheDailyPromiseAndAFrostTask() {
    let plan = TodayPlanKt.sampleTodayPlan()
    #expect(plan.greeting == "Today")
    #expect(plan.placeLine.contains("what to do in your garden today"))
    #expect(plan.tasks.first?.id == "frost-cover")
}
