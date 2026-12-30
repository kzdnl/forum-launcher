package ru.forumminecraft.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.hypot

class OwnButtonsTest {
    private val emotes = ClientAct("act:emotes", "Эмоции", "emote", "wheel", false)
    private val talk = ClientAct("act:voice.talk", "Говорить", "mic", "hold", false)

    private fun key(act: String) = KeyRows.all.first { it.act == act }

    @Test
    fun whatThePlayerHasMadeComesBack() {
        var all = listOf(OwnButtons.of(emotes, emptyList()))
        all = all + OwnButtons.of(talk, all)
        all = all + OwnButtons.of(key("key:72"), all)
        assertEquals(listOf(0, 1, 2), all.map { it.slot })
        assertEquals(listOf(OwnButton.How.WHEEL, OwnButton.How.HOLD, OwnButton.How.HOLD), all.map { it.how })
        assertEquals(all, OwnButtons.read(OwnButtons.write(all)))
        assertEquals(emptyList<OwnButton>(), OwnButtons.read(""))
    }

    @Test
    fun aBrokenLineTakesNoOtherWithIt() {
        val good = "key:72\tH\t\tHOLD\t3"
        assertEquals(listOf(OwnButton("key:72", "H", "", OwnButton.How.HOLD, 3)), OwnButtons.read("nonsense\nkey:1\tA\t\tBITE\t1\n$good\nkey:2\tB\t\tHOLD\t-4\n$good"))
        // A name may hold anything the client says.
        val odd = OwnButtons.of(talk.copy(name = "Го\tво\nрить"), emptyList())
        assertEquals("Го во рить", OwnButtons.read(OwnButtons.write(listOf(odd))).single().name)
    }

    @Test
    fun aButtonThatGoesLeavesTheOthersWhereTheyAre() {
        var all = emptyList<OwnButton>()
        for (code in 65..68) all = all + OwnButtons.of(key("key:$code"), all)
        all = all.filter { it.act != "key:66" }
        assertEquals(listOf(0, 2, 3), all.map { it.slot })
        assertEquals(1, OwnButtons.free(all))
    }

    @Test
    fun theClientMayNameItsThingsAnew() {
        val made = OwnButtons.of(talk, emptyList()).copy(how = OwnButton.How.LATCH)
        val now = OwnButtons.renamed(listOf(made, OwnButtons.of(key("key:72"), listOf(made))), mapOf(talk.id to talk.copy(name = "Talk")))
        assertEquals("Talk", now[0].name)
        // The choice of the player stays; a thing that is pressed otherwise now is pressed so.
        assertEquals(OwnButton.How.LATCH, now[0].how)
        assertEquals("H", now[1].name)
        assertEquals(OwnButton.How.TAP, OwnButtons.renamed(listOf(made), mapOf(talk.id to talk.copy(how = "tap")))[0].how)
    }

    @Test
    fun everyKeyOfThePanelIsOneTheGameKnows() {
        for (cap in KeyRows.all.filter { it.act.startsWith("key:") }) {
            val code = cap.act.removePrefix("key:").toInt()
            assertNotNull("${cap.name}: SDL3 hears the keys by Android's codes", ControlMath.android(code))
        }
        // All that a computer has: letters, digits, the row of F and the keypad.
        for (code in (65..90) + (48..57) + (290..301) + (320..329) + listOf(256, 257, 258, 259, 340, 341, 342)) key("key:$code")
        for (row in KeyRows.main.dropLast(1)) assertEquals(15f, row.map { it.wide }.sum(), .3f)
        assertTrue(KeyRows.modifier("key:340"))
        assertFalse(KeyRows.modifier("key:72"))
    }

    @Test
    fun aThumbReachesEverySectorAndTheArrows() {
        val height = 1080
        val density = 2.75f
        assertEquals(0f to 0f, ControlMath.aim(12f, 5f, density, height))
        // About a centimetre of the thumb is enough for the middle of a sector: the ring lies at a quarter of the height.
        val (x, y) = ControlMath.aim(52 * density, 0f, density, height)
        assertEquals(height * .27f, x, 1f)
        assertEquals(0f, y, .1f)
        // However far it goes, the pointer stays by the arrows and does not leave the wheel.
        val (far, down) = ControlMath.aim(-900f, 900f, density, height)
        assertEquals(height * .47f, hypot(far, down), 1f)
        assertTrue(far < 0 && down > 0)
    }

    @Test
    fun aLongNameParts() {
        assertEquals(listOf("Эмоции"), ControlMath.lines("Эмоции"))
        assertEquals(listOf("Метка по", "взгляду"), ControlMath.lines("Метка по взгляду"))
        assertEquals(listOf("Приседание"), ControlMath.lines("Приседание"))
        assertEquals(listOf("Постоянное", "приседание"), ControlMath.lines("Постоянное приседание"))
    }

    @Test
    fun areasMeetOnlyWhereTheyLieOnEachOther() {
        val a = ControlMath.Area(0f, 0f, 10f, 10f)
        assertTrue(ControlMath.meet(a, ControlMath.Area(9f, 9f, 5f, 5f)))
        assertFalse(ControlMath.meet(a, ControlMath.Area(10f, 0f, 5f, 5f)))
    }

    @Test
    fun thePicturesOfTheClientAreAtHand() {
        for (name in listOf("emote", "mic", "brush", "garage", "crosshair", "zap", "car-lamps", "elytra")) assertTrue(name, "c:$name" in PAD_ICONS)
        for (name in listOf("keys", "key", "wheel", "garage", "again")) assertTrue(name, name in PAD_ICONS)
    }
}
