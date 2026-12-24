package app.trellis.android.garden

import app.trellis.DraftContainer
import app.trellis.GardenAccount
import app.trellis.GardenPlace
import app.trellis.GardenRead
import app.trellis.JsonValue
import app.trellis.SetupDraft
import app.trellis.asArray
import app.trellis.climateCellKey
import app.trellis.encodeJson
import app.trellis.jsonObject
import app.trellis.jsonStringValue
import app.trellis.parseJson

private const val SPACE_KEY = "setup-space"
private const val CONTAINER_KEY = "setup-container"
private const val QUANTITY_ONE = 1

/**
 * Saves the first garden once, when a live session already holds the climate cell as read. Never
 * retries the minting RPCs.
 */
fun saveGardenOnce(
    account: GardenAccount,
    drafts: List<SetupDraft>,
    day: String,
): Boolean {
    val first = drafts.firstOrNull() ?: return false
    val place = first.location ?: return false
    when (account.readGarden()) {
        is GardenRead.Held -> return drafts.drop(1).all { addExtraSpace(account, it) }
        GardenRead.None -> Unit
        else -> return false
    }
    val cell = climateCellAsRead(account, place) ?: return false
    val payload = gardenJson(first, cell, day) ?: return false
    val created = account.createGarden(payload) ?: return false
    if (created.status !in 200..299) return false
    return drafts.drop(1).all { addExtraSpace(account, it) }
}

private fun addExtraSpace(
    account: GardenAccount,
    draft: SetupDraft,
): Boolean {
    val payload = spaceJson(draft) ?: return false
    val added = account.addSpace(payload) ?: return false
    return added.status in 200..299
}

private fun climateCellAsRead(
    account: GardenAccount,
    place: GardenPlace,
): JsonValue? {
    val key = climateCellKey(place.latitude, place.longitude)
    val response = account.readClimateCell(key) ?: return null
    if (response.status !in 200..299) return null
    val rows = parseJson(response.body)?.asArray() ?: return null
    return rows.firstOrNull()
}

private fun gardenJson(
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

private fun spaceJson(draft: SetupDraft): String? {
    val day = draft.location?.timezone ?: return null
    return spaceContents(draft, day)?.let(::encodeJson)
}

private fun spaceContents(
    draft: SetupDraft,
    day: String,
): JsonValue.Obj? {
    val exposure = draft.exposure ?: return null
    val container = draft.container ?: return null
    val fields =
        mutableMapOf<String, JsonValue>(
            "space" to spaceRecord(draft, exposure),
            "containers" to JsonValue.Arr(listOf(containerRecord(container))),
            "plantings" to JsonValue.Arr(draft.plants.map { plantRecord(it.cropSlug, day) }),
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
            "shade_level" to jsonStringValue("none"),
            "grow_light" to jsonStringValue("none"),
        ),
    )

private fun containerRecord(container: DraftContainer): JsonValue {
    val place = container.place
    val plot = place == "Raised bed" || place == "Pallet bed" || place == "In the ground"
    return jsonObject(
        mapOf(
            "key" to jsonStringValue(CONTAINER_KEY),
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
    slug: String,
    day: String,
): JsonValue =
    jsonObject(
        mapOf(
            "key" to jsonStringValue(slug),
            "container_key" to jsonStringValue(CONTAINER_KEY),
            "crop_slug" to jsonStringValue(slug),
            "cultivar" to JsonValue.Null,
            "quantity" to JsonValue.Num(QUANTITY_ONE.toDouble()),
            "propagation_method" to jsonStringValue("seed"),
            "source" to jsonStringValue("seed"),
            "started_at" to jsonStringValue("${day}T12:00:00Z"),
            "current_stage_key" to jsonStringValue("sown"),
            "stage_entered_at" to jsonStringValue("${day}T12:00:00Z"),
            "planting_year_index" to JsonValue.Num(QUANTITY_ONE.toDouble()),
            "status" to jsonStringValue("planned"),
            "raised_under_cover" to JsonValue.Null,
            "last_watered_on" to JsonValue.Null,
            "hardening_off_days_done" to JsonValue.Num(0.0),
            "last_hardened_off_on" to JsonValue.Null,
        ),
    )

private fun greenhouseRecord(draft: SetupDraft): JsonValue? {
    if (draft.exposure != app.trellis.EXPOSURE_GREENHOUSE) return null
    val structure =
        when (draft.greenhouseKind) {
            "Glass house" -> "freestanding_glass"
            "Lean-to" -> "lean_to"
            "Polytunnel" -> "polytunnel"
            else -> return null
        }
    return jsonObject(
        mapOf(
            "structure" to jsonStringValue(structure),
            "heating" to jsonStringValue("none"),
            "heater_set_point_c" to JsonValue.Null,
            "ventilation" to jsonStringValue("none"),
            "shading" to jsonStringValue("none"),
            "thermometer" to jsonStringValue("none"),
            "glazing_layers" to JsonValue.Null,
            "floor_area_m2" to JsonValue.Null,
        ),
    )
}

private fun placementOf(draft: SetupDraft): String =
    when (draft.exposure) {
        app.trellis.EXPOSURE_INDOOR -> {
            "room"
        }

        app.trellis.EXPOSURE_GREENHOUSE -> {
            "greenhouse_interior"
        }

        else -> {
            when (draft.outdoorsPlace) {
                "Front yard" -> "front_yard"
                "Porch" -> "patio"
                "Balcony" -> "balcony"
                "Rooftop" -> "rooftop"
                else -> "backyard"
            }
        }
    }

private fun spaceName(draft: SetupDraft): String =
    draft.outdoorsPlace ?: draft.greenhouseKind ?: when (draft.exposure) {
        app.trellis.EXPOSURE_INDOOR -> "Indoors"
        app.trellis.EXPOSURE_GREENHOUSE -> "Greenhouse"
        else -> "Outdoors"
    }

private fun containerType(place: String?): String =
    when (place) {
        "Raised bed", "Pallet bed" -> "raised_bed"
        "In the ground" -> "ground"
        else -> "pot"
    }

private fun materialStored(material: String?): String? =
    when (material) {
        "Plastic" -> "plastic"
        "Terracotta", "Clay" -> "terracotta"
        "Cement" -> "metal"
        else -> null
    }
