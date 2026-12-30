package ru.forumminecraft.launcher

/**
 * Android keeps the record of a fall in native code as a protocol buffer (tombstone.proto). What tells
 * the cause is taken from it: the signal, the words of an abort and the frames of the thread that fell.
 */
internal object Tombstone {
    fun read(bytes: ByteArray): String {
        var thread = 0L
        var signal = ""
        var abort = ""
        val threads = mutableMapOf<Long, ByteArray>()
        for ((field, value) in fields(bytes)) when (field) {
            6 -> thread = value.number
            10 -> signal = signal(value.bytes)
            14 -> abort = value.text
            16 -> {
                // An entry of a map: its key and its value.
                val entry = fields(value.bytes).toMap()
                threads[entry[1]?.number ?: 0] = entry[2]?.bytes ?: ByteArray(0)
            }
        }
        return buildString {
            append(signal)
            if (abort.isNotEmpty()) append("\nabort: ").append(abort.take(600))
            threads[thread]?.let { append(stack(it)) }
        }.trim()
    }

    private fun signal(bytes: ByteArray): String {
        val about = fields(bytes).toMap()
        val at = about[9]?.number?.let { " at 0x" + java.lang.Long.toHexString(it) }.orEmpty()
        return "signal ${about[1]?.number ?: 0} (${about[2]?.text.orEmpty()}), code ${about[4]?.text.orEmpty()}$at"
    }

    private fun stack(bytes: ByteArray): String {
        val all = fields(bytes)
        val name = all.firstOrNull { it.first == 2 }?.second?.text.orEmpty()
        val frames = all.filter { it.first == 4 }.take(40).map { (_, frame) ->
            val about = fields(frame.bytes).toMap()
            val offset = java.lang.Long.toHexString(about[1]?.number ?: 0)
            val function = about[4]?.text.orEmpty()
            "\n  ${about[6]?.text.orEmpty().substringAfterLast('/')}+0x$offset" + if (function.isEmpty()) "" else " ($function+${about[5]?.number ?: 0})"
        }
        return "\nthread $name" + frames.joinToString("")
    }

    private class Value(val number: Long, val bytes: ByteArray) {
        val text get() = bytes.toString(Charsets.UTF_8)
    }

    private fun fields(bytes: ByteArray): List<Pair<Int, Value>> {
        val out = mutableListOf<Pair<Int, Value>>()
        var at = 0
        fun varint(): Long {
            var value = 0L
            var shift = 0
            while (at < bytes.size && shift < 64) {
                val byte = bytes[at++].toInt()
                value = value or ((byte and 0x7f).toLong() shl shift)
                if (byte >= 0) return value
                shift += 7
            }
            return value
        }
        while (at < bytes.size) {
            val key = varint()
            val size = when ((key and 7).toInt()) {
                0 -> { out += (key ushr 3).toInt() to Value(varint(), ByteArray(0)); continue }
                1 -> 8
                2 -> varint().coerceIn(0, (bytes.size - at).toLong()).toInt()
                5 -> 4
                else -> return out
            }
            val end = minOf(at + size, bytes.size)
            out += (key ushr 3).toInt() to Value(0, bytes.copyOfRange(at, end))
            at = end
        }
        return out
    }
}
