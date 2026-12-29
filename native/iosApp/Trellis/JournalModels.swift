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
        timezone: String,
        country: String,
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

struct PlantStart: Codable, Equatable {
    var method: String
    var note: String?
}

struct JournalSpace: Codable, Equatable, Identifiable {
    var id: UUID
    var kind: SpaceKind?
    var outdoorPlace: OutdoorPlace?
    var greenhousePlace: JournalGreenhouse?
    var plants: [String]
    var plantStarts: [String: PlantStart]
    var container: JournalPot
    var extraContainers: [JournalPot]

    init(
        id: UUID,
        kind: SpaceKind?,
        outdoorPlace: OutdoorPlace?,
        greenhousePlace: JournalGreenhouse?,
        plants: [String],
        container: JournalPot,
        extraContainers: [JournalPot],
        plantStarts: [String: PlantStart] = [:]
    ) {
        self.id = id
        self.kind = kind
        self.outdoorPlace = outdoorPlace
        self.greenhousePlace = greenhousePlace
        self.plants = plants
        self.container = container
        self.extraContainers = extraContainers
        self.plantStarts = plantStarts
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(UUID.self, forKey: .id)
        kind = try container.decodeIfPresent(SpaceKind.self, forKey: .kind)
        outdoorPlace = try container.decodeIfPresent(OutdoorPlace.self, forKey: .outdoorPlace)
        greenhousePlace = try container.decodeIfPresent(JournalGreenhouse.self, forKey: .greenhousePlace)
        plants = try container.decodeIfPresent([String].self, forKey: .plants) ?? []
        self.container = try container.decodeIfPresent(JournalPot.self, forKey: .container) ?? .blank()
        extraContainers = try container.decodeIfPresent([JournalPot].self, forKey: .extraContainers) ?? []
        plantStarts = try container.decodeIfPresent([String: PlantStart].self, forKey: .plantStarts) ?? [:]
    }

    static func blank() -> JournalSpace {
        JournalSpace(
            id: UUID(),
            kind: nil,
            outdoorPlace: nil,
            greenhousePlace: nil,
            plants: [],
            container: .blank(),
            extraContainers: []
        )
    }

    var containers: [JournalPot] { [container] + extraContainers }

    mutating func replaceContainer(at index: Int, with pot: JournalPot) {
        if index == 0 {
            container = pot
        } else {
            extraContainers[index - 1] = pot
        }
    }

    /// Adds a plant. With no start of its own it takes the answer setup asked for all its plants.
    mutating func add(plant: String, start: PlantStart?) {
        plants.append(plant)
        plantStarts[plant] = start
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
