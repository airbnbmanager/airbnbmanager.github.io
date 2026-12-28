package com.uniquehavenhomes.welcometv

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.service.dreams.DreamService
import android.view.KeyEvent
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class WelcomeDreamService : DreamService() {

    private var dreamWebView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = true
        isFullscreen = true
        isScreenBright = true

        val wv = WebView(this)
        wv.setBackgroundColor(Color.parseColor("#0D0407"))
        val ws = wv.settings
        ws.javaScriptEnabled = true
        ws.domStorageEnabled = true
        ws.databaseEnabled = true
        ws.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        ws.cacheMode = WebSettings.LOAD_DEFAULT
        ws.useWideViewPort = true
        ws.loadWithOverviewMode = true
        wv.webViewClient = WebViewClient()

        setContentView(wv)
        dreamWebView = wv
        wv.loadUrl(MainActivity.buildTargetUrl(this, screensaverMode = true))
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        dreamWebView?.onResume()
    }

    override fun onDreamingStopped() {
        dreamWebView?.onPause()
        super.onDreamingStopped()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            if (event.keyCode == KeyEvent.KEYCODE_DPAD_CENTER || event.keyCode == KeyEvent.KEYCODE_ENTER) {
                val launch = Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(launch)
                finish()
                return true
            }
            finish()
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onDetachedFromWindow() {
        dreamWebView?.destroy()
        dreamWebView = null
        super.onDetachedFromWindow()
    }
}
