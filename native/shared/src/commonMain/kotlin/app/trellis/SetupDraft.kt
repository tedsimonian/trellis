package app.trellis

const val START_SEEDS = "seeds"

const val START_YOUNG_PLANTS = "young_plants"

const val START_OTHER = "other"

const val START_NOT_ASKED = "not_asked"

const val STARTED_AS_NOTE_LIMIT = 200

const val TIME_MINUTE = "minute"

const val TIME_HOUR = "hour"

const val TIME_A_DAY = "day"

const val TIME_A_WEEK = "week"

const val TIME_ONCE_A_WEEK = "once_a_week"

const val FREE_PLANT_LIMIT = 10

const val FREE_SPACE_LIMIT = 1

data class DraftPlant(
    val cropSlug: String,
    val name: String,
    val startMethod: String? = null,
    val containerIndex: Int = 0,
    val startedAsNote: String? = null,
)

data class DraftContainer(
    val name: String?,
    val shape: String?,
    val material: String?,
    val place: String?,
    val width: Double?,
    val widthUnit: String?,
    val height: Double?,
    val heightUnit: String?,
)

data class SetupDraft(
    val location: GardenPlace? = null,
    val usedTypedLocation: Boolean = false,
    val alreadyGrowing: Boolean? = null,
    val existingDescription: String? = null,
    val exposure: String? = null,
    val outdoorsPlace: String? = null,
    val greenhouseKind: String? = null,
    val plants: List<DraftPlant> = emptyList(),
    val startMethod: String? = null,
    val container: DraftContainer? = null,
    val extraContainers: List<DraftContainer> = emptyList(),
    val spacesSeen: Boolean = false,
    val timeAmount: Int? = null,
    val timeUnit: String? = null,
    val timePeriod: String? = null,
    val reviewAccepted: Boolean = false,
    val startedAsNote: String? = null,
) {
    /**
     * Resumes setup at the first unanswered step. A saved garden never uses this.
     */
    fun resumeDestination(): Destination {
        if (location == null) {
            return if (usedTypedLocation) Destination.SetupLocationTyped else Destination.SetupLocation
        }
        alreadyGrowingGap()?.let { return it }
        val exposure = exposure ?: return Destination.SetupSpace
        spaceDetailGap(exposure)?.let { return it }
        if (plants.isEmpty()) return Destination.SetupPlants
        if (!startAnswerReady(startMethod, startedAsNote)) return Destination.SetupPlantsStart
        if (!containerAnswered()) return Destination.SetupContainer
        if (!spacesSeen) return Destination.SetupSpaces
        if (!timeAnswered()) return Destination.SetupTime
        if (!reviewAccepted) return Destination.SetupReview
        return Destination.SetupLoading
    }

    /**
     * True when every setup answer needed to keep a local garden is present. Time stays unanswered
     * until the gardener chooses it.
     */
    fun readyToSave(): Boolean = resumeDestination() == Destination.SetupLoading && timeAnswered()

    fun containers(): List<DraftContainer> = listOfNotNull(container) + extraContainers

    fun plantCount(): Int = plants.size

    private fun alreadyGrowingGap(): Destination? {
        val growing = alreadyGrowing ?: return Destination.SetupStart
        if (growing && existingDescription.isNullOrBlank()) return Destination.SetupDescribe
        return null
    }

    private fun spaceDetailGap(exposure: String): Destination? {
        if (exposure == EXPOSURE_OUTDOOR && outdoorsPlace == null) {
            return Destination.SetupSpaceOutdoors
        }
        if (exposure == EXPOSURE_GREENHOUSE && greenhouseKind == null) {
            return Destination.SetupSpaceGreenhouse
        }
        return null
    }

    private fun containerAnswered(): Boolean {
        val held = container ?: return false
        return held.shape != null && held.material != null && held.place != null
    }

    private fun timeAnswered(): Boolean = timeAmount != null && timeUnit != null && timePeriod != null
}

/**
 * Counts plants across every space in the local book.
 */
fun gardenPlantCount(drafts: List<SetupDraft>): Int = drafts.sumOf { it.plantCount() }

/**
 * True when the free local book can still take another plant.
 */
fun canAddPlant(drafts: List<SetupDraft>): Boolean = gardenPlantCount(drafts) < FREE_PLANT_LIMIT

/**
 * True when the free local book can still take another space.
 */
fun canAddSpace(drafts: List<SetupDraft>): Boolean = drafts.size < FREE_SPACE_LIMIT

/**
 * True when a reviewed setup draft can be kept as the local garden.
 */
fun localGardenReady(draft: SetupDraft): Boolean = draft.copy(reviewAccepted = true).readyToSave()

/**
 * Keeps the gardener's own words about how a plant started. They belong only to [START_OTHER], and
 * the account refuses more than [STARTED_AS_NOTE_LIMIT] characters.
 */
fun startedAsNoteFor(
    startMethod: String?,
    written: String?,
): String? {
    if (startMethod != START_OTHER) return null
    return written?.trim()?.take(STARTED_AS_NOTE_LIMIT)?.ifEmpty { null }
}

/**
 * True when Seeds, Young plants, or Other with some typed words is ready for Next.
 */
fun startAnswerReady(
    startMethod: String?,
    note: String?,
): Boolean =
    when (startMethod) {
        START_SEEDS, START_YOUNG_PLANTS -> true
        START_OTHER -> startedAsNoteFor(START_OTHER, note) != null
        else -> false
    }

/**
 * Names the setup step that follows the location ask. A place already found continues setup.
 *
 * @param placeChosen - true when the garden already holds a matched place
 */
fun destinationAfterLocation(placeChosen: Boolean): Destination =
    if (placeChosen) Destination.SetupStart else Destination.SetupLocationTyped
