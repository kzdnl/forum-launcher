package ru.forumminecraft.launcher

import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.IOException
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipOutputStream

/**
 * What a game made for computers needs to start on a phone. The settings follow the launcher our engine
 * comes from, Zalith Launcher 2, and what Millida Launcher for Android has measured on its players' phones
 * (both GPL-3.0, see NOTICE); a comment says what goes wrong without each.
 */
internal object PhoneSetup {
    private const val MOBILE_GLUES = "libmobileglues.so"
    private const val GL4ES = "libgl4es_114.so"

    /** The word for a library that Java loads with itself; it reads the way there only up to the first «=». */
    fun agent(path: String) = if ('=' in path) null else "-agentpath:$path"

    /** Games of Java 8 draw with the fixed pipeline, and only GL4ES knows it. */
    fun rendererLibrary(major: Int) = if (major == 8) GL4ES else MOBILE_GLUES

    /**
     * GL4ES finds the phone's EGL by itself. LIBGL_EGL with its own name made it look for the driver
     * inside itself and fall in its first line: no game of Java 8 ever opened.
     */
    fun renderer(major: Int): Map<String, String> = if (major == 8) mapOf(
        "LIBGL_ES" to "2", "LIBGL_MIPMAP" to "3", "LIBGL_NORMALIZE" to "1", "LIBGL_NOERROR" to "1",
        "LIBGL_NOINTOVLHACK" to "1", "POJAVEXEC_EGL" to "libEGL.so")
    else mapOf("LIBGL_ES" to "3", "LIBGL_EGL" to MOBILE_GLUES, "POJAVEXEC_EGL" to MOBILE_GLUES, "MG_COUNT_LAUNCH" to "0")

    fun properties(game: String, zone: String, release: String, names: File): List<String> = listOf(
        // A mod that names no encoding reads and writes ASCII without it, and Russian letters are lost.
        "-Dfile.encoding=UTF-8", "-Dsun.stdout.encoding=UTF-8", "-Dsun.stderr.encoding=UTF-8",
        "-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8",
        "-Duser.timezone=$zone", "-Dos.version=Android-$release",
        // Java asks this file where the names of servers are looked up; a phone has no /etc/resolv.conf,
        // and a server known only by its SRV record was not found.
        "-Dext.net.resolvPath=${names.path}",
        // Java starts other programs through a helper of its own, which Android does not let run from the app's folder.
        "-Djdk.lang.Process.launchMechanism=FORK",
        // Java 8 of today no longer trusts the old signature on the game's file, and old Forge takes that for tampering.
        "-Dfml.ignoreInvalidMinecraftCertificates=true", "-Dfml.ignorePatchDiscrepancies=true",
    ) + if (game == "1.7.2") listOf("-Dsort.patch=true") else emptyList() // Forge of 1.7.2 changes a list while it sorts it.

    /**
     * How Java itself behaves on a phone. A word that one of the four versions does not know is passed over,
     * so none of these can keep a game from starting.
     */
    fun machine(heap: Long): List<String> = listOf(
        "-XX:+IgnoreUnrecognizedVMOptions", "-XX:+UnlockExperimentalVMOptions",
        // Java for Android falls (SIGSEGV) while the tables of names grow, which a pack makes them do on entering
        // a world. Large from the beginning they do not grow, and without these processor commands they hold.
        "-XX:-UseLSE", "-XX:SymbolTableSize=${if (heap >= LARGE) 2097152 else 262144}", "-XX:StringTableSize=${if (heap >= LARGE) 1048576 else 131072}",
        // Each of these stopped the picture for one to three seconds on a weak phone.
        "-XX:MetaspaceSize=192M", "-XX:+ExplicitGCInvokesConcurrent",
        // A repeated error keeps its stack in the log, without which its cause is not found.
        "-XX:-OmitStackTraceInFastThrow",
        // The fast network parts of the game are made for Linux on a computer; a phone cannot load them.
        "-Dio.netty.transport.noNative=true",
    )

    private const val LARGE = 1536L

    private const val VERIFIER = "sun/security/util/ManifestEntryVerifier"

    /**
     * Forge for 1.13 to 1.16.5 made before March 2022 asks Java 8 for a constructor that Java dropped in update 321:
     * the game closed with NoSuchMethodError before its window. Java gets it back in a jar that stands before its own.
     */
    fun oldForgeSupport(home: File): File? {
        val jar = File(home, "lib/forum-verifier.jar")
        if (jar.isFile) return jar
        val original = ZipFile(File(home, "lib/rt.jar")).use { zip ->
            zip.getInputStream(zip.getEntry("$VERIFIER.class") ?: return null).use { it.readBytes() }
        }
        val part = File(jar.path + ".part")
        ZipOutputStream(part.outputStream()).use { zip ->
            zip.putNextEntry(ZipEntry("$VERIFIER.class"))
            zip.write(withShortConstructor(original) ?: return null)
            zip.closeEntry()
        }
        if (!part.renameTo(jar)) throw IOException("Не удалось записать ${jar.name}")
        return jar
    }

