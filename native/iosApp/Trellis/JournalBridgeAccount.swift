import Foundation
import Shared

extension JournalBridge {
    static let centimetreUnit = "cm"

    static func setupDrafts(from garden: GardenDraft) -> [SetupDraft] {
        garden.spaces.map { setupDraft(of: $0, in: garden) }
    }

    static func ledger(_ ledger: GardenLedger, ownedBy userId: String) -> GardenLedger {
        GardenLedger(
            ownerId: userId,
            gardenOnAccount: ledger.gardenOnAccount,
            deleteWaiting: ledger.deleteWaiting,
            spaces: ledger.spaces,
            removals: ledger.removals
        )
    }

    /// Puts the account's spaces and setup answers into this phone's garden. An answer the account
    /// does not have leaves the phone's own.
    static func garden(_ held: GardenDraft, holding drafts: [SetupDraft]) -> GardenDraft {
        guard let answers = drafts.last else { return held }
        var garden = held
        garden.spaces = drafts.enumerated().map { index, draft in
            space(from: draft, held: held.spaces.indices.contains(index) ? held.spaces[index] : nil)
        }
        garden.place = answers.location.map(phonePlace) ?? held.place
        garden.alreadyGrowing = answers.alreadyGrowing?.boolValue
        garden.existingDescription = answers.existingDescription ?? ""
        garden.startMethod = answers.startMethod ?? held.startMethod
        if !held.setupComplete, let time = journalTime(from: answers) {
            garden.time = time
            garden.timeChosen = true
        }
        garden.spacesSeen = true
        garden.reviewAccepted = true
        garden.setupComplete = true
        return garden
    }

    static func diaryDay(_ day: AnsweredDay, timezone: String?) -> JournalDiaryDay {
        JournalDiaryDay(
            id: day.day,
            date: JournalDayFormat.date(from: day.day, timezone: timezone),
            weather: day.weather.map(weatherReading),
            lines: day.answers.map { answer in
                DiaryLine(
                    id: UUID(),
                    taskId: answer.taskId,
                    title: answer.wording,
                    outcome: answer.outcome == OfflineQueueKt.ANSWER_DONE ? .done : .notDone,
                    reason: answer.reason,
                    note: nil,
                    photoJPEG: nil
                )
            }
        )
    }

    private static func space(from draft: SetupDraft, held: JournalSpace?) -> JournalSpace {
        JournalSpace(
            id: held?.id ?? UUID(),
            kind: kind(draft.exposure),
            outdoorPlace: choice(draft.outdoorsPlace),
            greenhousePlace: choice(draft.greenhouseKind),
            plants: draft.plants.map(\.name),
            container: draft.container.map(pot) ?? .blank(),
            extraContainers: draft.extraContainers.map(pot)
        )
    }

    private static func pot(_ container: DraftContainer) -> JournalPot {
        JournalPot(
            name: container.name ?? "",
            shape: choice(container.shape),
            material: choice(container.material),
            place: choice(container.place),
            widthCm: centimetres(container.width, unit: container.widthUnit),
            heightCm: centimetres(container.height, unit: container.heightUnit),
            measurementsShown: container.width != nil || container.height != nil
        )
    }

    /// Finds this phone's choice for the account's word. The phone keeps `frontYard` where the
    /// account keeps `front_yard`.
    private static func choice<Choice: CaseIterable & RawRepresentable>(_ word: String?) -> Choice?
    where Choice.RawValue == String {
        guard let word else { return nil }
        let wanted = AccountGardenKt.accountWord(choice: word)
        return Choice.allCases.first { AccountGardenKt.accountWord(choice: $0.rawValue) == wanted }
    }

    private static func kind(_ exposure: String?) -> SpaceKind? {
        switch exposure {
        case GardenKt.EXPOSURE_OUTDOOR: .outdoors
        case GardenKt.EXPOSURE_GREENHOUSE: .greenhouse
        case GardenKt.EXPOSURE_INDOOR: .indoors
        default: nil
        }
    }

    private static func centimetres(_ size: KotlinDouble?, unit: String?) -> Int? {
        guard let size = size?.doubleValue else { return nil }
        let inCentimetres = unit == centimetreUnit ? size : size * LengthFormat.centimetresPerInch
        return Int(inCentimetres.rounded())
    }

    /// Reads the time in a period this phone can show. Hours a day become minutes a day.
    private static func journalTime(from draft: SetupDraft) -> JournalTime? {
        guard let amount = draft.timeAmount?.intValue else { return nil }
        let inHours = draft.timeUnit == hourUnit
        if draft.timePeriod == weekPeriod {
            return JournalTime(amount: amount, period: inHours ? .onceAWeek : .minutesAWeek)
        }
        return JournalTime(amount: inHours ? amount * minutesPerHour : amount, period: .minutesADay)
    }

    private static let minutesPerHour = 60
}
