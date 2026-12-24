package app.trellis.android.garden

import app.trellis.TodayPlan

enum class SignInOutcome {
    SignedIn,
    Cancelled,
    Failed,
}

interface SignIn {
    fun signInWithApple(): SignInOutcome

    fun signInWithGoogle(): SignInOutcome
}

interface PlaceLookup {
    fun search(typed: String): List<Place>

    fun fromCoordinates(
        latitude: Double,
        longitude: Double,
    ): Place?
}

interface ForecastReader {
    fun today(place: Place): WeatherReading?
}

interface TodayTasks {
    fun releasedPlan(): TodayPlan
}
