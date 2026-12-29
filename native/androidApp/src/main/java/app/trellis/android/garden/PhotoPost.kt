package app.trellis.android.garden

import app.trellis.JournalPhoto
import app.trellis.LiveServices
import app.trellis.PhotoAnswer
import app.trellis.nextPhotoToSend
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * Sends the journal's photos to the product API, and tells it which were removed. A photo that
 * cannot go now stays on the phone and waits for the next pass.
 */
class PhotoPost(
    private val store: GardenStore,
    private val files: PhotoFiles,
    private val services: LiveServices,
) {
    private val onePassAtATime = Mutex()

    suspend fun send() {
        val client = services.photos() ?: return
        onePassAtATime.withLock {
            val tried = mutableListOf<JournalPhoto>()
            while (true) {
                val session = store.freshSession() ?: return
                val photo = nextPhotoToSend(store.book.photos, session.userId, tried) ?: return
                tried += photo
                val answer =
                    withContext(Dispatchers.IO) {
                        client.settle(photo, files.bytesOf(photo.id), session.accessToken)
                    }
                store.settlePhoto(photo, answer)
                if (answer == PhotoAnswer.StopForNow) return
            }
        }
    }
}
