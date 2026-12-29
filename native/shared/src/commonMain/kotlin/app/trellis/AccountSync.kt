package app.trellis

data class PhoneGarden(
    val drafts: List<SetupDraft>,
    val ledger: GardenLedger,
)

/**
 * Prepares a garden for sending: every row gets its id, and every plant its catalogue id. Keep the
 * answer on the phone before calling [syncGarden].
 */
fun prepareGarden(
    api: ApiClient,
    garden: PhoneGarden,
): GardenLedger {
    val catalogue = if (needsCatalogue(garden.ledger, garden.drafts)) api.readCatalogue()?.plants else null
    return trackGarden(garden.ledger, garden.drafts, catalogue.orEmpty())
}

/**
 * Sends the answers this phone still holds, oldest first.
 *
 * @returns the answers that need no more sending: the account kept them, or can never take them
 */
fun sendAnswers(
    account: AccountApi,
    marks: List<OfflineMark>,
): List<OfflineMark> = answersToSend(marks).filter { account.sendAnswer(it) != Delivery.Unreached }

/**
 * Picks the answers the account can take and has not had yet.
 */
fun answersToSend(marks: List<OfflineMark>): List<OfflineMark> = marks.filter { !it.synced && isAccountAnswer(it) }
