package ru.forumminecraft.launcher

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipboardManager
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.SystemClock
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.text.method.PasswordTransformationMethod
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import java.io.IOException
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

/** What the keyboard knows of texts, kept apart from views so it can be checked on its own. */
object TypedText {
    /** So many backspaces and then these letters turn one text into the other in a game that hears only keys. */
    data class Change(val back: Int, val add: String)

    fun change(before: String, now: String): Change {
        val same = before.commonPrefixWith(now).length
        return Change(before.codePointCount(same, before.length), now.substring(same))
    }

    /** One line of what may stand in a field: a copied text often brings a new line or the sign of colours. */
    fun line(text: CharSequence) = text.map { if (it == '\n' || it == '\t' || it == '\u00a0') ' ' else it }
        .filterNot { it.isISOControl() || it == '§' || it in '\u200b'..'\u200f' || it == '\ufeff' }.joinToString("").trim()

    private val ADDRESS = Regex("""(?:\d{1,3}(?:\.\d{1,3}){3}|(?:[\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?\.)+\p{L}[\p{L}\d-]*[\p{L}\d])(?::\d{1,5})?""")

    /** The address of a server in a copied text, such as «IP: play.example.org:25565, версия 1.21». */
    fun address(text: CharSequence): String {
        val line = line(text)
        return ADDRESS.find(line)?.value ?: line.replace(" ", "")
    }

    fun isAddress(text: String) = ADDRESS.matches(text)

    private val SECRET = Regex("""/(?:login|l|log|register|reg|changepass|changepassword|cp|unregister|2fa|email)\s.*""", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))

    /** A command that carries a password: nobody beside should read it, and no keyboard learn it. */
    fun secret(text: CharSequence) = SECRET.matches(text.trimStart())

    /** The latest first, each once. */
    fun recent(list: List<String>, new: String, most: Int) = (listOf(new) + list.filter { !it.equals(new, true) }).take(most)

    /** How far the picture moves up so that the field stays in sight: tops and bottoms in pixels of the screen. */
    fun lift(fieldTop: Float, fieldBottom: Float, height: Int, keyboard: Int, strip: Int): Float {
        val free = height - keyboard
        if (keyboard <= 0 || fieldBottom <= free) return 0f
        return (fieldBottom - free).coerceAtMost(keyboard.toFloat()).coerceAtMost(maxOf(0f, fieldTop - strip))
    }
}

/**
 * The keyboard of the phone for a game that knows only that of a computer. The player types in a
 * line of Android over the game, with all it can do: hints, swipes, voice, the clipboard. Each
 * change reaches the game at once: mcDev Client puts the whole text into the field that is chosen,
 * and a game without it hears backspaces and letters.
 */
@SuppressLint("ViewConstructor")
class GameKeyboard(private val activity: Activity, private val scene: FrameLayout, private val game: GameKeyboard.Pad) : GameDoor.Guest {
    /** The game as the keyboard needs it. */
    interface Pad {
        val grabbed: Boolean
        fun press(glfw: Int)
        fun letters(text: String)
        /** The keyboard has opened or closed. */
        fun typing(on: Boolean)
        /** Moves the picture up by so many pixels. */
        fun lift(by: Float)
        /** The menu of mcDev Client is open: it needs none of the launcher's buttons. */
        fun own(on: Boolean)
        /** How much of the screen's points the game wants to be drawn in, in percent; anything else leaves it to the launcher. */
        fun picture(percent: Int)
        /** The screen, for the settings of the game: its width and height. */
        val screen: Pair<Int, Int>
        /** All that mcDev Client can be asked for without a key; nothing once it has gone. */
        fun acts(all: List<ClientAct>)
        /** mcDev Client asks for a button of one of its things, or to take it away. */
        fun pin(id: String, on: Boolean)
        /** Its things that have a button on the screen. */
        val pins: List<String>
    }

    /**
     * What the player has chosen in the game to type in (Typed.java); its place is told in shares of
     * the screen. A sign and a book tell nothing of their text and take only keys.
     */
    private data class Field(val id: String, val kind: String, val left: Float, val top: Float, val width: Float, val height: Float) {
        val keys get() = kind == "sign" || kind == "book"
        fun has(x: Float, y: Float) = x in left - .01f..left + width + .01f && y in top - .02f..top + height + .02f
    }

