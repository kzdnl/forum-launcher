package ru.forumminecraft.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlin.math.roundToInt

/** Where the player chooses what a new button does: any key of a computer or anything of Forum Client. */
@SuppressLint("ViewConstructor")
class ButtonPicker(
    context: Context,
    private val settings: ControlSettings,
    /** What the client offers; null where it is not among the mods. */
    private val acts: List<ClientAct>?,
    private val chosen: Set<String>,
    private val key: (Cap) -> Unit,
    private val act: (ClientAct) -> Unit,
    close: () -> Unit,
) : LinearLayout(context) {
    private val density = resources.displayMetrics.density
    private val body = FrameLayout(context)
    private val keys = tab("Клавиша") { show(false) }
    private val things = tab("Функция клиента") { show(true) }
    private val search = EditText(context).apply {
        hint = said("Найти функцию")
        textSize = 15f
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        // On a phone that lies on its side the keyboard would otherwise take the whole screen.
        imeOptions = EditorInfo.IME_FLAG_NO_EXTRACT_UI or EditorInfo.IME_FLAG_NO_FULLSCREEN or EditorInfo.IME_ACTION_SEARCH
        setSingleLine(true)
        setTextColor(Color.WHITE)
        setHintTextColor(Color.argb(150, 255, 255, 255))
        setPadding(dp(14), 0, dp(14), 0)
        background = round(Color.rgb(28, 34, 48), Color.argb(90, 255, 255, 255))
        addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable) = fill()
        })
    }
    private val list = LinearLayout(context).apply { orientation = VERTICAL; setPadding(0, 0, 0, dp(12)) }

    init {
        orientation = VERTICAL
        setBackgroundColor(Color.rgb(11, 14, 22))
        setPadding(dp(12), dp(8), dp(12), dp(8))
        // A press beside the buttons is not one for what lies behind.
        isClickable = true
        val head = LinearLayout(context).apply { gravity = Gravity.CENTER_VERTICAL }
        if (acts != null) {
            head.addView(keys, LayoutParams(-2, dp(42)))
            head.addView(things, LayoutParams(-2, dp(42)).apply { leftMargin = dp(8) })
        } else head.addView(TextView(context).apply { text = said("Какую клавишу вынести на экран?"); textSize = 16f; setTextColor(Color.WHITE) })
        head.addView(View(context), LayoutParams(0, 1, 1f))
        head.addView(TextView(context).apply {
            text = "✕"
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            contentDescription = said("Закрыть")
            setOnClickListener { close() }
        }, LayoutParams(dp(48), dp(42)))
        addView(head, LayoutParams(-1, -2))
        addView(body, LayoutParams(-1, 0, 1f).apply { topMargin = dp(8) })
        show(acts?.isNotEmpty() == true)
    }

    private fun dp(v: Int) = (v * density).roundToInt()

    private fun round(fill: Int, edge: Int) = GradientDrawable().apply {
        cornerRadius = 10 * density
        setColor(fill)
        setStroke(dp(1), edge)
    }

    private fun tab(title: String, press: () -> Unit) = TextView(context).apply {
        text = said(title)
        textSize = 15f
        gravity = Gravity.CENTER
        setTextColor(Color.WHITE)
        setPadding(dp(16), 0, dp(16), 0)
        setOnClickListener { press() }
    }

    private fun show(client: Boolean) {
        for ((view, on) in listOf(keys to !client, things to client)) {
            view.background = if (on) round(Color.rgb(37, 99, 235), Color.rgb(96, 150, 255)) else round(Color.rgb(32, 39, 55), Color.argb(90, 255, 255, 255))
            view.isSelected = on
        }
        (context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(windowToken, 0)
        (list.parent as? ScrollView)?.removeView(list)
        (search.parent as? LinearLayout)?.removeView(search)
        body.removeAllViews()
        if (!client) return body.addView(KeyPanel(context, settings, true, chosen, { cap, _ -> key(cap) }, {}), FrameLayout.LayoutParams(-1, -1))
        if (acts.isNullOrEmpty()) return body.addView(TextView(context).apply {
            text = said("Список функций появится, когда игра загрузится до главного меню.")
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(Color.argb(200, 255, 255, 255))
        }, FrameLayout.LayoutParams(-1, -1))
        val column = LinearLayout(context).apply { orientation = VERTICAL }
        column.addView(search, LayoutParams(-1, dp(42)))
        column.addView(ScrollView(context).apply { addView(list) }, LayoutParams(-1, 0, 1f).apply { topMargin = dp(8) })
        body.addView(column, FrameLayout.LayoutParams(-1, -1))
        fill()
    }

    private fun fill() {
        list.removeAllViews()
        val asked = search.text.trim()
        val all = acts.orEmpty().filter { asked.isEmpty() || it.name.contains(asked, true) }
        if (all.isEmpty()) list.addView(TextView(context).apply {
            text = said("Такой функции нет")
            textSize = 15f
            setTextColor(Color.argb(200, 255, 255, 255))
            setPadding(0, dp(12), 0, 0)
        })
        val row = (resources.displayMetrics.widthPixels / dp(230)).coerceIn(1, 5)
        for ((title, part) in listOf(
            "Нажать" to all.filter { it.how == "tap" && !it.switches },
            "Удерживать" to all.filter { it.how == "hold" },
            "Выбрать из колеса" to all.filter { it.how == "wheel" },
            "Включить или выключить" to all.filter { it.switches },
        )) {
            if (part.isEmpty()) continue
            list.addView(TextView(context).apply {
                text = said(title)
                textSize = 13f
                setTextColor(Color.argb(170, 255, 255, 255))
                setPadding(dp(2), dp(10), 0, dp(6))
            })
            for (few in part.chunked(row)) {
                val line = LinearLayout(context)
                few.forEachIndexed { i, a -> line.addView(card(a), LayoutParams(0, dp(48), 1f).apply { if (i > 0) leftMargin = dp(8) }) }
                repeat(row - few.size) { line.addView(View(context), LayoutParams(0, 1, 1f).apply { leftMargin = dp(8) }) }
                list.addView(line, LayoutParams(-1, -2).apply { bottomMargin = dp(8) })
            }
        }
    }

    private fun card(a: ClientAct) = LinearLayout(context).apply {
        val on = a.id in chosen
        gravity = Gravity.CENTER_VERTICAL
        background = round(if (on) Color.rgb(24, 46, 92) else Color.rgb(28, 34, 48), if (on) Color.rgb(96, 150, 255) else Color.argb(70, 255, 255, 255))
        contentDescription = said(if (on) "${a.name}, уже на экране" else a.name)
        setPadding(dp(8), 0, dp(10), 0)
        addView(Sign(context, a.icon), LayoutParams(dp(30), dp(30)))
        addView(TextView(context).apply {
            text = a.name
            textSize = 14f
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setTextColor(Color.WHITE)
        }, LayoutParams(0, -2, 1f).apply { leftMargin = dp(8) })
        if (on) addView(TextView(context).apply { text = "✓"; textSize = 15f; setTextColor(Color.rgb(150, 190, 255)) })
        setOnClickListener { act(a) }
    }

    /** One of the client's pictures. */
    private class Sign(context: Context, private val name: String) : View(context) {
        private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            color = Color.WHITE
            strokeWidth = 1.6f * resources.displayMetrics.density
        }

        override fun onDraw(c: Canvas) = Icons.draw(c, "c:$name", width / 2f, height / 2f, width * .72f, line)
    }
}
