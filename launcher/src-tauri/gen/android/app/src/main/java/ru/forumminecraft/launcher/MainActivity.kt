package ru.forumminecraft.launcher

import android.content.Intent
import android.os.Bundle
import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  companion object {
    /** A game is open, over this activity or behind it. */
    var playing = false
    /** The page saves a film: it goes on when the player looks into another app. */
    var filming = false
  }

  private external fun initCertificates()
  private var page: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT))
    Faults.watch(applicationContext)
    super.onCreate(savedInstanceState)
    val content = findViewById<View>(android.R.id.content)
    content.setBackgroundColor(Color.rgb(20, 28, 22))
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val space = insets.getInsets(WindowInsetsCompat.Type.systemBars() or
              WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
      view.setPadding(space.left, space.top, space.right, space.bottom)
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)
    initCertificates()
  }

  // The icon brings back what the player has left, and that is the game while there is one. A
  // link, the notification of a download or the card among the recent apps open the launcher.
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    if (intent.action == Intent.ACTION_MAIN) Game.front()
  }

  // The line to friends, their voices and worlds live in the page, and Chromium freezes a page
  // that is out of sight after a minute. Under the game the page therefore counts as one in
  // sight: it is not paused, and it hears at once that the window it lost is there. Nothing is
  // drawn meanwhile, the page sees to that itself (app.js). The same holds for a film that is being saved.
  override fun onWebViewCreate(webView: WebView) {
    page = webView
    // It stands in the window after the page, so the window's news reaches it after the page.
    val watcher = object : View(this) {
      override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(visibility)
        if ((playing || filming) && visibility != VISIBLE) webView.dispatchWindowVisibilityChanged(VISIBLE)
      }
    }
    (window.decorView as ViewGroup).addView(watcher, 0, 0)
    // «Back» closes what is open in the page. With nothing to close the launcher goes behind
    // the other apps and is not ended: a download or a talk with friends goes on.
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        webView.evaluateJavascript("window.stepBack ? window.stepBack() : false") { closed ->
          if (closed != "true") moveTaskToBack(true)
        }
      }
    })
  }

  override fun onPause() {
    super.onPause()
    if (playing || filming) page?.onResume()
  }

  // The game needs the memory of what the page has drawn. Android asks for it back only from
  // apps it is about to freeze, and this one goes on.
  override fun onStop() {
    super.onStop()
    if (playing) {
      onTrimMemory(TRIM_MEMORY_BACKGROUND)
      application.onTrimMemory(TRIM_MEMORY_BACKGROUND)
    }
  }
}
