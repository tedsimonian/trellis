package app.trellis

data class DraftPlant(
    val cropSlug: String,
    val name: String,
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
    val exposure: String? = null,
    val outdoorsPlace: String? = null,
    val greenhouseKind: String? = null,
    val plants: List<DraftPlant> = emptyList(),
    val container: DraftContainer? = null,
    val spacesSeen: Boolean = false,
    val timeAmount: Int? = null,
    val timeUnit: String? = null,
    val timePeriod: String? = null,
    val reviewAccepted: Boolean = false,
) {
    /**
     * Resumes setup at the first unanswered step. A saved garden never uses this.
     */
    fun resumeDestination(): Destination {
        if (location == null) {
            return if (usedTypedLocation) Destination.SetupLocationTyped else Destination.SetupLocation
        }
        val exposure = exposure ?: return Destination.SetupSpace
        spaceDetailGap(exposure)?.let { return it }
        if (plants.isEmpty()) return Destination.SetupPlants
        if (!containerAnswered()) return Destination.SetupContainer
        if (!spacesSeen) return Destination.SetupSpaces
        if (!timeAnswered()) return Destination.SetupTime
        if (!reviewAccepted) return Destination.SetupReview
        return Destination.SetupLoading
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

    private fun timeAnswered(): Boolean =
        timeAmount != null && timeUnit != null && timePeriod != null
}
