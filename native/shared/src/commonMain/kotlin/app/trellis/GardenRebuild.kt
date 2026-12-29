package app.trellis

private const val SUCCESS_MIN = 200

private const val SUCCESS_MAX = 299

private val REBUILD_TASK_ID = Regex("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")

/**
 * Saves the first rebuild garden through the product API. Garden-object writes are sent once. A
 * space or plant the API refuses does not hold back the rest.
 *
 * @returns true only when the API kept every space and plant
 */
fun saveRebuildGarden(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    drafts: List<SetupDraft>,
): Boolean {
    val first = drafts.firstOrNull() ?: return false
    if (!openRebuildSession(api, accessToken, appVersion)) return false
    if (!saveRebuildPlace(api, accessToken, appVersion, first)) return false
    if (!saveRebuildTime(api, accessToken, appVersion, first)) return false
    return drafts.map { saveRebuildSpace(api, accessToken, appVersion, it) }.all { it }
}

/**
 * Records one journal answer on the product API. A second send of the same task does nothing. A
 * sample task has no rebuild id, so its answer stays on the phone.
 *
 * @param reason null when nobody gave one
 */
fun recordRebuildAnswer(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    mark: OfflineMark,
    reason: String?,
): Boolean {
    if (!REBUILD_TASK_ID.matches(mark.taskKey)) return false
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "task_id" to jsonStringValue(mark.taskKey),
                    "outcome" to jsonStringValue(mark.answer),
                    "reason" to (reason?.let(::jsonStringValue) ?: JsonValue.Null),
                    "note" to (mark.note?.let(::jsonStringValue) ?: JsonValue.Null),
                ),
            ),
        )
    val answer = api.send("POST", "/journal/answers", accessToken, body, appVersion) ?: return false
    return answer.status in SUCCESS_MIN..SUCCESS_MAX
}

private fun openRebuildSession(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
): Boolean {
    val answer = api.send("POST", "/session", accessToken, "{}", appVersion) ?: return false
    return answer.status in SUCCESS_MIN..SUCCESS_MAX
}

private fun saveRebuildPlace(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    draft: SetupDraft,
): Boolean {
    val place = draft.location ?: return false
    if (place.country.isBlank()) return false
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "lookup_name" to jsonStringValue(place.label),
                    "latitude" to jsonNumberValue(place.latitude),
                    "longitude" to jsonNumberValue(place.longitude),
                    "timezone" to jsonStringValue(place.timezone),
                    "country_code" to jsonStringValue(place.country),
                ),
            ),
        )
    val answer = api.send("POST", "/garden/place", accessToken, body, appVersion) ?: return false
    return answer.status in SUCCESS_MIN..SUCCESS_MAX
}

private fun saveRebuildTime(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    draft: SetupDraft,
): Boolean {
    val amount = draft.timeAmount?.toDouble()
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "amount" to (amount?.let(::jsonNumberValue) ?: JsonValue.Null),
                    "period" to (draft.timePeriod?.let(::jsonStringValue) ?: JsonValue.Null),
                ),
            ),
        )
    val answer = api.send("POST", "/garden/time", accessToken, body, appVersion) ?: return false
    return answer.status in SUCCESS_MIN..SUCCESS_MAX
}

private fun saveRebuildSpace(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    draft: SetupDraft,
): Boolean {
    val spaceId = createRebuildSpace(api, accessToken, appVersion, draft) ?: return false
    val containerId =
        createRebuildContainer(api, accessToken, appVersion, spaceId, draft) ?: return false
    val version = catalogueVersion(api, accessToken, appVersion) ?: return false
    return draft.plants
        .map { addRebuildPlanting(api, accessToken, appVersion, containerId, it.cropSlug, version) }
        .all { it }
}

private fun createRebuildSpace(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    draft: SetupDraft,
): String? {
    val setting = rebuildSetting(draft.exposure) ?: return null
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "setting" to jsonStringValue(setting),
                    "outdoor_kind" to
                        (draft.outdoorsPlace?.let(::jsonStringValue) ?: JsonValue.Null),
                    "greenhouse_kind" to
                        (draft.greenhouseKind?.let(::jsonStringValue) ?: JsonValue.Null),
                    "name" to jsonStringValue(rebuildSpaceName(draft)),
                ),
            ),
        )
    val answer =
        api.sendOnce("POST", "/garden/spaces", accessToken, body, appVersion) ?: return null
    if (answer.status !in SUCCESS_MIN..SUCCESS_MAX) return null
    return parseJson(answer.body)?.asObject()?.stringField("id")
}

private fun createRebuildContainer(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    spaceId: String,
    draft: SetupDraft,
): String? {
    val container = draft.container ?: return null
    val material = container.material ?: return null
    val shape = container.shape ?: container.place ?: return null
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "space_id" to jsonStringValue(spaceId),
                    "shape" to jsonStringValue(shape),
                    "material" to jsonStringValue(material),
                    "name" to (container.name?.let(::jsonStringValue) ?: JsonValue.Null),
                    "width" to (container.width?.let(::jsonNumberValue) ?: JsonValue.Null),
                    "height" to (container.height?.let(::jsonNumberValue) ?: JsonValue.Null),
                    "size_unit" to (container.widthUnit?.let(::jsonStringValue) ?: JsonValue.Null),
                ),
            ),
        )
    val answer =
        api.sendOnce("POST", "/garden/containers", accessToken, body, appVersion) ?: return null
    if (answer.status !in SUCCESS_MIN..SUCCESS_MAX) return null
    return parseJson(answer.body)?.asObject()?.stringField("id")
}

private fun addRebuildPlanting(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
    containerId: String,
    plantId: String,
    catalogueVersion: String,
): Boolean {
    val body =
        encodeJson(
            jsonObject(
                mapOf(
                    "container_id" to jsonStringValue(containerId),
                    "plant_id" to jsonStringValue(plantId),
                    "catalogue_version" to jsonStringValue(catalogueVersion),
                ),
            ),
        )
    val answer =
        api.sendOnce("POST", "/garden/plantings", accessToken, body, appVersion) ?: return false
    return answer.status in SUCCESS_MIN..SUCCESS_MAX
}

private fun catalogueVersion(
    api: ApiClient,
    accessToken: String,
    appVersion: String,
): String? {
    val answer = api.send("GET", "/catalogue", accessToken, body = null, appVersion) ?: return null
    if (answer.status !in SUCCESS_MIN..SUCCESS_MAX) return null
    return parseJson(answer.body)?.asObject()?.stringField("catalogue_version")
}

private fun rebuildSetting(exposure: String?): String? =
    when (exposure) {
        EXPOSURE_OUTDOOR -> "outdoors"
        EXPOSURE_INDOOR -> "indoors"
        EXPOSURE_GREENHOUSE -> "greenhouse"
        else -> null
    }

private fun rebuildSpaceName(draft: SetupDraft): String =
    draft.outdoorsPlace ?: draft.greenhouseKind ?: when (draft.exposure) {
        EXPOSURE_INDOOR -> "Indoors"
        EXPOSURE_GREENHOUSE -> "Greenhouse"
        else -> "Outdoors"
    }
