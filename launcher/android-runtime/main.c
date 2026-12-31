#include <jni.h>
#include <dlfcn.h>

// A library of its own: Java lets one class loader load a library, and with a mod loader the
// game's CallbackBridge, which needs libtessera_bridge.so, lives in another one than SdlMain.
JNIEXPORT jboolean JNICALL Java_ru_forumminecraft_engine_SdlMain_markMain(JNIEnv *env, jclass type, jstring library) {
    const char *path = (*env)->GetStringUTFChars(env, library, NULL);
    if (!path) return JNI_FALSE;
    void *handle = dlopen(path, RTLD_NOW | RTLD_LOCAL);
    (*env)->ReleaseStringUTFChars(env, library, path);
    if (!handle) return JNI_FALSE;
    void (*ready)(void) = (void (*)(void))dlsym(handle, "SDL_SetMainReady");
    if (ready) ready();
    dlclose(handle);
    return ready ? JNI_TRUE : JNI_FALSE;
}
