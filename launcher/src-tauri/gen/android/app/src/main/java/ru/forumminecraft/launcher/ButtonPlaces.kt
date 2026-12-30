package ru.forumminecraft.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.hypot
import kotlin.math.roundToInt

/**
 * The player drags the buttons to where the thumbs reach them, adds more and changes those with a tap. The buttons
 * stand under this dimmed glass, which takes every touch, so nothing of it reaches the game.
 */
@SuppressLint("ViewConstructor")
class ButtonPlaces(
    context: Context,
    private val buttons: Map<String, View>,
    private val settings: ControlSettings,
    private val placed: () -> Unit,
    add: () -> Unit,
    private val tapped: (String) -> Unit,
    done: () -> Unit,
) : FrameLayout(context) {
    private val density = resources.displayMetrics.density
    private val frame = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2 * density
        pathEffect = DashPathEffect(floatArrayOf(8 * density, 6 * density), 0f)
    }
    private var held: String? = null
    private var fromX = 0f
    private var fromY = 0f
    private var downX = 0f
    private var downY = 0f
    private var moved = false
    private val words = TextView(context).apply {
        text = said("Перетащите кнопки туда, где удобно пальцам. Касание меняет верхний ряд и добавленные кнопки")
        textSize = 16f
        gravity = Gravity.CENTER
        setTextColor(Color.WHITE)
        maxWidth = (420 * density).roundToInt()
    }

    private val box = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
    }

    /** What the player is to know now. */
    fun say(text: String) { words.text = said(text) }

    init {
        setBackgroundColor(Color.argb(80, 0, 0, 0))
        setWillNotDraw(false)
        fun word(title: String, main: Boolean, press: () -> Unit) = TextView(context).apply {
            text = said(title)
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding((18 * density).roundToInt(), 0, (18 * density).roundToInt(), 0)
            background = GradientDrawable().apply {
                cornerRadius = 10 * density
                setColor(if (main) Color.rgb(37, 99, 235) else Color.rgb(32, 39, 55))
            }
            setOnClickListener { press() }
        }
        box.addView(words, LinearLayout.LayoutParams(-2, -2))
        val row = LinearLayout(context)
        val tall = (44 * density).roundToInt()
        row.addView(word("Как было", false) {
            buttons.keys.forEach { settings.place(it, 0f, 0f) }
            placed()
            invalidate()
        }, LinearLayout.LayoutParams(-2, tall))
        row.addView(word("Добавить", false, add), LinearLayout.LayoutParams(-2, tall).apply { leftMargin = (10 * density).roundToInt() })
        row.addView(word("Готово", true, done), LinearLayout.LayoutParams(-2, tall).apply { leftMargin = (10 * density).roundToInt() })
        box.addView(row, LinearLayout.LayoutParams(-2, -2).apply { topMargin = (12 * density).roundToInt() })
        addView(box, LayoutParams(-2, -2, Gravity.CENTER))
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        aside()
    }

    /** How much of the buttons lies under the words when they are moved so far from the middle. */
    private fun covers(dx: Float, dy: Float): Float {
        val pad = 6 * density
        val x = box.left + dx - pad
        val y = box.top + dy - pad
        return buttons.values.filter { it.isShown }.sumOf { v ->
            val wide = minOf(x + box.width + 2 * pad, v.x + v.width) - maxOf(x, v.x)
            val high = minOf(y + box.height + 2 * pad, v.y + v.height) - maxOf(y, v.y)
            if (wide > 0 && high > 0) (wide * high).toDouble() else 0.0
        }.toFloat()
    }

    /** The words step off the buttons, or those under them could not be taken: to the nearest free place, or the freest. */
    private fun aside() {
        if (box.width == 0 || covers(box.translationX, box.translationY) == 0f) return
        val across = (width - box.width) / 2f
        val down = (height - box.height) / 2f
        val steps = (-6..6).flatMap { i -> (-6..6).map { j -> i / 6f * across to j / 6f * down } }
        val (x, y) = steps.minWith(compareBy({ covers(it.first, it.second) }, { hypot(it.first, it.second) }))
        box.translationX = x
        box.translationY = y
    }

    override fun onDraw(c: Canvas) {
        val pad = 4 * density
        for ((name, v) in buttons) {
            frame.color = if (name == held) Color.rgb(96, 150, 255) else Color.argb(170, 255, 255, 255)
            c.drawRoundRect(v.x - pad, v.y - pad, v.x + v.width + pad, v.y + v.height + pad, 12 * density, 12 * density, frame)
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        val slop = 10 * density
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                held = buttons.entries.lastOrNull { (_, v) -> e.x in v.x - slop..v.x + v.width + slop && e.y in v.y - slop..v.y + v.height + slop }?.key
                buttons[held]?.let { fromX = e.x - it.translationX; fromY = e.y - it.translationY }
                downX = e.x
                downY = e.y
                moved = false
            }
            MotionEvent.ACTION_MOVE -> buttons[held]?.let { v ->
                if (!moved && hypot(e.x - downX, e.y - downY) < slop) return true
                moved = true
                settings.place(held!!, ControlMath.shift(v.left, v.width, e.x - fromX, width) / width, ControlMath.shift(v.top, v.height, e.y - fromY, height) / height)
                placed()
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                val at = held
                held = null
                if (moved) aside()
                if (at != null && !moved && e.actionMasked == MotionEvent.ACTION_UP) tapped(at)
            }
        }
        invalidate()
        return true
    }
}
