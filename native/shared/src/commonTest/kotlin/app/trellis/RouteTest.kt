package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class RouteTest {
    @Test
    fun everyContractRouteIdRoundTrips() {
        for (id in JOURNAL_ROUTE_IDS) {
            val pastDay = if (id == ROUTE_PAST) "2026-12-22" else null
            val destination = destinationFrom(id, pastDay)
            assertEquals(id, destination?.routeId)
        }
        assertNull(destinationFrom(ROUTE_PAST))
        assertNull(destinationFrom("GardenStack_Plant"))
    }

    @Test
    fun indoorsSkipsTheSpaceDetailStep() {
        assertEquals(Destination.SetupPlants, destinationAfterSpace(EXPOSURE_INDOOR))
        assertEquals(Destination.SetupSpaceOutdoors, destinationAfterSpace(EXPOSURE_OUTDOOR))
        assertEquals(Destination.SetupSpaceGreenhouse, destinationAfterSpace(EXPOSURE_GREENHOUSE))
    }

    @Test
    fun signedOutOpensTheCoverAndClosesTheJournal() {
        val opening = openingDestination(SessionState.SignedOut, SetupDraft(), gardenSaved = false)
        assertEquals(Destination.Cover, opening)
        assertTrue(destinationAllowed(SessionState.SignedOut, Destination.Cover))
        assertFalse(destinationAllowed(SessionState.SignedOut, Destination.Today))
        assertFalse(destinationAllowed(SessionState.SignedOut, Destination.SetupLocation))
    }

    @Test
    fun signedInWithoutAGardenResumesTheFirstUnansweredStep() {
        val session = SessionState.SignedIn(sampleSession())
        val empty = openingDestination(session, SetupDraft(), gardenSaved = false)
        assertEquals(Destination.SetupLocation, empty)
        val placed =
            SetupDraft(
                location =
                    GardenPlace(
                        label = "Nairobi, Kenya",
                        latitude = -1.29,
                        longitude = 36.82,
                        timezone = "Africa/Nairobi",
                        country = "KE",
                        admin1 = "Nairobi",
                        source = LOCATION_SOURCE_MANUAL,
                    ),
            )
        assertEquals(Destination.SetupSpace, openingDestination(session, placed, gardenSaved = false))
    }

    @Test
    fun aSavedGardenOpensToday() {
        val session = SessionState.SignedIn(sampleSession())
        assertEquals(Destination.Today, openingDestination(session, SetupDraft(), gardenSaved = true))
    }
}

internal fun sampleSession(): GardenerSession =
    GardenerSession(
        userId = "gardener-1",
        accessToken = "session-token",
        refreshToken = "refresh-token",
        expiresAtEpochMs = 1_800_000_000_000,
        provider = SignInProvider.Google,
    )
