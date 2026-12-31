package ru.forumminecraft.launcher

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import androidx.core.graphics.PathParser
import java.io.File
import java.util.Locale
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sign

/** What the on-screen controls ask of the game. Keys are GLFW key codes. */
interface GameInput {
    val attached: Boolean
    val grabbed: Boolean
    fun key(glfw: Int, down: Boolean)
    fun button(index: Int, down: Boolean)
    fun look(dx: Float, dy: Float)
    fun point(x: Float, y: Float)
    fun scroll(dy: Float)
    /** Opens the keyboard, or puts it away. */
    fun type()
    /** A finger has pressed the picture of a menu here. */
    fun tapped(x: Float, y: Float)
    /** Presses something of mcDev Client by its name, or lets it go. */
    fun act(id: String, down: Boolean)
    /** The buttons of mcDev Client's things on the screen are others now. */
    fun pinned()
}

object Keys {
    const val SPACE = 32
    const val ESC = 256
    const val ENTER = 257
    const val TAB = 258
    const val BACKSPACE = 259
    const val DOWN = 264
    const val UP = 265
    const val W = 87
    const val A = 65
    const val S = 83
    const val D = 68
    const val E = 69
    const val F = 70
    const val Q = 81
    const val T = 84
    const val SHIFT = 340
    const val CTRL = 341
    // What mcDev Client listens to until the player chooses other keys in its settings.
    const val EMOTES = 66
    const val ZOOM = 67
    const val ANSWER = 72
    const val ISLAND = 74
    const val AGAIN = 75
    const val GRAFFITI = 78
    const val TALK = 86
    const val CLIENT = 344
    const val F1 = 290
    const val F3 = 292
    const val F5 = 294
    /** The hotbar's slot keys: 0 is «1». */
    fun slot(index: Int) = 49 + index
}

/** The arithmetic of the controls, kept apart from views so it can be checked on its own. */
object ControlMath {
    /** The game's code of a key on a keyboard joined to the phone; null for one the game does not know. */
    fun glfw(code: Int): Int? = when (code) {
        in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z -> 65 + code - KeyEvent.KEYCODE_A
        in KeyEvent.KEYCODE_0..KeyEvent.KEYCODE_9 -> 48 + code - KeyEvent.KEYCODE_0
        in KeyEvent.KEYCODE_F1..KeyEvent.KEYCODE_F12 -> Keys.F1 + code - KeyEvent.KEYCODE_F1
        in KeyEvent.KEYCODE_NUMPAD_0..KeyEvent.KEYCODE_NUMPAD_9 -> 320 + code - KeyEvent.KEYCODE_NUMPAD_0
        KeyEvent.KEYCODE_SPACE -> Keys.SPACE
        KeyEvent.KEYCODE_APOSTROPHE -> 39
        KeyEvent.KEYCODE_COMMA -> 44
        KeyEvent.KEYCODE_MINUS -> 45
        KeyEvent.KEYCODE_PERIOD -> 46
        KeyEvent.KEYCODE_SLASH -> 47
        KeyEvent.KEYCODE_SEMICOLON -> 59
        KeyEvent.KEYCODE_EQUALS -> 61
        KeyEvent.KEYCODE_LEFT_BRACKET -> 91
        KeyEvent.KEYCODE_BACKSLASH -> 92
        KeyEvent.KEYCODE_RIGHT_BRACKET -> 93
        KeyEvent.KEYCODE_GRAVE -> 96
        KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_ESCAPE -> Keys.ESC
        KeyEvent.KEYCODE_ENTER -> 257
        KeyEvent.KEYCODE_TAB -> Keys.TAB
        KeyEvent.KEYCODE_DEL -> 259
        KeyEvent.KEYCODE_INSERT -> 260
        KeyEvent.KEYCODE_FORWARD_DEL -> 261
        KeyEvent.KEYCODE_DPAD_RIGHT -> 262
        KeyEvent.KEYCODE_DPAD_LEFT -> 263
        KeyEvent.KEYCODE_DPAD_DOWN -> 264
        KeyEvent.KEYCODE_DPAD_UP -> 265
        KeyEvent.KEYCODE_PAGE_UP -> 266
        KeyEvent.KEYCODE_PAGE_DOWN -> 267
        KeyEvent.KEYCODE_MOVE_HOME -> 268
        KeyEvent.KEYCODE_MOVE_END -> 269
        KeyEvent.KEYCODE_CAPS_LOCK -> 280
        KeyEvent.KEYCODE_NUMPAD_DOT -> 330
        KeyEvent.KEYCODE_NUMPAD_DIVIDE -> 331
        KeyEvent.KEYCODE_NUMPAD_MULTIPLY -> 332
        KeyEvent.KEYCODE_NUMPAD_SUBTRACT -> 333
        KeyEvent.KEYCODE_NUMPAD_ADD -> 334
        KeyEvent.KEYCODE_NUMPAD_ENTER -> 335
        KeyEvent.KEYCODE_SHIFT_LEFT -> Keys.SHIFT
        KeyEvent.KEYCODE_CTRL_LEFT -> Keys.CTRL
        KeyEvent.KEYCODE_ALT_LEFT -> 342
        KeyEvent.KEYCODE_SHIFT_RIGHT -> Keys.CLIENT
        KeyEvent.KEYCODE_CTRL_RIGHT -> 345
        KeyEvent.KEYCODE_ALT_RIGHT -> 346
        else -> null
    }

    /** How far a button that stands here may go: all of it stays on the screen. */
    fun shift(at: Int, size: Int, by: Float, room: Int) = by.coerceIn((0 - at).toFloat(), maxOf(0, room - size).minus(at).toFloat())

    /** How many cells stand side by side in so many pixels. */
    fun inRow(room: Int, cell: Int) = (room / cell.coerceAtLeast(1)).coerceIn(1, 8)

    /**
     * Where the pointer stands on a wheel while the finger stays on its button: a thumb moves a little and the pointer
     * from the middle of the screen to a sector, or farther to the arrows beside the wheel, but never beyond them.
     */
    fun aim(dx: Float, dy: Float, density: Float, height: Int): Pair<Float, Float> {
        val far = hypot(dx, dy)
        if (far < 10 * density) return 0f to 0f
        val k = min(height * .27f / (52 * density), height * .47f / far)
        return dx * k to dy * k
    }

    /** A name on two lines where one would be too long: they part at the space that leaves them most alike. */
    fun lines(text: String): List<String> {
        if (text.length < 10) return listOf(text)
        val at = text.indices.filter { text[it] == ' ' }.minByOrNull { max(it, text.length - it - 1) } ?: return listOf(text)
        return listOf(text.substring(0, at), text.substring(at + 1))
    }

    fun meet(a: Area, b: Area) = a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

    private val androidKeys by lazy { (0..320).mapNotNull { code -> glfw(code)?.let { it to code } }.toMap() }

    /** The same the other way: SDL3 hears the keys by Android's codes. */
    fun android(glfw: Int): Int? = androidKeys[glfw]

    /**
     * Shift (1), Ctrl (2) and Alt (4) that are held after a key went down or up. Since 1.21.9 the game no longer
     * asks for the keys themselves: it believes what comes with a click, and without it a stack is not moved whole.
     */
    fun held(before: Int, glfw: Int, down: Boolean): Int {
        val bit = when (glfw) {
            340, 344 -> 1
            341, 345 -> 2
            342, 346 -> 4
            else -> return before
        }
        return if (down) before or bit else before and bit.inv()
    }

    /** Keys a stick pressed by (dx, dy) holds: eight 45° sectors and a dead zone of 35% of the radius. */
    fun stickKeys(dx: Float, dy: Float, radius: Float): Set<Int> {
        if (hypot(dx, dy) < radius * 0.35f) return emptySet()
        var angle = Math.toDegrees(atan2(-dy.toDouble(), dx.toDouble()))
        if (angle < 0) angle += 360.0
        return when (((angle + 22.5) / 45).toInt() % 8) {
            0 -> setOf(Keys.D)
            1 -> setOf(Keys.W, Keys.D)
            2 -> setOf(Keys.W)
            3 -> setOf(Keys.W, Keys.A)
            4 -> setOf(Keys.A)
            5 -> setOf(Keys.S, Keys.A)
            6 -> setOf(Keys.S)
            else -> setOf(Keys.S, Keys.D)
        }
    }

