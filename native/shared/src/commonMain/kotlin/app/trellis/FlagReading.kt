package app.trellis

data class FlagState(
    val on: Boolean,
    val variant: String?,
)

data class FlagReading(
    val flags: Map<String, FlagState>,
) {
    /**
     * Reports whether a flag is on. A missing key stays off.
     */
    fun isOn(key: String): Boolean = flags[key]?.on == true

    /**
     * Reads an experiment arm. Control and a missing key answer null.
     */
    fun variant(key: String): String? = flags[key]?.variant
}

val EVERY_FLAG_OFF = FlagReading(emptyMap())

/**
 * Reads the flag map the product API returns. A body that is not that map answers null.
 */
fun flagReadingFrom(body: String): FlagReading? {
    val flagsJson = objectField(body, "flags") ?: return null
    val flags = linkedMapOf<String, FlagState>()
    for ((key, value) in objectsIn(flagsJson)) {
        val on = booleanField(value, "on") ?: return null
        flags[key] = FlagState(on = on, variant = stringOrNullField(value, "variant"))
    }
    return FlagReading(flags)
}

private fun objectField(
    json: String,
    name: String,
): String? {
    val marker = "\"$name\""
    val start = json.indexOf(marker)
    if (start < 0) return null
    val brace = json.indexOf('{', start + marker.length)
    if (brace < 0) return null
    return sliceBalanced(json, brace, '{', '}')
}

private fun objectsIn(json: String): List<Pair<String, String>> {
    val found = mutableListOf<Pair<String, String>>()
    var index = 1
    while (index < json.length) {
        val keyStart = json.indexOf('"', index)
        if (keyStart < 0) break
        val keyEnd = json.indexOf('"', keyStart + 1)
        if (keyEnd < 0) break
        val key = json.substring(keyStart + 1, keyEnd)
        val brace = json.indexOf('{', keyEnd)
        if (brace < 0) break
        val value = sliceBalanced(json, brace, '{', '}') ?: break
        found += key to value
        index = brace + value.length
    }
    return found
}

private fun booleanField(
    json: String,
    name: String,
): Boolean? {
    val raw = rawField(json, name) ?: return null
    return when (raw) {
        "true" -> true
        "false" -> false
        else -> null
    }
}

private fun stringOrNullField(
    json: String,
    name: String,
): String? {
    val raw = rawField(json, name) ?: return null
    if (raw == "null") return null
    if (raw.length >= 2 && raw.startsWith("\"") && raw.endsWith("\"")) {
        return raw.substring(1, raw.length - 1)
    }
    return null
}

private fun rawField(
    json: String,
    name: String,
): String? {
    val marker = "\"$name\""
    val start = json.indexOf(marker)
    if (start < 0) return null
    val colon = json.indexOf(':', start + marker.length)
    if (colon < 0) return null
    var index = colon + 1
    while (index < json.length && json[index].isWhitespace()) index += 1
    if (index >= json.length) return null
    if (json[index] == '"') {
        val end = json.indexOf('"', index + 1)
        if (end < 0) return null
        return json.substring(index, end + 1)
    }
    val end = json.indexOfAny(charArrayOf(',', '}', ' '), index).let { if (it < 0) json.length else it }
    return json.substring(index, end)
}

private fun sliceBalanced(
    json: String,
    start: Int,
    open: Char,
    close: Char,
): String? {
    var depth = 0
    for (index in start until json.length) {
        when (json[index]) {
            open -> {
                depth += 1
            }

            close -> {
                depth -= 1
                if (depth == 0) return json.substring(start, index + 1)
            }
        }
    }
    return null
}
