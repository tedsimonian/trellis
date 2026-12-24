package app.trellis.android.garden

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.time.LocalDate

class GardenStore(
    private val disk: GardenDisk,
    private val signIn: SignIn,
    private val places: PlaceLookup,
    private val forecast: ForecastReader,
    private val todayTasks: TodayTasks,
) {
    var book by mutableStateOf(disk.read())
        private set

    var route by mutableStateOf(openingRoute(book))
        private set

    var pastDate by mutableStateOf<String?>(null)
        private set

    var online by mutableStateOf(true)

    fun go(next: String) {
        route = next
        if (next.startsWith("setup.")) {
            write(book.copy(setupRoute = next))
        }
    }

    fun openPast(dateIso: String) {
        pastDate = dateIso
        route = Routes.PAST
    }

    fun signInWithApple(): SignInOutcome = finishSignIn(signIn.signInWithApple(), SignInProvider.Apple)

    fun signInWithGoogle(): SignInOutcome = finishSignIn(signIn.signInWithGoogle(), SignInProvider.Google)

    fun searchPlaces(typed: String): List<Place> = places.search(typed)

    fun placeFromFix(
        latitude: Double,
        longitude: Double,
        city: String?,
        region: String?,
        country: String?,
    ): Place? {
        val looked = places.fromCoordinates(latitude, longitude) ?: return null
        val name = city?.ifBlank { null } ?: looked.name
        return looked.copy(
            name = name,
            region = region.orEmpty(),
            country = country ?: looked.country,
        )
    }

    fun write(next: GardenBook) {
        book = next
        disk.write(next)
    }

    fun update(change: (GardenBook) -> GardenBook) {
        write(change(book))
    }

    fun currentSpace(): GardenSpace? = book.spaces.lastOrNull()


    fun updateCurrentSpace(change: (GardenSpace) -> GardenSpace) {
        val spaces = book.spaces.toMutableList()
        if (spaces.isEmpty()) return
        spaces[spaces.lastIndex] = change(spaces.last())
        update { it.copy(spaces = spaces) }
    }

    fun startSpace(kind: SpaceKind) {
        val spaces = book.spaces.toMutableList()
        if (spaces.isEmpty() || spaces.last().plants.isNotEmpty()) {
            spaces += GardenSpace(kind = kind)
        } else {
            spaces[spaces.lastIndex] = spaces.last().copy(kind = kind, outdoorPlace = null, greenhousePlace = null)
        }
        update { it.copy(spaces = spaces) }
    }

    fun finishSetup() {
        val today = LocalDate.now().toString()
        val weather = book.weather
        val tasks = journalTasksFrom(todayTasks.releasedPlan())
        write(
            book.copy(
                setupComplete = true,
                setupRoute = null,
                todayIso = today,
                weather = weather,
                tasks = tasks,
            ),
        )
        route = Routes.TODAY
    }

    fun refreshWeather() {
        val place = book.place ?: return
        val weather = forecast.today(place) ?: return
        update { it.copy(weather = weather) }
    }

    fun markDone(taskId: String) {
        mark(taskId, TaskMark.Done, reason = null, note = "")
    }

    fun markNotDone(
        taskId: String,
        reason: String,
        note: String,
    ) {
        mark(taskId, TaskMark.NotDone, reason, note)
    }

    fun addPhoto(uri: String) {
        val tilt = if (book.photos.size % 2 == 0) -6f else 5f
        update { it.copy(photos = it.photos + TapedPhoto(uri, tilt)) }
    }

    fun changePast(
        dateIso: String,
        taskId: String,
        mark: TaskMark,
    ) {
        val diary =
            book.diary.map { page ->
                if (page.dateIso != dateIso) {
                    page
                } else {
                    page.copy(tasks = page.tasks.map { task -> if (task.id == taskId) task.copy(mark = mark) else task })
                }
            }
        update { it.copy(diary = diary, pendingSync = true) }
    }

    private fun mark(
        taskId: String,
        mark: TaskMark,
        reason: String?,
        note: String,
    ) {
        val tasks =
            book.tasks.map { task ->
                if (task.id == taskId) task.copy(mark = mark, notDoneReason = reason, note = note) else task
            }
        val today = book.todayIso.ifEmpty { LocalDate.now().toString() }
        val page =
            DiaryPage(
                dateIso = today,
                weather = book.weather,
                tasks = tasks.filter { it.mark != TaskMark.Open },
                photoUris = book.photos.map { it.uri },
            )
        val diary = book.diary.filter { it.dateIso != today } + page
        update {
            it.copy(
                tasks = tasks,
                diary = diary.sortedByDescending { page -> page.dateIso },
                todayIso = today,
                pendingSync = !online,
            )
        }
    }

    private fun finishSignIn(
        outcome: SignInOutcome,
        provider: SignInProvider,
    ): SignInOutcome {
        if (outcome != SignInOutcome.SignedIn) return outcome
        write(book.copy(signedIn = true, provider = provider))
        route = openingRoute(book)
        return outcome
    }

    private fun suspendRefreshWeather() = Unit
}
