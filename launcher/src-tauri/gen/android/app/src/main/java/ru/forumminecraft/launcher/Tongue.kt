package ru.forumminecraft.launcher

import android.content.Context
import org.json.JSONArray
import java.io.File

/**
 * The language of what the phone shows without a page: the buttons over the game, its keyboard and the notifications.
 * The choice is made in the launcher, whose program keeps it in the file "language" (tongue.rs). The texts are Russian in
 * the source, "go run ./cmd/words launcher" writes what they mean in every other language into assets/tongues.
 */
object Tongue {
    private const val LOOK = 1_000_000_000L
    @Volatile private var app: Context? = null
    @Volatile private var book: Book? = null
    @Volatile private var read = -1L
    @Volatile private var looked = 0L

    fun open(context: Context) { app = context.applicationContext ?: context }

    fun say(text: String): String {
        look(app ?: return text)
        return book?.say(text) ?: text
    }

    /** The launcher and the game are two processes: a choice made in one is seen by the other a second later. */
    private fun look(context: Context) {
        val now = System.nanoTime()
        if (read >= 0 && now - looked < LOOK) return
        looked = now
        val file = File(context.applicationInfo.dataDir, "language")
        val made = file.lastModified()
        if (made == read) return
        book = runCatching {
            val code = file.readText().trim()
            if (!code.matches(Regex("[a-z]{2}"))) null
            else Book(pairs(context.assets.open("tongues/$code.json").bufferedReader().use { it.readText() }))
        }.getOrNull()
        read = made
    }

    private fun pairs(text: String) = JSONArray(text).let { all -> List(all.length()) { i -> all.getJSONArray(i).let { it.getString(0) to it.getString(1) } } }

    /**
     * The phrases of a language. One with values in it, "Адрес {1}", is found by the words between them, the most exact
     * first. The pages do the same in tongue.js, the windows of Windows in tongue/words.rs.
     */
    class Book(phrases: List<Pair<String, String>>) {
        private class Parted(val words: List<String>, val holes: List<String>, val said: String) {
            val letters = words.sumOf { it.count(::russian) }

            fun take(text: String): List<String>? {
                if (!text.startsWith(words.first()) || !text.endsWith(words.last())) return null
                val end = text.length - words.last().length
                var at = words.first().length
                val out = ArrayList<String>(holes.size)
                for (i in 1..words.lastIndex) {
                    val next = if (i == words.lastIndex) end else text.indexOf(words[i], at)
                    if (next < at || next > end) return null
                    out += text.substring(at, next)
                    at = next + words[i].length
                }
                return out
            }
        }

        private val whole = phrases.toMap()
        private val parted = phrases.filter { HOLE.containsMatchIn(it.first) }
            .map { (key, said) -> Parted(key.split(HOLE), HOLE.findAll(key).map { it.value }.toList(), said) }
            .filter { it.letters > 3 }.sortedByDescending { it.letters }

        fun say(text: String): String {
            if (text.none(::russian)) return text
            whole[text]?.let { return it }
            for (p in parted) {
                val found = p.take(text) ?: continue
                // A name in quotes is somebody's own.
                val values = p.holes.withIndex().associate { (i, hole) -> hole to if (p.words[i].endsWith('«')) found[i] else say(found[i]) }
                return HOLE.replace(p.said) { values[it.value].orEmpty() }
            }
            return text
        }
    }

    private val HOLE = Regex("\\{\\d+\\}")
    private fun russian(c: Char) = c in 'А'..'я' || c == 'Ё' || c == 'ё'
}

/** A text of the launcher in the language of the player. */
fun said(text: String) = Tongue.say(text)
