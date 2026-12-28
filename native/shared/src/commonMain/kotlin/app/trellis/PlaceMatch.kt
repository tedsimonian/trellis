package app.trellis

/**
 * Picks a lookup hit whose name matches the reverse-geocoded city. A miss stays unanswered rather
 * than keeping the first search row.
 *
 * @param city locality from the phone geocoder, or null when the geocoder named nothing
 */
fun matchingPlaceForCity(
    city: String?,
    matches: List<GardenPlace>,
): GardenPlace? {
    val needle = city?.trim().orEmpty()
    if (needle.isEmpty()) return null
    return matches.firstOrNull { place -> placeNamesCity(place, needle) }
}

private fun placeNamesCity(
    place: GardenPlace,
    city: String,
): Boolean {
    if (place.label.contains(city, ignoreCase = true)) return true
    val named = place.label.substringBefore(",").trim()
    return named.equals(city, ignoreCase = true)
}

/**
 * Builds a GPS place only when the lookup named a real city, country, and timezone.
 */
fun gpsPlaceFromMatch(
    match: GardenPlace,
    latitude: Double,
    longitude: Double,
): GardenPlace? {
    if (match.country.isBlank() || match.timezone.isBlank()) return null
    if (match.timezone == "UTC" && match.country == "ZZ") return null
    return match.copy(
        latitude = latitude,
        longitude = longitude,
        source = LOCATION_SOURCE_GPS,
    )
}
