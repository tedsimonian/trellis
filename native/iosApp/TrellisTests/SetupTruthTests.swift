import Shared
import Testing
@testable import Trellis

@Test func timeStaysUnansweredUntilChosen() {
    var garden = GardenDraft.empty()
    #expect(!garden.timeChosen)
    garden.place = JournalPlace(
        label: "Nairobi, Nairobi",
        latitude: -1.29,
        longitude: 36.82,
        timezone: "Africa/Nairobi",
        country: "KE",
        source: "manual"
    )
    garden.alreadyGrowing = false
    garden.spaces[0].kind = .indoors
    garden.spaces[0].plants = ["Basil"]
    garden.startMethod = JournalStart.seeds
    garden.spaces[0].container.shape = .round
    garden.spaces[0].container.material = .clay
    garden.spaces[0].container.place = .raisedBed
    garden.spacesSeen = true
    let draft = JournalBridge.setupDraft(from: garden)
    #expect(draft.timeAmount == nil)
    #expect(!SetupDraftKt.localGardenReady(draft: draft))
}

@Test func aLookupMissDoesNotInventAPlace() {
    let nairobi = GardenPlace(
        label: "Nairobi, Nairobi",
        latitude: -1.29,
        longitude: 36.82,
        timezone: "Africa/Nairobi",
        country: "KE",
        admin1: "Nairobi",
        source: GardenKt.LOCATION_SOURCE_MANUAL
    )
    #expect(PlaceMatchKt.matchingPlaceForCity(city: "Nairobi", matches: [nairobi]) != nil)
    #expect(PlaceMatchKt.matchingPlaceForCity(city: "Kampala", matches: [nairobi]) == nil)
    #expect(PlaceMatchKt.matchingPlaceForCity(city: nil, matches: [nairobi]) == nil)
}

@Test func aGardenFromTheAccountReadsLikeOneMadeHere() {
    let made = JournalBridge.setupDraft(from: answeredGarden())
    let restored = JournalBridge.garden(.empty(), holding: [inAccountWords(made)])
    #expect(restored.setupComplete)
    #expect(restored.spaces.map(\.outdoorPlace) == [.frontYard])
    #expect(restored.spaces[0].container.place == .raisedBed)
    #expect(restored.spaces[0].plants == ["Basil"])
    #expect(restored.time == JournalTime(amount: 15, period: .minutesADay))
    #expect(JournalBridge.setupDraft(from: restored) == made)
}

@Test func everySpaceIsSentToTheAccount() {
    var garden = answeredGarden()
    var indoors = garden.spaces[0]
    indoors.kind = .indoors
    indoors.outdoorPlace = nil
    garden.spaces.append(indoors)
    let drafts = JournalBridge.setupDrafts(from: garden)
    #expect(drafts.map(\.exposure) == [GardenKt.EXPOSURE_OUTDOOR, GardenKt.EXPOSURE_INDOOR])
}

@Test(arguments: TimePeriod.allCases)
func theTimeComesBackAsTyped(period: TimePeriod) {
    var garden = answeredGarden()
    garden.time = JournalTime(amount: 2, period: period)
    let restored = JournalBridge.garden(.empty(), holding: JournalBridge.setupDrafts(from: garden))
    #expect(restored.time == garden.time)
}

@Test func eachPlantKeepsItsOwnStartAnswer() {
    var garden = answeredGarden()
    garden.spaces[0].add(plant: "Mint", start: PlantStart(method: SetupDraftKt.START_NOT_ASKED))
    garden.spaces[0].add(plant: "Kale", start: PlantStart(method: SetupDraftKt.START_OTHER, note: "A gift"))
    let drafts = JournalBridge.setupDrafts(from: garden)
    let expected = [JournalStart.seeds, SetupDraftKt.START_NOT_ASKED, SetupDraftKt.START_OTHER]
    #expect(drafts[0].plants.map(\.startMethod) == expected)
    let restored = JournalBridge.setupDrafts(from: JournalBridge.garden(.empty(), holding: drafts))
    #expect(restored[0].plants.map(\.startMethod) == expected)
    #expect(restored[0].plants.map(\.startedAsNote) == [nil, nil, "A gift"])
}

@Test func anUnfinishedContainerKeepsItsPlaceInTheGarden() {
    var garden = answeredGarden()
    garden.spaces[0].container.material = nil
    let drafts = JournalBridge.setupDrafts(from: garden)
    let spot = ContainerSpotKt.containerToFinish(drafts: drafts)
    #expect(spot == ContainerSpot(space: 0, container: 0))
    #expect(JournalBridge.garden(.empty(), holding: drafts).spaces[0].container.shape == .round)
}

private func inAccountWords(_ draft: SetupDraft) -> SetupDraft {
    SetupDraft(
        location: draft.location,
        usedTypedLocation: draft.usedTypedLocation,
        alreadyGrowing: draft.alreadyGrowing,
        existingDescription: draft.existingDescription,
        exposure: draft.exposure,
        outdoorsPlace: draft.outdoorsPlace.map { AccountGardenKt.accountWord(choice: $0) },
        greenhouseKind: draft.greenhouseKind,
        plants: draft.plants,
        startMethod: draft.startMethod,
        container: draft.container.map(potInAccountWords),
        extraContainers: draft.extraContainers,
        spacesSeen: draft.spacesSeen,
        timeAmount: draft.timeAmount,
        timeUnit: draft.timeUnit,
        timePeriod: draft.timePeriod,
        reviewAccepted: draft.reviewAccepted,
        startedAsNote: draft.startedAsNote
    )
}

private func potInAccountWords(_ pot: DraftContainer) -> DraftContainer {
    DraftContainer(
        name: pot.name,
        shape: pot.shape,
        material: pot.material,
        place: pot.place.map { AccountGardenKt.accountWord(choice: $0) },
        width: pot.width,
        widthUnit: pot.widthUnit,
        height: pot.height,
        heightUnit: pot.heightUnit
    )
}

private func answeredGarden() -> GardenDraft {
    var garden = GardenDraft.empty()
    garden.place = JournalPlace(
        label: "Nairobi, Nairobi",
        latitude: -1.29,
        longitude: 36.82,
        timezone: "Africa/Nairobi",
        country: "KE",
        source: "manual"
    )
    garden.alreadyGrowing = false
    garden.spaces[0].kind = .outdoors
    garden.spaces[0].outdoorPlace = .frontYard
    garden.spaces[0].plants = ["Basil"]
    garden.startMethod = JournalStart.seeds
    garden.spaces[0].container.shape = .round
    garden.spaces[0].container.material = .cement
    garden.spaces[0].container.place = .raisedBed
    garden.spacesSeen = true
    garden.timeChosen = true
    garden.reviewAccepted = true
    return garden
}
