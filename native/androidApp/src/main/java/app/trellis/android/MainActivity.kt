package app.trellis.android

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import app.trellis.LiveServices
import app.trellis.PartialPublicEnv
import app.trellis.platformHttpCall

class MainActivity : ComponentActivity() {
    private val env by lazy { publicEnvOrNothing() }
    private val desk: CoverDesk by viewModels {
        viewModelFactory { initializer { coverDesk(this@MainActivity, env) } }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (isFreshLaunch(savedInstanceState)) openSignInCallback(intent)
        val services = LiveServices(env, platformHttpCall())
        setContent {
            TrellisTheme {
                TrellisApp(
                    services = services,
                    desk = desk,
                    openBrowser = { address ->
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(address)))
                    },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        openSignInCallback(intent)
    }

    /**
     * Whether this launch brings a new intent. A rebuilt activity, or one reopened from the recent
     * apps list, carries an old intent whose link is already spent.
     */
    private fun isFreshLaunch(savedInstanceState: Bundle?): Boolean =
        savedInstanceState == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0

    private fun openSignInCallback(intent: Intent) {
        desk.openCallback(intent.data?.toString() ?: return)
    }
}

private fun publicEnvOrNothing(): PartialPublicEnv =
    try {
        androidPublicEnv()
    } catch (_: IllegalArgumentException) {
        PartialPublicEnv()
    }
