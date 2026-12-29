import Foundation
import Shared

extension JournalSession {
    /// Sends what this phone holds and reads what the account holds, one sync at a time. A request
    /// made while one runs starts another straight after it.
    func syncAccount() async {
        syncAsked = true
        guard !syncing else { return }
        syncing = true
        while syncAsked {
            await answerSyncs()
            await movePhotos()
        }
        syncing = false
    }

    /// Settles what setup waits for before any photo moves, so a new phone opens its garden first.
    private func answerSyncs() async {
        var learned: GardenSync?
        while syncAsked {
            syncAsked = false
            learned = await syncOnce()
        }
        guard sessionStore.read() != nil else { return }
        gardenConflict = learned?.conflict ?? gardenConflict
        accountCheck = AccountCheckKt.accountCheckAfter(held: accountCheck, sync: learned, phone: phoneGarden())
    }

    func checkAccountAgain() {
        accountCheck = .checking
        Task { await syncAccount() }
    }

    /// Drops the garden on this phone, which the account never had, and shows the account's.
    func keepAccountGarden() {
        clearGarden()
        ledger = GardenLedgerKt.emptyGardenLedger(ownerId: ledger.ownerId)
        persist()
        route = openingRoute
        checkAccountAgain()
    }

    /// Deletes the garden on the account, then sends the one on this phone in its place.
    func keepPhoneGarden() {
        ledger = GardenLedgerKt.ledgerAfterGardenDeleted(ledger: ledger)
        photos = JournalPhotoKt.photosSentAgain(photos: photos)
        persist()
        checkAccountAgain()
    }

    /// Setup waits until the account has said whether it holds a garden.
    func waitForAccount() {
        accountCheck = AccountCheckKt.accountCheckBefore(phone: phoneGarden())
    }

    func phoneGarden() -> PhoneGarden {
        PhoneGarden(drafts: savedDrafts(), ledger: ledger)
    }

    func sendGardenChange() {
        guard garden.setupComplete else { return }
        Task { await syncAccount() }
    }

    /// Asks for the days older than the newest page, once the gardener opens the diary.
    func loadOlderDays() {
        olderDaysWanted = true
        Task { await syncAccount() }
    }

    /// Gives a garden from before gardens had an owner to the account this phone already held when
    /// it opened. Someone who signs in later never gets it.
    func claimUnownedBook(for userId: String) {
        guard ledger.ownerId == nil else { return }
        ledger = GardenLedgerKt.ledgerOwnedBy(ledger: ledger, ownerId: userId)
        persist()
    }

    /// Opens the garden of the person who signed in. Any other garden on this phone is put away, so
    /// it is never shown or sent to this account.
    func openBook(of userId: String) {
        guard ledger.ownerId != userId else { return }
        if ledger.ownerId != nil || holdsSomething {
            persist()
            setBookAside(ledger.ownerId ?? unownedBook)
            takeBookBack(userId)
            readBook()
        }
        if ledger.ownerId == nil {
            ledger = GardenLedgerKt.ledgerOwnedBy(ledger: ledger, ownerId: userId)
        }
        persist()
    }

    private var holdsSomething: Bool {
        let hasPages = !diaryDays.isEmpty || !photos.isEmpty || !pendingTasks.isEmpty
        let hasAnswers = !offlineQueue.snapshot().isEmpty
        return garden.setupComplete || garden.place != nil || hasPages || hasAnswers
    }

    /// Answers what the sync learned, or nil when it could not run.
    private func syncOnce() async -> GardenSync? {
        guard !offline, let session = await freshSession(),
              let api = live.api(), let account = live.account(session: session)
        else { return nil }
        await settleAnswers(account, of: session.userId)
        let sync = await syncGarden(api: api, account: account, userId: session.userId)
        guard let sync, sync.conflict == nil else { return sync }
        await readJournal(account, of: session.userId)
        if garden.setupComplete && weather == nil {
            await refreshWeather()
        }
        return sync
    }

    private func settleAnswers(_ account: AccountApi, of userId: String) async {
        guard ledger.ownerId == userId else { return }
        let waiting = offlineQueue.pending()
        guard !waiting.isEmpty else { return }
        let settled = await Task.detached {
            AccountSyncKt.sendAnswers(account: account, marks: waiting)
        }.value
        for mark in settled {
            offlineQueue.markSynced(taskKey: mark.taskKey, occurredAt: mark.occurredAt)
        }
        persistMarks()
    }

    private func syncGarden(api: ApiClient, account: AccountApi, userId: String) async -> GardenSync? {
        guard ledger.ownerId == userId else { return nil }
        let phone = phoneGarden()
        let before = phone.ledger
        let drafts = phone.drafts
        var prepared = before
        if !drafts.isEmpty {
            prepared = await Task.detached { AccountSyncKt.prepareGarden(api: api, garden: phone) }.value
        }
        guard ledger == before else {
            syncAsked = true
            return nil
        }
        ledger = prepared
        persist()
        let sending = prepared
        let sync = await Task.detached {
            GardenSyncKt.syncGarden(account: account, drafts: drafts, ledger: sending)
        }.value
        apply(sync, drafts: drafts, sent: sending)
        return sync
    }

    /// Shows what the sync learned. When the garden changed while it ran, only the delivery is kept
    /// and the change goes out next.
    private func apply(_ sync: GardenSync, drafts: [SetupDraft], sent: GardenLedger) {
        guard ledger == sent else {
            syncAsked = true
            return
        }
        guard savedDrafts() == drafts else {
            ledger = sync.delivered
            syncAsked = true
            persist()
            return
        }
        ledger = sync.ledger
        if let learned = sync.drafts {
            show(learned)
        }
        persist()
    }

    private func show(_ drafts: [SetupDraft]) {
        let hadGarden = garden.setupComplete
        if drafts.isEmpty {
            clearGarden()
        } else {
            if !hadGarden, let country = drafts.last?.location?.country {
                settings.chooseUnits(for: country)
            }
            garden = JournalBridge.garden(garden, holding: drafts)
        }
        if garden.setupComplete != hadGarden {
            route = openingRoute
        }
    }

    private func readJournal(_ account: AccountApi, of userId: String) async {
        guard garden.setupComplete, ledger.ownerId == userId else { return }
        let today = await Task.detached { account.readToday() }.value
        let newest = await Task.detached { account.readAnsweredDays(before: nil) }.value ?? []
        let days = await newest + olderDays(account, newest: newest)
        guard garden.setupComplete, ledger.ownerId == userId else { return }
        if let today {
            showPending(AccountJournalKt.tasksStillOpen(tasks: today.tasks, marks: offlineQueue.snapshot()))
            weather = weather ?? today.weather.map(JournalBridge.weatherReading)
        }
        let held = Set(diaryDays.map(\.id))
        let missing = days.filter { !held.contains($0.day) && !$0.answers.isEmpty }
        diaryDays.append(contentsOf: missing.map { JournalBridge.diaryDay($0, timezone: gardenTimezone) })
        persist()
    }

    private func olderDays(_ account: AccountApi, newest: [AnsweredDay]) async -> [AnsweredDay] {
        guard olderDaysWanted else { return [] }
        let oldestHeld = (diaryDays.map(\.id) + newest.map(\.day)).min()
        let older = await Task.detached {
            AccountJournalKt.readDaysBefore(account: account, oldestHeld: oldestHeld)
        }.value
        olderDaysWanted = !older.reachedFirst
        return older.days
    }

    private func savedDrafts() -> [SetupDraft] {
        garden.setupComplete ? JournalBridge.setupDrafts(from: garden) : []
    }
}

private let unownedBook = "no-account"
