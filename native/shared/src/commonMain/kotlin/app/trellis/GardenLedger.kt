package app.trellis

import kotlin.uuid.ExperimentalUuidApi
import kotlin.uuid.Uuid

enum class LedgerState {
    Waiting,
    Saved,
    Refused,
}

data class LedgerContainer(
    val id: String,
    val state: LedgerState = LedgerState.Waiting,
)

data class LedgerPlant(
    val id: String,
    val plantId: String,
    val name: String,
    val state: LedgerState = LedgerState.Waiting,
)

data class LedgerSpace(
    val id: String,
    val state: LedgerState = LedgerState.Waiting,
    val containers: List<LedgerContainer> = emptyList(),
    val plants: List<LedgerPlant> = emptyList(),
)

data class GardenLedger(
    val ownerId: String? = null,
    val accountChecked: Boolean = false,
    val gardenOnAccount: Boolean = false,
    val deleteWaiting: Boolean = false,
    val spaces: List<LedgerSpace> = emptyList(),
    val removals: List<String> = emptyList(),
)

fun emptyGardenLedger(ownerId: String?): GardenLedger = GardenLedger(ownerId = ownerId)

fun ledgerOwnedBy(
    ledger: GardenLedger,
    ownerId: String,
): GardenLedger = ledger.copy(ownerId = ownerId)

/**
 * Starts over after the gardener deletes the garden. The account is told on the next sync.
 */
fun ledgerAfterGardenDeleted(ledger: GardenLedger): GardenLedger =
    GardenLedger(ownerId = ledger.ownerId, accountChecked = ledger.accountChecked, deleteWaiting = true)

/**
 * Gives an id to every space, container and plant that has none, and notes the plants that left the
 * garden. Spaces and containers match by position, because neither phone removes one. Plants match
 * by name, which is how both phones hold them. Store the ledger before sending, so a request sent
 * again names the same row and cannot make a second one.
 *
 * @param catalogue the plants the account can list, empty when the catalogue could not be read
 */
fun trackGarden(
    ledger: GardenLedger,
    drafts: List<SetupDraft>,
    catalogue: List<CataloguePlant>,
): GardenLedger {
    val held = drafts.mapIndexed { index, draft -> trackSpace(ledger.spaces.getOrNull(index), draft, catalogue) }
    val kept = held.flatMap { space -> space.plants.map { it.id } }.toSet()
    val gone =
        ledger.spaces
            .flatMap { it.plants }
            .filter { it.id !in kept && it.state != LedgerState.Refused }
            .map { it.id }
    return ledger.copy(spaces = held, removals = (ledger.removals + gone).distinct())
}

private fun trackSpace(
    held: LedgerSpace?,
    draft: SetupDraft,
    catalogue: List<CataloguePlant>,
): LedgerSpace {
    val space = held ?: LedgerSpace(id = newRowId())
    val containers =
        draft.containers().mapIndexed { index, _ ->
            space.containers.getOrNull(index) ?: LedgerContainer(id = newRowId())
        }
    val plants =
        draft.plants.distinctBy { it.name }.map { trackPlant(space.plants, it, cataloguePlantId(it.name, catalogue)) }
    return space.copy(containers = containers, plants = plants + rowsSharingAName(space.plants, plants))
}

/**
 * Finds the saved rows that share a name with a plant still in the garden. "Beans" and "Bean" are
 * two rows with one catalogue name, and a new phone shows them as one plant. Neither was removed.
 */
private fun rowsSharingAName(
    held: List<LedgerPlant>,
    tracked: List<LedgerPlant>,
): List<LedgerPlant> {
    val trackedIds = tracked.map { it.id }
    val names = tracked.map { it.name }
    return held.filter { it.state == LedgerState.Saved && it.id !in trackedIds && it.name in names }
}

/**
 * Finds the row for a plant, or starts one. A plant refused under a guessed id starts again once
 * the catalogue names its real one.
 */
private fun trackPlant(
    held: List<LedgerPlant>,
    plant: DraftPlant,
    catalogueId: String?,
): LedgerPlant {
    val plantId = catalogueId ?: plant.cropSlug
    val kept = held.find { it.name == plant.name }
    val refusedUnderAnotherId = kept?.state == LedgerState.Refused && kept.plantId != plantId
    if (kept != null && !refusedUnderAnotherId) return kept
    return LedgerPlant(id = newRowId(), plantId = plantId, name = plant.name)
}

