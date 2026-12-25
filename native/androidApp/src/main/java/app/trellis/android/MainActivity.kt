package app.trellis.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.platformHttpCall

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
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
}
