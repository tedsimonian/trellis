package app.trellis.android

import android.app.Application

class TrellisApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startAndroidCrashReports(this)
        recordAndroidAppOpen(this)
    }
}
