import SwiftUI

enum JournalMeasure {
    static let pageInset: CGFloat = 18
    static let pagePadding: CGFloat = 22
    static let ruleGap: CGFloat = 28
    static let circleStroke: CGFloat = 1.5
    static let handwrittenTitle: CGFloat = 28
    static let handwrittenBody: CGFloat = 22
    static let handwrittenSmall: CGFloat = 16
    static let photoSide: CGFloat = 72
    static let stickyWidth: CGFloat = 260
    static let plantLoader: CGFloat = 36
    static let progressHeight: CGFloat = 8
    static let weatherSketch: CGFloat = 22
    static let minTap: CGFloat = 44
}

enum JournalLook: String, Codable, CaseIterable, Identifiable {
    case cleanWhite
    case grove
    case rainSlate
    case dusk
    case clay

    var id: String { rawValue }

    var title: String {
        switch self {
        case .cleanWhite: JournalCopy.cleanWhite
        case .grove: JournalCopy.grove
        case .rainSlate: JournalCopy.rainSlate
        case .dusk: JournalCopy.dusk
        case .clay: JournalCopy.clayTheme
        }
    }

    var field: Color {
        switch self {
        case .cleanWhite: Color(red: 0.718, green: 0.741, blue: 0.769)
        case .grove: Color(red: 0.86, green: 0.72, blue: 0.38)
        case .rainSlate: Color(red: 0.55, green: 0.62, blue: 0.68)
        case .dusk: Color(red: 0.22, green: 0.28, blue: 0.42)
        case .clay: Color(red: 0.78, green: 0.74, blue: 0.70)
        }
    }

    var paper: Color {
        switch self {
        case .cleanWhite: Color(red: 1.0, green: 0.992, blue: 0.976)
        case .grove: Color(red: 0.98, green: 0.95, blue: 0.88)
        case .rainSlate: Color(red: 0.95, green: 0.95, blue: 0.94)
        case .dusk: Color(red: 0.96, green: 0.94, blue: 0.90)
        case .clay: Color(red: 0.97, green: 0.93, blue: 0.86)
        }
    }

    var ink: Color {
        switch self {
        case .cleanWhite: Color(red: 0.110, green: 0.110, blue: 0.110)
        case .grove: Color(red: 0.22, green: 0.28, blue: 0.16)
        case .rainSlate: Color(red: 0.22, green: 0.28, blue: 0.32)
        case .dusk: Color(red: 0.20, green: 0.24, blue: 0.34)
        case .clay: Color(red: 0.32, green: 0.22, blue: 0.16)
        }
    }

    var muted: Color {
        switch self {
        case .cleanWhite: Color(red: 0.353, green: 0.353, blue: 0.353)
        default: ink.opacity(0.72)
        }
    }

    var rule: Color {
        ink.opacity(0.12)
    }

    var sticky: Color {
        Color(red: 0.98, green: 0.90, blue: 0.42)
    }

    var leaf: Color {
        switch self {
        case .cleanWhite: Color(red: 0.184, green: 0.365, blue: 0.196)
        default: Color(red: 0.32, green: 0.48, blue: 0.28)
        }
    }

    var ruled: Bool {
        switch self {
        case .cleanWhite, .dusk: false
        case .grove, .rainSlate, .clay: true
        }
    }

    var swatch: Color {
        switch self {
        case .cleanWhite: Color.white
        case .grove: Color(red: 0.55, green: 0.48, blue: 0.28)
        case .rainSlate: Color(red: 0.45, green: 0.55, blue: 0.62)
        case .dusk: Color(red: 0.18, green: 0.22, blue: 0.38)
        case .clay: Color(red: 0.72, green: 0.46, blue: 0.36)
        }
    }
}

enum JournalFont {
    static func hand(_ size: CGFloat, bold: Bool = false) -> Font {
        let face = Font.custom("Caveat-Regular", size: size)
        return bold ? face.weight(.bold) : face
    }

    static func coverHand(_ size: CGFloat) -> Font {
        Font.custom("Caveat-Regular", fixedSize: size)
    }
}

enum JournalTemperature: String, Codable {
    case celsius
    case fahrenheit
}

enum JournalLength: String, Codable {
    case centimetres
    case inches
}

enum WeatherKind: String, Codable {
    case sunny
    case rainy
    case foggy
    case overcast
    case clear
    case snowy
}

struct WeatherReading: Codable, Equatable {
    var kind: WeatherKind
    var celsius: Double

    var word: String {
        switch kind {
        case .sunny: JournalCopy.sunny
        case .rainy: JournalCopy.rainy
        case .foggy: JournalCopy.foggy
        case .overcast: JournalCopy.overcast
        case .clear: JournalCopy.clear
        case .snowy: JournalCopy.snowy
        }
    }

    func temperatureText(unit: JournalTemperature) -> String {
        switch unit {
        case .celsius:
            return "\(Int(celsius.rounded()))°C"
        case .fahrenheit:
            let fahrenheit = celsius * 9 / 5 + 32
            return "\(Int(fahrenheit.rounded()))°F"
        }
    }
}
