package app.trellis

private const val STATUS_REFUSED = 400

internal const val STATUS_PLAN_FULL = 403

private val STATUS_KEPT = 200..299

enum class Delivery {
    Kept,
    Refused,
    Unreached,
}

class AccountApi(
    private val api: ApiClient,
    private val accessToken: String,
) {
    fun readGarden(): AccountGarden? = bodyOf(api.signedCall("GET", "/garden", accessToken))?.let(::accountGardenFrom)

    fun saveGarden(body: String): HttpResponse? = api.sendOnce("/garden", accessToken, body)

    fun deleteGarden(): Delivery = deliveryOf(api.signedCall("DELETE", "/garden", accessToken))

    fun addSpace(body: String): Delivery = deliveryOf(api.sendOnce("/garden/spaces", accessToken, body))

    fun addContainer(body: String): Delivery = deliveryOf(api.sendOnce("/garden/containers", accessToken, body))

    fun addPlanting(body: String): Delivery = deliveryOf(api.sendOnce("/garden/plantings", accessToken, body))

    fun removePlanting(id: String): Delivery = deliveryOf(api.signedCall("DELETE", "/garden/plantings/$id", accessToken))

    /**
     * Reads today's page. Answers null when the API cannot be reached, which is not an empty page.
     */
    fun readToday(): TodayRead? = bodyOf(api.signedCall("GET", "/journal/today", accessToken))?.let(::todayReadFrom)

    /**
     * Reads one page of answered days, newest first.
     *
     * @param before asks for days older than this one, or null for the newest
     */
    fun readAnsweredDays(before: String?): List<AnsweredDay>? {
        val path = if (before == null) "/journal/days" else "/journal/days?before=$before"
        return bodyOf(api.signedCall("GET", path, accessToken))?.let(::answeredDaysFrom)
    }

    /**
     * Sends one answer. The account keeps the first answer to a task, so a second send is safe.
     */
    fun sendAnswer(mark: OfflineMark): Delivery = deliveryOf(api.signedCall("POST", "/journal/answers", accessToken, answerWriteJson(mark)))
}

/**
 * Sorts an answer by what the phone should do next. A refusal cannot change by sending again. A
 * lost connection, an expired session, a full plan or a server fault can.
 */
internal fun deliveryOf(answer: HttpResponse?): Delivery =
    when (answer?.status) {
        null -> Delivery.Unreached
        in STATUS_KEPT -> Delivery.Kept
        STATUS_REFUSED -> Delivery.Refused
        else -> Delivery.Unreached
    }

internal fun bodyOf(answer: HttpResponse?): String? = answer?.takeIf { it.status in STATUS_KEPT }?.body
