package app.trellis

const val GARDEN_SPACE_SELECT =
    "id,name,exposure,placement,purpose,aspect_degrees,has_window,sun_hours_estimate,shade_level," +
        "grow_light,created_at,resting_since,rest_offered_on,still_tending_said_on,rested_while_away_on," +
        "locations!inner(id,label,latitude,longitude,timezone,country,admin1,source,climate_cell_key)," +
        "containers(id,kind,type,material,label,depth_cm,depth_band,length_cm,length_band,width_cm," +
        "width_band,volume_l,growing_medium,already_filled,resting_since,quantity,archived_at)," +
        "plantings(id,container_id,cultivar,quantity,source,status,current_stage_key,stage_entered_at," +
        "started_at,planting_year_index,raised_under_cover,last_watered_on,hardening_off_days_done," +
        "last_hardened_off_on,hardening_run_days,hardening_hours_shown,shade_up_until," +
        "empty_handed_pickings,still_picking_said_on,ended_at,ending_said,ended_on,ended_on_seen," +
        "last_clear_night,ending_awaits_answer,crops!inner(slug),planting_supply_marks(supply,mark)," +
        "planting_jobs_done(template_id,done_on))"

const val GREENHOUSE_PROFILE_SELECT =
    "garden_space_id,structure,heating,heater_set_point_c,ventilation,shading,thermometer," +
        "glazing_layers,floor_area_m2"

const val PROFILE_TIME_SELECT = "time_investment_amount,time_investment_unit,time_investment_period"

const val CLIMATE_CELL_SELECT =
    "cell_key,latitude,longitude,hardiness_zone,zone_source,derived_hardiness_zone," +
        "mean_annual_extreme_min_c,last_frost_doy_p10,last_frost_doy_p50,last_frost_doy_p90," +
        "first_frost_doy_p10,first_frost_doy_p50,first_frost_doy_p90,growing_season_days," +
        "soil_temp_10c_doy,warm_nights_doy,warm_soil_doy,warm_soil_never,source_note,computed_at"

const val RELEASED_TASK_SELECT =
    "id,garden_space_id,planting_id,headline,card_body,instructions,success_criterion,template_id," +
        "status,window_start,window_end,weather_dependent,diary_headline,diary_note"

const val ANSWER_SELECT =
    "task_key,occurred_at,answer,answered_on,effective_on,source,last_of_it,card,sow_again,received_at"

const val DIARY_ENTRY_SELECT =
    "id,headline,body,occurred_at,effective_at,kind,task_id,garden_space_id,planting_id"

/**
 * Reads garden spaces from a PostgREST body. A row that cannot be read is dropped. An empty list
 * means the account holds no garden, not that the read failed.
 */
fun gardenSpacesFrom(body: String): List<GardenSpace>? {
    val rows = parseJson(body)?.asArray() ?: return null
    return rows.mapNotNull { row -> gardenSpaceFrom(row) }
}

fun greenhouseProfilesFrom(body: String): Map<String, GreenhousePlace>? {
    val rows = parseJson(body)?.asArray() ?: return null
    val profiles = linkedMapOf<String, GreenhousePlace>()
    for (row in rows) {
        val fields = row.asObject() ?: continue
        val spaceId = fields.stringField("garden_space_id") ?: continue
        val structure = fields.stringField("structure") ?: continue
        val heating = fields.stringField("heating") ?: continue
        profiles[spaceId] = GreenhousePlace(structure, heating)
    }
    return profiles
}

fun timeAvailableFrom(body: String): TimeAvailable? {
    val rows = parseJson(body)?.asArray() ?: return null
    val fields = rows.firstOrNull()?.asObject() ?: return null
    val amount = fields.numberField("time_investment_amount")?.toInt() ?: return null
    val unit = fields.stringField("time_investment_unit") ?: return null
    val period = fields.stringField("time_investment_period") ?: return null
    return TimeAvailable(amount, unit, period)
}

/**
 * Joins spaces, greenhouse profiles, and the profile time. Greenhouse spaces keep the profile that
 * names whether the glass is heated.
 */
