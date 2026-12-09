package com.exampleapp

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.uimanager.ViewManager

/**
 * Background listening (1.0.3): React Native pauses JavaScript timers while the app is not on screen, so after "Hey DaVoice" in
 * the background the request was heard but never sent (the end-of-speech timer never fired). While a headless JS task runs,
 * React Native keeps the timers going and HeadlessJsTaskService holds a CPU wake lock. The task ("DaVoiceKeepAlive",
 * src/wakeword/keepAlive.ts) is started when the app leaves the screen and ends when it comes back. The wake word library's
 * microphone foreground service keeps the process and the microphone alive.
 */
class KeepAliveService : HeadlessJsTaskService() {
  // The user swiped the app away from Recents: close it for real (microphone, wake word, notification), not keep listening.
  override fun onTaskRemoved(rootIntent: Intent?) {
    super.onTaskRemoved(rootIntent)
    // stopped first: a service still started when its process ends is restarted by Android as a crashed one (2026-12-09 S20: the
    // process came back 18 s after the swipe, running this headless task in the background)
    stopSelf()
    android.os.Process.killProcess(android.os.Process.myPid())
  }

  // no timeout; allowed while the app is in the foreground too (it may come back before the task starts)
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig =
    HeadlessJsTaskConfig("DaVoiceKeepAlive", Arguments.createMap(), 0, true)
}

class KeepAliveModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "DaVoiceKeepAlive"

  @ReactMethod
  fun start(promise: Promise) {
    try {
      val context = reactApplicationContext
      context.startService(Intent(context, KeepAliveService::class.java))
      HeadlessJsTaskService.acquireWakeLockNow(context)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("keepAlive", e.message, e)
    }
  }
}

class KeepAlivePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(KeepAliveModule(reactContext))
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
