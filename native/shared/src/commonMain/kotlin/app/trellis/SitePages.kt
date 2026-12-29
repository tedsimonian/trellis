package app.trellis

const val SITE_PAGE_PRIVACY = "/privacy"

const val SITE_PAGE_HELP = "/help"

const val SITE_PAGE_LICENCES = "/licences"

const val HOSTED_ENGINE_URL = "https://trellis-engine.vercel.app"

/**
 * Builds the browser address of an approved Trellis page. A missing engine address uses the hosted
 * engine, which already serves those pages.
 *
 * @param engineUrl the engine origin compiled into the build, or null when the build has none
 * @param path `/privacy`, `/help`, or `/licences`
 */
fun sitePageUrl(
    engineUrl: String?,
    path: String,
): String {
    val origin = engineUrl?.trimEnd('/')?.takeIf { it.isNotEmpty() } ?: HOSTED_ENGINE_URL
    return origin + path
}
