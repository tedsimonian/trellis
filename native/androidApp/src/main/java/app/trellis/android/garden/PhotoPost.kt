package app.trellis.android.garden

import app.trellis.JournalPhoto
import app.trellis.LiveServices
import app.trellis.PhotoAnswer
import app.trellis.nextPhotoToSettle
import app.trellis.photosMayMove
import app.trellis.photosToFetch

/**
 * Carries the journal's photos to the account, removes the ones the gardener removed, and brings
 * down the ones this phone lacks. Runs after each sync and off the main thread. It stops as soon as
 * another sync is asked for, so a deleted garden is told to the account before anything else is sent.
 */
class PhotoPost(
    private val store: GardenStore,
    private val files: PhotoFiles,
    private val services: LiveServices,
) {
    /**
     * @param syncRequest the request the sync before this pass answered
     */
    fun run(syncRequest: Int) {
        val session = store.freshSession() ?: return
        if (!photosMayMove(store.book.heldPhotos(), session.userId)) return
        val onAccount = services.photos(session)?.list() ?: return
        store.dropPhotosRemovedElsewhere(onAccount, session.userId)
        val missing = photosToFetch(onAccount, store.book.photos)
        settle(syncRequest)
        fetch(missing, syncRequest)
    }

    private fun settle(syncRequest: Int) {
        val tried = mutableListOf<JournalPhoto>()
        while (store.syncRequest == syncRequest) {
            val session = store.freshSession() ?: return
            val client = services.photos(session) ?: return
            val photo = nextPhotoToSettle(store.book.heldPhotos(), session.userId, tried) ?: return
            tried += photo
            val answer = client.settle(photo, files.bytesOf(photo.id))
            store.settlePhoto(photo, answer)
            if (answer == PhotoAnswer.StopForNow) return
        }
    }

    private fun fetch(
        missing: List<JournalPhoto>,
        syncRequest: Int,
    ) {
        val session = store.freshSession() ?: return
        val client = services.photos(session) ?: return
        for (photo in missing) {
            if (store.syncRequest != syncRequest) return
            val jpeg = (client.read(photo.id) ?: return).jpeg ?: continue
            if (files.write(photo.id, jpeg)) store.addFetchedPhoto(photo, session.userId)
        }
    }
}
