package ru.forumminecraft.launcher

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Message
import android.os.Messenger
import android.os.Process
import android.os.RemoteException
import android.system.OsConstants
import android.util.Log

/**
 * The game's end of its line to the launcher (Game.kt). The two live in processes of their own
 * and stand apart among the recent apps, so neither the launcher's icon nor a link to it closes
 * the game. The launcher holds on to this service while the player looks at it, or Android would
 * put the game away first, and hears here that the game has opened and how it ended.
 */
class GameLink : Service() {
    private val ear = Messenger(Handler(Looper.getMainLooper()) { m ->
        if (m.what == HELLO) {
            launcher = m.replyTo
            say()
        }
        // Java ends in its own order at this signal, and Minecraft saves the world on the way.
        if (m.what == LEAVE) Process.sendSignal(Process.myPid(), OsConstants.SIGTERM)
        true
    })

    override fun onBind(intent: Intent?): IBinder = ear.binder

    override fun onCreate() {
        super.onCreate()
        Tongue.open(this)
        service = this
    }

    override fun onDestroy() {
        if (service === this) service = null
        super.onDestroy()
    }

    companion object {
        const val HELLO = 1
        const val NEWS = 2
        const val LEAVE = 3
        const val PLAN = "plan"
        const val OVER = "over"
        const val ERROR = "error"
        private const val ID = 4209
        private const val CHANNEL = "game"

        // All that has happened so far: a launcher that comes later hears it too.
        private val news = Bundle()
        private var launcher: Messenger? = null
        private var service: GameLink? = null

        /** The game has its window, and this is what it plays. */
        fun opened(plan: String) {
            news.putString(PLAN, plan)
            say()
        }

        /** The game is over, by itself or for this reason. */
        fun over(error: String?) {
            if (news.getBoolean(OVER)) return
            news.putBoolean(OVER, true)
            news.putString(ERROR, error)
            say()
        }

        private fun say() {
            val to = launcher ?: return
            if (news.isEmpty) return
            try {
                to.send(Message.obtain(null, NEWS).apply { data = Bundle(news) })
            } catch (_: RemoteException) {
                launcher = null
            }
        }

        /**
         * The player has gone to another app. The game goes on under a notification: a server
         * waits for its answers, friends stand in its world, and Android freezes or closes what
         * runs behind without a word about it.
         */
        fun hide() {
            val s = service ?: return
            try {
                val note = note(s)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    s.startForeground(ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
                } else {
                    s.startForeground(ID, note)
                }
            } catch (e: RuntimeException) {
                // The game is less safe behind other apps then, and that is all.
                Log.w("ForumGame", "Игра остаётся в фоне без уведомления", e)
            }
        }

        fun show() {
            service?.stopForeground(STOP_FOREGROUND_REMOVE)
        }

        private fun note(context: Context): Notification {
            context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
                NotificationChannel(CHANNEL, said("Свёрнутая игра"), NotificationManager.IMPORTANCE_LOW).apply {
                    description = said("Пока вы в другом приложении, Minecraft ждёт вас")
                    setShowBadge(false)
                },
            )
            val back = PendingIntent.getActivity(
                context,
                0,
                Intent(context, GameActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            val b = Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_game)
                .setContentTitle(said("Minecraft ждёт вас"))
                .setContentText(said("Нажмите, чтобы вернуться в игру"))
                .setContentIntent(back)
                .setOngoing(true)
                .setShowWhen(false)
                .setCategory(Notification.CATEGORY_SERVICE)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
            }
            return b.build()
        }
    }
}