    /** Pushing the stick forward past its ring runs, as a double tap of W does. */
    fun sprinting(dx: Float, dy: Float, radius: Float) = -dy > radius * 1.25f && abs(dx) < -dy * 0.6f

    /** The game's GUI scale, as Minecraft works it out from the window and the «guiScale» option (0 is auto). */
    fun guiScale(width: Int, height: Int, setting: Int): Int {
        var i = 1
        while (i != setting && i < width && i < height && width / (i + 1) >= 320 && height / (i + 1) >= 240) i++
        return i
    }

    /** The hotbar's place on screen: 182×22 GUI pixels at the bottom centre. */
    data class Area(val left: Float, val top: Float, val width: Float, val height: Float)

    fun hotbar(width: Int, height: Int, setting: Int): Area {
        val scale = guiScale(width, height, setting)
        val w = 182f * scale
        val h = 22f * scale
        return Area((width - w) / 2f, height - h, w, h)
    }

    /** The slot under x on a hotbar of the given width. */
    fun slot(x: Float, width: Float) = (x / width * 9).toInt().coerceIn(0, 8)

    /** A number out of options.txt. */
    fun option(options: String, name: String) = options.lineSequence()
        .firstOrNull { it.startsWith("$name:") }?.substringAfter(':')?.trim()?.toIntOrNull()

    /** Whether mcDev Client is among the mods of the game, under its name or the one before 2.7.0: its buttons do nothing without it. */
    fun hasClient(mods: Array<String>?) = mods.orEmpty().any { (it.startsWith("mcdev-client-") || it.startsWith("forum-client-")) && it.endsWith(".jar") }

    /** What the buttons cover, said to mcDev Client so that its panels keep off them: a line for each with its left, top, width and height as shares of the screen. */
    fun covered(areas: List<Area>, width: Int, height: Int) = areas.joinToString("") {
        String.format(Locale.ROOT, "%.4f %.4f %.4f %.4f\n", it.left / width, it.top / height, it.width / width, it.height / height)
    }

    /** The «guiScale» option of options.txt. */
    fun guiScaleOption(options: String) = option(options, "guiScale")?.coerceIn(0, 16) ?: 0
}

/** The player's choices for the controls, kept between games. */
class ControlSettings(context: Context) {
    private val prefs = context.getSharedPreferences("touch-controls", Context.MODE_PRIVATE)
    private fun int(key: String, default: Int) = prefs.getInt(key, default)
    private fun put(key: String, value: Any) = prefs.edit().apply {
        if (value is Int) putInt(key, value) else putBoolean(key, value as Boolean)
    }.apply()

    var size: Int
        get() = int("size", 100)
        set(v) = put("size", v)
    var opacity: Int
        get() = int("opacity", 45)
        set(v) = put("opacity", v)
    var sensitivity: Int
        get() = int("sensitivity", 100)
        set(v) = put("sensitivity", v)
    var hold: Int
        get() = int("hold", 300)
        set(v) = put("hold", v)
    var vibrate: Boolean
        get() = prefs.getBoolean("vibrate", true)
        set(v) = put("vibrate", v)
    var tapAttacks: Boolean
        get() = prefs.getBoolean("tapAttacks", false)
        set(v) = put("tapAttacks", v)
    var hidden: Boolean
        get() = prefs.getBoolean("hidden", false)
        set(v) = put("hidden", v)
    /** Whether the buttons say in a word what they do. */
    var words: Boolean
        get() = prefs.getBoolean("words", true)
        set(v) = put("words", v)

    /** What of the client stands in the row at the top, one touch away. */
    var topWheel: Boolean
        get() = prefs.getBoolean("topWheel", true)
        set(v) = put("topWheel", v)
    var topClient: Boolean
        get() = prefs.getBoolean("topClient", true)
        set(v) = put("topClient", v)

    /** The buttons the player has added, one for each thing. */
    var own: List<OwnButton>
        get() = OwnButtons.read(prefs.getString("own", "").orEmpty())
        set(v) = prefs.edit().putString("own", OwnButtons.write(v)).apply()

    /** How far the player has moved a button, in shares of the screen. */
    fun place(name: String) = prefs.getFloat("x:$name", 0f) to prefs.getFloat("y:$name", 0f)
    fun place(name: String, x: Float, y: Float) = prefs.edit().putFloat("x:$name", x).putFloat("y:$name", y).apply()
}

/** The signs on the buttons, drawn as strokes so they stay sharp at any size. */
object Icons {
    private val ready = HashMap<String, Path>()

    fun draw(c: Canvas, name: String, cx: Float, cy: Float, size: Float, paint: Paint) {
        // A newer client may have pictures that this launcher does not.
        val path = ready.getOrPut(name) { PathParser.createPathFromPathData(PAD_ICONS[name] ?: PAD_ICONS.getValue("wheel")) }
        val k = size / 24f
        val wide = paint.strokeWidth
        c.save()
        c.translate(cx - size / 2, cy - size / 2)
        c.scale(k, k)
        paint.strokeWidth = wide / k
        c.drawPath(path, paint)
        paint.strokeWidth = wide
        c.restore()
    }
}

/**
 * A round-cornered pad: held keys, toggles that latch, actions on release, or a wheel that the same finger chooses from.
 * One that is not known by its sign alone says a word under it; a key of a computer is its own sign.
 */
@SuppressLint("ViewConstructor")
class PadButton(
    context: Context,
    val icon: String,
    label: String,
    private val mode: Mode,
    private val settings: ControlSettings,
    private val caption: String? = null,
    /** Letters in place of the sign. */
    private val letters: String? = null,
    /** How far the finger has gone from where it came down, for a wheel. */
    private val onDrag: (Float, Float) -> Unit = { _, _ -> },
    private val onChange: (Boolean) -> Unit,
) : View(context) {
    enum class Mode { HOLD, TOGGLE, CLICK, WHEEL }

    var latched = false
        private set
    private var down = false
    val isDown get() = down
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val word = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        // The world behind may be as light as the letters.
        setShadowLayer(3 * context.resources.displayMetrics.density, 0f, 0f, Color.argb(200, 0, 0, 0))
    }
    private val box = RectF()
    private val words = caption?.let { ControlMath.lines(said(it)) }
    private var fromX = 0f
    private var fromY = 0f

    init {
        contentDescription = said(label)
        isHapticFeedbackEnabled = true
    }

    /** Switches a toggle from a controller button, as a tap would. */
    fun flip() {
        if (mode != Mode.TOGGLE) return
        latched = !latched
        onChange(latched)
        invalidate()
    }

    /** Lets go of a latched toggle, as when a menu opens. */
    fun unlatch() {
        if (!latched) return
        latched = false
        onChange(false)
        invalidate()
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                down = true
                if (settings.vibrate) performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                when (mode) {
                    Mode.HOLD -> onChange(true)
                    Mode.WHEEL -> {
                        fromX = e.rawX
                        fromY = e.rawY
                        onChange(true)
                    }
                    Mode.TOGGLE -> {
                        latched = !latched
                        onChange(latched)
                    }
                    Mode.CLICK -> {}
                }
                invalidate()
            }
            MotionEvent.ACTION_MOVE -> if (down && mode == Mode.WHEEL) onDrag(e.rawX - fromX, e.rawY - fromY)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (!down) return true
                down = false
                if (mode == Mode.HOLD || mode == Mode.WHEEL) onChange(false)
                val inside = e.x in 0f..width.toFloat() && e.y in 0f..height.toFloat()
                if (mode == Mode.CLICK && e.actionMasked == MotionEvent.ACTION_UP && inside) onChange(true)
                invalidate()
            }
        }
        return true
    }

    override fun onDraw(c: Canvas) {
        val alpha = settings.opacity / 100f
        val inset = 1.5f * resources.displayMetrics.density
        box.set(inset, inset, width - inset, height - inset)
        val r = min(width, height) * 0.24f
        fill.color = when {
            down -> Color.argb((min(1f, alpha + 0.25f) * 255).roundToInt(), 70, 78, 92)
            latched -> Color.argb((min(1f, alpha + 0.15f) * 255).roundToInt(), 38, 120, 72)
            else -> Color.argb((alpha * 255).roundToInt(), 8, 10, 16)
        }
        c.drawRoundRect(box, r, r, fill)
        line.strokeWidth = 1.5f * resources.displayMetrics.density
        line.color = if (latched) Color.argb(230, 120, 230, 150) else Color.argb((min(1f, alpha + 0.2f) * 255).roundToInt(), 255, 255, 255)
        c.drawRoundRect(box, r, r, line)
        val side = min(width, height).toFloat()
        line.strokeWidth = side * 0.05f
        line.color = Color.argb(240, 255, 255, 255)
        if (letters != null) {
            write(c, said(letters), side * 0.4f, height / 2f)
            return
        }
        if (words == null || !settings.words) return Icons.draw(c, icon, width / 2f, height / 2f, side * 0.54f, line)
        val two = words.size > 1
        Icons.draw(c, icon, width / 2f, height * if (two) 0.32f else 0.37f, side * if (two) 0.4f else 0.44f, line)
        words.forEachIndexed { i, text -> write(c, text, side * if (two) 0.17f else 0.2f, height * if (two) 0.65f + 0.19f * i else 0.79f) }
    }

    /** A word of this size around a height, smaller where it would not fit. */
    private fun write(c: Canvas, text: String, size: Float, y: Float) {
        word.textSize = size
        val room = width - 12f * resources.displayMetrics.density
        val wide = word.measureText(text)
        if (wide > room) word.textSize *= room / wide
        c.drawText(text, width / 2f, y - (word.ascent() + word.descent()) / 2, word)
    }
}

