package app.trellis.android.garden

object Routes {
    const val COVER = "cover"
    const val SETUP_LOCATION = "setup.location"
    const val SETUP_LOCATION_TYPED = "setup.location.typed"
    const val SETUP_SPACE = "setup.space"
    const val SETUP_SPACE_OUTDOORS = "setup.space.outdoors"
    const val SETUP_SPACE_GREENHOUSE = "setup.space.greenhouse"
    const val SETUP_PLANTS = "setup.plants"
    const val SETUP_PLANTS_ADD = "setup.plants.add"
    const val SETUP_PLANTS_CATALOGUE = "setup.plants.catalogue"
    const val SETUP_CONTAINER = "setup.container"
    const val SETUP_SPACES = "setup.spaces"
    const val SETUP_TIME = "setup.time"
    const val SETUP_REVIEW = "setup.review"
    const val SETUP_LOADING = "setup.loading"
    const val TODAY = "today"
    const val PAST = "past"
    const val DIARY = "diary"
    const val SETTINGS = "settings"
    const val SETTINGS_THEMES = "settings.themes"
    const val SETTINGS_UNITS = "settings.units"
    const val SETTINGS_NOTIFICATIONS = "settings.notifications"
}

fun openingRoute(book: GardenBook): String {
    if (!book.signedIn) return Routes.COVER
    if (!book.setupComplete) return unfinishedSetupRoute(book)
    return Routes.TODAY
}

fun unfinishedSetupRoute(book: GardenBook): String {
    val saved = book.setupRoute
    if (saved != null && saved.startsWith("setup.")) return saved
    if (book.place == null) {
        return if (book.locationDenied) Routes.SETUP_LOCATION_TYPED else Routes.SETUP_LOCATION
    }
    val space = book.spaces.lastOrNull() ?: return Routes.SETUP_SPACE
    when (space.kind) {
        SpaceKind.Outdoors -> if (space.outdoorPlace == null) return Routes.SETUP_SPACE_OUTDOORS
        SpaceKind.Greenhouse -> if (space.greenhousePlace == null) return Routes.SETUP_SPACE_GREENHOUSE
        SpaceKind.Indoors -> Unit
    }
    if (space.plants.isEmpty()) return Routes.SETUP_PLANTS
    val container = space.container
    if (container.shape == null || container.material == null || container.place == null) {
        return Routes.SETUP_CONTAINER
    }
    if (!book.reachedSpaces) return Routes.SETUP_SPACES
    if (!book.reachedTime) return Routes.SETUP_TIME
    return Routes.SETUP_REVIEW
}
