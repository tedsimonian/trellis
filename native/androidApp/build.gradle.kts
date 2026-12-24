plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.kotlinCompose)
    alias(libs.plugins.ktlint)
}

ktlint {
    version.set(libs.versions.ktlint.get())
    android.set(true)
}

fun parseEnvFile(text: String): Map<String, String> {
    val parsed = linkedMapOf<String, String>()
    for (rawLine in text.lineSequence()) {
        val line = rawLine.trim()
        if (line.isEmpty() || line.startsWith("#")) continue
        val separator = line.indexOf('=')
        if (separator <= 0) continue
        val key = line.substring(0, separator).trim()
        var value = line.substring(separator + 1).trim()
        if (value.length >= 2) {
            val first = value.first()
            val last = value.last()
            if ((first == '"' && last == '"') || (first == '\'' && last == '\'')) {
                value = value.substring(1, value.length - 1)
            }
        }
        parsed[key] = value
    }
    return parsed
}

fun quoted(value: String): String = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

val publicEnvKeys =
    listOf(
        "SUPABASE_URL",
        "SUPABASE_PUBLISHABLE_KEY",
        "GOOGLE_WEB_CLIENT_ID",
        "GOOGLE_ANDROID_CLIENT_ID",
        "APPLE_SIGN_IN",
        "POSTHOG_KEY",
        "POSTHOG_HOST",
        "ENGINE_URL",
        "API_URL",
        "SENTRY_DSN",
        "CLERK_GARDEN_PUBLISHABLE_KEY",
    )

val repoRoot = rootProject.projectDir.parentFile
val developmentEnvFile = repoRoot.resolve(".env")
val fileEnv =
    if (developmentEnvFile.isFile) parseEnvFile(developmentEnvFile.readText()) else emptyMap()

fun committedCrashDsn(): String {
    val committed = rootProject.projectDir.resolve("crash-public-dsn")
    return if (committed.isFile) committed.readText().trim() else ""
}

fun publicBuildValue(key: String): String {
    val fromProcess = System.getenv(key)
    if (!fromProcess.isNullOrEmpty()) return fromProcess
    val fromFile = fileEnv[key]
    if (!fromFile.isNullOrEmpty()) return fromFile
    if (key == "SENTRY_DSN") return committedCrashDsn()
    return ""
}

android {
    namespace = "app.trellis.android"
    compileSdk {
        version =
            release(
                libs.versions.androidCompileSdk
                    .get()
                    .toInt(),
            ) {
                minorApiLevel =
                    libs.versions.androidCompileSdkMinor
                        .get()
                        .toInt()
            }
    }

    defaultConfig {
        applicationId = "com.yudaelabs.trellis"
        minSdk =
            libs.versions.androidMinSdk
                .get()
                .toInt()
        targetSdk =
            libs.versions.androidTargetSdk
                .get()
                .toInt()
        versionCode = 1
        versionName = "0.1.0-beta"
        for (key in publicEnvKeys) {
            buildConfigField("String", key, quoted(publicBuildValue(key)))
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        abortOnError = true
        warningsAsErrors = false
        checkDependencies = true
    }
}

dependencies {
    implementation(project(":shared"))
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.animation)
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation(libs.sentry.android)
    implementation("com.clerk:clerk-android-api:1.5.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    debugImplementation(libs.androidx.compose.ui.tooling)
    testImplementation(kotlin("test-junit"))
    testImplementation(libs.junit)
}