/** The floating stick: it centres where the thumb lands and turns its position into W, A, S and D. */
@SuppressLint("ViewConstructor")
class Joystick(context: Context, private val settings: ControlSettings, private val onChange: (Set<Int>, Boolean) -> Unit) : View(context) {
    private var pointer = -1
    private var cx = 0f
    private var cy = 0f
    private var kx = 0f
    private var ky = 0f
    private var keys = emptySet<Int>()
    private var running = false
    private val drawn = Rect()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val radius get() = 58f * resources.displayMetrics.density * settings.size / 100f

    init { contentDescription = said("Движение") }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                pointer = e.getPointerId(0)
                cx = e.x
                cy = e.y
                kx = cx
                ky = cy
                update()
            }
            MotionEvent.ACTION_MOVE -> {
                val i = e.findPointerIndex(pointer)
                if (i < 0) return true
                kx = e.getX(i)
                ky = e.getY(i)
                update()
            }
            MotionEvent.ACTION_POINTER_UP -> if (e.getPointerId(e.actionIndex) == pointer) release()
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> release()
        }
        return true
    }

    fun release() {
        pointer = -1
        if (keys.isNotEmpty() || running) onChange(emptySet(), false)
        keys = emptySet()
        running = false
        redraw()
    }

    private fun update() {
        val dx = kx - cx
        val dy = ky - cy
        val now = ControlMath.stickKeys(dx, dy, radius)
        val run = ControlMath.sprinting(dx, dy, radius)
        if (now != keys || run != running) {
            if (run && !running && settings.vibrate) performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            keys = now
            running = run
            onChange(now, run)
        }
        redraw()
    }

    // At rest the stick waits in the corner; while held it sits under the thumb.
    private val x0 get() = if (pointer != -1) cx else radius * 1.35f
    private val y0 get() = if (pointer != -1) cy else height - radius * 1.35f

    /** The corner where the stick waits for the thumb. */
    fun rest(): ControlMath.Area {
        val side = radius * 2.75f
        return ControlMath.Area(left.toFloat(), bottom - side, side, side)
    }

    /** What the stick covers with its knob and its run mark. */
    private fun place(): Rect {
        val r = radius * 1.4f + 2 * resources.displayMetrics.density
        return Rect((x0 - r).toInt(), (y0 - r).toInt(), (x0 + r).toInt() + 1, (y0 + r).toInt() + 1)
    }

    /** The processor draws every move of the thumb while the game needs it: only the stick, not its quarter of the screen. */
    @Suppress("DEPRECATION")
    private fun redraw() {
        invalidate(drawn)
        invalidate(place())
    }

    override fun onDraw(c: Canvas) {
        val r = radius
        val alpha = settings.opacity / 100f
        val active = pointer != -1
        val x = x0
        val y = y0
        drawn.set(place())
        paint.style = Paint.Style.FILL
        paint.color = Color.argb((alpha * 200).roundToInt(), 8, 10, 16)
        c.drawCircle(x, y, r, paint)
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.5f * resources.displayMetrics.density
        paint.color = Color.argb((min(1f, alpha + 0.25f) * 255).roundToInt(), 255, 255, 255)
        c.drawCircle(x, y, r, paint)
        // The run mark: past it, the stick also holds sprint.
        paint.color = if (running) Color.argb(240, 120, 230, 150) else Color.argb((alpha * 220).roundToInt(), 255, 255, 255)
        c.drawLine(x - r * 0.25f, y - r * 1.25f, x + r * 0.25f, y - r * 1.25f, paint)
        var dx = if (active) kx - cx else 0f
        var dy = if (active) ky - cy else 0f
        val d = hypot(dx, dy)
        if (d > r) {
            dx = dx / d * r
            dy = dy / d * r
        }
        paint.style = Paint.Style.FILL
        paint.color = if (running) Color.argb(220, 120, 230, 150) else Color.argb((min(1f, alpha + 0.3f) * 255).roundToInt(), 235, 240, 255)
        c.drawCircle(x + dx, y + dy, r * 0.38f, paint)
    }
}

/** An invisible strip over the game's hotbar: a tap picks the slot, a hold drops the item, a double tap swaps hands. */
@SuppressLint("ViewConstructor")
class HotbarStrip(context: Context, private val settings: ControlSettings, private val tap: (Int) -> Unit) : View(context) {
    private val handler = Handler(Looper.getMainLooper())
    private var slot = -1
    private var lastSlot = -1
    private var lastTap = 0L
    private var dropping = false
    private val drop = object : Runnable {
        override fun run() {
            dropping = true
            if (settings.vibrate) performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
            tap(-1)
            handler.postDelayed(this, 300)
        }
    }

    init { contentDescription = said("Панель быстрого доступа") }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                slot = ControlMath.slot(e.x, width.toFloat())
                dropping = false
                val now = SystemClock.uptimeMillis()
                if (slot == lastSlot && now - lastTap < 300) tap(-2) else tap(slot)
                lastSlot = slot
                lastTap = now
                handler.postDelayed(drop, 550)
            }
            MotionEvent.ACTION_MOVE -> {
                val now = ControlMath.slot(e.x, width.toFloat())
                if (now != slot && !dropping) {
                    slot = now
                    lastSlot = now
                    tap(now)
                    handler.removeCallbacks(drop)
                    handler.postDelayed(drop, 550)
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> handler.removeCallbacks(drop)
        }
        return true
    }
}

/**
 * The on-screen controls of the game, written for mcLauncher after the behaviour players
 * know from Bedrock and Amethyst: a floating stick, a thumb arc of buttons, the hotbar under
 * the finger, gestures on the picture and a layout of its own for menus.
 */
