package app.trellis

data class CataloguePlaceNeeds(
    val growsInContainer: Boolean?,
    val growsInGround: Boolean?,
    val growsIndoors: Boolean?,
    val seasonLengthDays: Int?,
    val frost: String?,
    val heat: String?,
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

private const val FROST_FREE_SEASON_DAYS = 364

private const val FREEZE_C = 0.0

private const val FAHRENHEIT_FREEZE = 32.0

private const val FAHRENHEIT_SCALE = 9.0

private const val CELSIUS_SCALE = 5.0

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
 * Names plants whose recorded space and climate facts fit this garden. A missing place, space,
 * climate cell, or plant fact leaves that plant off the list rather than filling the gap.
 */
fun recommendedCatalogueNames(
    plants: List<CataloguePlant>,
    exposure: String?,
    place: GardenPlace?,
    climate: ClimateReading?,
): List<String> {
    if (place == null || exposure == null || climate == null) return emptyList()
    return plants
        .filter { plant -> fitsPlace(plant, exposure, climate) }
        .map { plant -> plant.name }
}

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
        frost = fields.stringField("frost"),
        heat = fields.stringField("heat"),
    )
}

private fun fitsPlace(
    plant: CataloguePlant,
    exposure: String,
    climate: ClimateReading,
): Boolean {
    val needs = plant.placeNeeds ?: return false
    if (!fitsSpace(needs, exposure)) return false
    if (!fitsSeason(needs.seasonLengthDays, climate.growingSeasonDays)) return false
    return fitsClimate(needs, exposure, climate)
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
    growingSeasonDays: Int,
): Boolean {
    if (seasonLengthDays == null) return true
    return growingSeasonDays >= seasonLengthDays
}

private fun fitsClimate(
    needs: CataloguePlaceNeeds,
    exposure: String,
    climate: ClimateReading,
): Boolean {
    if (exposure == EXPOSURE_INDOOR) return needs.growsIndoors == true
    val frost = needs.frost ?: return checkedSeasonOnly(needs)
    if (!frostFactHolds(frost, climate)) return false
    return true
}

private fun checkedSeasonOnly(needs: CataloguePlaceNeeds): Boolean = needs.seasonLengthDays != null

private fun frostFactHolds(
    frost: String,
    climate: ClimateReading,
): Boolean {
    val recordedMinF = recordedMinimumF(frost)
    if (recordedMinF != null && extremeMinF(climate) < recordedMinF) return false
    if (frostIntolerant(frost) && placeHasFrost(climate)) return false
    if (freezeIntolerant(frost) && climate.meanAnnualExtremeMinC < FREEZE_C) return false
    if (freezeSuitabilityOnly(frost) && placeHasFrost(climate)) return false
    return true
}

private fun frostIntolerant(frost: String): Boolean {
    val text = frost.lowercase()
    return text.contains("will not tolerate frost") ||
        text.contains("does not tolerate frost") ||
        text.contains("intolerant of frost") ||
        text.contains("frost and freeze sensitive") ||
        text.contains("not cold hardy") ||
        text.contains("tropics and the warm subtropics")
}

private fun freezeIntolerant(frost: String): Boolean {
    val text = frost.lowercase()
    return text.contains("not suitable for freezing") || text.contains("cannot survive freezing")
}

/**
 * A freeze limit with no recorded minimum and no planting-after-frost timing cannot support a
 * claim that the plant fits a place that still has frost.
 */
private fun freezeSuitabilityOnly(frost: String): Boolean {
    val text = frost.lowercase()
    if (!text.contains("not suitable for freezing")) return false
    if (recordedMinimumF(frost) != null) return false
    return !frostTiming(frost)
}

private fun frostTiming(frost: String): Boolean {
    val text = frost.lowercase()
    return text.contains("after") && text.contains("frost")
}

private fun placeHasFrost(climate: ClimateReading): Boolean =
    climate.growingSeasonDays < FROST_FREE_SEASON_DAYS || climate.meanAnnualExtremeMinC < FREEZE_C

private fun recordedMinimumF(frost: String): Double? {
    val match = MINIMUM_F.find(frost) ?: return null
    return match.groupValues[1].toDoubleOrNull()
}

private fun extremeMinF(climate: ClimateReading): Double =
    climate.meanAnnualExtremeMinC * FAHRENHEIT_SCALE / CELSIUS_SCALE + FAHRENHEIT_FREEZE

private val MINIMUM_F =
    Regex(
        """(?:below|above|to)\s+(-?\d+(?:\.\d+)?)\s*(?:°\s*F|degrees?\s+F)""",
        RegexOption.IGNORE_CASE,
    )
