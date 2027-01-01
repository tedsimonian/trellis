import Foundation
import Shared

enum JournalBridge {
    static let localToken = "local"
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
        setupDraft(of: garden.spaces[garden.currentSpaceIndex], in: garden)
    }

    static func setupDraft(of space: JournalSpace, in garden: GardenDraft) -> SetupDraft {
        let time = timeParts(garden.time, chosen: garden.timeChosen)
        return SetupDraft(
            location: garden.place.flatMap(sharedPlace),
            usedTypedLocation: garden.usedTypedLocation,
            alreadyGrowing: garden.alreadyGrowing.map { KotlinBoolean(bool: $0) },
            existingDescription: garden.existingDescription.isEmpty ? nil : garden.existingDescription,
            exposure: exposure(space.kind),
            outdoorsPlace: space.outdoorPlace?.rawValue,
            greenhouseKind: space.greenhousePlace?.rawValue,
            plants: space.plants.map { draftPlant($0, start: space.plantStarts[$0], in: garden) },
            startMethod: garden.startMethod,
            container: draftContainer(space.container),
            extraContainers: space.extraContainers.map(draftContainer),
            spacesSeen: garden.spacesSeen,
            timeAmount: time.amount,
            timeUnit: time.unit,
            timePeriod: time.period,
            reviewAccepted: garden.reviewAccepted,
            startedAsNote: garden.startedAsNote
        )
    }

    private static func draftPlant(_ name: String, start: PlantStart?, in garden: GardenDraft) -> DraftPlant {
        DraftPlant(
            cropSlug: cropSlug(name),
            name: name,
            startMethod: start?.method ?? garden.startMethod,
            containerIndex: 0,
            startedAsNote: start == nil ? garden.startedAsNote : start?.note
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
            instructions: task.instructions,
            actionName: howToLink(task.headline),
            footnotes: footnotes(for: task)
        )
    }

    static func howToLink(_ headline: String) -> String {
        JournalPageKt.howToLink(headline: headline)
    }

    static func withoutSampleCards(_ cards: [JournalCard]) -> [JournalCard] {
        cards.filter { !JournalPageKt.isSampleCoaching(id: $0.id) }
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

    static func isLocal(_ session: GardenerSession) -> Bool {
        SessionKt.isLocalSession(session: session)
    }

    static func isSignedIn(_ session: GardenerSession) -> Bool {
        SessionKt.isSignedInSession(session: session)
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

    private static func draftContainer(_ pot: JournalPot) -> DraftContainer {
        DraftContainer(
            name: pot.optionalName,
            shape: pot.shape?.rawValue,
            material: pot.material?.rawValue,
            place: pot.place?.rawValue,
            width: pot.widthCm.map { KotlinDouble(double: Double($0)) },
            widthUnit: pot.widthCm == nil ? nil : centimetreUnit,
            height: pot.heightCm.map { KotlinDouble(double: Double($0)) },
            heightUnit: pot.heightCm == nil ? nil : centimetreUnit
        )
    }

    private static func timeParts(_ time: JournalTime, chosen: Bool) -> JournalTimeParts {
        guard chosen else { return JournalTimeParts(amount: nil, unit: nil, period: nil) }
        let period = switch time.period {
        case .minutesADay, .hoursADay: SetupDraftKt.TIME_A_DAY
        case .minutesAWeek: SetupDraftKt.TIME_A_WEEK
        case .onceAWeek: SetupDraftKt.TIME_ONCE_A_WEEK
        }
        return JournalTimeParts(
            amount: KotlinInt(int: Int32(time.amount)),
            unit: time.period == .hoursADay ? SetupDraftKt.TIME_HOUR : SetupDraftKt.TIME_MINUTE,
            period: period
        )
    }

    private static func footnotes(for task: JournalTask) -> [Footnote] {
        JournalPageKt.notesFor(task: task).enumerated().map { index, note in
            Footnote(number: index + 1, word: note.word, meaning: note.meaning)
        }
    }
}

private struct JournalTimeParts {
    let amount: KotlinInt?
    let unit: String?
    let period: String?
}
