import java.util.Properties
import org.apache.tools.ant.taskdefs.condition.Os
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

android {
    compileSdk = 37
    ndkVersion = "27.2.12479018"
    namespace = "ru.forumminecraft.launcher"
    defaultConfig {
        ndk { abiFilters.add("arm64-v8a") }
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        // The identifier of the first launchers. Under another one Android would put a second app beside
        // the player's, without the accounts and the worlds. The packages of Kotlin follow it.
        applicationId = "ru.forumminecraft.launcher"
        minSdk = 26
        targetSdk = 37
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            optimization {
               enable = true
            }
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    packaging {
        jniLibs.useLegacyPackaging = true
        jniLibs.pickFirsts.add("**/libbytehook.so")
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/forumEngine/assets").get().asFile)
    sourceSets["main"].jniLibs.srcDir(layout.buildDirectory.dir("generated/forumEngine/jniLibs").get().asFile)
    val sdl = layout.buildDirectory.dir("generated/forumSdl").get().asFile
    sourceSets["main"].java.srcDir(rootProject.file("../../../android-runtime/host"))
    sourceSets["main"].jniLibs.srcDir(sdl.resolve("jniLibs"))
    sourceSets["main"].assets.srcDir(sdl.resolve("assets"))
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

// On Windows "python3" is the Microsoft Store's placeholder.
val python = if (Os.isFamily(Os.FAMILY_WINDOWS)) "python" else "python3"
val engineScript = rootProject.file("../../../android-runtime/prepare.py")
val engineOutput = layout.buildDirectory.dir("generated/forumEngine")
val prepareForumEngine = tasks.register<Exec>("prepareForumEngine") {
    inputs.files(engineScript, engineScript.resolveSibling("java.c"), engineScript.resolveSibling("calls.c"), engineScript.resolveSibling("desktop.c"))
    outputs.dir(engineOutput)
    val ndk = providers.environmentVariable("NDK_HOME").orElse(
        androidComponents.sdkComponents.ndkDirectory.map { it.asFile.absolutePath }
    ).get()
    val arguments = mutableListOf(python, engineScript.absolutePath, engineOutput.get().asFile.absolutePath, ndk)
    providers.environmentVariable("MCDEV_ENGINE_ARCHIVE").orNull?.let { arguments.addAll(listOf("--archive", it)) }
    commandLine(arguments)
}
val prepareForumSdl = tasks.register<Exec>("prepareForumSdl") {
    val script = engineScript.resolveSibling("prepare_sdl.py")
    val output = layout.buildDirectory.dir("generated/forumSdl")
    val ndk = providers.environmentVariable("NDK_HOME").orElse(androidComponents.sdkComponents.ndkDirectory.map { it.asFile.absolutePath })
    inputs.files(listOf("prepare_sdl.py", "sdl-runtime.sha256", "sdl.c", "main.c", "SdlMain.java", "host/LICENSE").map(engineScript::resolveSibling))
    outputs.dir(output)
    val arguments = mutableListOf(python, script.absolutePath, output.get().asFile.absolutePath, ndk.get())
    providers.environmentVariable("MCDEV_SDL_APK").orNull?.let { arguments.addAll(listOf("--apk", it)) }
    commandLine(arguments)
}
// The Tauri command line lays these beside the code; a build by Gradle alone must carry them too:
// the licences of what is inside, and the settings that the plugins of Tauri may ask for.
val prepareForumPapers = tasks.register<Copy>("prepareForumPapers") {
    from(rootProject.file("../../..")) { include("LICENSE", "NOTICE", "licenses/**") }
    from(rootProject.file("../../tauri.conf.json"))
    into(layout.projectDirectory.dir("src/main/assets"))
}
tasks.named("preBuild").configure { dependsOn(prepareForumEngine, prepareForumSdl, prepareForumPapers) }
repositories {
    exclusiveContent {
        forRepository { maven { url = uri("https://raw.githubusercontent.com/rustls/rustls-platform-verifier/maven-archive/android-release-support/maven/") } }
        filter { includeGroup("org.rustls") }
    }
}

dependencies {
    implementation("com.bytedance:bytehook:1.0.10")
    implementation("org.rustls:rustls-platform-verifier:0.2.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = file("tauri.build.gradle.kts"))
