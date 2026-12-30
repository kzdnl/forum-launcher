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
import android.os.IBinder
import android.os.PowerManager

/**
 * Keeps the launcher's process and network alive while it downloads in the background:
 * a foreground service with a progress notification and a partial wake lock. The
 * launcher starts it while it is on screen, as Android requires, updates only its
 * notification afterwards and stops it when the download ends.
 */
class DownloadService : Service() {
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        Tongue.open(this)
        wakeLock = (getSystemService(POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "forum-launcher:download")
            .apply {
                setReferenceCounted(false)
                acquire(6 * 60 * 60 * 1000L)
            }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // startForegroundService must be answered by startForeground in every case,
        // even when the download already ended before the service came up.
        val note = build(this, title, "", -1, -1)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } else {
            startForeground(ID, note)
        }
        synchronized(Companion) {
            instance = this
            if (!wanted) finish()
        }
        return START_NOT_STICKY
    }

    // Android 15 limits data transfers in the background to six hours a day.
    override fun onTimeout(startId: Int, fgsType: Int) {
        finish()
    }

    private fun finish() {
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        synchronized(Companion) {
            if (instance === this) instance = null
            getSystemService(NotificationManager::class.java)?.cancel(ID)
        }
        wakeLock?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    companion object {
        private const val ID = 4207
        private const val CHANNEL = "downloads"
        @Volatile private var title = "Загрузка"
        private var wanted = false
        private var instance: DownloadService? = null

        fun start(context: Context, name: String) {
            synchronized(this) {
                title = name
                wanted = true
            }
            channel(context)
            context.startForegroundService(Intent(context, DownloadService::class.java))
        }

        fun progress(context: Context, text: String, done: Long, total: Long) {
            synchronized(this) {
                if (!wanted || instance == null) return
                context.getSystemService(NotificationManager::class.java)
                    ?.notify(ID, build(context, title, text, done, total))
            }
        }

        /** All is loaded and only the player is awaited: the launcher stays, the phone may sleep. */
        fun rest(context: Context, text: String) {
            synchronized(this) {
                val service = instance ?: return
                service.wakeLock?.let { if (it.isHeld) it.release() }
                if (!wanted) return
                context.getSystemService(NotificationManager::class.java)
                    ?.notify(ID, build(context, title, text, -1, -1, working = false))
            }
        }

        fun stop() {
            synchronized(this) {
                wanted = false
                instance?.finish()
            }
        }

        private fun channel(context: Context) {
            val nm = context.getSystemService(NotificationManager::class.java) ?: return
            // One that is there keeps its settings and takes the name in the language of now.
            if (nm.getNotificationChannel(CHANNEL)?.name == said("Загрузки")) return
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL, said("Загрузки"), NotificationManager.IMPORTANCE_LOW).apply {
                    description = said("Сборки, моды и обновления лаунчера, которые загружаются в фоне")
                    setShowBadge(false)
                },
            )
        }

        private fun build(
            context: Context,
            title: String,
            text: String,
            done: Long,
            total: Long,
            working: Boolean = true,
        ): Notification {
            val open = PendingIntent.getActivity(
                context,
                0,
                Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            val b = Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_download)
                .setContentTitle(said(title))
                .setContentText(said(text.ifEmpty { "Загрузка продолжится, даже если свернуть лаунчер" }))
                .setContentIntent(open)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_PROGRESS)
            if (total > 0) {
                val percent = (done.coerceIn(0, total) * 100 / total).toInt()
                b.setProgress(100, percent, false).setSubText("$percent %")
            } else if (working) {
                b.setProgress(0, 0, true)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
            }
            return b.build()
        }
    }
}
