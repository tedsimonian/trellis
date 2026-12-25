package app.trellis.android

import android.app.Application
import com.clerk.api.Clerk

class TrellisApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startAndroidCrashReports(this)
        startClerk(this)
    }
}

/** Starts Clerk with the garden publishable key compiled into this build. */
internal fun startClerk(application: Application) {
    val publishableKey = BuildConfig.CLERK_GARDEN_PUBLISHABLE_KEY
    if (publishableKey.isBlank()) return
    Clerk.initialize(application, publishableKey = publishableKey)
}
