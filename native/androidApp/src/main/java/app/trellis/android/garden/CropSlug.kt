package app.trellis.android.garden

fun cropSlug(name: String): String = name.trim().lowercase().replace(' ', '-')
