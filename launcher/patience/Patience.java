package ru.forumminecraft.patience;

import java.awt.Component;
import java.awt.Container;
import java.awt.Frame;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.lang.instrument.ClassFileTransformer;
import java.lang.instrument.Instrumentation;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.security.ProtectionDomain;
import java.time.Duration;
import java.util.Arrays;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Gives the requests of a loading modpack an end. Java's own HTTP client waits for an answer without
 * a limit unless a mod sets one, and many do not: a site that takes the connection and then says
 * nothing, as a provider makes it with a closed one, keeps the pack at its loading screen for good.
 * Here a request that brings no limit of its own gets one; a mod sees the usual error of a site
 * that is not there and goes on. Once the player is in a world or on a server the limits are gone:
 * what a mod asks in play may take its time.
 *
 * <p>Java has no property for this, so the one class that holds a request is changed as it is loaded:
 * its constructors end by reading the limit for the thread they run on.
 *
 * <p>It also mends the way into a world and onto a server. The game of 1.7 to 1.20.4 stops reading its
 * connection for each change of the protocol and lets it read again a moment later, from two threads
 * at once. When Netty believes that the reading goes on already, it does not start it anew, and the
 * player looks at «Connecting to the server…» for half a minute and is thrown out: the answer lies
 * there unread. Here «read» always starts the reading.
 *
 * <p>And it keeps a quick join (forum.join holds the address) until the game is ready for a server. A game
 * of 1.14 to 1.19.4 told to join one connects while its loading screen still stands: the world comes before
 * the models of the blocks and the game falls. Up to 1.19.4 it also joins without noting the server, as its
 * own list does, and falls when the server offers a pack of resources. The connection waits here at the
 * making of its channel, and the note is written before it goes on.
 *
 * <p>Last, it lets Classic, Indev, Infdev and the first Alpha end by the cross of their window. The program
 * that shows them there answers the cross with System.exit(1): the world is not kept, the launcher hears of a
 * fall, and Java 8 often stands still for good, as it closes the window from the window's own thread. Here the
 * game is ended the way a browser ended it, which keeps the world, and only then Java. Built by build.mjs,
 * for Java 8 and newer.
 */
public final class Patience implements ClassFileTransformer {
    private static final String REQUEST = "jdk/internal/net/http/HttpRequestBuilderImpl";
    private static final String CONNECTION = "io/netty/channel/DefaultChannelConfig";
    private static final String KEY = "forum.patience";
    /** While one of these waits, nothing moves on the loading screen. Their numbers are left out. */
    private static final String[] LOADING = {"main", "Render thread", "modloading-worker-", "modloading-sync-worker", "Worker-Main-", "Worker-ResourceReload-"};
    /** A pack of hundreds of mods loads for minutes on a slow computer. */
    private static final Duration LONGEST = Duration.ofMinutes(20);
    private static final String MAIN = "net.minecraft.client.main.Main";
    /** The thread that connects waits for the lock on its own name, without its number. */
    private static final String CONNECTOR = "Server Connector #".intern();
    /** A game that waits to connect and shows no loading screen for this long has none. */
    private static final long BARE = TimeUnit.SECONDS.toNanos(60);

    private static final String CROSS = "net/minecraft/launchwrapper/injector/AlphaVanillaTweakInjector$1";
    /** The game itself waits for its thread for five seconds and then keeps the world without it. */
    private static final long LEAVING = TimeUnit.SECONDS.toMillis(15);
    private static final AtomicBoolean LEFT = new AtomicBoolean();

    private final String wanted;
    private boolean changed;

    private Patience(String wanted) {
        this.wanted = wanted;
    }

    public static void premain(String limits, Instrumentation instrumentation) {
        String[] java = System.getProperty("java.specification.version").split("[.]");
        int version = Integer.parseInt(java[java.length - 1]);
        // Java 8 has no such client. From Java 26 on the limit of a request counts the whole answer:
        // a large file may take longer.
        boolean limited = version > 10 && version < 26 && load(instrumentation, REQUEST, ClassLoader.getSystemClassLoader().getParent());
        if (limited) {
            for (String thread : LOADING) System.setProperty(KEY + '.' + thread, "PT15S");
            System.setProperty(KEY, "PT45S");
        }
        // The window comes later, with the class that listens to its cross.
        if (System.getProperty("sun.java.command", "").contains(".AlphaVanillaTweaker")) instrumentation.addTransformer(new Patience(CROSS));
        Thread watch = new Thread(() -> watch(instrumentation, limited), "forum-patience");
        watch.setDaemon(true);
        watch.start();
    }

