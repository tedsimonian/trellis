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
                space.add(plant: name, start: startOfAddedPlant)
            }
        }
    }

    /// Adds a plant, or puts it in place of the one being chosen again. `startMethod` is
    /// `START_SEEDS`, `START_YOUNG_PLANTS` or `START_OTHER`, and only the last keeps the note. In a
    /// saved garden, nil saves the plant with no answer, because setup's answer covers only the
    /// plants chosen there.
    func addPlant(_ name: String, startMethod: String? = nil, startedAsNote: String? = nil) {
        let start = startMethod.map { method in
            PlantStart(
                method: method,
                note: SetupDraftKt.startedAsNoteFor(startMethod: method, written: startedAsNote)
            )
        }
        if let earlierName = plantToReplace {
            replacePlant(earlierName, with: name, start: start)
            return
        }
        updateSpace { space in
            guard !space.plants.contains(name), gardenPlantCount() < FreeAccount.plantLimit else { return }
            space.add(plant: name, start: start ?? startOfAddedPlant)
        }
    }

    /// Setup asks once for all its plants. A plant added later has no answer unless one is given.
    private var startOfAddedPlant: PlantStart? {
        garden.setupComplete ? PlantStart(method: SetupDraftKt.START_NOT_ASKED) : nil
    }

    /// Opens the plant list to choose a plant the account could not name. The earlier plant stays
    /// until another one is chosen.
    func choosePlantAgain(_ name: String) {
        garden.addingFromBook = true
        open(.gardenAddPlant)
        plantToReplace = name
    }

    /// Opens the container page on one the account cannot take yet.
    func finishContainer(_ spot: ContainerSpot) {
        garden.pendingContainer = garden.spaces[Int(spot.space)].containers[Int(spot.container)]
        garden.addingFromBook = true
        open(.gardenAddContainer)
        containerToFinish = spot
    }

    func stopReplacing() {
        plantToReplace = nil
        containerToFinish = nil
    }

    private func replacePlant(_ earlierName: String, with name: String, start: PlantStart?) {
        let alreadyHeld = garden.spaces.contains { $0.plants.contains(name) }
        for index in garden.spaces.indices {
            garden.spaces[index].plants = garden.spaces[index].plants.compactMap { plant in
                guard plant == earlierName else { return plant }
                return alreadyHeld ? nil : name
            }
        }
        if !alreadyHeld { giveStart(start, to: name, inPlaceOf: earlierName) }
        garden.addingFromBook = false
        route = .garden
        persist()
        sendGardenChange()
    }

    private func giveStart(_ start: PlantStart?, to name: String, inPlaceOf earlierName: String) {
        for index in garden.spaces.indices {
            garden.spaces[index].plantStarts[name] = start ?? garden.spaces[index].plantStarts[earlierName]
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
        if let spot = containerToFinish {
            garden.spaces[Int(spot.space)].replaceContainer(at: Int(spot.container), with: garden.pendingContainer)
        } else {
            garden.spaces[garden.currentSpaceIndex].extraContainers.append(garden.pendingContainer)
        }
        garden.pendingContainer = .blank()
        garden.addingFromBook = false
        persist()
        sendGardenChange()
        route = .garden
    }
}
