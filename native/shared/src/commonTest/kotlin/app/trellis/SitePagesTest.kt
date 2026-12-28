package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals

class SitePagesTest {
    @Test
    fun approvedPagesOpenOnTheEngineOrigin() {
        assertEquals(
            "https://trellis-engine.example.vercel.app/privacy",
            sitePageUrl("https://trellis-engine.example.vercel.app/", SITE_PAGE_PRIVACY),
        )
        assertEquals(
            "https://trellis-engine.example.vercel.app/help",
            sitePageUrl("https://trellis-engine.example.vercel.app", SITE_PAGE_HELP),
        )
        assertEquals(
            "https://trellis-engine.example.vercel.app/licences",
            sitePageUrl("https://trellis-engine.example.vercel.app", SITE_PAGE_LICENCES),
        )
    }

    @Test
    fun aMissingEngineAddressUsesTheHostedPages() {
        assertEquals("$HOSTED_ENGINE_URL/privacy", sitePageUrl(null, SITE_PAGE_PRIVACY))
        assertEquals("$HOSTED_ENGINE_URL/help", sitePageUrl("", SITE_PAGE_HELP))
    }
}
