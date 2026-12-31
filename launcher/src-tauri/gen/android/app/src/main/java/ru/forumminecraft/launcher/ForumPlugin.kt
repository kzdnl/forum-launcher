package ru.forumminecraft.launcher

import android.Manifest
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.provider.OpenableColumns
import android.util.Base64
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.result.ActivityResult
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import org.json.JSONArray
import java.io.File
import java.io.IOException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlin.concurrent.thread

@InvokeArg
class SecretArgs { lateinit var key: String; var value: String? = null }
@InvokeArg
class JavaArgs { var major: Int = 0 }
@InvokeArg
class PlayArgs { lateinit var plan: String }
@InvokeArg
class ReadyArgs { lateinit var title: String }
@InvokeArg
class AwakeArgs { var title: String? = null; var text: String? = null; var done: Long? = null; var total: Long? = null }
@InvokeArg
class UpdateArgs { lateinit var path: String }
@InvokeArg
class NearbyArgs { var on: Boolean = false; lateinit var id: String; var beacon: String? = null; lateinit var heard: Channel }
@InvokeArg
class PageArgs { var page: String? = null }
@InvokeArg
class FileArgs { lateinit var path: String; lateinit var name: String }
@InvokeArg
class FilmArgs { lateinit var path: String; var cover: String? = null }
@InvokeArg
class OnArgs { var on: Boolean = false }

