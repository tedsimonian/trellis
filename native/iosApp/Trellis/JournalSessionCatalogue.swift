import Foundation

extension JournalSession {
    func prepareCatalogue() async {
        catalogueLoading = true
        await catalogue.prepare()
        await catalogue.prepareClimate(place: garden.place)
        catalogueLoading = false
        catalogueReady = catalogue.isReady
    }
}
