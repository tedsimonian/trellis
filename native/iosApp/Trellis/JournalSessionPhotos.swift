import Foundation
import Shared

extension JournalSession {
    func photosForToday() -> [JournalPhoto] {
        guard let taskId = todayTask?.id else { return [] }
        return JournalPhotoKt.photosBesideTask(photos: photos, taskId: taskId, day: gardenDayKey)
    }

    /**
     Every page the diary can open, newest first: the written ones, and earlier days that hold only a
     photo.
     */
    var diaryPages: [JournalDiaryDay] {
        let photoDays = JournalPhotoKt.photoOnlyDays(
            photos: photos,
            writtenDays: diaryDays.map(\.id),
            today: gardenDayKey
        )
        let photoPages = photoDays.map { day in
            JournalDiaryDay(
                id: day,
                date: JournalDayFormat.date(from: day, timezone: gardenTimezone),
                weather: nil,
                lines: []
            )
        }
        return (diaryDays + photoPages).sorted { $0.date > $1.date }
    }

    func addPhoto(_ picked: Data) async {
        guard let taskId = todayTask?.id, let ownerId = sessionStore.read()?.userId else { return }
        let photo = JournalPhoto(
            id: UUID().uuidString.lowercased(),
            ownerId: ownerId,
            day: gardenDayKey,
            taskId: taskId,
            state: .waiting
        )
        let photoId = photo.id
        let folder = photoFolder
        let kept = await Task.detached { folder.keep(picked, photoId: photoId) }.value
        guard kept else { return }
        photos.append(photo)
        persist()
        await sendPhotos()
    }

    /**
     Sends waiting photos to the product API and tells it which were removed. A photo that cannot go
     now stays on the phone for the next pass.
     */
    func sendPhotos() async {
        guard !sendingPhotos, let client = live.photos(), let ownerId = sessionStore.read()?.userId else { return }
        photos = JournalPhotoKt.photosClaimed(photos: photos, ownerId: ownerId)
        sendingPhotos = true
        defer { sendingPhotos = false }
        var tried: [JournalPhoto] = []
        while let held = await freshSession(),
              let photo = JournalPhotoKt.nextPhotoToSend(photos: photos, ownerId: held.userId, tried: tried) {
            tried.append(photo)
            let jpeg = photoFolder.data(photo.id).map { FoundationBytesKt.kotlinBytes(data: $0) }
            let answer = await Task.detached {
                client.settle(photo: photo, jpeg: jpeg, accessToken: held.accessToken)
            }.value
            photos = JournalPhotoKt.photosAfter(photos: photos, sent: photo, answer: answer)
            persist()
            if answer == .stopForNow { return }
        }
    }

    func removeEveryPhoto() {
        photos = JournalPhotoKt.photosRemoved(photos: photos)
        openedPhoto = nil
        photoFolder.keepOnly([])
    }

    func persistPhotos() {
        encode(photos.map(StoredPhoto.init), key: photosKey)
    }

    func restorePhotos() {
        let stored: [StoredPhoto] = decode(photosKey) ?? []
        photos = stored.compactMap { $0.photo ?? carriedPhoto($0) }
        photoFolder.keepOnly(JournalPhotoKt.tapedPhotos(photos: photos).map(\.id))
    }

    private func carriedPhoto(_ stored: StoredPhoto) -> JournalPhoto? {
        guard let jpeg = stored.jpeg else { return nil }
        let photoId = stored.id.lowercased()
        let taskId = stored.taskId ?? ""
        let answeredDay = diaryDays.first { day in day.lines.contains { $0.taskId == taskId } }
        guard photoFolder.keep(jpeg, photoId: photoId) else { return nil }
        return JournalPhoto(
            id: photoId,
            ownerId: sessionStore.read()?.userId ?? "",
            day: answeredDay?.id ?? gardenDayKey,
            taskId: taskId,
            state: .waiting
        )
    }
}
