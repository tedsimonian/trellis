package app.trellis

/**
 * Encodes one query value for a URL. Letters, digits, and `-._~` stay as they are.
 */
fun encodeQueryValue(value: String): String {
    val built = StringBuilder()
    for (byte in value.encodeToByteArray()) {
        val code = byte.toInt() and BYTE_MASK
        if (unreservedQueryByte(code)) {
            built.append(code.toChar())
        } else {
            built.append('%')
            built.append(HEX_DIGITS[code shr HEX_SHIFT])
            built.append(HEX_DIGITS[code and HEX_NIBBLE])
        }
    }
    return built.toString()
}

internal fun unreservedQueryByte(code: Int): Boolean {
    if (code in 'a'.code..'z'.code) return true
    if (code in 'A'.code..'Z'.code) return true
    if (code in '0'.code..'9'.code) return true
    return code == '-'.code || code == '.'.code || code == '_'.code || code == '~'.code
}

private const val BYTE_MASK = 0xFF

private const val HEX_SHIFT = 4

private const val HEX_NIBBLE = 0x0F

private const val HEX_DIGITS = "0123456789ABCDEF"
