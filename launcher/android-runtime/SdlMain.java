package ru.forumminecraft.engine;

import java.lang.reflect.InvocationTargetException;
import java.util.Arrays;

/** SDL must poll events on the thread that runs the game's main method. */
public final class SdlMain {
    private static native boolean markMain(String sdlLibrary);

    public static void main(String[] args) throws Throwable {
        System.load(args[0]);
        if (!markMain(args[1])) {
            throw new IllegalStateException("Не удалось подготовить SDL3");
        }
        Class<?> game = Class.forName(args[2], true, Thread.currentThread().getContextClassLoader());
        try {
            game.getMethod("main", String[].class).invoke(null, (Object) Arrays.copyOfRange(args, 3, args.length));
        } catch (InvocationTargetException error) {
            throw error.getCause();
        }
    }
}
