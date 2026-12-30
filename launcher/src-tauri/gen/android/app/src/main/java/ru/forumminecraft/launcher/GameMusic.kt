package ru.forumminecraft.launcher

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.ThumbnailUtils
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import java.io.ByteArrayOutputStream
import kotlin.math.abs
import org.json.JSONArray
import org.json.JSONObject

/**
 * Android tells what plays only to an app that has the access to notifications. This service is
 * that access and nothing more: it leaves as soon as it is bound, and never reads a notification.
 */
class MusicAccess : NotificationListenerService() {
    override fun onListenerConnected() = requestUnbind()
}

/**
 * What plays on the phone, for the island of Forum Client, and its buttons back to the player.
 * It talks with the game as the launcher does on a computer (src/music.rs), through a door of its
 * own. It lives in the process of the game, so it works while the launcher itself is asleep.
 */
class GameMusic(private val context: Context, private val on: Boolean) : GameDoor.Guest {
    private class Service(val name: String, val title: String, val color: String, val app: String, val site: String)

    private class Media(val app: String, val title: String, val artist: String, val album: String, val of: Double, val cover: Int)

    companion object {
        /** What the island may open when nothing plays: the game sends a name of this list. */
        private val SERVICES = listOf(
            Service("yandex", "Яндекс Музыка", "#ffcc00", "ru.yandex.music", "https://music.yandex.ru/"),
            Service("vk", "VK Музыка", "#3d8bff", "com.uma.musicvk", "https://vk.com/audio"),
            Service("zvuk", "Звук", "#a46bff", "com.zvooq.openplay", "https://zvuk.com/"),
            Service("spotify", "Spotify", "#1ed760", "com.spotify.music", "https://open.spotify.com/"),
            Service("youtube", "YouTube Music", "#ff4058", "com.google.android.apps.youtube.music", "https://music.youtube.com/"),
            Service("soundcloud", "SoundCloud", "#ff7a1a", "com.soundcloud.android", "https://soundcloud.com/"),
        )
        /** The game never says more than this in one message. */
        private const val LINE = 1024
        /** The side of a cover for the game, and the most it may weigh. */
        private const val SIDE = 192
        private const val COVER = 200 * 1024

        @Volatile private var running: GameMusic? = null

        fun may(context: Context) = context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context)

        /** The game is in front again: the player may have given the access meanwhile. */
        fun back() {
            running?.run { door.handler.post(::listen) }
        }

        /** Opens the page of the settings where the player gives the access; false when the phone has none. */
        fun ask(context: Context): Boolean {
            // Before Android 11, and on some phones after it, there is only the list of all apps.
            val own = Build.VERSION.SDK_INT >= 30 && show(context, Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, ComponentName(context, MusicAccess::class.java).flattenToString()))
            return own || show(context, Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }

        private fun show(context: Context, page: Intent) = try {
            context.startActivity(page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: RuntimeException) { false }

        private fun plays(state: PlaybackState?) = state?.state == PlaybackState.STATE_PLAYING || state?.state == PlaybackState.STATE_BUFFERING

        /** Short text without control characters: a title may hold anything. */
        private fun clip(text: CharSequence?) = text?.trim()?.filterNot { it.isISOControl() }?.take(200)?.toString().orEmpty()
    }

    // Everything below belongs to the thread of the door, which the players call as well.
    private val door = GameDoor("Music", "forum.music", LINE, this)
    val flag get() = door.flag
    private val sessions = context.getSystemService(MediaSessionManager::class.java)
    private var listens = false
    private var players = emptyList<MediaController>()
    private var shown: MediaController? = null
    private var media: Media? = null
    private var picture = ByteArray(0)
    private var number = 0
    private var sent = 0
    private var told = ""
    private var toldAt = 0.0
    private var toldWhen = 0L

