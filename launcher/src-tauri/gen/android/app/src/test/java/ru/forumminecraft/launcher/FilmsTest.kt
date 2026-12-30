package ru.forumminecraft.launcher

import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class FilmsTest {
    @get:Rule val temp = TemporaryFolder()

    @Test fun aNameKeepsItsWordsAndGetsAnEnd() {
        assertEquals("Бой на арене.mp4", Films.plain("Бой на арене.mp4", "mp4"))
        assertEquals("a b c.mov", Films.plain("a/b\\c.mov", null))
        assertEquals("Screen_2026.mp4", Films.plain("Screen_2026", "mp4"))
        assertEquals("Файл.jpg", Films.plain(null, "jpg"))
        assertEquals("Файл", Films.plain("...", null))
        assertEquals(80 + 4, Films.plain("я".repeat(300) + ".mp4", null).length)
    }

    @Test fun aNameThatIsTakenGetsANumber() {
        val folder = temp.root
        assertEquals("one.mp4", Films.free(folder, "one.mp4").name)
        File(folder, "one.mp4").writeText("1")
        assertEquals("one (2).mp4", Films.free(folder, "one.mp4").name)
        File(folder, "one (2).mp4").writeText("2")
        assertEquals("one (3).mp4", Films.free(folder, "one.mp4").name)
        File(folder, "Файл").writeText("3")
        assertEquals("Файл (2)", Films.free(folder, "Файл").name)
    }
}
