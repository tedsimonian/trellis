package app.trellis

import java.io.File

/**
 * Writes the public env a local iOS build should carry into a plist the app can read. Server
 * secrets stay out of the file.
 */
fun main(args: Array<String>) {
    val repoRoot = File(args.getOrNull(0) ?: "..").canonicalFile
    val destination = File(args.getOrNull(1) ?: "iosApp/Trellis/GeneratedPublicEnv.plist")
    val env = developmentPublicEnv(repoRoot)
    destination.parentFile?.mkdirs()
    destination.writeText(publicEnvPlist(env))
}

internal fun publicEnvPlist(env: Map<String, String?>): String {
    val entries =
        PUBLIC_ENV_KEYS.mapNotNull { key ->
            val value = env[key] ?: return@mapNotNull null
            "    <key>${xmlEscape(key)}</key>\n    <string>${xmlEscape(value)}</string>"
        }
    return buildString {
        appendLine("""<?xml version="1.0" encoding="UTF-8"?>""")
        appendLine("""<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">""")
        appendLine("""<plist version="1.0">""")
        appendLine("<dict>")
        for (entry in entries) appendLine(entry)
        appendLine("</dict>")
        appendLine("</plist>")
    }
}

private fun xmlEscape(value: String): String =
    value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
