import Shared
import Testing

@Test func unpublishedCatalogueStillYieldsListedNames() {
    let reading = CatalogueKt.catalogueFrom(body: unpublishedKale)
    #expect(reading?.catalogueVersion == "unpublished")
    #expect(reading?.plants.first?.name == "Kale")
}

@Test func samplePlantNamesAreNotACatalogueMatch() {
    let plants = CatalogueKt.catalogueFrom(body: unpublishedBasil)?.plants ?? []
    #expect(CatalogueKt.matchingCatalogueNames(plants: plants, typed: "Sukuma wiki").isEmpty)
    #expect(CatalogueKt.matchingCatalogueNames(plants: plants, typed: "bas") == ["Basil"])
}

private let unpublishedKale =
    """
    {"catalogue_version":"unpublished","plants":[{"id":"kale","name":"Kale",\
    "advice_withheld":false,"place_needs":null}]}
    """

private let unpublishedBasil =
    """
    {"catalogue_version":"unpublished","plants":[{"id":"basil","name":"Basil","advice_withheld":false,\
    "place_needs":{"grows_in_container":true,"grows_in_ground":true,"grows_indoors":true,"season_length_days":null}}]}
    """
