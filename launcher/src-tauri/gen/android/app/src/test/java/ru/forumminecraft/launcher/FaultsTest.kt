package ru.forumminecraft.launcher

import java.io.ByteArrayOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FaultsTest {
    private fun ByteArrayOutputStream.varint(value: Long) {
        var rest = value
        while (rest and 0x7fL.inv() != 0L) {
            write((rest and 0x7f or 0x80).toInt())
            rest = rest ushr 7
        }
        write(rest.toInt())
    }
    private fun message(vararg fields: Pair<Int, Any>) = ByteArrayOutputStream().apply {
        for ((number, value) in fields) when (value) {
            is Long -> { varint(number.toLong() shl 3); varint(value) }
            else -> {
                val bytes = if (value is ByteArray) value else (value as String).toByteArray()
                varint(number.toLong() shl 3 or 2)
                varint(bytes.size.toLong())
                write(bytes)
            }
        }
    }.toByteArray()

    @Test
    fun aFallInNativeCodeNamesItsPlace() {
        val frame = message(1 to 0xff24L, 2 to 0x7a00L, 4 to "android::RefBase::incStrong", 5 to 8L, 6 to "/system/lib64/libutils.so")
        val fallen = message(1 to 4100L, 2 to "Render thread", 4 to frame, 4 to message(1 to 16L, 6 to "/data/app/base.apk!libpojavexec.so"))
        val other = message(1 to 4099L, 2 to "main", 4 to message(1 to 1L, 6 to "/system/lib64/libc.so"))
        val tombstone = message(
            2 to "google/x", 5 to 4099L, 6 to 4100L,
            10 to message(1 to 11L, 2 to "SIGSEGV", 3 to 1L, 4 to "SEGV_MAPERR", 8 to 1L, 9 to 0x10L),
            14 to "", 16 to message(1 to 4099L, 2 to other), 16 to message(1 to 4100L, 2 to fallen),
        )
        assertEquals(
            "signal 11 (SIGSEGV), code SEGV_MAPERR at 0x10\nthread Render thread\n" +
                "  libutils.so+0xff24 (android::RefBase::incStrong+8)\n  base.apk!libpojavexec.so+0x10",
            Tombstone.read(tombstone),
        )
        // Bytes of another kind stop nothing.
        Tombstone.read(ByteArray(64) { 0x7f })
        assertEquals("", Tombstone.read(ByteArray(0)))
    }

    @Test
    fun ofASilentAppTheWindowsThreadIsKept() {
        val trace = "----- pid 7 -----\nDALVIK THREADS (3):\n\"Signal Catcher\" daemon prio=10\n  at a.b\n\n\"main\" prio=5 tid=1 Blocked\n  at c.d(Native)\n  at e.f\n\n\"Other\" prio=5\n  at g.h\n"
        val said = Faults.mainStack(trace)
        assertTrue(said, said.startsWith("\"main\" prio=5") && "e.f" in said)
        assertFalse(said, "g.h" in said || "a.b" in said)
    }
}
