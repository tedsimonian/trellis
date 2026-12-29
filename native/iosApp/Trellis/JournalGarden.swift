import Foundation

enum TimePeriod: String, Codable, CaseIterable {
    case minutesADay
    case hoursADay
    case minutesAWeek
    case onceAWeek

    var title: String {
        switch self {
        case .minutesADay: JournalCopy.minutesADay
        case .hoursADay: JournalCopy.hoursADay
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
    var alreadyGrowing: Bool?
    var existingDescription: String
    var startMethod: String?
    var startedAsNote: String?
    var spacesSeen: Bool
    var timeChosen: Bool
    var reviewAccepted: Bool
    var askedMoreContainers: Bool
    var addingFromBook: Bool
    var pendingContainer: JournalPot

    static func empty() -> GardenDraft {
        GardenDraft(
            place: nil,
            spaces: [.blank()],
            time: .starting(),
            setupComplete: false,
            usedTypedLocation: false,
            alreadyGrowing: nil,
            existingDescription: "",
            startMethod: nil,
            spacesSeen: false,
            timeChosen: false,
            reviewAccepted: false,
            askedMoreContainers: false,
            addingFromBook: false,
            pendingContainer: .blank()
        )
    }

    var currentSpaceIndex: Int { max(spaces.count - 1, 0) }

    init(
        place: JournalPlace?,
        spaces: [JournalSpace],
        time: JournalTime,
        setupComplete: Bool,
        usedTypedLocation: Bool,
        alreadyGrowing: Bool?,
        existingDescription: String,
        startMethod: String?,
        startedAsNote: String? = nil,
        spacesSeen: Bool,
        timeChosen: Bool,
        reviewAccepted: Bool,
        askedMoreContainers: Bool,
        addingFromBook: Bool,
        pendingContainer: JournalPot
    ) {
        self.place = place
        self.spaces = spaces
        self.time = time
        self.setupComplete = setupComplete
        self.usedTypedLocation = usedTypedLocation
        self.alreadyGrowing = alreadyGrowing
        self.existingDescription = existingDescription
        self.startMethod = startMethod
        self.startedAsNote = startedAsNote
        self.spacesSeen = spacesSeen
        self.timeChosen = timeChosen
        self.reviewAccepted = reviewAccepted
        self.askedMoreContainers = askedMoreContainers
        self.addingFromBook = addingFromBook
        self.pendingContainer = pendingContainer
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        place = try container.decodeIfPresent(JournalPlace.self, forKey: .place)
        spaces = try container.decodeIfPresent([JournalSpace].self, forKey: .spaces) ?? [.blank()]
        time = try container.decodeIfPresent(JournalTime.self, forKey: .time) ?? .starting()
        setupComplete = try container.decodeIfPresent(Bool.self, forKey: .setupComplete) ?? false
        usedTypedLocation = try container.decodeIfPresent(Bool.self, forKey: .usedTypedLocation) ?? false
        alreadyGrowing = try container.decodeIfPresent(Bool.self, forKey: .alreadyGrowing)
        existingDescription = try container.decodeIfPresent(String.self, forKey: .existingDescription) ?? ""
        startMethod = try container.decodeIfPresent(String.self, forKey: .startMethod)
        startedAsNote = try container.decodeIfPresent(String.self, forKey: .startedAsNote)
        spacesSeen = try container.decodeIfPresent(Bool.self, forKey: .spacesSeen) ?? false
        timeChosen = try container.decodeIfPresent(Bool.self, forKey: .timeChosen) ?? false
        reviewAccepted = try container.decodeIfPresent(Bool.self, forKey: .reviewAccepted) ?? false
        askedMoreContainers = try container.decodeIfPresent(Bool.self, forKey: .askedMoreContainers) ?? false
        addingFromBook = try container.decodeIfPresent(Bool.self, forKey: .addingFromBook) ?? false
        pendingContainer = try container.decodeIfPresent(JournalPot.self, forKey: .pendingContainer) ?? .blank()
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
    var instructions: String
    var actionName: String
    var footnotes: [Footnote]

    init(
        id: String,
        title: String,
        detail: String,
        instructions: String,
        actionName: String,
        footnotes: [Footnote]
    ) {
        self.id = id
        self.title = title
        self.detail = detail
        self.instructions = instructions
        self.actionName = actionName
        self.footnotes = footnotes
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        title = try container.decode(String.self, forKey: .title)
        detail = try container.decode(String.self, forKey: .detail)
        instructions = try container.decodeIfPresent(String.self, forKey: .instructions) ?? detail
        actionName = try container.decode(String.self, forKey: .actionName)
        footnotes = try container.decode([Footnote].self, forKey: .footnotes)
    }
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
    var weather: WeatherReading?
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

    mutating func chooseUnits(for country: String) {
        let usesImperial = Self.imperialCountries.contains(country)
        temperature = usesImperial ? .fahrenheit : .celsius
        length = usesImperial ? .inches : .centimetres
    }

    private static let imperialCountries: Set<String> = ["US", "LR", "MM"]
}

struct TapedPhoto: Codable, Equatable, Identifiable {
    var id: UUID
    var jpeg: Data
    var tiltDegrees: Double
    var taskId: String

    init(id: UUID, jpeg: Data, tiltDegrees: Double, taskId: String) {
        self.id = id
        self.jpeg = jpeg
        self.tiltDegrees = tiltDegrees
        self.taskId = taskId
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(UUID.self, forKey: .id)
        jpeg = try container.decode(Data.self, forKey: .jpeg)
        tiltDegrees = try container.decode(Double.self, forKey: .tiltDegrees)
        taskId = try container.decodeIfPresent(String.self, forKey: .taskId) ?? ""
    }
}

enum FreeAccount {
    static let plantLimit = 10
    static let spaceLimit = 1
}

enum JournalDayFormat {
    static func written(_ date: Date, timezone: String?) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_GB")
        formatter.timeZone = zone(timezone)
        formatter.dateFormat = "EEEE, d MMMM yyyy"
        return formatter.string(from: date)
    }

    static func key(_ date: Date, timezone: String?) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = zone(timezone)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    static func date(from key: String, timezone: String?) -> Date {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = zone(timezone)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.date(from: key) ?? Date()
    }

    private static func zone(_ timezone: String?) -> TimeZone {
        timezone.flatMap(TimeZone.init(identifier:)) ?? .current
    }
}
