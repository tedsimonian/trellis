package app.trellis

const val SAMPLE_FROST_TASK_ID = "frost-cover"

const val SAMPLE_WATER_TASK_ID = "water-beans"

data class JournalNote(
    val word: String,
    val meaning: String,
)

private val NOTE_GLOSSARY =
    listOf(
        JournalNote("hardening", "Hardening is letting a young plant get used to outdoor air a little at a time."),
        JournalNote("harden", "To harden a plant is to let it get used to outdoor air a little at a time."),
        JournalNote("transplant", "A transplant is a plant moved from one place to another."),
        JournalNote("deadhead", "To deadhead is to take off a faded flower so the plant can make more."),
        JournalNote("seedlings", "Seedlings are young plants that have just come up."),
        JournalNote("seedling", "A seedling is a young plant that has just come up."),
        JournalNote("thinning", "Thinning is taking out extra seedlings so the rest have room."),
        JournalNote("pruning", "Pruning is cutting a plant so it grows the way you want."),
        JournalNote("pinch", "To pinch is to take off a growing tip with your fingers."),
        JournalNote("prune", "To prune is to cut a plant so it grows the way you want."),
        JournalNote("mulch", "Mulch is a cover of leaves, straw, or compost laid on the soil."),
        JournalNote("blanch", "To blanch is to keep light off a stem so it stays pale and mild."),
        JournalNote("compost", "Compost is rotted plant waste that feeds the soil."),
        JournalNote("cover", "A cover is a cloth or sheet that keeps frost off the plants."),
        JournalNote("frost", "Frost is ice that forms on plants when the night is cold enough."),
        JournalNote("soak", "A soak is water poured slowly at the base until the soil is wet."),
        JournalNote("ripe", "Ripe means the fruit is ready to eat."),
        JournalNote("stem", "A stem is the stalk that holds a leaf, flower, or fruit."),
        JournalNote("stake", "A stake is a stick that holds a plant upright."),
        JournalNote("thin", "To thin is to take out extra seedlings so the rest have room."),
        JournalNote("bolt", "To bolt is to send up a flower stalk, often when the weather turns hot."),
    )

/**
 * Drops the sample frost and watering tasks so today's page coaches only from released work.
 */
fun withoutSampleCoaching(tasks: List<JournalTask>): List<JournalTask> = tasks.filter { task -> !isSampleCoaching(task.id) }

/**
 * True when this id is one of the old sample tasks that used to stand in for today's coaching.
 */
fun isSampleCoaching(id: String): Boolean = id == SAMPLE_FROST_TASK_ID || id == SAMPLE_WATER_TASK_ID

/**
 * Finds unfamiliar words in a task so the page can underline them and open a note.
 *
 * @returns notes whose word appears in the headline, body, or instructions
 */
fun notesFor(task: JournalTask): List<JournalNote> {
    val text = "${task.headline} ${task.body} ${task.instructions}".lowercase()
    val found = mutableListOf<JournalNote>()
    for (note in NOTE_GLOSSARY) {
        if (wordAppears(text, note.word) && found.none { held -> held.meaning == note.meaning }) {
            found += note
        }
    }
    return found
}

private fun wordAppears(
    text: String,
    word: String,
): Boolean = Regex("\\b${Regex.escape(word)}\\b").containsMatchIn(text)

/**
 * Names the how-to link from the task headline. An empty headline falls back to a plain how-to.
 */
fun howToLink(headline: String): String {
    val verb =
        headline
            .trim()
            .split(Regex("\\s+"))
            .firstOrNull()
            ?.lowercase()
            .orEmpty()
    if (verb.isEmpty()) return "How to do this"
    return "How to $verb"
}
