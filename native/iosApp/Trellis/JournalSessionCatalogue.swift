import Foundation
import Shared

extension JournalSession {
    func prepareCatalogue() async {
        catalogueLoading = !catalogue.isReady
        catalogueFailed = false
        await catalogue.prepare()
        catalogueLoading = false
        catalogueReady = catalogue.isReady
        catalogueFailed = !catalogue.isReady
    }

    var plantsReadyToKeep: Bool {
        guard catalogueReady, !currentSpace.plants.isEmpty else { return false }
        return currentSpace.plants.allSatisfy { catalogue.knows($0) }
    }

    func holdPlantForStart(_ name: String) {
        guard catalogue.knows(name) else { return }
        guard !currentSpace.plants.contains(name) || plantToReplace != nil else { return }
        guard gardenPlantCount() < FreeAccount.plantLimit || plantToReplace != nil else { return }
        let samePlant = pendingPlantName == name
        pendingPlantName = name
        if !samePlant {
            pendingStartMethod = nil
            pendingStartedAsNote = ""
        }
        persist()
    }

    func choosePendingStart(_ method: String) {
        pendingStartMethod = method
        if method != SetupDraftKt.START_OTHER {
            pendingStartedAsNote = ""
        }
        persist()
    }

    func commitPendingPlant() -> Bool {
        guard
            let name = pendingPlantName,
            let method = pendingStartMethod,
            SetupDraftKt.startAnswerReady(startMethod: method, note: pendingStartedAsNote),
            catalogue.knows(name)
        else { return false }
        addPlant(name, startMethod: method, startedAsNote: pendingStartedAsNote)
        pendingPlantName = nil
        pendingStartMethod = nil
        pendingStartedAsNote = ""
        garden.addingFromBook = false
        persist()
        return true
    }
}
