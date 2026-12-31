package ru.forumminecraft.launcher

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.system.ErrnoException
import android.system.Os
import com.movtery.zalithlauncher.bridge.ZLBridge
import java.io.File
import java.io.IOException
import java.util.TimeZone
import java.util.zip.ZipInputStream
import org.json.JSONArray
import org.json.JSONObject
import org.lwjgl.glfw.CallbackBridge

/** The launcher brings LWJGL built for Android; one build serves a whole line of versions of the game. */
internal object Lwjgl {
    const val SDL = "3.4.3"
    /** From 26.4 the game checks its shaders by functions that the library beside SDL was built without. This set has them all. */
    const val SHADER_CHECK = "3.4.1"
    private val asked = Regex("/org/lwjgl/lwjgl/(\\d+)\\.(\\d+)")

    /** Minecraft 26.3 changed its window from GLFW to SDL3. Mojang names its builds in its own way: 3.4.3, 3.4.3-mojang. */
    fun usesSdl(paths: List<String>) = paths.any { "/org/lwjgl/lwjgl-sdl/" in it }

    /** From 26.2 the game can draw through Vulkan as well as through OpenGL. */
    fun knowsVulkan(paths: List<String>) = paths.any { "/org/lwjgl/lwjgl-vulkan/" in it }

    /** What turns the shaders of 26.2 into the phone's own. The engine beside GLFW has no such library
     *  under the name LWJGL looks for; the application carries it for the renderer. */
    const val SHADER_CROSS = "libspirv-cross-c-shared.so"

    fun version(paths: List<String>): String {
        if (usesSdl(paths)) return SDL
        val (major, minor) = paths.firstNotNullOfOrNull { asked.find(it)?.destructured } ?: return "3.3.3"
        return if (major.toInt() > 3 || major.toInt() == 3 && minor.toInt() >= 4) "3.4.1" else "3.3.3"
    }

    /** The game's own file: a loader keeps it under the name of its own version. */
    fun client(paths: List<String>) = paths.firstOrNull { "/runtime/versions/" in it && it.endsWith(".jar") }
}

/** The installer and the private game activity use identical versions of Java and LWJGL. */
class GameRuntime(private val context: Context, private val major: Int) {
    private val base = File(context.filesDir, "java-engine/2.9.2-r1")
    private val home = File(base, if (major == 8) "java-8" else "java-$major-r2")
    private val components = File(base, COMPONENTS)
    private val names = File(base, "resolv.conf")
    private val native = File(context.applicationInfo.nativeLibraryDir)
    private val lib = File(home, if (major == 8) "lib/aarch64" else "lib")
    private val server = File(lib, "server")
    private val jli = File(lib, if (major == 8) "jli/libjli.so" else "libjli.so")
    private val libraryPath = listOf(server, jli.parentFile, lib, native).joinToString(":")

    val sdlLibrary get() = File(components, "app_runtime/lwjgl/${Lwjgl.SDL}/natives/arm64-v8a/libSDL3.so")

