package ru.forumminecraft.launcher

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Message
import android.os.Messenger
import android.os.Process
import android.os.RemoteException
import kotlin.concurrent.thread

/** Why a game ended that has said nothing itself, in words for the player. */
object GameEnd {
    // The reasons of Android's own record of how processes ended (ApplicationExitInfo).
    private const val EXIT_SELF = 1
    private const val SIGNALED = 2
    private const val LOW_MEMORY = 3
    private const val CRASH = 4
    private const val CRASH_NATIVE = 5
    private const val ANR = 6
    private const val INITIALIZATION_FAILURE = 7
    private const val EXCESSIVE_RESOURCE_USAGE = 9
    private const val USER_REQUESTED = 10
    private const val USER_STOPPED = 11
    private const val SIGKILL = 9
    private const val SIGSYS = 31
    /** The signals from here on are sent by Android to a process; no fault of its code raises them. */
    private const val FIRST_OF_SYSTEM = 32

    const val UNKNOWN = "Minecraft закрылся. Подробности в журнале профиля"
    /** The launcher knows these first words (crash.rs) and starts the game with less memory. */
    const val STARVED = "Телефону не хватило памяти, и Android закрыл игру. Закройте другие приложения, " +
        "уменьшите дальность прорисовки или отключите часть модов"

    /** The launcher knows how this begins as well: nothing of the game is to be mended, and it keeps its memory. */
    const val BEHIND = "Телефон закрыл игру сам, пока она была свёрнута: память понадобилась другим приложениям. Моды и настройки ни при чём, откройте игру ещё раз. Чтобы так было реже, закрывайте лишние приложения перед игрой"

    /** The line by which Forge and NeoForge tell that a mod did not load (crash.rs knows it too). */
    fun halted(log: String) = log.lineSequence().any { "Crash report saved to " in it && it.trimEnd().endsWith("-fml.txt") }

    /**
     * Nothing when the player closed the game. Old phones do not tell a want of memory from other kills, and
     * a game in front of the player is not closed for the sake of the battery: there it is memory as well.
     * Behind another app a game of any size is closed when that one wants the memory: it is no fault of the game.
     */
    fun words(reason: Int, status: Int, tellsMemory: Boolean, inFront: Boolean): String? = when {
        !inFront && (reason == LOW_MEMORY || (reason == SIGNALED && status == SIGKILL && !tellsMemory)) -> BEHIND
        reason == LOW_MEMORY || (reason == SIGNALED && status == SIGKILL && inFront) -> STARVED
        reason == USER_REQUESTED || reason == USER_STOPPED -> null
        reason == EXIT_SELF -> if (status == 0) null else "Minecraft завершился с кодом $status"
        reason == ANR -> "Игра перестала отвечать, и Android её закрыл"
        reason == SIGNALED && status == SIGSYS ->
            "Библиотека одного из модов попросила у Android то, чего он программам не даёт, и игра закрылась. Подробности в журнале профиля"
        // The game's own Java is not Android's: what Android calls a crash of an app is a fault of ours.
        reason == CRASH -> "Игру закрыла ошибка самого лаунчера, моды и телефон ни при чём. Откройте игру ещё раз. Подробности в журнале профиля"
        reason == CRASH_NATIVE || reason == INITIALIZATION_FAILURE || (reason == SIGNALED && status != SIGKILL && status < FIRST_OF_SYSTEM) ->
            "Игра упала из-за ошибки движка или видеодрайвера. Подробности в журнале профиля"
        reason == SIGNALED || reason == EXCESSIVE_RESOURCE_USAGE ->
            "Телефон закрыл игру сам: так делают экономия заряда и очистка памяти. Если это повторится, разрешите Forum Launcher работать в фоне"
        else -> UNKNOWN
    }
}

/**
 * The launcher's end of the line to the game (GameLink.kt): opens the game, brings it back to
 * the screen and tells how it ended, whatever has ended it. There is one game at a time. All of
 * it happens on the main thread.
 */
