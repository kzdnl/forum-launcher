package ru.forumminecraft.launcher

import android.app.Service
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.net.LocalServerSocket
import android.net.LocalSocket
import android.os.Binder
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process
import android.os.ResultReceiver
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import com.movtery.zalithlauncher.bridge.LoggerBridge
import com.movtery.zalithlauncher.bridge.ZLBridge
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.RandomAccessFile
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONArray
import org.json.JSONObject

/** Forge starts Java programs one at a time. Android gives each JVM a fresh app process. */
object JavaProcessors {
    private var address: String? = null

    @Synchronized fun start(context: Context): String {
        address?.let { return it }
        val name = "forum-java-" + UUID.randomUUID()
        val server = LocalServerSocket(name)
        Thread({
            while (true) {
                val client = try { server.accept() } catch (_: java.io.IOException) { return@Thread }
                client.use { socket ->
                    if (socket.peerCredentials.uid == Process.myUid()) {
                        runCatching { handle(context, socket) }
                    }
                }
            }
        }, "Forum Java tools").apply { isDaemon = true; start() }
        address = name
        return name
    }

    /**
     * What portablemc asks for: options of Java, the class path, the program and its words. The place
     * of "-cp"; an unknown shape is refused.
     */
    internal fun classpath(args: List<String>): Int {
        val at = args.indexOf("-cp")
        require(at >= 0 && at + 2 < args.size && args.take(at).all { it.startsWith("-D") || it.startsWith("-X") }) {
            "Некорректная команда обработчика"
        }
        require(args[at + 2].matches(Regex("[A-Za-z_$][A-Za-z0-9_$.]*"))) { "Некорректная программа обработчика" }
        return at
    }

    private fun handle(context: Context, socket: LocalSocket) {
        val out = DataOutputStream(socket.outputStream)
        val job = File.createTempFile("java-tool-", ".json", context.cacheDir)
        val log = File(job.path + ".log")
        var code = 1
        var message = ""
        try {
            socket.soTimeout = 30_000
            val input = DataInputStream(socket.inputStream)
            val major = input.readInt()
            require(major in setOf(8, 17, 21, 25))
            val count = input.readInt()
            require(count in 3..4095)
            var remaining = 512 * 1024
            val args = List(count) {
                val length = input.readInt()
                require(length in 0..remaining)
                remaining -= length
                String(ByteArray(length).also { input.readFully(it) }, Charsets.UTF_8)
            }
            val root = File(context.applicationInfo.dataDir).canonicalPath + File.separator
            for (path in args[classpath(args) + 1].split(':')) {
                val file = File(path)
                require(file.canonicalPath.startsWith(root)) { "Файл обработчика лежит вне лаунчера: ${file.name}" }
                require(file.isFile) { "Не хватает файла обработчика: ${file.name}" }
            }
            job.writeText(JSONObject().put("major", major).put("args", JSONArray(args)).toString())
            // Android may close the worker for want of memory before it says a word: once more, then.
            code = runWorker(context, job) ?: runWorker(context, job) ?: KILLED
            if (code != 0 && log.isFile) RandomAccessFile(log, "r").use { file ->
                val length = file.length().coerceAtMost(8192).toInt()
                file.seek(file.length() - length)
                message = String(ByteArray(length).also { file.readFully(it) }, Charsets.UTF_8)
            }
            if (code == KILLED) message += "\nError: Android закрыл установщик, телефону не хватило памяти"
        } catch (e: Exception) {
            message = "${e.stackTraceToString()}\nError: ${e.message ?: "не удалось выполнить обработчик загрузчика"}"
        } finally {
            job.delete()
            log.delete()
        }
        out.writeInt(code)
        out.write(message.toByteArray(Charsets.UTF_8))
        out.flush()
    }

    private const val KILLED = 137

    /** Milliseconds between the tries to start the worker: about a minute in all. */
    private val PAUSES = longArrayOf(300, 700, 1500, 3000, 5000, 8000, 12_000, 15_000, 15_000)