class TouchControls(private val activity: Activity, private val scene: FrameLayout, private val input: GameInput, private val gameDir: File) {
    private val settings = ControlSettings(activity)
    private val handler = Handler(Looper.getMainLooper())
    private val density = activity.resources.displayMetrics.density
    private val views = mutableListOf<View>()
    private val worldViews = mutableListOf<View>()
    private val menuViews = mutableListOf<View>()
    private val toggles = mutableListOf<PadButton>()
    private val pads = mutableListOf<PadButton>()
    private var joystick: Joystick? = null
    private var hotbar: HotbarStrip? = null
    private var drawer: View? = null
    private var unhide: PadButton? = null
    /** What mcDev Client can be asked for, by its names; empty until it tells, and with an older one always. */
    private var acts = emptyMap<String, ClientAct>()
    /** The keys of a computer over the game, and where the player chooses one for a button. */
    private var panel: KeyPanel? = null
    private var picker: ButtonPicker? = null
    /** Whether a finger holds the button of a wheel, and where it points from the middle of the screen. */
    private var wheel = false
    private var aim = 0f to 0f
    private var sneak: PadButton? = null
    private var inWorld = false
    private var types = false
    private var owns = false
    private var width = 0
    private var height = 0
    private var pictureWidth = 0
    private var pictureHeight = 0
    private var guiScale = 0
    private var stickKeys = emptySet<Int>()
    private var stickRun = false
    @Volatile private var told = ""

    /** What the player may put elsewhere, by its name in the settings, and the glass over it meanwhile. */
    private val movable = linkedMapOf<String, View>()
    private var glass: ButtonPlaces? = null

    init { scene.viewTreeObserver.addOnGlobalLayoutListener { placeMoved(); clear(); tell() } }

    private fun placeMoved() {
        for ((name, v) in movable) {
            if (v.width <= 0 || scene.width <= 0) continue
            val (x, y) = settings.place(name)
            v.translationX = ControlMath.shift(v.left, v.width, x * scene.width, scene.width)
            v.translationY = ControlMath.shift(v.top, v.height, y * scene.height, scene.height)
        }
    }

    /** Shows the buttons of the world, whatever the game shows, and lets the player drag them. */
    private fun arrange() {
        if (glass != null) return
        val cover = ButtonPlaces(activity, movable, settings, ::placeMoved, ::choose, ::change, ::arranged)
        glass = cover
        show(inWorld)
        scene.addView(cover, FrameLayout.LayoutParams(-1, -1))
    }

    private fun arranged() {
        scene.removeView(glass ?: return)
        glass = null
        show(inWorld)
        tell()
    }

    // ——— The buttons of the player ———

    /** Asks for a key or for something of the client, and puts a button for it on the screen. */
    private fun choose() {
        if (picker != null) return
        val own = settings.own
        val client = if (ControlMath.hasClient(File(gameDir, "mods").list())) acts.values.toList() else null
        val view = ButtonPicker(activity, settings, client, own.map { it.act }.toSet(), { cap -> put(OwnButtons.of(cap, settings.own)) }, { a -> put(OwnButtons.of(a, settings.own)) }, ::unchoose)
        picker = view
        scene.addView(view, FrameLayout.LayoutParams(-1, -1))
    }

    private fun unchoose() {
        scene.removeView(picker ?: return)
        (activity.getSystemService(Context.INPUT_METHOD_SERVICE) as android.view.inputmethod.InputMethodManager).hideSoftInputFromWindow(scene.windowToken, 0)
        picker = null
    }

    private fun put(b: OwnButton) {
        unchoose()
        val own = settings.own
        if (own.any { it.act == b.act }) glass?.say("Кнопка «${b.name}» уже на экране: перетащите её или коснитесь, чтобы изменить")
        else {
            // A new one stands where the first free place is, wherever an older one of the kind was dragged.
            settings.place(b.place, 0f, 0f)
            settle(own + b)
            glass?.say("Кнопка «${b.name}» стоит слева вверху. Перетащите её туда, где удобно пальцу")
        }
    }

    /** What a tap on one of the player's buttons asks while they are being placed. */
    private fun change(place: String) {
        if (place == "top") return changeTop()
        val b = settings.own.firstOrNull { it.place == place } ?: return
        val ask = AlertDialog.Builder(activity).setTitle(said(b.name))
            .setPositiveButton(said("Готово"), null)
            .setNegativeButton(said("Убрать кнопку")) { _, _ -> settle(settings.own.filter { it.act != b.act }) }
        if (OwnButtons.choosable(b)) ask.setSingleChoiceItems(arrayOf(said("Действует, пока палец на кнопке"), said("Касание включает, второе выключает")), if (b.how == OwnButton.How.LATCH) 1 else 0) { _, which ->
            settle(settings.own.map { if (it.act == b.act) it.copy(how = if (which == 1) OwnButton.How.LATCH else OwnButton.How.HOLD) else it })
        } else ask.setMessage(said(if (b.how == OwnButton.How.WHEEL) "Нажмите и, не отпуская, ведите палец к нужному сектору. Короткое касание оставляет колесо открытым." else "Срабатывает от одного касания."))
        ask.show()
    }

    /** What of the client stands in the row at the top. */
    private fun top(wheel: Boolean, client: Boolean) {
        settings.topWheel = wheel
        settings.topClient = client
        build()
        input.pinned()
    }

    private fun changeTop() {
        if (!ControlMath.hasClient(File(gameDir, "mods").list())) return
        val on = booleanArrayOf(settings.topWheel, settings.topClient)
        AlertDialog.Builder(activity).setTitle(said("Верхний ряд"))
            .setMultiChoiceItems(arrayOf(said("Колесо действий"), said("Меню и настройки клиента")), on) { _, which, now -> on[which] = now }
            .setPositiveButton(said("Готово")) { _, _ -> top(on[0], on[1]) }
            .show()
    }

    private fun settle(own: List<OwnButton>) {
        settings.own = own
        build()
        input.pinned()
    }

    /** The things of the client that have a button of their own here. */
    val pins get() = settings.own.filter { it.client }.map { it.act } + listOfNotNull(WHEEL.takeIf { settings.topWheel }, MENU.takeIf { settings.topClient })

    /** The client asks for a button of one of its things, or to take it away. */
    fun pin(id: String, on: Boolean) {
        if (id == WHEEL || id == MENU) return top(if (id == WHEEL) on else settings.topWheel, if (id == MENU) on else settings.topClient)
        val own = settings.own
        val a = acts[id]
        if (on && a != null && own.none { it.act == id } && own.size < OwnButtons.MOST) {
            settings.place("own:$id", 0f, 0f)
            settle(own + OwnButtons.of(a, own))
        } else if (!on && own.any { it.act == id }) settle(own.filter { it.act != id })
        // What it takes for done and is not has to be told anew.
        else input.pinned()
    }

    /** What the client can be asked for: it tells once it has come, again when that changes, and nothing when it has gone. */
    fun acts(all: List<ClientAct>) {
        val now = all.associateBy { it.id }
        if (now == acts) return
        val before = own(acts) to KNOWN.map { acts[it] }
        acts = now
        if (now.isNotEmpty()) settings.own.let { own -> OwnButtons.renamed(own, now).let { if (it != own) settings.own = it } }
        if (before != own(now) to KNOWN.map { now[it] }) rebuild()
    }

    private fun own(of: Map<String, ClientAct>) = settings.own.map { it to (it.act in of) }

    // A finger that is on a button now would lose it.
    private fun rebuild() {
        handler.removeCallbacks(rebuilds)
        if (busy) handler.postDelayed(rebuilds, 400) else build()
    }

    private val rebuilds = Runnable { rebuild() }
    private val busy get() = wheel || lookId != -1 || stickKeys.isNotEmpty() || panel != null || pads.any { it.isDown }

    /** Presses what a button or a key of the panel stands for. */
    private fun press(act: String, down: Boolean) {
        val code = act.substringAfter(':').toIntOrNull()
        when {
            act.startsWith("act:") -> input.act(act, down)
            code == null -> {}
            act.startsWith("key:") -> input.key(code, down)
            act.startsWith("mouse:") -> input.button(code, down)
            act.startsWith("scroll:") && down -> input.scroll(code.toFloat())
        }
    }

    private fun own(b: OwnButton): PadButton {
        val sign = if (b.client) null else KeyRows.all.firstOrNull { it.act == b.act }?.sign ?: b.name
        val change = { on: Boolean ->
            press(b.act, on)
            if (on && b.how == OwnButton.How.TAP) press(b.act, false)
        }
        val icon = if (b.client) "c:${b.icon}" else "key"
        return when (b.how) {
            OwnButton.How.TAP -> pad(icon, b.name, PadButton.Mode.CLICK, b.name, sign, change)
            OwnButton.How.HOLD -> pad(icon, b.name, PadButton.Mode.HOLD, b.name, sign, change)
            OwnButton.How.LATCH -> pad(icon, b.name, PadButton.Mode.TOGGLE, b.name, sign, change).also { toggles += it }
            OwnButton.How.WHEEL -> wheel(icon, b.name, b.name, b.act)
        }
    }

