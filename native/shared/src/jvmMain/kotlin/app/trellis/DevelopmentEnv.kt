package app.trellis

import java.io.File

private const val DEVELOPMENT_ENV_FILE = ".env"

/**
 * Reads the public build values from the repository `.env`, with the real environment laid over it.
 * The file is parsed and never loaded into the process, because it also holds credentials for other
 * tools.
 */
fun developmentPublicEnv(repoRoot: File): Map<String, String?> {
    val merged = readRepositoryEnvFile(repoRoot, DEVELOPMENT_ENV_FILE).orEmpty().toMutableMap<String, String?>()
    for (key in PUBLIC_ENV_KEYS) {
        val processValue = System.getenv(key) ?: continue
        merged[key] = processValue
    }
    fillCommittedCrashDsn(repoRoot, merged)
    return publicEnvSource(merged)
}

/**
 * Uses the committed public DSN when neither the process nor `.env` names one, so a local iOS
 * build still reports crashes to the Trellis project.
 */
private fun fillCommittedCrashDsn(
    repoRoot: File,
    merged: MutableMap<String, String?>,
) {
    val current = merged["SENTRY_DSN"]
    if (!current.isNullOrBlank()) return
    val committed = File(repoRoot, "native/crash-public-dsn")
    if (!committed.isFile) return
    val value = committed.readText().trim()
    if (value.isNotEmpty()) merged["SENTRY_DSN"] = value
}

internal fun readRepositoryEnvFile(
    repoRoot: File,
    fileName: String,
): Map<String, String>? {
    val envFile = File(repoRoot, fileName)
    if (!envFile.isFile) return null
    return parseEnvFile(envFile.readText())
}
