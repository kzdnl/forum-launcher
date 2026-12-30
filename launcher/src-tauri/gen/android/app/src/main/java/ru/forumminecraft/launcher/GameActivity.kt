package ru.forumminecraft.launcher

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.ServiceConnection
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.SurfaceTexture
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import com.movtery.zalithlauncher.bridge.LoggerBridge
import com.movtery.zalithlauncher.bridge.ZLBridge
import org.json.JSONObject
import org.lwjgl.glfw.CallbackBridge
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class GameActivity : Activity(), SurfaceHolder.Callback {
    private lateinit var plan: File
    private lateinit var runtime: GameRuntime
    private var started = false
    private var attached = false
    private var sdl: SdlGame? = null
    private val isGrabbed get() = sdl?.grabbed() ?: CallbackBridge.grabbed
    private var mouseX = 0f
    private var mouseY = 0f
    private var windowWidth = 0
    private var windowHeight = 0
    private lateinit var scene: FrameLayout
    private lateinit var surface: SurfaceView
    private lateinit var controls: TouchControls
    private lateinit var keyboard: GameKeyboard
    private var front = true
    private val link = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName, service: IBinder) = Unit
        override fun onServiceDisconnected(name: ComponentName) = Unit
    }

    /** What the on-screen controls and a game controller reach: the patched GLFW or SDL3. */
    private val input = object : GameInput {
        override val attached get() = this@GameActivity.attached
        override val grabbed get() = isGrabbed
        override fun key(glfw: Int, down: Boolean) { if (attached) sendKey(glfw, if (down) 1 else 0) }
        override fun button(index: Int, down: Boolean) { if (attached) sendButton(index, if (down) 1 else 0) }
        override fun look(dx: Float, dy: Float) {
            if (!attached) return
            val modern = sdl
            if (modern != null) modern.cursor(dx, dy, true)
            else {
                mouseX += dx
                mouseY += dy
                CallbackBridge.nativeSendCursorPos(mouseX, mouseY)
            }
        }
        override fun point(x: Float, y: Float) {
            if (!attached) return
            // The finger moves over the screen, the cursor over the picture stretched on it.
            mouseX = x * windowWidth / surface.width
            mouseY = y * windowHeight / surface.height
            sdl?.cursor(mouseX, mouseY, false) ?: CallbackBridge.nativeSendCursorPos(mouseX, mouseY)
        }
        override fun scroll(dy: Float) {
            if (attached) sdl?.scroll(dy) ?: CallbackBridge.nativeSendScroll(0.0, dy.toDouble())
        }
        override fun type() { if (attached) keyboard.ask() }
        override fun tapped(x: Float, y: Float) = keyboard.tapped(x / surface.width, y / surface.height)
        override fun act(id: String, down: Boolean) = keyboard.act(id, down)
        override fun pinned() = keyboard.pins()
    }

    /** What the keyboard of the phone does to the game. */
    private val typed = object : GameKeyboard.Pad {
        override val grabbed get() = isGrabbed
        override fun press(glfw: Int) { if (attached) pressKey(glfw) }
        override fun letters(text: String) {
            if (!attached) return
            val modern = sdl
            if (modern != null) modern.letters(text)
            else text.forEach { CallbackBridge.nativeSendChar(it) }
        }
        override fun typing(on: Boolean) = controls.typing(on)
        override fun lift(by: Float) { surface.translationY = -by }
        override fun own(on: Boolean) = controls.own(on)
        override fun picture(percent: Int) {
            this@GameActivity.percent = if (percent in 30..100) percent else usual
            fit()
        }
        override val screen get() = surface.width to surface.height
        override fun acts(all: List<ClientAct>) = controls.acts(all)
        override fun pin(id: String, on: Boolean) = controls.pin(id, on)
        override val pins get() = controls.pins
    }

    companion object {
        @JvmStatic fun onGameExit(code: Int, signal: Boolean) {
            val game = CallbackBridge.activity ?: return
            val sent = CountDownLatch(1)
            game.runOnUiThread {
                game.complete(if (code == 0 && !signal) null else "Minecraft завершился с кодом $code")
                sent.countDown()
            }
            sent.await(2, TimeUnit.SECONDS)
        }
    }

    override fun onCreate(state: Bundle?) {
        Faults.watch(applicationContext)
        super.onCreate(state)
        Tongue.open(this)
        bindService(Intent(this, LauncherLink::class.java), link, BIND_AUTO_CREATE)
        bindService(Intent(this, GameLink::class.java), link, BIND_AUTO_CREATE)
        // Android has closed the game behind other apps and makes its window anew without it. The
        // launcher knows what has happened, and there the player starts the game again.
        if (state != null) return leave()
        try {
            plan = GameRuntime.privatePlan(this, intent.getStringExtra(GameLink.PLAN) ?: error("Профиль не выбран"))
            GameLink.opened(plan.path)
            val session = JSONObject(plan.readText())
            usual = session.optInt("picture")
            percent = usual
            full = session.optBoolean("full")
            runtime = GameRuntime(this, session.getInt("major"))
            runtime.environment()
            CallbackBridge.activity = this
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            scene = FrameLayout(this)
            scene.setBackgroundColor(Color.BLACK)
            if (GameRuntime.usesSdl(session)) sdl = SdlGame(this, scene, runtime.sdlLibrary)
            surface = SurfaceView(this)
            surface.contentDescription = "Minecraft Java Edition"
            surface.holder.addCallback(this)
            surface.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> fit() }
            surface.setOnTouchListener { _, event -> controls.surfaceTouch(event) }
            scene.addView(surface, FrameLayout.LayoutParams(-1, -1))
            controls = TouchControls(this, scene, input, File(plan.parentFile, ".minecraft"))
            controls.build()
            keyboard = GameKeyboard(this, scene, typed)
            org.tessera.mobile.SdlBridge.setTextInput { wanted -> runOnUiThread { keyboard.wanted(wanted) } }
            // The keyboard lies over the game: the picture must not be squeezed above it.
            if (Build.VERSION.SDK_INT >= 30) {
                window.setDecorFitsSystemWindows(false)
                window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            } else window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
            showGameControls(false)
            setContentView(scene)
            // Android 16 no longer sends Back as a key: left alone, it closes the game with an unsaved world.
            if (Build.VERSION.SDK_INT >= 36) onBackInvokedDispatcher
                .registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { if (keyboard.open) keyboard.close() else if (!controls.back() && attached) pressKey(256) }
            startCooling()
        } catch (e: Exception) { complete(e.message ?: "Не удалось открыть игровой профиль") }
    }

    // Cooling. A game drawn at 120 frames a second on a fast screen heats the phone for
    // little gain, so the screen runs at 60 Hz, and at its slowest rate from 30 Hz while
    // Android reports the phone too hot or the battery saver is on. Where the phone offers
    // it, the sustained mode trades peak clocks for speed it can keep without throttling.
    // The player may ask for all of it in the launcher, and has it until the phone overheats.
    private var hot = false
    private var full = false
    private var thermal: Any? = null
    private val limit by lazy {
        Frames.limit(runCatching { File(plan.parentFile, ".minecraft/options.txt").readText() }.getOrDefault(""))
    }

    // The picture: its size in percent of the screen as the player chose it, 0 for the
    // launcher's choice, and the size last asked of the screen. The game may ask for another percent.
    private var usual = 0
    private var percent = 0
    private var picture = 0 to 0

    /** Asks the screen for a picture of the size this moment calls for; surfaceChanged hears of it. */
    private fun fit(): Boolean {
        val view = surface.width to surface.height
        if (view.first <= 0 || view.second <= 0) return false
        val size = Frames.picture(view.first, view.second, percent, resources.configuration.smallestScreenWidthDp < 600, hot)
        if (size == picture) return false
        picture = size
        if (size == view) surface.holder.setSizeFromLayout() else surface.holder.setFixedSize(size.first, size.second)
        return true
    }

    private fun startCooling() {
        val power = getSystemService(POWER_SERVICE) as PowerManager
        pace()
        if (Build.VERSION.SDK_INT >= 29) {
            val listener = PowerManager.OnThermalStatusChangedListener { status ->
                val next = when {
                    status >= PowerManager.THERMAL_STATUS_SEVERE -> true
                    status <= PowerManager.THERMAL_STATUS_LIGHT -> false
                    else -> hot
                }
                if (next != hot && !isFinishing) {
                    hot = next
                    val eased = pace() or fit()
                    if (hot) Toast.makeText(this, said(
                        if (eased) "Телефон сильно нагрелся. Снижаем нагрузку, пока он не остынет. Поможет и меньшая дальность прорисовки."
                        else "Телефон сильно нагрелся. Поможет меньшая дальность прорисовки."), Toast.LENGTH_LONG).show()
                }
            }
            power.addThermalStatusListener(mainExecutor, listener)
            thermal = listener
        }
    }

    private fun stopCooling() {
        if (Build.VERSION.SDK_INT < 29) return
        val listener = thermal as? PowerManager.OnThermalStatusChangedListener ?: return
        (getSystemService(POWER_SERVICE) as PowerManager).removeThermalStatusListener(listener)
        thermal = null
    }

    /** Sets the screen's rate, at its own resolution, and the processor's mode for this moment. */
    private fun pace(): Boolean {
        val power = getSystemService(POWER_SERVICE) as PowerManager
        val spare = hot || power.isPowerSaveMode
        if (power.isSustainedPerformanceModeSupported) window.setSustainedPerformanceMode(spare || !full)
        @Suppress("DEPRECATION")
        val display = windowManager.defaultDisplay ?: return false
        val now = display.mode
        val modes = display.supportedModes.filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }
        val rate = Frames.rate(modes.map { it.refreshRate }, full, spare, limit) ?: return false
        val mode = modes.first { it.refreshRate == rate }
        if (window.attributes.preferredDisplayModeId == mode.modeId) return false
        window.attributes = window.attributes.also { it.preferredDisplayModeId = mode.modeId }
        return true
    }

    private var shownInWorld = false

    fun showGameControls(inWorld: Boolean) {
        if (!::controls.isInitialized) return
        // Minecraft centres the cursor when it takes the mouse; the camera starts from there.
        if (inWorld && !shownInWorld && windowWidth > 0) {
            mouseX = windowWidth / 2f
            mouseY = windowHeight / 2f
        }
        shownInWorld = inWorld
        controls.show(inWorld)
    }

    private fun pressKey(key: Int) {
        sendKey(key, 1)
        sendKey(key, 0)
    }

    /** Shift, Ctrl and Alt that are down, on the screen or on a keyboard. */
    private var held = 0

    private fun sendKey(key: Int, action: Int, scan: Int = 0) {
        sdl?.let { it.key(key, action != 0); return }
        held = ControlMath.held(held, key, action != 0)
        CallbackBridge.nativeSendKey(key, scan, action, held)
    }

    private fun sendButton(button: Int, action: Int) {
        sdl?.let { it.button(button, action != 0); return }
        CallbackBridge.nativeSendMouseButton(button, action, held)
    }


    /**
     * What the game draws on while the player is in another app. The engine keeps the bare address of its
     * window: a game that opened its own while Android had taken the screen's away fell with the launcher.
     * Nobody looks at this one, and a new frame takes the place of the last.
     */
    private var aside: Pair<SurfaceTexture, Surface>? = null

    private fun stepAside() {
        val made = aside ?: SurfaceTexture(false).let { it to Surface(it) }.also { aside = it }
        made.first.setDefaultBufferSize(maxOf(windowWidth, 1), maxOf(windowHeight, 1))
        ZLBridge.setupBridgeWindow(made.second)
    }

    override fun surfaceCreated(holder: SurfaceHolder) {
        try {
            if (sdl == null) {
                if (aside != null) ZLBridge.releaseBridgeWindow()
                ZLBridge.setupBridgeWindow(holder.surface)
            }
            attached = true
        } catch (e: LinkageError) { complete("Не удалось загрузить игровой движок: ${e.message}") }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        if (!attached || width <= 0 || height <= 0) return
        fit()
        windowWidth = width
        windowHeight = height
        controls.resize(surface.width, surface.height, width, height)
        val modern = sdl
        if (modern == null) CallbackBridge.nativeSendScreenSize(width, height)
        else try {
            modern.attach(holder, width, height)
            controls.raise()
        } catch (t: Throwable) { complete(t.message ?: "Не удалось открыть окно SDL3"); return }
        if (started) return
        if (modern != null) scene.post(object : Runnable {
            override fun run() {
                if (isFinishing || isDestroyed) return
                if (isGrabbed != shownInWorld) showGameControls(isGrabbed)
                scene.postDelayed(this, 200)
            }
        })
        started = true
        val size = picture
        Thread({
            val log = File(plan.parent, "game-latest.log")
            try {
                log.writeText("")
                ZLBridge.setupExitMethod(applicationContext)
                LoggerBridge.start(log.path)
                ZLBridge.initializeGameExitHook()
                val code = runtime.launch(plan, size.first, size.second, keyboard.flag)
                onGameExit(code, false)
            } catch (t: Throwable) {
                log.appendText("\n" + t.stackTraceToString())
                runOnUiThread { complete(t.message ?: "Ошибка Minecraft") }
            }
        }, "Minecraft Java").start()
        watchLoading(File(plan.parent, "game-latest.log"))
        Faults.guard { !isDestroyed }
    }

    /**
     * Forge that could not load a mod stops at a list of errors with no way on, and a phone has not even
     * a cross to shut it. The launcher takes the game down, and says there what to do.
     */
    private fun watchLoading(log: File) = Thread({
        var from = 0L
        var rest = ""
        val until = SystemClock.elapsedRealtime() + 30 * 60_000
        while (!isFinishing && SystemClock.elapsedRealtime() < until) {
            Thread.sleep(2000)
            val text = runCatching {
                java.io.RandomAccessFile(log, "r").use {
                    if (it.length() < from) from = 0
                    it.seek(from)
                    val bytes = ByteArray((it.length() - from).coerceIn(0, 1 shl 20).toInt())
                    it.readFully(bytes)
                    from += bytes.size
                    String(bytes)
                }
            }.getOrDefault("")
            if (text.isEmpty()) continue
            if (GameEnd.halted(rest + text)) {
                Thread.sleep(2000)
                runOnUiThread { complete("Загрузчик не смог загрузить один из модов") }
                break
            }
            rest = text.takeLast(1024)
        }
    }, "Loading watch").apply { isDaemon = true }.start()

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        if (attached) {
            val modern = sdl
            if (modern == null) {
                CallbackBridge.nativeResetInputState()
                ZLBridge.releaseBridgeWindow()
                stepAside()
            } else modern.detach()
            attached = false
        }
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (!attached || (event.action != KeyEvent.ACTION_DOWN && event.action != KeyEvent.ACTION_UP))
            return super.dispatchKeyEvent(event)
        if (::controls.isInitialized) {
            if (controls.asks && event.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event)
            if (controls.gamepadKey(event)) return true
            if (event.keyCode == KeyEvent.KEYCODE_BACK && controls.covers && !keyboard.open) {
                if (event.action == KeyEvent.ACTION_UP) controls.back()
                return true
            }
        }
        if (::keyboard.isInitialized && keyboard.open) {
            // The line of the keyboard hears its own keys.
            if (event.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event)
            if (event.action == KeyEvent.ACTION_UP) keyboard.close()
            return true
        }
        sdl?.let {
            it.press(if (event.keyCode == KeyEvent.KEYCODE_BACK) KeyEvent.KEYCODE_ESCAPE else event.keyCode, event.action == KeyEvent.ACTION_DOWN)
            return true
        }
        val key = ControlMath.glfw(event.keyCode) ?: return super.dispatchKeyEvent(event)
        sendKey(key, if (event.action == KeyEvent.ACTION_DOWN) 1 else 0, event.scanCode)
        if (event.action == KeyEvent.ACTION_DOWN && event.unicodeChar >= 32) CallbackBridge.nativeSendChar(event.unicodeChar.toChar())
        return true
    }

    override fun onGenericMotionEvent(event: MotionEvent): Boolean {
        if (attached && ::controls.isInitialized && controls.gamepadMotion(event)) return true
        return super.onGenericMotionEvent(event)
    }

    // A keyboard was joined to the phone or taken away: the client then speaks of keys or of buttons.
    override fun onConfigurationChanged(now: Configuration) {
        super.onConfigurationChanged(now)
        if (::keyboard.isInitialized) keyboard.pins()
    }

    override fun onWindowFocusChanged(focus: Boolean) {
        super.onWindowFocusChanged(focus)
        if (focus) GameMusic.back()
    }

    override fun onResume() {
        super.onResume()
        front = true
        GameLink.show()
    }

    // A game left for another app pauses, as it does when its window loses focus on a computer.
    override fun onPause() {
        front = false
        if (::keyboard.isInitialized) keyboard.close()
        if (attached && isGrabbed) pressKey(256)
        if (::controls.isInitialized) controls.releaseAll()
        if (!isFinishing) GameLink.hide()
        super.onPause()
    }

    private fun complete(error: String?) {
        if (isFinishing) return
        GameLink.over(error)
        leave()
    }

    /** The launcher takes the place of the game on the screen, unless the player is in another app. */
    private fun leave() {
        if (front) startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finishAndRemoveTask()
        // Android may put off the end of a window that is out of sight; the next game needs a new process.
        end(2_500)
    }

    private fun end(delay: Long) {
        android.os.Handler(mainLooper).postDelayed({ Process.killProcess(Process.myPid()) }, delay)
    }

    override fun onDestroy() {
        // The player has swiped the game away.
        if (isFinishing) GameLink.over(null)
        stopCooling()
        unbindService(link)
        CallbackBridge.activity = null
        super.onDestroy()
        if (isFinishing) end(250)
    }
}
