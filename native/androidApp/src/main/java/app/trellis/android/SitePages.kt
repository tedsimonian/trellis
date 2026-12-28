package app.trellis.android

import android.content.Context
import android.content.Intent
import android.net.Uri
import app.trellis.sitePageUrl

/**
 * Opens an approved Trellis page in the phone browser.
 *
 * @param path `/privacy`, `/help`, or `/licences`
 */
fun openSitePage(
    context: Context,
    path: String,
) {
    val url = sitePageUrl(androidEngineUrl(), path)
    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
}

private fun androidEngineUrl(): String? =
    try {
        androidPublicEnv().engineUrl
    } catch (_: IllegalArgumentException) {
        null
    }
