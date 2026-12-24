import Foundation

struct JournalPlace: Codable, Equatable, Identifiable {
    var label: String
    var latitude: Double?
    var longitude: Double?
    var timezone: String
    var country: String
    var admin1: String?
    var source: String

    var id: String { label }

    init(
        label: String,
        latitude: Double?,
        longitude: Double?,
        timezone: String = "UTC",
        country: String = "ZZ",
        admin1: String? = nil,
        source: String = "manual"
    ) {
        self.label = label
        self.latitude = latitude
        self.longitude = longitude
        self.timezone = timezone
        self.country = country
        self.admin1 = admin1
        self.source = source
    }
}

enum SpaceKind: String, Codable {
    case outdoors
    case indoors
    case greenhouse
}

enum OutdoorPlace: String, Codable, CaseIterable, Identifiable {
    case backyard
    case frontYard
    case porch
    case balcony
    case rooftop
    case anotherOpenPlace

    var id: String { rawValue }

    var title: String {
        switch self {
        case .backyard: JournalCopy.backyard
        case .frontYard: JournalCopy.frontYard
        case .porch: JournalCopy.porch
        case .balcony: JournalCopy.balcony
        case .rooftop: JournalCopy.rooftop
        case .anotherOpenPlace: JournalCopy.anotherOpenPlace
        }
    }
}

enum JournalGreenhouse: String, Codable, CaseIterable, Identifiable {
    case glassHouse
    case leanTo
    case polytunnel

    var id: String { rawValue }

    var title: String {
        switch self {
        case .glassHouse: JournalCopy.glassHouse
        case .leanTo: JournalCopy.leanTo
        case .polytunnel: JournalCopy.polytunnel
        }
    }
}

enum ContainerShape: String, Codable, CaseIterable, Identifiable {
    case round
    case long
    case square

    var id: String { rawValue }

    var title: String {
        switch self {
        case .round: JournalCopy.round
        case .long: JournalCopy.long
        case .square: JournalCopy.square
        }
    }
}

enum ContainerMaterial: String, Codable, CaseIterable, Identifiable {
    case plastic
    case clay
    case terracotta
    case cement

    var id: String { rawValue }

    var title: String {
        switch self {
        case .plastic: JournalCopy.plastic
        case .clay: JournalCopy.clay
        case .terracotta: JournalCopy.terracotta
        case .cement: JournalCopy.cement
        }
    }
}

enum ContainerPlace: String, Codable, CaseIterable, Identifiable {
    case raisedBed
    case palletBed
    case inTheGround

    var id: String { rawValue }

    var title: String {
        switch self {
        case .raisedBed: JournalCopy.raisedBed
        case .palletBed: JournalCopy.palletBed
        case .inTheGround: JournalCopy.inTheGround
        }
    }
}

struct JournalPot: Codable, Equatable {
    var name: String
    var shape: ContainerShape?
    var material: ContainerMaterial?
    var place: ContainerPlace?
    var widthCm: Int?
    var heightCm: Int?
    var measurementsShown: Bool

    static func blank() -> JournalPot {
        JournalPot(
            name: "",
            shape: nil,
            material: nil,
            place: nil,
            widthCm: nil,
            heightCm: nil,
            measurementsShown: false
        )
    }

    var isReady: Bool {
        shape != nil && material != nil && place != nil
    }

    func summary(lengthUnit: JournalLength) -> String {
        let shapeName = shape?.title.lowercased() ?? ""
        let materialName = material?.title.lowercased() ?? ""
        var line = [shapeName, materialName, JournalCopyFromContainer.noun(place)]
            .filter { !$0.isEmpty }
            .joined(separator: " ")
        if let name = optionalName {
            line = "\(name), \(line)"
        }
        if let widthCm, let heightCm {
            let width = LengthFormat.display(cm: widthCm, unit: lengthUnit)
            let height = LengthFormat.display(cm: heightCm, unit: lengthUnit)
            line += ", \(width) \(JournalCopy.width.lowercased()), \(height) \(JournalCopy.height.lowercased())"
        }
        return line
    }

    var optionalName: String? {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}

enum JournalCopyFromContainer {
    static func noun(_ place: ContainerPlace?) -> String {
        guard let place else { return "" }
        switch place {
        case .raisedBed: return "raised bed"
        case .palletBed: return "pallet bed"
        case .inTheGround: return "in the ground"
        }
    }
}

enum LengthFormat {
    static let centimetresPerInch = 2.54
    static let defaultWidthCm = 30
    static let defaultHeightCm = 25
    static let stepCm = 1
    static let minCm = 1
    static let maxCm = 400

    static func display(cm: Int, unit: JournalLength) -> String {
        switch unit {
        case .centimetres:
            return "\(cm) cm"
        case .inches:
            let inches = Double(cm) / centimetresPerInch
            return "\(Int(inches.rounded())) in"
        }
    }

    static func unitLabel(_ unit: JournalLength) -> String {
        switch unit {
        case .centimetres: "cm"
        case .inches: "in"
        }
    }
}

struct JournalSpace: Codable, Equatable, Identifiable {
    var id: UUID
    var kind: SpaceKind?
    var outdoorPlace: OutdoorPlace?
    var greenhousePlace: JournalGreenhouse?
    var plants: [String]
    var container: JournalPot

    static func blank() -> JournalSpace {
        JournalSpace(
            id: UUID(),
            kind: nil,
            outdoorPlace: nil,
            greenhousePlace: nil,
            plants: [],
            container: .blank()
        )
    }

    var heading: String {
        switch kind {
        case .outdoors:
            if let outdoorPlace {
                return "\(JournalCopy.outdoors) · \(outdoorPlace.title.lowercased())"
            }
            return JournalCopy.outdoors
        case .indoors:
            return JournalCopy.indoors
        case .greenhouse:
            if let greenhousePlace {
                return "\(JournalCopy.greenhouse) · \(greenhousePlace.title.lowercased())"
            }
            return JournalCopy.greenhouse
        case nil:
            return JournalCopy.garden
        }
    }

    var pageLabel: String {
        switch kind {
        case .outdoors:
            return outdoorPlace?.title ?? JournalCopy.outdoors
        case .indoors:
            return JournalCopy.indoors
        case .greenhouse:
            return greenhousePlace?.title ?? JournalCopy.greenhouse
        case nil:
            return JournalCopy.garden
        }
    }

    var isKindReady: Bool {
        guard let kind else { return false }
        switch kind {
        case .outdoors: return outdoorPlace != nil
        case .indoors: return true
        case .greenhouse: return greenhousePlace != nil
        }
    }
}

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
            theme: .grove,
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
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
}
