package com.uniquehavenhomes.welcometv

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private val retryHandler = Handler(Looper.getMainLooper())
    private var menuHoldCount = 0

    companion object {
        const val PREFS_NAME = "tuhh_tv_prefs"
        const val KEY_ROOM_CODE = "room_code"
        const val KEY_BOOT_LAUNCH = "auto_launch_boot"
        const val KEY_HOST_PIN = "host_pin"
        const val DEFAULT_HOST_PIN = "5554"
        const val BASE_TV_URL = "https://uniquehavenhomesstay.com/tv.html"

        fun buildTargetUrl(context: Context, screensaverMode: Boolean = false): String {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val room = (prefs.getString(KEY_ROOM_CODE, "") ?: "").trim()
            val uriBuilder = Uri.parse(BASE_TV_URL).buildUpon()
            if (room.isNotEmpty()) {
                uriBuilder.appendQueryParameter("room", room)
            }
            if (screensaverMode) {
                uriBuilder.appendQueryParameter("screensaver", "1")
            }
            return uriBuilder.build().toString()
        }
    }

    inner class TvJsBridge {
        @JavascriptInterface
        fun saveRoomId(roomId: String, pin: String) {
            val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val expectedPin = prefs.getString(KEY_HOST_PIN, DEFAULT_HOST_PIN) ?: DEFAULT_HOST_PIN
            if (pin.trim() != expectedPin) return
            val clean = roomId.trim()
            prefs.edit().putString(KEY_ROOM_CODE, clean).apply()
        }

        @JavascriptInterface
        fun openSetupMenu() {
            runOnUiThread { promptStaffPinForConfig() }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this)
        webView.setBackgroundColor(Color.parseColor("#1F0A10"))
        val ws = webView.settings
        ws.javaScriptEnabled = true
        ws.domStorageEnabled = true
        ws.databaseEnabled = true
        ws.mediaPlaybackRequiresUserGesture = false
        ws.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        ws.cacheMode = WebSettings.LOAD_DEFAULT
        ws.useWideViewPort = true
        ws.loadWithOverviewMode = true

        webView.addJavascriptInterface(TvJsBridge(), "AndroidTVBridge")
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                return !url.startsWith("https://uniquehavenhomesstay.com/")
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    retryHandler.removeCallbacksAndMessages(null)
                    retryHandler.postDelayed({
                        if (!isFinishing) {
                            webView.loadUrl(buildTargetUrl(this@MainActivity, false))
                        }
                    }, 6000)
                }
            }
        }

        setContentView(webView)
        enableImmersiveFullscreen()
        webView.loadUrl(buildTargetUrl(this, false))
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enableImmersiveFullscreen()
    }

    @Suppress("DEPRECATION")
    private fun enableImmersiveFullscreen() {
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        )
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            if (event.keyCode == KeyEvent.KEYCODE_MENU || event.keyCode == KeyEvent.KEYCODE_INFO) {
                promptStaffPinForConfig()
                return true
            }
            if (event.keyCode == KeyEvent.KEYCODE_DPAD_CENTER && event.repeatCount > 5) {
                promptStaffPinForConfig()
                return true
            }
            when (event.keyCode) {
                KeyEvent.KEYCODE_DPAD_RIGHT -> {
                    webView.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));", null)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_LEFT -> {
                    webView.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));", null)
                    return true
                }
                KeyEvent.KEYCODE_BACK -> {
                    menuHoldCount++
                    if (menuHoldCount >= 5) {
                        menuHoldCount = 0
                        promptStaffPinForConfig()
                        return true
                    }
                    webView.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Backspace'}));", null)
                    return true
                }
                else -> {
                    menuHoldCount = 0
                    webView.evaluateJavascript("window.TUHHWelcomeTV?.wake?.();", null)
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun promptStaffPinForConfig() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val expectedPin = prefs.getString(KEY_HOST_PIN, DEFAULT_HOST_PIN) ?: DEFAULT_HOST_PIN
        val pinInput = EditText(this).apply {
            setHint("Enter 4-digit Staff PIN (Managed via CRM)")
            inputType = android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_VARIATION_PASSWORD
            isSingleLine = true
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 24, 48, 8)
            addView(pinInput)
        }
        AlertDialog.Builder(this)
            .setTitle("TUHH Host Settings Locked")
            .setMessage("Guests cannot modify TV settings. Enter Staff PIN to open device setup (all other display settings are controlled from CRM Welcome TV Studio):")
            .setView(box)
            .setPositiveButton("Unlock") { _, _ ->
                if (pinInput.text.toString().trim() == expectedPin) {
                    showTvConfigDialog()
                }
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showTvConfigDialog() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val currentRoom = prefs.getString(KEY_ROOM_CODE, "") ?: ""
        val currentBoot = prefs.getBoolean(KEY_BOOT_LAUNCH, true)

        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 32, 48, 16)
        }

        val helperLabel = TextView(this).apply {
            text = "Enter Residence Code (e.g. GOM-501, VIL-105) or leave empty to pair using 6-character code from CRM Welcome TV Studio."
            textSize = 14f
        }
        val roomInput = EditText(this).apply {
            setText(currentRoom)
            setHint("GOM-501 (Optional)")
            isSingleLine = true
        }
        val bootCb = CheckBox(this).apply {
            text = "Auto-launch Welcome Screen when TV powers ON"
            isChecked = currentBoot
        }

        layout.addView(helperLabel)
        layout.addView(roomInput)
        layout.addView(bootCb)

        AlertDialog.Builder(this)
            .setTitle("TUHH Welcome TV Setup")
            .setView(layout)
            .setPositiveButton("Save & Reload") { _, _ ->
                prefs.edit()
                    .putString(KEY_ROOM_CODE, roomInput.text.toString().trim().uppercase())
                    .putBoolean(KEY_BOOT_LAUNCH, bootCb.isChecked)
                    .apply()
                webView.loadUrl(buildTargetUrl(this, false))
            }
            .setNeutralButton("Lock Screen Mode") { _, _ ->
                prefs.edit()
                    .putString(KEY_ROOM_CODE, roomInput.text.toString().trim().uppercase())
                    .putBoolean(KEY_BOOT_LAUNCH, bootCb.isChecked)
                    .apply()
                webView.loadUrl(buildTargetUrl(this, true))
            }
            .setNegativeButton("TV Settings") { _, _ ->
                startActivity(android.content.Intent(android.provider.Settings.ACTION_SETTINGS))
            }
            .show()
    }

    override fun onDestroy() {
        retryHandler.removeCallbacksAndMessages(null)
        webView.destroy()
        super.onDestroy()
    }
}
