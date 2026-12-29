package app.trellis

import java.io.File

/**
 * Reads public config the same way a local build does, then opens only the live paths that need no
 * missing secret. Prints one line per service.
 */
fun main(args: Array<String>) {
    val repoRoot = File(args.firstOrNull() ?: "..").canonicalFile
    val env = readPartialPublicEnv(developmentPublicEnv(repoRoot), "the build environment")
    val report = LiveServices(env, platformHttpCall()) { true }.connect()
    for (line in report.lines()) {
        println(line)
    }
    if (env.supabasePublishableKey == null) {
        println("Supabase garden reads were left uncalled: this build has no publishable key.")
    }
    if (env.posthogKey == null || env.posthogHost == null) {
        println("PostHog capture was left uncalled: this build has no project key and host.")
    }
    if (env.engineUrl == null) {
        println("The engine call was left uncalled: this build has no engine URL.")
    } else {
        println("Engine account deletion was left uncalled: nobody is signed in.")
    }
    if (env.apiUrl == null) {
        println("Flag reads were left uncalled: this build has no product API URL.")
    } else {
        println("Flag reads were left uncalled: nobody is signed in.")
    }
}
