package ru.forumminecraft.launcher

import android.util.AtomicFile
import org.json.JSONException
import org.json.JSONArray
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * What the OpenGL ES of a phone does not take in the shaders of Minecraft 26.3 and newer and of Sodium.
 * The changed shaders are made from the game's and the mod's own files, whatever their version, and lie
 * in a resource pack of the launcher; a shader of an unknown shape is left as it is.
 */
internal object MobileShader {
    private const val transmittance = "assets/minecraft/shaders/include/oit_add_transmittance.glsl"
    private const val terrain = "assets/sodium/shaders/blocks/block_layer_opaque.vsh"
    private const val ours = "mclauncher-android-"
    /** The same before 2.1.0: such a pack leaves the game with its file. */
    private const val former = "forum-launcher-android-"

    class Pack(val name: String, val bytes: ByteArray, val forSodium: Boolean)

    fun prepare(game: File, client: File) {
        val sodium = installedSodium(File(game, "mods"))
        val made = pack(client, sodium) ?: return
        val packs = File(game, "resourcepacks")
        val pack = File(packs, made.name)
        val options = File(game, "options.txt")
        if (packs.canonicalFile.parentFile != game || pack.canonicalFile.parentFile != packs || options.canonicalFile.parentFile != game) return
        if (!pack.isFile) {
            check(packs.isDirectory || packs.mkdirs())
            save(pack, made.bytes)
        }
        packs.listFiles().orEmpty().filter { mine(it.name) && it.name != made.name }.forEach { it.delete() }
        if (options.length() > 2_097_152) return
        val text = if (options.isFile) options.readText() else ""
        val line = Regex("(?m)^resourcePacks:([^\\r\\n]*)").find(text)
        val selected = try {
            if (line == null) JSONArray() else JSONArray(line.groupValues[1])
        } catch (_: JSONException) {
            return
        }
        val current = (0 until selected.length()).map { selected.opt(it) as? String ?: return }
        val updated = order(current, "file/${made.name}", made.forSodium && sodium?.neoforge == true)
        if (updated == current) return
        val value = "resourcePacks:${JSONArray(updated)}"
        val next = when {
            line != null -> text.replaceRange(line.range, value)
            text.isEmpty() || text.endsWith('\n') -> "$text$value\n"
            else -> "$text\n$value\n"
        }
        save(options, next.toByteArray())
    }

    private fun mine(name: String) = name.startsWith(ours) || name.startsWith(former)

    /** The packs the game loads, from the lowest up, with this one of the launcher among them. */
    fun order(current: List<String>, id: String, neoforge: Boolean): List<String> {
        // A game whose packs were ever changed names its own files in the list too. They and the
        // mods' files must lie below this pack, or the shaders of the game stay as they were; the
        // packs of the player lie above it in the order they had.
        // NeoForge appends mandatory mod packs unless they already appear in the list.
        val game = listOf("vanilla", "fabric")
        val providers = if (neoforge) listOf("mod_resources", "mod/sodium") else emptyList()
        val clean = current.filterNot { it.startsWith("file/") && mine(it.removePrefix("file/")) && it != id }
        if (id in clean && providers.all { it in clean } && (game + providers).all { clean.indexOf(it) < clean.indexOf(id) }) return clean
        val updated = clean.filterNot { it == id }.toMutableList()
        updated.addAll(updated.indexOfLast { it in game } + 1, providers.filterNot { it in updated })
        updated.add(updated.indexOfLast { it in game || it in providers } + 1, id)
        return updated
    }

    /** The resource pack with everything that has to be changed for this game; nothing when that is nothing. */
    fun pack(client: File, sodium: Sodium?): Pack? {
        val files = sortedMapOf<String, String>()
        val about = ZipFile(client).use { zip ->
            zip.text(transmittance)?.let(::constantOutputs)?.let { files[transmittance] = it }
            zip.text("version.json")
        } ?: return null
        val surface = sodium?.terrain?.let(::withoutFade)?.also { files[terrain] = it }
        if (files.isEmpty()) return null
        fun number(key: String) = Regex("\"$key\"\\s*:\\s*(\\d+)").find(about)?.groupValues?.get(1)
        val format = "[${number("resource_major") ?: return null},${number("resource_minor") ?: "0"}]"
        val version = Regex("\"id\"\\s*:\\s*\"([\\w.-]{1,40})\"").find(about)?.groupValues?.get(1) ?: return null
        files["pack.mcmeta"] = """{"pack":{"description":"mcLauncher · Android","min_format":$format,"max_format":$format}}"""
        val encoded = ByteArrayOutputStream()
        ZipOutputStream(encoded).use { out ->
            for ((name, text) in files) {
                out.putNextEntry(ZipEntry(name))
                out.write(text.toByteArray())
                out.closeEntry()
            }
        }
        val mark = sha256(files.entries.joinToString("\u0000") { it.key + it.value }.toByteArray()).take(12)
        return Pack("$ours$version-$mark.zip", encoded.toByteArray(), surface != null)
    }

