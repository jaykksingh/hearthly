package com.hearthly.app

import android.app.Activity
import android.content.Intent
import android.content.IntentSender
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException

/**
 * Google Identity Phone Number Hint. Resolves to the E.164 number, or null when the
 * user dismisses the sheet, no number is available or Play services is missing.
 * Rejects only on unexpected errors. Only one request may be in flight.
 */
class PhoneNumberHintModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var pending: Promise? = null

  private val listener: ActivityEventListener =
    object : BaseActivityEventListener() {
      override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
      ) {
        if (requestCode != REQUEST_CODE) return
        val promise = takePending() ?: return
        if (resultCode != Activity.RESULT_OK || data == null) {
          promise.resolve(null)
          return
        }
        try {
          val number = Identity.getSignInClient(activity).getPhoneNumberFromIntent(data)
          promise.resolve(number?.takeIf { it.isNotBlank() })
        } catch (e: ApiException) {
          promise.resolve(null)
        } catch (e: Exception) {
          promise.reject("E_PHONE_HINT", e.message, e)
        }
      }
    }

  init {
    reactContext.addActivityEventListener(listener)
  }

  override fun getName() = NAME

  override fun invalidate() {
    reactContext.removeActivityEventListener(listener)
    takePending()?.resolve(null)
    super.invalidate()
  }

  @Synchronized
  private fun takePending(): Promise? {
    val p = pending
    pending = null
    return p
  }

  @Synchronized
  private fun tryAcquire(promise: Promise): Boolean {
    if (pending != null) return false
    pending = promise
    return true
  }

  @ReactMethod
  fun requestPhoneNumberHint(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.resolve(null)
      return
    }
    if (!tryAcquire(promise)) {
      promise.reject("E_IN_PROGRESS", "A phone number hint request is already in progress")
      return
    }
    try {
      Identity.getSignInClient(activity)
        .getPhoneNumberHintIntent(GetPhoneNumberHintIntentRequest.builder().build())
        .addOnSuccessListener { result ->
          try {
            activity.startIntentSenderForResult(
              result.intentSender,
              REQUEST_CODE,
              null,
              0,
              0,
              0,
              null,
            )
          } catch (e: IntentSender.SendIntentException) {
            takePending()?.resolve(null)
          } catch (e: Exception) {
            takePending()?.reject("E_PHONE_HINT", e.message, e)
          }
        }
        .addOnFailureListener {
          // Play services missing/outdated, no SIM number, or API unavailable.
          takePending()?.resolve(null)
        }
    } catch (e: Exception) {
      takePending()?.reject("E_PHONE_HINT", e.message, e)
    }
  }

  companion object {
    const val NAME = "PhoneNumberHint"
    private const val REQUEST_CODE = 7391
  }
}
