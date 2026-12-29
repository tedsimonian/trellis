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
        guard let taskId = todayTask?.id else { return }
        let photo = JournalPhoto(
            id: UUID().uuidString.lowercased(),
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
        await syncAccount()
    }

    /**
     Takes a photo off its page at once. The account is told on the next pass that reaches it.
     */
    func removePhoto(_ photo: JournalPhoto) {
        photos = JournalPhotoKt.photosWithout(photos: photos, photoId: photo.id)
        photoFolder.delete([photo.id])
        openedPhoto = nil
        persist()
        if case let .past(dayId) = route, !diaryPages.contains(where: { $0.id == dayId }) {
            open(.diary)
        }
        Task { await syncAccount() }
    }

    /**
     Carries waiting photos to the account, removes the ones the gardener removed, then brings down the
     ones this phone lacks. Runs after each sync, and stops as soon as another is asked for, so a deleted
     garden is told to the account before anything else is sent.
     */
    func movePhotos() async {
        guard !syncAsked, !offline, let session = await freshSession(),
              let client = live.photos(session: session),
              JournalPhotoKt.photosMayMove(held: heldPhotos, personId: session.userId),
              let onAccount = await Task.detached({ client.list() }).value
        else { return }
        dropPhotosRemovedElsewhere(onAccount, personId: session.userId)
        let missing = JournalPhotoKt.photosToFetch(onAccount: onAccount, held: photos)
        await settlePhotos()
        await fetchPhotos(missing)
    }

    private var heldPhotos: HeldPhotos { HeldPhotos(ledger: ledger, photos: photos) }

    private func dropPhotosRemovedElsewhere(_ onAccount: [JournalPhoto], personId: String) {
        guard JournalPhotoKt.photosMayMove(held: heldPhotos, personId: personId) else { return }
        let left = JournalPhotoKt.photosStillOnAccount(photos: photos, onAccount: onAccount)
        let gone = Set(photos.map(\.id)).subtracting(left.map(\.id))
        guard !gone.isEmpty else { return }
        photos = left
        photoFolder.delete(Array(gone))
        if let opened = openedPhoto, gone.contains(opened.id) {
            openedPhoto = nil
        }
        persist()
    }

    private func settlePhotos() async {
        var tried: [JournalPhoto] = []
        while !syncAsked, !offline, let session = await freshSession(), let client = live.photos(session: session) {
            guard let photo = JournalPhotoKt.nextPhotoToSettle(
                held: heldPhotos,
                personId: session.userId,
                tried: tried
            ) else { return }
            tried.append(photo)
            let jpeg = photoFolder.data(photo.id).map { FoundationBytesKt.kotlinBytes(data: $0) }
            let answer = await Task.detached { client.settle(photo: photo, jpeg: jpeg) }.value
            photos = JournalPhotoKt.photosAfter(photos: photos, sent: photo, answer: answer)
            persist()
            if answer == .stopForNow { return }
        }
    }

    private func fetchPhotos(_ missing: [JournalPhoto]) async {
        guard let session = await freshSession(), let client = live.photos(session: session) else { return }
        for photo in missing {
            let photoId = photo.id
            guard !syncAsked, let reading = await Task.detached({ client.read(photoId: photoId) }).value else { return }
            if let jpeg = reading.jpeg {
                keepFetched(photo, jpeg: FoundationBytesKt.foundationData(bytes: jpeg), personId: session.userId)
            }
        }
    }

    /**
     Tapes a photo the account sent to its page, unless the garden was deleted or another person signed
     in while it was on its way.
     */
    private func keepFetched(_ photo: JournalPhoto, jpeg: Data, personId: String) {
        guard JournalPhotoKt.photosMayMove(held: heldPhotos, personId: personId),
              photoFolder.write(jpeg, photoId: photo.id)
        else { return }
        photos.append(photo)
        persist()
    }

    func removeEveryPhoto() {
        photoFolder.delete(photos.map(\.id))
        photos = []
        openedPhoto = nil
    }

    func persistPhotos() {
        encode(photos.map(StoredPhoto.init), key: photosKey)
    }

    func restorePhotos() {
        let stored: [StoredPhoto] = decode(photosKey) ?? []
        let state = carriedPhotoState
        photos = stored.compactMap { $0.photo ?? carriedPhoto($0, state: state) }
        if stored.contains(where: { $0.photo == nil }) {
            persistPhotos()
        }
    }

    /**
     Clears images no page holds, in any book on this phone. Only safe before a photo can be added,
     because an image is written before its page names it.
     */
    func clearUnusedPhotoFiles() {
        let keys = UserDefaults.standard.dictionaryRepresentation().keys.filter { $0.hasPrefix(photosKey) }
        let books: [[StoredPhoto]?] = keys.map { decode($0) }
        guard !books.contains(where: { $0 == nil }) else { return }
        photoFolder.keepOnly(books.compactMap { $0 }.joined().map(\.id))
    }

    /**
     A photo from before photos had owners goes to the account this phone already held. With none, it
     stays on this phone, so it never reaches a person who signs in later.
     */
    private var carriedPhotoState: PhotoState {
        let ownerId = ledger.ownerId ?? sessionStore.read()?.userId
        return ownerId == nil ? .onlyOnThisPhone : .waiting
    }

    private func carriedPhoto(_ stored: StoredPhoto, state: PhotoState) -> JournalPhoto? {
        guard let jpeg = stored.jpeg else { return nil }
        let photoId = stored.id.lowercased()
        let taskId = stored.taskId ?? ""
        let answeredDay = diaryDays.first { day in day.lines.contains { $0.taskId == taskId } }
        guard photoFolder.keep(jpeg, photoId: photoId) else { return nil }
        return JournalPhoto(
            id: photoId,
            day: answeredDay?.id ?? gardenDayKey,
            taskId: taskId,
            state: state
        )
    }
}
