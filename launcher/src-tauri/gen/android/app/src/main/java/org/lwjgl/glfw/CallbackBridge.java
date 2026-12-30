package org.lwjgl.glfw;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import ru.forumminecraft.launcher.GameActivity;

/** JNI callbacks shared by ART and the game's patched GLFW. */
public final class CallbackBridge {
    private CallbackBridge() {}
    public static volatile GameActivity activity;
    public static volatile boolean grabbed;
    public static volatile int windowWidth, windowHeight;
    public static native boolean nativeIsGrabbing();
    public static void onGrabStateChanged(boolean value) {
        grabbed = value;
        GameActivity game = activity;
        if (game != null) game.runOnUiThread(() -> game.showGameControls(value));
    }
    public static void onCursorShapeChanged(int shape) {}
    public static void onGraphicOutput() {}
    public static void onDirectInputEnable() {}
    public static boolean notifyLauncher(int type, int[] args) { return false; }
    public static String accessAndroidClipboard(int operation, String text) {
        GameActivity game = activity;
        if (game == null) return "";
        ClipboardManager cb = (ClipboardManager)game.getSystemService(Context.CLIPBOARD_SERVICE);
        if (operation == 2000) {
            cb.setPrimaryClip(ClipData.newPlainText("Minecraft", text));
            return "";
        }
        if (operation != 2001) return "";
        ClipData data = cb.getPrimaryClip();
        return data == null || data.getItemCount() == 0 ? "" : data.getItemAt(0).coerceToText(game).toString();
    }
    public static native void nativeSetUseInputStackQueue(boolean value);
    public static native boolean nativeSendChar(char c);
    public static native boolean nativeSendCharMods(char c, int mods);
    public static native void nativeSendKey(int key, int scan, int action, int mods);
    public static native void nativeSendCursorPos(float x, float y);
    public static native void nativeSendMouseButton(int button, int action, int mods);
    public static native void nativeResetInputState();
    public static native void nativeSendScroll(double x, double y);
    public static native void nativeSendScreenSize(int width, int height);
}
