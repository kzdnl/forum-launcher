"""Extract the pinned mobile OpenJDK, GLFW and renderer distribution for an arm64 build."""
from pathlib import Path
import argparse
import hashlib
import lzma
import os
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request
import zipfile

VERSION = "2.9.2"
DIGEST = "2fc5f60690fe85e29d979df5ea7ccda5e58c83e2e0a5010191f01a54e1ec37c4"
URL = f"https://github.com/ZalithLauncher/ZalithLauncher2/releases/download/{VERSION}/ZalithLauncher-{VERSION}-arm64-v8a.apk"
ABI = "arm64-v8a"
LIBRARIES = {
    "pojavexec", "pojavexec_awt", "exithook", "bytehook", "c++_shared", "cutils",
    "linkerhook", "awt_headless", "awt_xawt", "openal", "jsound", "gl4es_114",
    "jnidispatch", "glxshim", "unpack200", "SDL2", "SDL3", "spirv-cross-c-shared", "mobileglues", "shaderconv", "driver_helper",
}
# The bridge learns its renderer from a variable by which mods know another launcher: at the
# sight of it Sodium stops the game. Ours has a name of its own, of the same length, for it is
# changed in the finished libraries and classes. GameRuntime.kt sets it.
RENDERER = (b"POJAV_RENDERER", b"FORUM_RENDERER")
READERS = {"libpojavexec.so", "libexithook.so", "org/lwjgl/glfw/GLFW.class", "org/lwjgl/opengl/GL.class", "org/lwjgl/opengl/Display.class"}
# The bridge of the window multiplies the window by its monitor where the game asks which monitor the
# window fills. In full screen the game then finds no monitor at all, and Embeddium closed it on opening
# the settings of the picture. The class now keeps the monitor itself: lload_0 lload_2 lmul putstatic
# becomes lload_2 nop nop putstatic.
MONITOR = (bytes.fromhex("1e2069b3"), bytes.fromhex("200000b3"))
# The engine's Java names itself after Android. MessagePack, which Minecraft Transit Railway and
# others carry within, then asks for its class for phones, which such mods leave out, and
# the world falls. The same length again: the name lies inside the packed classes of Java.
JAVA_NAME = (b"OpenJDK Android Runtime Environment", b"OpenJDK Handset Runtime Environment")
# Libraries of the computer's game that fall on a phone, and the next ones, which do not. PhoneSetup.kt puts them in place.
MAVEN = "https://repo1.maven.org/maven2/"
PHONE_LIBRARIES = {
    "net/java/dev/jna/jna/5.13.0/jna-5.13.0.jar": "66d4f819a062a51a1d5627bffc23fac55d1677f0e0a1feba144aabdd670a64bb",
    "com/github/oshi/oshi-core/6.3.0/oshi-core-6.3.0.jar": "5aa8240d495d1449110c6a097fd6a18aa7481edac129d3a4ffb4abef1e73363b",
    "org/ow2/asm/asm-all/5.0.4/asm-all-5.0.4.jar": "f2f3a7e41674226013ba35dc6bdcb39c2cf6bf0baf7d367b94d8b91846136446",
}
COMPONENTS = ("assets/app_runtime/lwjgl/", "assets/components/caciocavallo/", "assets/components/caciocavallo17/", "assets/runtimes/jna/")

def safe_copy(archive, name, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with archive.open(name) as src, destination.open("wb") as file:
        shutil.copyfileobj(src, file)

def rewrite(file, change):
    """Pass every member of a jar through change(name, data) and give the names of those it changed."""
    with zipfile.ZipFile(file) as jar:
        members = [(info, jar.read(info)) for info in jar.infolist()]
    after = [change(info.filename, data) for info, data in members]
    changed = {info.filename for (info, data), new in zip(members, after) if data != new}
    if changed:
        with zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED) as jar:
            for (info, _), data in zip(members, after):
                jar.writestr(info, data)
    return changed

def own_renderer(root):
    """Give the renderer's variable our name in every library and class below root."""
    old, new = RENDERER
    changed = set()
    for file in sorted(root.rglob("*")):
        if file.suffix == ".so":
            data = file.read_bytes()
            if old in data:
                file.write_bytes(data.replace(old, new))
                changed.add(file.name)
        elif file.suffix == ".jar":
            changed |= rewrite(file, lambda _, data: data.replace(old, new))
    if changed != READERS:
        raise ValueError(f"The renderer's variable is read elsewhere: {sorted(changed ^ READERS)}")

def own_monitor(root):
    """Make a window in full screen name the monitor it fills."""
    old, new = MONITOR
    def mend(name, data):
        if name != "org/lwjgl/glfw/GLFW.class":
            return data
        if data.count(old) != 1:
            raise ValueError("The window keeps its monitor in another way")
        return data.replace(old, new)
    mended = [file.name for file in sorted(root.rglob("*.jar")) if rewrite(file, mend)]
    if len(mended) != 2:
        raise ValueError(f"The class of the window lies elsewhere: {mended}")

def own_java_name(modules):
    """Take the word by which mods tell a phone program out of Java's name for itself."""
    old, new = JAVA_NAME
    data = modules.read_bytes()
    if len(old) != len(new) or data.count(old) != 1:
        raise ValueError(f"The name of Java stands elsewhere: {modules}")
    modules.write_bytes(data.replace(old, new))

