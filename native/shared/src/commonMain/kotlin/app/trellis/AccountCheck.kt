package app.trellis

enum class AccountCheck {
    Settled,
    Checking,
    Unreachable,
    TwoGardens,
}

/**
 * Says what to show before the account has answered. Setup waits, so a gardener whose garden is on
 * the account is never asked to make a second one. A garden already on the phone opens at once.
 */
fun accountCheckBefore(phone: PhoneGarden): AccountCheck =
    if (phone.drafts.isNotEmpty() || phone.ledger.accountChecked) AccountCheck.Settled else AccountCheck.Checking

/**
 * Says what to show once a sync ended. The question about two gardens stays until the gardener
 * answers it, even when a later sync cannot reach the account.
 *
 * @param sync what the sync learned, or null when it could not run
 */
fun accountCheckAfter(
    held: AccountCheck,
    sync: GardenSync?,
    phone: PhoneGarden,
): AccountCheck =
    when {
        sync?.conflict != null -> AccountCheck.TwoGardens
        held == AccountCheck.TwoGardens && sync?.drafts == null -> AccountCheck.TwoGardens
        accountCheckBefore(phone) == AccountCheck.Settled -> AccountCheck.Settled
        else -> AccountCheck.Unreachable
    }
