package app.trellis.android.garden

import app.trellis.JournalTask
import app.trellis.TASK_STATUS_RELEASED
import app.trellis.sampleTodayPlan

fun sampleJournalTasks(): List<JournalTask> =
    sampleTodayPlan().tasks.map { task ->
        JournalTask(
            id = task.id,
            spaceId = "local",
            plantingId = null,
            headline = task.title,
            body = task.detail,
            instructions = task.detail,
            successCriterion = task.title,
            templateId = task.id,
            status = TASK_STATUS_RELEASED,
            windowStart = "",
            windowEnd = "",
            weatherDependent = true,
            diaryHeadline = task.title,
            diaryNote = task.detail,
        )
    }

fun actionLinkFor(headline: String): String {
    val verb = headline.trim().substringBefore(' ').lowercase()
    return when (verb) {
        "cover" -> "How to cover"
        "water" -> "How to water"
        "cut" -> "How to cut"
        else -> "How to $verb"
    }
}

val RECOMMENDED_PLANTS =
    listOf("Kale", "Beans", "Tomato", "Sukuma wiki", "Climbing beans", "Onion", "Basil")

val CATALOGUE_PLANTS =
    listOf(
        "Basil",
        "Sweet basil",
        "Kale",
        "Beans",
        "Tomato",
        "Onion",
        "Climbing beans",
        "Sukuma wiki",
        "Lettuce",
        "Pepper",
        "Potato",
        "Carrot",
        "Cucumber",
        "Spinach",
        "Garlic",
        "Pea",
        "Courgette",
        "Strawberry",
        "Mint",
        "Rosemary",
    )

fun matchingCatalogue(typed: String): List<String> {
    val query = typed.trim()
    if (query.isEmpty()) return emptyList()
    return CATALOGUE_PLANTS.filter { name -> name.contains(query, ignoreCase = true) }
}

fun cropSlug(name: String): String = name.trim().lowercase().replace(' ', '-')

fun footnotesFor(headline: String): List<Pair<String, String>> {
    val lower = headline.lowercase()
    val notes = mutableListOf<Pair<String, String>>()
    if ("cover" in lower) {
        notes += "cover" to "A cover is a cloth or sheet that keeps frost off the plants."
    }
    if ("frost" in lower) {
        notes += "frost" to "Frost is ice that forms on plants when the night is cold enough."
    } else if ("tonight" in lower) {
        notes += "tonight" to "Frost is ice that forms on plants when the night is cold enough."
    }
    if ("ripe" in lower) {
        notes += "ripe" to "Ripe means the fruit is ready to eat."
    }
    if ("stem" in lower) {
        notes += "stem" to "A short stem is the stalk left on the fruit."
    }
    return notes
}