    /** The class with `C(Manifest man) { this(man, null); }` added; null when it has no constructor of a manifest and a name. */
    fun withShortConstructor(original: ByteArray): ByteArray? {
        val full = "(Ljava/util/jar/Manifest;Ljava/lang/String;)V"
        val data = DataInputStream(ByteArrayInputStream(original))
        val at = { original.size - data.available() }
        data.skipBytes(8)
        val count = data.readUnsignedShort()
        var known = false
        var index = 1
        while (index < count) {
            when (val tag = data.readUnsignedByte()) {
                1 -> known = data.readUTF() == full || known
                3, 4, 9, 10, 11, 12, 17, 18 -> data.skipBytes(4)
                5, 6 -> { data.skipBytes(8); index++ }
                7, 8, 16, 19, 20 -> data.skipBytes(2)
                15 -> data.skipBytes(3)
                else -> throw IOException("Класс Java не разобран: $tag")
            }
            index++
        }
        if (!known) return null
        val pool = at()
        data.skipBytes(2)
        val self = data.readUnsignedShort()
        data.skipBytes(2)
        data.skipBytes(2 * data.readUnsignedShort())
        repeat(data.readUnsignedShort()) {
            data.skipBytes(6)
            repeat(data.readUnsignedShort()) { data.skipBytes(2); data.skipBytes(data.readInt()) }
        }
        val methods = at()
        val out = ByteArrayOutputStream()
        DataOutputStream(out).apply {
            write(original, 0, 8)
            writeShort(count + 6)
            write(original, 10, pool - 10)
            for (text in listOf("(Ljava/util/jar/Manifest;)V", "<init>", full, "Code")) { writeByte(1); writeUTF(text) }
            writeByte(12); writeShort(count + 1); writeShort(count + 2)
            writeByte(10); writeShort(self); writeShort(count + 4)
            write(original, pool, methods - pool)
            writeShort(data.readUnsignedShort() + 1)
            // public C(Manifest): aload_0, aload_1, aconst_null, invokespecial, return.
            writeShort(1); writeShort(count + 1); writeShort(count); writeShort(1)
            writeShort(count + 3); writeInt(19); writeShort(3); writeShort(2); writeInt(7)
            writeByte(0x2a); writeByte(0x2b); writeByte(0x01); writeByte(0xb7); writeShort(count + 5); writeByte(0xb1)
            writeShort(0); writeShort(0)
            write(original, methods + 2, original.size - methods - 2)
        }
        return out.toByteArray()
    }

    private class Replacement(folder: String, val file: String, val old: (Int, Int) -> Boolean) {
        val path = Regex("/$folder/(\\d+)\\.(\\d+)[^/]*/")
    }

    private val replacements = listOf(
        Replacement("net/java/dev/jna/jna", "jna-5.13.0.jar") { major, minor -> major < 5 || major == 5 && minor < 13 },
        Replacement("com/github/oshi/oshi-core", "oshi-core-6.3.0.jar") { major, minor -> major == 6 && minor == 2 },
        Replacement("org/ow2/asm/asm-all", "asm-all-5.0.4.jar") { major, _ -> major < 5 },
    )

    /** The engine holds native parts of JNA from 5.13 on only; OSHI 6.2 and ASM 4 fall on a phone. The next versions serve the same games. */
    fun libraries(paths: List<String>, folder: File): List<String> = paths.map { path ->
        replacements.firstOrNull { it.path.find(path)?.destructured?.let { (major, minor) -> it.old(major.toInt(), minor.toInt()) } == true }
            ?.let { File(folder, it.file).path } ?: path
    }.distinct()

    private val jna = Regex("/net/java/dev/jna/jna/([^/]+)/|\\bjna-(\\d[^/]*)\\.jar$")

    /** The folder of the engine with the native part of the game's JNA. Mojang's own builds differ for Windows only. */
    fun jnaVersion(paths: List<String>): String? = paths.firstNotNullOfOrNull { jna.find(it) }
        ?.groupValues?.drop(1)?.first { it.isNotEmpty() }?.removeSuffix("-mojang")

    /** The loading picture of old Forge draws from a second thread with a context of its own, on which GL4ES falls. */
    fun quietSplash(game: File) {
        val file = File(game, "config/splash.properties")
        val lines = if (file.isFile) file.readLines() else emptyList()
        if (lines.any { it.trim() == "enabled=false" }) return
        if (file.parentFile?.isDirectory != true && file.parentFile?.mkdirs() != true) return
        file.writeText((lines.filterNot { it.trim().startsWith("enabled=") } + "enabled=false").joinToString("\n", postfix = "\n"))
    }

