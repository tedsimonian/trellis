package app.trellis.android.garden

import android.content.Context
import app.trellis.EmailProofStore
import app.trellis.EmailPurpose
import app.trellis.PkcePair

private const val PROOF_PREFS = "trellis.email-proofs"

class AndroidEmailProofs(
    context: Context,
) : EmailProofStore {
    private val prefs = securePrefs(context, PROOF_PREFS)

    override fun read(purpose: EmailPurpose): PkcePair? {
        val verifier = prefs.getString(verifierKey(purpose), null) ?: return null
        val challenge = prefs.getString(challengeKey(purpose), null) ?: return null
        return PkcePair(verifier, challenge)
    }

    override fun write(
        purpose: EmailPurpose,
        proof: PkcePair,
    ) {
        prefs
            .edit()
            .putString(verifierKey(purpose), proof.verifier)
            .putString(challengeKey(purpose), proof.challenge)
            .apply()
    }

    override fun clear(purpose: EmailPurpose) {
        prefs
            .edit()
            .remove(verifierKey(purpose))
            .remove(challengeKey(purpose))
            .apply()
    }
}

private fun verifierKey(purpose: EmailPurpose): String = "${purpose.name}.verifier"

private fun challengeKey(purpose: EmailPurpose): String = "${purpose.name}.challenge"
