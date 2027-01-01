package app.trellis

data class ContainerSpot(
    val space: Int,
    val container: Int,
)

/**
 * True when the account can take the container. It needs the shape and the material, and must not be
 * sent a guess.
 */
internal fun hasNeededDetails(container: DraftContainer): Boolean = container.shape != null && container.material != null

/**
 * Finds the first container the account cannot take yet. It and its plants stay on the phone.
 */
fun containerToFinish(drafts: List<SetupDraft>): ContainerSpot? =
    drafts.withIndex().firstNotNullOfOrNull { (space, draft) ->
        val index = draft.containers().indexOfFirst { !hasNeededDetails(it) }
        if (index < 0) null else ContainerSpot(space, index)
    }

fun containerAt(
    drafts: List<SetupDraft>,
    spot: ContainerSpot,
): DraftContainer? = drafts.getOrNull(spot.space)?.containers()?.getOrNull(spot.container)

/**
 * Puts the finished container where the unfinished one was, so its plants stay in it.
 */
fun draftsWithContainer(
    drafts: List<SetupDraft>,
    spot: ContainerSpot,
    finished: DraftContainer,
): List<SetupDraft> =
    drafts.mapIndexed { space, draft ->
        if (space != spot.space) return@mapIndexed draft
        val containers = draft.containers().mapIndexed { index, held -> if (index == spot.container) finished else held }
        draft.copy(container = containers.firstOrNull(), extraContainers = containers.drop(1))
    }
