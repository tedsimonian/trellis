package app.trellis.android.garden

import android.util.Base64
import app.trellis.PkceMaker
import app.trellis.PkcePair
import java.security.MessageDigest
import java.security.SecureRandom

private const val VERIFIER_BYTES = 32

object PhonePkce : PkceMaker {
    override fun next(): PkcePair {
        val bytes = ByteArray(VERIFIER_BYTES)
        SecureRandom().nextBytes(bytes)
        val verifier = base64Url(bytes)
        return PkcePair(verifier = verifier, challenge = challengeOf(verifier))
    }
}

private fun challengeOf(verifier: String): String = base64Url(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray()))

private fun base64Url(bytes: ByteArray): String = Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
