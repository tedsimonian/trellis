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
    if (ledger.gardenOnAccount) return sendChanges(account, drafts, ledger)
    val answers = drafts.lastOrNull() ?: return ledger
    val saved = bodyOf(sendNewGarden(account, answers, spacesToSend(drafts, ledger)))
    val answer = saved?.let(::parseJson)?.asObject() ?: return ledger
    val garden = answer.objectField("garden")?.let(::accountGardenIn) ?: return ledger
    if (!isSameGarden(ledger, garden)) return ledger
    val refused = answer.arrayField("unknown_plant_ids").orEmpty().mapNotNull { it.asString() }
    return sendChanges(account, drafts, ledgerAfterSave(ledger, garden, refused))
}

/**
 * Sends the whole garden in one call. The account keeps nothing of a garden that is bigger than the
 * plan, so then only its first space goes, and [sendChanges] adds as much of the rest as fits.
 */
private fun sendNewGarden(
    account: AccountApi,
    answers: SetupDraft,
    spaces: List<SpaceToSend>,
): HttpResponse? {
    val whole = account.saveGarden(gardenWriteJson(answers, spaces) ?: return null)
    if (whole?.status != STATUS_PLAN_FULL) return whole
    val firstSpace = spaces.take(1).map { it.copy(row = it.row.copy(plants = emptyList())) }
    return gardenWriteJson(answers, firstSpace)?.let(account::saveGarden)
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
    val body = spaceWriteJson(draft, space) ?: return space
    val state = sendWaiting(space.state) { account.addSpace(body) }
    if (state != LedgerState.Saved) return space.copy(state = state)
    val containers =
        space.containers.zip(draft.containers()).map { (held, container) ->
            if (!hasNeededDetails(container)) return@map held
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
