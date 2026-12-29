package app.trellis.android

import android.content.Context
import app.trellis.UsageSharing
import java.util.concurrent.Executors

private const val SHARING_PREFS = "trellis.sharing"

private const val SHARING_KEY = "usage-and-crashes"

private const val TURNED_ON_AT_KEY = "turned-on-at"

private const val NEVER_TURNED_OFF_EPOCH_MS = 0L

private val crashReportsWorker = Executors.newSingleThreadExecutor()

class UsageSwitch(
    context: Context,
) : UsageSharing {
    private val prefs = context.getSharedPreferences(SHARING_PREFS, Context.MODE_PRIVATE)

    /**
     * Reads the choice from this phone. It is kept apart from the garden and the session, so signing
     * out or deleting the account leaves it as the gardener set it. No choice yet means on.
     */
    override fun isOn(): Boolean = prefs.getBoolean(SHARING_KEY, true)

    /**
     * Stores the choice on disk before it returns, so a phone that stops right after the tap still
     * holds it at the next start.
     *
     * @returns true when the choice reached the disk
     */
    fun turn(on: Boolean): Boolean {
        val edit = prefs.edit().putBoolean(SHARING_KEY, on)
        if (on) edit.putLong(TURNED_ON_AT_KEY, System.currentTimeMillis())
        return edit.commit()
    }

    /**
     * Reports whether an event may be sent. Android keeps a list of past freezes, and Sentry reads it
     * at every start, so a freeze from while sharing was off would otherwise be sent once it is on.
     */
    fun sharesEventFrom(epochMs: Long): Boolean = isOn() && epochMs >= prefs.getLong(TURNED_ON_AT_KEY, NEVER_TURNED_OFF_EPOCH_MS)
}

/**
 * Turns usage counts and crash reports on or off at once. Stopping Sentry can wait on a request
 * already on its way, so it runs off the main thread, one change at a time.
 */
fun changeUsageSharing(
    context: Context,
    on: Boolean,
) {
    val app = context.applicationContext
    val usageSwitch = UsageSwitch(app)
    if (usageSwitch.isOn() == on) return
    usageSwitch.turn(on)
    crashReportsWorker.execute {
        if (on) startAndroidCrashReports(app) else stopAndroidCrashReports(app)
    }
}
