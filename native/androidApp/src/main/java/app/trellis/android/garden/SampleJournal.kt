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

fun cropSlug(name: String): String =
    name.trim().lowercase().replace(' ', '-')
