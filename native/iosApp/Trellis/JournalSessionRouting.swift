import Foundation
import Shared

extension JournalSession {
    func open(_ next: JournalRoute) {
        guard JournalBridge.allowed(next, store: sessionStore) else { return }
        if sessionStore.read() != nil && !garden.setupComplete && !next.isSetup && next != .cover {
            route = openingRoute
            return
        }
        if next.isGardenBook && !garden.setupComplete {
            route = openingRoute
            return
        }
        if next == .setupLocationTyped {
            garden.usedTypedLocation = true
        }
        if next == .settings {
            settingsPane = "main"
        }
        route = next
        persist()
        if next == .diary {
            loadOlderDays()
        }
    }

    func goBack() {
        route = routeBeforeBack()
        persist()
    }

    func goNext() {
        if route == .gardenAddContainer {
            savePendingContainer()
            return
        }
        if route == .gardenAddPlant {
            garden.addingFromBook = false
            route = .garden
            persist()
            return
        }
        if route == .gardenAddPlantStart {
            if commitPendingPlant() {
                route = .garden
            }
            persist()
            return
        }
        if let next = nextSetupRoute() {
            route = next
        }
        persist()
    }

    private func routeBeforeBack() -> JournalRoute {
        if route.isSetup {
            return setupRouteBeforeBack()
        }
        if route == .gardenAddPlantStart {
            return .gardenAddPlant
        }
        if route.isGardenBook {
            return gardenBookBack()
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
        case .garden:
            return .settings
        case .gardenAddPlant, .gardenAddContainer, .gardenMoreContainers:
            return .garden
        default:
            return route
        }
    }

    private func gardenBookBack() -> JournalRoute {
        if route == .garden { return .settings }
        garden.addingFromBook = false
        return .garden
    }

    private func setupRouteBeforeBack() -> JournalRoute {
        if route == .setupStart {
            return garden.usedTypedLocation || garden.place == nil ? .setupLocationTyped : .setupLocation
        }
        if route == .setupSpace {
            return garden.alreadyGrowing == true ? .setupDescribe : .setupStart
        }
        if route == .setupPlants {
            return spaceDetailRoute() ?? .setupSpace
        }
        if garden.addingFromBook && (route == .setupPlantsAdd || route == .setupPlantsCatalogue) {
            return route == .setupPlantsCatalogue ? .gardenAddPlant : .garden
        }
        return Self.setupBackRoutes[route] ?? route
    }

    private func nextSetupRoute() -> JournalRoute? {
        switch route {
        case .setupLocation:
            return garden.place == nil ? .setupLocationTyped : .setupStart
        case .setupLocationTyped:
            return typedLocationNext()
        case .setupStart:
            return startNext()
        case .setupDescribe:
            return garden.existingDescription.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? nil : .setupSpace
        case .setupSpace:
            return spaceKindNext()
        case .setupSpaceOutdoors:
            return currentSpace.outdoorPlace == nil ? nil : .setupPlants
        case .setupSpaceGreenhouse:
            return currentSpace.greenhousePlace == nil ? nil : .setupPlants
        case .setupPlants:
            return plantsReadyToKeep ? .setupPlantsStart : nil
        default:
            return laterSetupRoute()
        }
    }

    private func typedLocationNext() -> JournalRoute? {
        guard garden.place != nil else { return nil }
        garden.usedTypedLocation = true
        return .setupStart
    }

    private func startNext() -> JournalRoute? {
        guard let growing = garden.alreadyGrowing else { return nil }
        return growing ? .setupDescribe : .setupSpace
    }

    private func spaceKindNext() -> JournalRoute? {
        guard let kind = currentSpace.kind else { return nil }
        return JournalRoute.from(RouteKt.destinationAfterSpace(exposure: exposure(for: kind)))
    }

    private func laterSetupRoute() -> JournalRoute? {
        switch route {
        case .setupPlantsAdd, .setupPlantsCatalogue:
            return garden.addingFromBook ? .garden : .setupPlants
        case .setupPlantsStart:
            return SetupDraftKt.startAnswerReady(startMethod: garden.startMethod, note: garden.startedAsNote)
                ? .setupContainer : nil
        case .setupContainer:
            return currentSpace.container.isReady ? .setupSpaces : nil
        case .setupSpaces:
            garden.spacesSeen = true
            return .setupTime
        case .setupTime:
            return garden.timeChosen ? .setupReview : nil
        default:
            return nil
        }
    }

    private func exposure(for kind: SpaceKind) -> String {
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

    private static let setupBackRoutes: [JournalRoute: JournalRoute] = [
        .setupLocationTyped: .setupLocation,
        .setupStart: .setupLocation,
        .setupDescribe: .setupStart,
        .setupSpaceOutdoors: .setupSpace,
        .setupSpaceGreenhouse: .setupSpace,
        .setupPlantsAdd: .setupPlants,
        .setupPlantsCatalogue: .setupPlantsAdd,
        .setupPlantsStart: .setupPlants,
        .setupContainer: .setupPlantsStart,
        .setupSpaces: .setupContainer,
        .setupTime: .setupSpaces,
        .setupReview: .setupTime
    ]
}