    /** Loads the class before its first use and changes it on the way. */
    private static boolean load(Instrumentation instrumentation, String name, ClassLoader loader) {
        Patience patience = new Patience(name);
        instrumentation.addTransformer(patience);
        try {
            Class.forName(name.replace('/', '.'), false, loader);
        } catch (Throwable absent) {
            // A Java without this client has nobody to wait for, a game before 1.7 has no Netty.
        } finally {
            instrumentation.removeTransformer(patience);
        }
        return patience.changed;
    }

    private static void watch(Instrumentation instrumentation, boolean limited) {
        long start = System.nanoTime();
        boolean met = false;
        try {
            String address = System.getProperty("forum.join");
            if (address != null) {
                met = true;
                join(instrumentation, address, start);
            }
            while ((limited || !met) && System.nanoTime() - start < LONGEST.toNanos()) {
                Thread[] threads = threads();
                Thread game = met ? null : game(threads);
                if (game != null) {
                    load(instrumentation, CONNECTION, game.getContextClassLoader());
                    met = true;
                }
                if (limited && playing(threads)) {
                    unlimit();
                    limited = false;
                }
                Thread.sleep(met ? 2000 : 250);
            }
        } catch (InterruptedException stopped) {
            // The limits go all the same.
        }
        if (limited) unlimit();
    }

    /** Holds the connection to the server until the game has loaded, then writes down where it goes. */
    private static void join(Instrumentation instrumentation, String address, long start) throws InterruptedException {
        // From here on, before the class of the connection is changed: no thread slips by.
        synchronized (CONNECTOR) {
            Thread game = null;
            while (game == null) {
                if (System.nanoTime() - start > LONGEST.toNanos()) return;
                Thread.sleep(100);
                game = game(threads());
            }
            load(instrumentation, CONNECTION, game.getContextClassLoader());
            try {
                Object client = null;
                Field screen = null;
                boolean noted = false;
                long waits = 0;
                while (game.isAlive() && System.nanoTime() - start < LONGEST.toNanos()) {
                    if (client == null) client = client(game);
                    if (client != null) {
                        if (!noted) noted = note(client, address);
                        if (screen == null) screen = loading(client);
                        else if (screen.get(client) == null) return;
                    }
                    if (screen == null) {
                        if (waits == 0 && connecting()) waits = System.nanoTime();
                        if (waits != 0 && (!Boolean.getBoolean("forum.joinLoaded") && client != null || System.nanoTime() - waits > BARE)) return;
                    }
                    Thread.sleep(100);
                }
            } catch (ReflectiveOperationException | RuntimeException | LinkageError other) {
                // A game built another way joins as it would without us.
            }
        }
    }

    private static boolean connecting() {
        for (Thread thread : threads()) {
            if (thread.getName().startsWith(CONNECTOR)) return true;
        }
        return false;
    }

    /** The game itself: what the first class of it runs, and it keeps itself in a field of its own. */
    private static Object client(Thread game) throws ReflectiveOperationException {
        StackTraceElement[] stack = game.getStackTrace();
        int main = -1;
        for (int i = 1; i < stack.length && main < 0; i++) {
            if (stack[i].getClassName().equals(MAIN)) main = i;
        }
        // While it is being made it is not whole yet.
        if (main < 0 || stack[main - 1].getMethodName().equals("<init>")) return null;
        Class<?> type = Class.forName(stack[main - 1].getClassName(), false, game.getContextClassLoader());
        for (Field field : type.getDeclaredFields()) {
            if (field.getType() != type || !Modifier.isStatic(field.getModifiers())) continue;
            field.setAccessible(true);
            return field.get(null);
        }
        return null;
    }

    /** The field with the loading screen: such a screen is made of the game, the loading, what follows it and a flag. */
    private static Field loading(Object client) throws ReflectiveOperationException {
        for (Field field : client.getClass().getDeclaredFields()) {
            if (Modifier.isStatic(field.getModifiers()) || !Modifier.isAbstract(field.getType().getModifiers())) continue;
            field.setAccessible(true);
            Object value = field.get(client);
            if (value == null) continue;
            for (Class<?> type = value.getClass(); type != null && type != field.getType(); type = type.getSuperclass()) {
                for (Constructor<?> made : type.getDeclaredConstructors()) {
                    Class<?>[] of = made.getParameterTypes();
                    if (of.length == 4 && of[0] == client.getClass() && of[1].isInterface() && of[2].isInterface() && of[3] == boolean.class) return field;
                }
            }
        }
        return null;
    }

