package app.trellis.android.garden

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
