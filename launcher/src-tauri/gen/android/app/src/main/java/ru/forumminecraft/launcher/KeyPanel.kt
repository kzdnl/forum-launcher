package ru.forumminecraft.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import kotlin.math.min

/**
 * All the keys of a computer under the fingers. Several may be held at once, as on a real keyboard;
 * a tap on Shift, Ctrl or Alt keeps it down for the next key. While a key is only chosen, nothing is held.
 */
@SuppressLint("ViewConstructor")
class KeyPanel(
    context: Context,
    private val settings: ControlSettings,
    /** Whether a key is chosen for a button and not pressed. */
    private val choosing: Boolean,
    private val chosen: Set<String>,
    private val press: (Cap, Boolean) -> Unit,
    private val close: () -> Unit,
) : View(context) {
    private class Place(val cap: Cap, val box: RectF)

    private val density = resources.displayMetrics.density
    private var numbers = false
    private var places = emptyList<Place>()
    /** What each finger holds, and the modifiers that a tap has left down. */
    private val held = HashMap<Int, Cap>()
    private val latched = LinkedHashSet<Cap>()
    private var used = false
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = density }
    private val word = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    }

    init {
        contentDescription = said(if (choosing) "Выберите клавишу" else "Клавиши компьютера")
        isHapticFeedbackEnabled = true
    }

    private fun rows(): List<List<Cap>> {
        val rows = if (numbers) KeyRows.numbers else KeyRows.main
        val turn = Cap(if (numbers) "ABC" else "Num", TURN, 1.4f)
        return rows.dropLast(1) + listOf(listOf(turn) + rows.last() + if (choosing) emptyList() else listOf(Cap("Закрыть", CLOSE, 2.2f)))
    }

    private fun lay() {
        val pad = 6 * density
        val gap = 4 * density
        val rows = rows()
        val high = (height - 2 * pad + gap) / rows.size
        places = rows.flatMapIndexed { i, row ->
            val one = (width - 2 * pad + gap) / row.sumOf { it.wide.toDouble() }.toFloat()
            var x = pad
            row.map { cap ->
                val wide = cap.wide * one
                Place(cap, RectF(x, pad + i * high, x + wide - gap, pad + (i + 1) * high - gap)).also { x += wide }
            }
        }
        invalidate()
    }

    override fun onSizeChanged(w: Int, h: Int, oldW: Int, oldH: Int) = lay()

    // The gaps belong to the nearest key: a finger is wider than they are.
    private fun at(x: Float, y: Float): Cap? {
        val slop = 3 * density
        return places.firstOrNull { x in it.box.left - slop..it.box.right + slop && y in it.box.top - slop..it.box.bottom + slop }?.cap
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(e: MotionEvent): Boolean {
        val i = e.actionIndex
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> at(e.getX(i), e.getY(i))?.let { cap ->
                if (settings.vibrate) performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                held[e.getPointerId(i)] = cap
                down(cap)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> held.remove(e.getPointerId(i))?.let { up(it, at(e.getX(i), e.getY(i)) === it) }
            MotionEvent.ACTION_CANCEL -> release()
        }
        invalidate()
        return true
    }

    private fun down(cap: Cap) {
        if (choosing || cap.act == TURN || cap.act == CLOSE) return
        if (KeyRows.modifier(cap.act)) {
            used = false
            if (cap in latched) return
        } else used = true
        press(cap, true)
    }

    private fun up(cap: Cap, inside: Boolean) {
        when {
            cap.act == TURN -> if (inside) { numbers = !numbers; lay() }
            cap.act == CLOSE -> if (inside) close()
            choosing -> if (inside) press(cap, true)
            KeyRows.modifier(cap.act) -> {
                // Held together with another key it is let go with the finger; a tap alone leaves it down, and the next one lifts it.
                if (used || !latched.add(cap)) {
                    latched.remove(cap)
                    press(cap, false)
                }
            }
            else -> {
                press(cap, false)
                latched.forEach { if (it !in held.values) press(it, false) }
                latched.removeAll { it !in held.values }
            }
        }
    }

    /** Lets go of everything, as when the panel goes away. */
    fun release() {
        if (!choosing) (held.values.filter { it.act != TURN && it.act != CLOSE } + latched).distinct().forEach { press(it, false) }
        held.clear()
        latched.clear()
    }

    override fun onDraw(c: Canvas) {
        fill.color = Color.argb(if (choosing) 0 else 140, 11, 14, 22)
        c.drawRect(0f, 0f, width.toFloat(), height.toFloat(), fill)
        for ((cap, box) in places.map { it.cap to it.box }) {
            val on = cap in held.values || cap in latched || choosing && cap.act in chosen
            fill.color = when {
                on -> Color.argb(235, 37, 99, 235)
                cap.act == TURN || cap.act == CLOSE -> Color.argb(225, 60, 70, 92)
                else -> Color.argb(if (choosing) 255 else 200, 28, 34, 48)
            }
            val r = 7 * density
            c.drawRoundRect(box, r, r, fill)
            line.color = Color.argb(if (on) 230 else 90, 255, 255, 255)
            c.drawRoundRect(box, r, r, line)
            word.textSize = min(box.height() * .42f, 16 * density)
            val room = box.width() - 6 * density
            val sign = said(cap.sign)
            val wide = word.measureText(sign)
            if (wide > room) word.textSize *= room / wide
            c.drawText(sign, box.centerX(), box.centerY() - (word.ascent() + word.descent()) / 2, word)
        }
    }

    private companion object {
        const val TURN = "turn"
        const val CLOSE = "close"
    }
}
