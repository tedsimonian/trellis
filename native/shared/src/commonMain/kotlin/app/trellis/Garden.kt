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

data class GardenContainer(
    val id: String,
    val kind: String,
    val type: String?,
    val material: String?,
    val label: String,
    val depthCm: Double?,
    val lengthCm: Double?,
    val widthCm: Double?,
    val volumeL: Double?,
    val growingMedium: String?,
    val alreadyFilled: Boolean?,
    val quantity: Int,
    val restingSince: String?,
)

data class GardenPlanting(
    val id: String,
    val containerId: String,
    val cropSlug: String,
    val cultivar: String?,
    val quantity: Int,
    val source: String,
    val status: String,
    val currentStageKey: String,
    val stageEnteredOn: String,
)

data class GreenhousePlace(
    val structure: String,
    val heating: String,
)

data class GardenSpace(
    val id: String,
    val name: String,
    val exposure: String,
    val placement: String,
    val location: GardenPlace,
    val climateCellKey: String?,
    val sunHoursEstimate: Double?,
    val shadeLevel: String,
    val growLight: String,
    val greenhouse: GreenhousePlace?,
    val restingSince: String?,
    val containers: List<GardenContainer>,
    val plantings: List<GardenPlanting>,
)

data class TimeAvailable(
    val amount: Int,
    val unit: String,
    val period: String,
)

data class Garden(
    val spaces: List<GardenSpace>,
    val timeAvailable: TimeAvailable?,
)

/**
 * Names the stored climate-cell key for a coordinate. The cell is stored as read; frost-date
 * guarding belongs on a later read, not on this key.
 */
fun climateCellKey(
    latitude: Double,
    longitude: Double,
): String = "${roundCellCoordinate(latitude)},${roundCellCoordinate(longitude)}"

private const val CELL_COORDINATE_SCALE = 100.0

internal fun roundCellCoordinate(value: Double): Double {
    val scaled = kotlin.math.round(value * CELL_COORDINATE_SCALE)
    return scaled / CELL_COORDINATE_SCALE
}
