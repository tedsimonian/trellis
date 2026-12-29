import Foundation
import Network
import Shared

extension JournalSession {
    func restore() {
        restoreMarks()
        Task { await refreshExpiredSession() }
        garden = decode(gardenKey) ?? .empty()
        settings = decode(settingsKey) ?? .starting()
        diaryDays = decode(diaryKey) ?? []
        weather = decode(weatherKey)
        photos = decode(photosKey) ?? []
        pendingTasks = JournalBridge.withoutSampleCards(decode(tasksKey) ?? [])
        route = openingRoute
        Task {
            await restoreHeldSession()
            await refreshExpiredSession()
            await loadAccount()
            route = openingRoute
        }
    }

    func persist() {
        encode(garden, key: gardenKey)
        encode(settings, key: settingsKey)
        encode(diaryDays, key: diaryKey)
        encode(pendingTasks, key: tasksKey)
        encode(weather, key: weatherKey)
        encode(photos, key: photosKey)
        persistMarks()
    }

    func encode<T: Encodable>(_ value: T?, key: String) {
        guard let value, let data = try? JSONEncoder().encode(value) else { return }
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
                    await self?.syncOfflineMarks()
                    await self?.loadAccount()
                    await self?.refreshWeather()
                    if let session = self {
                        session.showPending(session.releasedTasks)
                    }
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

    init(_ mark: OfflineMark) {
        taskKey = mark.taskKey
        occurredAt = mark.occurredAt
        answer = mark.answer
        answeredOn = mark.answeredOn
        note = mark.note
        photoPath = mark.photoPath
        synced = mark.synced
    }

    var mark: OfflineMark {
        OfflineMark(
            taskKey: taskKey,
            occurredAt: occurredAt,
            answer: answer,
            answeredOn: answeredOn,
            note: note,
            photoPath: photoPath,
            synced: synced
        )
    }
}