    private companion object { const val LONG_AGO = -60_000L }

    private val door = try { GameDoor("Keyboard", "forum.typing", 64 * 1024, this) } catch (_: IOException) { null }
    val flag get() = door?.flag

    private val prefs = activity.getSharedPreferences("typed", Context.MODE_PRIVATE)
    private val density = activity.resources.displayMetrics.density
    private val hands = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager

    var open = false
        private set
    private var tells = false
    private var field: Field? = null
    private var kind = ""
    /** What the game's field holds as far as the keyboard knows. */
    private var held = ""
    private var quiet = false
    private var typedAt = LONG_AGO
    private var tapX = 0f
    private var tapY = 0f
    private var tapAt = LONG_AGO
    private var keyboard = 0
    private var seen = false
    private var shown = true

    private val edit = EditText(activity).apply {
        setSingleLine(true)
        textSize = 17f
        setTextColor(Color.WHITE)
        setHintTextColor(Color.argb(150, 255, 255, 255))
        setPadding(dp(14), 0, dp(8), 0)
        background = null
        gravity = Gravity.CENTER_VERTICAL
        addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable) { if (!quiet) typed(s.toString()) }
        })
        setOnEditorActionListener { _, _, event ->
            if (event == null || event.action == KeyEvent.ACTION_DOWN) enter()
            true
        }
    }
    private val chips = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    private val done = chip("Готово", true) { enter() }
    private val strip = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(10), dp(6), dp(10), dp(6))
        setBackgroundColor(Color.argb(238, 11, 14, 22))
        // A press beside the letters is not one for the game behind.
        isClickable = true
        val line = LinearLayout(activity).apply { gravity = Gravity.CENTER_VERTICAL }
        val box = LinearLayout(activity).apply {
            gravity = Gravity.CENTER_VERTICAL
            background = round(Color.argb(255, 28, 34, 48), Color.argb(255, 77, 141, 255))
        }
        box.addView(edit, LinearLayout.LayoutParams(0, dp(44), 1f))
        box.addView(TextView(activity).apply {
            text = "✕"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(Color.argb(210, 255, 255, 255))
            contentDescription = said("Стереть всё")
            setOnClickListener { fill("") }
        }, LinearLayout.LayoutParams(dp(48), dp(44)))
        line.addView(box, LinearLayout.LayoutParams(0, dp(44), 1f))
        line.addView(done, LinearLayout.LayoutParams(-2, dp(44)).apply { leftMargin = dp(8) })
        addView(line)
        addView(HorizontalScrollView(activity).apply {
            isHorizontalScrollBarEnabled = false
            addView(chips)
        }, LinearLayout.LayoutParams(-1, dp(40)).apply { topMargin = dp(6) })
    }

    private fun dp(v: Int) = (v * density).roundToInt()

    private fun round(fill: Int, edge: Int) = GradientDrawable().apply {
        cornerRadius = 10 * density
        setColor(fill)
        setStroke(dp(1), edge)
    }

    private fun chip(title: String, main: Boolean = false, press: () -> Unit) = TextView(activity).apply {
        text = said(title)
        textSize = 14f
        gravity = Gravity.CENTER
        maxLines = 1
        maxWidth = dp(240)
        ellipsize = android.text.TextUtils.TruncateAt.END
        setTextColor(Color.WHITE)
        setPadding(dp(14), 0, dp(14), 0)
        background = if (main) round(Color.rgb(37, 99, 235), Color.rgb(96, 150, 255)) else round(Color.argb(255, 32, 39, 55), Color.argb(90, 255, 255, 255))
        setOnClickListener { press() }
    }

    init {
        if (Build.VERSION.SDK_INT >= 30) scene.setOnApplyWindowInsetsListener { _, all ->
            // The keyboard that the player puts away takes the line with it.
            val visible = all.isVisible(WindowInsets.Type.ime())
            keyboard = if (visible) all.getInsets(WindowInsets.Type.ime()).bottom else 0
            if (visible) seen = true
            else if (seen && open) close()
            place()
            all
        }
    }

    // ——— What the game tells ———

    override fun came() = activity.runOnUiThread {
        tells = true
        // Older clients pass over what they do not know, and newer ones say nothing of it to an older launcher.
        val (wide, high) = game.screen
        say(JSONObject().put("do", "can").put("wide", wide).put("high", high))
        pins()
    }

    private fun say(what: JSONObject) { door?.let { it.handler.post { it.say(what) } } }

    /** Tells the client which of its things have a button here, and whether the player has real keys. */
    fun pins() {
        if (tells) say(JSONObject().put("do", "pins").put("ids", JSONArray(game.pins)).put("keys", hardware()))
    }

    /** Presses one of the client's things by its name, or lets it go. */
    fun act(id: String, down: Boolean) {
        if (tells) say(JSONObject().put("do", "act").put("id", id).put("down", down))
    }

    override fun left() = activity.runOnUiThread {
        tells = false
        field = null
        game.own(false)
        game.acts(emptyList())
    }

    override fun heard(what: JSONObject) = activity.runOnUiThread {
        if (what.has("own")) return@runOnUiThread game.own(what.optBoolean("own"))
        if (what.has("picture")) return@runOnUiThread game.picture(what.optInt("picture"))
        if (what.has("pin")) return@runOnUiThread game.pin(what.optString("pin"), what.optBoolean("on"))
        what.optJSONArray("acts")?.let { all ->
            return@runOnUiThread game.acts((0 until all.length()).mapNotNull { all.optJSONObject(it) }.map {
                ClientAct(it.optString("id"), it.optString("name"), it.optString("icon"), it.optString("how"), it.optBoolean("switches"))
            }.filter { it.id.startsWith("act:") })
        }
        val now = what.optJSONObject("field")
        val before = field
        val next = now?.let {
            Field(it.optString("id"), it.optString("kind"), it.optDouble("x").toFloat(), it.optDouble("y").toFloat(), it.optDouble("w").toFloat(), it.optDouble("h").toFloat())
        }
        field = next
        val text = now?.optString("text").orEmpty()
        when {
            next == null -> if (open && before != null) close()
            !open -> {
                held = text
                // The chat, a sign and the address of a server are there to be typed; another field waits for a finger.
                val chosen = next.id != before?.id
                if (chosen && (next.kind == "chat" || next.kind == "sign" || next.kind == "address" && text.isEmpty()) || touched(next)) show(next.kind)
            }
            next.id != before?.id -> {
                dress(next.kind)
                take(text, now?.optInt("caret") ?: text.length)
                place()
            }
            else -> {
                // The game answers a moment later than one types: only what it says after that is news,
                // or that the field did not take a letter.
                if (!next.keys && text != edit.text.toString() && (now.optBoolean("refused") || SystemClock.uptimeMillis() - typedAt > 600)) take(text, now.optInt("caret"))
                place()
            }
        }
    }

    private fun touched(f: Field) = SystemClock.uptimeMillis() - tapAt < 900 && f.has(tapX, tapY)

    /** SDL3 begins to take letters when the player chooses a field, and ends when it is left. */
    fun wanted(on: Boolean) {
        if (tells) return
        if (on) show(if (game.grabbed) "chat" else "") else if (open) close()
    }

    /** The finger has pressed the picture; the place is told in shares of it. */
    fun tapped(x: Float, y: Float) {
        tapX = x
        tapY = y
        tapAt = SystemClock.uptimeMillis()
        val f = field
        if (!open && f != null && touched(f)) show(f.kind)
        // Nobody tells where the letters go now: they begin anew.
        else if (open && f == null) take("", 0)
    }

    // ——— The line ———

    /** The button of the keyboard, or of the chat while the player is in the world. */
    fun ask() {
        if (open) return close()
        if (!game.grabbed) return show(field?.kind.orEmpty())
        game.press(Keys.T)
        // mcDev Client tells when the chat is there; without it the keyboard only gives it time to open.
        scene.postDelayed({ if (!open && !game.grabbed) show("chat") }, if (tells) 700 else 250)
    }

    private fun hardware() = activity.resources.configuration.let {
        it.keyboard == Configuration.KEYBOARD_QWERTY && it.hardKeyboardHidden == Configuration.HARDKEYBOARDHIDDEN_NO
    }

    private fun show(of: String) {
        // Who has joined a keyboard to the phone types on it.
        if (open || activity.isFinishing || hardware()) return
        open = true
        seen = false
        typedAt = LONG_AGO
        scene.addView(strip, FrameLayout.LayoutParams(-1, -2, Gravity.TOP))
        dress(of)
        if (field == null) held = ""
        take(held, held.length)
        game.typing(true)
        edit.requestFocus()
        edit.post { if (open) hands.showSoftInput(edit, 0) }
    }

    fun close() {
        if (!open) return
        open = false
        remember()
        hands.hideSoftInputFromWindow(edit.windowToken, 0)
        scene.removeView(strip)
        keyboard = 0
        game.lift(0f)
        game.typing(false)
    }

    /** The kind of the line: which keys Android shows and what is offered beside them. */
    private fun dress(of: String) {
        kind = of
        val plain = InputType.TYPE_CLASS_TEXT
        val type = when (of) {
            "address" -> plain or InputType.TYPE_TEXT_VARIATION_URI or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            "chat", "talk", "sign", "book" -> plain or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
            "number" -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
            else -> plain
        }
        val action = when (of) {
            "chat", "talk" -> EditorInfo.IME_ACTION_SEND
            "sign", "book" -> EditorInfo.IME_ACTION_NEXT
            else -> EditorInfo.IME_ACTION_DONE
        }
        edit.inputType = type
        // On a side-lying phone Android would hide the whole game behind the line.
        edit.imeOptions = action or EditorInfo.IME_FLAG_NO_EXTRACT_UI or EditorInfo.IME_FLAG_NO_FULLSCREEN
        edit.hint = said(when (of) {
            "address" -> "Адрес сервера, например play.example.org"
            "chat" -> "Сообщение или команда"
            "talk" -> "Сообщение"
            "sign" -> "Текст таблички, строка за строкой"
            "number" -> "Число"
            "" -> if (tells) "Коснитесь в игре поля, куда нужен текст" else "Текст появится в поле, которое выбрано в игре"
            else -> "Текст"
        })
        done.text = said(when (of) { "chat", "talk" -> "Отправить"; "sign", "book" -> "Новая строка"; else -> "Готово" })
        shown = true
        offer()
    }

    /** The buttons under the line. */
    private fun offer() {
        chips.removeAllViews()
        fun add(title: String, about: String = title, press: () -> Unit) = chips.addView(chip(title, press = press).apply { contentDescription = said(about) },
            LinearLayout.LayoutParams(-2, dp(36)).apply { rightMargin = dp(6) })
        add("Вставить") { paste() }
        add("←", "Курсор влево") { step(-1) }
        add("→", "Курсор вправо") { step(1) }
        if (TypedText.secret(edit.text)) add(if (shown) "Скрыть пароль" else "Показать пароль") { shown = !shown; veil(); offer() }
        when (kind) {
            "chat" -> {
                add("Закрыть чат") { game.press(Keys.ESC); close() }
                add("/", "Команда") { put("/") }
                if (tells) {
                    add("Дополнить", "Дополнить команду или ник") { key(Keys.TAB) }
                    add("↑", "Прошлое сообщение") { key(Keys.UP) }
                    add("↓", "Следующее сообщение") { key(Keys.DOWN) }
                }
            }
            "address" -> {
                add(":", "Двоеточие перед портом") { put(":") }
                recent().forEach { address -> add(address, "Адрес $address") { fill(address) } }
            }
            "sign", "book", "talk", "number", "own" -> {}
            else -> {
                add("Tab", "Следующее поле") { key(Keys.TAB) }
                add("Enter", "Клавиша Enter") { key(Keys.ENTER) }
            }
        }
        // Elsewhere «Готово» does no more than that.
        if (kind in setOf("own", "number", "sign", "book", "talk")) add("Скрыть клавиатуру") { close() }
    }

    private fun recent() = prefs.getString("addresses", "").orEmpty().split('\n').filter { it.isNotEmpty() }

    private fun remember() {
        val address = edit.text.toString().trim()
        if (kind == "address" && TypedText.isAddress(address)) prefs.edit().putString("addresses", TypedText.recent(recent(), address, 6).joinToString("\n")).apply()
    }

    /** Puts another text in place of the whole line; the cursor is at its end before the game hears of it. */
    private fun fill(text: String) {
        quiet = true
        edit.setText(text)
        edit.setSelection(edit.length())
        quiet = false
        typed(edit.text.toString())
    }

    private fun put(what: String) {
        val from = minOf(edit.selectionStart, edit.selectionEnd).coerceAtLeast(0)
        val to = maxOf(edit.selectionStart, edit.selectionEnd).coerceAtLeast(from)
        edit.text.replace(from, to, what)
    }

    /** Moves the cursor by a letter; a smile is one letter too. */
    private fun step(by: Int) {
        val at = edit.selectionEnd.coerceAtLeast(0)
        if (by < 0 && at > 0) edit.setSelection(Character.offsetByCodePoints(edit.text, at, -1))
        if (by > 0 && at < edit.length()) edit.setSelection(Character.offsetByCodePoints(edit.text, at, 1))
    }

    private fun paste() {
        val clip = (activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).primaryClip
        val copied = if (clip == null || clip.itemCount == 0) "" else clip.getItemAt(0).coerceToText(activity)
        if (copied.isBlank()) {
            android.widget.Toast.makeText(activity, said("Сначала скопируйте текст в другом приложении"), android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        // A copied address takes the place of what was there: half of two addresses is none.
        if (kind == "address") fill(TypedText.address(copied))
        else put(TypedText.line(copied))
    }

    /** Hides the password of a command such as /login, and keeps the keyboard from learning it. */
    private fun veil() {
        val at = edit.selectionStart to edit.selectionEnd
        val secret = TypedText.secret(edit.text)
        edit.transformationMethod = if (secret && !shown) PasswordTransformationMethod.getInstance() else null
        edit.setSelection(at.first.coerceIn(0, edit.length()), at.second.coerceIn(0, edit.length()))
        val options = if (secret && Build.VERSION.SDK_INT >= 26) edit.imeOptions or EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING else edit.imeOptions
        if (options != edit.imeOptions) {
            edit.imeOptions = options
            hands.restartInput(edit)
        }
    }

    private var wasSecret = false

    /** The player has changed the line. */
    private fun typed(now: String) {
        typedAt = SystemClock.uptimeMillis()
        val secret = TypedText.secret(now)
        if (secret != wasSecret) {
            wasSecret = secret
            edit.post { veil(); offer() }
        }
        if (now == held) return
        val door = door
        val into = field
        if (tells && into != null && !into.keys && door != null) {
            held = now
            val what = JSONObject().put("do", "text").put("id", into.id).put("text", now).put("caret", edit.selectionEnd.coerceIn(0, now.length))
            door.handler.post { door.say(what) }
            return
        }
        val change = TypedText.change(held, now)
        repeat(change.back) { game.press(Keys.BACKSPACE) }
        if (change.add.isNotEmpty()) game.letters(change.add)
        held = now
    }

    /** Shows what the game's field holds, without sending it back. */
    private fun take(text: String, caret: Int) {
        held = text
        if (edit.text.toString() != text) {
            quiet = true
            edit.setText(text)
            quiet = false
        }
        edit.setSelection(caret.coerceIn(0, edit.length()))
        wasSecret = TypedText.secret(text)
    }

    /** A key of the game changes the field by itself, and its answer is awaited. */
    private fun key(glfw: Int) {
        game.press(glfw)
        typedAt = LONG_AGO
        if (field == null) take("", 0)
    }

    private fun enter() {
        when (kind) {
            "chat" -> {
                game.press(Keys.ENTER)
                held = ""
                close()
            }
            // The next line of a sign or a book, or the next message, begins empty.
            "sign", "book", "talk" -> {
                game.press(Keys.ENTER)
                take("", 0)
                typedAt = SystemClock.uptimeMillis()
            }
            // The client's own fields act on Enter: a friend is asked, a number is taken.
            "own", "number" -> {
                game.press(Keys.ENTER)
                close()
            }
            else -> close()
        }
    }

    /** Keeps the field in sight above the keyboard. */
    private fun place() {
        if (!open) return
        val f = field
        val height = scene.height
        val top = (f?.top ?: 0f) * height
        val bottom = if (kind == "chat") height.toFloat() else ((f?.top ?: 0f) + (f?.height ?: 0f)) * height
        game.lift(if (kind == "chat") TypedText.lift(height.toFloat(), bottom, height, keyboard, 0) else TypedText.lift(top, bottom, height, keyboard, strip.height))
    }
}
