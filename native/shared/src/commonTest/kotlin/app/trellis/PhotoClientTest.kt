package app.trellis

import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PhotoClientTest {
    private val photo = JournalPhoto(id = "p1", ownerId = "me", day = "2026-06-01", taskId = "water")
    private val jpeg = byteArrayOf(1, 2, 3)

    @Test
    fun aPhotoGoesUpAsItsOwnBytesUnderItsOwnName() {
        val http = AnsweringHttp(200)
        assertEquals(PhotoAnswer.Kept, client(http).settle(photo, jpeg, "token"))
        val sent = http.requests.single()
        assertEquals("PUT", sent.method)
        assertEquals("https://api.example/journal/photos/p1?day=2026-06-01&task_id=water", sent.url)
        assertEquals("Bearer token", sent.headers["Authorization"])
        assertContentEquals(jpeg, bodyBytes(sent))
    }

    @Test
    fun aTaskTheApiDoesNotHoldLeavesThePhotoOnThePage() {
        val http = AnsweringHttp(404, 200)
        assertEquals(PhotoAnswer.Kept, client(http).settle(photo, jpeg, "token"))
        assertEquals("https://api.example/journal/photos/p1?day=2026-06-01", http.requests.last().url)
    }

    @Test
    fun aPhotoWaitsUnlessTheApiKeepsOrRefusesIt() {
        val answers = listOf(null, 401, 404, 500, 413, 415).map { client(AnsweringHttp(it)).settle(page(), jpeg, "token") }
        assertEquals(
            listOf(
                PhotoAnswer.StopForNow,
                PhotoAnswer.StopForNow,
                PhotoAnswer.TryLater,
                PhotoAnswer.TryLater,
                PhotoAnswer.Refused,
                PhotoAnswer.Refused,
            ),
            answers,
        )
    }

    @Test
    fun removingAPhotoTheApiNeverHadIsDone() {
        val http = AnsweringHttp(404)
        val removing = photo.copy(state = PhotoState.Removing)
        assertEquals(PhotoAnswer.Kept, client(http).settle(removing, null, "token"))
        assertEquals("DELETE", http.requests.single().method)
        assertNull(bodyBytes(http.requests.single()))
    }

    private fun page(): JournalPhoto = photo.copy(taskId = "")

    private fun client(http: HttpCall): PhotoClient = PhotoClient("https://api.example", http)
}

private class AnsweringHttp(
    private vararg val statuses: Int?,
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()

    override fun send(request: HttpRequest): HttpResponse? {
        requests += request
        return statuses[(requests.size - 1).coerceAtMost(statuses.lastIndex)]?.let { HttpResponse(it, "") }
    }
}
