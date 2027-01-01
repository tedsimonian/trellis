package app.trellis

data class UnsavedGarden(
    val plantsToChooseAgain: List<String>,
    val waitsOnThisPhone: Boolean,
    val containerToFinish: ContainerSpot? = null,
)

/**
 * Names what the account does not hold. The account refuses a plant only when its name is not in the
 * catalogue. Everything else is still waiting to be sent, for a container's details, or for room on the plan.
 */
fun unsavedGardenIn(phone: PhoneGarden): UnsavedGarden {
    val spaces = phone.ledger.spaces
    val refused = spaces.flatMap { it.plants }.filter { it.state == LedgerState.Refused }.map { it.name }
    val everySpaceSaved =
        phone.drafts.size == spaces.size && spaces.zip(phone.drafts).all { (space, draft) -> isSpaceSaved(space, draft) }
    return UnsavedGarden(
        plantsToChooseAgain =
            phone.drafts
                .flatMap { it.plants }
                .map { it.name }
                .filter { it in refused }
                .distinct(),
        waitsOnThisPhone = phone.drafts.isNotEmpty() && !everySpaceSaved,
        containerToFinish = containerToFinish(phone.drafts),
    )
}

private fun isSpaceSaved(
    space: LedgerSpace,
    draft: SetupDraft,
): Boolean {
    val settledPlants = space.plants.filter { it.state != LedgerState.Waiting }.map { it.name }
    return space.state == LedgerState.Saved &&
        space.containers.size == draft.containers().size &&
        space.containers.all { it.state == LedgerState.Saved } &&
        draft.plants.all { it.name in settledPlants }
}
