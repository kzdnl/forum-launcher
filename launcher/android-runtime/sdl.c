#include <jni.h>
#include <stdatomic.h>

// Both the Android UI and the game JVM load this library in the same process.
static atomic_bool grabbed;

JNIEXPORT void JNICALL Java_org_lwjgl_glfw_CallbackBridge_nativeSetGrabbing(JNIEnv *env, jclass type, jboolean value) {
    atomic_store(&grabbed, value != JNI_FALSE);
}
JNIEXPORT jboolean JNICALL Java_org_lwjgl_glfw_CallbackBridge_nativeIsGrabbing(JNIEnv *env, jclass type) {
    return atomic_load(&grabbed) ? JNI_TRUE : JNI_FALSE;
}
