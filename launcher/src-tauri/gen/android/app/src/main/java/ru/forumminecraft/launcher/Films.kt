package ru.forumminecraft.launcher

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import androidx.annotation.RequiresApi
import java.io.File
import java.io.IOException

/** Files that go into the editor of films and out of it. */
object Films {
    /** What is copied for longer than a moment is worth a word to the player. */
    private const val LONG = 30L shl 20
    /** So much stays free for the phone itself. */
    private const val SPARE = 200L shl 20

    /** Copies what the player has chosen into a folder of ours. One that lies there already is not copied again. */
    fun take(context: Context, chosen: List<Uri>, folder: File, onLong: () -> Unit): List<File> {
        val all = chosen.map { uri ->
            var name: String? = null
            var size = -1L
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use {
                if (it.moveToFirst()) {
                    name = it.getString(0)
                    if (!it.isNull(1)) size = it.getLong(1)
                }
            }
            val kind = context.contentResolver.getType(uri)?.let(MimeTypeMap.getSingleton()::getExtensionFromMimeType)
            Triple(uri, plain(name, kind), size)
        }
        val fresh = all.filter { (_, name, size) -> !lies(folder, name, size) }.sumOf { maxOf(it.third, 0) }
        if (fresh + SPARE > folder.usableSpace) throw IOException("No room for $fresh bytes")
        if (fresh > LONG) onLong()
        return all.map { (uri, name, size) ->
            if (lies(folder, name, size)) return@map File(folder, name)
            val part = File.createTempFile("film", ".part", folder)
            try {
                val from = context.contentResolver.openInputStream(uri) ?: throw IOException("Nothing to read")
                from.use { source -> part.outputStream().use { source.copyTo(it, 1 shl 18) } }
                free(folder, name).also { if (!part.renameTo(it)) throw IOException("No name for the copy") }
            } finally {
                part.delete()
            }
        }
    }

    private fun lies(folder: File, name: String, size: Long) = size > 0 && File(folder, name).length() == size

    /** The name of a file without what a name may not have, and with an end that says what it is. */
    fun plain(name: String?, kind: String?): String {
        val clean = (name ?: "").map { if (it.isISOControl() || it in "<>:\"/\\|?*") ' ' else it }.joinToString("").trim(' ', '.')
        val dot = clean.lastIndexOf('.')
        val stem = (if (dot > 0) clean.substring(0, dot) else clean).trim().take(80).ifEmpty { "Файл" }
        val end = if (dot > 0) clean.substring(dot + 1) else kind ?: ""
        return if (end.isEmpty()) stem else "$stem.${end.take(8)}"
    }

    /** The first name that is free. */
    fun free(folder: File, name: String): File {
        val stem = name.substringBeforeLast('.')
        val end = name.substringAfterLast('.', "").let { if (it.isEmpty()) "" else ".$it" }
        return generateSequence(1) { it + 1 }.map { File(folder, if (it == 1) name else "$stem ($it)$end") }.first { !it.exists() }
    }

    fun write(context: Context, file: File, to: Uri) {
        val out = context.contentResolver.openOutputStream(to, "w") ?: throw IOException("No place to write to")
        out.use { into -> file.inputStream().use { it.copyTo(into, 1 shl 18) } }
    }

    /** Puts a film or its picture into the gallery. From Android 10 a program may do that without asking for anything. */
    @RequiresApi(Build.VERSION_CODES.Q)
    fun toGallery(context: Context, file: File) {
        val film = file.name.endsWith(".mp4", true)
        val shelf = if (film) MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) else MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val about = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
            put(MediaStore.MediaColumns.MIME_TYPE, if (film) "video/mp4" else "image/jpeg")
            put(MediaStore.MediaColumns.RELATIVE_PATH, if (film) "Movies/Forum Minecraft" else "Pictures/Forum Minecraft")
            // Nobody sees it until it is whole.
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = context.contentResolver.insert(shelf, about) ?: throw IOException("The gallery has taken nothing")
        try {
            write(context, file, uri)
            context.contentResolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            context.contentResolver.delete(uri, null, null)
            throw e
        }
    }
}
