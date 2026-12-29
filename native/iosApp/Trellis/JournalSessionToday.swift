import Foundation
import Shared

private let pageAskIntervalSeconds: TimeInterval = 300

extension JournalSession {
    var todayPage: TodayPage {
        let today = GardenToday(
            day: gardenDayKey,
            weather: weather.map(JournalBridge.dayWeather),
            offline: offline,
            askedAccount: askedAccountOn == gardenDayKey
        )
        return JournalTaskKt.todayPageFrom(today: today, held: heldPage)
    }

    var waitingHeadline: String? {
        TaskNoticeKt.pendingTaskNoticeHeadline(day: gardenDayKey, held: heldPage)
    }

    /// Turns to the new page when the garden's day changes, asks again for a page that has not come
    /// yet, and sends again an answer a lost connection kept here. Called over and over while the
    /// app is open.
    func checkDay(now: Date = Date()) {
        let shown = gardenDayKey
        checkedAt = now
        let waitedEnough = now.timeIntervalSince(pageAskedAt) >= pageAskIntervalSeconds
        let askAgain = waitedEnough && JournalTaskKt.awaitsPage(kind: todayPage.kind)
        let sendAgain = !offline && !AccountSyncKt.answersToSend(marks: offlineQueue.snapshot()).isEmpty
        guard gardenDayKey != shown || askAgain || sendAgain else { return }
        pageAskedAt = now
        Task { await syncAccount() }
    }

    /// Holds what the account answered about today. The phone's own weather reading for that day
    /// wins, because it is newer.
    func keepPage(_ read: TodayRead, askedFor: String) {
        heldPage = HeldPageKt.heldPageFrom(read: read, askedFor: askedFor, marks: offlineQueue.snapshot())
        guard let day = read.day, let written = read.weather, heldWeatherDay != day else { return }
        heldWeather = JournalBridge.weatherReading(written)
        heldWeatherDay = day
    }
}
