package ru.forumminecraft.launcher

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** How large the game draws and how often, kept apart from the screen so it can be checked on its own. */
object Frames {
    /** Fewer lines than this cannot hold the game's interface at twice its size. */
    private const val LEAST_LINES = 480

    /** On a phone's small screen more lines than this cannot be told apart. */
    private const val PHONE_LINES = 1080

    /**
     * The picture for a view: the display stretches a smaller one over the whole screen by itself,
     * and the graphics chip is spared every pixel left out. The player's percent holds always;
     * 0 leaves the size to the launcher, which draws three quarters of the lines while the phone is hot.
     */
    fun picture(width: Int, height: Int, percent: Int, phone: Boolean, hot: Boolean): Pair<Int, Int> {
        val lines = min(width, height)
        val wanted = when {
            percent in 1..100 -> lines * percent / 100f
            else -> (if (phone) min(lines, PHONE_LINES) else lines) * (if (hot) 0.75f else 1f)
        }
        val part = max(wanted, LEAST_LINES.toFloat()) / lines
        fun even(size: Int) = (size * part / 2).roundToInt() * 2
        // A picture almost as large as the screen would only be blurred by the stretching.
        return if (part > 0.85f) width to height else even(width) to even(height)
    }

    /**
     * The screen's rate for the game out of those it offers: the slowest from 60 Hz, or from 30 while
     * the phone is spared. A player who asked for all of it gets the fastest the game's own limit fills.
     */
    fun rate(rates: List<Float>, full: Boolean, spare: Boolean, limit: Int): Float? {
        val calm = rates.filter { it >= if (spare) 29f else 59f }.minOrNull()
        return if (full && !spare) rates.filter { it >= 59f && it <= limit + 1f }.maxOrNull() ?: calm else calm
    }

    /** The «maxFps» option of options.txt. Minecraft starts with 120, and its last step, 260, means no limit. */
    fun limit(options: String) = (ControlMath.option(options, "maxFps") ?: 120).let { if (it >= 260) 1000 else it }
}