    /** A button whose finger chooses from the wheel it opens. */
    private fun wheel(icon: String, label: String, caption: String, act: String) =
        PadButton(activity, icon, label, PadButton.Mode.WHEEL, settings, caption, onDrag = ::point) { on ->
            wheel = on
            aim = 0f to 0f
            if (input.attached) input.act(act, on)
        }.also { pads += it }

    private fun point(dx: Float, dy: Float) {
        aim = ControlMath.aim(dx, dy, density, height)
        // Until the wheel is there, the same would turn the head.
        if (!input.grabbed) input.point(width / 2f + aim.first, height / 2f + aim.second)
    }

    /**
     * A button of the client in the launcher's own rows: by its name where the client listens for such, whatever key the
     * player has chosen for it, and by the key it has from the beginning with an older one.
     */
    private fun client(icon: String, label: String, caption: String, act: String, key: Int, old: PadButton.Mode = PadButton.Mode.CLICK): PadButton {
        val a = acts[act]
        if (a?.how == "wheel") return wheel(icon, label, caption, act)
        return pad(icon, label, old, caption) { on ->
            when {
                old != PadButton.Mode.CLICK -> if (a != null) input.act(act, on) else input.key(key, on)
                a != null -> input.act(act, true)
                else -> tap(key)
            }
        }.also { if (old == PadButton.Mode.TOGGLE) toggles += it }
    }

    /** The keys of a computer over the lower part of the game, for whatever no button is worth it. */
    private fun keys() {
        if (panel != null) return unkeys()
        val view = KeyPanel(activity, settings, false, emptySet(), { cap, down -> press(cap.act, down) }, ::unkeys)
        panel = view
        val high = min((scene.height * .68f).roundToInt(), (7 * 46 * density).roundToInt())
        scene.addView(view, FrameLayout.LayoutParams(-1, high, Gravity.BOTTOM))
        show(inWorld)
    }

    private fun unkeys() {
        val view = panel ?: return
        panel = null
        view.release()
        scene.removeView(view)
        show(inWorld)
    }

    /** Whether letters of the phone's keyboard belong to a field of the launcher now. */
    val asks get() = picker != null

    /** Whether something of the launcher lies over the game that Back closes. */
    val covers get() = picker != null || glass != null || panel != null

    /** Back closes what of this lies over the game; false when nothing does. */
    fun back(): Boolean {
        when {
            picker != null -> unchoose()
            glass != null -> arranged()
            panel != null -> unkeys()
            else -> return false
        }
        return true
    }

    /** Leaves a note about the buttons in the folder of the game whenever they move, grow or hide. */
    private fun tell() {
        // What lies over the buttons for a moment is no reason for the client to move its panels.
        if (!inWorld || width <= 0 || height <= 0 || panel != null || drawer?.visibility == View.VISIBLE || !ControlMath.hasClient(File(gameDir, "mods").list())) return
        val areas = (worldViews + listOfNotNull(unhide)).filter { it.visibility == View.VISIBLE && it.width > 0 && it !== drawer && it !== hotbar }
            .map { if (it is Joystick) it.rest() else ControlMath.Area(it.x, it.y, it.width.toFloat(), it.height.toFloat()) }
        val now = ControlMath.covered(areas, width, height)
        if (now == told) return
        told = now
        Thread({
            synchronized(settings) {
                runCatching {
                    val folder = File(gameDir, "config/forumclient").apply { mkdirs() }
                    val fresh = File(folder, "touch.new")
                    fresh.writeText(told)
                    fresh.renameTo(File(folder, "touch.txt"))
                }
            }
        }, "touch-note").start()
    }

    fun build() {
        views.forEach { scene.removeView(it) }
        views.clear()
        worldViews.clear()
        menuViews.clear()
        toggles.clear()
        pads.clear()
        movable.clear()
        val u = (56 * density * settings.size / 100f).roundToInt()
        val g = (10 * density).roundToInt()
        val edge = (18 * density).roundToInt()

        val stick = Joystick(activity, settings) { keys, run -> moveKeys(keys, run) }
        add(stick, FrameLayout.LayoutParams((activity.resources.displayMetrics.widthPixels * 0.42f).roundToInt(), (activity.resources.displayMetrics.heightPixels * 0.62f).roundToInt(), Gravity.BOTTOM or Gravity.START), worldViews)
        joystick = stick

        // The thumb arc: jump in the corner, attack and use above it, sneak and sprint beside.
        val big = (u * 1.3f).roundToInt()
        fun at(view: PadButton, size: Int, right: Int, bottom: Int) {
            add(view, FrameLayout.LayoutParams(size, size, Gravity.BOTTOM or Gravity.END).apply { setMargins(0, 0, right, bottom) }, worldViews)
            movable[view.icon] = view
        }
        val row = edge + (big - u) / 2
        at(pad("jump", "Прыжок", PadButton.Mode.HOLD, "Прыжок") { input.key(Keys.SPACE, it) }, big, edge, edge)
        at(pad("attack", "Удар и добыча", PadButton.Mode.HOLD, "Удар") { input.button(0, it) }, u, edge + (big - u) / 2, edge + big + g)
        at(pad("use", "Использовать", PadButton.Mode.HOLD, "Действие") { input.button(1, it) }, u, edge + big + g, edge + big + g)
        sneak = toggle("sneak", "Красться", "Красться") { input.key(Keys.SHIFT, it) }.also { at(it, u, edge + big + g, row) }
        at(toggle("sprint", "Бег", "Бег") { input.key(Keys.CTRL, it) }, u, edge + big + g + u + g, row)

        // The top bar of the world: more, inventory, chat and pause.
        val small = (u * if (settings.words) 0.9f else 0.78f).roundToInt()
        val top = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        fun bar(row: LinearLayout, view: View, size: Int) = row.addView(view, LinearLayout.LayoutParams(size, size).apply { setMargins(g / 2, 0, g / 2, 0) })
        bar(top, pad("more", "Ещё", PadButton.Mode.CLICK, "Ещё") { toggleDrawer() }, small)
        // Everything of the client is one finger away: the wheel of actions leads to emotes, graffiti, marks and the rest, the menu to its settings.
        val hasClient = ControlMath.hasClient(File(gameDir, "mods").list())
        if (WHEEL in acts && settings.topWheel) bar(top, wheel("wheel", "Колесо действий", "Действия", WHEEL), small)
        if (hasClient && settings.topClient) bar(top, client("client", "Меню и настройки mcDev Client", "Клиент", MENU, Keys.CLIENT), small)
        bar(top, pad("inventory", "Инвентарь", PadButton.Mode.HOLD, "Рюкзак") { input.key(Keys.E, it) }, small)
        bar(top, pad("chat", "Чат", PadButton.Mode.CLICK, "Чат") { input.type() }, small)
        bar(top, pad("pause", "Пауза", PadButton.Mode.CLICK, "Пауза") { tap(Keys.ESC) }, small)
        add(top, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.END).apply { setMargins(0, edge / 2, edge / 2, 0) }, worldViews)
        movable["top"] = top

