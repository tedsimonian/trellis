package app.trellis.android.garden

import app.trellis.GardenAccount
import app.trellis.GardenPlace
import app.trellis.GardenRead
import app.trellis.JsonValue
import app.trellis.SetupDraft
import app.trellis.asArray
import app.trellis.climateCellKey
import app.trellis.gardenMintPayload
import app.trellis.parseJson
import app.trellis.spaceMintPayload

/**
 * Saves the first garden once, when a live session already holds the climate cell as read. Never
 * retries the minting RPCs.
 */
fun saveGardenOnce(
    account: GardenAccount,
    drafts: List<SetupDraft>,
    day: String,
): Boolean {
    val first = drafts.firstOrNull() ?: return false
    val place = first.location ?: return false
    when (account.readGarden()) {
        is GardenRead.Held -> return drafts.drop(1).all { addExtraSpace(account, it) }
        GardenRead.None -> Unit
        else -> return false
    }
    val cell = climateCellAsRead(account, place) ?: return false
    val payload = gardenMintPayload(first, cell, day) ?: return false
    val created = account.createGarden(payload) ?: return false
    if (created.status !in 200..299) return false
    return drafts.drop(1).all { addExtraSpace(account, it) }
}

private fun addExtraSpace(
    account: GardenAccount,
    draft: SetupDraft,
): Boolean {
    val payload = spaceMintPayload(draft) ?: return false
    val added = account.addSpace(payload) ?: return false
    return added.status in 200..299
}

private fun climateCellAsRead(
    account: GardenAccount,
    place: GardenPlace,
): JsonValue? {
    val key = climateCellKey(place.latitude, place.longitude)
    val response = account.readClimateCell(key) ?: return null
    if (response.status !in 200..299) return null
    val rows = parseJson(response.body)?.asArray() ?: return null
    return rows.firstOrNull()
}
