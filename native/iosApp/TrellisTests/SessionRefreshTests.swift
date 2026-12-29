import Shared
import Testing

private let expired = GardenerSession(
    userId: "user-1",
    accessToken: "old",
    refreshToken: "held",
    expiresAtEpochMs: 1000,
    provider: .email
)

@Test func noSignalKeepsTheGardenerSignedIn() {
    let settled = AuthSessionKt.sessionAfterRefresh(held: expired, response: nil, nowEpochMs: 5000)
    #expect(settled == expired)
}

@Test func aRefusedSessionSignsTheGardenerOut() {
    let refusal = HttpResponse(status: 400, body: #"{"code":400,"error_code":"refresh_token_not_found"}"#)
    let settled = AuthSessionKt.sessionAfterRefresh(held: expired, response: refusal, nowEpochMs: 5000)
    #expect(settled == nil)
}
