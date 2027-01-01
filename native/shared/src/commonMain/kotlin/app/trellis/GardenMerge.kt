package app.trellis

private data class MergedSpace(
    val ledger: LedgerSpace,
    val draft: SetupDraft,
)

/**
 * Joins the garden on the account with what this phone has not sent yet. A row the account once had
 * and no longer has was removed on another phone, so it goes. A row still waiting stays.
 */
internal fun mergeGarden(
    sent: GardenLedger,
    drafts: List<SetupDraft>,
    garden: AccountGarden,
): GardenSync {
    val ledger = sent.copy(accountChecked = true)
    if (garden.spaces.isEmpty()) {
        if (!sent.gardenOnAccount) return GardenSync(ledger, delivered = ledger, drafts = null)
        val fresh = GardenLedger(ownerId = sent.ownerId, accountChecked = true)
        return GardenSync(fresh, delivered = fresh, drafts = emptyList())
    }
    if (drafts.isNotEmpty() && !sent.gardenOnAccount && !isSameGarden(sent, garden)) {
        val conflict = GardenConflict(garden.plantings.map { it.name }, drafts.flatMap { it.plants }.map { it.name })
        return GardenSync(sent, delivered = sent, drafts = null, conflict = conflict)
    }
    val held =
        ledger.spaces.zip(drafts).mapNotNull { (space, draft) ->
            val onAccount = garden.spaces.find { it.id == space.id }
            when {
                onAccount != null -> mergeSpace(garden, onAccount, MergedSpace(space, draft), ledger.removals)
                space.state == LedgerState.Saved -> null
                else -> MergedSpace(space, draft)
            }
        }
    val heldIds = ledger.spaces.map { it.id }
    val added =
        garden.spaces
            .filter { it.id !in heldIds }
            .map { mergeSpace(garden, it, unseenSpace(garden, it), ledger.removals) }
    val merged = held + added
    return GardenSync(
        ledger = ledger.copy(gardenOnAccount = true, spaces = merged.map { it.ledger }),
        delivered = ledger,
        drafts = merged.map { it.draft },
    )
}

private fun unseenSpace(
    garden: AccountGarden,
    space: AccountSpace,
): MergedSpace {
    val answered = garden.plantings.find { it.spaceId == space.id && it.startMethod != null }
    return MergedSpace(
        ledger = LedgerSpace(id = space.id),
        draft =
            garden.answers.copy(
                exposure = space.exposure,
                outdoorsPlace = space.outdoorsPlace,
                greenhouseKind = space.greenhouseKind,
                startMethod = answered?.startMethod ?: START_NOT_ASKED,
                startedAsNote = answered?.startedAsNote,
            ),
    )
}

private fun mergeSpace(
    garden: AccountGarden,
    space: AccountSpace,
    phone: MergedSpace,
    removals: List<String>,
): MergedSpace {
    val containers = mergeContainers(garden.containers.filter { it.spaceId == space.id }, phone)
    val plantings = garden.plantings.filter { it.spaceId == space.id && it.id !in removals }
    val plants = mergeLedgerPlants(plantings, phone.ledger.plants)
    val containerIds = containers.map { (held, _) -> held.id }
    return MergedSpace(
        ledger =
            LedgerSpace(
                id = space.id,
                state = LedgerState.Saved,
                containers = containers.map { (held, _) -> held },
                plants = plants,
            ),
        draft =
            phone.draft.copy(
                container = containers.firstOrNull()?.second,
                extraContainers = containers.drop(1).map { (_, container) -> container },
                plants = mergeDraftPlants(plantings, plants, phone.draft, containerIds),
            ),
    )
}

private fun mergeContainers(
    onAccount: List<AccountContainer>,
    phone: MergedSpace,
): List<Pair<LedgerContainer, DraftContainer>> {
    val accountIds = onAccount.map { it.id }
    val held =
        phone.ledger.containers.zip(phone.draft.containers()).mapNotNull { (container, drafted) ->
            when {
                container.id in accountIds -> container.copy(state = LedgerState.Saved) to drafted
                container.state == LedgerState.Saved -> null
                else -> container to drafted
            }
        }
    val heldIds = held.map { (container, _) -> container.id }
    val added =
        onAccount
            .filter { it.id !in heldIds }
            .map { LedgerContainer(it.id, LedgerState.Saved) to it.container }
    return held + added
}

private fun mergeLedgerPlants(
    plantings: List<AccountPlanting>,
    held: List<LedgerPlant>,
): List<LedgerPlant> {
    val accountIds = plantings.map { it.id }
    val kept =
        held.mapNotNull { plant ->
            when {
                plant.id in accountIds -> plant.copy(state = LedgerState.Saved)
                plant.state == LedgerState.Saved -> null
                else -> plant
            }
        }
    val keptIds = kept.map { it.id }
    val added = plantings.filter { it.id !in keptIds }.map { LedgerPlant(it.id, it.plantId, it.name, LedgerState.Saved) }
    return kept + added
}

private fun mergeDraftPlants(
    plantings: List<AccountPlanting>,
    plants: List<LedgerPlant>,
    draft: SetupDraft,
    containerIds: List<String>,
): List<DraftPlant> {
    val rowIds = plants.associate { it.name to it.id }
    val keptNames = plants.map { it.name }
    val kept =
        draft.plants
            .filter { it.name in keptNames }
            .map { plant ->
                val planting = plantings.find { it.id == rowIds[plant.name] } ?: return@map plant
                plant.copy(cropSlug = planting.plantId, containerIndex = containerIds.indexOf(planting.containerId).coerceAtLeast(0))
            }
    val draftedNames = kept.map { it.name }
    val added =
        plants
            .filter { it.name !in draftedNames }
            .distinctBy { it.name }
            .mapNotNull { plant ->
                val planting = plantings.find { it.id == plant.id } ?: return@mapNotNull null
                DraftPlant(
                    cropSlug = planting.plantId,
                    name = plant.name,
                    startMethod = planting.startMethod ?: START_NOT_ASKED,
                    containerIndex = containerIds.indexOf(planting.containerId).coerceAtLeast(0),
                    startedAsNote = planting.startedAsNote,
                )
            }
    return kept + added
}
