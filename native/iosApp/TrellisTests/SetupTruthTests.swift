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

@Test func unansweredMintFactsStayNull() {
    let draft = JournalBridge.setupDraft(from: answeredGarden())
    let payload = GardenMintPayloadKt.gardenMintPayload(
        draft: draft,
        cell: JsonValue.Obj(fields: [:]),
        day: "2026-12-26"
    )
    #expect(payload?.contains("\"material\":null") == true)
    #expect(payload?.contains("\"shade_level\":null") == true)
    #expect(payload?.contains("\"grow_light\":null") == true)
    #expect(payload?.contains("\"heating\":null") != true)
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
    garden.spaces[0].outdoorPlace = .backyard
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