object Game : ServiceConnection {
    private const val READY = 4210
    private const val CHANNEL = "ready"
    /** How long the game's window may take to answer while the player looks at the launcher. */
    private const val LATE = 30_000L
    /** How long a game that was asked to leave may save its world. */
    private const val LEAVING = 40_000L

    private val main = Handler(Looper.getMainLooper())
    private val ear = Messenger(Handler(Looper.getMainLooper()) { hear(it.data); true })
    private var context: Context? = null
    private var held = false
    private var plan: String? = null
    private var since = 0L
    private var opened = false
    private var tries = 0
    private var last: Bundle? = null
    private var done: ((String?) -> Unit)? = null
    private var seen = true
    private var awaited: (() -> Unit)? = null
    private var line: Messenger? = null
    /** Whoever waits for the end of a game that the player gives up for another one. */
    private var leaving: List<() -> Unit> = emptyList()

    /** A launcher that was closed under the game finds it again. */
    fun look(context: Context) {
        this.context = context.applicationContext
        if (plan == null) hold(Context.BIND_IMPORTANT)
    }

    private fun hold(flags: Int) {
        val app = context ?: return
        release()
        held = true
        app.bindService(Intent(app, GameLink::class.java), this, flags)
    }

    private fun release() {
        if (held) context?.unbindService(this)
        held = false
    }

    /** Starts the game of this plan; done hears why it closed, or nothing when the player closed it. */
    fun play(context: Context, path: String, done: (String?) -> Unit) {
        this.context = context.applicationContext
        val running = plan
        if (running != null) {
            if (running != path || this.done != null) {
                done("Уже открыта другая игра. Вернитесь в неё, выйдите и запустите эту ещё раз")
                front()
                return
            }
            this.done = done
            front()
            return
        }
        plan = path
        this.done = done
        since = System.currentTimeMillis()
        tries = 0
        MainActivity.playing = true
        hold(Context.BIND_AUTO_CREATE or Context.BIND_IMPORTANT)
        open()
    }

