package ru.forumminecraft.launcher

import android.app.Activity
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.ViewGroup
import org.libsdl.app.SDLActivity
import org.lwjgl.glfw.CallbackBridge
import org.tessera.mobile.SdlBridge
import java.io.File
import java.util.concurrent.Executors

/** Minecraft 26.3 changed its window and input backend from GLFW to SDL3. */
class SdlGame(private val activity: Activity, private val scene: ViewGroup, private val library: File) {
    private var initialized = false
    private var pointerButtons = 0
    private var lastX = 0f
    private var lastY = 0f

    /**
     * SDL shows a frame under the lock that every touch and key waits for. While the phone drew one for seconds,
     * the thread of the screen stood with them, and Android closed the launcher as not answering. SDL hears
     * what the player does from this thread, in the order it was done.
     */
    private val line = Executors.newSingleThreadExecutor { Thread(it, "Game input").apply { isDaemon = true } }

    fun attach(holder: SurfaceHolder, width: Int, height: Int) {
        if (!initialized) {
            // SDL and LWJGL must resolve OpenGL entry points from the same renderer.
            val gl = File(activity.applicationInfo.nativeLibraryDir, "libmobileglues.so").path
            android.system.Os.setenv("SDL_EGL_LIBRARY", gl, true)
            android.system.Os.setenv("SDL_OPENGL_LIBRARY", gl, true)
            android.system.Os.setenv("SDL_OPENGL_FORCE_SRGB_FRAMEBUFFER", "0", true)
            System.loadLibrary("tessera_bridge")
            // Android 17 refuses a library the app could still change.
            library.setReadOnly()
            System.load(library.path)
        }
        CallbackBridge.windowWidth = width
        CallbackBridge.windowHeight = height
        SdlBridge.prepareSurface(activity, holder.surface, scene, activity)
        SdlBridge.setupJNI()
        val view = SDLActivity.getSDLSurface()
        if (!initialized) view.surfaceCreated(holder)
        SdlBridge.setSdlEnabled(true)
        view.surfaceChanged()
        view.nativeResize(width, height)
        initialized = true
    }

    fun detach() { if (initialized) SdlBridge.surfaceDestroyed() }
    fun grabbed() = initialized && CallbackBridge.nativeIsGrabbing()

    fun key(glfw: Int, down: Boolean) { ControlMath.android(glfw)?.let { press(it, down) } }

    /** A key by the number Android knows it by. */
    fun press(android: Int, down: Boolean) = line.execute {
        if (down) SDLActivity.onNativeKeyDown(android) else SDLActivity.onNativeKeyUp(android)
    }

    fun letters(text: String) = line.execute { SDLActivity.commitTextInput(text) }

    fun cursor(x: Float, y: Float, relative: Boolean) {
        if (!relative) { lastX = x; lastY = y }
        mouse(pointerButtons, MotionEvent.ACTION_MOVE, x, y, relative)
    }

    /** A wheel turn: positive scrolls up, as a mouse wheel turned away from the player. */
    fun scroll(dy: Float) = mouse(0, MotionEvent.ACTION_SCROLL, 0f, dy)

    fun button(index: Int, down: Boolean) {
        val bit = if (index == 0) MotionEvent.BUTTON_PRIMARY else MotionEvent.BUTTON_SECONDARY
        pointerButtons = if (down) pointerButtons or bit else pointerButtons and bit.inv()
        mouse(pointerButtons, if (down) MotionEvent.ACTION_DOWN else MotionEvent.ACTION_UP, lastX, lastY)
    }

    private fun mouse(buttons: Int, action: Int, x: Float, y: Float, relative: Boolean = false) =
        line.execute { SDLActivity.onNativeMouse(buttons, action, x, y, relative) }
}
