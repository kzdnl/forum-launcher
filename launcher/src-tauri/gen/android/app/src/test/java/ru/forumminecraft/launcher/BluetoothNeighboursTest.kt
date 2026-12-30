package ru.forumminecraft.launcher

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

class BluetoothNeighboursTest {
    private val alex = """{"fl":1,"id":"0123456789abcdef","name":"Алекс"}""".toByteArray()
    private val world = """{"fl":1,"id":"0123456789abcdef","name":"Алекс","world":{"port":1}}""".toByteArray()

    @Test
    fun packetCarriesTheIdAndTheMark() {
        for (id in listOf("0123456789abcdef", "ffffffffffffffff", "0000000000000000", "8000000000000001")) {
            val packet = NearbyPacket.pack(id, alex)
            // Android allows 31 bytes for the answer to a scan, 18 of them are the service id.
            assertEquals(10, packet.size)
            val s = NearbyPacket.unpack(packet)!!
            assertEquals(id, s.id)
            assertEquals(NearbyPacket.mark(alex), s.mark)
        }
        // The bytes themselves, so that a later version can still be understood by this one.
        assertArrayEquals(byteArrayOf(1, 35, 69, 103, -119, -85, -51, -17), NearbyPacket.pack("0123456789abcdef", alex).copyOf(8))
    }

    @Test
    fun foreignPacketsAreLeftAlone() {
        assertNull(NearbyPacket.unpack(null))
        assertNull(NearbyPacket.unpack(ByteArray(0)))
        assertNull(NearbyPacket.unpack(ByteArray(9)))
        // A longer packet of a later version starts the same way.
        assertEquals("0123456789abcdef", NearbyPacket.unpack(NearbyPacket.pack("0123456789abcdef", alex) + byteArrayOf(7, 7))!!.id)
    }

    @Test
    fun markFollowsWhatIsSaid() {
        assertEquals(NearbyPacket.mark(alex), NearbyPacket.mark(alex.copyOf()))
        assertNotEquals(NearbyPacket.mark(alex), NearbyPacket.mark(world))
        // CRC32 of "123456789" is cbf43926: its last two bytes, never negative.
        assertEquals(0x3926, NearbyPacket.mark("123456789".toByteArray()))
        assertEquals(0, NearbyPacket.mark(ByteArray(0)))
    }

    @Test
    fun longBeaconIsReadInParts() {
        val beacon = ByteArray(512) { it.toByte() }
        // What a reader puts together, 22 bytes at a time as before the longer packets.
        var got = ByteArray(0)
        while (true) {
            val part = NearbyPacket.part(beacon, got.size)!!.let { it.copyOf(minOf(it.size, 22)) }
            got += part
            if (part.size < 22) break
        }
        assertArrayEquals(beacon, got)
        assertEquals(0, NearbyPacket.part(beacon, 512)!!.size)
        assertNull(NearbyPacket.part(beacon, 513))
        assertNull(NearbyPacket.part(beacon, -1))
    }

    private fun sighting(id: String, beacon: ByteArray) = NearbyPacket.unpack(NearbyPacket.pack(id, beacon))!!

    @Test
    fun launcherIsReadOnceForEveryMark() {
        val book = NearbyBook<String>("1111111111111111")
        val far = "2222222222222222"
        assertNull(book.next(0))
        assertNull(book.wait(0))
        assertNull(book.hear(sighting(far, alex), "phone", 0))
        val e = book.next(0)!!
        assertEquals("phone", e.device)
        book.read(e, alex, 500)
        assertEquals(String(alex), e.said)
        assertNull(book.next(600))
        assertNull(book.wait(600))
        // Heard on, it is passed on from time to time without reading it again.
        assertNull(book.hear(sighting(far, alex), "phone", 1_000))
        assertSame(e, book.hear(sighting(far, alex), "phone", 3_500))
        assertNull(book.hear(sighting(far, alex), "phone", 4_000))
        // A new mark: what is known is out of date and is read again, but not at once.
        assertNull(book.hear(sighting(far, world), "phone with a new address", 7_000))
        assertSame(e, book.next(7_000))
        assertEquals("phone with a new address", e.device)
        book.read(e, world, 7_500)
        book.hear(sighting(far, alex), "phone", 8_000)
        assertNull(book.next(8_000))
        assertEquals(2_500L, book.wait(8_000))
        assertSame(e, book.next(10_500))
    }

    @Test
    fun changeDuringAReadIsNotLost() {
        val book = NearbyBook<String>("1111111111111111")
        book.hear(sighting("2222222222222222", alex), "phone", 0)
        val e = book.next(0)!!
        book.hear(sighting("2222222222222222", world), "phone", 300)
        book.read(e, alex, 500)
        assertSame(e, book.next(3_500))
    }

    @Test
    fun ownPacketAndTheOrderOfTwo() {
        val small = NearbyBook<String>("1111111111111111")
        val large = NearbyBook<String>("2222222222222222")
        assertNull(small.hear(sighting("1111111111111111", alex), "itself", 0))
        assertNull(small.wait(0))
        // Two that meet do not call each other at the same moment.
        small.hear(sighting("2222222222222222", alex), "large", 0)
        large.hear(sighting("1111111111111111", alex), "small", 0)
        assertEquals(0L, small.wait(0))
        assertEquals(2_000L, large.wait(0))
        assertNull(large.next(1_999))
        assertEquals("small", large.next(2_000)!!.device)
    }

    @Test
    fun oneThatDoesNotAnswerIsAskedLessAndLess() {
        val book = NearbyBook<String>("1111111111111111")
        var now = 0L
        val pauses = (1..7).map {
            book.hear(sighting("2222222222222222", alex), "phone", now)
            val e = book.next(now)!!
            book.failed(e, now, spread = 0)
            book.wait(now)!!.also { now += it }
        }
        assertEquals(listOf(3_000L, 8_000L, 20_000L, 60_000L, 180_000L, 180_000L, 180_000L), pauses)
        // An answer at last starts the count anew.
        book.hear(sighting("2222222222222222", alex), "phone", now)
        val e = book.next(now)!!
        book.read(e, alex, now)
        assertEquals(0, e.tries)
        // One that left is not called.
        book.hear(sighting("2222222222222222", world), "phone", now)
        assertNull(book.next(now + 15_000))
        assertNull(book.wait(now + 15_000))
    }

    @Test
    fun nobodyWaitsBehindOneThatDoesNotAnswer() {
        val book = NearbyBook<String>("0000000000000000")
        book.hear(sighting("000000000000000a", alex), "silent", 0)
        book.hear(sighting("000000000000000b", alex), "well", 1)
        book.failed(book.next(1)!!, 1, spread = 0)
        assertEquals("well", book.next(1)!!.device)
    }

    @Test
    fun crowdHasALimit() {
        val book = NearbyBook<Int>("ffffffffffffffff")
        repeat(300) { book.hear(sighting("%016x".format(it), alex), it, 0) }
        var read = 0
        while (true) book.read(book.next(2_000) ?: break, alex, 2_000).also { read++ }
        assertEquals(200, read)
        // Those who left make room.
        book.hear(sighting("%016x".format(999), alex), 999, 20_000)
        assertEquals(999, book.next(22_000)!!.device)
    }
}
