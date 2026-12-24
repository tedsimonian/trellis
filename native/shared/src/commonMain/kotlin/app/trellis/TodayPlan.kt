package app.trellis

data class TodayTask(
    val id: String,
    val title: String,
    val detail: String,
    val tone: TaskTone,
)

enum class TaskTone {
    Cold,
    Due,
    Growth,
}

data class TodayPlan(
    val greeting: String,
    val placeLine: String,
    val tasks: List<TodayTask>,
)

/**
 * Builds the first day's plan a gardener sees before a real garden is saved.
 *
 * @returns a plan with the product promise and one sample frost task
 */
fun sampleTodayPlan(): TodayPlan =
    TodayPlan(
        greeting = "Today",
        placeLine = "I tell you what to do in your garden today.",
        tasks =
            listOf(
                TodayTask(
                    id = "frost-cover",
                    title = "Cover the tomatoes tonight",
                    detail = "A frost is coming. Put the cover on before dark, then take it off in the morning.",
                    tone = TaskTone.Cold,
                ),
                TodayTask(
                    id = "water-beans",
                    title = "Water the beans",
                    detail = "The soil is drying. Give them a slow soak at the base.",
                    tone = TaskTone.Due,
                ),
            ),
    )
