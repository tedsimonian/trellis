package app.trellis.android

import android.app.Application
import com.clerk.api.Clerk

class TrellisApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startAndroidCrashReports(this)
        startClerk(this)
        syncStoredTaskReminders(this)
    }
}

/**
 * Starts Clerk with the garden publishable key compiled into this build. A missing or secret key
 * leaves Clerk unstarted, and the cover then refuses to sign in.
 */
internal fun startClerk(application: Application) {
    val publishableKey = clerkPublishableKey() ?: return
    Clerk.initialize(application, publishableKey = publishableKey)
}

/**
 * The garden Clerk publishable key compiled into this build, or null when the key is missing or
 * malformed.
 */
internal fun clerkPublishableKey(): String? =
    try {
        androidPublicEnv().clerkGardenPublishableKey
    } catch (_: IllegalArgumentException) {
        null
    }

/** True when this build carries a garden Clerk publishable key. */
internal fun clerkConfigured(): Boolean = clerkPublishableKey() != null