    // Android opens a window only over an app the player sees: behind another one the game
    // waits until they are back.
    private fun open() {
        val app = context ?: return
        if (!seen || opened) return
        val path = plan ?: return
        tries++
        app.startActivity(Intent(app, GameActivity::class.java).putExtra(GameLink.PLAN, path).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        main.removeCallbacks(late)
        main.postDelayed(late, LATE)
    }

    private val late = Runnable {
        if (plan == null || opened || !seen) return@Runnable
        release()
        end("Android не открыл окно игры. Нажмите «Играть» ещё раз")
    }

    // The player went away while the window was opening, or it closed before it could say a word.
    private val again = Runnable {
        if (plan == null || opened) return@Runnable
        if (tries < 2) open() else left()
    }

    /** Brings the game back to the screen; false when there is none. */
    fun front(): Boolean {
        val app = context ?: return false
        if (plan == null || !opened) return false
        app.startActivity(Intent(app, GameActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return true
    }

    /**
     * Asks the game to leave, since a phone has room for one; done is called once it is gone. A game
     * that has not opened yet, or does not hear, is ended by the launcher.
     */
    fun close(done: () -> Unit) {
        if (plan == null) return done()
        leaving = leaving + done
        if (leaving.size > 1) return
        main.removeCallbacks(late)
        main.removeCallbacks(again)
        val to = line
        try {
            if (!opened || to == null) return kill.run()
            to.send(Message.obtain(null, GameLink.LEAVE))
        } catch (_: RemoteException) { /* It has gone by itself, and the launcher hears of it. */ }
        main.postDelayed(kill, LEAVING)
    }

    private val kill = Runnable {
        val app = context
        val games = app?.getSystemService(ActivityManager::class.java)?.runningAppProcesses.orEmpty()
            .filter { it.processName == "${app?.packageName}:minecraft" }
        games.forEach { Process.killProcess(it.pid) }
        // Its end is told like any other; where there is no process, nobody tells of one.
        if (games.isEmpty()) {
            release()
            end(null)
        }
    }

    /** The launcher has come to the screen or left it. */
    fun seen(now: Boolean) {
        seen = now
        main.removeCallbacks(again)
        if (!now) return
        // A game that has just closed leaves its word a moment after its window.
        main.postDelayed(again, 700)
        val go = awaited ?: return
        awaited = null
        context?.getSystemService(NotificationManager::class.java)?.cancel(READY)
        go()
    }

    /** Calls back once the player sees the launcher; one in another app gets a notification. */
    fun ready(context: Context, title: String, go: () -> Unit) {
        this.context = context.applicationContext
        if (seen) return go()
        awaited = go
        DownloadService.rest(context, "Игра готова: откройте лаунчер, и она начнётся")
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, said("Игра готова"), NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = said("Сборка скачалась, пока вы были в другом приложении")
            },
        )
        val back = PendingIntent.getActivity(
            context,
            1,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        manager.notify(
            READY,
            Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_game)
                .setContentTitle(said("«$title» готова"))
                .setContentText(said("Нажмите, и игра начнётся"))
                .setContentIntent(back)
                .setAutoCancel(true)
                .build(),
        )
    }

    private fun hear(news: Bundle) {
        val path = news.getString(GameLink.PLAN)
        if (path != null && !opened) {
            main.removeCallbacks(late)
            opened = true
            plan = path
            if (since == 0L) since = System.currentTimeMillis()
            MainActivity.playing = true
        }
        if (!news.getBoolean(GameLink.OVER) || plan == null) return
        last = news
        opened = true
        main.removeCallbacks(late)
        // The process follows its last word, and the next game needs a new one.
        main.removeCallbacks(gone)
        main.postDelayed(gone, 4_000)
    }

    override fun onServiceConnected(name: ComponentName, service: IBinder) {
        line = Messenger(service)
        try {
            line?.send(Message.obtain(null, GameLink.HELLO).apply { replyTo = ear })
        } catch (_: RemoteException) {
            left()
        }
    }

    override fun onServiceDisconnected(name: ComponentName) = left()
    override fun onBindingDied(name: ComponentName) = left()

    private val gone = Runnable { left() }

    /** The game's process is no more. */
    private fun left() {
        main.removeCallbacks(gone)
        main.removeCallbacks(late)
        // Held any longer, it would be started again.
        release()
        if (plan == null) return
        opened = true
        if (leaving.isNotEmpty()) return end(null)
        val word = last
        if (word != null) return end(word.getString(GameLink.ERROR))
        val app = context
        val from = since
        thread(name = "Game end") {
            val why = if (app == null) GameEnd.UNKNOWN else reason(app, from)
            main.post { end(why) }
        }
    }

    private fun end(error: String?) {
        val tell = done
        val asked = leaving
        leaving = emptyList()
        line = null
        main.removeCallbacks(kill)
        plan = null
        opened = false
        since = 0L
        last = null
        done = null
        MainActivity.playing = false
        // Whatever it said on the way, it left because it was asked to.
        tell?.invoke(error.takeIf { asked.isEmpty() })
        asked.forEach { it() }
    }

    /** Android writes down how a process ended a moment after its end. */
    private fun reason(context: Context, since: Long): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return GameEnd.UNKNOWN
        val manager = context.getSystemService(ActivityManager::class.java) ?: return GameEnd.UNKNOWN
        repeat(8) {
            val end = runCatching { manager.getHistoricalProcessExitReasons(context.packageName, 0, 8) }.getOrDefault(emptyList())
                .firstOrNull { it.processName.endsWith(":minecraft") && it.timestamp >= since }
            if (end != null) Faults.ended(context, end)
            if (end != null) return GameEnd.words(end.reason, end.status, ActivityManager.isLowMemoryKillReportSupported(),
                end.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND)
            Thread.sleep(250)
        }
        return GameEnd.UNKNOWN
    }
}