        // The drawer: what players need less often, and under it what mcDev Client keeps on keys a phone does not have.
        val rows = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.END; visibility = View.GONE }
        val rare = mutableListOf(
            pad("view", "Вид от третьего лица", PadButton.Mode.HOLD, "Камера") { input.key(Keys.F5, it) },
            pad("players", "Список игроков", PadButton.Mode.HOLD, "Игроки") { input.key(Keys.TAB, it) },
            pad("drop", "Выбросить предмет", PadButton.Mode.HOLD, "Бросить") { input.key(Keys.Q, it) },
            pad("swap", "Предмет в другую руку", PadButton.Mode.HOLD, "2-я рука") { input.key(Keys.F, it) },
            pad("hud", "Скрыть интерфейс игры", PadButton.Mode.HOLD, "Без панелей") { input.key(Keys.F1, it) },
            pad("debug", "Отладка (F3)", PadButton.Mode.HOLD, "F3") { input.key(Keys.F3, it) },
            pad("keys", "Все клавиши компьютера", PadButton.Mode.CLICK, "Клавиши") { drawer?.visibility = View.GONE; keys() },
            pad("c:plus", "Вынести клавишу или функцию на экран", PadButton.Mode.CLICK, "Своя кнопка") { ownButton() },
            pad("hide", "Скрыть кнопки", PadButton.Mode.CLICK, "Без кнопок") { setHidden(true) },
            pad("settings", "Настройки управления", PadButton.Mode.CLICK, "Настройки") { openSettings() },
        )
        if (hasClient) {
            // What the player has taken off the top row is still here.
            if (WHEEL in acts && !settings.topWheel) rare += wheel("wheel", "Колесо действий", "Действия", WHEEL)
            if (!settings.topClient) rare += client("client", "Меню и настройки mcDev Client", "Клиент", MENU, Keys.CLIENT)
            rare += client("emotes", "Эмоции", "Эмоции", "act:emotes", Keys.EMOTES)
            rare += client("graffiti", "Граффити", "Граффити", "act:graffiti.wheel", Keys.GRAFFITI)
            rare += client("again", "Повторить последнее граффити", "Ещё раз", "act:graffiti.again", Keys.AGAIN)
            if (GARAGE in acts) rare += client("garage", "Гараж", "Гараж", GARAGE, 0)
            rare += client("answer", "Подружиться или впустить друга", "Друг", "act:meet.add", Keys.ANSWER)
            rare += client("music", "Остров: музыка и друзья", "Музыка", "act:island.open", Keys.ISLAND)
            rare += client("zoom", "Приближение", "Зум", "act:zoom", Keys.ZOOM, PadButton.Mode.TOGGLE)
            // With the microphone open all the time there is nothing to hold, and a press turns it off and on.
            rare += if (MUTE in acts && TALK !in acts) client("c:mic-off", "Включить и выключить мой микрофон", "Микрофон", MUTE, 0)
            else client("talk", "Говорить с друзьями", "Голос", TALK, Keys.TALK, PadButton.Mode.HOLD)
        }
        // The rows end above the edge of the screen, whatever its size; the buttons of the thumb that they lie on make way.
        val fits = ControlMath.inRow(activity.resources.displayMetrics.widthPixels - edge, (u * 1.12f).roundToInt() + g / 2 * 2)
        val lines = (rare.size + fits - 1) / fits
        val even = (rare.size + lines - 1) / lines
        val low = activity.resources.displayMetrics.heightPixels - (edge / 2 + small + g) - edge / 2
        val cell = (u * 1.12f).roundToInt().coerceAtMost(low / lines - g)
        rare.chunked(even).forEach { part ->
            val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
            part.forEach { bar(row, it, cell) }
            rows.addView(row, LinearLayout.LayoutParams(-2, -2).apply { if (rows.childCount > 0) topMargin = g })
        }
        add(rows, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.END).apply { setMargins(0, edge / 2 + small + g, edge / 2, 0) }, worldViews)
        drawer = rows

        val strip = HotbarStrip(activity, settings) { slot ->
            when (slot) {
                -1 -> tap(Keys.Q)
                -2 -> tap(Keys.F)
                else -> tap(Keys.slot(slot))
            }
        }
        add(strip, FrameLayout.LayoutParams(0, 0, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL), worldViews)
        hotbar = strip

        // What the player has added stands in rows at the left of the top bar until it is dragged elsewhere.
        val beside = activity.resources.displayMetrics.widthPixels - top.childCount * (small + g / 2 * 2) - edge
        val across = ControlMath.inRow(beside, small + g)
        for (b in settings.own) {
            val view = own(b)
            add(view, FrameLayout.LayoutParams(small, small, Gravity.TOP or Gravity.START).apply { setMargins(edge / 2 + b.slot % across * (small + g), edge / 2 + b.slot / across * (small + g), 0, 0) }, worldViews)
            movable[b.place] = view
        }

        // Menus: back, text input, the keys that other mods ask for and shift for moving whole stacks.
        val menu = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        bar(menu, toggle("shift", "Shift: перенос стопками", "Стопкой") { input.key(Keys.SHIFT, it) }, u)
        bar(menu, pad("keys", "Все клавиши компьютера", PadButton.Mode.CLICK, "Клавиши") { keys() }, u)
        bar(menu, pad("keyboard", "Ввод текста", PadButton.Mode.CLICK, "Текст") { input.type() }, u)
        bar(menu, pad("back", "Назад", PadButton.Mode.CLICK, "Назад") { tap(Keys.ESC) }, u)
        add(menu, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.END).apply { setMargins(0, edge / 2, edge / 2, 0) }, menuViews)

        val show = pad("show", "Показать кнопки", PadButton.Mode.CLICK) { setHidden(false) }
        add(show, FrameLayout.LayoutParams(small, small, Gravity.TOP or Gravity.END).apply { setMargins(0, edge / 2, edge / 2, 0) }, mutableListOf())
        unhide = show
        placeHotbar()
        show(inWorld)
        // What lies over the buttons stays over the new ones.
        listOfNotNull(panel, glass, picker).forEach { it.bringToFront() }
    }

    /** The way from the game to a button of the player's own. */
    private fun ownButton() {
        if (input.grabbed) tap(Keys.ESC)
        arrange()
        choose()
    }

    private fun add(view: View, params: FrameLayout.LayoutParams, group: MutableList<View>) {
        scene.addView(view, params)
        views += view
        group += view
    }

    private fun pad(icon: String, label: String, mode: PadButton.Mode, caption: String? = null, letters: String? = null, change: (Boolean) -> Unit) =
        PadButton(activity, icon, label, mode, settings, caption, letters) { if (input.attached) change(it) }.also { pads += it }

    private fun toggle(icon: String, label: String, caption: String? = null, change: (Boolean) -> Unit) =
        pad(icon, label, PadButton.Mode.TOGGLE, caption, change = change).also { toggles += it }

    private fun tap(key: Int) {
        input.key(key, true)
        input.key(key, false)
    }

    private fun moveKeys(keys: Set<Int>, run: Boolean) {
        for (k in stickKeys - keys) input.key(k, false)
        for (k in keys - stickKeys) input.key(k, true)
        if (run != stickRun) input.key(Keys.CTRL, run)
        stickKeys = keys
        stickRun = run
    }

    /** Shows the world's controls or the menu's, and lets go of everything held. */
    fun show(world: Boolean) {
        if (world != inWorld) {
            releaseAll()
            // A key of the panel has opened a window, or closed it: what is there now is to be seen.
            unkeys()
        }
        inWorld = world
        if (world) readGuiScale()
        val hidden = settings.hidden
        val keys = panel != null
        for (v in worldViews) if (v !== drawer) v.visibility = if (world && !hidden && !keys || glass != null && v in movable.values) View.VISIBLE else View.GONE
        if (!world || hidden || keys) drawer?.visibility = View.GONE
        for (v in menuViews) v.visibility = if (!world && !types && !owns && !keys && glass == null) View.VISIBLE else View.GONE
        unhide?.visibility = if (world && hidden && !keys) View.VISIBLE else View.GONE
        // A hidden layout still keeps the hotbar under the finger.
        if (world && hidden && !keys) hotbar?.visibility = View.VISIBLE
        clear()
        // The wheel is there: the finger that has opened it chooses from now on.
        if (!world && wheel) input.point(width / 2f + aim.first, height / 2f + aim.second)
    }

    /** The buttons that the open drawer lies on make way for it, and come back when it closes. */
    private fun clear() {
        val rows = drawer ?: return
        if (!inWorld || settings.hidden || panel != null || glass != null) return
        val open = rows.visibility == View.VISIBLE && rows.width > 0
        val over = ControlMath.Area(rows.x, rows.y, rows.width.toFloat(), rows.height.toFloat())
        for ((name, v) in movable) if (name != "top") {
            val under = open && ControlMath.meet(over, ControlMath.Area(v.x, v.y, v.width.toFloat(), v.height.toFloat()))
            v.visibility = if (under) View.INVISIBLE else View.VISIBLE
        }
    }

    /** The keyboard takes the place of the buttons of menus while the player types. */
    fun typing(on: Boolean) {
        types = on
        show(inWorld)
    }

    /** The menu of mcDev Client has a cross and fields of its own: the buttons would lie on it. Back works as ever. */
    fun own(on: Boolean) {
        if (on == owns) return
        owns = on
        show(inWorld)
    }

    /** Keeps the controls above views the game adds later. */
    fun raise() = views.forEach { it.bringToFront() }

    /** The size of the view the fingers touch, and of the picture the game draws in it. */
    fun resize(w: Int, h: Int, pictureW: Int, pictureH: Int) {
        width = w
        height = h
        pictureWidth = pictureW
        pictureHeight = pictureH
        placeHotbar()
    }

    fun releaseAll() {
        joystick?.release()
        moveKeys(emptySet(), false)
        toggles.forEach { it.unlatch() }
        pad.release()
        if (lookId != -1) {
            handler.removeCallbacks(longPress)
            if (breaking) input.button(0, false)
            lookId = -1
            breaking = false
        }
    }

    private fun readGuiScale() {
        guiScale = runCatching { ControlMath.guiScaleOption(File(gameDir, "options.txt").readText()) }.getOrDefault(guiScale)
        placeHotbar()
    }

    private fun placeHotbar() {
        val strip = hotbar ?: return
        if (width <= 0 || height <= 0) return
        val bar = ControlMath.hotbar(pictureWidth, pictureHeight, guiScale)
        // The picture is stretched over the whole view, and its hotbar with it.
        strip.layoutParams = (strip.layoutParams as FrameLayout.LayoutParams).apply {
            width = (bar.width * this@TouchControls.width / pictureWidth).roundToInt()
            height = (bar.height * this@TouchControls.height / pictureHeight).roundToInt()
        }
    }

    private fun toggleDrawer() {
        val d = drawer ?: return
        d.visibility = if (d.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        clear()
    }

    private fun setHidden(value: Boolean) {
        settings.hidden = value
        show(inWorld)
    }

    // ——— Gestures on the picture ———
    private var lookId = -1
    private var gestureWorld = false
    private var lastX = 0f
    private var lastY = 0f
    private var startX = 0f
    private var startY = 0f
    private var startAt = 0L
    private var moved = false
    private var breaking = false
    private var dragging = false
    private var scrolling = false
    private var menuClicked = false
    private var scrollY = 0f
    private var scrollSum = 0f
    private val longPress = Runnable {
        if (lookId == -1 || moved) return@Runnable
        if (gestureWorld) {
            // Holding still breaks the block or hits the mob under the crosshair.
            breaking = true
            input.button(0, true)
        } else {
            // In menus a hold is a right click: half a stack.
            menuClicked = true
            input.button(1, true)
            input.button(1, false)
        }
        if (settings.vibrate) scene.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
    }

    fun surfaceTouch(e: MotionEvent): Boolean {
        if (!input.attached) return true
        if (e.actionMasked == MotionEvent.ACTION_DOWN) gestureWorld = input.grabbed
        if (gestureWorld) worldTouch(e) else menuTouch(e)
        return true
    }

    private fun worldTouch(e: MotionEvent) {
        val slop = 9 * density
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                if (lookId != -1) return
                val i = e.actionIndex
                lookId = e.getPointerId(i)
                lastX = e.getX(i)
                lastY = e.getY(i)
                startX = lastX
                startY = lastY
                startAt = SystemClock.uptimeMillis()
                moved = false
                breaking = false
                handler.postDelayed(longPress, settings.hold.toLong())
            }
            MotionEvent.ACTION_MOVE -> {
                val i = e.findPointerIndex(lookId)
                if (i < 0) return
                val x = e.getX(i)
                val y = e.getY(i)
                if (!moved && hypot(x - startX, y - startY) > slop) {
                    moved = true
                    if (!breaking) handler.removeCallbacks(longPress)
                }
                if (moved) {
                    // The same finger travel turns the camera alike on any screen.
                    val k = settings.sensitivity / 100f * 1.4f * 1080f / max(1, height)
                    input.look((x - lastX) * k, (y - lastY) * k)
                }
                lastX = x
                lastY = y
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP, MotionEvent.ACTION_CANCEL -> {
                if (e.actionMasked != MotionEvent.ACTION_CANCEL && e.getPointerId(e.actionIndex) != lookId) return
                handler.removeCallbacks(longPress)
                if (breaking) input.button(0, false)
                else if (!moved && e.actionMasked != MotionEvent.ACTION_CANCEL && SystemClock.uptimeMillis() - startAt < settings.hold) {
                    // A quick tap uses or places; players who prefer it can make it hit instead.
                    val b = if (settings.tapAttacks) 0 else 1
                    input.button(b, true)
                    input.button(b, false)
                }
                lookId = -1
                breaking = false
            }
        }
    }

    private fun averageY(e: MotionEvent): Float {
        var sum = 0f
        for (i in 0 until e.pointerCount) sum += e.getY(i)
        return sum / e.pointerCount
    }

    private fun menuTouch(e: MotionEvent) {
        val slop = 6 * density
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                lookId = e.getPointerId(0)
                startX = e.x
                startY = e.y
                moved = false
                dragging = false
                scrolling = false
                menuClicked = false
                input.point(e.x, e.y)
                handler.postDelayed(longPress, 450)
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                // A second finger turns the gesture into scrolling a list.
                handler.removeCallbacks(longPress)
                if (dragging) input.button(0, false)
                dragging = false
                scrolling = true
                scrollY = averageY(e)
                scrollSum = 0f
            }
            MotionEvent.ACTION_MOVE -> {
                if (scrolling) {
                    val y = averageY(e)
                    scrollSum += y - scrollY
                    scrollY = y
                    val step = 16 * density
                    while (abs(scrollSum) >= step) {
                        input.scroll(sign(scrollSum))
                        scrollSum -= sign(scrollSum) * step
                    }
                    return
                }
                val i = e.findPointerIndex(lookId)
                if (i < 0) return
                val x = e.getX(i)
                val y = e.getY(i)
                input.point(x, y)
                if (!moved && hypot(x - startX, y - startY) > slop) {
                    moved = true
                    handler.removeCallbacks(longPress)
                    // Dragging carries what was under the finger, as a held mouse button does.
                    if (!menuClicked) {
                        input.button(0, true)
                        dragging = true
                    }
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                handler.removeCallbacks(longPress)
                if (dragging) input.button(0, false)
                else if (!moved && !scrolling && !menuClicked && e.actionMasked == MotionEvent.ACTION_UP) {
                    input.button(0, true)
                    input.button(0, false)
                    input.tapped(e.x, e.y)
                }
                lookId = -1
                dragging = false
                scrolling = false
            }
        }
    }

    // ——— Game controllers ———
    private val pad = Gamepad()

    fun gamepadKey(e: KeyEvent): Boolean = pad.key(e)
    fun gamepadMotion(e: MotionEvent): Boolean = pad.motion(e)

    private inner class Gamepad {
        private var lx = 0f
        private var ly = 0f
        private var rx = 0f
        private var ry = 0f
        private var left = false
        private var right = false
        private var hatX = 0
        private var hatY = 0
        private var keys = emptySet<Int>()
        private var cursorX = -1f
        private var cursorY = -1f
        private var ticking = false
        private var scrollSum = 0f
        private val tick = object : Runnable {
            override fun run() {
                ticking = false
                if (!input.attached) return
                if (input.grabbed) {
                    if (rx != 0f || ry != 0f) input.look(rx * abs(rx) * 18f, ry * abs(ry) * 18f)
                } else {
                    if (cursorX < 0) {
                        cursorX = width / 2f
                        cursorY = height / 2f
                    }
                    if (lx != 0f || ly != 0f) {
                        cursorX = (cursorX + lx * 14f * density).coerceIn(0f, width.toFloat())
                        cursorY = (cursorY + ly * 14f * density).coerceIn(0f, height.toFloat())
                        input.point(cursorX, cursorY)
                    }
                    scrollSum += -ry * 0.35f
                    while (abs(scrollSum) >= 1f) {
                        input.scroll(sign(scrollSum))
                        scrollSum -= sign(scrollSum)
                    }
                }
                if (lx != 0f || ly != 0f || rx != 0f || ry != 0f) schedule()
            }
        }

        private fun schedule() {
            if (ticking) return
            ticking = true
            handler.postDelayed(tick, 16)
        }

        private fun dead(v: Float) = if (abs(v) < 0.2f) 0f else (v - sign(v) * 0.2f) / 0.8f

        fun release() {
            for (k in keys) input.key(k, false)
            keys = emptySet()
            if (left) input.button(1, false)
            if (right) input.button(0, false)
            left = false
            right = false
        }

        fun key(e: KeyEvent): Boolean {
            val gamepad = (e.source and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || KeyEvent.isGamepadButton(e.keyCode)
            if (!gamepad) return false
            if (e.action != KeyEvent.ACTION_DOWN && e.action != KeyEvent.ACTION_UP) return true
            if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount > 0) return true
            val down = e.action == KeyEvent.ACTION_DOWN
            val world = input.grabbed
            when (e.keyCode) {
                KeyEvent.KEYCODE_BUTTON_A -> if (world) input.key(Keys.SPACE, down) else input.button(0, down)
                KeyEvent.KEYCODE_BUTTON_B -> if (world) input.key(Keys.Q, down) else if (down) tap(Keys.ESC)
                KeyEvent.KEYCODE_BUTTON_X -> if (world) input.key(Keys.E, down) else input.button(1, down)
                KeyEvent.KEYCODE_BUTTON_Y -> if (world) input.key(Keys.F, down) else input.key(Keys.SHIFT, down)
                KeyEvent.KEYCODE_BUTTON_L1 -> if (down) input.scroll(1f)
                KeyEvent.KEYCODE_BUTTON_R1 -> if (down) input.scroll(-1f)
                KeyEvent.KEYCODE_BUTTON_L2 -> input.button(1, down)
                KeyEvent.KEYCODE_BUTTON_R2 -> input.button(0, down)
                KeyEvent.KEYCODE_BUTTON_THUMBL -> input.key(Keys.CTRL, down)
                KeyEvent.KEYCODE_BUTTON_THUMBR -> if (down && world) sneak?.flip()
                KeyEvent.KEYCODE_BUTTON_START -> if (down) tap(Keys.ESC)
                KeyEvent.KEYCODE_BUTTON_SELECT -> input.key(Keys.TAB, down)
                KeyEvent.KEYCODE_DPAD_UP -> input.key(Keys.F5, down)
                KeyEvent.KEYCODE_DPAD_DOWN -> if (down) input.type()
                KeyEvent.KEYCODE_DPAD_LEFT -> if (down) input.scroll(1f)
                KeyEvent.KEYCODE_DPAD_RIGHT -> if (down) input.scroll(-1f)
                else -> return false
            }
            return true
        }

        fun motion(e: MotionEvent): Boolean {
            if ((e.source and InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.actionMasked != MotionEvent.ACTION_MOVE) return false
            lx = dead(e.getAxisValue(MotionEvent.AXIS_X))
            ly = dead(e.getAxisValue(MotionEvent.AXIS_Y))
            rx = dead(e.getAxisValue(MotionEvent.AXIS_Z))
            ry = dead(e.getAxisValue(MotionEvent.AXIS_RZ))
            val l = max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)) > 0.5f
            val r = max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS)) > 0.5f
            if (l != left) {
                left = l
                input.button(1, l)
            }
            if (r != right) {
                right = r
                input.button(0, r)
            }
            // Pads that report their cross as an axis: up is the view, left and right walk the hotbar.
            val hx = e.getAxisValue(MotionEvent.AXIS_HAT_X).roundToInt()
            val hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y).roundToInt()
            if (hx != hatX && hx != 0) input.scroll(-hx.toFloat())
            if (hy != hatY) {
                if (hy == -1) input.key(Keys.F5, true) else if (hatY == -1) input.key(Keys.F5, false)
                if (hy == 1) input.type()
            }
            hatX = hx
            hatY = hy
            val now = if (input.grabbed) ControlMath.stickKeys(lx, ly, 1f) else emptySet()
            for (k in keys - now) input.key(k, false)
            for (k in now - keys) input.key(k, true)
            keys = now
            schedule()
            return true
        }
    }

    // ——— Settings ———
    private fun openSettings() {
        // The game waits behind the dialog, as it does in its own menu.
        if (input.grabbed) tap(Keys.ESC)
        val space = (20 * density).roundToInt()
        val box = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(space, space / 2, space, 0)
        }
        fun slider(title: String, from: Int, to: Int, value: Int, unit: String, save: (Int) -> Unit) {
            val label = TextView(activity).apply { text = "${said(title)}: $value${said(unit)}"; setPadding(0, space / 2, 0, 0) }
            val bar = SeekBar(activity).apply {
                max = to - from
                progress = value - from
                setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                    override fun onProgressChanged(s: SeekBar, p: Int, user: Boolean) {
                        label.text = "${said(title)}: ${p + from}${said(unit)}"
                    }
                    override fun onStartTrackingTouch(s: SeekBar) {}
                    override fun onStopTrackingTouch(s: SeekBar) = save(s.progress + from)
                })
            }
            box.addView(label)
            box.addView(bar)
        }
        fun switch(title: String, value: Boolean, save: (Boolean) -> Unit) {
            box.addView(Switch(activity).apply {
                text = said(title)
                isChecked = value
                setPadding(0, space / 2, 0, space / 4)
                setOnCheckedChangeListener { _, on -> save(on) }
            })
        }
        slider("Размер кнопок", 70, 150, settings.size, "%") { settings.size = it }
        slider("Прозрачность кнопок", 15, 90, settings.opacity, "%") { settings.opacity = it }
        slider("Чувствительность обзора", 40, 300, settings.sensitivity, "%") { settings.sensitivity = it }
        slider("Долгое нажатие", 150, 800, settings.hold, " мс") { settings.hold = it }
        if (ControlMath.hasClient(File(gameDir, "mods").list())) {
            switch("Колесо действий в верхнем ряду", settings.topWheel) { settings.topWheel = it; input.pinned() }
            switch("Меню клиента в верхнем ряду", settings.topClient) { settings.topClient = it; input.pinned() }
        }
        switch("Подписи на кнопках", settings.words) { settings.words = it }
        switch("Вибрация при нажатии", settings.vibrate) { settings.vibrate = it }
        switch("Касание бьёт, а не использует", settings.tapAttacks) { settings.tapAttacks = it }
        lateinit var dialog: AlertDialog
        box.addView(android.widget.Button(activity).apply {
            text = said("Расставить и добавить кнопки")
            setOnClickListener { dialog.dismiss(); build(); scene.post(::arrange) }
        })
        dialog = AlertDialog.Builder(activity)
            .setTitle(said("Управление"))
            .setView(android.widget.ScrollView(activity).apply { addView(box) })
            .setPositiveButton(said("Готово")) { _, _ -> build() }
            .setNeutralButton(said("По умолчанию")) { _, _ ->
                // The buttons that the player has added are no setting: they go back to their first places and stay.
                val own = settings.own
                activity.getSharedPreferences("touch-controls", Context.MODE_PRIVATE).edit().clear().apply()
                settings.own = own
                build()
            }
            .show()
    }

    private companion object {
        const val WHEEL = "act:wheel.open"
        const val GARAGE = "act:cars.wheel"
        const val MENU = "act:menu"
        const val TALK = "act:voice.talk"
        const val MUTE = "act:voice.mute"
        /** What the launcher's own rows press in the client by its name. */
        val KNOWN = listOf(WHEEL, GARAGE, MENU, "act:emotes", "act:graffiti.wheel", "act:graffiti.again", "act:meet.add", "act:island.open", "act:zoom", TALK, MUTE)
    }
}
