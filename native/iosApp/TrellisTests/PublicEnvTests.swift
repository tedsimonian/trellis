import Foundation
import Shared
import Testing
@testable import Trellis

@Test func aMissingPublicEnvPlistReadsAsEmpty() {
    #expect(publicEnvValues(plistURL: nil).isEmpty)
}

@Test func aSecretSupabaseKeyInTheIosBuildIsRefused() {
    var thrown = false
    do {
        _ = try PublicEnvKt.readPartialPublicEnv(
            source: ["SUPABASE_PUBLISHABLE_KEY": "sb_secret_not_for_the_app"],
            origin: "a test"
        )
    } catch {
        thrown = true
    }
    #expect(thrown)
}
