package ru.forumminecraft.launcher

import android.view.KeyEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ControlMathTest {
    @Test
    fun stickTurnsIntoKeys() {
        val r = 100f
        assertEquals(emptySet<Int>(), ControlMath.stickKeys(20f, -20f, r))
        assertEquals(setOf(Keys.W), ControlMath.stickKeys(0f, -60f, r))
        assertEquals(setOf(Keys.S), ControlMath.stickKeys(5f, 80f, r))
        assertEquals(setOf(Keys.A), ControlMath.stickKeys(-70f, 10f, r))
        assertEquals(setOf(Keys.D), ControlMath.stickKeys(90f, -5f, r))
        assertEquals(setOf(Keys.W, Keys.D), ControlMath.stickKeys(50f, -50f, r))
        assertEquals(setOf(Keys.W, Keys.A), ControlMath.stickKeys(-50f, -50f, r))
        assertEquals(setOf(Keys.S, Keys.A), ControlMath.stickKeys(-50f, 50f, r))
        assertEquals(setOf(Keys.S, Keys.D), ControlMath.stickKeys(50f, 50f, r))
    }

    @Test
    fun onlyAFarPushForwardRuns() {
        assertTrue(ControlMath.sprinting(10f, -140f, 100f))
        assertFalse(ControlMath.sprinting(0f, -100f, 100f))
        assertFalse(ControlMath.sprinting(120f, -140f, 100f))
        assertFalse(ControlMath.sprinting(0f, 140f, 100f))
    }

    @Test
    fun guiScaleFollowsMinecraft() {
        // A 2340×1080 phone: auto is the largest scale that keeps 320×240 GUI pixels.
        assertEquals(4, ControlMath.guiScale(2340, 1080, 0))
        assertEquals(2, ControlMath.guiScale(2340, 1080, 2))
        // A setting larger than fits falls back to the largest that does.
        assertEquals(4, ControlMath.guiScale(2340, 1080, 9))
        assertEquals(1, ControlMath.guiScale(640, 400, 0))
        assertEquals(3, ControlMath.guiScale(1280, 720, 0))
    }

    @Test
    fun hotbarSitsAtTheBottomCentre() {
        val bar = ControlMath.hotbar(2340, 1080, 0)
        assertEquals(728f, bar.width, 0.01f)
        assertEquals(88f, bar.height, 0.01f)
        assertEquals(806f, bar.left, 0.01f)
        assertEquals(992f, bar.top, 0.01f)
        assertEquals(0, ControlMath.slot(5f, bar.width))
        assertEquals(4, ControlMath.slot(bar.width / 2, bar.width))
        assertEquals(8, ControlMath.slot(bar.width - 1, bar.width))
        assertEquals(8, ControlMath.slot(bar.width + 30, bar.width))
    }

    @Test
    fun aKeyboardHasAllItsKeys() {
        assertEquals(65, ControlMath.glfw(KeyEvent.KEYCODE_A))
        assertEquals(57, ControlMath.glfw(KeyEvent.KEYCODE_9))
        assertEquals(301, ControlMath.glfw(KeyEvent.KEYCODE_F12))
        assertEquals(265, ControlMath.glfw(KeyEvent.KEYCODE_DPAD_UP))
        assertEquals(329, ControlMath.glfw(KeyEvent.KEYCODE_NUMPAD_9))
        assertEquals(344, ControlMath.glfw(KeyEvent.KEYCODE_SHIFT_RIGHT))
        // The volume stays with the phone.
        assertEquals(null, ControlMath.glfw(KeyEvent.KEYCODE_VOLUME_UP))
    }

    @Test
    fun aClickKnowsWhatIsHeld() {
        var held = ControlMath.held(0, Keys.SHIFT, true)
        assertEquals(1, held)
        held = ControlMath.held(held, Keys.CTRL, true)
        held = ControlMath.held(held, Keys.E, true)
        assertEquals(3, held)
        held = ControlMath.held(held, Keys.SHIFT, false)
        assertEquals(2, held)
        assertEquals(0, ControlMath.held(held, Keys.CTRL, false))
    }

    @Test
    fun theClientHasButtonsOnlyWhereItIs() {
        assertTrue(ControlMath.hasClient(arrayOf("sodium.jar", "mcdev-client-2.7.0+1.21.1.jar")))
        assertTrue(ControlMath.hasClient(arrayOf("sodium.jar", "forum-client-2.1.0+1.21.1.jar")))
        assertFalse(ControlMath.hasClient(arrayOf("sodium.jar", "mcdev-client-2.7.0+1.21.1.jar.disabled")))
        assertFalse(ControlMath.hasClient(null))
    }

    @Test
    fun theClientHearsWhatTheFingersCover() {
        val said = ControlMath.covered(listOf(ControlMath.Area(0f, 540f, 480f, 540f), ControlMath.Area(1800f, 0f, 540f, 108f)), 2400, 1080)
        assertEquals("0.0000 0.5000 0.2000 0.5000\n0.7500 0.0000 0.2250 0.1000\n", said)
        assertEquals("", ControlMath.covered(emptyList(), 2400, 1080))
    }

    @Test
    fun guiScaleIsReadFromOptions() {
        assertEquals(3, ControlMath.guiScaleOption("version:3955\nguiScale:3\nfov:0.0\n"))
        assertEquals(0, ControlMath.guiScaleOption("fov:0.0\n"))
        assertEquals(0, ControlMath.guiScaleOption("guiScale:abc\n"))
        assertEquals(16, ControlMath.guiScaleOption("guiScale:99\n"))
    }

    @Test
    fun everyButtonHasItsSign() {
        val source = java.io.File("src/main/java/ru/forumminecraft/launcher/TouchControls.kt").readText()
        val names = Regex("""(?:pad|toggle|client|wheel)\("([a-z0-9:]+)",""").findAll(source).map { it.groupValues[1] }.toSet()
        assertTrue(names.size > 20)
        assertEquals(emptySet<String>(), names - PAD_ICONS.keys)
        // The client's own are for the buttons that the player adds; "key" stands under the letters of one.
        assertEquals(setOf("key"), PAD_ICONS.keys.filterNot { it.startsWith("c:") }.toSet() - names)
    }

    /** One letter of a path takes its numbers by so many: a sign with fewer ends the whole launcher when it is drawn. */
    @Test
    fun everySignCanBeDrawn() {
        val takes = mapOf('M' to 2, 'L' to 2, 'T' to 2, 'H' to 1, 'V' to 1, 'C' to 6, 'S' to 4, 'Q' to 4, 'A' to 7, 'Z' to 0)
        fun broken(sign: String) = androidx.core.graphics.PathParser.createNodesFromPathData(sign).filterNot { part ->
            val by = takes.getValue(part.type.uppercaseChar())
            if (by == 0) part.params.isEmpty() else part.params.isNotEmpty() && part.params.size % by == 0
        }
        assertEquals(2, broken("M14.5L17.5L3 6").size)
        for ((name, sign) in PAD_ICONS) assertEquals(name, 0, broken(sign).size)
    }

    @Test
    fun aMovedButtonStaysOnTheScreen() {
        assertEquals(-40f, ControlMath.shift(100, 50, -40f, 400))
        assertEquals(-100f, ControlMath.shift(100, 50, -900f, 400))
        assertEquals(250f, ControlMath.shift(100, 50, 900f, 400))
        // A button wider than the screen keeps its beginning.
        assertEquals(0f, ControlMath.shift(0, 500, 30f, 400))
    }

    @Test
    fun aRowTakesAsManyButtonsAsFit() {
        assertEquals(8, ControlMath.inRow(2200, 200))
        assertEquals(6, ControlMath.inRow(1240, 200))
        assertEquals(1, ControlMath.inRow(100, 200))
    }

    @Test
    fun aKeyOfTheGameIsFoundAmongAndroids() {
        assertEquals(android.view.KeyEvent.KEYCODE_T, ControlMath.android(Keys.T))
        assertEquals(android.view.KeyEvent.KEYCODE_ESCAPE, ControlMath.android(Keys.ESC))
        assertEquals(android.view.KeyEvent.KEYCODE_ENTER, ControlMath.android(Keys.ENTER))
        assertEquals(android.view.KeyEvent.KEYCODE_DEL, ControlMath.android(Keys.BACKSPACE))
        assertEquals(android.view.KeyEvent.KEYCODE_DPAD_UP, ControlMath.android(Keys.UP))
    }
}
