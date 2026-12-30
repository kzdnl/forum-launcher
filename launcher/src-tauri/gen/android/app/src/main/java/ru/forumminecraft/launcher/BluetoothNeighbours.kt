package ru.forumminecraft.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Message
import android.os.ParcelUuid
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import app.tauri.plugin.JSObject
import java.nio.ByteBuffer
import java.util.UUID
import java.util.zip.CRC32
import kotlin.random.Random

/** What goes through the air: the packet that names a launcher and the beacon it gives out. */
object NearbyPacket {
    class Sighting(val id: String, val mark: Int)

    private const val SIZE = 10

    /** The launcher's 8-byte id and two bytes that change with what it says. */
    fun pack(id: String, beacon: ByteArray): ByteArray =
        ByteBuffer.allocate(SIZE).putLong(id.toULong(16).toLong()).putShort(mark(beacon).toShort()).array()

    /** A later version may put more after the mark: the head is read and the rest is left. */
    fun unpack(data: ByteArray?): Sighting? {
        if (data == null || data.size < SIZE) return null
        val head = ByteBuffer.wrap(data)
        return Sighting(head.long.toULong().toString(16).padStart(16, '0'), head.short.toInt() and 0xffff)
    }

    fun mark(beacon: ByteArray): Int = CRC32().apply { update(beacon) }.value.toInt() and 0xffff

    /** A long beacon is read in parts, each from where the last one ended; null past the end. */
    fun part(beacon: ByteArray, offset: Int): ByteArray? =
        if (offset in 0..beacon.size) beacon.copyOfRange(offset, beacon.size) else null
}

/**
 * The launchers in the air: what each said last and whom to read next. A launcher is read once
 * for every mark, and one that did not answer is left alone longer each time.
 */
class NearbyBook<D>(private val mine: String) {
    inner class Entry(val id: String, var device: D) {
        internal var mark = 0
        internal var seen = 0L
        internal var asked = 0
        internal var read = -1
        internal var told = 0L
        internal var after = 0L
        var tries = 0
            internal set
        var said = ""
            internal set
    }

    private val all = HashMap<String, Entry>()

    /** Notes a launcher heard now. Gives it back when its beacon is known and due to be passed on. */
    fun hear(s: NearbyPacket.Sighting, device: D, now: Long): Entry? {
        if (s.id == mine) return null
        val e = all[s.id] ?: run {
            if (all.size >= MOST) all.values.removeAll { now - it.seen > HERE }
            if (all.size >= MOST) return null
            // Two that meet do not call each other at the same moment: the smaller id goes first.
            Entry(s.id, device).also { it.after = if (mine < s.id) now else now + POLITE; all[s.id] = it }
        }
        e.device = device
        e.mark = s.mark
        e.seen = now
        if (e.read != e.mark || now - e.told < AGAIN) return null
        e.told = now
        return e
    }

    private fun unread(now: Long) = all.values.filter { it.read != it.mark && now - it.seen < HERE }

    /** Whom to read now, if anybody. */
    fun next(now: Long): Entry? = unread(now).filter { it.after <= now }.minByOrNull { it.after }?.also { it.asked = it.mark }

    /** How long until somebody is to be read; null when there is nobody. */
    fun wait(now: Long): Long? = unread(now).minOfOrNull { maxOf(it.after - now, 0) }

    fun read(e: Entry, beacon: ByteArray, now: Long) {
        e.said = String(beacon, Charsets.UTF_8)
        // The mark it was asked for, right or wrong, or a launcher that counts marks in another
        // way would be read for ever.
        e.read = e.asked
        e.told = now
        e.tries = 0
        e.after = now + AGAIN
    }

    fun failed(e: Entry, now: Long, spread: Long = Random.nextLong(1500)) {
        e.after = now + PAUSES[minOf(e.tries++, PAUSES.lastIndex)] + spread
    }

    fun clear() = all.clear()

    private companion object {
        const val MOST = 200
        /** Not heard for so long: gone, and there is no use in calling. */
        const val HERE = 15_000L
        const val POLITE = 2_000L
        const val AGAIN = 3_000L
        val PAUSES = longArrayOf(3_000, 8_000, 20_000, 60_000, 180_000)
    }
}

