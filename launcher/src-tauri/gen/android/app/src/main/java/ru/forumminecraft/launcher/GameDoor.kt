package ru.forumminecraft.launcher

import android.os.Handler
import android.os.HandlerThread
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.SecureRandom
import kotlin.concurrent.thread
import org.json.JSONException
import org.json.JSONObject

/**
 * The line between Forum Client inside the game and its launcher on the phone: lines of JSON over
 * 127.0.0.1 after a secret that every start has anew. Nothing of it leaves the phone or is written
 * to a log. All it tells and hears belongs to one thread; should that fail, the game goes on.
 */
class GameDoor(name: String, property: String, private val most: Int, private val guest: Guest) {
    interface Guest {
        /** The game has come and may be spoken to. */
        fun came()
        fun heard(what: JSONObject)
        fun left()
    }

    private val door = ServerSocket(0, 2, InetAddress.getByName("127.0.0.1"))
    private val secret = ByteArray(16).also(SecureRandom()::nextBytes).joinToString("") { "%02x".format(it) }
    private var game: OutputStream? = null

    /** The flag of Java that says where to come and what to say. */
    val flag = "-D$property=${door.localPort}:$secret"

    val handler = Handler(HandlerThread(name).apply {
        setUncaughtExceptionHandler { _, _ -> }
        start()
    }.looper)

    /** Whether somebody listens; for the door's own thread. */
    val open get() = game != null

    init {
        thread(isDaemon = true, name = "$name door") {
            while (true) {
                val visitor = try { door.accept() } catch (_: IOException) { break }
                try { visitor.use(::serve) } catch (_: IOException) { /* It has left. */ }
            }
        }
    }

    /** One visitor, from the secret to the moment it leaves; whoever does not know it gets no answer. */
    private fun serve(visitor: Socket) {
        visitor.soTimeout = 5000
        visitor.tcpNoDelay = true
        val from = visitor.getInputStream().buffered()
        if (message(line(from) ?: return)?.optString("secret") != secret) return
        visitor.soTimeout = 0
        val to = visitor.getOutputStream()
        handler.post { game = to; guest.came() }
        try {
            while (true) {
                val what = message(line(from) ?: return) ?: continue
                handler.post { guest.heard(what) }
            }
        } finally { handler.post { game = null; guest.left() } }
    }

    /** The next line, or null when the other side has left or says too much. */
    private fun line(from: InputStream): String? {
        val text = ByteArrayOutputStream()
        while (text.size() < most) {
            val next = from.read()
            if (next < 0) return null
            if (next == '\n'.code) return text.toString("UTF-8")
            text.write(next)
        }
        return null
    }

    private fun message(text: String) = try { JSONObject(text) } catch (_: JSONException) { null }

    /** For the door's own thread. */
    fun say(message: JSONObject) {
        // The thread that reads notices when the game has gone.
        try { game?.write("$message\n".toByteArray()) } catch (_: IOException) { game = null }
    }
}
