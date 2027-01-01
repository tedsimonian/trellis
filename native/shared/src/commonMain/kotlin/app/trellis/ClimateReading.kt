package app.trellis

data class ClimateReading(
    val growingSeasonDays: Int,
    val meanAnnualExtremeMinC: Double,
    val hardinessZone: String,
)

/**
 * Reads the public climate body for a place. A body that is not that climate answers null.
 */
fun climateFrom(body: String): ClimateReading? {
    val root = parseJson(body)?.asObject() ?: return null
    val season = root.numberField("growing_season_days")?.toInt() ?: return null
    val extreme = root.numberField("mean_annual_extreme_min_c") ?: return null
    val zone = root.stringField("hardiness_zone") ?: return null
    return ClimateReading(
        growingSeasonDays = season,
        meanAnnualExtremeMinC = extreme,
        hardinessZone = zone,
    )
}
