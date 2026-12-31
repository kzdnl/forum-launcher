package com.movtery.zalithlauncher.bridge;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import org.lwjgl.glfw.CallbackBridge;
import ru.forumminecraft.launcher.GameActivity;
import ru.forumminecraft.launcher.JavaProcessorService;

public final class ZLNativeInvoker {
    private ZLNativeInvoker() {}
    public static void jvmExit(int code, boolean signal) {
        if (!JavaProcessorService.onJvmExit(signal && code == 0 ? 1 : code)) GameActivity.onGameExit(code, signal);
    }
    public static void openLink(String value) {
        GameActivity activity = CallbackBridge.activity;
        if (activity == null || value == null) return;
        Uri uri = Uri.parse(value);
        // "Войти" and the like in the game open the launcher: no other app gets such a link. A mod
        // before 2.7.0 says forumcraft.
        boolean ours = "mcdev".equals(uri.getScheme()) || "forumcraft".equals(uri.getScheme());
        if (uri.getHost() == null || !ours && !"https".equals(uri.getScheme())) return;
        Intent intent = new Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (ours) intent.setPackage(activity.getPackageName());
        activity.runOnUiThread(() -> {
            try { activity.startActivity(intent); }
            catch (ActivityNotFoundException ignored) {}
        });
    }

    public static void querySystemClipboard() {
        ZLBridge.clipboardReceived(CallbackBridge.accessAndroidClipboard(2001, ""), "text/plain");
    }

    public static void putClipboardData(String text, String mime) {
        if ("text/plain".equals(mime) && text != null) CallbackBridge.accessAndroidClipboard(2000, text);
    }
}
