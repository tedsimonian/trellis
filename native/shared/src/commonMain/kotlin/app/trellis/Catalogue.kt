package app.trellis

data class CataloguePlaceNeeds(
    val growsInContainer: Boolean?,
    val growsInGround: Boolean?,
    val growsIndoors: Boolean?,
    val seasonLengthDays: Int?,
)

data class CataloguePlant(
    val id: String,
    val name: String,
    val adviceWithheld: Boolean,
    val placeNeeds: CataloguePlaceNeeds?,
)

data class CatalogueReading(
    val plants: List<CataloguePlant>,
    val catalogueVersion: String,
)

/**
 * Writes a catalogue reading back to the public catalogue body, so a phone can keep a saved copy.
 */
fun catalogueJson(reading: CatalogueReading): String =
    encodeJson(
        jsonObject(
            mapOf(
                "catalogue_version" to jsonStringValue(reading.catalogueVersion),
                "plants" to JsonValue.Arr(reading.plants.map(::plantJson)),
            ),
        ),
    )

/**
 * Reads the public catalogue body. An unpublished version still yields names. A body that is not
 * that catalogue answers null.
 */
fun catalogueFrom(body: String): CatalogueReading? {
    val root = parseJson(body)?.asObject() ?: return null
    val version = root.stringField("catalogue_version") ?: return null
    val plantsJson = root.arrayField("plants") ?: return null
    val plants = plantsJson.map { plantFrom(it) ?: return null }
    return CatalogueReading(plants = plants, catalogueVersion = version)
}

fun matchingCatalogueNames(
    plants: List<CataloguePlant>,
    typed: String,
): List<String> {
    val query = typed.trim()
    if (query.isEmpty()) return emptyList()
    return plants
        .filter { plant ->
            plant.name.contains(query, ignoreCase = true) ||
                plant.id.contains(query, ignoreCase = true)
        }.map { plant -> plant.name }
}

/**
 * Names plants whose recorded place needs fit this space. A missing place, a missing space, or a
 * missing figure leaves that plant off the list rather than filling the gap.
 *
 * @param growingSeasonDays the climate cell's season length already on the phone, or null when that
 * cell is absent
 */
fun recommendedCatalogueNames(
    plants: List<CataloguePlant>,
    exposure: String?,
    place: GardenPlace?,
    growingSeasonDays: Int?,
): List<String> {
    if (place == null || exposure == null) return emptyList()
    return plants
        .filter { plant -> fitsPlace(plant, exposure, growingSeasonDays) }
        .map { plant -> plant.name }
}

private fun plantJson(plant: CataloguePlant): JsonValue =
    jsonObject(
        mapOf(
            "id" to jsonStringValue(plant.id),
            "name" to jsonStringValue(plant.name),
            "advice_withheld" to jsonBoolValue(plant.adviceWithheld),
            "place_needs" to (plant.placeNeeds?.let(::placeNeedsJson) ?: JsonValue.Null),
        ),
    )

private fun placeNeedsJson(needs: CataloguePlaceNeeds): JsonValue =
    jsonObject(
        mapOf(
            "grows_in_container" to (needs.growsInContainer?.let(::jsonBoolValue) ?: JsonValue.Null),
            "grows_in_ground" to (needs.growsInGround?.let(::jsonBoolValue) ?: JsonValue.Null),
            "grows_indoors" to (needs.growsIndoors?.let(::jsonBoolValue) ?: JsonValue.Null),
            "season_length_days" to (needs.seasonLengthDays?.let { jsonNumberValue(it.toDouble()) } ?: JsonValue.Null),
        ),
    )

private fun plantFrom(value: JsonValue): CataloguePlant? {
    val fields = value.asObject() ?: return null
    val id = fields.stringField("id") ?: return null
    val name = fields.stringField("name") ?: return null
    val adviceWithheld = fields.booleanField("advice_withheld") ?: return null
    return CataloguePlant(
        id = id,
        name = name,
        adviceWithheld = adviceWithheld,
        placeNeeds = placeNeedsFrom(fields["place_needs"]),
    )
}

private fun placeNeedsFrom(value: JsonValue?): CataloguePlaceNeeds? {
    if (value == null || value is JsonValue.Null) return null
    val fields = value.asObject() ?: return null
    return CataloguePlaceNeeds(
        growsInContainer = fields.booleanField("grows_in_container"),
        growsInGround = fields.booleanField("grows_in_ground"),
        growsIndoors = fields.booleanField("grows_indoors"),
        seasonLengthDays = fields.numberField("season_length_days")?.toInt(),
    )
}

private fun fitsPlace(
    plant: CataloguePlant,
    exposure: String,
    growingSeasonDays: Int?,
): Boolean {
    val needs = plant.placeNeeds ?: return false
    if (!fitsSpace(needs, exposure)) return false
    return fitsSeason(needs.seasonLengthDays, growingSeasonDays)
}

private fun fitsSpace(
    needs: CataloguePlaceNeeds,
    exposure: String,
): Boolean =
    when (exposure) {
        EXPOSURE_INDOOR -> {
            needs.growsIndoors == true
        }

        EXPOSURE_OUTDOOR, EXPOSURE_GREENHOUSE -> {
            needs.growsInGround == true || needs.growsInContainer == true
        }

        else -> {
            false
        }
    }

private fun fitsSeason(
    seasonLengthDays: Int?,
    growingSeasonDays: Int?,
): Boolean {
    if (seasonLengthDays == null || growingSeasonDays == null) return true
    return growingSeasonDays >= seasonLengthDays
}
