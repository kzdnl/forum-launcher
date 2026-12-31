package ru.forumminecraft.launcher

/** Something mcDev Client can be asked to do without a key (Acts.java): how is «tap», «hold» or «wheel». */
data class ClientAct(val id: String, val name: String, val icon: String, val how: String, val switches: Boolean)

/**
 * A button that the player has put on the screen: a key of a computer, a button of the mouse or
 * something of mcDev Client. Its slot is where it stands until it is dragged elsewhere.
 */
data class OwnButton(val act: String, val name: String, val icon: String, val how: How, val slot: Int) {
    /** Once, for as long as the finger stays, until the next press, or a wheel that is chosen from with the same finger. */
    enum class How { TAP, HOLD, LATCH, WHEEL }

    /** Its name among the places of the buttons. */
    val place get() = "own:$act"
    /** Whether the client does it and not a key. */
    val client get() = act.startsWith("act:")
}

object OwnButtons {
    /** More would leave nothing of the picture. */
    const val MOST = 24

    /** A line for each; what an older or a broken launcher has written wrong is passed over. */
    fun read(text: String) = text.lineSequence().mapNotNull { line ->
        val p = line.split('\t')
        if (p.size != 5 || p[0].isEmpty()) return@mapNotNull null
        val how = OwnButton.How.entries.firstOrNull { it.name == p[3] } ?: return@mapNotNull null
        OwnButton(p[0], p[1], p[2], how, p[4].toIntOrNull()?.takeIf { it in 0 until MOST } ?: return@mapNotNull null)
    }.distinctBy { it.act }.take(MOST).toList()

    fun write(all: List<OwnButton>) = all.joinToString("\n") { "${it.act}\t${plain(it.name)}\t${plain(it.icon)}\t${it.how}\t${it.slot}" }

    private fun plain(text: String) = text.replace(Regex("[\\t\\r\\n]+"), " ").trim()

    /** The first place where nothing stands, so that the others stay where they are when one goes. */
    fun free(all: List<OwnButton>) = (0 until MOST).first { slot -> all.none { it.slot == slot } }

    fun of(a: ClientAct, all: List<OwnButton>): OwnButton {
        val how = when (a.how) {
            "wheel" -> OwnButton.How.WHEEL
            "hold" -> OwnButton.How.HOLD
            else -> OwnButton.How.TAP
        }
        return OwnButton(a.id, a.name, a.icon, how, free(all))
    }

    fun of(cap: Cap, all: List<OwnButton>) =
        OwnButton(cap.act, cap.name, "", if (cap.act.startsWith("scroll:")) OwnButton.How.TAP else OwnButton.How.HOLD, free(all))

    /** The client may have another language or other words for its things than when the button was made. */
    fun renamed(all: List<OwnButton>, acts: Map<String, ClientAct>) = all.map { b ->
        val a = acts[b.act] ?: return@map b
        val fresh = of(a, emptyList())
        b.copy(name = a.name, icon = a.icon, how = if (fresh.how == OwnButton.How.HOLD && b.how == OwnButton.How.LATCH) b.how else fresh.how)
    }

    /** Whether the player may choose between holding and latching. */
    fun choosable(b: OwnButton) = b.how == OwnButton.How.HOLD || b.how == OwnButton.How.LATCH
}

/** A key as it is drawn: its sign, what it presses, how many times wider than a letter it is and its name where the sign is not enough. */
class Cap(val sign: String, val act: String, val wide: Float = 1f, val name: String = sign)

/** The keys of a computer in their rows, for the panel over the game and for choosing one for a button. */
object KeyRows {
    private fun key(sign: String, code: Int, wide: Float = 1f, name: String = sign) = Cap(sign, "key:$code", wide, name)
    private fun letters(row: String) = row.map { key(it.toString(), it.code) }

    private val mouse = listOf(
        Cap("ЛКМ", "mouse:0", 1.4f, "Левая кнопка мыши"), Cap("СКМ", "mouse:2", 1.4f, "Средняя кнопка мыши"), Cap("ПКМ", "mouse:1", 1.4f, "Правая кнопка мыши"),
        Cap("М4", "mouse:3", 1.2f, "Кнопка мыши 4"), Cap("М5", "mouse:4", 1.2f, "Кнопка мыши 5"),
        Cap("Кол ↑", "scroll:1", 1.4f, "Колесо вверх"), Cap("Кол ↓", "scroll:-1", 1.4f, "Колесо вниз"),
    )

    val main = listOf(
        listOf(key("Esc", 256, 1.2f)) + (1..12).map { key("F$it", 289 + it) } + listOf(key("Ins", 260, .9f, "Insert"), key("Del", 261, .9f, "Delete")),
        listOf(key("`", 96)) + letters("1234567890") + listOf(key("-", 45), key("=", 61), key("⌫", 259, 2f, "Backspace")),
        listOf(key("Tab", 258, 1.5f)) + letters("QWERTYUIOP") + listOf(key("[", 91), key("]", 93), key("\\", 92, 1.5f)),
        listOf(key("Caps", 280, 1.8f, "Caps Lock")) + letters("ASDFGHJKL") + listOf(key(";", 59), key("'", 39), key("Enter", 257, 2.2f)),
        listOf(key("Shift", 340, 2.2f)) + letters("ZXCVBNM") + listOf(key(",", 44), key(".", 46), key("/", 47), key("↑", 265, 1f, "Стрелка вверх"), key("Shift", 344, 1.8f, "Правый Shift")),
        listOf(key("Ctrl", 341, 1.6f), key("Alt", 342, 1.4f), key("Пробел", 32, 5.8f), key("Alt", 346, 1.4f, "Правый Alt"), key("Ctrl", 345, 1.6f, "Правый Ctrl"), key("←", 263, 1f, "Стрелка влево"), key("↓", 264, 1f, "Стрелка вниз"), key("→", 262, 1f, "Стрелка вправо")),
        mouse,
    )

    val numbers = listOf(
        listOf("7", "8", "9").map { num(it) } + listOf(num("/", 331), key("Ins", 260, 1f, "Insert"), key("Home", 268), key("PgUp", 266, 1f, "Page Up")),
        listOf("4", "5", "6").map { num(it) } + listOf(num("*", 332), key("Del", 261, 1f, "Delete"), key("End", 269), key("PgDn", 267, 1f, "Page Down")),
        listOf("1", "2", "3").map { num(it) } + listOf(num("-", 333), key("⌫", 259, 1f, "Backspace"), key("↑", 265, 1f, "Стрелка вверх"), key("Enter", 257)),
        listOf(num("0"), num(".", 330), num("Enter", 335), num("+", 334), key("←", 263, 1f, "Стрелка влево"), key("↓", 264, 1f, "Стрелка вниз"), key("→", 262, 1f, "Стрелка вправо")),
        mouse,
    )

    private fun num(sign: String, code: Int = 320 + sign.toInt()) = key("Num $sign", code)

    /** Every key once, to find the name of one. */
    val all = (main + numbers).flatten().distinctBy { it.act }

    /** What stays down after a tap until another key has been pressed with it. */
    fun modifier(act: String) = act == "key:340" || act == "key:341" || act == "key:342" || act == "key:344" || act == "key:345" || act == "key:346"
}