/**
 * «Игроки рядом» without a common network. The launcher names itself in a Bluetooth LE
 * advertisement, gives its beacon to whoever connects, and reads the beacons of the launchers
 * it hears. Bluetooth only finds the players: the game goes over Wi-Fi or through the forum.
 *
 * All of it lives on one thread, where settle() brings it from any state to what is wanted now.
 * Bluetooth fails in many ways, differently on every phone, so all failures end alike: what is
 * open is closed, and a while later settle() starts it anew.
 */
@SuppressLint("MissingPermission") // state() looks at the permissions before anything starts.
class BluetoothNeighbours(private val context: Context, private val tell: (JSObject) -> Unit) {
    private val work = object : Handler(HandlerThread("forum-bluetooth").apply { start() }.looper) {
        override fun dispatchMessage(msg: Message) {
            try {
                super.dispatchMessage(msg)
            } catch (e: RuntimeException) {
                Log.w(TAG, "Bluetooth failed", e)
                hush()
                deafen()
                later(settle, RETRY)
            }
        }
    }
    private val manager: BluetoothManager? = context.getSystemService(BluetoothManager::class.java)
    private val adapter: BluetoothAdapter? get() = manager?.adapter

    private var on = false
    private var seen = true
    private var playing = false
    private var id = ""
    /** What the launcher says; null keeps it out of the air but listening. */
    private var beacon: ByteArray? = null
    private var told = ""
    private var book = NearbyBook<BluetoothDevice>("")
    private var voice: Voice? = null
    private var ear: Ear? = null
    private var reading: Reading? = null
    /** This phone cannot advertise: it hears others, and they do not hear it. */
    private var mute = false
    private var refused = 0