    /** Writes the server where a join from the game's own list writes it. Whether there is nothing left to write. */
    private static boolean note(Object client, String address) throws ReflectiveOperationException {
        for (Field field : client.getClass().getDeclaredFields()) {
            Class<?> type = field.getType();
            if (Modifier.isStatic(field.getModifiers()) || type.isPrimitive() || type.isArray() || type.getName().startsWith("java.")) continue;
            Constructor<?> server;
            try {
                server = type.getDeclaredConstructor(String.class, String.class, boolean.class);
            } catch (NoSuchMethodException another) {
                continue;
            }
            field.setAccessible(true);
            server.setAccessible(true);
            if (field.get(client) == null) field.set(client, server.newInstance("Minecraft Server", address, false));
            return true;
        }
        return true;
    }

    private static void unlimit() {
        for (String thread : LOADING) System.clearProperty(KEY + '.' + thread);
        System.clearProperty(KEY);
    }

    private static Thread[] threads() {
        ThreadGroup all = Thread.currentThread().getThreadGroup();
        while (all.getParent() != null) all = all.getParent();
        Thread[] threads = new Thread[all.activeCount() * 2 + 16];
        return Arrays.copyOf(threads, all.enumerate(threads));
    }

    /** The game names its first thread when its classes can be loaded, long before it connects. */
    private static Thread game(Thread[] threads) {
        for (Thread thread : threads) {
            if (thread.getName().equals("Render thread") || thread.getName().equals("Client thread")) return thread;
        }
        return null;
    }

    /** A world of the player's own has its server's thread, a server is reached through Netty's. */
    private static boolean playing(Thread[] threads) {
        for (Thread thread : threads) {
            String name = thread.getName();
            if (name.equals("Server thread") || name.startsWith("Netty") && name.contains("Client")) return true;
        }
        return false;
    }

    @Override
    public byte[] transform(ClassLoader loader, String name, Class<?> known, ProtectionDomain domain, byte[] bytes) {
        if (!wanted.equals(name)) return null;
        try {
            byte[] patched = CONNECTION.equals(name) ? connection(bytes) : CROSS.equals(name) ? cross(bytes) : patch(bytes, "duration", "Ljava/time/Duration;", Patience::limit);
            changed = patched != null;
            return patched;
        } catch (IOException | RuntimeException other) {
            // Another Java, another class: the client stays as it is.
            return null;
        }
    }

    /** System.exit of the class becomes exit of this one: the name of its only other class is changed. */
    static byte[] cross(byte[] bytes) throws IOException {
        byte[] system = word("java/lang/System");
        int place = -1;
        for (int i = 0; i + system.length <= bytes.length; i++) {
            if (!Arrays.equals(Arrays.copyOfRange(bytes, i, i + system.length), system)) continue;
            if (place >= 0) return null;
            place = i;
        }
        if (place < 0) return null;
        ByteArrayOutputStream patched = new ByteArrayOutputStream(bytes.length + 32);
        patched.write(bytes, 0, place);
        patched.write(word(Patience.class.getName().replace('.', '/')));
        patched.write(bytes, place + system.length, bytes.length - place - system.length);
        return patched.toByteArray();
    }

