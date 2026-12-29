package app.trellis

fun gardenDraft(vararg plants: String): SetupDraft =
    SetupDraft(
        location =
            GardenPlace(
                label = "Nairobi",
                latitude = -1.29,
                longitude = 36.82,
                timezone = "Africa/Nairobi",
                country = "KE",
                admin1 = null,
                source = LOCATION_SOURCE_MANUAL,
            ),
        alreadyGrowing = false,
        exposure = EXPOSURE_OUTDOOR,
        outdoorsPlace = "Front yard",
        plants = plants.map { DraftPlant(it.lowercase(), it) },
        startMethod = START_SEEDS,
        container =
            DraftContainer(
                name = null,
                shape = "Round",
                material = "Clay",
                place = "Raised bed",
                width = 12.0,
                widthUnit = "in",
                height = 25.4,
                heightUnit = "cm",
            ),
        spacesSeen = true,
        timeAmount = 15,
        timeUnit = "minute",
        timePeriod = "day",
        reviewAccepted = true,
    )
