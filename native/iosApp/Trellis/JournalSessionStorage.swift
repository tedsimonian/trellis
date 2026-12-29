import Foundation
import Network
import Shared

extension JournalSession {
    func restore() {
        settings = decode(settingsKey) ?? .starting()
        readBook()
        dropUnusableSession()
        if let session = sessionStore.read() {
            claimUnownedBook(for: session.userId)
            openBook(of: session.userId)
            waitForAccount()
        }
        route = openingRoute
        Task { await syncAccount() }
    }

    func readBook() {
        restoreMarks()
        ledger = GardenLedgerKt.gardenLedgerFrom(text: UserDefaults.standard.string(forKey: ledgerKey))
        garden = decode(gardenKey) ?? .empty()
        diaryDays = decode(diaryKey) ?? []
        heldWeather = decode(weatherKey)
        heldWeatherDay = decode(weatherDayKey)
        photos = decode(photosKey) ?? []
        heldPage = HeldPageKt.heldPageIn(text: UserDefaults.standard.string(forKey: tasksKey))
    }

    func setBookAside(_ ownerId: String) {
        let store = UserDefaults.standard
        for key in bookKeys {
            store.set(store.object(forKey: key), forKey: asideKey(key, ownerId))
            store.removeObject(forKey: key)
        }
    }

    func takeBookBack(_ ownerId: String) {
        let store = UserDefaults.standard
        for key in bookKeys {
            store.set(store.object(forKey: asideKey(key, ownerId)), forKey: key)
            store.removeObject(forKey: asideKey(key, ownerId))
        }
    }

    private var bookKeys: [String] {
        [gardenKey, diaryKey, tasksKey, weatherKey, weatherDayKey, photosKey, marksKey, ledgerKey]
    }

    private func asideKey(_ key: String, _ ownerId: String) -> String {
        "\(key).\(ownerId)"
    }

    func persist() {
        encode(garden, key: gardenKey)
        encode(settings, key: settingsKey)
        encode(diaryDays, key: diaryKey)
        UserDefaults.standard.set(HeldPageKt.heldPageText(held: heldPage), forKey: tasksKey)
        encode(heldWeather, key: weatherKey)
        encode(heldWeatherDay, key: weatherDayKey)
        encode(photos, key: photosKey)
        UserDefaults.standard.set(GardenLedgerKt.gardenLedgerText(ledger: ledger), forKey: ledgerKey)
        persistMarks()
    }

    func encode<T: Encodable>(_ value: T?, key: String) {
        guard let value else {
            UserDefaults.standard.removeObject(forKey: key)
            return
        }
        guard let data = try? JSONEncoder().encode(value) else { return }
        UserDefaults.standard.set(data, forKey: key)
    }

    func decode<T: Decodable>(_ key: String) -> T? {
        guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }

    func watchNetwork() {
        monitor.pathUpdateHandler = { [weak self] path in
            Task { @MainActor in
                let wasOffline = self?.offline ?? false
                self?.offline = path.status != .satisfied
                if wasOffline && path.status == .satisfied {
                    await self?.syncAccount()
                    await self?.refreshWeather()
                }
            }
        }
        monitor.start(queue: DispatchQueue(label: "journal.network"))
    }

    func persistMarks() {
        let stored = offlineQueue.snapshot().map(StoredOfflineMark.init)
        encode(stored, key: marksKey)
    }

    func restoreMarks() {
        let stored: [StoredOfflineMark] = decode(marksKey) ?? []
        offlineQueue.restore(stored: stored.map(\.mark))
    }
}

struct StoredOfflineMark: Codable {
    var taskKey: String
    var occurredAt: String
    var answer: String
    var answeredOn: String
    var note: String?
    var photoPath: String?
    var synced: Bool
    var reason: String?

    init(_ mark: OfflineMark) {
        taskKey = mark.taskKey
        occurredAt = mark.occurredAt
        answer = mark.answer
        answeredOn = mark.answeredOn
        note = mark.note
        photoPath = mark.photoPath
        synced = mark.synced
        reason = mark.reason
    }

    var mark: OfflineMark {
        OfflineMark(
            taskKey: taskKey,
            occurredAt: occurredAt,
            answer: answer,
            answeredOn: answeredOn,
            note: note,
            photoPath: photoPath,
            synced: synced,
            reason: reason
        )
    }
}
