package app.trellis

const val ROUTE_COVER = "cover"

const val ROUTE_SETUP_LOCATION = "setup.location"

const val ROUTE_SETUP_LOCATION_TYPED = "setup.location.typed"

const val ROUTE_SETUP_START = "setup.start"

const val ROUTE_SETUP_DESCRIBE = "setup.describe"

const val ROUTE_SETUP_SPACE = "setup.space"

const val ROUTE_SETUP_SPACE_OUTDOORS = "setup.space.outdoors"

const val ROUTE_SETUP_SPACE_GREENHOUSE = "setup.space.greenhouse"

const val ROUTE_SETUP_PLANTS = "setup.plants"

const val ROUTE_SETUP_PLANTS_ADD = "setup.plants.add"

const val ROUTE_SETUP_PLANTS_CATALOGUE = "setup.plants.catalogue"

const val ROUTE_SETUP_PLANTS_START = "setup.plants.start"

const val ROUTE_SETUP_CONTAINER = "setup.container"

const val ROUTE_SETUP_SPACES = "setup.spaces"

const val ROUTE_SETUP_TIME = "setup.time"

const val ROUTE_SETUP_REVIEW = "setup.review"

const val ROUTE_SETUP_LOADING = "setup.loading"

const val ROUTE_TODAY = "today"

const val ROUTE_PAST = "past"

const val ROUTE_DIARY = "diary"

const val ROUTE_SETTINGS = "settings"

const val ROUTE_SETTINGS_THEMES = "settings.themes"

const val ROUTE_SETTINGS_UNITS = "settings.units"

const val ROUTE_SETTINGS_NOTIFICATIONS = "settings.notifications"

const val ROUTE_GARDEN = "garden"

const val ROUTE_GARDEN_ADD_PLANT = "garden.add.plant"

const val ROUTE_GARDEN_ADD_PLANT_START = "garden.add.plant.start"

const val ROUTE_GARDEN_ADD_CONTAINER = "garden.add.container"

const val ROUTE_GARDEN_MORE_CONTAINERS = "garden.more.containers"

val JOURNAL_ROUTE_IDS: List<String> =
    listOf(
        ROUTE_COVER,
        ROUTE_SETUP_LOCATION,
        ROUTE_SETUP_LOCATION_TYPED,
        ROUTE_SETUP_START,
        ROUTE_SETUP_DESCRIBE,
        ROUTE_SETUP_SPACE,
        ROUTE_SETUP_SPACE_OUTDOORS,
        ROUTE_SETUP_SPACE_GREENHOUSE,
        ROUTE_SETUP_PLANTS,
        ROUTE_SETUP_PLANTS_ADD,
        ROUTE_SETUP_PLANTS_CATALOGUE,
        ROUTE_SETUP_PLANTS_START,
        ROUTE_SETUP_CONTAINER,
        ROUTE_SETUP_SPACES,
        ROUTE_SETUP_TIME,
        ROUTE_SETUP_REVIEW,
        ROUTE_SETUP_LOADING,
        ROUTE_TODAY,
        ROUTE_PAST,
        ROUTE_DIARY,
        ROUTE_SETTINGS,
        ROUTE_SETTINGS_THEMES,
        ROUTE_SETTINGS_UNITS,
        ROUTE_SETTINGS_NOTIFICATIONS,
        ROUTE_GARDEN,
        ROUTE_GARDEN_ADD_PLANT,
        ROUTE_GARDEN_ADD_PLANT_START,
        ROUTE_GARDEN_ADD_CONTAINER,
        ROUTE_GARDEN_MORE_CONTAINERS,
    )

sealed class Destination {
    abstract val routeId: String

    data object Cover : Destination() {
        override val routeId: String = ROUTE_COVER
    }

    data object SetupLocation : Destination() {
        override val routeId: String = ROUTE_SETUP_LOCATION
    }

    data object SetupLocationTyped : Destination() {
        override val routeId: String = ROUTE_SETUP_LOCATION_TYPED
    }

    data object SetupStart : Destination() {
        override val routeId: String = ROUTE_SETUP_START
    }

    data object SetupDescribe : Destination() {
        override val routeId: String = ROUTE_SETUP_DESCRIBE
    }

    data object SetupSpace : Destination() {
        override val routeId: String = ROUTE_SETUP_SPACE
    }

    data object SetupSpaceOutdoors : Destination() {
        override val routeId: String = ROUTE_SETUP_SPACE_OUTDOORS
    }

    data object SetupSpaceGreenhouse : Destination() {
        override val routeId: String = ROUTE_SETUP_SPACE_GREENHOUSE
    }

    data object SetupPlants : Destination() {
        override val routeId: String = ROUTE_SETUP_PLANTS
    }

    data object SetupPlantsAdd : Destination() {
        override val routeId: String = ROUTE_SETUP_PLANTS_ADD
    }

    data object SetupPlantsCatalogue : Destination() {
        override val routeId: String = ROUTE_SETUP_PLANTS_CATALOGUE
    }

    data object SetupPlantsStart : Destination() {
        override val routeId: String = ROUTE_SETUP_PLANTS_START
    }

