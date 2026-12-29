import Foundation
import Shared
import Testing
@testable import Trellis

@MainActor
@Test func twoAccountsOnOnePhoneNeverShareAnything() {
    let session = JournalSession.live()
    session.clearGarden()
    session.offlineQueue.restore(stored: [])
    session.ledger = GardenLedgerKt.emptyGardenLedger(ownerId: nil)
    let ann = UUID().uuidString
    session.openBook(of: ann)
    session.garden.setupComplete = true
    session.photos = [JournalPhoto(id: "a", day: "2026-12-28", taskId: "task", state: .waiting)]
    session.diaryDays = [JournalDiaryDay(id: "2026-12-28", date: Date(), weather: nil, lines: [])]
    session.offlineQueue.enqueue(mark: waitingAnswer())

    session.openBook(of: UUID().uuidString)
    #expect(!session.garden.setupComplete)
    #expect(session.photos.isEmpty)
    #expect(session.diaryDays.isEmpty)
    #expect(session.offlineQueue.pending().isEmpty)

    session.openBook(of: ann)
    #expect(session.garden.setupComplete)
    #expect(session.photos.count == 1)
    #expect(session.diaryDays.count == 1)
    #expect(session.offlineQueue.pending().map(\.reason) == ["It rained"])
}

@MainActor
@Test func aGardenWithNoOwnerIsNotGivenToWhoeverSignsIn() {
    let session = JournalSession.live()
    session.clearGarden()
    session.offlineQueue.restore(stored: [])
    session.ledger = GardenLedgerKt.emptyGardenLedger(ownerId: nil)
    session.garden.setupComplete = true
    session.offlineQueue.enqueue(mark: waitingAnswer())

    session.openBook(of: UUID().uuidString)
    #expect(!session.garden.setupComplete)
    #expect(session.offlineQueue.pending().isEmpty)
}

@MainActor
@Test func aGardenWithNoOwnerStaysWithTheAccountThePhoneHeld() {
    let session = JournalSession.live()
    session.clearGarden()
    session.ledger = GardenLedgerKt.emptyGardenLedger(ownerId: nil)
    session.garden.setupComplete = true
    let held = UUID().uuidString

    session.claimUnownedBook(for: held)
    session.openBook(of: held)
    #expect(session.garden.setupComplete)
    #expect(session.ledger.ownerId == held)
}

private func waitingAnswer() -> OfflineMark {
    OfflineMark(
        taskKey: UUID().uuidString,
        occurredAt: "2026-12-28T09:00:00Z",
        answer: OfflineQueueKt.ANSWER_DECLINED,
        answeredOn: "2026-12-28",
        note: nil,
        photoPath: nil,
        synced: false,
        reason: "It rained"
    )
}
