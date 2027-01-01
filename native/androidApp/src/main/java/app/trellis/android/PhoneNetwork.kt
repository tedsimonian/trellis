package app.trellis.android

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper

/**
 * True when the phone currently has a network that can reach the internet.
 */
fun phoneOnline(context: Context): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

/**
 * Calls back on the main thread whenever the phone's internet path appears or drops. The returned
 * function unregisters the watch.
 */
fun watchPhoneNetwork(
    context: Context,
    onOnline: (Boolean) -> Unit,
): () -> Unit {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val main = Handler(Looper.getMainLooper())
    val callback =
        object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                main.post { onOnline(phoneOnline(context)) }
            }

            override fun onLost(network: Network) {
                main.post { onOnline(phoneOnline(context)) }
            }

            override fun onCapabilitiesChanged(
                network: Network,
                networkCapabilities: NetworkCapabilities,
            ) {
                main.post { onOnline(phoneOnline(context)) }
            }
        }
    manager.registerDefaultNetworkCallback(callback)
    return { manager.unregisterNetworkCallback(callback) }
}
