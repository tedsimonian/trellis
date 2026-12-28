package app.trellis.android.garden

import app.trellis.EXPOSURE_GREENHOUSE
import app.trellis.EXPOSURE_INDOOR
import app.trellis.EXPOSURE_OUTDOOR

enum class SpaceKind {
    Outdoors,
    Indoors,
    Greenhouse,
}

enum class OutdoorPlace {
    Backyard,
    FrontYard,
    Porch,
    Balcony,
    Rooftop,
    AnotherOpenPlace,
}

enum class GreenhouseKind {
    GlassHouse,
    LeanTo,
    Polytunnel,
}

enum class ContainerShape {
    Round,
    Long,
    Square,
}

enum class ContainerMaterial {
    Plastic,
    Clay,
    Terracotta,
    Cement,
}

enum class ContainerPlace {
    RaisedBed,
    PalletBed,
    InTheGround,
}

enum class TimeChoice {
    MinutesADay,
    HoursADay,
    MinutesAWeek,
    OnceAWeek,
}

enum class WeatherKind {
    Sunny,
    Overcast,
    Rainy,
    Foggy,
    Snowy,
}

fun exposureOf(kind: SpaceKind): String =
    when (kind) {
        SpaceKind.Outdoors -> EXPOSURE_OUTDOOR
        SpaceKind.Indoors -> EXPOSURE_INDOOR
        SpaceKind.Greenhouse -> EXPOSURE_GREENHOUSE
    }

fun spaceKindOf(exposure: String?): SpaceKind? =
    when (exposure) {
        EXPOSURE_OUTDOOR -> SpaceKind.Outdoors
        EXPOSURE_INDOOR -> SpaceKind.Indoors
        EXPOSURE_GREENHOUSE -> SpaceKind.Greenhouse
        else -> null
    }

fun outdoorPlaceOf(label: String?): OutdoorPlace? = OutdoorPlace.entries.find { outdoorLabel(it) == label }

fun outdoorLabel(place: OutdoorPlace): String =
    when (place) {
        OutdoorPlace.Backyard -> "Backyard"
        OutdoorPlace.FrontYard -> "Front yard"
        OutdoorPlace.Porch -> "Porch"
        OutdoorPlace.Balcony -> "Balcony"
        OutdoorPlace.Rooftop -> "Rooftop"
        OutdoorPlace.AnotherOpenPlace -> "Another open place"
    }

fun greenhouseKindOf(label: String?): GreenhouseKind? = GreenhouseKind.entries.find { greenhouseLabel(it) == label }

fun greenhouseLabel(kind: GreenhouseKind): String =
    when (kind) {
        GreenhouseKind.GlassHouse -> "Glass house"
        GreenhouseKind.LeanTo -> "Lean-to"
        GreenhouseKind.Polytunnel -> "Polytunnel"
    }

fun weatherKindOf(word: String?): WeatherKind? =
    when (word) {
        "sunny" -> WeatherKind.Sunny
        "rainy" -> WeatherKind.Rainy
        "foggy" -> WeatherKind.Foggy
        "snowy" -> WeatherKind.Snowy
        "overcast" -> WeatherKind.Overcast
        else -> null
    }
