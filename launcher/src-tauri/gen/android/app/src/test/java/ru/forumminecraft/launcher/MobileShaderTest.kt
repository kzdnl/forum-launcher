package ru.forumminecraft.launcher

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class MobileShaderTest {
    @get:Rule val folder = TemporaryFolder()

    private fun outputs(name: String, count: String, value: String) = """
        layout(location = 0) out vec4 $name[$count];
        void addTransmittance(float transmittance) {
            for (int attachmentIndex = 0; attachmentIndex < $count; attachmentIndex++) {
                for (int i = 0; i < 4; i++) {
                    $name[attachmentIndex][i] = $value;
                }
            }
            gl_FragDepth = gl_FragCoord.z;
        }
    """.trimIndent()

    private val terrain = """
        uniform isamplerBuffer u_SectionTimeInfo;
        void main() {
            vec3 position = _vert_position;

            int chunkId = int(_draw_id);
            int chunkFade = texelFetch(u_SectionTimeInfo, chunkId).r;
            float fade = clamp(float(u_CurrentTime - chunkFade), 0.0, 1.0);
            v_fadeFactor = (chunkFade < 0) ? 1.0 : fade;

            gl_Position = vec4(position, 1.0);
        }
    """.trimIndent()

    private fun jar(name: String, vararg files: Pair<String, ByteArray>): File = File(folder.root, name).apply {
        parentFile!!.mkdirs()
        writeBytes(zip(*files))
    }

    private fun zip(vararg files: Pair<String, ByteArray>): ByteArray = ByteArrayOutputStream().also { bytes ->
        ZipOutputStream(bytes).use { out ->
            for ((path, body) in files) {
                out.putNextEntry(ZipEntry(path))
                out.write(body)
                out.closeEntry()
            }
        }
    }.toByteArray()

    private fun read(pack: ByteArray): Map<String, String> = ZipInputStream(ByteArrayInputStream(pack)).use { zip ->
        generateSequence { zip.nextEntry }.associate { it.name to zip.readBytes().toString(Charsets.UTF_8) }
    }

    private val transmittance = "assets/minecraft/shaders/include/oit_add_transmittance.glsl"
    private val blocks = "assets/sodium/shaders/blocks/block_layer_opaque.vsh"
    private fun about(id: String, major: Int, minor: Int) =
        "version.json" to """{"id":"$id","pack_version":{"resource_major":$major,"resource_minor":$minor,"data_major":1}}""".toByteArray()

    @Test
    fun outputsAreWrittenByConstantIndexes() {
        // The names of 26.3 and of 26.4.
        for ((name, count) in listOf("coeff" to "OIT_COEFF_ATTACHMENT_COUNT", "bins" to "OIT_TRANSMITTANCE_TARGET_COUNT")) {
            val done = MobileShader.constantOutputs(outputs(name, count, "values[attachmentIndex * 4 + i]"))!!
            assertFalse(done, "$name[attachmentIndex]" in done)
            assertTrue(done, "forumValues[attachmentIndex * 4 + i] = values[attachmentIndex * 4 + i];" in done)
            assertTrue(done, "$name[0] = vec4(forumValues[0], forumValues[1], forumValues[2], forumValues[3]);" in done)
            assertTrue(done, "#if $count > 1" in done)
            assertTrue(done, "$name[1] = vec4(forumValues[4], forumValues[5], forumValues[6], forumValues[7]);" in done)
            assertEquals(done.count { it == '{' }, done.count { it == '}' })
            assertTrue(done, done.indexOf("$name[1]") < done.indexOf("gl_FragDepth"))
        }
    }

    @Test
    fun aShaderOfAnotherShapeIsLeftAlone() {
        assertNull(MobileShader.constantOutputs("void main() { color[0] = vec4(1.0); }"))
        assertNull(MobileShader.constantOutputs("for (int attachmentIndex = 0; attachmentIndex < N; attachmentIndex++) {"))
        assertNull(MobileShader.withoutFade("void main() {}"))
        assertNull(MobileShader.withoutFade(terrain.replace("int chunkFade", "#ifdef FADE\nint chunkFade")))
    }

    @Test
    fun newChunksAppearAtOnce() {
        for (factor in listOf("v_fadeFactor", "fadeFactor")) {
            val done = MobileShader.withoutFade(terrain.replace("v_fadeFactor", factor))!!
            assertFalse(done, "u_SectionTimeInfo" in done || "chunkFade" in done)
            assertTrue(done, "    $factor = 1.0;" in done)
            assertTrue(done, "gl_Position = vec4(position, 1.0);" in done)
        }
    }

    @Test
    fun thePackNamesTheVersionOfTheGame() {
        val client = jar("client.jar", about("26.4.1", 104, 0), transmittance to outputs("bins", "N", "1.0").toByteArray())
        val pack = MobileShader.pack(client, null)!!
        assertTrue(pack.name, pack.name.matches(Regex("mclauncher-android-26\\.4\\.1-[0-9a-f]{12}\\.zip")))
        assertFalse(pack.forSodium)
        val files = read(pack.bytes)
        assertEquals(setOf("pack.mcmeta", transmittance), files.keys)
        assertTrue(files["pack.mcmeta"], "\"min_format\":[104,0],\"max_format\":[104,0]" in files["pack.mcmeta"]!!)
        // A game without such shaders needs no pack.
        assertNull(MobileShader.pack(jar("old.jar", about("26.1", 90, 0)), null))
    }

    @Test
    fun sodiumIsFoundAlsoInsideAnotherFile() {
        val mods = folder.newFolder("mods")
        assertNull(MobileShader.installedSodium(mods))
        val inner = zip(blocks to terrain.toByteArray())
        jar("mods/sodium-neoforge-0.9.4+mc26.3.jar", "META-INF/neoforge.mods.toml" to ByteArray(1), "META-INF/jarjar/sodium-mod.jar" to inner)
        assertTrue(MobileShader.installedSodium(mods)!!.neoforge)
        File(mods, "sodium-neoforge-0.9.4+mc26.3.jar").delete()
        File(mods, "sodium-broken.jar").writeText("not a zip")
        jar("mods/sodium-fabric-0.9.4+mc26.4.jar", blocks to terrain.toByteArray())
        val fabric = MobileShader.installedSodium(mods)
        assertNotNull(fabric)
        assertFalse(fabric!!.neoforge)
        val pack = MobileShader.pack(jar("game.jar", about("26.4", 104, 0)), fabric)!!
        assertTrue(pack.forSodium)
        assertTrue(blocks in read(pack.bytes))
    }

    @Test
    fun thePacksOfThePlayerKeepTheirOrder() {
        val id = "file/mclauncher-android-26.4-0123456789ab.zip"
        assertEquals(listOf(id), MobileShader.order(emptyList(), id, false))
        // Below the game's own files the shaders of the pack are never read: seen in 26.4 with Sodium.
        assertEquals(listOf("vanilla", id, "file/Mine.zip"), MobileShader.order(listOf("vanilla", "file/Mine.zip"), id, false))
        assertEquals(listOf("vanilla", id, "file/Mine.zip"), MobileShader.order(listOf(id, "vanilla", "file/Mine.zip"), id, false))
        assertEquals(listOf("vanilla", "fabric", id, "file/Mine.zip"), MobileShader.order(listOf("vanilla", "fabric", "file/Mine.zip"), id, false))
        assertEquals(listOf("vanilla", id, "file/Mine.zip"), MobileShader.order(listOf("vanilla", id, "file/Mine.zip"), id, false))
        // The pack of an earlier version leaves with its file.
        assertEquals(listOf("vanilla", id), MobileShader.order(listOf("vanilla", "file/mclauncher-android-26.3-aaaaaaaaaaaa.zip"), id, false))
        assertEquals(listOf("vanilla", id), MobileShader.order(listOf("vanilla", "file/forum-launcher-android-26.4-0123456789ab.zip"), id, false))
        assertEquals(listOf("mod_resources", "mod/sodium", id), MobileShader.order(emptyList(), id, true))
        assertEquals(listOf("vanilla", "mod_resources", "mod/sodium", id), MobileShader.order(listOf("vanilla"), id, true))
        assertEquals(listOf("vanilla", "mod_resources", "mod/sodium", id, "file/A.zip"), MobileShader.order(listOf(id, "vanilla", "mod_resources", "mod/sodium", "file/A.zip"), id, true))
        assertEquals(listOf("vanilla", "mod_resources", "mod/sodium", id, "file/A.zip"), MobileShader.order(listOf("vanilla", "mod_resources", "mod/sodium", "file/A.zip"), id, true))
    }
}