@TauriPlugin
class ForumPlugin(private val activity: Activity) : Plugin(activity) {
    // The names of the first launchers: the player's sign-in lies under them.
    private val alias = "forum-launcher-session-v1"
    private val prefs = activity.getSharedPreferences("forum-account", Activity.MODE_PRIVATE)
    init {
        Tongue.open(activity)
        Game.look(activity)
    }
    @Synchronized private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
    @Command
    fun writeSecret(invoke: Invoke) {
        try {
            val a = invoke.parseArgs(SecretArgs::class.java)
            require(a.key in setOf("pair", "session"))
            val ed = prefs.edit()
            val value = a.value
            if (value == null) ed.remove(a.key) else {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, key())
                ed.putString(a.key, Base64.encodeToString(cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP))
            }
            check(ed.commit())
            invoke.resolve(JSObject())
        } catch (e: Exception) { invoke.reject("Не удалось сохранить подключение", e) }
    }
    @Command
    fun readSecret(invoke: Invoke) {
        try {
            val a = invoke.parseArgs(SecretArgs::class.java)
            require(a.key in setOf("pair", "session"))
            val result = JSObject()
            prefs.getString(a.key, null)?.let {
                val bytes = Base64.decode(it, Base64.NO_WRAP)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, 12))
                result.put("value", String(cipher.doFinal(bytes, 12, bytes.size - 12), Charsets.UTF_8))
            }
            invoke.resolve(result)
        } catch (e: Exception) { invoke.reject("Не удалось прочитать подключение", e) }
    }
    // The partner program pays once per phone: the launcher hashes this id before it leaves.
    @Command
    fun deviceId(invoke: Invoke) {
        val result = JSObject()
        Settings.Secure.getString(activity.contentResolver, Settings.Secure.ANDROID_ID)?.let { result.put("value", it) }
        invoke.resolve(result)
    }
    /** The phone in a line, and what broke this side since the last question. */
    @Command
    fun system(invoke: Invoke) {
        invoke.resolve(JSObject().put("value", Faults.system()).put("fault", Faults.take(activity).orEmpty()).put("ended", Faults.lastEnd(activity).orEmpty()))
    }
    /** Whether the player pays for the megabytes of the network the phone is on. */
    @Command
    fun metered(invoke: Invoke) {
        val net = activity.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        invoke.resolve(JSObject().put("metered", net.isActiveNetworkMetered))
    }
    @Command
    fun prepareJava(invoke: Invoke) {
        val major = invoke.parseArgs(JavaArgs::class.java).major
        // Android on a computer translates the code of phones as it goes, and Java, which writes code of its own, falls at once.
        if (!Build.SUPPORTED_ABIS.first().startsWith("arm")) {
            invoke.reject("Это Android на компьютере: Java игры в нём не запускается. Для Windows есть свой mcLauncher: mcdev.su/launcher/")
            return
        }
        Thread {
            try {
                val runtime = GameRuntime.install(activity, major)
                runtime.prepareTools()
                invoke.resolve(JSObject().put("java", File(activity.applicationInfo.nativeLibraryDir, "libforumjava.so").absolutePath))
            } catch (e: Exception) { invoke.reject("Не удалось подготовить Java: " + e.message, e) }
        }.start()
    }

    // A game that got ready while the player was in another app opens when they are back.
    @Command
    fun gameReady(invoke: Invoke) {
        Game.ready(activity, invoke.parseArgs(ReadyArgs::class.java).title) { invoke.resolve(JSObject()) }
    }

    @Command
    fun playJava(invoke: Invoke) {
        try {
            val plan = GameRuntime.privatePlan(activity, invoke.parseArgs(PlayArgs::class.java).plan)
            Game.play(activity, plan.path) { error -> if (error == null) invoke.resolve(JSObject()) else invoke.reject(error) }
        } catch (e: Exception) { invoke.reject("Не удалось открыть игру", e) }
    }

    @Command
    fun gameFront(invoke: Invoke) {
        if (Game.front()) invoke.resolve(JSObject()) else invoke.reject("Игра уже закрыта")
    }

    /** Ends the game for another one; answers once it is gone. */
    @Command
    fun gameClose(invoke: Invoke) = Game.close { invoke.resolve(JSObject()) }

    // A download keeps going with the launcher in the background: the service shows its
    // progress and holds the device awake until the launcher lets it sleep again.
    @Command
    fun stayAwake(invoke: Invoke) {
        try {
            val title = invoke.parseArgs(AwakeArgs::class.java).title ?: "Загрузка"
            askNotifications()
            DownloadService.start(activity, title)
            invoke.resolve(JSObject())
        } catch (e: Exception) { invoke.reject("Фоновая загрузка недоступна", e) }
    }
    @Command
    fun awakeProgress(invoke: Invoke) {
        val a = invoke.parseArgs(AwakeArgs::class.java)
        DownloadService.progress(activity, a.text ?: "", a.done ?: -1, a.total ?: -1)
        invoke.resolve(JSObject())
    }
    @Command
    fun letSleep(invoke: Invoke) {
        DownloadService.stop()
        invoke.resolve(JSObject())
    }
    // «Игроки рядом»: Wi-Fi hands the app the local network's broadcasts only while it
    // holds this lock, so it is held exactly while the player looks for players nearby.
    // Bluetooth finds those who share no network with this phone.
    private var multicast: WifiManager.MulticastLock? = null
    private var bluetooth: BluetoothNeighbours? = null
    private var seen = true
    @Command
    fun nearby(invoke: Invoke) {
        try {
            val a = invoke.parseArgs(NearbyArgs::class.java)
            if (a.on && bluetooth == null) bluetooth = BluetoothNeighbours(activity.applicationContext, a.heard::send).apply { place(seen, MainActivity.playing) }
            bluetooth?.say(a.on, a.id, a.beacon)
            if (a.on) {
                if (multicast == null) {
                    val wifi = activity.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
                    multicast = wifi.createMulticastLock("mcdev-nearby").apply { setReferenceCounted(false); acquire() }
                }
            } else {
                multicast?.release()
                multicast = null
            }
            invoke.resolve(JSObject())
        } catch (e: Exception) { invoke.reject("Поиск игроков рядом недоступен", e) }
    }
    // Android tells the island of the game what plays once the player allows it (GameMusic.kt).
    @Command
    fun musicState(invoke: Invoke) {
        invoke.resolve(JSObject().put("access", GameMusic.may(activity)))
    }
    @Command
    fun musicAccess(invoke: Invoke) {
        if (GameMusic.ask(activity)) invoke.resolve(JSObject())
        else invoke.reject("Откройте в настройках Android доступ к уведомлениям и включите mcLauncher")
    }
    /** The settings of the phone: what lends it memory from its storage only the player can turn on. */
    @Command
    fun openSettings(invoke: Invoke) {
        val page = invoke.parseArgs(PageArgs::class.java).page
        val opened = listOf(page, Settings.ACTION_SETTINGS).filterNot { it.isNullOrEmpty() }.any { runCatching { activity.startActivity(Intent(it)) }.isSuccess }
        if (opened) invoke.resolve(JSObject()) else invoke.reject("Не удалось открыть настройки Android")
    }
    override fun onPause(activity: AppCompatActivity) {
        seen = false
        Game.seen(false)
        bluetooth?.place(false, MainActivity.playing)
    }
    override fun onResume(activity: AppCompatActivity) {
        seen = true
        Game.seen(true)
        bluetooth?.place(true, false)
        if (prefs.contains("asked-nearby") && BluetoothNeighbours.missing(activity).isEmpty()) prefs.edit().remove("asked-nearby").apply()
    }

    // The next thing this phone needs before it finds players nearby: the player's leave,
    // Bluetooth itself, or before Android 12 the location switch. What the player has done
    // shows when the launcher is back on the screen.
    @Command
    fun nearbyAllow(invoke: Invoke) {
        try {
            val missing = BluetoothNeighbours.missing(activity)
            val asked = prefs.getStringSet("asked-nearby", null).orEmpty()
            val state = BluetoothNeighbours.state(activity)
            when {
                missing.any { it !in asked || activity.shouldShowRequestPermissionRationale(it) } -> {
                    prefs.edit().putStringSet("asked-nearby", asked + missing).apply()
                    activity.requestPermissions(missing.toTypedArray(), 4208)
                }
                // Android asks twice at most, after that only its settings help.
                missing.isNotEmpty() -> activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.packageName)))
                state == "off" -> activity.startActivity(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
                state == "place-off" -> activity.startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))
            }
            invoke.resolve(JSObject())
        } catch (e: Exception) { invoke.reject("Не удалось открыть настройки Android", e) }
    }
    // The progress notification needs the permission from Android 13; asked once.
    private fun askNotifications() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || prefs.getBoolean("asked-notifications", false)) return
        if (activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return
        prefs.edit().putBoolean("asked-notifications", true).apply()
        activity.runOnUiThread { activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 4207) }
    }

    // Archives of worlds. Android shows its own window for the place of a file, on the phone or in a
    // cloud, and lets the launcher read or write that one file: it asks for no permission.
    @Command
    fun saveFile(invoke: Invoke) {
        val args = invoke.parseArgs(FileArgs::class.java)
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip").putExtra(Intent.EXTRA_TITLE, args.name)
        ask(invoke, intent, "fileSaved")
    }

    @ActivityCallback
    fun fileSaved(invoke: Invoke, result: ActivityResult) = away(invoke, "Не удалось сохранить архив") {
        val uri = result.data?.data?.takeIf { result.resultCode == Activity.RESULT_OK } ?: return@away JSObject().put("saved", false)
        // Only what the launcher itself keeps goes out this way.
        val file = File(invoke.parseArgs(FileArgs::class.java).path).canonicalFile
        require(file.path.startsWith(activity.dataDir.canonicalPath + File.separator) && file.name.endsWith(".zip", true) && file.isFile)
        val out = activity.contentResolver.openOutputStream(uri, "w") ?: throw IOException("No place to write to")
        out.use { to -> file.inputStream().use { it.copyTo(to, 1 shl 16) } }
        JSObject().put("saved", true)
    }

    @Command
    fun openFile(invoke: Invoke) {
        // Many file managers know a ZIP under a type of their own: the launcher looks inside anyway.
        ask(invoke, Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), "fileOpened")
    }

    @ActivityCallback
    fun fileOpened(invoke: Invoke, result: ActivityResult) = away(invoke, "Не удалось открыть архив") {
        val uri = result.data?.data?.takeIf { result.resultCode == Activity.RESULT_OK } ?: return@away JSObject()
        val name = activity.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }
        val copy = File.createTempFile("world", ".zip", activity.cacheDir)
        try {
            val from = activity.contentResolver.openInputStream(uri) ?: throw IOException("Nothing to read")
            from.use { source -> copy.outputStream().use { source.copyTo(it, 1 shl 16) } }
        } catch (e: Exception) {
            copy.delete()
            throw e
        }
        JSObject().put("path", copy.path).put("name", name ?: "Мир")
    }

    // Films. The player's own videos, music and pictures come in as copies, because Android lends a file
    // for a while only; what is ready goes to the gallery or to another app.
    @Command
    fun pickFilms(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("video/*", "image/*", "audio/*")).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        ask(invoke, intent, "filmsPicked")
    }

    @ActivityCallback
    fun filmsPicked(invoke: Invoke, result: ActivityResult) = away(invoke, "Не удалось взять файлы") {
        val data = result.data?.takeIf { result.resultCode == Activity.RESULT_OK }
        val chosen = data?.clipData?.let { all -> List(all.itemCount) { all.getItemAt(it).uri } } ?: listOfNotNull(data?.data)
        val folder = mine(invoke.parseArgs(FilmArgs::class.java).path)
        val files = Films.take(activity, chosen, folder) { activity.runOnUiThread { Toast.makeText(activity, said("Беру файлы в редактор…"), Toast.LENGTH_LONG).show() } }
        JSObject().put("files", JSONArray(files.map { it.path }))
    }

    @Command
    fun filmToGallery(invoke: Invoke) {
        // Before Android 10 a program asks for the whole storage to put a file there, so the player shows the place.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            val name = File(invoke.parseArgs(FilmArgs::class.java).path).name
            return ask(invoke, Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/mp4").putExtra(Intent.EXTRA_TITLE, name), "filmPlaced")
        }
        away(invoke, "Не удалось сохранить в галерею") {
            val args = invoke.parseArgs(FilmArgs::class.java)
            Films.toGallery(activity, mine(args.path))
            args.cover?.let { Films.toGallery(activity, mine(it)) }
            JSObject().put("given", true)
        }
    }

    @ActivityCallback
    fun filmPlaced(invoke: Invoke, result: ActivityResult) = away(invoke, "Не удалось сохранить ролик") {
        val uri = result.data?.data?.takeIf { result.resultCode == Activity.RESULT_OK } ?: return@away JSObject().put("given", false)
        Films.write(activity, mine(invoke.parseArgs(FilmArgs::class.java).path), uri)
        JSObject().put("given", true)
    }

    @Command
    fun shareFilm(invoke: Invoke) {
        try {
            val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.updates", mine(invoke.parseArgs(FilmArgs::class.java).path))
            val intent = Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            // The window of the choice shows the first picture of the film when it may read it too.
            intent.clipData = ClipData.newRawUri("", uri)
            activity.startActivity(Intent.createChooser(intent, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            invoke.resolve(JSObject().put("given", true))
        } catch (e: Exception) { invoke.reject("Не удалось поделиться роликом", e) }
    }

    /** The page begins to save a film, or has done with it: the screen stays on and the page is not put to sleep. */
    @Command
    fun filming(invoke: Invoke) {
        val on = invoke.parseArgs(OnArgs::class.java).on
        MainActivity.filming = on
        activity.runOnUiThread {
            if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            invoke.resolve(JSObject())
        }
    }

    /** Only what the launcher itself keeps goes out, and only there things come in. */
    private fun mine(path: String): File = File(path).canonicalFile.also { require(it.path.startsWith(activity.dataDir.canonicalPath + File.separator)) }

    private fun ask(invoke: Invoke, intent: Intent, then: String) = activity.runOnUiThread {
        try { startActivityForResult(invoke, intent, then) }
        catch (e: Exception) { invoke.reject("На телефоне нет приложения для выбора файлов", e) }
    }

    /** Files of worlds are large: they are carried on a thread of their own. */
    private fun away(invoke: Invoke, sorry: String, act: () -> JSObject) {
        thread(name = "world file") {
            try { invoke.resolve(act()) }
            catch (e: Exception) { invoke.reject(if (e is IOException && activity.cacheDir.usableSpace < (64 shl 20)) "На телефоне закончилось место" else sorry, e) }
        }
    }

    // The downloaded and checked update goes to the system installer. Android keeps the
    // app's data because every release is signed with the same key.
    @Command
    fun installUpdate(invoke: Invoke) {
        try {
            val file = File(invoke.parseArgs(UpdateArgs::class.java).path).canonicalFile
            val dir = File(activity.cacheDir, "updates").canonicalFile
            require(file.parentFile == dir && file.name.endsWith(".apk") && file.isFile)
            if (!activity.packageManager.canRequestPackageInstalls()) {
                activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName)))
                invoke.resolve(JSObject().put("permission", true))
                return
            }
            val uri = FileProvider.getUriForFile(activity, activity.packageName + ".updates", file)
            activity.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
            )
            invoke.resolve(JSObject().put("started", true))
        } catch (e: Exception) { invoke.reject("Не удалось открыть установку обновления", e) }
    }
}
