import Foundation
import Shared

enum JournalRoute: Equatable, Hashable {
    case cover
    case setupLocation
    case setupLocationTyped
    case setupStart
    case setupDescribe
    case setupSpace
    case setupSpaceOutdoors
    case setupSpaceGreenhouse
    case setupPlants
    case setupPlantsAdd
    case setupPlantsCatalogue
    case setupPlantsStart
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
    case garden
    case gardenAddPlant
    case gardenAddPlantStart
    case gardenAddContainer
    case gardenMoreContainers

    var id: String {
        switch self {
        case .cover: RouteKt.ROUTE_COVER
        case .setupLocation: RouteKt.ROUTE_SETUP_LOCATION
        case .setupLocationTyped: RouteKt.ROUTE_SETUP_LOCATION_TYPED
        case .setupStart: RouteKt.ROUTE_SETUP_START
        case .setupDescribe: RouteKt.ROUTE_SETUP_DESCRIBE
        case .setupSpace: RouteKt.ROUTE_SETUP_SPACE
        case .setupSpaceOutdoors: RouteKt.ROUTE_SETUP_SPACE_OUTDOORS
        case .setupSpaceGreenhouse: RouteKt.ROUTE_SETUP_SPACE_GREENHOUSE
        case .setupPlants: RouteKt.ROUTE_SETUP_PLANTS
        case .setupPlantsAdd: RouteKt.ROUTE_SETUP_PLANTS_ADD
        case .setupPlantsCatalogue: RouteKt.ROUTE_SETUP_PLANTS_CATALOGUE
        case .setupPlantsStart: RouteKt.ROUTE_SETUP_PLANTS_START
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
        case .garden: RouteKt.ROUTE_GARDEN
        case .gardenAddPlant: RouteKt.ROUTE_GARDEN_ADD_PLANT
        case .gardenAddPlantStart: RouteKt.ROUTE_GARDEN_ADD_PLANT_START
        case .gardenAddContainer: RouteKt.ROUTE_GARDEN_ADD_CONTAINER
        case .gardenMoreContainers: RouteKt.ROUTE_GARDEN_MORE_CONTAINERS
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

    var isGardenBook: Bool {
        id.hasPrefix("garden")
    }

    static func from(_ destination: Destination) -> JournalRoute {
        if destination.routeId == RouteKt.ROUTE_PAST {
            return .past((destination as? Destination.Past)?.day ?? "")
        }
        return routesById[destination.routeId] ?? .cover
    }

    private static let routesById: [String: JournalRoute] = [
        RouteKt.ROUTE_COVER: .cover,
        RouteKt.ROUTE_SETUP_LOCATION: .setupLocation,
        RouteKt.ROUTE_SETUP_LOCATION_TYPED: .setupLocationTyped,
        RouteKt.ROUTE_SETUP_START: .setupStart,
        RouteKt.ROUTE_SETUP_DESCRIBE: .setupDescribe,
        RouteKt.ROUTE_SETUP_SPACE: .setupSpace,
        RouteKt.ROUTE_SETUP_SPACE_OUTDOORS: .setupSpaceOutdoors,
        RouteKt.ROUTE_SETUP_SPACE_GREENHOUSE: .setupSpaceGreenhouse,
        RouteKt.ROUTE_SETUP_PLANTS: .setupPlants,
        RouteKt.ROUTE_SETUP_PLANTS_ADD: .setupPlantsAdd,
        RouteKt.ROUTE_SETUP_PLANTS_CATALOGUE: .setupPlantsCatalogue,
        RouteKt.ROUTE_SETUP_PLANTS_START: .setupPlantsStart,
        RouteKt.ROUTE_SETUP_CONTAINER: .setupContainer,
        RouteKt.ROUTE_SETUP_SPACES: .setupSpaces,
        RouteKt.ROUTE_SETUP_TIME: .setupTime,
        RouteKt.ROUTE_SETUP_REVIEW: .setupReview,
        RouteKt.ROUTE_SETUP_LOADING: .setupLoading,
        RouteKt.ROUTE_TODAY: .today,
        RouteKt.ROUTE_DIARY: .diary,
        RouteKt.ROUTE_SETTINGS: .settings,
        RouteKt.ROUTE_SETTINGS_THEMES: .settingsThemes,
        RouteKt.ROUTE_SETTINGS_UNITS: .settingsUnits,
        RouteKt.ROUTE_SETTINGS_NOTIFICATIONS: .settingsNotifications,
        RouteKt.ROUTE_GARDEN: .garden,
        RouteKt.ROUTE_GARDEN_ADD_PLANT: .gardenAddPlant,
        RouteKt.ROUTE_GARDEN_ADD_PLANT_START: .gardenAddPlantStart,
        RouteKt.ROUTE_GARDEN_ADD_CONTAINER: .gardenAddContainer,
        RouteKt.ROUTE_GARDEN_MORE_CONTAINERS: .gardenMoreContainers
    ]
}
