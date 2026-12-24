import Foundation
import Shared

enum JournalRoute: Equatable, Hashable {
    case cover
    case setupLocation
    case setupLocationTyped
    case setupSpace
    case setupSpaceOutdoors
    case setupSpaceGreenhouse
    case setupPlants
    case setupPlantsAdd
    case setupPlantsCatalogue
    case setupContainer
    case setupSpaces
    case setupTime
    case setupReview
    case setupLoading
    case today
    case past(String)
    case diary
    case settings
    case settingsThemes
    case settingsUnits
    case settingsNotifications

    var id: String {
        switch self {
        case .cover: RouteKt.ROUTE_COVER
        case .setupLocation: RouteKt.ROUTE_SETUP_LOCATION
        case .setupLocationTyped: RouteKt.ROUTE_SETUP_LOCATION_TYPED
        case .setupSpace: RouteKt.ROUTE_SETUP_SPACE
        case .setupSpaceOutdoors: RouteKt.ROUTE_SETUP_SPACE_OUTDOORS
        case .setupSpaceGreenhouse: RouteKt.ROUTE_SETUP_SPACE_GREENHOUSE
        case .setupPlants: RouteKt.ROUTE_SETUP_PLANTS
        case .setupPlantsAdd: RouteKt.ROUTE_SETUP_PLANTS_ADD
        case .setupPlantsCatalogue: RouteKt.ROUTE_SETUP_PLANTS_CATALOGUE
        case .setupContainer: RouteKt.ROUTE_SETUP_CONTAINER
        case .setupSpaces: RouteKt.ROUTE_SETUP_SPACES
        case .setupTime: RouteKt.ROUTE_SETUP_TIME
        case .setupReview: RouteKt.ROUTE_SETUP_REVIEW
        case .setupLoading: RouteKt.ROUTE_SETUP_LOADING
        case .today: RouteKt.ROUTE_TODAY
        case .past: RouteKt.ROUTE_PAST
        case .diary: RouteKt.ROUTE_DIARY
        case .settings: RouteKt.ROUTE_SETTINGS
        case .settingsThemes: RouteKt.ROUTE_SETTINGS_THEMES
        case .settingsUnits: RouteKt.ROUTE_SETTINGS_UNITS
        case .settingsNotifications: RouteKt.ROUTE_SETTINGS_NOTIFICATIONS
        }
    }

    var destination: Destination? {
        let pastDay: String?
        if case let .past(day) = self {
            pastDay = day
        } else {
            pastDay = nil
        }
        return RouteKt.destinationFrom(routeId: id, pastDay: pastDay)
    }

    var isSetup: Bool {
        id.hasPrefix("setup.")
    }

    static func from(_ destination: Destination) -> JournalRoute {
        switch destination.routeId {
        case RouteKt.ROUTE_COVER: .cover
        case RouteKt.ROUTE_SETUP_LOCATION: .setupLocation
        case RouteKt.ROUTE_SETUP_LOCATION_TYPED: .setupLocationTyped
        case RouteKt.ROUTE_SETUP_SPACE: .setupSpace
        case RouteKt.ROUTE_SETUP_SPACE_OUTDOORS: .setupSpaceOutdoors
        case RouteKt.ROUTE_SETUP_SPACE_GREENHOUSE: .setupSpaceGreenhouse
        case RouteKt.ROUTE_SETUP_PLANTS: .setupPlants
        case RouteKt.ROUTE_SETUP_PLANTS_ADD: .setupPlantsAdd
        case RouteKt.ROUTE_SETUP_PLANTS_CATALOGUE: .setupPlantsCatalogue
        case RouteKt.ROUTE_SETUP_CONTAINER: .setupContainer
        case RouteKt.ROUTE_SETUP_SPACES: .setupSpaces
        case RouteKt.ROUTE_SETUP_TIME: .setupTime
        case RouteKt.ROUTE_SETUP_REVIEW: .setupReview
        case RouteKt.ROUTE_SETUP_LOADING: .setupLoading
        case RouteKt.ROUTE_TODAY: .today
        case RouteKt.ROUTE_PAST:
            .past((destination as? Destination.Past)?.day ?? "")
        case RouteKt.ROUTE_DIARY: .diary
        case RouteKt.ROUTE_SETTINGS: .settings
        case RouteKt.ROUTE_SETTINGS_THEMES: .settingsThemes
        case RouteKt.ROUTE_SETTINGS_UNITS: .settingsUnits
        case RouteKt.ROUTE_SETTINGS_NOTIFICATIONS: .settingsNotifications
        default: .cover
        }
    }
}
