package ru.forumminecraft.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GameEndTest {
    // ApplicationExitInfo: 1 by itself, 2 by a signal, 3 for memory, 4 and 5 a crash, 6 silence,
    // 9 too much work, 10 and 11 by the player, 13 anything else.
    @Test
    fun aGameThePlayerClosedIsNoFault() {
        assertNull(GameEnd.words(1, 0, true))
        assertNull(GameEnd.words(10, 0, true))
        assertNull(GameEnd.words(11, 0, true))
    }

    @Test
    fun wantOfMemoryIsToldAsTheLauncherKnowsIt() {
        // crash.rs looks for these words and gives the game a smaller heap.
        assertTrue(GameEnd.STARVED.startsWith("Телефону не хватило памяти"))
        assertEquals(GameEnd.STARVED, GameEnd.words(3, 0, true))
        // Phones that do not tell it apart say only that the process was killed.
        assertEquals(GameEnd.STARVED, GameEnd.words(2, 9, false))
        assertTrue(GameEnd.words(2, 9, true)!!.startsWith("Телефон закрыл игру сам"))
        assertEquals(GameEnd.STARVED, GameEnd.words(2, 9, true, inFront = true))
        // A tablet has closed a game in the background by a signal of its own.
        assertTrue(GameEnd.words(2, 35, true)!!.startsWith("Телефон закрыл игру сам"))
    }

    @Test
    fun aListOfErrorsThatLeadsNowhereIsKnown() {
        assertTrue(GameEnd.halted("[main/ERROR]: x\n[Render thread/FATAL]: Crash report saved to ./crash-reports/crash-2026-12-25_19.12.11-fml.txt\r\n"))
        assertFalse(GameEnd.halted("Crash report saved to ./crash-reports/crash-2026-12-25_19.12.11-client.txt\n[main/INFO]: a-fml.txt"))
    }

    @Test
    fun aCrashNamesItself() {
        assertEquals("Minecraft завершился с кодом 1", GameEnd.words(1, 1, true))
        for (reason in listOf(4, 5, 7)) assertTrue(GameEnd.words(reason, 0, true)!!.startsWith("Игра упала"))
        assertTrue(GameEnd.words(2, 11, false)!!.startsWith("Игра упала"))
        assertTrue(GameEnd.words(6, 0, true)!!.startsWith("Игра перестала отвечать"))
        assertEquals(GameEnd.UNKNOWN, GameEnd.words(13, 0, true))
    }
}
