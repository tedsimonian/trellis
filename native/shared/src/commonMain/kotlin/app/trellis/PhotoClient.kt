package app.trellis

const val PHOTO_TIMEOUT_MS = 60_000

private const val PHOTOS_PATH = "/journal/photos"
private const val PHOTO_OK = 200
private const val PHOTO_BAD_REQUEST = 400
private const val PHOTO_SIGNED_OUT = 401
private const val PHOTO_NOT_FOUND = 404
private const val PHOTO_TOO_LARGE = 413
private const val PHOTO_WRONG_TYPE = 415

/**
 * One photo the API was asked for. [jpeg] is null when the API answered without it.
 */
class PhotoReading(
    val jpeg: ByteArray?,
)

/**
 * Sends, removes and fetches one gardener's journal photos through the product API. Sending and
 * removing are safe to repeat, because the phone names the photo.
 */
class PhotoClient(
    private val url: String,
    private val http: HttpCall,
    private val accessToken: String,
) {
    /**
     * Removes a photo that left its page, and sends any other.
     *
     * @param jpeg - the image, or null when the phone no longer has it
     */
    fun settle(
        photo: JournalPhoto,
        jpeg: ByteArray?,
    ): PhotoAnswer = if (photo.state == PhotoState.Removing) remove(photo.id) else send(photo, jpeg)

    /**
     * Sends a photo with its task, then without one when the API does not hold that task. The page
     * still keeps the photo.
     */
    private fun send(
        photo: JournalPhoto,
        jpeg: ByteArray?,
    ): PhotoAnswer {
        if (jpeg == null) return PhotoAnswer.Refused
        val page = "${pathOf(photo.id)}?day=${encodeQueryValue(photo.day)}"
        if (photo.taskId.isNotEmpty()) {
            val status = put("$page&task_id=${encodeQueryValue(photo.taskId)}", jpeg)
            if (status != PHOTO_NOT_FOUND && status != PHOTO_BAD_REQUEST) return keptAnswer(status)
        }
        return keptAnswer(put(page, jpeg))
    }

    /**
     * Lists the photos the account holds. Answers null when they could not be read, which is not an
     * empty list.
     */
    fun list(): List<JournalPhoto>? {
        val answer = call("GET", PHOTOS_PATH)?.takeIf { it.status == PHOTO_OK } ?: return null
        return parseJson(answer.body)?.asObject()?.arrayField("photos")?.mapNotNull { it.asObject()?.let(::photoIn) }
    }

    /**
     * Fetches one image. Answers null when the API cannot be reached.
     */
    fun read(photoId: String): PhotoReading? {
        val answer = call("GET", pathOf(photoId)) ?: return null
        return PhotoReading(answer.bytes.takeIf { answer.status == PHOTO_OK })
    }

    private fun remove(photoId: String): PhotoAnswer =
        when (call("DELETE", pathOf(photoId))?.status) {
            PHOTO_OK, PHOTO_NOT_FOUND -> PhotoAnswer.Removed
            null, PHOTO_SIGNED_OUT -> PhotoAnswer.StopForNow
            else -> PhotoAnswer.TryLater
        }

    private fun put(
        path: String,
        jpeg: ByteArray,
    ): Int? =
        http
            .send(
                HttpRequest(
                    method = "PUT",
                    url = joinUrl(url, path),
                    headers = authorization() + ("Content-Type" to "image/jpeg"),
                    bytes = jpeg,
                    timeoutMs = PHOTO_TIMEOUT_MS,
                ),
            )?.status

    private fun call(
        method: String,
        path: String,
    ): HttpResponse? =
        http.send(
            HttpRequest(
                method = method,
                url = joinUrl(url, path),
                headers = authorization(),
                timeoutMs = PHOTO_TIMEOUT_MS,
            ),
        )

    private fun authorization(): Map<String, String> = mapOf("Authorization" to "Bearer $accessToken")

    private fun pathOf(photoId: String): String = "$PHOTOS_PATH/$photoId"
}

private fun photoIn(fields: Map<String, JsonValue>): JournalPhoto? {
    return JournalPhoto(
        id = fields.stringField("id") ?: return null,
        day = fields.stringField("local_date") ?: return null,
        taskId = fields.stringField("task_id").orEmpty(),
        state = PhotoState.Kept,
    )
}

private fun keptAnswer(status: Int?): PhotoAnswer =
    when (status) {
        PHOTO_OK -> PhotoAnswer.Kept
        PHOTO_TOO_LARGE, PHOTO_WRONG_TYPE -> PhotoAnswer.Refused
        null, PHOTO_SIGNED_OUT -> PhotoAnswer.StopForNow
        else -> PhotoAnswer.TryLater
    }
