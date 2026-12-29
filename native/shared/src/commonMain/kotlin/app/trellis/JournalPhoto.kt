package app.trellis

enum class PhotoState {
    Waiting,
    Kept,
    Refused,
    Removing,
}

/**
 * One photo taped into the journal. The image itself is a file on the phone named for [id].
 *
 * @param ownerId - the person who added it, so another account on this phone never sends it. Empty
 * until someone signs in, for a photo kept before photos had owners
 * @param day - the garden day whose page holds it
 * @param taskId - empty when it belongs to the page rather than a task
 */
data class JournalPhoto(
    val id: String,
    val ownerId: String,
    val day: String,
    val taskId: String,
    val state: PhotoState = PhotoState.Waiting,
)

enum class PhotoAnswer {
    Kept,
    Refused,
    TryLater,
    StopForNow,
}

fun photoStateNamed(name: String): PhotoState = PhotoState.entries.find { it.name == name } ?: PhotoState.Waiting

fun photoFileName(photoId: String): String = "$photoId.jpg"

/**
 * The slight turn of a taped photo. Photos side by side never share one.
 *
 * @param place - where it sits in its row, from 0
 */
fun photoTilt(place: Int): Double = PHOTO_TILTS[place % PHOTO_TILTS.size]

fun tapedPhotos(photos: List<JournalPhoto>): List<JournalPhoto> = photos.filter { it.state != PhotoState.Removing }

fun photosOnPage(
    photos: List<JournalPhoto>,
    day: String,
): List<JournalPhoto> = tapedPhotos(photos).filter { it.day == day }

/**
 * The photos today's page shows beside its open task: that task's own, and today's that belong to
 * no task.
 */
fun photosBesideTask(
    photos: List<JournalPhoto>,
    taskId: String,
    day: String,
): List<JournalPhoto> = tapedPhotos(photos).filter { it.taskId == taskId || (it.taskId.isEmpty() && it.day == day) }

/**
 * Moves a task's photos to the page its answer was written on. A photo that moves is sent again, so
 * the API moves it too.
 */
fun photosAnswered(
    photos: List<JournalPhoto>,
    taskId: String,
    day: String,
): List<JournalPhoto> =
    photos.map { photo ->
        val moves = photo.taskId == taskId && photo.day != day && photo.state != PhotoState.Removing
        if (moves) photo.copy(day = day, state = PhotoState.Waiting) else photo
    }

/**
 * Earlier days that hold a photo and no written page. The diary lists them, so no photo is out of
 * reach.
 */
fun photoOnlyDays(
    photos: List<JournalPhoto>,
    writtenDays: List<String>,
    today: String,
): List<String> =
    tapedPhotos(photos)
        .map { it.day }
        .distinct()
        .filter { it < today && it !in writtenDays }

/**
 * Takes every photo off the page and leaves the API to be told. The record goes once it answers.
 */
fun photosRemoved(photos: List<JournalPhoto>): List<JournalPhoto> = photos.map { it.copy(state = PhotoState.Removing) }

/**
 * Gives each photo that has no owner to the person signed in.
 */
fun photosClaimed(
    photos: List<JournalPhoto>,
    ownerId: String,
): List<JournalPhoto> = photos.map { if (it.ownerId.isEmpty()) it.copy(ownerId = ownerId) else it }

/**
 * The next photo this person has to send or remove.
 *
 * @param tried - the records already sent on this pass, so one that must wait does not repeat
 * @returns null when nothing is left on this pass
 */
fun nextPhotoToSend(
    photos: List<JournalPhoto>,
    ownerId: String,
    tried: List<JournalPhoto>,
): JournalPhoto? =
    photos.find { photo ->
        val unsettled = photo.state == PhotoState.Waiting || photo.state == PhotoState.Removing
        unsettled && photo.ownerId == ownerId && photo !in tried
    }

/**
 * Settles the record that was sent. A record that changed while it was on its way is left alone, so
 * the change is sent next.
 */
fun photosAfter(
    photos: List<JournalPhoto>,
    sent: JournalPhoto,
    answer: PhotoAnswer,
): List<JournalPhoto> {
    val settled = answer == PhotoAnswer.Kept || answer == PhotoAnswer.Refused
    if (!settled) return photos
    if (sent.state == PhotoState.Removing) return photos.filter { it != sent }
    val state = if (answer == PhotoAnswer.Kept) PhotoState.Kept else PhotoState.Refused
    return photos.map { if (it == sent) it.copy(state = state) else it }
}

private val PHOTO_TILTS = listOf(-7.0, 4.0, -3.0, 6.0)
