import Foundation
import Shared

extension JournalSession {
    func usePhoneLocation() async {
        lookingUpPlace = true
        defer { lookingUpPlace = false }
        do {
            let fix = try await phoneLocation.requestFix()
            if let place = await places.reverse(latitude: fix.latitude, longitude: fix.longitude) {
                garden.place = place
                locationDenied = false
                persist()
            }
        } catch {
            locationDenied = true
            garden.usedTypedLocation = true
            route = .setupLocationTyped
            persist()
        }
    }

    func searchPlaces() async {
        lookingUpPlace = true
        placeMatches = await places.places(matching: placeQuery)
        lookingUpPlace = false
    }

    func choose(place: JournalPlace) {
        garden.place = place
        persist()
    }

    func choose(kind: SpaceKind) {
        updateSpace { space in
            space.kind = kind
            if kind != .outdoors { space.outdoorPlace = nil }
            if kind != .greenhouse { space.greenhousePlace = nil }
        }
    }

    func choose(outdoor: OutdoorPlace) {
        updateSpace { $0.outdoorPlace = outdoor }
    }

    func choose(greenhouse: JournalGreenhouse) {
        updateSpace { $0.greenhousePlace = greenhouse }
    }

    func togglePlant(_ name: String) {
        updateSpace { space in
            if let index = space.plants.firstIndex(of: name) {
                space.plants.remove(at: index)
            } else if space.plants.count < FreeAccount.plantLimit {
                space.plants.append(name)
            }
        }
    }

    func addPlant(_ name: String) {
        updateSpace { space in
            guard !space.plants.contains(name), space.plants.count < FreeAccount.plantLimit else { return }
            space.plants.append(name)
        }
    }

    func saveGarden() async {
        garden.reviewAccepted = true
        route = .setupLoading
        for stage in 0..<7 {
            loadingStage = stage
            try? await Task.sleep(nanoseconds: 450_000_000)
        }
        garden.setupComplete = true
        persist()
        await loadAccount()
        await refreshWeather()
        route = .today
    }

    func updateSpace(_ edit: (inout JournalSpace) -> Void) {
        let index = garden.currentSpaceIndex
        edit(&garden.spaces[index])
        persist()
    }

    func routeBeforeBack() -> JournalRoute {
        if route.isSetup {
            return setupRouteBeforeBack()
        }
        if route == .settings && settingsPane != "main" {
            settingsPane = "main"
            return .settings
        }
        switch route {
        case .past:
            return .diary
        case .diary, .settings:
            return .today
        case .settingsThemes, .settingsUnits, .settingsNotifications:
            return .settings
        default:
            return route
        }
    }

    func setupRouteBeforeBack() -> JournalRoute {
        if route == .setupSpace {
            return garden.usedTypedLocation || garden.place == nil ? .setupLocationTyped : .setupLocation
        }
        if route == .setupPlants {
            return spaceDetailRoute() ?? .setupSpace
        }
        return Self.setupBackRoutes[route] ?? route
    }

    func nextSetupRoute() -> JournalRoute? {
        switch route {
        case .setupLocation:
            return garden.place == nil ? .setupLocationTyped : .setupSpace
        case .setupLocationTyped:
            return typedLocationNext()
        case .setupSpace:
            return spaceKindNext()
        case .setupSpaceOutdoors:
            return currentSpace.outdoorPlace == nil ? nil : .setupPlants
        case .setupSpaceGreenhouse:
            return currentSpace.greenhousePlace == nil ? nil : .setupPlants
        case .setupPlants:
            return currentSpace.plants.isEmpty ? nil : .setupContainer
        default:
            return laterSetupRoute()
        }
    }

    func typedLocationNext() -> JournalRoute? {
        guard garden.place != nil else { return nil }
        garden.usedTypedLocation = true
        return .setupSpace
    }

    func spaceKindNext() -> JournalRoute? {
        guard let kind = currentSpace.kind else { return nil }
        return JournalRoute.from(RouteKt.destinationAfterSpace(exposure: exposure(for: kind)))
    }

    func laterSetupRoute() -> JournalRoute? {
        switch route {
        case .setupPlantsAdd, .setupPlantsCatalogue:
            return .setupPlants
        case .setupContainer:
            return currentSpace.container.isReady ? .setupSpaces : nil
        case .setupSpaces:
            garden.spacesSeen = true
            return .setupTime
        case .setupTime:
            garden.timeChosen = true
            return .setupReview
        default:
            return nil
        }
    }

    func exposure(for kind: SpaceKind) -> String {
        switch kind {
        case .outdoors: GardenKt.EXPOSURE_OUTDOOR
        case .greenhouse: GardenKt.EXPOSURE_GREENHOUSE
        case .indoors: GardenKt.EXPOSURE_INDOOR
        }
    }

    func spaceDetailRoute() -> JournalRoute? {
        switch currentSpace.kind {
        case .outdoors: .setupSpaceOutdoors
        case .greenhouse: .setupSpaceGreenhouse
        case .indoors, nil: nil
        }
    }

    static let setupBackRoutes: [JournalRoute: JournalRoute] = [
        .setupLocationTyped: .setupLocation,
        .setupSpaceOutdoors: .setupSpace,
        .setupSpaceGreenhouse: .setupSpace,
        .setupPlantsAdd: .setupPlants,
        .setupPlantsCatalogue: .setupPlantsAdd,
        .setupContainer: .setupPlants,
        .setupSpaces: .setupContainer,
        .setupTime: .setupSpaces,
        .setupReview: .setupTime
    ]
}
