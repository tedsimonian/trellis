import Foundation
import Shared
import Testing
@testable import Trellis

private let frostNight = "2026-12-28"
private let nextDay = "2026-12-29"

@Test func aFrostTaskNeverShowsOnAnotherNight() {
    let frost = pageTask(headline: "Bring the lettuce in", day: frostNight)
    let held = HeldPage(askedFor: frostNight, writtenFor: frostNight, tasks: [frost])
    #expect(page(on: frostNight, held: held).task?.headline == "Bring the lettuce in")
    #expect(page(on: nextDay, held: held).task == nil)
}

@Test func aGardenerWithNoPageYetIsToldNothingIsWritten() {
    let unwritten = HeldPage(askedFor: nextDay, writtenFor: nil, tasks: [])
    let answered = HeldPage(askedFor: nextDay, writtenFor: nextDay, tasks: [])
    #expect(page(on: nextDay, held: unwritten).kind == .notWrittenYet)
    #expect(page(on: nextDay, held: answered).kind == .writtenTasksDone)
}

@Test func notesAndHowToComeFromTheTask() {
    let task = pageTask(headline: "Pinch the basil", day: nextDay)
    let card = JournalBridge.card(from: task)
    #expect(card.footnotes.map(\.word) == ["pinch"])
    #expect(card.actionName == "How to pinch")
}

@MainActor
@Test func anAnswerTakesTheTaskOffTodayAndTooLittleTimeOnlyPutsItOff() {
    let session = JournalSession.live()
    session.clearGarden()
    session.offlineQueue.restore(stored: [])
    let day = session.gardenDayKey
    let first = pageTask(headline: "Water the basil", day: day)
    let second = pageTask(headline: "Bring the lettuce in", day: day)
    session.heldPage = HeldPage(askedFor: day, writtenFor: day, tasks: [first, second])

    session.keepNotDone(reason: JournalCopy.notEnoughTime)
    #expect(session.todayTask?.title == "Bring the lettuce in")
    #expect(session.offlineQueue.pending().map(\.answer) == [OfflineQueueKt.ANSWER_NOT_TODAY])

    session.markDone()
    #expect(session.todayPage.kind == .writtenTasksDone)
    session.clearGarden()
    session.offlineQueue.restore(stored: [])
    session.persist()
}

@MainActor
@Test func yesterdaysWeatherNeverStandsForToday() {
    let session = JournalSession.live()
    session.heldWeather = WeatherReading(kind: .sunny, celsius: 9)
    session.heldWeatherDay = session.gardenDayKey
    #expect(session.weather?.celsius == 9)
    session.heldWeatherDay = "2020-01-01"
    #expect(session.weather == nil)
}

private func page(on day: String, held: HeldPage) -> TodayPage {
    let today = GardenToday(day: day, weather: nil, offline: false, askedAccount: true)
    return JournalTaskKt.todayPageFrom(today: today, held: held)
}

private func pageTask(headline: String, day: String) -> JournalTask {
    JournalTask(
        id: UUID().uuidString,
        spaceId: "",
        plantingId: nil,
        headline: headline,
        body: "",
        instructions: "",
        successCriterion: "",
        templateId: "",
        status: JournalTaskKt.TASK_STATUS_RELEASED,
        windowStart: day,
        windowEnd: day,
        weatherDependent: false,
        diaryHeadline: nil,
        diaryNote: nil,
        actionName: nil
    )
}