    companion object {
        /** A phone unpacks the engine again only under a new name: it changes with every change of android-runtime. */
        const val COMPONENTS = "components-sdl343-r6"

        fun usesSdl(plan: JSONObject): Boolean {
            val args = plan.getJSONArray("jvm")
            return Lwjgl.usesSdl((0 until args.length()).map { args.getString(it) })
        }

        @Synchronized fun install(context: Context, major: Int): GameRuntime {
            require(major in setOf(8, 17, 21, 25)) { "Неподдерживаемая версия Java" }
            val runtime = GameRuntime(context, major)
            runtime.installDirectory(runtime.components) { dest ->
                fun copyAsset(path: String, to: File) {
                    val children = context.assets.list(path).orEmpty()
                    if (children.isEmpty()) {
                        context.assets.open(path).use { input -> to.outputStream().use { input.copyTo(it) } }
                    } else {
                        check(to.isDirectory || to.mkdirs())
                        children.forEach { child -> copyAsset("$path/$child", File(to, child)) }
                    }
                }
                copyAsset("forum-engine/components", dest)
            }
            // The engine of an earlier version of the launcher is not started again.
            runtime.base.listFiles { file -> file.name.startsWith("components-") && file != runtime.components ||
                file.name in setOf("java-17", "java-21", "java-25") }?.forEach { it.deleteRecursively() }
            runtime.installDirectory(runtime.home) { dest ->
                ZipInputStream(context.assets.open("forum-engine/java-$major.zip").buffered()).use { zip ->
                    while (true) {
                        val entry = zip.nextEntry ?: break
                        val file = File(dest, entry.name).canonicalFile
                        require(file.path.startsWith(dest.canonicalPath + File.separator))
                        if (entry.isDirectory) check(file.isDirectory || file.mkdirs())
                        else {
                            check(file.parentFile!!.isDirectory || file.parentFile!!.mkdirs())
                            file.outputStream().use { zip.copyTo(it) }
                        }
                    }
                }
                check(File(dest, "release").isFile)
                if (major == 8) PhoneSetup.unpackJava(dest, runtime.native)
            }
            return runtime
        }

        fun privatePlan(context: Context, path: String): File {
            val plan = File(path).canonicalFile
            require(plan.name == "android-session.json" && plan.length() in 1..2_097_152 &&
                plan.parentFile?.name?.matches(Regex("[0-9a-f]{32}")) == true &&
                plan.parentFile?.parentFile?.name == "profiles" &&
                plan.path.startsWith(File(context.applicationInfo.dataDir).canonicalPath + File.separator)) { "Неизвестный игровой профиль" }
            return plan
        }
    }

    private fun installDirectory(target: File, write: (File) -> Unit) {
        if (PhoneSetup.whole(target)) return
        check(base.isDirectory || base.mkdirs())
        val stage = java.nio.file.Files.createTempDirectory(base.toPath(), ".install-").toFile()
        try {
            write(stage)
            PhoneSetup.remember(stage)
            if (target.exists()) target.deleteRecursively()
            check(stage.renameTo(target)) { "Не удалось записать ${target.name}" }
        } finally {
            if (stage.exists()) stage.deleteRecursively()
        }
    }

    fun environment() {
        mapOf("JAVA_HOME" to home.path, "LD_LIBRARY_PATH" to libraryPath,
            "HOME" to context.filesDir.path, "TMPDIR" to context.cacheDir.path,
            "POJAV_NATIVEDIR" to native.path).forEach { (key, value) -> Os.setenv(key, value, true) }
    }

    fun prepareTools() {
        // portablemc extracts Forge installers under std::env::temp_dir(). Not into the cache: a phone
        // short of space empties it while the installer still works with what lies there.
        val unpacked = File(context.filesDir, "installer").apply { mkdirs() }
        Os.setenv("TMPDIR", unpacked.path, true)
        val version = File(home, "release").useLines { lines ->
            lines.first { it.startsWith("JAVA_VERSION=") }.substringAfter('=').trim('"')
        }
        Os.setenv("FORUM_JAVA_SOCKET", JavaProcessors.start(context.applicationContext), true)
        Os.setenv("FORUM_JAVA_MAJOR", major.toString(), true)
        Os.setenv("FORUM_JAVA_VERSION", version, true)
    }

    private fun loadJvm(path: String) {
        ZLBridge.setLdLibraryPath(path)
        for (file in listOf(jli, File(server, "libjvm.so"), File(lib, "libverify.so"), File(lib, "libjava.so"))) {
            check(ZLBridge.dlopen(file.path)) { "OpenJDK: ${file.name}" }
        }
        for (name in listOf("libfreetype.so", "libnet.so", "libnio.so", "libawt.so", "libawt_headless.so", "libfontmanager.so")) {
            val file = File(lib, name)
            if (file.isFile) ZLBridge.dlopen(file.path)
        }
    }

