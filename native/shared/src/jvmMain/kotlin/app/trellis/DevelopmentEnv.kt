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
    return publicEnvSource(merged)
}

internal fun readRepositoryEnvFile(
    repoRoot: File,
    fileName: String,
): Map<String, String>? {
    val envFile = File(repoRoot, fileName)
    if (!envFile.isFile) return null
    return parseEnvFile(envFile.readText())
}
