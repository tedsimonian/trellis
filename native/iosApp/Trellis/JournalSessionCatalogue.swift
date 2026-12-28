import Foundation

extension JournalSession {
    func prepareCatalogue() async {
        guard !catalogue.isReady else {
            catalogueReady = true
            return
        }
        catalogueLoading = true
        await catalogue.prepare()
        catalogueLoading = false
        catalogueReady = catalogue.isReady
    }
}