    private val list = MediaSessionManager.OnActiveSessionsChangedListener { meet(it.orEmpty()) }
    private val news = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = tell()
        override fun onMetadataChanged(data: MediaMetadata?) {
            media = null
            tell()
        }
    }

    init { running = this }

    private fun say(state: String) {
        if (state != told) door.say(JSONObject().put("state", state))
        told = state
    }

    override fun came() {
        sent = 0
        told = ""
        val services = SERVICES.map { JSONObject().put("name", it.name).put("title", it.title).put("color", it.color) }
        door.say(JSONObject().put("services", JSONArray(services)).put("touch", true))
        listen()
    }

    /** Listens to the players, or tells the game why it cannot; the access may be taken back too. */
    private fun listen() {
        if (!door.open || listens && may(context)) return
        if (!on) return say("off")
        rest()
        val me = ComponentName(context, MusicAccess::class.java)
        try {
            sessions.addOnActiveSessionsChangedListener(list, me, door.handler)
            val all = sessions.getActiveSessions(me)
            listens = true
            meet(all)
        } catch (_: SecurityException) { say("access") }
    }

    private fun meet(all: List<MediaController>) {
        if (!listens) return
        players.forEach { it.unregisterCallback(news) }
        players = all
        players.forEach { it.registerCallback(news, door.handler) }
        tell()
    }

    override fun left() = rest()

    private fun rest() {
        if (listens) sessions.removeOnActiveSessionsChangedListener(list)
        listens = false
        players.forEach { it.unregisterCallback(news) }
        players = emptyList()
        shown = null
        media = null
    }

    /** Tells the game about the player that sounds; when all are silent, the last one stays. */
    private fun tell() {
        val player = players.firstOrNull { plays(it.playbackState) } ?: players.firstOrNull { it.sessionToken == shown?.sessionToken } ?: players.firstOrNull()
        if (player?.sessionToken != shown?.sessionToken) media = null
        shown = player
        val state = player?.playbackState
        val words = media ?: player?.metadata?.let { read(player.packageName, it) }.also { media = it }
        if (state == null || words == null || words.title.isEmpty() || state.state in listOf(PlaybackState.STATE_NONE, PlaybackState.STATE_STOPPED, PlaybackState.STATE_ERROR)) {
            return say("idle")
        }
        val playing = plays(state)
        val rate = state.playbackSpeed.toDouble().takeIf { it in .1..16.0 } ?: 1.0
        val now = SystemClock.elapsedRealtime()
        val passed = if (playing && state.lastPositionUpdateTime > 0) (now - state.lastPositionUpdateTime) / 1000.0 * rate else 0.0
        val end = if (words.of > 0) words.of else Double.MAX_VALUE
        val at = (state.position / 1000.0 + passed).coerceIn(0.0, end)
        val can = JSONArray()
        for ((what, actions) in listOf(
            "toggle" to (PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE),
            "next" to PlaybackState.ACTION_SKIP_TO_NEXT, "previous" to PlaybackState.ACTION_SKIP_TO_PREVIOUS,
            "seek" to PlaybackState.ACTION_SEEK_TO)) if (state.actions and actions != 0L && (what != "seek" || words.of > 0)) can.put(what)
        val track = JSONObject().put("state", "track").put("app", words.app).put("title", words.title).put("artist", words.artist)
            .put("album", words.album).put("of", words.of).put("rate", rate).put("playing", playing).put("can", can).put("cover", words.cover)
        // Players repeat themselves, and the game moves the time on by itself.
        val text = track.toString()
        val expected = minOf(end, toldAt + if (playing) (now - toldWhen) / 1000.0 * rate else 0.0)
        if (text == told && abs(at - expected) < 1) return
        door.say(track.put("at", at))
        told = text
        toldAt = at
        toldWhen = now
    }

    private fun read(from: String, data: MediaMetadata): Media {
        fun text(vararg keys: String) = keys.firstNotNullOfOrNull { key -> clip(data.getText(key)).ifEmpty { null } }.orEmpty()
        val manager = context.packageManager
        val app = try { clip(manager.getApplicationLabel(manager.getApplicationInfo(from, 0))) } catch (_: PackageManager.NameNotFoundException) { "Плеер" }
        return Media(app, text(MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE),
            text(MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE),
            text(MediaMetadata.METADATA_KEY_ALBUM), maxOf(0L, data.getLong(MediaMetadata.METADATA_KEY_DURATION)) / 1000.0, cover(data))
    }

    /** The number of the cover, which goes to the game once; 0 when there is none. */
    private fun cover(data: MediaMetadata): Int {
        val png = try {
            val art = listOf(MediaMetadata.METADATA_KEY_ALBUM_ART, MediaMetadata.METADATA_KEY_ART, MediaMetadata.METADATA_KEY_DISPLAY_ICON)
                .firstNotNullOfOrNull(data::getBitmap) ?: return 0
            ByteArrayOutputStream().also { ThumbnailUtils.extractThumbnail(art, SIDE, SIDE).compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        } catch (_: RuntimeException) { return 0 }  // A picture may be of any kind, or gone by now.
        if (png.size > COVER) return 0
        if (!png.contentEquals(picture)) {
            picture = png
            number++
        }
        if (sent != number) door.say(JSONObject().put("cover", number).put("png", Base64.encodeToString(png, Base64.NO_WRAP)))
        sent = number
        return number
    }

    override fun heard(what: JSONObject) {
        val player = shown?.transportControls
        when (what.optString("do")) {
            "toggle" -> if (plays(shown?.playbackState)) player?.pause() else player?.play()
            "next" -> player?.skipToNext()
            "previous" -> player?.skipToPrevious()
            "seek" -> what.optDouble("to").takeIf { it >= 0 }?.let { player?.seekTo((minOf(it, media?.of ?: 0.0) * 1000).toLong()) }
            "open" -> SERVICES.firstOrNull { it.name == what.optString("name") }?.let {
                show(context, context.packageManager.getLaunchIntentForPackage(it.app) ?: Intent(Intent.ACTION_VIEW, Uri.parse(it.site)))
            }
            "access" -> ask(context)
        }
    }
}