/**
 * True when a plant still needs its catalogue id, so the catalogue is read only then.
 */
fun needsCatalogue(
    ledger: GardenLedger,
    drafts: List<SetupDraft>,
): Boolean {
    val saved =
        ledger.spaces
            .flatMap { it.plants }
            .filter { it.state == LedgerState.Saved }
            .map { it.name }
    return drafts.flatMap { it.plants }.any { it.name !in saved }
}

@OptIn(ExperimentalUuidApi::class)
private fun newRowId(): String = Uuid.random().toString()

/**
 * Writes the ledger as text for the phone's own storage.
 */
fun gardenLedgerText(ledger: GardenLedger): String =
    encodeJson(
        jsonObject(
            mapOf(
                "ownerId" to jsonTextOrNull(ledger.ownerId),
                "accountChecked" to jsonBoolValue(ledger.accountChecked),
                "gardenOnAccount" to jsonBoolValue(ledger.gardenOnAccount),
                "deleteWaiting" to jsonBoolValue(ledger.deleteWaiting),
                "spaces" to JsonValue.Arr(ledger.spaces.map(::ledgerSpaceJson)),
                "removals" to JsonValue.Arr(ledger.removals.map(::jsonStringValue)),
            ),
        ),
    )

/**
 * Reads a stored ledger. A phone that never had one starts with an empty ledger, so the garden it
 * already holds is sent as new.
 */
fun gardenLedgerFrom(text: String?): GardenLedger {
    val fields = text?.let(::parseJson)?.asObject() ?: return GardenLedger()
    return GardenLedger(
        ownerId = fields.stringField("ownerId"),
        accountChecked = fields.booleanField("accountChecked") ?: false,
        gardenOnAccount = fields.booleanField("gardenOnAccount") ?: false,
        deleteWaiting = fields.booleanField("deleteWaiting") ?: false,
        spaces = fields.objectsIn("spaces").mapNotNull(::ledgerSpaceFrom),
        removals = fields.arrayField("removals").orEmpty().mapNotNull { it.asString() },
    )
}

private fun ledgerSpaceJson(space: LedgerSpace): JsonValue =
    jsonObject(
        mapOf(
            "id" to jsonStringValue(space.id),
            "state" to jsonStringValue(space.state.name),
            "containers" to
                JsonValue.Arr(
                    space.containers.map {
                        jsonObject(mapOf("id" to jsonStringValue(it.id), "state" to jsonStringValue(it.state.name)))
                    },
                ),
            "plants" to JsonValue.Arr(space.plants.map(::ledgerPlantJson)),
        ),
    )

private fun ledgerPlantJson(plant: LedgerPlant): JsonValue =
    jsonObject(
        mapOf(
            "id" to jsonStringValue(plant.id),
            "plantId" to jsonStringValue(plant.plantId),
            "name" to jsonStringValue(plant.name),
            "state" to jsonStringValue(plant.state.name),
        ),
    )

private fun ledgerSpaceFrom(fields: Map<String, JsonValue>): LedgerSpace? {
    val id = fields.stringField("id") ?: return null
    return LedgerSpace(
        id = id,
        state = ledgerStateIn(fields),
        containers =
            fields.objectsIn("containers").mapNotNull { row ->
                row.stringField("id")?.let { LedgerContainer(it, ledgerStateIn(row)) }
            },
        plants = fields.objectsIn("plants").mapNotNull(::ledgerPlantFrom),
    )
}

private fun ledgerPlantFrom(fields: Map<String, JsonValue>): LedgerPlant? {
    return LedgerPlant(
        id = fields.stringField("id") ?: return null,
        plantId = fields.stringField("plantId") ?: return null,
        name = fields.stringField("name") ?: return null,
        state = ledgerStateIn(fields),
    )
}

private fun ledgerStateIn(fields: Map<String, JsonValue>): LedgerState =
    LedgerState.entries.find { it.name == fields.stringField("state") } ?: LedgerState.Waiting

private fun Map<String, JsonValue>.objectsIn(name: String): List<Map<String, JsonValue>> =
    arrayField(name).orEmpty().mapNotNull { it.asObject() }
