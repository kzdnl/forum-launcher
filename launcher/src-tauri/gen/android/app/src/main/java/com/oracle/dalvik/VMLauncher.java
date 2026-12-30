package com.oracle.dalvik;

/** ART entry point exported by the mobile OpenJDK bridge. */
public final class VMLauncher {
    private VMLauncher() {}
    public static native int launchJVM(String[] args);
}