    /** Tries until it works; false when it has not after the last pause. */
    internal fun insist(pauses: LongArray, sleep: (Long) -> Unit = Thread::sleep, attempt: () -> Boolean): Boolean {
        if (attempt()) return true
        for (pause in pauses) {
            sleep(pause)
            if (attempt()) return true
        }
        return false
    }

    /** The code the program ended with; nothing when its process was gone without a word. */
    private fun runWorker(context: Context, job: File): Int? {
        val done = CountDownLatch(1)
        var code: Int? = null
        var pid = 0
        val reply = object : ResultReceiver(Handler(Looper.getMainLooper())) {
            override fun onReceiveResult(resultCode: Int, resultData: Bundle?) {
                code = resultCode
                pid = resultData?.getInt("pid") ?: 0
                done.countDown()
            }
        }
        val connection = object : ServiceConnection {
            override fun onServiceConnected(name: ComponentName, binder: IBinder) {}
            override fun onServiceDisconnected(name: ComponentName) { done.countDown() }
            override fun onNullBinding(name: ComponentName) { done.countDown() }
        }
        val intent = Intent(context, JavaProcessorService::class.java).putExtra("job", job.path).putExtra("reply", reply)
        // A phone that saves its battery may refuse a new process for a while, most of all when the launcher is not on
        // the screen. A refused connection has to be let go too, or the next one is counted on top of it.
        check(insist(PAUSES) {
            context.bindService(intent, connection, Context.BIND_AUTO_CREATE).also { if (!it) runCatching { context.unbindService(connection) } }
        }) { "Android не дал запустить установщик. Откройте лаунчер, не сворачивайте его и повторите" }
        try {
            check(done.await(15, TimeUnit.MINUTES)) { "Истекло время установки загрузчика" }
        } finally {
            context.unbindService(connection)
        }
        // Unbinding destroys this worker. Wait before the next Forge processor requests a new JVM.
        if (pid > 0) {
            repeat(100) {
                try { Os.kill(pid, 0) } catch (e: ErrnoException) {
                    if (e.errno == OsConstants.ESRCH) return code
                    throw e
                }
                Thread.sleep(25)
            }
            error("Предыдущий обработчик Java ещё работает")
        }
        return code
    }
}

class JavaProcessorService : Service() {
    private val finished = AtomicBoolean()
    private var reply: ResultReceiver? = null

    companion object {
        @Volatile private var active: JavaProcessorService? = null
        @JvmStatic fun onJvmExit(code: Int): Boolean {
            val service = active ?: return false
            service.complete(code)
            return true
        }
    }

    @Suppress("DEPRECATION")
    override fun onBind(intent: Intent): IBinder {
        reply = intent.getParcelableExtra("reply")
        active = this
        Thread({
            var log: File? = null
            try {
                val job = File(intent.getStringExtra("job") ?: error("Отсутствует задача")).canonicalFile
                require(job.parentFile == cacheDir.canonicalFile && job.name.startsWith("java-tool-") && job.length() in 1..1_048_576)
                log = File(job.path + ".log").apply { writeText("") }
                val data = JSONObject(job.readText())
                val args = data.getJSONArray("args")
                val runtime = GameRuntime(this, data.getInt("major"))
                runtime.environment()
                ZLBridge.setupExitMethod(applicationContext)
                LoggerBridge.start(log.path)
                ZLBridge.initializeGameExitHook()
                complete(runtime.launchTool(List(args.length()) { args.getString(it) }))
            } catch (t: Throwable) {
                log?.appendText("\n" + t.stackTraceToString())
                complete(1)
            }
        }, "Forge Java").start()
        return Binder()
    }

    private fun complete(code: Int) {
        if (finished.compareAndSet(false, true)) reply?.send(code, Bundle().apply { putInt("pid", Process.myPid()) })
    }

    override fun onDestroy() {
        active = null
        super.onDestroy()
        Process.killProcess(Process.myPid())
    }
}
