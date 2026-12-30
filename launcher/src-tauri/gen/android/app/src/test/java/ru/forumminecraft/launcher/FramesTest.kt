package ru.forumminecraft.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FramesTest {
    private fun auto(width: Int, height: Int, phone: Boolean = true, hot: Boolean = false) = Frames.picture(width, height, 0, phone, hot)

    @Test
    fun theLaunchersChoiceLeavesMostScreensAlone() {
        assertEquals(2400 to 1080, auto(2400, 1080))
        assertEquals(1600 to 720, auto(1600, 720))
        // A little above 1080 lines the stretching would only blur the picture.
        assertEquals(2712 to 1220, auto(2712, 1220))
        // A phone with a 2K screen draws 1080 lines, a tablet all of its own.
        assertEquals(2400 to 1080, auto(3200, 1440))
        assertEquals(2560 to 1600, auto(2560, 1600, phone = false))
    }

    @Test
    fun aHotPhoneDrawsThreeQuartersOfTheLines() {
        assertEquals(1800 to 810, auto(2400, 1080, hot = true))
        assertEquals(1800 to 810, auto(3200, 1440, hot = true))
        assertEquals(1200 to 540, auto(1600, 720, hot = true))
        assertEquals(1920 to 1200, auto(2560, 1600, phone = false, hot = true))
    }

    @Test
    fun thePlayersPercentHoldsOnAHotPhoneToo() {
        for (hot in listOf(false, true)) {
            assertEquals(2400 to 1080, Frames.picture(2400, 1080, 100, true, hot))
            assertEquals(3200 to 1440, Frames.picture(3200, 1440, 100, true, hot))
            assertEquals(1800 to 810, Frames.picture(2400, 1080, 75, true, hot))
            assertEquals(1200 to 540, Frames.picture(2400, 1080, 50, true, hot))
        }
        // What an odd plan may hold counts as no choice.
        assertEquals(2400 to 1080, Frames.picture(3200, 1440, 255, true, false))
        assertEquals(2400 to 1080, Frames.picture(3200, 1440, -5, true, false))
    }

    @Test
    fun everyPictureHoldsTheGamesInterface() {
        for (view in listOf(1600 to 720, 1280 to 720, 960 to 540, 2400 to 1080, 1080 to 2400, 3216 to 1440, 2341 to 1079, 800 to 480, 640 to 360))
            for (percent in listOf(0, 1, 50, 75, 100)) for (hot in listOf(false, true)) {
                val (width, height) = Frames.picture(view.first, view.second, percent, true, hot)
                assertTrue("$view $percent → $width×$height", width <= view.first && height <= view.second)
                assertTrue("$view $percent → $width×$height", minOf(width, height) >= minOf(480, view.first, view.second))
                // The stretching keeps the shape of things: less than a pixel off over the whole side.
                assertEquals(view.first.toFloat() / view.second, width.toFloat() / height, 0.01f)
                if (minOf(view.first, view.second) >= 480) assertTrue(ControlMath.guiScale(maxOf(width, height), minOf(width, height), 2) == 2)
            }
    }

    @Test
    fun theScreenRunsAtSixtyUnlessAskedForMore() {
        val screen = listOf(60.000004f, 90f, 120.00001f, 144f)
        val none = Frames.limit("")
        assertEquals(60.000004f, Frames.rate(screen, full = false, spare = false, limit = none))
        // 144 Hz would show the 120 frames the game stops at unevenly.
        assertEquals(120.00001f, Frames.rate(screen, full = true, spare = false, limit = none))
        assertEquals(144f, Frames.rate(screen, full = true, spare = false, limit = Frames.limit("maxFps:260")))
        assertEquals(60.000004f, Frames.rate(screen, full = true, spare = false, limit = Frames.limit("maxFps:60")))
        assertEquals(60.000004f, Frames.rate(screen, full = true, spare = false, limit = Frames.limit("maxFps:30")))
    }

    @Test
    fun aSparedPhoneSlowsDownWhateverWasAsked() {
        assertEquals(30f, Frames.rate(listOf(30f, 60f, 120f), full = true, spare = true, limit = 120))
        assertEquals(60f, Frames.rate(listOf(24f, 60f, 120f), full = true, spare = true, limit = 120))
        assertEquals(59.94f, Frames.rate(listOf(59.94f), full = false, spare = true, limit = 120))
        assertNull(Frames.rate(emptyList(), full = true, spare = false, limit = 120))
    }

    @Test
    fun theLimitComesFromTheGamesOptions() {
        assertEquals(120, Frames.limit("version:4325\nguiScale:3\n"))
        assertEquals(90, Frames.limit("fov:0.0\r\nmaxFps:90\r\nguiScale:3"))
        assertEquals(1000, Frames.limit("maxFps:260"))
        assertEquals(120, Frames.limit("maxFps:many"))
    }
}
