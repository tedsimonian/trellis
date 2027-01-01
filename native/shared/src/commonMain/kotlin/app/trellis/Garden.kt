package app.trellis

const val EXPOSURE_OUTDOOR = "outdoor"

const val EXPOSURE_GREENHOUSE = "greenhouse"

const val EXPOSURE_INDOOR = "indoor"

const val LOCATION_SOURCE_GPS = "gps"

const val LOCATION_SOURCE_MANUAL = "manual"

data class GardenPlace(
    val label: String,
    val latitude: Double,
    val longitude: Double,
    val timezone: String,
    val country: String,
    val admin1: String?,
    val source: String,
)
