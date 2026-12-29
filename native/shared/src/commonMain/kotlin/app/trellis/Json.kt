package app.trellis

sealed class JsonValue {
    data class Obj(
        val fields: Map<String, JsonValue>,
    ) : JsonValue()

    data class Arr(
        val items: List<JsonValue>,
    ) : JsonValue()

    data class Str(
        val value: String,
    ) : JsonValue()

    data class Num(
        val value: Double,
    ) : JsonValue()

    data class Bool(
        val value: Boolean,
    ) : JsonValue()

    data object Null : JsonValue()
}

/**
 * Parses JSON text. Answers null when the text is not JSON, including an HTML error page.
 */
fun parseJson(text: String): JsonValue? {
    val reader = JsonReader(text)
    val value = reader.readValue() ?: return null
    reader.skipSpace()
    return if (reader.done()) value else null
}

fun JsonValue.asObject(): Map<String, JsonValue>? = (this as? JsonValue.Obj)?.fields

fun JsonValue.asArray(): List<JsonValue>? = (this as? JsonValue.Arr)?.items

fun JsonValue.asString(): String? = (this as? JsonValue.Str)?.value

fun JsonValue.asNumber(): Double? = (this as? JsonValue.Num)?.value

fun JsonValue.asBoolean(): Boolean? = (this as? JsonValue.Bool)?.value

fun Map<String, JsonValue>.stringField(name: String): String? = this[name]?.asString()

fun Map<String, JsonValue>.numberField(name: String): Double? = this[name]?.asNumber()

fun Map<String, JsonValue>.booleanField(name: String): Boolean? = this[name]?.asBoolean()

fun Map<String, JsonValue>.objectField(name: String): Map<String, JsonValue>? = this[name]?.asObject()

fun Map<String, JsonValue>.arrayField(name: String): List<JsonValue>? = this[name]?.asArray()

/**
 * Writes a JSON value. Strings are escaped. Null stays the JSON word null.
 */
fun encodeJson(value: JsonValue): String =
    when (value) {
        is JsonValue.Null -> {
            "null"
        }

        is JsonValue.Bool -> {
            if (value.value) "true" else "false"
        }

        is JsonValue.Num -> {
            encodeJsonNumber(value.value)
        }

        is JsonValue.Str -> {
            jsonString(value.value)
        }

        is JsonValue.Arr -> {
            value.items.joinToString(prefix = "[", postfix = "]") { encodeJson(it) }
        }

        is JsonValue.Obj -> {
            value.fields.entries.joinToString(prefix = "{", postfix = "}") { (key, field) ->
                "${jsonString(key)}:${encodeJson(field)}"
            }
        }
    }

internal fun encodeJsonNumber(value: Double): String {
    val asLong = value.toLong()
    return if (value == asLong.toDouble()) asLong.toString() else value.toString()
}

fun jsonObject(fields: Map<String, JsonValue>): JsonValue.Obj = JsonValue.Obj(fields)

fun jsonStringValue(value: String): JsonValue.Str = JsonValue.Str(value)

fun jsonNumberValue(value: Double): JsonValue.Num = JsonValue.Num(value)

fun jsonBoolValue(value: Boolean): JsonValue.Bool = JsonValue.Bool(value)

private class JsonReader(
    private val text: String,
) {
    private var index = 0

    fun done(): Boolean = index >= text.length

    fun skipSpace() {
        while (index < text.length && text[index].isWhitespace()) index += 1
    }

    fun readValue(): JsonValue? {
        skipSpace()
        if (done()) return null
        return when (text[index]) {
            '{' -> readObject()
            '[' -> readArray()
            '"' -> readString()?.let { JsonValue.Str(it) }
            't' -> readLiteral("true")?.let { JsonValue.Bool(true) }
            'f' -> readLiteral("false")?.let { JsonValue.Bool(false) }
            'n' -> readLiteral("null")?.let { JsonValue.Null }
            else -> readNumber()
        }
    }

    private fun readObject(): JsonValue.Obj? {
        index += 1
        val fields = linkedMapOf<String, JsonValue>()
        skipSpace()
        if (take('}')) return JsonValue.Obj(fields)
        while (true) {
            skipSpace()
            val key = readString() ?: return null
            skipSpace()
            if (!take(':')) return null
            val value = readValue() ?: return null
            fields[key] = value
            skipSpace()
            if (take('}')) return JsonValue.Obj(fields)
            if (!take(',')) return null
        }
    }

    private fun readArray(): JsonValue.Arr? {
        index += 1
        val items = mutableListOf<JsonValue>()
        skipSpace()
        if (take(']')) return JsonValue.Arr(items)
        while (true) {
            val value = readValue() ?: return null
            items += value
            skipSpace()
            if (take(']')) return JsonValue.Arr(items)
            if (!take(',')) return null
        }
    }

    private fun readString(): String? {
        if (!take('"')) return null
        val built = StringBuilder()
        while (index < text.length) {
            val next = text[index]
            index += 1
            when (next) {
                '"' -> return built.toString()
                '\\' -> built.append(readEscape() ?: return null)
                else -> built.append(next)
            }
        }
        return null
    }

    private fun readEscape(): Char? {
        if (done()) return null
        val mark = text[index]
        index += 1
        return when (mark) {
            '"', '\\', '/' -> mark
            'b' -> '\b'
            'f' -> '\u000C'
            'n' -> '\n'
            'r' -> '\r'
            't' -> '\t'
            'u' -> readHexChar()
            else -> null
        }
    }

    private fun readHexChar(): Char? {
        if (index + HEX_ESCAPE_DIGITS > text.length) return null
        val hex = text.substring(index, index + HEX_ESCAPE_DIGITS)
        index += HEX_ESCAPE_DIGITS
        val code = hex.toIntOrNull(HEX_RADIX) ?: return null
        return code.toChar()
    }

    private fun readNumber(): JsonValue.Num? {
        val start = index
        if (index < text.length && text[index] == '-') index += 1
        if (!takeDigits()) return null
        if (index < text.length && text[index] == '.') {
            index += 1
            if (!takeDigits()) return null
        }
        if (index < text.length && (text[index] == 'e' || text[index] == 'E')) {
            index += 1
            if (index < text.length && (text[index] == '+' || text[index] == '-')) index += 1
            if (!takeDigits()) return null
        }
        val parsed = text.substring(start, index).toDoubleOrNull() ?: return null
        return JsonValue.Num(parsed)
    }

    private fun takeDigits(): Boolean {
        val start = index
        while (index < text.length && text[index].isDigit()) index += 1
        return index > start
    }

    private fun readLiteral(word: String): Boolean? {
        if (!text.startsWith(word, index)) return null
        index += word.length
        return true
    }

    private fun take(expected: Char): Boolean {
        if (index < text.length && text[index] == expected) {
            index += 1
            return true
        }
        return false
    }
}

internal fun jsonString(value: String): String = value.map(::escapedJsonChar).joinToString(prefix = "\"", separator = "", postfix = "\"")

private fun escapedJsonChar(char: Char): String =
    when {
        char == '\\' -> "\\\\"
        char == '"' -> "\\\""
        char < FIRST_PRINTABLE_CHAR -> "\\u" + char.code.toString(HEX_RADIX).padStart(HEX_ESCAPE_DIGITS, '0')
        else -> char.toString()
    }

private const val FIRST_PRINTABLE_CHAR = ' '

private const val HEX_ESCAPE_DIGITS = 4

private const val HEX_RADIX = 16
