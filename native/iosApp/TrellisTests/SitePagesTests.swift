import Shared
import Testing

@Test func approvedPagesOpenOnTheEngineOrigin() {
    #expect(
        SitePagesKt.sitePageUrl(
            engineUrl: "https://trellis-engine.example.vercel.app/",
            path: SitePagesKt.SITE_PAGE_PRIVACY
        ) == "https://trellis-engine.example.vercel.app/privacy"
    )
    #expect(
        SitePagesKt.sitePageUrl(
            engineUrl: "https://trellis-engine.example.vercel.app",
            path: SitePagesKt.SITE_PAGE_HELP
        ) == "https://trellis-engine.example.vercel.app/help"
    )
    #expect(
        SitePagesKt.sitePageUrl(
            engineUrl: "https://trellis-engine.example.vercel.app",
            path: SitePagesKt.SITE_PAGE_LICENCES
        ) == "https://trellis-engine.example.vercel.app/licences"
    )
}

@Test func aMissingEngineAddressUsesTheHostedPages() {
    #expect(
        SitePagesKt.sitePageUrl(engineUrl: nil, path: SitePagesKt.SITE_PAGE_PRIVACY)
            == "https://trellis-engine.vercel.app/privacy"
    )
}
