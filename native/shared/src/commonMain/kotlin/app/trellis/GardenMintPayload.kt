package app.trellis

private const val SPACE_KEY = "setup-space"
private const val CONTAINER_KEY = "setup-container"
private const val QUANTITY_ONE = 1

/**
 * Builds the local mint payload from answered setup facts. Unanswered shade, grow light, greenhouse
 * fittings, start method, and cement stay null.
 */
fun gardenMintPayload(
    draft: SetupDraft,
    cell: JsonValue,
    day: String,
): String? {
    val place = draft.location ?: return null
    val space = spaceContents(draft, day) ?: return null
    val fields = space.fields.toMutableMap()
    fields["climate_cell"] = cell
    fields["location"] = locationJson(place)
    fields["time_investment"] = timeJson(draft)
    return encodeJson(jsonObject(fields))
}

/**
 * Builds one extra space payload from answered facts.
 */
fun spaceMintPayload(draft: SetupDraft): String? {
    val day = draft.location?.timezone ?: return null
    return spaceContents(draft, day)?.let(::encodeJson)
}

private fun spaceContents(
    draft: SetupDraft,
    day: String,
): JsonValue.Obj? {
    val exposure = draft.exposure ?: return null
    val containers = draft.containers()
    if (containers.isEmpty()) return null
    val fields =
        mutableMapOf<String, JsonValue>(
            "space" to spaceRecord(draft, exposure),
            "containers" to JsonValue.Arr(containers.mapIndexed { index, held -> containerRecord(held, index) }),
            "plantings" to JsonValue.Arr(draft.plants.map { plantRecord(it, draft.startMethod, day) }),
        )
    greenhouseRecord(draft)?.let { fields["greenhouse"] = it }
    return JsonValue.Obj(fields)
}

private fun locationJson(place: GardenPlace): JsonValue =
    jsonObject(
        mapOf(
            "label" to jsonStringValue(place.label),
            "latitude" to JsonValue.Num(place.latitude),
            "longitude" to JsonValue.Num(place.longitude),
            "timezone" to jsonStringValue(place.timezone),
            "country" to jsonStringValue(place.country),
            "admin1" to (place.admin1?.let(::jsonStringValue) ?: JsonValue.Null),
            "source" to jsonStringValue(place.source),
        ),
    )

private fun timeJson(draft: SetupDraft): JsonValue {
    val amount = draft.timeAmount ?: return JsonValue.Null
    val unit = draft.timeUnit ?: return JsonValue.Null
    val period = draft.timePeriod ?: return JsonValue.Null
    return jsonObject(
        mapOf(
            "amount" to JsonValue.Num(amount.toDouble()),
            "unit" to jsonStringValue(unit),
            "period" to jsonStringValue(period),
        ),
    )
}

private fun spaceRecord(
    draft: SetupDraft,
    exposure: String,
): JsonValue =
    jsonObject(
        mapOf(
            "key" to jsonStringValue(SPACE_KEY),
            "name" to jsonStringValue(spaceName(draft)),
            "exposure" to jsonStringValue(exposure),
            "placement" to jsonStringValue(placementOf(draft)),
            "purpose" to JsonValue.Null,
            "aspect_degrees" to JsonValue.Null,
            "has_window" to JsonValue.Null,
            "sun_hours_estimate" to JsonValue.Null,
            "shade_level" to JsonValue.Null,
            "grow_light" to JsonValue.Null,
        ),
    )

private fun containerRecord(
    container: DraftContainer,
    index: Int,
): JsonValue {
    val place = container.place
    val plot = isPlotPlace(place)
    return jsonObject(
        mapOf(
            "key" to jsonStringValue(containerKey(index)),
            "kind" to jsonStringValue(if (plot) "plot" else "container"),
            "type" to jsonStringValue(containerType(place)),
            "material" to (materialStored(container.material)?.let(::jsonStringValue) ?: JsonValue.Null),
            "label" to jsonStringValue(container.name ?: place ?: "Container"),
            "depth_cm" to JsonValue.Null,
            "depth_band" to JsonValue.Null,
            "length_cm" to JsonValue.Null,
            "length_band" to JsonValue.Null,
            "width_cm" to (container.width?.let { JsonValue.Num(it) } ?: JsonValue.Null),
            "width_band" to JsonValue.Null,
            "volume_l" to JsonValue.Null,
            "growing_medium" to JsonValue.Null,
            "already_filled" to JsonValue.Null,
            "quantity" to JsonValue.Num(QUANTITY_ONE.toDouble()),
        ),
    )
}

