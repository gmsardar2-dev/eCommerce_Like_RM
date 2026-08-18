package com.pageandpine.shop

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import java.net.URI

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private var filePickerCallback: ValueCallback<Array<Uri>>? = null

    private val filePicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        filePickerCallback?.onReceiveValue(uris.takeIf { it.isNotEmpty() }?.toTypedArray())
        filePickerCallback = null
    }

    private val storeUri: Uri by lazy { Uri.parse(BuildConfig.STORE_URL) }
    private val trustedHosts: Set<String> by lazy {
        setOfNotNull(storeUri.host, storeUri.host?.let { "www.$it" })
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        webView = findViewById(R.id.storeWebView)
        swipeRefresh = findViewById(R.id.swipeRefresh)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = true
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            WebSettingsCompat.setSafeBrowsingEnabled(webView.settings, true)
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webView.webViewClient = StoreWebViewClient()
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?,
            ): Boolean {
                filePickerCallback?.onReceiveValue(null)
                filePickerCallback = filePathCallback
                val mimeTypes = fileChooserParams?.acceptTypes?.filter { it.isNotBlank() }?.toTypedArray()
                filePicker.launch(if (mimeTypes.isNullOrEmpty()) arrayOf("image/*") else mimeTypes)
                return true
            }
        }
        swipeRefresh.setColorSchemeResources(R.color.pine)
        swipeRefresh.setOnRefreshListener { webView.reload() }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
        webView.loadUrl(BuildConfig.STORE_URL)
    }

    override fun onDestroy() {
        filePickerCallback?.onReceiveValue(null)
        filePickerCallback = null
        webView.destroy()
        super.onDestroy()
    }

    private fun isTrusted(uri: Uri): Boolean = uri.scheme == "https" && uri.host in trustedHosts

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: ActivityNotFoundException) {
            // The user can still navigate back to the store if no compatible external app exists.
        }
    }

    private inner class StoreWebViewClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val target = request.url
            return if (isTrusted(target)) false else {
                openExternal(target)
                true
            }
        }

        override fun onPageFinished(view: WebView, url: String) {
            swipeRefresh.isRefreshing = false
            super.onPageFinished(view, url)
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) {
                swipeRefresh.isRefreshing = false
                view.loadDataWithBaseURL(
                    BuildConfig.STORE_URL,
                    "<html><body style='font-family:sans-serif;background:#FCF8EF;color:#1D4036;padding:44px'><h2>Page &amp; Pine is temporarily unavailable</h2><p>Check your connection and pull down to try again.</p></body></html>",
                    "text/html",
                    "UTF-8",
                    null,
                )
            }
            super.onReceivedError(view, request, error)
        }
    }
}
