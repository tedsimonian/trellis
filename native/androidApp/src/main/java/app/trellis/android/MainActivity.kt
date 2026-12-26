package app.trellis.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.platformHttpCall
import com.clerk.api.Clerk

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        attachClerkActivity()
        val env =
            try {
                androidPublicEnv()
            } catch (_: IllegalArgumentException) {
                PartialPublicEnv()
            }
        val services = LiveServices(env, platformHttpCall(), BuildConfig.VERSION_NAME)
        setContent {
            TrellisTheme {
                TrellisApp(services)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        attachClerkActivity()
    }

    private fun attachClerkActivity() {
        if (clerkConfigured()) Clerk.attachActivity(this)
    }
}