    /** OpenGL ES lets a shader name the output it writes to only by a constant: the loop fills an array first. */
    fun constantOutputs(shader: String): String? {
        val head = Regex("( *)for \\(int attachmentIndex = 0; attachmentIndex < (\\w+); attachmentIndex\\+\\+\\) \\{").find(shader) ?: return null
        var depth = 1
        var end = head.range.last + 1
        while (end < shader.length && depth > 0) when (shader[end++]) { '{' -> depth++; '}' -> depth-- }
        if (depth > 0) return null
        val loop = shader.substring(head.range.first, end)
        val written = Regex("(\\w+)\\[attachmentIndex]\\[i](\\s*=)").findAll(loop).toList()
        val output = written.singleOrNull()?.groupValues?.get(1) ?: return null
        val (space, count) = head.destructured
        val literal = (0 until 8).joinToString("") { target ->
            val values = (0..3).joinToString(", ") { "forumValues[${target * 4 + it}]" }
            val line = "$space$output[$target] = vec4($values);\n"
            if (target == 0) line else "#if $count > $target\n$line#endif\n"
        }
        return shader.replaceRange(head.range.first, end, "${space}float forumValues[$count * 4];\n" +
            loop.replace(written[0].value, "forumValues[attachmentIndex * 4 + i]${written[0].groupValues[2]}") + "\n$literal")
    }

    /** MobileGlues' texture buffers fail on the optional fading in of new chunks: they appear at once. */
    fun withoutFade(shader: String): String? {
        val uniform = "uniform isamplerBuffer u_SectionTimeInfo;"
        val start = shader.indexOf("    int chunkId = int(_draw_id);")
        if (uniform !in shader || start < 0) return null
        val fade = Regex("(\\w+) = \\(chunkFade < 0\\)[^;]*;").find(shader, start) ?: return null
        val between = shader.substring(start, fade.range.first)
        if ('#' in between || '}' in between || "\n\n" in between) return null
        return shader.replaceRange(start, fade.range.last + 1, "    ${fade.groupValues[1]} = 1.0;").replace(uniform, "")
    }

    /** The terrain shader of the installed Sodium, and the loader it was built for. */
    class Sodium(val terrain: String, val neoforge: Boolean)

    fun installedSodium(mods: File): Sodium? {
        val jars = mods.listFiles().orEmpty()
            .filter { it.name.startsWith("sodium", ignoreCase = true) && it.name.endsWith(".jar", ignoreCase = true) && it.length() < 16 shl 20 }
        for (jar in jars.sortedBy { it.name }) try {
            ZipFile(jar).use { zip ->
                val neoforge = zip.getEntry("META-INF/neoforge.mods.toml") != null || "neoforge" in jar.name
                zip.text(terrain)?.let { return Sodium(it, neoforge) }
                // The mod for NeoForge lies as a jar inside the jar.
                for (entry in zip.entries()) if (entry.name.startsWith("META-INF/jarjar/") && entry.name.endsWith(".jar")) {
                    zip.getInputStream(entry).use { nested(it.readBytes()) }?.let { return Sodium(it, neoforge) }
                }
            }
        } catch (_: IOException) {
            // A file cut short is told by the loader itself.
        }
        return null
    }

    private fun nested(jar: ByteArray): String? {
        ZipInputStream(jar.inputStream()).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: return null
                if (entry.name == terrain) return zip.readBytes().toString(Charsets.UTF_8)
            }
        }
    }

    private fun ZipFile.text(name: String): String? {
        val entry = getEntry(name) ?: return null
        if (entry.size !in 1..65536) return null
        return getInputStream(entry).use { it.readBytes().toString(Charsets.UTF_8) }
    }

    private fun sha256(bytes: ByteArray) =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private fun save(path: File, bytes: ByteArray) {
        val file = AtomicFile(path)
        val stream = file.startWrite()
        try {
            stream.write(bytes)
            file.finishWrite(stream)
        } catch (error: Throwable) {
            file.failWrite(stream)
            throw error
        }
    }
}
