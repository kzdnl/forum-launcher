package ru.forumminecraft.launcher

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TongueTest {
    private val table = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "src/main/assets/tongues/en.json") }.first { it.isFile }

    /** One pair stands on a line, the way "words launcher" writes them. */
    private val english = Tongue.Book(table.readLines().filter { it.startsWith("[\"") }.map { line ->
        Regex("\"((?:[^\"\\\\]|\\\\.)*)\"").findAll(line).map { it.groupValues[1].replace("\\n", "\n").replace("\\\"", "\"").replace("\\\\", "\\") }.toList().let { it[0] to it[1] }
    })

    @Test
    fun textsAreFoundWholeAndByTheWordsBetweenTheirValues() {
        assertEquals("Attack and mine", english.say("Удар и добыча"))
        assertEquals("Address play.example.org", english.say("Адрес play.example.org"))
        assertEquals("“Angel Gardens” is ready", english.say("«Angel Gardens» готова"))
        assertEquals("Downloading Forum Launcher 2.0.0", english.say("Загрузка Forum Launcher 2.0.0"))
        // A name in quotes is somebody's own, and what has no translation stays.
        assertEquals("“Закрыть” is ready", english.say("«Закрыть» готова"))
        assertEquals("Дом у реки", english.say("Дом у реки"))
        assertEquals("Shift", english.say("Shift"))
        // Before the launcher has told the language nothing changes.
        assertEquals("Закрыть", said("Закрыть"))
    }

    @Test
    fun everyKeyOfTheComputerHasItsName() {
        for (cap in KeyRows.main.flatten() + KeyRows.numbers.flatten()) for (text in listOf(cap.sign, cap.name)) {
            assertTrue("$text → ${english.say(text)}", english.say(text).none { it in 'А'..'я' })
        }
    }
}