    /**
     * Before 1.13 a typed letter reaches the game as the key of the same number: a capital W switched the
     * full screen, @ began a broadcast. A phone has no use for these keys.
     */
    fun plainKeys(options: String): String {
        val set = linkedMapOf("fullscreen" to "false", "key_key.fullscreen" to "0", "key_key.streamStartStop" to "0", "key_key.streamPauseUnpause" to "0")
        val kept = options.lineSequence().filter { it.isNotBlank() && it.substringBefore(':') !in set }.toList()
        return (kept + set.map { (key, value) -> "$key:$value" }).joinToString("\n", postfix = "\n")
    }

    /**
     * What a pack or the game itself draws at first is meant for a computer. A phone draws it slowly, and with
     * less memory Android closes the game. Distances only go down; from then on they are the player's.
     */
    fun firstPicture(options: String, ram: Long): String {
        val have = options.lineSequence().filter { ':' in it }.associate { it.substringBefore(':') to it.substringAfter(':') }
        fun least(key: String, value: Int) = key to minOf(have[key]?.trim()?.toIntOrNull() ?: value, value).toString()
        val weak = ram < 4608
        val set = linkedMapOf(
            least("renderDistance", when { ram < 3000 -> 4; weak -> 5; ram < 6656 -> 6; else -> 8 }),
            least("simulationDistance", if (ram < 6656) 5 else 6),
        )
        if (weak) set += mapOf("particles" to "2", "entityDistanceScaling" to "0.5", "entityShadows" to "false",
            "graphicsMode" to "0", "fancyGraphics" to "false", "biomeBlendRadius" to "0")
        val kept = options.lineSequence().filter { it.isNotBlank() && it.substringBefore(':') !in set }.toList()
        return (kept + set.map { (key, value) -> "$key:$value" }).joinToString("\n", postfix = "\n")
    }

    /**
     * Left to itself, Minecraft 26.4 tries Vulkan first, and few phones have all of it that the game asks for.
     * OpenGL draws on every one. What the player has chosen in the game's settings stays. Null when there is nothing to change.
     */
    fun throughOpenGl(options: String): String? {
        val key = "preferredGraphicsBackend"
        val lines = options.lineSequence().filter { it.isNotBlank() }.toList()
        val now = lines.lastOrNull { it.substringBefore(':') == key }?.substringAfter(':')?.trim()
        if (now != null && now != "\"default\"" && now != "default") return null
        return (lines.filter { it.substringBefore(':') != key } + "$key:\"opengl\"").joinToString("\n", postfix = "\n")
    }

    /** Java reads only addresses of the fourth version here. The public ones answer when the network names none. */
    fun nameServers(system: List<String>): String =
        (system.filter { ':' !in it } + listOf("77.88.8.8", "1.1.1.1")).distinct().joinToString("\n", postfix = "\n") { "nameserver $it" }

    /** Keeps the list of name servers true while the phone goes from one network to another. */
    fun watchNames(context: Context, file: File) {
        val net = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        fun write(link: LinkProperties?) {
            try {
                file.writeText(nameServers(link?.dnsServers.orEmpty().mapNotNull { it.hostAddress }))
            } catch (e: IOException) {
                android.util.Log.w("ForumGame", "Адреса серверов имён не записаны", e)
            }
        }
        write(net.getLinkProperties(net.activeNetwork))
        net.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            override fun onLinkPropertiesChanged(network: Network, link: LinkProperties) = write(link)
        })
    }

    private const val LIST = ".files"

    /** Writes down what was unpacked, for the check at every start. */
    fun remember(folder: File) {
        val lines = folder.walk().filter { it.isFile }.map { "${it.length()} ${it.relativeTo(folder).invariantSeparatorsPath}" }.sorted().toList()
        File(folder, LIST).writeText(lines.joinToString("\n"))
    }

    /** Whether every unpacked file is still there at its full length: a full phone and a cleaner leave some cut or gone, and Java then falls without a word. */
    fun whole(folder: File): Boolean {
        val list = File(folder, LIST)
        return list.isFile && list.readLines().all { line ->
            File(folder, line.substringAfter(' ')).run { isFile && length().toString() == line.substringBefore(' ') }
        }
    }

    /** Java 8 comes with its classes packed. The engine brings the program that unpacks them; it removes what it has done. */
    fun unpackJava(home: File, native: File) {
        val packed = home.walk().filter { it.isFile && it.name.endsWith(".jar.pack") }.toList()
        for (pack in packed) {
            val jar = File(pack.path.removeSuffix(".pack"))
            // A half of a file left by a stopped start must not pass for the whole.
            val part = File(jar.path + ".part")
            val work = ProcessBuilder(File(native, "libunpack200.so").path, pack.path, part.path).redirectErrorStream(true).start()
            val said = work.inputStream.bufferedReader().readText()
            val code = work.waitFor()
            if (code != 0 || part.length() == 0L || !part.renameTo(jar)) throw IOException("Java не распаковалась: ${pack.name}, код $code ${said.take(200)}")
            pack.delete()
        }
    }
}
