package ru.forumminecraft.launcher

import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.RequiresApi
import java.io.File
import java.io.FileDescriptor
import java.io.FileOutputStream
import java.util.concurrent.atomic.AtomicBoolean

/** What breaks this side ends its process at once, so it is written down first: the launcher
 *  tells the forum about it when it is open again (faults.rs). */
object Faults {
    private const val NAME = "fault.txt"
    private const val ENDED = "ended.txt"
    /** Android closes an app whose window has not answered for five seconds and a little more. */
    private const val SILENT = 4_000L
    private var watched = false

    fun watch(context: Context) {
        if (watched) return
        watched = true
        val file = File(context.filesDir, NAME)
        val usual = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            runCatching { file.writeText(text(thread.name, error)) }
            usual?.uncaughtException(thread, error)
        }
    }

    /** The last fault, once. */
    fun take(context: Context): String? {
        val file = File(context.filesDir, NAME)
        return runCatching { file.readText().also { file.delete() } }.getOrNull()
    }

    /** What Android has written about the end of the game, for the journal. */
    @RequiresApi(Build.VERSION_CODES.R)
    fun ended(context: Context, info: ApplicationExitInfo) {
        val trace = runCatching { info.traceInputStream?.use { it.readBytes() } }.getOrNull()
        val said = when {
            trace == null -> ""
            info.reason == ApplicationExitInfo.REASON_CRASH_NATIVE -> runCatching { Tombstone.read(trace) }.getOrDefault("")
            else -> mainStack(trace.toString(Charsets.UTF_8))
        }
        val text = "Android: reason ${info.reason}, status ${info.status}, importance ${info.importance}, " +
            "pss ${info.pss / 1024} MB, rss ${info.rss / 1024} MB\n${info.description.orEmpty()}\n$said"
        runCatching { File(context.filesDir, ENDED).writeText(text.trim().take(8_000)) }
    }

    /** The same, once. */
    fun lastEnd(context: Context): String? {
        val file = File(context.filesDir, ENDED)
        return runCatching { file.readText().also { file.delete() } }.getOrNull()
    }

    /** Android's trace of a silent app holds all of its threads; the window waits for one. */
    internal fun mainStack(trace: String): String {
        val from = trace.indexOf("\n\"main\" ")
        if (from < 0) return trace.take(2_000)
        val end = trace.indexOf("\n\n", from + 1)
        return trace.substring(from + 1, if (end < 0) trace.length else end).take(6_000)
    }

    /**
     * Java in the game's process takes the signal by which Android asks a silent app for its stacks, so
     * nobody would learn what the window was waiting for. It goes into the log of the game.
     */
    fun guard(alive: () -> Boolean) = Thread({
        val main = Handler(Looper.getMainLooper())
        while (alive()) {
            val answered = AtomicBoolean()
            main.post { answered.set(true) }
            Thread.sleep(SILENT)
            if (answered.get()) continue
            val stack = Looper.getMainLooper().thread.stackTrace.take(40).joinToString("") { "\n\tat $it" }
            runCatching { FileOutputStream(FileDescriptor.err).write("[Android/WARN]: окно игры не отвечает$stack\n".toByteArray()) }
            while (alive() && !answered.get()) Thread.sleep(1_000)
        }
    }, "Window guard").apply { isDaemon = true; start() }

    internal fun text(thread: String, error: Throwable) = "thread $thread\n${error.stackTraceToString()}".take(16_000)

    fun system() = "Android ${Build.VERSION.RELEASE} (${Build.VERSION.SDK_INT}) ${Build.MANUFACTURER} ${Build.MODEL} ${Build.SUPPORTED_ABIS.firstOrNull().orEmpty()}"
}
