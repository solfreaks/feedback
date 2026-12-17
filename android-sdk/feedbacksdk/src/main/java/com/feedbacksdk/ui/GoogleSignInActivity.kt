package com.feedbacksdk.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

/**
 * Transparent screen behind `FeedbackSDK.getGoogleSignInIntent()`. Credential Manager is a suspend
 * call, not an Intent; hosting it here keeps the SDK's launch-an-Intent sign-in API unchanged.
 */
internal class GoogleSignInActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val clientId = intent.getStringExtra(EXTRA_CLIENT_ID) ?: run { finish(); return }
        lifecycleScope.launch { signIn(clientId) }
    }

    private suspend fun signIn(clientId: String) {
        val data = Intent()
        var resultCode = RESULT_CANCELED
        try {
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(GetSignInWithGoogleOption.Builder(clientId).build())
                .build()
            val credential = CredentialManager.create(this).getCredential(this, request).credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                data.putExtra(EXTRA_ID_TOKEN, GoogleIdTokenCredential.createFrom(credential.data).idToken)
                resultCode = RESULT_OK
            } else {
                data.putExtra(EXTRA_ERROR, "Failed to get ID token")
            }
        } catch (e: CancellationException) {
            throw e // Activity is going away; a recreated one asks again.
        } catch (_: GetCredentialCancellationException) {
            data.putExtra(EXTRA_ERROR, "Sign-in cancelled")
        } catch (e: Exception) {
            data.putExtra(EXTRA_ERROR, e.message ?: "Google sign-in failed")
        }
        setResult(resultCode, data)
        finish()
    }

    companion object {
        const val EXTRA_CLIENT_ID = "com.feedbacksdk.extra.CLIENT_ID"
        const val EXTRA_ID_TOKEN = "com.feedbacksdk.extra.ID_TOKEN"
        const val EXTRA_ERROR = "com.feedbacksdk.extra.ERROR"
    }
}
