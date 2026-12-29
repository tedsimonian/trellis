package app.trellis

private const val CREATED = 201

private const val OK = 200

private const val REFUSED = 400

private const val PLAN_FULL = 403

private const val SERVER_FAULT = 500

class FakeAccountHttp(
    private val listedPlantIds: Set<String>,
    private val spaceLimit: Int = Int.MAX_VALUE,
) : HttpCall {
    val requests = mutableListOf<HttpRequest>()
    private val spaces = linkedMapOf<String, Map<String, JsonValue>>()
    private val containers = linkedMapOf<String, Map<String, JsonValue>>()
    val plantings = linkedMapOf<String, Map<String, JsonValue>>()
    val photoIds = linkedSetOf<String>()
    var answers = mutableListOf<Map<String, JsonValue>>()
    var reachable = true

    var losesAnswersAfterWriting = false

    var failing = false

    fun spaceCount(): Int = spaces.size

    fun containerCount(): Int = containers.size

    fun forgetGarden() {
        photoIds.clear()
        spaces.clear()
        containers.clear()
        plantings.clear()
    }

    fun forgetPlanting(plantId: String) {
        plantings.values.removeAll { it.stringField("plant_id") == plantId }
    }

    override fun send(request: HttpRequest): HttpResponse? {
        requests += request
        if (!reachable) return null
        if (failing) return HttpResponse(SERVER_FAULT, "{}")
        val answer = answerTo(request)
        return if (losesAnswersAfterWriting) null else answer
    }

    private fun answerTo(request: HttpRequest): HttpResponse {
        val path = request.url.substringAfter("example.test")
        val body =
            request.body
                ?.let(::parseJson)
                ?.asObject()
                .orEmpty()
        if (path.startsWith("/garden/plantings/")) return removePlanting(path)
        if (path.startsWith("/journal/photos/")) return answerPhoto(request.method, photoIdIn(path))
        return when ("${request.method} $path") {
            "GET /garden" -> HttpResponse(OK, gardenText())
            "POST /garden" -> saveGarden(body)
            "DELETE /garden" -> HttpResponse(OK, "{}").also { forgetGarden() }
            "GET /journal/photos" -> HttpResponse(OK, photosText())
            "POST /garden/spaces" -> if (spaces.size < spaceLimit) addRow(spaces, body) else HttpResponse(PLAN_FULL, "{}")
            "POST /garden/containers" -> addRow(containers, body)
            "POST /garden/plantings" -> addPlanting(body)
            "POST /journal/answers" -> HttpResponse(CREATED, "{}").also { answers += body }
            else -> HttpResponse(REFUSED, "{}")
        }
    }

    private fun answerPhoto(
        method: String,
        photoId: String,
    ): HttpResponse {
        if (method == "DELETE") photoIds -= photoId else photoIds += photoId
        return HttpResponse(OK, "{}")
    }

    private fun photoIdIn(path: String): String = path.removePrefix("/journal/photos/").substringBefore("?")

    private fun photosText(): String =
        photoIds.joinToString(",", """{"photos":[""", "]}") { """{"id":"$it","local_date":"2026-12-29","task_id":null}""" }

    private fun removePlanting(path: String): HttpResponse {
        plantings.remove(path.substringAfterLast("/"))
        return HttpResponse(OK, "{}")
    }

    private fun addRow(
        rows: MutableMap<String, Map<String, JsonValue>>,
        row: Map<String, JsonValue>,
    ): HttpResponse {
        rows.getOrPut(row.stringField("id")!!) { row }
        return HttpResponse(CREATED, "{}")
    }

    private fun addPlanting(row: Map<String, JsonValue>): HttpResponse {
        if (row.stringField("plant_id") !in listedPlantIds) return HttpResponse(REFUSED, "{}")
        val spaceId = containers[row.stringField("container_id")]?.get("space_id") ?: return HttpResponse(REFUSED, "{}")
        return addRow(plantings, row + ("space_id" to spaceId) + ("name" to jsonStringValue(row.stringField("plant_id")!!)))
    }

    private fun saveGarden(body: Map<String, JsonValue>): HttpResponse {
        val unknown = mutableListOf<JsonValue>()
        if (body.arrayField("spaces").orEmpty().size > spaceLimit) return HttpResponse(PLAN_FULL, "{}")
        if (spaces.isEmpty()) {
            for (space in body.arrayField("spaces").orEmpty().map { it.asObject()!! }) {
                addRow(spaces, space)
                for (container in space.arrayField("containers").orEmpty().map { it.asObject()!! }) {
                    addRow(containers, container + ("space_id" to space.getValue("id")))
                    for (planting in container.arrayField("plantings").orEmpty().map { it.asObject()!! }) {
                        val answer = addPlanting(planting + ("container_id" to container.getValue("id")))
                        if (answer.status == REFUSED) unknown += planting.getValue("plant_id")
                    }
                }
            }
        }
        return HttpResponse(CREATED, """{"unknown_plant_ids":${encodeJson(JsonValue.Arr(unknown))},"garden":${gardenText()}}""")
    }

    private fun gardenText(): String =
        encodeJson(
            jsonObject(
                mapOf(
                    "person" to parseJson(PERSON)!!,
                    "spaces" to rowsJson(spaces),
                    "containers" to rowsJson(containers),
                    "plantings" to rowsJson(plantings),
                ),
            ),
        )

    private fun rowsJson(rows: Map<String, Map<String, JsonValue>>): JsonValue = JsonValue.Arr(rows.values.map(::jsonObject))
}

private const val PERSON =
    """{"time_amount":15,"time_unit":"minute","time_period":"day","already_growing":false,
    "garden_description":null,"lookup_name":"Nairobi","latitude":-1.29,"longitude":36.82,
    "timezone":"Africa/Nairobi","country_code":"KE","admin1":null,"location_source":"manual"}"""
