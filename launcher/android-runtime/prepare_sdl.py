"""Package the Android SDL host used by Minecraft 26.3's LWJGL 3.4.3.

The projects both parts came from are gone from the network, so mcDev keeps them itself.
The Java host lies in host/ and Gradle compiles it from there. The runtime's libraries travel
inside every published APK of the launcher: they are taken from the current one, or from a saved
APK given with --apk (MCDEV_SDL_APK in Gradle), and each must match sdl-runtime.sha256.
An APK published before the window library was mended has the library as it was: it is mended here.
"""
from pathlib import Path
import argparse
import hashlib
import io
import os
import shutil
import struct
import subprocess
import tempfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
PUBLISHED = 'https://mcdev.su/launcher/download/mcLauncher-Android.apk'
LWJGL = 'assets/forum-engine/components/app_runtime/lwjgl/3.4.3'
NOTICES = 'assets/third-party-notices/sdl-runtime'
ABI = 'arm64-v8a'
WINDOW = LWJGL + '/lwjgl-sdl.jar'
# The window library as its authors packed it, in the APKs up to 1.5.0.
WINDOW_BEFORE = '96207ae06265428f83a76d41201548e4c3c2cc6f9c23f59cb15f68f3f4c539cd'

def pinned():
    lines = (HERE/'sdl-runtime.sha256').read_text(encoding='utf-8').splitlines()
    return {name: digest for digest, name in (line.split('  ', 1) for line in lines)}

def whole(path, digest):
    return path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == digest

def reading(info, module):
    """The same module-info.class that reads one module more."""
    count = struct.unpack('>H', info[8:10])[0]
    words, at, i = {}, 10, 1
    while i < count:
        tag = info[at]
        if tag == 1:
            size = struct.unpack('>H', info[at+1:at+3])[0]
            words[i] = info[at+3:at+3+size]
            at += 3 + size
        else:
            at += 3 if tag in (7, 8, 16, 19, 20) else 4 if tag == 15 else 9 if tag in (5, 6) else 5
            i += tag in (5, 6)
        i += 1
    pool, rest = info[10:at], info[at:]
    # A module has no interfaces, fields and methods: its attributes come right after the names.
    head, attributes = rest[:12], struct.unpack('>H', rest[12:14])[0]
    if head[6:] != bytes(6):
        raise ValueError('This is not a module')
    body, at = b'', 14
    for _ in range(attributes):
        name, size = struct.unpack('>HI', rest[at:at+6])
        data = rest[at+6:at+6+size]
        at += 6 + size
        if words.get(name) == b'Module':
            many = struct.unpack('>H', data[6:8])[0]
            end = 8 + 6 * many
            data = data[:6] + struct.pack('>H', many + 1) + data[8:end] + struct.pack('>HHH', count + 1, 0, 0) + data[end:]
        body += struct.pack('>HI', name, len(data)) + data
    named = module.encode()
    pool += struct.pack('>BH', 1, len(named)) + named + struct.pack('>BH', 19, count)
    return info[:8] + struct.pack('>H', count + 2) + pool + head + struct.pack('>H', attributes) + body

def mended(window):
    """Forge gives every library a module of its own, and the window library calls CallbackBridge of
    lwjgl-glfw without saying that it reads that module: there no game with SDL could start."""
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(window)) as old, zipfile.ZipFile(out, 'w') as new:
        for entry in old.infolist():
            data = old.read(entry)
            if entry.filename.endswith('module-info.class'):
                data = reading(data, 'org.lwjgl.glfw')
            # Neither the clock nor the compressor of this computer changes a byte of it.
            new.writestr(zipfile.ZipInfo(entry.filename, (1980, 1, 1, 0, 0, 0)), data)
    return out.getvalue()

def unpack(apk, out, files):
    with zipfile.ZipFile(apk) as z:
        for name, digest in files.items():
            data = z.read(name)
            if name == WINDOW and hashlib.sha256(data).hexdigest() == WINDOW_BEFORE:
                data = mended(data)
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(f'{name} is not the pinned file')
            path = out/name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)

def runtime(out, apk):
    files = pinned()
    if all(whole(out/name, digest) for name, digest in files.items()):
        return
    if apk:
        return unpack(apk, out, files)
    request = urllib.request.Request(PUBLISHED, headers={'User-Agent': 'mcLauncher-build'})
    with tempfile.TemporaryFile(dir=out) as saved:
        with urllib.request.urlopen(request, timeout=120) as stream:
            shutil.copyfileobj(stream, saved, 1 << 20)
        unpack(saved, out, files)

def build(out, ndk, apk=None):
    out.mkdir(parents=True, exist_ok=True)
    runtime(out, apk)
    shutil.copyfile(HERE/'host/LICENSE', out/NOTICES/'TesseraMobile-license.txt')
    # The Android activity and OpenJDK use different VMs and different main threads.
    # This small JAR runs on OpenJDK's main thread before invoking the mod loader.
    with tempfile.TemporaryDirectory(dir=out) as classes:
        javac = Path(os.environ['JAVA_HOME'])/'bin/javac'
        subprocess.run([javac, '--release', '8', '-d', classes, HERE/'SdlMain.java'], check=True)
        name = 'ru/forumminecraft/engine/SdlMain.class'
        with zipfile.ZipFile(out/LWJGL/'forum-sdl-main.jar', 'w', zipfile.ZIP_DEFLATED) as jar:
            jar.write(Path(classes)/name, name)
    # The NDK's aarch64-linux-android26-clang is a shell script, which Windows cannot run.
    compiler = next((ndk/'toolchains/llvm/prebuilt').glob('*/bin'))/'clang'
    libraries = out/'jniLibs'/ABI
    libraries.mkdir(parents=True, exist_ok=True)
    for source, name in (('sdl.c', 'libtessera_bridge.so'), ('main.c', 'libforum_main.so')):
        subprocess.run([compiler, '--target=aarch64-linux-android26', '-O2', '-fPIC', '-shared', '-Wl,-z,max-page-size=16384',
                        HERE/source, '-ldl', '-o', libraries/name], check=True)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('out', type=Path)
    parser.add_argument('ndk', type=Path)
    parser.add_argument('--apk', type=Path)
    args = parser.parse_args()
    build(args.out, args.ndk, args.apk)