    private val settle = Runnable { settle() }
    private val renew = Runnable { deafen(); settle() }
    private val pump = Runnable { pump() }
    private val changes = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = settle()
    }

    /** What the player wants: whether to look for others, and what to tell them. */
    fun say(on: Boolean, id: String, beacon: String?) {
        work.post {
            if (on && !this.on) {
                book = NearbyBook(id)
                context.registerReceiver(changes, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED).apply { addAction(LocationManager.MODE_CHANGED_ACTION) }, null, work)
            } else if (!on && this.on) {
                context.unregisterReceiver(changes)
            }
            this.on = on
            this.id = id
            this.beacon = beacon?.toByteArray()
            settle()
        }
    }

    /**
     * On the screen the launcher listens and speaks. Listening costs the most, so under the game
     * it only speaks, and left for another app, where Android soon freezes it, it does neither.
     */
    fun place(seen: Boolean, playing: Boolean) {
        work.post {
            this.seen = seen
            this.playing = playing
            // Android turns away an app that starts to listen five times in half a minute.
            if (seen) settle() else later(settle, 10_000)
        }
    }

    private fun later(what: Runnable, ms: Long) {
        work.removeCallbacks(what)
        work.postDelayed(what, ms)
    }

    private fun settle() {
        work.removeCallbacks(settle)
        val radio = if (on) state(context) else ""
        // A phone that may not listen because of its location can still be found by others.
        val speaks = radio == "on" || radio.startsWith("place") && adapter?.isEnabled == true
        if (!speaks) {
            mute = false
            refused = 0
        }
        if (speaks && (seen || playing)) speak() else hush()
        if (radio == "on" && seen) listen() else deafen()
        if (!on) {
            told = ""
            return book.clear()
        }
        val word = when {
            Manifest.permission.ACCESS_LOCAL_NETWORK in missing(context) -> "blocked"
            radio == "on" && mute && beacon != null -> "mute"
            else -> radio
        }
        if (word == told) return
        told = word
        tell(JSObject().put("state", word))
    }

    /* The launcher's own voice */

    private fun speak() {
        val said = beacon
        if (said == null || mute) return hush()
        (voice ?: Voice().also { voice = it; it.open() }).say(NearbyPacket.pack(id, said))
    }

    private fun hush() {
        voice?.close()
        voice = null
    }

    /** The server that gives the beacon out, and the advertisement that leads to it. */
    private inner class Voice : BluetoothGattServerCallback() {
        private var server: BluetoothGattServer? = null
        private var advert: Advert? = null
        private var ready = false
        // What each reader began with: parts of two beacons would make no sense together.
        private val given = HashMap<String, ByteArray>()
        private val late = Runnable { fail() }

        fun open() {
            work.postDelayed(late, 10_000)
            server = manager?.openGattServer(context, this)
            val service = BluetoothGattService(SERVICE.uuid, BluetoothGattService.SERVICE_TYPE_PRIMARY)
            service.addCharacteristic(BluetoothGattCharacteristic(BEACON, BluetoothGattCharacteristic.PROPERTY_READ, BluetoothGattCharacteristic.PERMISSION_READ))
            if (server?.addService(service) != true) fail()
        }

        fun close() {
            work.removeCallbacks(late)
            runCatching { advert?.stop() }
            runCatching { server?.close() }
        }

        /** Tries again later; a phone that refuses time after time stays mute. */
        private fun fail(never: Boolean = false) {
            if (voice !== this) return
            hush()
            mute = never || ++refused >= 3
            later(settle, if (mute) 0 else RETRY)
        }

        /** Another beacon has another mark, and with it another advertisement. */
        fun say(packet: ByteArray) {
            if (!ready || advert?.packet.contentEquals(packet)) return
            advert?.stop()
            advert = Advert(packet).apply { start() }
        }

        private fun step(run: () -> Unit) {
            work.post { if (voice === this) run() }
        }

        override fun onServiceAdded(status: Int, service: BluetoothGattService) = step {
            work.removeCallbacks(late)
            ready = status == BluetoothGatt.GATT_SUCCESS
            if (ready) speak() else fail()
        }

        override fun onCharacteristicReadRequest(device: BluetoothDevice, request: Int, offset: Int, c: BluetoothGattCharacteristic) = step {
            if (offset == 0) {
                if (given.size >= 32) given.clear()
                given[device.address] = beacon ?: ByteArray(0)
            }
            val part = given[device.address]?.let { NearbyPacket.part(it, offset) }
            server?.sendResponse(device, request, if (part != null) BluetoothGatt.GATT_SUCCESS else BluetoothGatt.GATT_INVALID_OFFSET, offset, part)
        }

        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, state: Int) = step {
            if (state == BluetoothProfile.STATE_DISCONNECTED) given.remove(device.address)
        }

        private inner class Advert(val packet: ByteArray) : AdvertiseCallback() {
            fun start() {
                val how = AdvertiseSettings.Builder()
                    .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
                    .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
                    .setConnectable(true)
                    .build()
                // The service id takes most of a packet's 31 bytes, so the launcher's own bytes
                // go into the answer to a scan.
                val what = AdvertiseData.Builder().addServiceUuid(SERVICE).build()
                val more = AdvertiseData.Builder().addServiceData(SERVICE, packet).build()
                val air = adapter?.bluetoothLeAdvertiser ?: return fail(never = true)
                air.startAdvertising(how, what, more, this)
            }

            fun stop() {
                adapter?.bluetoothLeAdvertiser?.stopAdvertising(this)
            }

            override fun onStartSuccess(how: AdvertiseSettings) = step { refused = 0 }

            override fun onStartFailure(code: Int) = step {
                if (advert === this) fail(never = code == ADVERTISE_FAILED_FEATURE_UNSUPPORTED)
            }
        }
    }

    /* The others */

    private fun listen() {
        if (ear != null) return
        val scanner = adapter?.bluetoothLeScanner ?: return later(settle, RETRY)
        // A new listener each time: Android remembers one that Bluetooth went off under and
        // refuses it.
        val new = Ear()
        scanner.startScan(
            listOf(ScanFilter.Builder().setServiceUuid(SERVICE).build()),
            ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build(),
            new,
        )
        ear = new
        // Android quietly stops handing results to an app that has listened for too long.
        later(renew, 8 * 60_000)
        pump()
    }

    private fun deafen() {
        for (r in listOf(renew, pump)) work.removeCallbacks(r)
        reading?.close()
        reading = null
        ear?.let { runCatching { adapter?.bluetoothLeScanner?.stopScan(it) } }
        ear = null
    }

    private inner class Ear : ScanCallback() {
        override fun onScanResult(type: Int, result: ScanResult) {
            work.post {
                val who = NearbyPacket.unpack(result.scanRecord?.getServiceData(SERVICE))
                if (ear !== this || who == null) return@post
                book.hear(who, result.device, SystemClock.elapsedRealtime())?.let { tell(JSObject().put("beacon", it.said)) }
                pump()
            }
        }

        override fun onScanFailed(code: Int) {
            work.post {
                if (ear !== this) return@post
                deafen()
                later(settle, RETRY)
            }
        }
    }

    /** Reads the launchers whose beacon is new, one at a time. */
    private fun pump() {
        work.removeCallbacks(pump)
        if (reading != null || ear == null) return
        val now = SystemClock.elapsedRealtime()
        val next = book.next(now)
        if (next != null) Reading(next).start() else book.wait(now)?.let { later(pump, it + 50) }
    }

    /** One call: connect, ask for long packets, find the beacon, read it and hang up. */
    private inner class Reading(private val who: NearbyBook<BluetoothDevice>.Entry) : BluetoothGattCallback() {
        private var gatt: BluetoothGatt? = null
        private var stage = 0
        private val late = Runnable { end(null) }

        @Suppress("DEPRECATION") // What came instead is from Android 17.
        fun start() {
            reading = this
            work.postDelayed(late, 12_000)
            gatt = who.device.connectGatt(context, false, this, BluetoothDevice.TRANSPORT_LE)
            if (gatt == null) end(null)
        }

        /** Some phones call back twice: each stage passes once, and none after the call is over. */
        private fun step(from: Int, run: () -> Boolean) {
            work.post {
                if (reading !== this || stage != from) return@post
                stage++
                if (!run()) end(null)
            }
        }

        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, state: Int) {
            // Any other answer, 133 among them, ends the call.
            if (status != BluetoothGatt.GATT_SUCCESS || state != BluetoothProfile.STATE_CONNECTED) {
                work.post { end(null) }
                return
            }
            step(0) {
                // Some phones never answer this one, so the second try goes without it.
                if (who.tries == 0 && g.requestMtu(517)) return@step true
                stage++
                g.discoverServices()
            }
        }

        override fun onMtuChanged(g: BluetoothGatt, mtu: Int, status: Int) = step(1) { g.discoverServices() }

        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) = step(2) {
            g.getService(SERVICE.uuid)?.getCharacteristic(BEACON)?.let(g::readCharacteristic) == true
        }

        @Deprecated("Android 13 has another one, which calls this one by itself")
        @Suppress("DEPRECATION")
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) {
            val value = c.value
            step(3) { end(value.takeIf { status == BluetoothGatt.GATT_SUCCESS }); true }
        }

        private fun end(value: ByteArray?) {
            if (reading !== this) return
            close()
            reading = null
            val now = SystemClock.elapsedRealtime()
            if (value == null) {
                book.failed(who, now)
            } else {
                book.read(who, value, now)
                tell(JSObject().put("beacon", who.said))
            }
            pump()
        }

        fun close() {
            work.removeCallbacks(late)
            runCatching { gatt?.disconnect() }
            runCatching { gatt?.close() }
        }
    }

    companion object {
        private const val TAG = "ForumLauncher"
        private const val RETRY = 30_000L
        private val SERVICE = ParcelUuid.fromString("c7b41d7c-f971-432a-bcaf-728b961a4c0e")
        private val BEACON = UUID.fromString("d204c563-38bb-470f-9342-c2199531e357")

        /** What the player has yet to allow before the phone may look around. */
        fun missing(context: Context): List<String> {
            val sdk = Build.VERSION.SDK_INT
            val all = mutableListOf<String>()
            if (context.packageManager.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) {
                // Before Android 12 looking for Bluetooth devices counts as finding out the place.
                if (sdk < Build.VERSION_CODES.S) all += Manifest.permission.ACCESS_FINE_LOCATION
                else all += listOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT)
            }
            // From Android 17 neither the search over Wi-Fi nor the game reaches the local network
            // without it.
            if (sdk >= Build.VERSION_CODES.CINNAMON_BUN) all += Manifest.permission.ACCESS_LOCAL_NETWORK
            return all.filter { context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        }

        /** What stands in the way of Bluetooth, in a word for the window; "on" when nothing does. */
        fun state(context: Context): String {
            val adapter = context.getSystemService(BluetoothManager::class.java)?.adapter
            val missing = missing(context)
            return when {
                adapter == null || !context.packageManager.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE) -> "none"
                Manifest.permission.ACCESS_FINE_LOCATION in missing -> "place-denied"
                missing.any { it != Manifest.permission.ACCESS_LOCAL_NETWORK } -> "denied"
                !adapter.isEnabled -> "off"
                placeOff(context) -> "place-off"
                else -> "on"
            }
        }

        /** Before Android 12 Bluetooth finds nobody while the phone's location is switched off. */
        private fun placeOff(context: Context): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return context.getSystemService(LocationManager::class.java)?.isLocationEnabled == false
            @Suppress("DEPRECATION")
            return Settings.Secure.getInt(context.contentResolver, Settings.Secure.LOCATION_MODE, 0) == Settings.Secure.LOCATION_MODE_OFF
        }
    }
}
