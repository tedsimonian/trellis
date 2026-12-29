package app.trellis

private val EARLIER_PLANT_NAMES =
    mapOf(
        "beans" to "bean",
        "climbing beans" to "bean",
        "bush bean" to "bean",
        "sweet basil" to "basil",
        "beet" to "beetroot",
        "bell pepper" to "pepper",
        "cantaloupe" to "melon",
        "cherry tomato" to "tomato",
        "chili pepper" to "chilli",
        "eggplant" to "aubergine",
        "french marigold" to "marigold",
        "green onion" to "spring-onion",
        "sweet corn" to "sweetcorn",
        "winter squash" to "squash",
        "zucchini" to "courgette",
    )

/**
 * Finds the catalogue id for the name a phone holds. Earlier builds listed some plants under other
 * names, such as "Beans". Answers null for a name that could be two plants, such as "Sukuma wiki",
 * so the gardener is asked to choose it again.
 */
internal fun cataloguePlantId(
    name: String,
    catalogue: List<CataloguePlant>,
): String? =
    catalogue.find { it.name.equals(name, ignoreCase = true) }?.id
        ?: EARLIER_PLANT_NAMES[name.trim().lowercase()]

/**
 * True when this name is a catalogue plant, or an earlier phone name that maps to one.
 */
fun catalogueKnowsPlant(
    name: String,
    catalogue: List<CataloguePlant>,
): Boolean = cataloguePlantId(name, catalogue) != null
