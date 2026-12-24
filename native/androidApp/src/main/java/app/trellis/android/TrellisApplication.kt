package app.trellis.android

import android.app.Application
import com.clerk.api.Clerk

class TrellisApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startAndroidCrashReports(this)
        val publishableKey = BuildConfig.CLERK_GARDEN_PUBLISHABLE_KEY
        if (publishableKey.startsWith("pk_")) {
            Clerk.initialize(this, publishableKey)
        }
    }
}