    data object SetupContainer : Destination() {
        override val routeId: String = ROUTE_SETUP_CONTAINER
    }

    data object SetupSpaces : Destination() {
        override val routeId: String = ROUTE_SETUP_SPACES
    }

    data object SetupTime : Destination() {
        override val routeId: String = ROUTE_SETUP_TIME
    }

    data object SetupReview : Destination() {
        override val routeId: String = ROUTE_SETUP_REVIEW
    }

    data object SetupLoading : Destination() {
        override val routeId: String = ROUTE_SETUP_LOADING
    }

    data object Today : Destination() {
        override val routeId: String = ROUTE_TODAY
    }

    data class Past(
        val day: String,
    ) : Destination() {
        override val routeId: String = ROUTE_PAST
    }

    data object Diary : Destination() {
        override val routeId: String = ROUTE_DIARY
    }

    data object Settings : Destination() {
        override val routeId: String = ROUTE_SETTINGS
    }

    data object SettingsThemes : Destination() {
        override val routeId: String = ROUTE_SETTINGS_THEMES
    }

    data object SettingsUnits : Destination() {
        override val routeId: String = ROUTE_SETTINGS_UNITS
    }

    data object SettingsNotifications : Destination() {
        override val routeId: String = ROUTE_SETTINGS_NOTIFICATIONS
    }

    data object GardenBook : Destination() {
        override val routeId: String = ROUTE_GARDEN
    }

    data object GardenAddPlant : Destination() {
        override val routeId: String = ROUTE_GARDEN_ADD_PLANT
    }

    data object GardenAddPlantStart : Destination() {
        override val routeId: String = ROUTE_GARDEN_ADD_PLANT_START
    }

    data object GardenAddContainer : Destination() {
        override val routeId: String = ROUTE_GARDEN_ADD_CONTAINER
    }

    data object GardenMoreContainers : Destination() {
        override val routeId: String = ROUTE_GARDEN_MORE_CONTAINERS
    }
}

/**
 * Rebuilds a destination from a route id. [pastDay] is required when the id is `past`.
 *
 * @param pastDay calendar date for `past`, or null for every other route
 */
fun destinationFrom(
    routeId: String,
    pastDay: String? = null,
): Destination? =
    when (routeId) {
        ROUTE_COVER -> Destination.Cover
        ROUTE_SETUP_LOCATION -> Destination.SetupLocation
        ROUTE_SETUP_LOCATION_TYPED -> Destination.SetupLocationTyped
        ROUTE_SETUP_START -> Destination.SetupStart
        ROUTE_SETUP_DESCRIBE -> Destination.SetupDescribe
        ROUTE_SETUP_SPACE -> Destination.SetupSpace
        ROUTE_SETUP_SPACE_OUTDOORS -> Destination.SetupSpaceOutdoors
        ROUTE_SETUP_SPACE_GREENHOUSE -> Destination.SetupSpaceGreenhouse
        ROUTE_SETUP_PLANTS -> Destination.SetupPlants
        ROUTE_SETUP_PLANTS_ADD -> Destination.SetupPlantsAdd
        ROUTE_SETUP_PLANTS_CATALOGUE -> Destination.SetupPlantsCatalogue
        ROUTE_SETUP_PLANTS_START -> Destination.SetupPlantsStart
        ROUTE_SETUP_CONTAINER -> Destination.SetupContainer
        ROUTE_SETUP_SPACES -> Destination.SetupSpaces
        ROUTE_SETUP_TIME -> Destination.SetupTime
        ROUTE_SETUP_REVIEW -> Destination.SetupReview
        ROUTE_SETUP_LOADING -> Destination.SetupLoading
        ROUTE_TODAY -> Destination.Today
        ROUTE_PAST -> pastDay?.let { Destination.Past(it) }
        ROUTE_DIARY -> Destination.Diary
        ROUTE_SETTINGS -> Destination.Settings
        ROUTE_SETTINGS_THEMES -> Destination.SettingsThemes
        ROUTE_SETTINGS_UNITS -> Destination.SettingsUnits
        ROUTE_SETTINGS_NOTIFICATIONS -> Destination.SettingsNotifications
        ROUTE_GARDEN -> Destination.GardenBook
        ROUTE_GARDEN_ADD_PLANT -> Destination.GardenAddPlant
        ROUTE_GARDEN_ADD_PLANT_START -> Destination.GardenAddPlantStart
        ROUTE_GARDEN_ADD_CONTAINER -> Destination.GardenAddContainer
        ROUTE_GARDEN_MORE_CONTAINERS -> Destination.GardenMoreContainers
        else -> null
    }

/**
 * Names the setup step that follows a chosen space. Indoors is anywhere indoors, so it skips the
 * outdoor and greenhouse detail steps.
 */
fun destinationAfterSpace(exposure: String): Destination =
    when (exposure) {
        EXPOSURE_OUTDOOR -> Destination.SetupSpaceOutdoors
        EXPOSURE_GREENHOUSE -> Destination.SetupSpaceGreenhouse
        else -> Destination.SetupPlants
    }
