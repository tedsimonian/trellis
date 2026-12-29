import Foundation

enum TimePeriod: String, Codable, CaseIterable {
    case minutesADay
    case minutesAWeek
    case onceAWeek

    var title: String {
        switch self {
        case .minutesADay: JournalCopy.minutesADay
        case .minutesAWeek: JournalCopy.minutesAWeek
        case .onceAWeek: JournalCopy.onceAWeek
        }
    }
}

struct JournalTime: Codable, Equatable {
    var amount: Int
    var period: TimePeriod

    static let startingAmount = 15
    static let minAmount = 1
    static let maxAmount = 180

    static func starting() -> JournalTime {
        JournalTime(amount: startingAmount, period: .minutesADay)
    }

    var summary: String {
        "\(amount) \(period.title)"
    }
}

struct GardenDraft: Codable, Equatable {
    var place: JournalPlace?
    var spaces: [JournalSpace]
    var time: JournalTime
    var setupComplete: Bool
    var usedTypedLocation: Bool
    var spacesSeen: Bool
    var timeChosen: Bool
    var reviewAccepted: Bool

    static func empty() -> GardenDraft {
        GardenDraft(
            place: nil,
            spaces: [.blank()],
            time: .starting(),
            setupComplete: false,
            usedTypedLocation: false,
            spacesSeen: false,
            timeChosen: false,
            reviewAccepted: false
        )
    }

    var currentSpaceIndex: Int { max(spaces.count - 1, 0) }

    init(
        place: JournalPlace?,
        spaces: [JournalSpace],
        time: JournalTime,
        setupComplete: Bool,
        usedTypedLocation: Bool,
        spacesSeen: Bool,
        timeChosen: Bool,
        reviewAccepted: Bool
    ) {
        self.place = place
        self.spaces = spaces
        self.time = time
        self.setupComplete = setupComplete
        self.usedTypedLocation = usedTypedLocation
        self.spacesSeen = spacesSeen
        self.timeChosen = timeChosen
        self.reviewAccepted = reviewAccepted
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        place = try container.decodeIfPresent(JournalPlace.self, forKey: .place)
        spaces = try container.decodeIfPresent([JournalSpace].self, forKey: .spaces) ?? [.blank()]
        time = try container.decodeIfPresent(JournalTime.self, forKey: .time) ?? .starting()
        setupComplete = try container.decodeIfPresent(Bool.self, forKey: .setupComplete) ?? false
        usedTypedLocation = try container.decodeIfPresent(Bool.self, forKey: .usedTypedLocation) ?? false
        spacesSeen = try container.decodeIfPresent(Bool.self, forKey: .spacesSeen) ?? false
        timeChosen = try container.decodeIfPresent(Bool.self, forKey: .timeChosen) ?? false
        reviewAccepted = try container.decodeIfPresent(Bool.self, forKey: .reviewAccepted) ?? false
    }
}

struct Footnote: Codable, Equatable, Identifiable {
    var number: Int
    var word: String
    var meaning: String

    var id: Int { number }
}

struct JournalCard: Codable, Equatable, Identifiable {
    var id: String
    var title: String
    var detail: String
    var actionName: String
    var footnotes: [Footnote]
}

enum TaskOutcome: String, Codable {
    case done
    case notDone
}

struct DiaryLine: Codable, Equatable, Identifiable {
    var id: UUID
    var taskId: String
    var title: String
    var outcome: TaskOutcome
    var reason: String?
    var note: String?
    var photoJPEG: Data?
}

struct JournalDiaryDay: Codable, Equatable, Identifiable {
    var id: String
    var date: Date
    var weather: WeatherReading
    var lines: [DiaryLine]
}

struct JournalPrefs: Codable, Equatable {
    var theme: JournalLook
    var temperature: JournalTemperature
    var length: JournalLength
    var notificationsOn: Bool

    static func starting() -> JournalPrefs {
        let usesImperial = Locale.current.measurementSystem == .us
        return JournalPrefs(
            theme: .cleanWhite,
            temperature: usesImperial ? .fahrenheit : .celsius,
            length: usesImperial ? .inches : .centimetres,
            notificationsOn: true
        )
    }
}

struct TapedPhoto: Codable, Equatable, Identifiable {
    var id: UUID
    var jpeg: Data
    var tiltDegrees: Double
}

enum FreeAccount {
    static let plantLimit = 10
    static let spaceLimit = 1
}

enum JournalDayFormat {
    static func written(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_GB")
        formatter.dateFormat = "EEEE, d MMMM yyyy"
        return formatter.string(from: date)
    }

    static func key(_ date: Date) -> String {
        key(date, timeZone: .current)
    }

    static func key(_ date: Date, timeZone: TimeZone) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = timeZone
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
}
