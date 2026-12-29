import Foundation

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
}