fun gardenFrom(
    spaces: List<GardenSpace>,
    greenhouses: Map<String, GreenhousePlace>,
    timeAvailable: TimeAvailable?,
): Garden {
    val joined =
        spaces.map { space ->
            if (space.exposure != EXPOSURE_GREENHOUSE) {
                space
            } else {
                space.copy(greenhouse = greenhouses[space.id] ?: space.greenhouse)
            }
        }
    return Garden(joined, timeAvailable)
}

internal fun gardenSpaceFrom(row: JsonValue): GardenSpace? {
    val fields = row.asObject() ?: return null
    val id = fields.stringField("id") ?: return null
    val name = fields.stringField("name") ?: return null
    val exposure = fields.stringField("exposure") ?: return null
    val placement = fields.stringField("placement") ?: return null
    val location = placeFrom(fields["locations"] ?: return null) ?: return null
    val shade = fields.stringField("shade_level") ?: return null
    val growLight = fields.stringField("grow_light") ?: return null
    return GardenSpace(
        id = id,
        name = name,
        exposure = exposure,
        placement = placement,
        location = location,
        climateCellKey = fields.objectField("locations")?.stringField("climate_cell_key"),
        sunHoursEstimate = fields.numberField("sun_hours_estimate"),
        shadeLevel = shade,
        growLight = growLight,
        greenhouse = null,
        restingSince = fields.stringField("resting_since"),
        containers = containersFrom(fields.arrayField("containers").orEmpty()),
        plantings = plantingsFrom(fields.arrayField("plantings").orEmpty()),
    )
}

internal fun placeFrom(value: JsonValue): GardenPlace? {
    val fields = value.asObject() ?: return null
    val label = fields.stringField("label") ?: return null
    val latitude = fields.numberField("latitude") ?: return null
    val longitude = fields.numberField("longitude") ?: return null
    val timezone = fields.stringField("timezone") ?: return null
    val country = fields.stringField("country") ?: return null
    val source = fields.stringField("source") ?: return null
    return GardenPlace(
        label = label,
        latitude = latitude,
        longitude = longitude,
        timezone = timezone,
        country = country,
        admin1 = fields.stringField("admin1"),
        source = source,
    )
}

internal fun containersFrom(rows: List<JsonValue>): List<GardenContainer> = rows.mapNotNull { row -> containerFrom(row) }

internal fun containerFrom(row: JsonValue): GardenContainer? {
    val fields = row.asObject() ?: return null
    if (fields.stringField("archived_at") != null) return null
    val id = fields.stringField("id") ?: return null
    val kind = fields.stringField("kind") ?: return null
    val label = fields.stringField("label") ?: return null
    val quantity = fields.numberField("quantity")?.toInt() ?: return null
    return GardenContainer(
        id = id,
        kind = kind,
        type = fields.stringField("type"),
        material = fields.stringField("material"),
        label = label,
        depthCm = fields.numberField("depth_cm"),
        lengthCm = fields.numberField("length_cm"),
        widthCm = fields.numberField("width_cm"),
        volumeL = fields.numberField("volume_l"),
        growingMedium = fields.stringField("growing_medium"),
        alreadyFilled = fields.booleanField("already_filled"),
        quantity = quantity,
        restingSince = fields.stringField("resting_since"),
    )
}

internal fun plantingsFrom(rows: List<JsonValue>): List<GardenPlanting> = rows.mapNotNull { row -> plantingFrom(row) }

internal fun plantingFrom(row: JsonValue): GardenPlanting? {
    val fields = row.asObject() ?: return null
    val id = fields.stringField("id") ?: return null
    val containerId = fields.stringField("container_id") ?: return null
    val cropSlug = fields.objectField("crops")?.stringField("slug") ?: return null
    val quantity = fields.numberField("quantity")?.toInt() ?: return null
    val source = fields.stringField("source") ?: return null
    val status = fields.stringField("status") ?: return null
    val stage = fields.stringField("current_stage_key") ?: return null
    val entered = fields.stringField("stage_entered_at") ?: return null
    return GardenPlanting(
        id = id,
        containerId = containerId,
        cropSlug = cropSlug,
        cultivar = fields.stringField("cultivar"),
        quantity = quantity,
        source = source,
        status = status,
        currentStageKey = stage,
        stageEnteredOn = entered.take(CALENDAR_DAY_LENGTH),
    )
}

private const val CALENDAR_DAY_LENGTH = 10
