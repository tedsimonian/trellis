package app.trellis

private const val UNIT_CENTIMETRES = "cm"

private const val UNIT_INCHES = "in"

private const val CENTIMETRES_PER_INCH = 2.54

internal data class SpaceToSend(
    val draft: SetupDraft,
    val row: LedgerSpace,
)

/**
 * Pairs each space with its row. A space with no kind stays on the phone, because the account needs
 * one and must not be sent a guess.
 */
internal fun spacesToSend(
    drafts: List<SetupDraft>,
    ledger: GardenLedger,
): List<SpaceToSend> =
    drafts
        .zip(ledger.spaces) { draft, row -> SpaceToSend(draft, row) }
        .filter { settingFromExposure(it.draft.exposure) != null }

/**
 * Writes the whole garden, or null when it has no place or no space to send.
 *
 * @param answers the newest space, because the phones keep the place, time and setup answers there
 */
internal fun gardenWriteJson(
    answers: SetupDraft,
    spaces: List<SpaceToSend>,
): String? {
    val place = answers.location ?: return null
    if (spaces.isEmpty()) return null
    val spaceRows =
        spaces.map { (draft, row) ->
            jsonObject((spaceFields(draft, row) ?: return null) + ("containers" to containersJson(draft, row)))
        }
    return encodeJson(
        jsonObject(
            mapOf(
                "place" to placeJson(place),
                "time" to timeJson(answers),
                "already_growing" to (answers.alreadyGrowing?.let(::jsonBoolValue) ?: JsonValue.Null),
                "garden_description" to jsonTextOrNull(answers.existingDescription),
                "spaces" to JsonValue.Arr(spaceRows),
            ),
        ),
    )
}

internal fun spaceWriteJson(
    draft: SetupDraft,
    space: LedgerSpace,
): String? = spaceFields(draft, space)?.let { encodeJson(jsonObject(it)) }

internal fun containerWriteJson(
    container: DraftContainer,
    id: String,
    spaceId: String,
): String = encodeJson(jsonObject(containerFields(container, id) + ("space_id" to jsonStringValue(spaceId))))

internal fun plantingWriteJson(
    plant: LedgerPlant,
    draft: SetupDraft,
    containerId: String,
): String = encodeJson(jsonObject(plantingFields(plant, draft) + ("container_id" to jsonStringValue(containerId))))

/**
 * The position of the container a plant stands in. A plant whose container is unknown stands in the
 * first one, which is where setup puts every plant.
 */
internal fun containerIndexOf(
    plant: LedgerPlant,
    draft: SetupDraft,
): Int {
    val asked = draft.plants.find { it.name == plant.name }?.containerIndex ?: 0
    return if (asked in draft.containers().indices) asked else 0
}

private fun placeJson(place: GardenPlace): JsonValue =
    jsonObject(
        mapOf(
            "lookup_name" to jsonStringValue(place.label),
            "latitude" to jsonNumberValue(place.latitude),
            "longitude" to jsonNumberValue(place.longitude),
            "timezone" to jsonStringValue(place.timezone),
            "country_code" to jsonTextOrNull(place.country),
            "admin1" to jsonTextOrNull(place.admin1),
            "location_source" to jsonTextOrNull(place.source),
        ),
    )

private fun timeJson(draft: SetupDraft): JsonValue =
    jsonObject(
        mapOf(
            "amount" to jsonNumberOrNull(draft.timeAmount?.toDouble()),
            "unit" to jsonTextOrNull(draft.timeUnit),
            "period" to jsonTextOrNull(draft.timePeriod),
        ),
    )

private fun spaceFields(
    draft: SetupDraft,
    space: LedgerSpace,
): Map<String, JsonValue>? {
    val setting = settingFromExposure(draft.exposure) ?: return null
    return mapOf(
        "id" to jsonStringValue(space.id),
        "setting" to jsonStringValue(setting),
        "outdoor_kind" to jsonWordOrNull(draft.outdoorsPlace),
        "greenhouse_kind" to jsonWordOrNull(draft.greenhouseKind),
    )
}

private fun containersJson(
    draft: SetupDraft,
    space: LedgerSpace,
): JsonValue =
    JsonValue.Arr(
        draft.containers().zip(space.containers).mapIndexedNotNull { index, (container, held) ->
            if (!hasNeededDetails(container)) return@mapIndexedNotNull null
            val plants = space.plants.filter { containerIndexOf(it, draft) == index }
            val plantings = JsonValue.Arr(plants.map { jsonObject(plantingFields(it, draft)) })
            jsonObject(containerFields(container, held.id) + ("plantings" to plantings))
        },
    )

private fun containerFields(
    container: DraftContainer,
    id: String,
): Map<String, JsonValue> {
    val sizeUnit = container.widthUnit ?: container.heightUnit
    return mapOf(
        "id" to jsonStringValue(id),
        "shape" to jsonWordOrNull(container.shape),
        "material" to jsonWordOrNull(container.material),
        "place" to jsonWordOrNull(container.place),
        "name" to jsonTextOrNull(container.name),
        "width" to jsonNumberOrNull(container.width),
        "height" to jsonNumberOrNull(sizeIn(sizeUnit, container.height, container.heightUnit)),
        "size_unit" to jsonTextOrNull(sizeUnit),
    )
}

/**
 * Converts a height to the unit the width uses, because the account holds one unit for both.
 */
private fun sizeIn(
    unit: String?,
    size: Double?,
    sizeUnit: String?,
): Double? =
    when {
        size == null || sizeUnit == null || sizeUnit == unit -> size
        unit == UNIT_CENTIMETRES -> size * CENTIMETRES_PER_INCH
        unit == UNIT_INCHES -> size / CENTIMETRES_PER_INCH
        else -> size
    }

/**
 * Writes a plant. Setup asks once how all its plants start, so a plant with no answer of its own
 * takes that one. A plant marked [START_NOT_ASKED] is sent with no answer.
 */
private fun plantingFields(
    plant: LedgerPlant,
    draft: SetupDraft,
): Map<String, JsonValue> {
    val own = draft.plants.find { it.name == plant.name && it.startMethod != null }
    val startMethod = own?.startMethod ?: draft.startMethod
    val note = if (own != null) own.startedAsNote else draft.startedAsNote
    return mapOf(
        "id" to jsonStringValue(plant.id),
        "plant_id" to jsonStringValue(plant.plantId),
        "started_as" to jsonTextOrNull(startedAsFrom(startMethod)),
        "started_as_note" to jsonTextOrNull(startedAsNoteFor(startMethod, note)),
    )
}

internal fun jsonTextOrNull(value: String?): JsonValue = value?.ifBlank { null }?.let(::jsonStringValue) ?: JsonValue.Null

private fun jsonWordOrNull(value: String?): JsonValue = jsonTextOrNull(value?.let(::accountWord))

private fun jsonNumberOrNull(value: Double?): JsonValue = value?.let(::jsonNumberValue) ?: JsonValue.Null
