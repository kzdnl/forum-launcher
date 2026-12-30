package ru.forumminecraft.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TypedTextTest {
    @Test
    fun aGameThatHearsOnlyKeysFollowsTheLine() {
        assertEquals(TypedText.Change(0, "вет"), TypedText.change("при", "привет"))
        assertEquals(TypedText.Change(2, ""), TypedText.change("mine", "mi"))
        // The keyboard of the phone puts another word in place of the one that was typed.
        assertEquals(TypedText.Change(3, "ивет"), TypedText.change("превт", "пр" + "ивет"))
        assertEquals(TypedText.Change(0, ""), TypedText.change("a", "a"))
        // A smile is one press of Backspace, though two letters of Kotlin.
        assertEquals(TypedText.Change(1, ""), TypedText.change("a\uD83D\uDE00", "a"))
    }

    @Test
    fun anAddressIsFoundInACopiedText() {
        assertEquals("play.example.org", TypedText.address(" play.example.org\n"))
        assertEquals("play.example.org:25570", TypedText.address("IP: play.example.org:25570, версия 1.21"))
        assertEquals("192.168.0.14:51234", TypedText.address("Заходи: 192.168.0.14:51234"))
        assertEquals("мой-сервер.рф", TypedText.address("мой-сервер.рф"))
        assertEquals("localhost", TypedText.address("localhost"))
        assertEquals("mc.site.net", TypedText.address("\u200bmc.site.net\u00a0"))
        assertTrue(TypedText.isAddress("play.example.org:25565"))
        assertFalse(TypedText.isAddress("play."))
        assertFalse(TypedText.isAddress("1.21 и новее"))
    }

    @Test
    fun aPastedLineHoldsNothingTheGameForbids() {
        assertEquals("a b c", TypedText.line("a\nb\tc\r"))
        assertEquals("aпривет", TypedText.line("§a\u0007привет "))
    }

    @Test
    fun aPasswordIsKnownByItsCommand() {
        assertTrue(TypedText.secret("/login qwerty"))
        assertTrue(TypedText.secret(" /REG qwerty qwerty"))
        assertFalse(TypedText.secret("/login"))
        assertFalse(TypedText.secret("/list players"))
        assertFalse(TypedText.secret("пароль от /login забыл"))
    }

    @Test
    fun recentAddressesStandOnceAndTheLatestFirst() {
        assertEquals(listOf("b.net", "a.net"), TypedText.recent(listOf("a.net", "B.net"), "b.net", 6))
        assertEquals(listOf("c.net", "a.net"), TypedText.recent(listOf("a.net", "b.net"), "c.net", 2))
    }

    @Test
    fun theFieldStaysInSight() {
        // No keyboard, or a field above it: the picture stays.
        assertEquals(0f, TypedText.lift(900f, 960f, 1080, 0, 120))
        assertEquals(0f, TypedText.lift(200f, 260f, 1080, 500, 120))
        // The chat at the bottom rises by the whole keyboard.
        assertEquals(500f, TypedText.lift(1080f, 1080f, 1080, 500, 0))
        // A field in the middle stops under the line of the keyboard.
        assertEquals(60f, TypedText.lift(560f, 640f, 1080, 500, 120))
        assertEquals(30f, TypedText.lift(150f, 640f, 1080, 500, 120))
    }
}
