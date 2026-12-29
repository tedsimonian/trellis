package app.trellis

data class GardenConflict(
    val accountPlants: List<String>,
    val phonePlants: List<String>,
)

data class GardenSync(
    val ledger: GardenLedger,
    val delivered: GardenLedger,
    val drafts: List<SetupDraft>?,
    val conflict: GardenConflict? = null,
)

/**
 * Sends what the account does not have yet, then reads the garden back. Keep the ledger from
 * [trackGarden] on the phone before calling this. When the phone and the account hold two different
 * gardens, neither changes until the gardener chooses.
 *
 * @returns `drafts` is the garden to show now: empty when it was deleted elsewhere, null when
 * nothing was learned. Keep `delivered` instead of `ledger` when the garden on the phone changed
 * while this ran. `conflict` is set when the gardener must choose between two gardens.
 */
fun syncGarden(
    account: AccountApi,
    drafts: List<SetupDraft>,
    ledger: GardenLedger,
): GardenSync {
    if (ledger.deleteWaiting && account.deleteGarden() != Delivery.Kept) {
        return GardenSync(ledger, delivered = ledger, drafts = null)
    }
    val sent = sendGarden(account, drafts, ledger.copy(deleteWaiting = false))
    val garden = account.readGarden() ?: return GardenSync(sent, delivered = sent, drafts = null)
    return mergeGarden(sent, drafts, garden)
}

private fun sendGarden(
    account: AccountApi,
    drafts: List<SetupDraft>,
    ledger: GardenLedger,
): GardenLedger {
    if (!readyForAccount(drafts)) return ledger
    if (ledger.gardenOnAccount) return sendChanges(account, drafts, ledger)
    val body = gardenWriteJson(drafts, ledger) ?: return ledger
    val answer = bodyOf(account.saveGarden(body))?.let(::parseJson)?.asObject() ?: return ledger
    val garden = answer.objectField("garden")?.let(::accountGardenIn) ?: return ledger
    if (!isSameGarden(ledger, garden)) return ledger
    val refused = answer.arrayField("unknown_plant_ids").orEmpty().mapNotNull { it.asString() }
    return sendChanges(account, drafts, ledgerAfterSave(ledger, garden, refused))
}

/**
 * True when the garden on the account is the one this phone sent, rather than one from elsewhere.
 */
internal fun isSameGarden(
    ledger: GardenLedger,
    garden: AccountGarden,
): Boolean {
    val ownSpaceIds = ledger.spaces.map { it.id }
    return garden.spaces.any { it.id in ownSpaceIds }
}

/**
 * True when every space has the answers the account needs. A garden stored by an old build may miss
 * one, and stays on the phone.
 */
internal fun readyForAccount(drafts: List<SetupDraft>): Boolean =
    drafts.isNotEmpty() &&
        drafts.last().location != null &&
        drafts.all { draft ->
            val containers = draft.containers()
            draft.exposure != null &&
                containers.isNotEmpty() &&
                containers.all { it.shape != null && it.material != null }
        }

private fun ledgerAfterSave(
    ledger: GardenLedger,
    garden: AccountGarden,
    refusedPlantIds: List<String>,
): GardenLedger {
    val spaceIds = garden.spaces.map { it.id }.toSet()
    val containerIds = garden.containers.map { it.id }.toSet()
    val plantingIds = garden.plantings.map { it.id }.toSet()
    val spaces =
        ledger.spaces.map { space ->
            space.copy(
                state = if (space.id in spaceIds) LedgerState.Saved else space.state,
                containers = space.containers.map { if (it.id in containerIds) it.copy(state = LedgerState.Saved) else it },
                plants =
                    space.plants.map { plant ->
                        when {
                            plant.id in plantingIds -> plant.copy(state = LedgerState.Saved)
                            plant.plantId in refusedPlantIds -> plant.copy(state = LedgerState.Refused)
                            else -> plant
                        }
                    },
            )
        }
    return ledger.copy(gardenOnAccount = true, spaces = spaces)
}

private fun sendChanges(
    account: AccountApi,
    drafts: List<SetupDraft>,
    ledger: GardenLedger,
): GardenLedger =
    ledger.copy(
        removals = ledger.removals.filter { account.removePlanting(it) == Delivery.Unreached },
        spaces = ledger.spaces.zip(drafts).map { (space, draft) -> sendSpace(account, draft, space) },
    )

private fun sendSpace(
    account: AccountApi,
    draft: SetupDraft,
    space: LedgerSpace,
): LedgerSpace {
    val state =
        sendWaiting(space.state) {
            spaceWriteJson(draft, space)?.let(account::addSpace) ?: Delivery.Refused
        }
    if (state != LedgerState.Saved) return space.copy(state = state)
    val containers =
        space.containers.zip(draft.containers()).map { (held, container) ->
            held.copy(
                state = sendWaiting(held.state) { account.addContainer(containerWriteJson(container, held.id, space.id)) },
            )
        }
    val plants =
        space.plants.map { plant ->
            val container = containers.getOrNull(containerIndexOf(plant, draft))
            if (container?.state != LedgerState.Saved) return@map plant
            plant.copy(
                state = sendWaiting(plant.state) { account.addPlanting(plantingWriteJson(plant, draft, container.id)) },
            )
        }
    return space.copy(state = state, containers = containers, plants = plants)
}

private fun sendWaiting(
    state: LedgerState,
    send: () -> Delivery,
): LedgerState {
    if (state != LedgerState.Waiting) return state
    return when (send()) {
        Delivery.Kept -> LedgerState.Saved
        Delivery.Refused -> LedgerState.Refused
        Delivery.Unreached -> LedgerState.Waiting
    }
}