private fun plantRecord(
    plant: DraftPlant,
    startMethod: String?,
    day: String,
): JsonValue {
    val method = plant.startMethod ?: startMethod
    return jsonObject(
        mapOf(
            "key" to jsonStringValue(plant.cropSlug),
            "container_key" to jsonStringValue(containerKey(plant.containerIndex)),
            "crop_slug" to jsonStringValue(plant.cropSlug),
            "cultivar" to JsonValue.Null,
            "quantity" to JsonValue.Num(QUANTITY_ONE.toDouble()),
            "propagation_method" to (propagationStored(method)?.let(::jsonStringValue) ?: JsonValue.Null),
            "source" to (propagationStored(method)?.let(::jsonStringValue) ?: JsonValue.Null),
            "started_at" to jsonStringValue("${day}T12:00:00Z"),
            "current_stage_key" to (stageStored(method)?.let(::jsonStringValue) ?: JsonValue.Null),
            "stage_entered_at" to jsonStringValue("${day}T12:00:00Z"),
            "planting_year_index" to JsonValue.Num(QUANTITY_ONE.toDouble()),
            "status" to jsonStringValue("planned"),
            "raised_under_cover" to JsonValue.Null,
            "last_watered_on" to JsonValue.Null,
            "hardening_off_days_done" to JsonValue.Num(0.0),
            "last_hardened_off_on" to JsonValue.Null,
        ),
    )
}

private fun greenhouseRecord(draft: SetupDraft): JsonValue? {
    if (draft.exposure != EXPOSURE_GREENHOUSE) return null
    val structure = greenhouseStructure(draft.greenhouseKind) ?: return null
    return jsonObject(
        mapOf(
            "structure" to jsonStringValue(structure),
            "heating" to JsonValue.Null,
            "heater_set_point_c" to JsonValue.Null,
            "ventilation" to JsonValue.Null,
            "shading" to JsonValue.Null,
            "thermometer" to JsonValue.Null,
            "glazing_layers" to JsonValue.Null,
            "floor_area_m2" to JsonValue.Null,
        ),
    )
}

private fun placementOf(draft: SetupDraft): String =
    when (draft.exposure) {
        EXPOSURE_INDOOR -> "room"
        EXPOSURE_GREENHOUSE -> "greenhouse_interior"
        else -> outdoorPlacement(draft.outdoorsPlace)
    }

private fun spaceName(draft: SetupDraft): String =
    draft.outdoorsPlace ?: draft.greenhouseKind ?: when (draft.exposure) {
        EXPOSURE_INDOOR -> "Indoors"
        EXPOSURE_GREENHOUSE -> "Greenhouse"
        else -> "Outdoors"
    }

private fun containerType(place: String?): String =
    when {
        isRaisedPlace(place) -> "raised_bed"
        isGroundPlace(place) -> "ground"
        else -> "pot"
    }

private fun materialStored(material: String?): String? =
    when (material?.lowercase()) {
        "plastic" -> "plastic"
        "terracotta" -> "terracotta"
        else -> null
    }

private fun isPlotPlace(place: String?): Boolean = isRaisedPlace(place) || isGroundPlace(place)

private fun isRaisedPlace(place: String?): Boolean {
    val named = place?.lowercase()?.replace(" ", "")
    return named == "raisedbed" || named == "palletbed"
}

private fun isGroundPlace(place: String?): Boolean {
    val named = place?.lowercase()?.replace(" ", "")
    return named == "intheground"
}

private fun outdoorPlacement(place: String?): String =
    when (place?.lowercase()?.replace(" ", "")) {
        "frontyard" -> "front_yard"
        "porch" -> "patio"
        "balcony" -> "balcony"
        "rooftop" -> "rooftop"
        else -> "backyard"
    }

private fun greenhouseStructure(kind: String?): String? =
    when (kind?.lowercase()?.replace(" ", "")?.replace("-", "")) {
        "glasshouse" -> "freestanding_glass"
        "leanto" -> "lean_to"
        "polytunnel" -> "polytunnel"
        else -> null
    }

private fun propagationStored(method: String?): String? =
    when (method) {
        START_SEEDS -> "direct_sow"
        START_YOUNG_PLANTS -> "seedling_purchase"
        else -> null
    }

private fun stageStored(method: String?): String? =
    when (method) {
        START_SEEDS -> "sown"
        START_YOUNG_PLANTS -> "planted"
        else -> null
    }

private fun containerKey(index: Int): String = if (index == 0) CONTAINER_KEY else "$CONTAINER_KEY-$index"
