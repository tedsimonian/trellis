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
            } else {
                locationDenied = true
                garden.usedTypedLocation = true
                route = .setupLocationTyped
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
            } else if gardenPlantCount() < FreeAccount.plantLimit {
                space.plants.append(name)
            }
        }
    }

    func addPlant(_ name: String) {
        updateSpace { space in
            guard !space.plants.contains(name), gardenPlantCount() < FreeAccount.plantLimit else { return }
            space.plants.append(name)
        }
    }

    func gardenPlantCount() -> Int {
        garden.spaces.reduce(0) { $0 + $1.plants.count }
    }

    func saveGarden() async {
        garden.reviewAccepted = true
        route = .setupLoading
        persist()
        loadingStage = 0
        let draft = JournalBridge.setupDraft(from: garden)
        guard SetupDraftKt.localGardenReady(draft: draft) else {
            garden.setupComplete = false
            persist()
            route = .setupReview
            return
        }
        loadingStage = 2
        garden.setupComplete = true
        persist()
        guard gardenWritten() else {
            garden.setupComplete = false
            persist()
            route = .setupReview
            return
        }
        loadingStage = 6
        sendGardenChange()
        await refreshWeather()
        route = .today
    }

    func gardenWritten() -> Bool {
        persist()
        guard let stored: GardenDraft = decode(gardenKey) else { return false }
        return stored.setupComplete && stored.place != nil && stored.timeChosen
    }

    func updateSpace(_ edit: (inout JournalSpace) -> Void) {
        let index = garden.currentSpaceIndex
        edit(&garden.spaces[index])
        persist()
        sendGardenChange()
    }

    var editingPot: JournalPot {
        garden.addingFromBook ? garden.pendingContainer : currentSpace.container
    }

    func setPot(_ edit: (inout JournalPot) -> Void) {
        if garden.addingFromBook {
            edit(&garden.pendingContainer)
        } else {
            let index = garden.currentSpaceIndex
            edit(&garden.spaces[index].container)
        }
        persist()
    }

    func savePendingContainer() {
        guard garden.pendingContainer.isReady else { return }
        let index = garden.currentSpaceIndex
        garden.spaces[index].extraContainers.append(garden.pendingContainer)
        garden.pendingContainer = .blank()
        garden.addingFromBook = false
        persist()
        sendGardenChange()
        route = .garden
    }
}
