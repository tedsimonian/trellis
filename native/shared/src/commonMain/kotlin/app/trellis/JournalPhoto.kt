package app.trellis

enum class PhotoState {
    Waiting,
    Kept,
    MovedSinceKept,
    Refused,
    OnlyOnThisPhone,
    Removing,
}

/**
 * One photo taped into the journal. The image itself is a file on the phone named for [id].
 *
 * @param day - the garden day whose page holds it
 * @param taskId - empty when it belongs to the page rather than a task
 */
data class JournalPhoto(
    val id: String,
    val day: String,
    val taskId: String,
    val state: PhotoState = PhotoState.Waiting,
)

enum class PhotoAnswer {
    Kept,
    Refused,
    Removed,
    TryLater,
    StopForNow,
}

/**
 * How finely to draw a photo's JPEG, best first. A phone keeps the first one that [photoFits].
 */
val PHOTO_QUALITY_PERCENTS = listOf(82, 60, 40)

private const val MOST_PHOTO_BYTES = 4_194_304

/**
 * Says whether the API takes a photo of this size. It refuses a larger one for good.
 */
fun photoFits(byteCount: Int): Boolean = byteCount <= MOST_PHOTO_BYTES

fun photoStateNamed(name: String): PhotoState = PhotoState.entries.find { it.name == name } ?: PhotoState.Waiting

fun photoFileName(photoId: String): String = "$photoId.jpg"

/**
 * The slight turn of a taped photo. Photos side by side never share one.
 *
 * @param place - where it sits in its row, from 0
 */
fun photoTilt(place: Int): Double = PHOTO_TILTS[place % PHOTO_TILTS.size]

fun photosOnPage(
    photos: List<JournalPhoto>,
    day: String,
): List<JournalPhoto> = tapedPhotos(photos).filter { it.day == day }

private fun tapedPhotos(photos: List<JournalPhoto>): List<JournalPhoto> = photos.filter { it.state != PhotoState.Removing }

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
        if (photo.taskId != taskId || photo.day == day) return@map photo
        photo.copy(day = day, state = stateOnceMoved(photo.state))
    }

private fun stateOnceMoved(state: PhotoState): PhotoState =
    when (state) {
        PhotoState.Kept, PhotoState.MovedSinceKept -> PhotoState.MovedSinceKept
        PhotoState.Waiting, PhotoState.Refused -> PhotoState.Waiting
        PhotoState.OnlyOnThisPhone, PhotoState.Removing -> state
    }

/**
 * Takes a photo off its page. The record stays until the API has deleted the photo, even for one
 * that seems unsent, because it may have arrived without the phone hearing so.
 */
fun photosWithout(
    photos: List<JournalPhoto>,
    photoId: String,
): List<JournalPhoto> =
    photos.mapNotNull { photo ->
        when {
            photo.id != photoId -> photo
            photo.state == PhotoState.OnlyOnThisPhone -> null
            else -> photo.copy(state = PhotoState.Removing)
        }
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
 * The photos in one book, with where its garden stands on the account.
 */
data class HeldPhotos(
    val ledger: GardenLedger,
    val photos: List<JournalPhoto>,
)

/**
 * True when this person's account holds this garden, so its photos may go up and come down. Deleting
 * a garden takes every photo on the account with it, so none moves while a deletion waits, or before
 * the next garden is saved.
 */
fun photosMayMove(
    held: HeldPhotos,
    personId: String,
): Boolean = held.ledger.ownerId == personId && held.ledger.gardenOnAccount && !held.ledger.deleteWaiting

/**
 * Drops the photos the account once kept and no longer lists, because they were removed on another
 * phone. Run this before a moved photo is sent, or sending it would bring it back.
 */
fun photosStillOnAccount(
    photos: List<JournalPhoto>,
    onAccount: List<JournalPhoto>,
): List<JournalPhoto> {
    val listedIds = onAccount.map { it.id }.toSet()
    return photos.filter { photo ->
        val wasKept = photo.state == PhotoState.Kept || photo.state == PhotoState.MovedSinceKept
        !wasKept || photo.id in listedIds
    }
}

/**
 * The next photo to send or remove, or null when none can go now. Removals go first.
 *
 * @param tried - photos already tried in this pass, so one that must wait does not hold up the rest
 */
fun nextPhotoToSettle(
    held: HeldPhotos,
    personId: String,
    tried: List<JournalPhoto>,
): JournalPhoto? {
    if (!photosMayMove(held, personId)) return null
    val untried = held.photos.filter { it !in tried }
    return untried.find { it.state == PhotoState.Removing }
        ?: untried.find { it.state == PhotoState.Waiting || it.state == PhotoState.MovedSinceKept }
}

/**
 * The account's photos this phone does not hold, newest day first. Choose them before settling any
 * photo, because a removed photo's record goes while the list still names it.
 */
fun photosToFetch(
    onAccount: List<JournalPhoto>,
    held: List<JournalPhoto>,
): List<JournalPhoto> {
    val heldIds = held.map { it.id }.toSet()
    return onAccount.filter { it.id !in heldIds }.sortedByDescending { it.day }
}

/**
 * Makes the kept photos wait again, for a garden that replaces the one on the account.
 */
fun photosSentAgain(photos: List<JournalPhoto>): List<JournalPhoto> =
    photos.map { photo ->
        val wasKept = photo.state == PhotoState.Kept || photo.state == PhotoState.MovedSinceKept
        if (wasKept) photo.copy(state = PhotoState.Waiting) else photo
    }

/**
 * Settles the record that was sent. A record that changed while it was on its way is left alone, so
 * the change is sent next.
 */
fun photosAfter(
    photos: List<JournalPhoto>,
    sent: JournalPhoto,
    answer: PhotoAnswer,
): List<JournalPhoto> =
    when (answer) {
        PhotoAnswer.Kept -> photos.map { if (it == sent) it.copy(state = PhotoState.Kept) else it }
        PhotoAnswer.Refused -> photos.map { if (it == sent) it.copy(state = PhotoState.Refused) else it }
        PhotoAnswer.Removed -> photos.filter { it != sent }
        PhotoAnswer.TryLater, PhotoAnswer.StopForNow -> photos
    }

private val PHOTO_TILTS = listOf(-7.0, 4.0, -3.0, 6.0)