def phone_libraries(output):
    output.mkdir(parents=True, exist_ok=True)
    for path, digest in PHONE_LIBRARIES.items():
        file = output / path.rsplit("/", 1)[1]
        if not file.is_file():
            with urllib.request.urlopen(MAVEN + path, timeout=180) as source:
                file.write_bytes(source.read())
        if hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            file.unlink()
            raise ValueError(f"Library checksum mismatch: {file.name}")

def runtime_zip(archive, major, output):
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        root = Path(tmp)
        for part in ("universal", "bin-arm64"):
            with archive.open(f"assets/runtimes/jre-{major}/{part}.tar.xz") as source, tempfile.TemporaryFile() as plain:
                # Windows lets no ordinary user make symbolic links. tarfile then copies the
                # file a link names, for which it has to go back in the archive.
                shutil.copyfileobj(lzma.open(source), plain)
                plain.seek(0)
                with tarfile.open(fileobj=plain) as tar:
                    # The archive is pinned by SHA-256. The "tar" filter still refuses absolute
                    # and escaping member paths; Ubuntu's Python 3.10 "data" filter wrongly
                    # rejects the relative lib/aarch64/server/libjsig.so link of Java 8.
                    tar.extractall(root, filter="tar")
        if not (root/"release").is_file() or not list(root.rglob("libjvm.so")):
            raise ValueError(f"Incomplete Java {major} runtime")
        if major > 8:
            own_java_name(root/"lib/modules")
        # OpenJDK loads these Android desktop and audio bridges from java.home by absolute path.
        libdir = root / ("lib/aarch64" if major == 8 else "lib")
        for name in ("libawt_xawt.so", "libjsound.so"):
            safe_copy(archive, f"lib/{ABI}/{name}", libdir/name)
        if not (libdir/"libfreetype.so").exists() and (libdir/"libfreetype.so.6").is_file():
            shutil.copyfile(libdir/"libfreetype.so.6", libdir/"libfreetype.so")
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, compresslevel=2) as result:
            for file in sorted(root.rglob("*")):
                if file.is_file():
                    result.write(file, file.relative_to(root))

def build(destination, ndk, supplied):
    destination.mkdir(parents=True, exist_ok=True)
    package = supplied or destination.parent / f"mobile-runtime-{VERSION}.apk"
    if not package.exists():
        with tempfile.NamedTemporaryFile(dir=package.parent, delete=False) as tmp, urllib.request.urlopen(URL, timeout=180) as src:
            shutil.copyfileobj(src, tmp)
        os.replace(tmp.name, package)
    digest = hashlib.sha256()
    with package.open("rb") as f:
        # hashlib.file_digest needs Python 3.11; Ubuntu 22.04 ships 3.10.
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    if digest.hexdigest() != DIGEST:
        raise ValueError("Mobile runtime checksum mismatch")
    assets = destination / "assets/forum-engine"
    assets.mkdir(parents=True, exist_ok=True)
    libs = destination / "jniLibs" / ABI
    libs.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(package) as archive:
        for lib in sorted(LIBRARIES):
            name = f"lib{lib}.so"
            safe_copy(archive, f"lib/{ABI}/{name}", libs/name)
        for name in archive.namelist():
            if name.startswith("assets/licenses/") and not name.endswith("/"):
                notice = Path(name).name
                safe_copy(archive, name, destination/"assets"/"third-party-notices"/notice)
            if name.endswith("/") or not name.startswith(COMPONENTS):
                continue
            relative = Path(name.removeprefix("assets/"))
            if ".." in relative.parts or relative.is_absolute():
                raise ValueError("Invalid runtime member")
            safe_copy(archive, name, assets/"components"/relative)
        own_renderer(destination)
        own_monitor(destination)
        phone_libraries(assets/"components/libraries")
        for major in (8, 17, 21, 25):
            runtime_zip(archive, major, assets/f"java-{major}.zip")
    toolchain = next(d for d in (ndk/"toolchains/llvm/prebuilt").iterdir() if d.is_dir())
    # The NDK's aarch64-linux-android26-clang is a shell script, which Windows cannot run.
    subprocess.run([toolchain/"bin/clang", "--target=aarch64-linux-android26", "-O2", "-fPIE", "-pie", "-Wl,-z,max-page-size=16384",
                    Path(__file__).with_name("java.c"), "-o", libs/"libforumjava.so"], check=True)
    subprocess.run([toolchain/"bin/clang", "--target=aarch64-linux-android26", "-O2", "-fPIC", "-shared", "-Wall", "-Werror", "-fvisibility=hidden",
                    # The libraries of mods made for a computer find this one by the second name (desktop.c).
                    "-Wl,-z,max-page-size=16384", "-Wl,-soname,libgnu.so", Path(__file__).with_name("calls.c"),
                    Path(__file__).with_name("desktop.c"), "-o", libs/"libforumcalls.so"], check=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    parser.add_argument("ndk", type=Path)
    parser.add_argument("--archive", type=Path)
    args = parser.parse_args()
    build(args.out, args.ndk, args.archive)
