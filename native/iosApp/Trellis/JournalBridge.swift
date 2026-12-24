import Foundation
import Shared

enum JournalBridge {
    static let localUserId = "local-phone"
    static let localToken = "local"
    static let yearMs: Int64 = 365 * 24 * 60 * 60 * 1000
    static let minuteUnit = "minute"
    static let hourUnit = "hour"
    static let dayPeriod = "day"
    static let weekPeriod = "week"
    static let cropSlugSeparator = "-"

    static func nowEpochMs() -> Int64 {
        Int64(Date().timeIntervalSince1970 * 1000)
    }

    static func sessionState(from store: SessionStore) -> SessionState {
        SessionKt.sessionStateFrom(store: store)
    }

    static func sharedPlace(_ place: JournalPlace) -> GardenPlace? {
        guard let latitude = place.latitude, let longitude = place.longitude else { return nil }
        return GardenPlace(
            label: place.label,
            latitude: latitude,
            longitude: longitude,
            timezone: place.timezone,
            country: place.country,
            admin1: place.admin1,
            source: place.source
        )
    }

    static func phonePlace(_ place: GardenPlace) -> JournalPlace {
        JournalPlace(
            label: place.label,
            latitude: place.latitude,
            longitude: place.longitude,
            timezone: place.timezone,
            country: place.country,
            admin1: place.admin1,
            source: place.source
        )
    }

    static func setupDraft(from garden: GardenDraft) -> SetupDraft {
        let space = garden.spaces[garden.currentSpaceIndex]
        let time = timeParts(garden.time, chosen: garden.timeChosen)
        return SetupDraft(
            location: garden.place.flatMap(sharedPlace),
            usedTypedLocation: garden.usedTypedLocation,
            exposure: exposure(space.kind),
            outdoorsPlace: space.outdoorPlace?.rawValue,
            greenhouseKind: space.greenhousePlace?.rawValue,
            plants: space.plants.map { DraftPlant(cropSlug: cropSlug($0), name: $0) },
            container: draftContainer(space.container),
            spacesSeen: garden.spacesSeen,
            timeAmount: time.amount,
            timeUnit: time.unit,
            timePeriod: time.period,
            reviewAccepted: garden.reviewAccepted
        )
    }

    static func openingRoute(store: SessionStore, garden: GardenDraft) -> JournalRoute {
        let destination = SessionKt.openingDestination(
            session: sessionState(from: store),
            setup: setupDraft(from: garden),
            gardenSaved: garden.setupComplete
        )
        return JournalRoute.from(destination)
    }

    static func allowed(_ route: JournalRoute, store: SessionStore) -> Bool {
        guard let destination = route.destination else { return false }
        return SessionKt.destinationAllowed(session: sessionState(from: store), destination: destination)
    }

    static func weatherReading(_ weather: DayWeather) -> WeatherReading {
        WeatherReading(kind: weatherKind(weather.word), celsius: weather.temperatureC)
    }

    static func dayWeather(_ reading: WeatherReading) -> DayWeather {
        DayWeather(word: reading.kind.rawValue, temperatureC: reading.celsius)
    }

    static func weatherKind(_ word: String) -> WeatherKind {
        switch word {
        case DayForecastKt.WEATHER_SUNNY: .sunny
        case DayForecastKt.WEATHER_RAINY: .rainy
        case DayForecastKt.WEATHER_FOGGY: .foggy
        case DayForecastKt.WEATHER_SNOWY: .snowy
        default: .overcast
        }
    }

    static func card(from task: JournalTask) -> JournalCard {
        JournalCard(
            id: task.id,
            title: task.headline,
            detail: task.body,
            actionName: actionName(task),
            footnotes: footnotes(for: task)
        )
    }

    static func releasedTask(
        id: String,
        headline: String,
        body: String,
        day: String
    ) -> JournalTask {
        JournalTask(
            id: id,
            spaceId: "local",
            plantingId: nil,
            headline: headline,
            body: body,
            instructions: body,
            successCriterion: body,
            templateId: id,
            status: JournalTaskKt.TASK_STATUS_RELEASED,
            windowStart: day,
            windowEnd: day,
            weatherDependent: true,
            diaryHeadline: headline,
            diaryNote: nil
        )
    }

