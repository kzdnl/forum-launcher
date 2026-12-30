package ru.forumminecraft.launcher

import java.io.File
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PapersTest {
    /** The package has to carry the licences and the settings of Tauri also when the Tauri command line had no part in the build. */
    @Test
    fun thePackageCarriesTheLicencesAndTheSettings() {
        val launcher = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "android-runtime/prepare.py").isFile }
        val assets = File(launcher, "src-tauri/gen/android/app/src/main/assets")
        val licences = File(launcher, "licenses").walk().filter { it.isFile }.map { it.relativeTo(launcher).path }.toList()
        assertTrue(licences.size > 5)
        for (name in licences + "LICENSE" + "NOTICE") {
            assertArrayEquals(name, File(launcher, name).readBytes(), File(assets, name).readBytes())
        }
        assertArrayEquals(File(launcher, "src-tauri/tauri.conf.json").readBytes(), File(assets, "tauri.conf.json").readBytes())
    }
}
