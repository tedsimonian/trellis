package app.trellis.android

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.platformHttpCall

class MainActivity : ComponentActivity() {
    private var oauthCallback by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        takeOauthCallback(intent)
        val env =
            try {
                androidPublicEnv()
            } catch (_: IllegalArgumentException) {
                PartialPublicEnv()
            }
        val services = LiveServices(env, platformHttpCall(), BuildConfig.VERSION_NAME, sharing = UsageSwitch(this))
        setContent {
            TrellisTheme {
                TrellisApp(
                    services = services,
                    oauthCallback = oauthCallback,
                    onOauthHandled = { oauthCallback = null },
                    openBrowser = { address ->
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(address)))
                    },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        takeOauthCallback(intent)
    }

    private fun takeOauthCallback(intent: Intent?) {
        val data = intent?.data?.toString() ?: return
        oauthCallback = data
    }
}
