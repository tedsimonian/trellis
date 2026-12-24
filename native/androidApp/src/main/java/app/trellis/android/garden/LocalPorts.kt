package app.trellis.android.garden

import app.trellis.PartialPublicEnv
import app.trellis.TodayPlan
import app.trellis.sampleTodayPlan

class LocalSignIn(
    private val env: PartialPublicEnv,
) : SignIn {
    override fun signInWithApple(): SignInOutcome = localOutcome()

    override fun signInWithGoogle(): SignInOutcome = localOutcome()

    private fun localOutcome(): SignInOutcome = SignInOutcome.SignedIn
}

class SampleTodayTasks : TodayTasks {
    override fun releasedPlan(): TodayPlan = sampleTodayPlan()
}

fun journalTasksFrom(plan: TodayPlan): List<JournalTask> =
    plan.tasks.map { task ->
        JournalTask(
            id = task.id,
            instruction = task.title,
            detail = task.detail,
            actionLink = actionLinkFor(task.title),
        )
    }

fun actionLinkFor(title: String): String {
    val verb = title.trim().substringBefore(' ').lowercase()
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
