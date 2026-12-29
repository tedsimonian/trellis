package app.trellis

const val PHOTO_TIMEOUT_MS = 60_000

private const val PHOTO_OK = 200
private const val PHOTO_BAD_REQUEST = 400
private const val PHOTO_SIGNED_OUT = 401
private const val PHOTO_NOT_FOUND = 404
private const val PHOTO_TOO_LARGE = 413
private const val PHOTO_WRONG_TYPE = 415

/**
 * Sends and removes journal photos through the product API. Both calls are safe to repeat, because
 * the phone names the photo.
 */
class PhotoClient(
    private val url: String,
    private val http: HttpCall,
) {
    /**
     * Sends or removes one photo, whichever its record asks for.
     *
     * @param jpeg - the image, or null when the phone no longer has it
     */
    fun settle(
        photo: JournalPhoto,
        jpeg: ByteArray?,
        accessToken: String,
    ): PhotoAnswer =
        when {
            photo.state == PhotoState.Removing -> remove(photo, accessToken)
            jpeg == null -> PhotoAnswer.Refused
            else -> keep(photo, jpeg, accessToken)
        }

    /**
     * Sends a photo with its task, then without one when the API does not hold that task. The page
     * still keeps the photo.
     */
    private fun keep(
        photo: JournalPhoto,
        jpeg: ByteArray,
        accessToken: String,
    ): PhotoAnswer {
        val page = "${pathOf(photo)}?day=${encodeQueryValue(photo.day)}"
        if (photo.taskId.isNotEmpty()) {
            val status = put("$page&task_id=${encodeQueryValue(photo.taskId)}", jpeg, accessToken)
            if (status != PHOTO_NOT_FOUND && status != PHOTO_BAD_REQUEST) return keptAnswer(status)
        }
        return keptAnswer(put(page, jpeg, accessToken))
    }

    private fun put(
        path: String,
        jpeg: ByteArray,
        accessToken: String,
    ): Int? =
        http
            .send(
                HttpRequest(
                    method = "PUT",
                    url = joinUrl(url, path),
                    headers = mapOf("Authorization" to "Bearer $accessToken", "Content-Type" to "image/jpeg"),
                    bytes = jpeg,
                    timeoutMs = PHOTO_TIMEOUT_MS,
                ),
            )?.status

    private fun remove(
        photo: JournalPhoto,
        accessToken: String,
    ): PhotoAnswer {
        val answer =
            http.send(
                HttpRequest(
                    method = "DELETE",
                    url = joinUrl(url, pathOf(photo)),
                    headers = mapOf("Authorization" to "Bearer $accessToken"),
                    timeoutMs = SERVICE_TIMEOUT_MS,
                ),
            )
        if (answer?.status == PHOTO_NOT_FOUND) return PhotoAnswer.Kept
        return keptAnswer(answer?.status)
    }

    private fun pathOf(photo: JournalPhoto): String = "/journal/photos/${photo.id}"
}

private fun keptAnswer(status: Int?): PhotoAnswer =
    when (status) {
        PHOTO_OK -> PhotoAnswer.Kept
        PHOTO_TOO_LARGE, PHOTO_WRONG_TYPE -> PhotoAnswer.Refused
        null, PHOTO_SIGNED_OUT -> PhotoAnswer.StopForNow
        else -> PhotoAnswer.TryLater
    }
