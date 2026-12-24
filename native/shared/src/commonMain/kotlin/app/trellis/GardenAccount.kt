package app.trellis

const val RPC_CREATE_GARDEN = "create_garden"

const val RPC_ADD_SPACE = "add_space"

const val RPC_ADD_CONTAINER = "add_container"

const val RPC_ADD_PLANTING = "add_planting"

const val RPC_RECORD_ANSWER = "record_answer"

const val RPC_SET_TASK_STATUS = "set_task_status"

val GARDEN_MINTING_RPCS: List<String> =
    listOf(RPC_CREATE_GARDEN, RPC_ADD_SPACE, RPC_ADD_CONTAINER, RPC_ADD_PLANTING)

sealed class GardenRead {
    data object SignedOut : GardenRead()

    data object Unconfigured : GardenRead()

    data object Unreachable : GardenRead()

    data object Unreadable : GardenRead()

    data object None : GardenRead()

    data class Held(
        val garden: Garden,
    ) : GardenRead()
}

class GardenAccount(
    private val supabase: SupabaseClient,
    private val session: GardenerSession?,
) {
    /**
     * Reads the signed-in gardener's garden. Absent sun hours stay absent. A failed read is not
     * treated as no garden.
     */
    fun readGarden(): GardenRead {
        val token = session?.accessToken ?: return GardenRead.SignedOut
        val spacePath =
            "/rest/v1/garden_spaces?select=${encodeQueryValue(GARDEN_SPACE_SELECT)}" +
                "&archived_at=is.null"
        val spacesBody = rest(spacePath, token)
        val spaces = spacesBody?.let { gardenSpacesFrom(it) } ?: return readFault(spacesBody)
        if (spaces.isEmpty()) return GardenRead.None
        val housePath =
            "/rest/v1/greenhouse_profiles?select=${encodeQueryValue(GREENHOUSE_PROFILE_SELECT)}"
        val housesBody = rest(housePath, token)
        val houses = housesBody?.let { greenhouseProfilesFrom(it) } ?: return readFault(housesBody)
        val profilePath = "/rest/v1/profiles?select=${encodeQueryValue(PROFILE_TIME_SELECT)}"
        val profileBody = rest(profilePath, token) ?: return GardenRead.Unreachable
        val time = timeAvailableFrom(profileBody)
        return GardenRead.Held(gardenFrom(spaces, houses, time))
    }

    fun readReleasedTasks(): List<JournalTask>? {
        val token = session?.accessToken ?: return null
        val path =
            "/rest/v1/tasks?select=${encodeQueryValue(RELEASED_TASK_SELECT)}&status=eq.released"
        val body = rest(path, token) ?: return null
        return journalTasksFrom(body)
    }

    fun readAnswers(): List<StoredAnswer>? {
        val token = session?.accessToken ?: return null
        val path = "/rest/v1/answers?select=${encodeQueryValue(ANSWER_SELECT)}&order=received_at"
        val body = rest(path, token) ?: return null
        return storedAnswersFrom(body)
    }

    fun readDiary(): List<DiaryEntry>? {
        val token = session?.accessToken ?: return null
        val path =
            "/rest/v1/diary_entries?select=${encodeQueryValue(DIARY_ENTRY_SELECT)}&order=occurred_at.desc"
        val body = rest(path, token) ?: return null
        return diaryEntriesFrom(body)
    }

    /**
     * Reads a stored climate cell as it sits in the account. Never store a cell after frost-date
     * guarding.
     */
    fun readClimateCell(cellKey: String): HttpResponse? {
        val token = session?.accessToken ?: return null
        val path =
            "/rest/v1/climate_cells?select=${encodeQueryValue(CLIMATE_CELL_SELECT)}&cell_key=eq.${encodeQueryValue(cellKey)}"
        return supabase.restGet(path, token)
    }

    /**
     * Creates a garden once. Never retry this call.
     *
     * @param gardenJson the `p_garden` object as JSON
     */
    fun createGarden(gardenJson: String): HttpResponse? =
        mint(RPC_CREATE_GARDEN, wrapArg("p_garden", gardenJson))

    /**
     * Adds a space once. Never retry this call.
     */
    fun addSpace(spaceJson: String): HttpResponse? =
        mint(RPC_ADD_SPACE, wrapArg("p_space", spaceJson))

    /**
     * Adds a container once. Never retry this call.
     */
    fun addContainer(
        spaceId: String,
        containerJson: String,
    ): HttpResponse? {
        val body =
            encodeJson(
                jsonObject(
                    mapOf(
                        "p_space" to jsonStringValue(spaceId),
                        "p_container" to (parseJson(containerJson) ?: return null),
                    ),
                ),
            )
        return mint(RPC_ADD_CONTAINER, body)
    }

    /**
     * Adds a planting once. Never retry this call.
     */
    fun addPlanting(plantingJson: String): HttpResponse? =
        mint(RPC_ADD_PLANTING, wrapArg("p_planting", plantingJson))

    /**
     * Records one answer. This write may be sent again: a second insert of the same card and moment
     * does nothing.
     */
    fun recordAnswer(answerJson: String): HttpResponse? {
        val token = session?.accessToken ?: return null
        return supabase.rpc(RPC_RECORD_ANSWER, wrapArg("p_answer", answerJson), token)
    }

    /**
     * Moves a released task. The diary line is written inside this call. A gardener call supplies no
     * diary prose.
     */
    fun setTaskStatus(args: TaskStatusChange): HttpResponse? {
        val token = session?.accessToken ?: return null
        return supabase.rpc(RPC_SET_TASK_STATUS, encodeJson(taskStatusBody(args)), token)
    }

    private fun mint(
        name: String,
        body: String,
    ): HttpResponse? {
        val token = session?.accessToken ?: return null
        return supabase.rpcOnce(name, body, token)
    }

    private fun rest(
        path: String,
        token: String,
    ): String? {
        val response = supabase.restGet(path, token) ?: return null
        if (response.status !in SUCCESS_MIN..SUCCESS_MAX) return null
        return response.body
    }

    private fun readFault(body: String?): GardenRead =
        if (body == null && session != null) GardenRead.Unreachable else GardenRead.Unreadable
}

data class TaskStatusChange(
    val taskId: String,
    val status: String,
    val reason: String,
    val detail: String,
    val effectiveAt: String,
)

internal fun wrapArg(
    name: String,
    json: String,
): String {
    val value = parseJson(json) ?: JsonValue.Null
    return encodeJson(jsonObject(mapOf(name to value)))
}

internal fun taskStatusBody(args: TaskStatusChange): JsonValue =
    jsonObject(
        mapOf(
            "p_task" to jsonStringValue(args.taskId),
            "p_status" to jsonStringValue(args.status),
            "p_actor" to jsonStringValue(STATUS_ACTOR_USER),
            "p_reason" to jsonStringValue(args.reason),
            "p_detail" to jsonStringValue(args.detail),
            "p_effective" to jsonStringValue(args.effectiveAt),
        ),
    )

private const val STATUS_ACTOR_USER = "user"

private const val SUCCESS_MIN = 200

private const val SUCCESS_MAX = 299