    fun launchTool(toolArgs: List<String>): Int {
        loadJvm(libraryPath)
        check(ZLBridge.chdir(context.cacheDir.path) == 0)
        val args = listOf(File(home, "bin/java").path, "-Djava.home=${home.path}", "-Djava.awt.headless=true",
            "-Duser.home=${context.filesDir.path}", "-Djava.io.tmpdir=${context.cacheDir.path}", "-Xmx768m") + PhoneSetup.machine(768) + toolArgs
        return com.oracle.dalvik.VMLauncher.launchJVM(args.toTypedArray())
    }

    fun launch(planFile: File, width: Int, height: Int, keyboard: String?): Int {
        val plan = JSONObject(planFile.readText())
        val gameDir = File(planFile.parentFile, ".minecraft").canonicalFile
        require(gameDir.isDirectory && gameDir == File(plan.getString("directory")).canonicalFile)
        val version = plan.getString("game")
        val jvm = plan.getJSONArray("jvm").strings().toMutableList()
        val cp = jvm.indexOfFirst { it == "-cp" || it == "-classpath" || it == "--class-path" }
        require(cp >= 0 && cp + 1 < jvm.size) { "В профиле отсутствует classpath" }
        val computer = jvm[cp + 1].split(':')
        val original = PhoneSetup.libraries(computer, File(components, "libraries"))
        val sdl = usesSdl(plan)
        val lwjglVersion = Lwjgl.version(original)
        val lwjgl = File(components, "app_runtime/lwjgl/$lwjglVersion")
        val libs = File(lwjgl, "natives/arm64-v8a")
        val needsLwjgl2 = original.any {
            "/org/lwjgl2/" in it || "/org/lwjgl/lwjgl/lwjgl/" in it || "/org/lwjgl/lwjgl/2." in it
        }
        // The LWJGL 2 bridge exports org.lwjgl and would split that package in a modern Forge module layer.
        val patches = lwjgl.listFiles().orEmpty()
            .filter { it.extension == "jar" && (needsLwjgl2 || it.name != "lwjgl-lwjglx.jar") }
            .sortedWith(compareBy<File> {
                when (it.name) {
                    "lwjgl.jar" -> 0
                    "lwjgl-$lwjglVersion-merged-modules.jar" -> 1
                    "lwjgl-lwjglx.jar" -> 3
                    else -> 2
                }
            }.thenBy { it.name })
        require(patches.isNotEmpty() && File(libs, "liblwjgl.so").isFile)
        jvm[cp+1] = (patches.map { it.path } + original.filterNot { "/org/lwjgl/" in it || "/org/lwjgl2/" in it }).joinToString(":")
        jvm.removeAll { it.startsWith("-Djava.library.path=") || it.startsWith("-Xmx") || it.startsWith("-Xms") }
        val legacy = major == 8
        val memory = ActivityManager.MemoryInfo()
        (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(memory)
        val ram = memory.totalMem / (1024 * 1024)
        val glName = PhoneSetup.rendererLibrary(major)
        val jnaDir = File(components, "runtimes/jna/${PhoneSetup.jnaVersion(original)}/natives/arm64-v8a").takeIf { it.isDirectory } ?: native
        try {
            if (legacy && plan.getString("mainClass").startsWith("net.minecraft.launchwrapper.") && original.any { "/net/minecraftforge/" in it })
                PhoneSetup.quietSplash(gameDir)
            val options = File(gameDir, "options.txt")
            val seen = File(planFile.parentFile, "phone-picture")
            if (!seen.exists()) {
                // A game that has been played here has the picture its player chose.
                if (!File(gameDir, "logs/latest.log").isFile) options.writeText(PhoneSetup.firstPicture(if (options.isFile) options.readText() else "", ram))
                seen.createNewFile()
            }
            if (needsLwjgl2) options.writeText(PhoneSetup.plainKeys(if (options.isFile) options.readText() else ""))
            if (Lwjgl.knowsVulkan(original)) PhoneSetup.throughOpenGl(if (options.isFile) options.readText() else "")?.let(options::writeText)
        } catch (e: IOException) {
            android.util.Log.w("ForumGame", "Настройки старой версии не записаны", e)
        }
        // HotSpot re-executes java if its own server directory is not first.
        val path = if (sdl) listOf(server, jli.parentFile, lib, libs, native).joinToString(":") else "$libraryPath:${libs.path}"
        environment()
        // The renderer keeps the shaders it translated for the next start only when told how many
        // megabytes it may; they lie beside the engine, for another engine translates its own way.
        val display = File(base, "renderer").apply { mkdirs() }
        File(display, "config.json").writeText("""{"maxGlslCacheSize":32}""")
        // Only the GLFW bridge selects its renderer through a setting. prepare.py gave it this name:
        // by the usual one Sodium takes us for another launcher and stops the game.
        if (!sdl) Os.setenv("FORUM_RENDERER", if (legacy) "opengles2" else "opengles3_mobileglues", true)
        (PhoneSetup.renderer(major) + mapOf("LD_LIBRARY_PATH" to path, "MG_DIR_PATH" to display.path,
            "ALSOFT_DRIVERS" to "opensl", "AWTSTUB_WIDTH" to width.toString(),
            "AWTSTUB_HEIGHT" to height.toString())).forEach { (key, value) -> Os.setenv(key, value, true) }
        PhoneSetup.watchNames(context, names)
        // The game takes keys and touches in its own thread. Before 1.13 it asks for them another way.
        if (!sdl) CallbackBridge.nativeSetUseInputStackQueue(!needsLwjgl2)
        loadJvm(path)
        check(ZLBridge.dlopen(File(native, glName).path)) { "Не удалось загрузить рендерер $glName" }
        check(ZLBridge.chdir(gameDir.path) == 0)
        // The launcher sizes the heap by the profile's mods; the device's memory bounds it.
        val heap = plan.optLong("heap", ram / 3).coerceIn(384L, maxOf(768L, ram * 9 / 20))
        val args = mutableListOf(File(home,"bin/java").path, "-Xms${(heap / 4).coerceIn(96L, 512L)}m", "-Xmx${heap}m", "-Djava.home=${home.path}",
            "-Duser.home=${context.filesDir.path}", "-Djava.io.tmpdir=${context.cacheDir.path}", "-Dos.name=Linux",
            // Mods with a library for phones know one by this name, which every launcher for Android gives.
            "-Dos.version=Android-${Build.VERSION.RELEASE}",
            "-Djava.library.path=$path", "-Djna.boot.library.path=${jnaDir.path}",
            "-Dorg.lwjgl.librarypath=${libs.path}", "-Dorg.lwjgl.opengl.libname=${File(native,glName)}",
            "-Dorg.lwjgl.openal.libname=${File(native,"libopenal.so")}", "-Dorg.lwjgl.freetype.libname=${File(libs,"libfreetype.so")}",
            "-Dorg.lwjgl.system.allocator=system", "-Dglfwstub.windowWidth=$width", "-Dglfwstub.windowHeight=$height",
            "-Dglfwstub.initEgl=false", "-Dfml.earlyprogresswindow=false", "-Dlog4j2.formatMsgNoLookups=true")
        args += PhoneSetup.machine(heap)
        calls(native, context.filesDir)?.let { args += it }
        args += PhoneSetup.properties(version, TimeZone.getDefault().id, Build.VERSION.RELEASE, names)
        val cacio = File(components, "components/" + if (legacy) "caciocavallo" else "caciocavallo17")
        val awt = cacio.listFiles().orEmpty().filter { it.extension == "jar" }.sortedBy { it.name }
        if (awt.isNotEmpty()) {
            val prefix = if (legacy) "net.java.openjdk.cacio.ctc" else "com.github.caciocavallosilano.cacio.ctc"
            args += listOf("-Djava.awt.headless=false", "-Dawt.toolkit=$prefix.CTCToolkit",
                "-Djava.awt.graphicsenv=$prefix.CTCGraphicsEnvironment", "-Dcacio.managed.screensize=${width}x$height",
                "-Dcacio.font.fontmanager=sun.awt.X11FontManager", "-Dcacio.font.fontscaler=sun.font.FreetypeFontScaler")
            val first = if (legacy) listOfNotNull(PhoneSetup.oldForgeSupport(home)) else emptyList()
            args += "-Xbootclasspath/" + (if (legacy) "p:" else "a:") + (first + awt).joinToString(":") { it.path }
            if (!legacy) {
                args += "-javaagent:${File(cacio,"cacio-agent.jar").path}"
                for (pkg in listOf("java.awt","java.awt.peer","sun.awt.image","sun.java2d","java.awt.dnd.peer","sun.awt","sun.awt.event","sun.awt.datatransfer","sun.font"))
                    args += "--add-exports=java.desktop/$pkg=ALL-UNNAMED"
                for (pkg in listOf("java.base/java.util","java.base/java.lang.reflect","java.desktop/java.awt","java.desktop/sun.font","java.desktop/sun.java2d"))
                    args += "--add-opens=$pkg=ALL-UNNAMED"
                args += "--add-exports=java.base/sun.security.action=ALL-UNNAMED"
            }
        }
        if (sdl) {
            args += listOf("-Dorg.lwjgl.sdl.libname=${sdlLibrary.path}", "-Dorg.lwjgl.vulkan.libname=libvulkan.so",
                "-Dorg.lwjgl.shaderc.spirv_tools.libname=${File(components, "app_runtime/lwjgl/${Lwjgl.SHADER_CHECK}/natives/arm64-v8a/libshaderc.so")}",
                "-Dorg.lwjgl.openal.libname=${File(libs,"libopenal.so")}")
        } else args += "-Dorg.lwjgl.spvc.libname=${File(native, Lwjgl.SHADER_CROSS)}"
        // The game hears what plays on the phone from its own process; it starts without that too.
        try { args += GameMusic(context, plan.optBoolean("music", true)).flag } catch (_: IOException) { }
        keyboard?.let { args += it }
        // Java counts only the cores awake at this moment and would keep to that number for the whole game.
        args += "-XX:ActiveProcessorCount=${Runtime.getRuntime().availableProcessors()}"
        // Sodium stops the game when LWJGL is not exactly the one of the computer's launcher. The engine's
        // own is newer than Minecraft 1.20 asks for and serves it: the check has nothing to protect here.
        args += "-Dsodium.checks.issue2561=false"
        // Mojang starts 26.3 and newer with these two: the same objects take less memory.
        if (major >= 25) args += listOf("-XX:+UseCompactObjectHeaders", "-XX:+UseStringDeduplication")
        args += jvm
        if (sdl) args += listOf("ru.forumminecraft.engine.SdlMain", File(native, "libforum_main.so").path, sdlLibrary.path)
        args += plan.getString("mainClass")
        args += plan.getJSONArray("args").strings()
        if (sdl) try {
            Lwjgl.client(original)?.let { MobileShader.prepare(gameDir, File(it)) }
        } catch (e: IOException) {
            // The shader changes one picture of the game; without it the game is still worth starting.
            android.util.Log.w("ForumGame", "Шейдер для телефона не подготовлен", e)
        }
        android.util.Log.i("ForumGame", "Minecraft $version · Java $major · $lwjglVersion · ${width}x$height · ${heap} MB")
        return com.oracle.dalvik.VMLauncher.launchJVM(args.toTypedArray())
    }

    /**
     * The word by which Java loads the answers to forbidden system calls (calls.c). It reads the way to an
     * agent only up to the first «=», and the folder of an installed app has two: it goes by a link. The
     * library is opened here first: it has to see the handlers of signals before the engine takes them away.
     */
    private fun calls(native: File, files: File): String? {
        val library = File(native, "libforumcalls.so").takeIf { it.isFile } ?: return null
        val link = File(files, library.name)
        return try {
            System.load(library.path)
            link.delete()
            Os.symlink(library.path, link.path)
            PhoneSetup.agent(link.path)
        } catch (_: ErrnoException) {
            null
        } catch (e: UnsatisfiedLinkError) {
            android.util.Log.w("ForumGame", "The answers to the calls of the system are not connected", e)
            null
        }
    }

    private fun JSONArray.strings() = (0 until length()).map { getString(it) }
}
