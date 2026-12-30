package com.movtery.zalithlauncher.bridge;

import android.content.Context;

public final class ZLBridge {
    private ZLBridge() {}
    static {
        System.loadLibrary("pojavexec");
        System.loadLibrary("exithook");
        System.loadLibrary("pojavexec_awt");
    }
    public static native void setupExitMethod(Context context);
    public static native void initializeGameExitHook();
    public static native void setupBridgeWindow(Object surface);
    public static native void releaseBridgeWindow();
    public static native void clipboardReceived(String text, String mime);
    public static native void setLdLibraryPath(String path);
    public static native boolean dlopen(String path);
    public static native int chdir(String path);
}
