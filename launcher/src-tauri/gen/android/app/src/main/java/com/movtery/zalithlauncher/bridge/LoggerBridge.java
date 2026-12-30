package com.movtery.zalithlauncher.bridge;

public final class LoggerBridge {
    private LoggerBridge() {}
    public interface EventLogListener { void onEventLogged(String text); }
    public static native void start(String path);
}