    static func todayPage(
        day: String,
        weather: WeatherReading?,
        pending: [JournalTask],
        offline: Bool
    ) -> TodayPage {
        JournalTaskKt.todayPageFrom(
            day: day,
            weather: weather.map(dayWeather),
            pending: pending,
            offline: offline
        )
    }

    static func localSession(provider: SignInProvider, nowEpochMs: Int64) -> GardenerSession {
        GardenerSession(
            userId: localUserId,
            accessToken: localToken,
            refreshToken: localToken,
            expiresAtEpochMs: nowEpochMs + yearMs,
            provider: provider
        )
    }

    static func clerkSession(
        userId: String,
        provider: SignInProvider,
        nowEpochMs: Int64
    ) -> GardenerSession {
        GardenerSession(
            userId: userId,
            accessToken: localToken,
            refreshToken: localToken,
            expiresAtEpochMs: nowEpochMs + yearMs,
            provider: provider
        )
    }

    static func isLocal(_ session: GardenerSession) -> Bool {
        session.userId == localUserId || session.accessToken == localToken
    }

    static func cropSlug(_ name: String) -> String {
        name.lowercased().replacingOccurrences(of: " ", with: cropSlugSeparator)
    }

    static func isoNow() -> String {
        ISO8601DateFormatter().string(from: Date())
    }

    private static func exposure(_ kind: SpaceKind?) -> String? {
        switch kind {
        case .outdoors: GardenKt.EXPOSURE_OUTDOOR
        case .greenhouse: GardenKt.EXPOSURE_GREENHOUSE
        case .indoors: GardenKt.EXPOSURE_INDOOR
        case nil: nil
        }
    }

    private static func draftContainer(_ pot: JournalPot) -> DraftContainer? {
        guard pot.isReady else { return nil }
        return DraftContainer(
            name: pot.optionalName,
            shape: pot.shape?.rawValue,
            material: pot.material?.rawValue,
            place: pot.place?.rawValue,
            width: pot.widthCm.map { KotlinDouble(double: Double($0)) },
            widthUnit: pot.widthCm == nil ? nil : "cm",
            height: pot.heightCm.map { KotlinDouble(double: Double($0)) },
            heightUnit: pot.heightCm == nil ? nil : "cm"
        )
    }

    private static func timeParts(_ time: JournalTime, chosen: Bool) -> JournalTimeParts {
        guard chosen else { return JournalTimeParts(amount: nil, unit: nil, period: nil) }
        switch time.period {
        case .minutesADay:
            return JournalTimeParts(
                amount: KotlinInt(int: Int32(time.amount)),
                unit: minuteUnit,
                period: dayPeriod
            )
        case .minutesAWeek:
            return JournalTimeParts(
                amount: KotlinInt(int: Int32(time.amount)),
                unit: minuteUnit,
                period: weekPeriod
            )
        case .onceAWeek:
            return JournalTimeParts(amount: KotlinInt(int: 1), unit: hourUnit, period: weekPeriod)
        }
    }

    private static func actionName(_ task: JournalTask) -> String {
        if task.templateId == "frost-cover" || task.id == "frost-cover" { return JournalCopy.howToCover }
        if task.templateId == "water-beans" || task.id == "water-beans" { return JournalCopy.howToWater }
        return JournalCopy.howToDoThis
    }

    private static func footnotes(for task: JournalTask) -> [Footnote] {
        let lower = task.headline.lowercased()
        var notes: [Footnote] = []
        if lower.contains("cover") {
            notes.append(Footnote(number: notes.count + 1, word: "cover", meaning: JournalCopy.coverNote))
        }
        if lower.contains("frost") {
            notes.append(Footnote(number: notes.count + 1, word: "frost", meaning: JournalCopy.frostNote))
        } else if lower.contains("tonight") {
            notes.append(Footnote(number: notes.count + 1, word: "tonight", meaning: JournalCopy.frostNote))
        }
        if lower.contains("soak") {
            notes.append(Footnote(number: notes.count + 1, word: "soak", meaning: JournalCopy.soakNote))
        }
        return notes
    }
}

private struct JournalTimeParts {
    let amount: KotlinInt?
    let unit: String?
    let period: String?
}
