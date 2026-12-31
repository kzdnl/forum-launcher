package ru.forumminecraft.launcher

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class EngineTest {
    private fun library(module: String, version: String) =
        "/data/user/0/app/files/runtime/libraries/org/lwjgl/$module/$version/$module-$version.jar"

    @Test
    fun theGameGetsTheLwjglOfItsLine() {
        assertEquals("3.3.3", Lwjgl.version(listOf(library("lwjgl", "3.3.1"))))
        assertEquals("3.3.3", Lwjgl.version(listOf(library("lwjgl", "3.2.2"))))
        assertEquals("3.4.1", Lwjgl.version(listOf(library("lwjgl", "3.4.1"))))
        assertEquals("3.3.3", Lwjgl.version(listOf("/data/lwjgl/lwjgl/2.9.4/lwjgl-2.9.4.jar")))
    }

    @Test
    fun aWindowOfSdlIsKnownByAnyNameOfItsBuild() {
        for (version in listOf("3.4.3", "3.4.3-mojang", "3.5.0")) {
            val paths = listOf(library("lwjgl", version), library("lwjgl-sdl", version))
            assertTrue(version, Lwjgl.usesSdl(paths))
            assertEquals(version, Lwjgl.SDL, Lwjgl.version(paths))
        }
        assertFalse(Lwjgl.usesSdl(listOf(library("lwjgl", "3.4.1"), library("lwjgl-glfw", "3.4.1"))))
        assertTrue(Lwjgl.knowsVulkan(listOf(library("lwjgl", "3.4.1"), library("lwjgl-vulkan", "3.4.1"))))
        assertFalse(Lwjgl.knowsVulkan(listOf(library("lwjgl", "3.3.3"))))
    }

    /** Minecraft 26.2 loads this library before its window and started on no phone without it. */
    @Test
    fun theShaderLibraryHasAllThatTheGameCalls() {
        val engine = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "build/generated/forumEngine") }.first { it.isDirectory }
        val library = String(File(engine, "jniLibs/arm64-v8a/${Lwjgl.SHADER_CROSS}").readBytes(), Charsets.ISO_8859_1)
        for (line in listOf("3.3.3", "3.4.1")) {
            val binding = File(engine, "assets/forum-engine/components/app_runtime/lwjgl/$line/lwjgl-spvc.jar")
            val calls = java.util.zip.ZipFile(binding).use { zip ->
                val names = zip.getInputStream(zip.getEntry("org/lwjgl/util/spvc/Spvc\$Functions.class")).readBytes()
                Regex("spvc_[a-z0-9_]+").findAll(String(names, Charsets.ISO_8859_1)).map { it.value }.toSet()
            }
            assertTrue(calls.size > 100)
            assertEquals(line, emptyList<String>(), calls.filter { "\u0000$it\u0000" !in library })
        }
    }

    @Test
    fun theGamesOwnFileIsFoundUnderTheNameOfItsLoader() {
        val own = "/data/user/0/app/files/runtime/versions/fabric-26.3-0.20.1/fabric-26.3-0.20.1.jar"
        assertEquals(own, Lwjgl.client(listOf(library("lwjgl", "3.4.3"), own)))
        assertNull(Lwjgl.client(listOf(library("lwjgl", "3.4.3"))))
    }

    /** Forge gives every library a module of its own: no game with SDL started under it until 1.5.1. */
    @Test
    fun theWindowLibraryReadsTheModuleItCalls() {
        val app = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "build/generated/forumSdl") }.first { it.isDirectory }
        val library = File(app, "assets/forum-engine/components/app_runtime/lwjgl/${Lwjgl.SDL}/lwjgl-sdl.jar")
        // Android has no java.lang.module, the Java that runs the tests has.
        val finder = Class.forName("java.lang.module.ModuleFinder")
        val found = finder.getMethod("findAll").invoke(finder.getMethod("of", Array<java.nio.file.Path>::class.java).invoke(null, arrayOf(library.toPath()))) as Set<*>
        val module = Class.forName("java.lang.module.ModuleReference").getMethod("descriptor").invoke(found.single())
        val reads = Class.forName("java.lang.module.ModuleDescriptor").getMethod("requires").invoke(module) as Set<*>
        assertTrue(reads.toString(), reads.any { "$it" == "org.lwjgl.glfw" })
    }

    /** A phone with the engine of an earlier launcher keeps it until the folder has another name. */
    @Test
    fun aChangedEngineIsUnpackedAgain() {
        val source = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "android-runtime") }.first { File(it, "prepare.py").isFile }
        val parts = source.listFiles { file -> file.isFile }!!.sortedBy { it.name }.joinToString("") { it.readText().replace("\r\n", "\n") }
        val digest = java.security.MessageDigest.getInstance("SHA-256").digest(parts.toByteArray()).joinToString("") { "%02x".format(it) }
        assertEquals("android-runtime has changed: write the new digest here, and give GameRuntime.COMPONENTS a new name when what is unpacked has changed",
            "components-sdl343-r6" to "580a5a3f8b98ffe9993fe5c78a23faa3bbabc4f1ef97aab762530db84dd80ebc", GameRuntime.COMPONENTS to digest)
    }

    /** The name is written into the finished engine by prepare.py, and Sodium stops the game at the sight of the usual one. */
    @Test
    fun theRendererIsAskedForByOurOwnName() {
        val launcher = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "android-runtime/prepare.py").isFile }
        val names = Regex("""RENDERER = \(b"(\w+)", b"(\w+)"\)""").find(File(launcher, "android-runtime/prepare.py").readText())!!.groupValues
        assertEquals(names[1].length, names[2].length)
        val sources = File(launcher, "src-tauri/gen/android/app/src/main/java").walk().filter { it.extension == "kt" }.map { it.readText() }.toList()
        assertTrue(sources.any { "Os.setenv(\"${names[2]}\"" in it })
        assertFalse(sources.any { "\"${names[1]}\"" in it })
    }

    /** GL4ES that is told to take EGL from GL4ES calls an address of nothing: no game of Java 8 opened until 1.2.3. */
    @Test
    fun javaIsGivenAWayWithoutSigns() {
        assertEquals("-agentpath:/data/user/0/app/files/libforumcalls.so", PhoneSetup.agent("/data/user/0/app/files/libforumcalls.so"))
        // The folder of an installed app: Java would look for «/data/app/~~iOJX».
        assertNull(PhoneSetup.agent("/data/app/~~iOJX==/app-NJdF==/lib/arm64/libforumcalls.so"))
    }

    @Test
    fun noRendererLooksForTheDriverInsideItself() {
        val old = PhoneSetup.renderer(8)
        assertFalse("LIBGL_EGL" in old)
        assertEquals("libEGL.so", old["POJAVEXEC_EGL"])
        assertEquals("2", old["LIBGL_ES"])
        assertEquals("libgl4es_114.so", PhoneSetup.rendererLibrary(8))
        for (major in listOf(17, 21, 25)) {
            assertEquals(PhoneSetup.rendererLibrary(major), PhoneSetup.renderer(major)["LIBGL_EGL"])
            assertEquals("3", PhoneSetup.renderer(major)["LIBGL_ES"])
        }
    }

    @Test
    fun aLibraryThatFallsOnAPhoneIsChangedForTheNext() {
        val root = "/data/user/0/app/files/runtime/libraries"
        val game = listOf("$root/net/java/dev/jna/jna/5.12.1/jna-5.12.1.jar", "$root/net/java/dev/jna/jna-platform/5.12.1/jna-platform-5.12.1.jar",
            "$root/com/github/oshi/oshi-core/6.2.2/oshi-core-6.2.2.jar", "$root/org/ow2/asm/asm-all/4.1/asm-all-4.1.jar", "$root/org/ow2/asm/asm/9.6/asm-9.6.jar")
        val phone = PhoneSetup.libraries(game, File("/engine"))
        assertEquals(listOf("jna-5.13.0.jar", "jna-platform-5.12.1.jar", "oshi-core-6.3.0.jar", "asm-all-5.0.4.jar", "asm-9.6.jar"), phone.map { File(it).name })
        assertEquals("5.13.0", PhoneSetup.jnaVersion(phone))
        val new = listOf("$root/net/java/dev/jna/jna/5.17.0/jna-5.17.0.jar", "$root/com/github/oshi/oshi-core/6.9.0/oshi-core-6.9.0.jar", "$root/org/ow2/asm/asm-all/5.0.3/asm-all-5.0.3.jar")
        assertEquals(new, PhoneSetup.libraries(new, File("/engine")))
        assertEquals("5.19.1", PhoneSetup.jnaVersion(listOf("$root/net/java/dev/jna/jna/5.19.1-mojang/jna-5.19.1-mojang.jar")))
        assertNull(PhoneSetup.jnaVersion(listOf("$root/org/ow2/asm/asm/9.6/asm-9.6.jar")))
        // The engine is packed with exactly the files the start asks for.
        val prepare = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "android-runtime/prepare.py") }.first { it.isFile }.readText()
        for (name in listOf("jna-5.13.0.jar", "oshi-core-6.3.0.jar", "asm-all-5.0.4.jar")) assertTrue(name, "/$name\": " in prepare)
    }

    @Test
    fun theSettingsOfAnOldGameKeepWhatThePlayerChose() {
        val old = "lang:ru_RU\nfullscreen:true\nkey_key.fullscreen:87\nkey_key.forward:17\nkey_key.streamStartStop:64\n"
        assertEquals("lang:ru_RU\nkey_key.forward:17\nfullscreen:false\nkey_key.fullscreen:0\nkey_key.streamStartStop:0\nkey_key.streamPauseUnpause:0\n", PhoneSetup.plainKeys(old))
        assertEquals(PhoneSetup.plainKeys(old), PhoneSetup.plainKeys(PhoneSetup.plainKeys(old)))
        val game = java.nio.file.Files.createTempDirectory("splash").toFile()
        try {
            PhoneSetup.quietSplash(game)
            val file = File(game, "config/splash.properties")
            assertEquals("enabled=false\n", file.readText())
            file.writeText("#Splash screen\nenabled=true\nrotate=false\n")
            PhoneSetup.quietSplash(game)
            assertEquals("#Splash screen\nrotate=false\nenabled=false\n", file.readText())
        } finally { game.deleteRecursively() }
    }

    @Test
    fun oldForgeFindsTheConstructorJavaDropped() {
        val name = "ru.forumminecraft.launcher.Verifier"
        val bytes = Verifier::class.java.getResourceAsStream("Verifier.class")!!.use { it.readBytes() }
        val made = PhoneSetup.withShortConstructor(bytes)!!
        val loader = object : ClassLoader(null) {
            override fun findClass(asked: String): Class<*> = if (asked == name) defineClass(asked, made, 0, made.size) else throw ClassNotFoundException(asked)
        }
        val type = loader.loadClass(name)
        val man = java.util.jar.Manifest()
        val short = type.getConstructor(java.util.jar.Manifest::class.java).newInstance(man)
        assertTrue(type.getField("man").get(short) === man)
        assertNull(type.getField("name").get(short))
        val full = type.getConstructor(java.util.jar.Manifest::class.java, String::class.java).newInstance(man, "a")
        assertEquals("a", type.getField("name").get(full))
        assertNull("a class without the constructor stays as it is", PhoneSetup.withShortConstructor(EngineTest::class.java.getResourceAsStream("EngineTest.class")!!.use { it.readBytes() }))
    }

    @Test
    fun aFirstStartDrawsWhatThePhoneCan() {
        fun lines(options: String, ram: Long) = PhoneSetup.firstPicture(options, ram).trim().lines()
        assertEquals(listOf("lang:ru_ru", "renderDistance:5", "simulationDistance:5", "particles:2", "entityDistanceScaling:0.5",
            "entityShadows:false", "graphicsMode:0", "fancyGraphics:false", "biomeBlendRadius:0"), lines("lang:ru_ru\nrenderDistance:12\n", 3700))
        assertEquals(listOf("renderDistance:8", "simulationDistance:6"), lines("", 7600))
        assertEquals("a smaller distance of the pack stays", listOf("renderDistance:3", "simulationDistance:5"), lines("renderDistance:3", 5500))
    }

    @Test
    fun theNewestGameDrawsThroughOpenGlUntilThePlayerChooses() {
        assertEquals("preferredGraphicsBackend:\"opengl\"\n", PhoneSetup.throughOpenGl(""))
        assertEquals("lang:ru_ru\nfov:0.0\npreferredGraphicsBackend:\"opengl\"\n",
            PhoneSetup.throughOpenGl("lang:ru_ru\npreferredGraphicsBackend:\"default\"\nfov:0.0\n"))
        assertNull(PhoneSetup.throughOpenGl("preferredGraphicsBackend:\"vulkan\"\n"))
        assertNull(PhoneSetup.throughOpenGl("lang:ru_ru\npreferredGraphicsBackend:\"opengl\"\n"))
    }

    @Test
    fun javaOnAPhoneKeepsAwayFromWhatFells() {
        val words = PhoneSetup.machine(2048)
        assertEquals("nothing a version of Java does not know stops the game", "-XX:+IgnoreUnrecognizedVMOptions", words.first())
        assertTrue("-XX:-UseLSE" in words && "-XX:SymbolTableSize=2097152" in words && "-Dio.netty.transport.noNative=true" in words)
        assertTrue("-XX:SymbolTableSize=262144" in PhoneSetup.machine(768))
    }

    @Test
    fun anEngineWithAFileCutShortIsUnpackedAgain() {
        val home = java.nio.file.Files.createTempDirectory("java").toFile()
        try {
            val file = File(home, "lib/server/libjvm.so").apply { parentFile!!.mkdirs(); writeText("whole") }
            assertFalse("an engine of an earlier launcher has no list", PhoneSetup.whole(home))
            PhoneSetup.remember(home)
            assertTrue(PhoneSetup.whole(home))
            file.writeText("who")
            assertFalse(PhoneSetup.whole(home))
            file.delete()
            assertFalse(PhoneSetup.whole(home))
            assertFalse(PhoneSetup.whole(File(home, "nothing")))
        } finally { home.deleteRecursively() }
    }

    @Test
    fun namesOfServersAreAskedInTheNetworkOfThePhone() {
        assertEquals("nameserver 192.168.1.1\nnameserver 77.88.8.8\nnameserver 1.1.1.1\n", PhoneSetup.nameServers(listOf("fe80::1%wlan0", "192.168.1.1", "1.1.1.1").filterNot { it == "1.1.1.1" }))
        assertEquals("nameserver 77.88.8.8\nnameserver 1.1.1.1\n", PhoneSetup.nameServers(emptyList()))
        val flags = PhoneSetup.properties("1.12.2", "Europe/Moscow", "14", File("/e/resolv.conf"))
        assertTrue("-Dext.net.resolvPath=${File("/e/resolv.conf").path}" in flags)
        assertTrue("-Djdk.lang.Process.launchMechanism=FORK" in flags)
        assertFalse("-Dsort.patch=true" in flags)
        assertTrue("-Dsort.patch=true" in PhoneSetup.properties("1.7.2", "Europe/Moscow", "14", File("/e")))
    }

    /** The flags portablemc puts before the class path stopped every install of Forge once: the two sides are held together here. */
    @Test
    fun aProcessorStartsWithTheFlagsPortablemcGives() {
        val source = generateSequence(File("").absoluteFile) { it.parentFile }
            .map { File(it, "vendor/portablemc/src/forge/mod.rs") }.first { it.isFile }.readText()
        val flags = Regex("\"(-[DX][^\"]+)\"").findAll(source).map { it.groupValues[1] }.toList()
        assertTrue(flags.toString(), flags.any { "defaultConnectTimeout" in it })
        val args = flags + listOf("-cp", "/data/a.jar:/data/b.jar", "net.minecraftforge.installertools.ConsoleTool", "--task", "-cp")
        assertEquals(flags.size, JavaProcessors.classpath(args))
        assertEquals(0, JavaProcessors.classpath(listOf("-cp", "/data/a.jar", "Main")))
    }

    /** Two players, 29.12.2026: the phone refused the installer a process once, and the whole install of Forge was over. */
    @Test
    fun aRefusedProcessIsAskedForAgain() {
        val waited = mutableListOf<Long>()
        var tries = 0
        assertTrue(JavaProcessors.insist(longArrayOf(1, 2, 3), { waited += it }) { ++tries == 3 })
        assertEquals(3, tries)
        assertEquals(listOf(1L, 2L), waited)
        waited.clear(); tries = 0
        assertFalse(JavaProcessors.insist(longArrayOf(1, 2, 3), { waited += it }) { tries++; false })
        assertEquals(4, tries)
        assertEquals(listOf(1L, 2L, 3L), waited)
        assertTrue(JavaProcessors.insist(longArrayOf(1), { error("no wait is needed") }) { true })
    }

    @Test
    fun anUnknownCommandIsRefused() {
        for (args in listOf(
            listOf("-cp", "/data/a.jar"),
            listOf("-jar", "/data/a.jar", "-cp", "/data/a.jar", "Main"),
            listOf("-cp", "/data/a.jar", "../Main"),
            listOf("Main"),
            emptyList(),
        )) assertThrows(IllegalArgumentException::class.java) { JavaProcessors.classpath(args) }
    }
}

/** Stands for the class of Java 8 that old Forge asks for. */
class Verifier(@JvmField val man: java.util.jar.Manifest?, @JvmField val name: String?)