    private static byte[] word(String text) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        DataOutputStream out = new DataOutputStream(bytes);
        out.writeByte(1);
        out.writeUTF(text);
        return bytes.toByteArray();
    }

    /** What the cross of an old game does now. The window's thread goes on: the game needs it to close. */
    public static void exit(int code) {
        if (LEFT.compareAndSet(false, true)) new Thread(() -> Runtime.getRuntime().halt(Old.leave(code)), "forum-leave").start();
    }

    /** The old game in its window. Apart from the rest: only here are the windows of Java asked for. */
    private static final class Old {
        /** Ends the game and tells the code for Java: one that had fallen before the cross keeps its own. */
        static int leave(int code) {
            try {
                Object game = null;
                for (Frame frame : Frame.getFrames()) {
                    if (game == null) game = applet(frame);
                }
                if (game == null || fallen(game)) return code;
                Method destroy = game.getClass().getMethod("destroy");
                Object ended = game;
                Thread work = new Thread(() -> {
                    try {
                        destroy.invoke(ended);
                    } catch (ReflectiveOperationException other) {
                        other.printStackTrace();
                    }
                }, "forum-leave-game");
                work.setDaemon(true);
                work.start();
                work.join(LEAVING);
                return 0;
            } catch (ReflectiveOperationException | InterruptedException | RuntimeException | LinkageError other) {
                return code;
            }
        }

        private static Object applet(Component place) {
            if (place.getClass().getName().endsWith(".MinecraftApplet")) return place;
            if (!(place instanceof Container)) return null;
            for (Component inner : ((Container) place).getComponents()) {
                Object found = applet(inner);
                if (found != null) return found;
            }
            return null;
        }

        /** A game that falls shows that in its window, and its thread is over. */
        private static boolean fallen(Object game) throws ReflectiveOperationException {
            for (Field field : game.getClass().getDeclaredFields()) {
                if (field.getType() != Thread.class) continue;
                field.setAccessible(true);
                Thread thread = (Thread) field.get(game);
                return thread != null && !thread.isAlive();
            }
            return false;
        }
    }

    private static byte[] connection(byte[] bytes) throws IOException {
        byte[] read = reading(bytes);
        if (System.getProperty("forum.join") == null) return read;
        byte[] held = patch(read == null ? bytes : read, "channel", "Lio/netty/channel/Channel;", Patience::turn);
        return held == null ? read : held;
    }

    /** setAutoRead(boolean) begins with «if (autoRead && !oldAutoRead) channel.read()». The second
        half goes: a second read of a channel that reads already changes nothing. */
    static byte[] reading(byte[] bytes) {
        int place = -1;
        for (int i = 0; i + 9 < bytes.length; i++) {
            // iload_1, ifeq, iload_2, ifne, aload_0, getfield
            if (bytes[i] != 0x1b || bytes[i + 1] != (byte) 0x99 || bytes[i + 4] != 0x1c || bytes[i + 5] != (byte) 0x9a || bytes[i + 8] != 0x2a || bytes[i + 9] != (byte) 0xb4) continue;
            if (place >= 0) return null;
            place = i + 4;
        }
        if (place < 0) return null;
        byte[] patched = bytes.clone();
        Arrays.fill(patched, place, place + 4, (byte) 0); // nop
        return patched;
    }

    private interface Ending {
        byte[] of(Pool pool, int self) throws IOException;
    }

    /** The class with something put before the end of its constructors, which have no other return.
        It is left as it is without the field that the class is known by. */
    private static byte[] patch(byte[] bytes, String field, String type, Ending ending) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(bytes));
        ByteArrayOutputStream result = new ByteArrayOutputStream(bytes.length + 1024);
        DataOutputStream out = new DataOutputStream(result);
        out.writeLong(in.readLong());

        int count = in.readUnsignedShort();
        int constants = bytes.length - in.available();
        String[] words = new String[count];
        for (int i = 1; i < count; i++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1: words[i] = in.readUTF(); break;
                case 5: case 6: in.skipBytes(8); i++; break;
                case 15: in.skipBytes(3); break;
                case 7: case 8: case 16: case 19: case 20: in.skipBytes(2); break;
                case 3: case 4: case 9: case 10: case 11: case 12: case 17: case 18: in.skipBytes(4); break;
                default: throw new IOException("constant " + tag);
            }
        }
        int body = bytes.length - in.available();
        in.readUnsignedShort();
        int self = in.readUnsignedShort();
        Pool pool = new Pool(count);
        byte[] more = ending.of(pool, self);
        out.writeShort(pool.count);
        out.write(bytes, constants, body - constants);
        out.write(pool.bytes.toByteArray());

        // Access, the class, its parent, the interfaces and the fields.
        in.readUnsignedShort();
        in.skipBytes(in.readUnsignedShort() * 2);
        boolean held = false;
        for (int fields = in.readUnsignedShort(); fields > 0; fields--) {
            in.readUnsignedShort();
            held |= field.equals(words[in.readUnsignedShort()]) & type.equals(words[in.readUnsignedShort()]);
            for (int n = in.readUnsignedShort(); n > 0; n--) skipAttribute(in);
        }
        if (!held) return null;
        int methods = bytes.length - in.available();
        out.write(bytes, body, methods - body);

        int done = 0;
        int left = in.readUnsignedShort();
        out.writeShort(left);
        for (; left > 0; left--) {
            out.writeShort(in.readUnsignedShort());
            int name = in.readUnsignedShort();
            out.writeShort(name);
            out.writeShort(in.readUnsignedShort());
            int attributes = in.readUnsignedShort();
            out.writeShort(attributes);
            for (; attributes > 0; attributes--) {
                int kind = in.readUnsignedShort();
                byte[] data = new byte[in.readInt()];
                in.readFully(data);
                if ("<init>".equals(words[name]) && "Code".equals(words[kind])) {
                    data = longer(data, more);
                    done++;
                }
                out.writeShort(kind);
                out.writeInt(data.length);
                out.write(data);
            }
        }
        rest(in, out);
        return done > 0 ? result.toByteArray() : null;
    }

    private static void rest(DataInputStream in, DataOutputStream out) throws IOException {
        byte[] left = new byte[in.available()];
        in.readFully(left);
        out.write(left);
    }

    private static void skipAttribute(DataInputStream in) throws IOException {
        in.readUnsignedShort();
        in.skipBytes(in.readInt());
    }

    /** The code of a constructor with `more` in place of the return it ends with. */
    private static byte[] longer(byte[] data, byte[] more) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(data));
        ByteArrayOutputStream result = new ByteArrayOutputStream(data.length + more.length);
        DataOutputStream out = new DataOutputStream(result);
        out.writeShort(Math.max(in.readUnsignedShort(), 5));
        out.writeShort(in.readUnsignedShort());
        byte[] code = new byte[in.readInt()];
        in.readFully(code);
        if (code[code.length - 1] != RETURN) throw new IOException("a constructor without a return at its end");
        out.writeInt(code.length - 1 + more.length);
        out.write(code, 0, code.length - 1);
        out.write(more);
        rest(in, out);
        return result.toByteArray();
    }

    private static final byte RETURN = (byte) 0xb1;

    /** The name of the thread that runs, without its number. */
    private static void name(DataOutputStream code, Pool pool) throws IOException {
        call(code, 0xb8, pool.member(10, "java/lang/Thread", "currentThread", "()Ljava/lang/Thread;"));
        call(code, 0xb6, pool.member(10, "java/lang/Thread", "getName", "()Ljava/lang/String;"));
        load(code, pool.text("[0-9]+"));
        load(code, pool.text(""));
        call(code, 0xb6, pool.member(10, "java/lang/String", "replaceAll", "(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;"));
    }

    /** synchronized (name.intern()) {}: whoever holds the name lets the thread go on. */
    private static byte[] turn(Pool pool, int self) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        DataOutputStream code = new DataOutputStream(bytes);
        name(code, pool);
        call(code, 0xb6, pool.member(10, "java/lang/String", "intern", "()Ljava/lang/String;"));
        code.writeByte(0x59); // dup
        code.writeByte(0xc2); // monitorenter
        code.writeByte(0xc3); // monitorexit
        code.writeByte(RETURN);
        return bytes.toByteArray();
    }

    /** duration = Duration.parse(getProperty("forum.patience." + thread, getProperty("forum.patience", "PT24H"))) */
    private static byte[] limit(Pool pool, int self) throws IOException {
        int property = pool.member(10, "java/lang/System", "getProperty", "(Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;");
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        DataOutputStream code = new DataOutputStream(bytes);
        code.writeByte(0x2a); // aload_0
        load(code, pool.text(KEY + '.'));
        name(code, pool);
        call(code, 0xb6, pool.member(10, "java/lang/String", "concat", "(Ljava/lang/String;)Ljava/lang/String;"));
        load(code, pool.text(KEY));
        load(code, pool.text("PT24H"));
        call(code, 0xb8, property);
        call(code, 0xb8, property);
        call(code, 0xb8, pool.member(10, "java/time/Duration", "parse", "(Ljava/lang/CharSequence;)Ljava/time/Duration;"));
        call(code, 0xb5, pool.member(9, self, "duration", "Ljava/time/Duration;")); // putfield
        code.writeByte(RETURN);
        return bytes.toByteArray();
    }

    private static void load(DataOutputStream code, int constant) throws IOException {
        call(code, 0x13, constant); // ldc_w
    }

    private static void call(DataOutputStream code, int operation, int constant) throws IOException {
        code.writeByte(operation);
        code.writeShort(constant);
    }

    /** What is added after the constants of the class. */
    private static final class Pool {
        final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        private final DataOutputStream out = new DataOutputStream(bytes);
        int count;

        Pool(int count) {
            this.count = count;
        }

        private int word(String text) throws IOException {
            byte[] data = text.getBytes(StandardCharsets.US_ASCII);
            out.writeByte(1);
            out.writeShort(data.length);
            out.write(data);
            return count++;
        }

        private int pair(int tag, int first, int second) throws IOException {
            out.writeByte(tag);
            out.writeShort(first);
            out.writeShort(second);
            return count++;
        }

        private int single(int tag, String text) throws IOException {
            int word = word(text);
            out.writeByte(tag);
            out.writeShort(word);
            return count++;
        }

        int text(String text) throws IOException {
            return single(8, text);
        }

        int member(int tag, String owner, String name, String type) throws IOException {
            return member(tag, single(7, owner), name, type);
        }

        int member(int tag, int owner, String name, String type) throws IOException {
            int called = word(name);
            int typed = word(type);
            return pair(tag, owner, pair(12, called, typed));
        }
    }
}
