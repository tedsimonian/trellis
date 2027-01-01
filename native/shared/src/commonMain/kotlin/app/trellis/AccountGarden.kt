package app.trellis

data class AccountSpace(
    val id: String,
    val exposure: String,
    val outdoorsPlace: String?,
    val greenhouseKind: String?,
)

data class AccountContainer(
    val id: String,
    val spaceId: String,
    val container: DraftContainer,
)

data class AccountPlanting(
    val id: String,
    val spaceId: String,
    val containerId: String,
    val plantId: String,
    val name: String,
    val startMethod: String?,
    val startedAsNote: String?,
)

data class AccountGarden(
    val answers: SetupDraft,
    val spaces: List<AccountSpace>,
    val containers: List<AccountContainer>,
    val plantings: List<AccountPlanting>,
)

private val CAMEL_BREAK = Regex("([a-z])([A-Z])")

private val WORD_BREAK = Regex("[\\s-]+")

/**
 * Writes a choice in the account's words. Android stores "Front yard", iPhone stores "frontYard",
 * and the account stores "front_yard".
 */
fun accountWord(choice: String): String =
    choice
        .trim()
        .replace(CAMEL_BREAK, "$1_$2")
        .replace(WORD_BREAK, "_")
        .lowercase()

/**
 * Reads the garden body the product API answers. A body with a row that cannot be read answers
 * null, so a missing row is never mistaken for one the gardener removed. The setup answers come back
 * as a draft with no space, and every choice stays in the account's own words, such as `front_yard`.
 */
fun accountGardenFrom(body: String): AccountGarden? = parseJson(body)?.asObject()?.let(::accountGardenIn)

internal fun accountGardenIn(fields: Map<String, JsonValue>): AccountGarden? {
    val person = fields.objectField("person") ?: return null
    return AccountGarden(
        answers = answersIn(person),
        spaces = rowsIn(fields, "spaces", ::spaceIn) ?: return null,
        containers = rowsIn(fields, "containers", ::containerIn) ?: return null,
        plantings = rowsIn(fields, "plantings", ::plantingIn) ?: return null,
    )
}

private fun <T> rowsIn(
    fields: Map<String, JsonValue>,
    name: String,
    read: (Map<String, JsonValue>) -> T?,
): List<T>? = fields.arrayField(name)?.map { row -> row.asObject()?.let(read) ?: return null }

private fun answersIn(person: Map<String, JsonValue>): SetupDraft =
    SetupDraft(
        location = placeIn(person),
        alreadyGrowing = person.booleanField("already_growing"),
        existingDescription = person.stringField("garden_description"),
        spacesSeen = true,
        timeAmount = person.numberField("time_amount")?.toInt(),
        timeUnit = person.stringField("time_unit"),
        timePeriod = person.stringField("time_period"),
        reviewAccepted = true,
    )

private fun placeIn(person: Map<String, JsonValue>): GardenPlace? {
    return GardenPlace(
        label = person.stringField("lookup_name") ?: return null,
        latitude = person.numberField("latitude") ?: return null,
        longitude = person.numberField("longitude") ?: return null,
        timezone = person.stringField("timezone") ?: return null,
        country = person.stringField("country_code").orEmpty(),
        admin1 = person.stringField("admin1"),
        source = person.stringField("location_source") ?: LOCATION_SOURCE_MANUAL,
    )
}

private fun spaceIn(fields: Map<String, JsonValue>): AccountSpace? {
    return AccountSpace(
        id = fields.stringField("id") ?: return null,
        exposure = fields.stringField("setting")?.let(::exposureFromSetting) ?: return null,
        outdoorsPlace = fields.stringField("outdoor_kind"),
        greenhouseKind = fields.stringField("greenhouse_kind"),
    )
}

private fun containerIn(fields: Map<String, JsonValue>): AccountContainer? {
    val sizeUnit = fields.stringField("size_unit")
    val width = fields.numberField("width")
    val height = fields.numberField("height")
    return AccountContainer(
        id = fields.stringField("id") ?: return null,
        spaceId = fields.stringField("space_id") ?: return null,
        container =
            DraftContainer(
                name = fields.stringField("name"),
                shape = fields.stringField("shape"),
                material = fields.stringField("material"),
                place = fields.stringField("place"),
                width = width,
                widthUnit = sizeUnit.takeIf { width != null },
                height = height,
                heightUnit = sizeUnit.takeIf { height != null },
            ),
    )
}

private fun plantingIn(fields: Map<String, JsonValue>): AccountPlanting? {
    val plantId = fields.stringField("plant_id") ?: return null
    return AccountPlanting(
        id = fields.stringField("id") ?: return null,
        spaceId = fields.stringField("space_id") ?: return null,
        containerId = fields.stringField("container_id") ?: return null,
        plantId = plantId,
        name = fields.stringField("name") ?: plantId,
        startMethod = startMethodFrom(fields.stringField("started_as")),
        startedAsNote = fields.stringField("started_as_note"),
    )
}

private const val STARTED_AS_SEED = "seed"

private const val STARTED_AS_YOUNG_PLANT = "young_plant"

private const val STARTED_AS_OTHER = "other"

private fun startMethodFrom(startedAs: String?): String? =
    when (startedAs) {
        STARTED_AS_SEED -> START_SEEDS
        STARTED_AS_YOUNG_PLANT -> START_YOUNG_PLANTS
        STARTED_AS_OTHER -> START_OTHER
        else -> null
    }

internal fun startedAsFrom(startMethod: String?): String? =
    when (startMethod) {
        START_SEEDS -> STARTED_AS_SEED
        START_YOUNG_PLANTS -> STARTED_AS_YOUNG_PLANT
        START_OTHER -> STARTED_AS_OTHER
        else -> null
    }

private const val SETTING_OUTDOORS = "outdoors"

private const val SETTING_INDOORS = "indoors"

private const val SETTING_GREENHOUSE = "greenhouse"

private fun exposureFromSetting(setting: String): String? =
    when (setting) {
        SETTING_OUTDOORS -> EXPOSURE_OUTDOOR
        SETTING_INDOORS -> EXPOSURE_INDOOR
        SETTING_GREENHOUSE -> EXPOSURE_GREENHOUSE
        else -> null
    }

internal fun settingFromExposure(exposure: String?): String? =
    when (exposure) {
        EXPOSURE_OUTDOOR -> SETTING_OUTDOORS
        EXPOSURE_INDOOR -> SETTING_INDOORS
        EXPOSURE_GREENHOUSE -> SETTING_GREENHOUSE
        else -> null
    }
