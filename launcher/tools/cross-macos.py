#!/usr/bin/env python3
"""Compile Forum Launcher for macOS on Linux or Windows: both processors and the tests.

Nothing of Apple's SDK is taken. The few C files are compiled by zig, which brings the open headers
of Darwin, and linked by the linker of Rust. The launcher asks the frameworks of macOS for the names
in cross-macos.txt: they stay open here and are found by the system when the program starts. A name
that is not in the list ends the build, so that a new one is noticed at once.

The app itself is put together, signed and packed on a Mac, see build-macos.py --built.

usage: pip install ziglang==0.17.1
       cross-macos.py OUT [--tests] [--debug] [--processor arm64|x86_64]
"""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
CRATE = HERE.parent / "src-tauri"
PROCESSORS = {"arm64": "aarch64", "x86_64": "x86_64"}
OLDEST = "11.0"  # minimumSystemVersion of tauri.conf.json
SDK = "15.5"  # what the program says it was built with: the look of the windows depends on it
FRAMEWORKS = {"AppKit": "C", "ApplicationServices": "A", "Carbon": "A", "CoreFoundation": "A", "CoreGraphics": "A",
              "CoreVideo": "A", "Foundation": "C", "QuartzCore": "A", "Security": "A", "UniformTypeIdentifiers": "A", "WebKit": "A"}


def zig():
    if os.environ.get("ZIG"):
        return os.environ["ZIG"]
    import ziglang
    return str(Path(ziglang.__file__).parent / ("zig.exe" if os.name == "nt" else "zig"))


def stub(path, name, current=1, compatible=1, names=()):
    """Describes a library of the system for the linker: where it lies and what it is known to have."""
    path.parent.mkdir(parents=True, exist_ok=True)
    text = ("--- !tapi-tbd\ntbd-version: 4\ntargets: [ x86_64-macos, arm64-macos ]\n"
            f"install-name: '{name}'\ncurrent-version: {current}\ncompatibility-version: {compatible}\n")
    if names:
        text += "exports:\n  - targets: [ x86_64-macos, arm64-macos ]\n    symbols: [ %s ]\n" % ", ".join(f"'{n}'" for n in sorted(names))
    path.write_text(text + "...\n", encoding="utf-8", newline="\n")


def make_sdk(sdk):
    for name, version in FRAMEWORKS.items():
        stub(sdk / f"System/Library/Frameworks/{name}.framework/{name}.tbd", f"/System/Library/Frameworks/{name}.framework/Versions/{version}/{name}")
    stub(sdk / "usr/lib/libobjc.tbd", "/usr/lib/libobjc.A.dylib", 228)
    stub(sdk / "usr/lib/libiconv.tbd", "/usr/lib/libiconv.2.dylib", 7, 7)
    # The names of the C library are known to zig; its file lists them for more systems than the linker reads.
    text = (Path(zig()).parent / "lib/libc/darwin/libSystem.tbd").read_text(encoding="utf-8")
    names = set()
    for found in re.finditer(r"\bsymbols:\s*\[(.*?)\]", text, re.S):
        names |= {n.strip().strip("'\"") for n in found[1].split(",")}
    names = {n for n in names if n and not n.startswith("$")}
    if len(names) < 5000:
        sys.exit("The names of the C library were not found in zig")
    for name in ("libSystem", "libc", "libm"):
        stub(sdk / f"usr/lib/{name}.tbd", "/usr/lib/libSystem.B.dylib", 1351, 1, names)


def compiler(args):
    """What cc-rs asks of Apple's compiler, said to zig."""
    processor, kept, words = "aarch64", [], iter(args)
    for word in words:
        target = re.match(r"--?target=(\w+)-", word)
        if target or word in ("-arch", "-target"):
            processor = "x86_64" if (target[1] if target else next(words)).startswith("x86_64") else "aarch64"
        elif word == "-isysroot":
            next(words)
        elif not word.startswith(("-mmacosx-version-min", "-mmacos-version-min")):
            kept.append(word)
    return subprocess.call([zig(), "cc", "-target", f"{processor}-macos.{OLDEST}-none", "-fno-sanitize=undefined", *kept])


def link(args):
    words = []
    for word in args:
        if word.startswith("@"):
            for line in Path(word[1:]).read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if len(line) > 1 and line[0] == line[-1] == '"':
                    line = line[1:-1]
                if line:
                    words.append(re.sub(r'\\([ \\"])', r"\1", line))
        else:
            words.append(word)
    if os.name == "nt":
        words = [w.replace("\\", "/") for w in words]
    if words[:2] == ["-flavor", "darwin"]:
        words = words[2:]
    at = words.index("-platform_version")
    words[at + 3] = SDK
    for name in (HERE / "cross-macos.txt").read_text(encoding="utf-8").split():
        words += ["-U", name]
    # The older table of names is understood by every macOS from 11 on, also for names left open.
    words += ["-no_fixup_chains", "--error-limit=0"]
    answers = Path(words[words.index("-o") + 1] + ".link")
    answers.write_text("\n".join(f'"{w}"' for w in words), encoding="utf-8")
    code = subprocess.call([os.environ["FORUM_LLD"], "-flavor", "darwin", f"@{answers}"])
    answers.unlink()
    return code


def build(out, processors, tests, debug):
    target = Path(os.environ.get("CARGO_TARGET_DIR", CRATE / "target")).resolve()
    work = target / "cross-macos"
    make_sdk(work / "sdk")
    tools = {}
    for tool in ("cc", "ar", "ld"):
        # Cargo and cc-rs start one file, so each tool gets a small one of its own.
        tools[tool] = work / (tool + (".cmd" if os.name == "nt" else ""))
        me = f'"{sys.executable}" "{Path(__file__).resolve()}" --as {tool}'
        tools[tool].write_text(f"@echo off\r\n{me} %*\r\n" if os.name == "nt" else f'#!/bin/sh\nexec {me} "$@"\n', encoding="utf-8", newline="")
        tools[tool].chmod(0o755)
    root = Path(subprocess.check_output(["rustc", "--print", "sysroot"], text=True, cwd=CRATE).strip())
    host = re.search(r"^host: (.+)$", subprocess.check_output(["rustc", "-vV"], text=True, cwd=CRATE), re.M)[1].strip()
    lld = root / "lib/rustlib" / host / "bin" / ("rust-lld.exe" if os.name == "nt" else "rust-lld")
    if not lld.is_file():
        sys.exit(f"The linker of Rust is missing: {lld}")
    out.mkdir(parents=True, exist_ok=True)
    for name in processors:
        triple = PROCESSORS[name] + "-apple-darwin"
        mark = triple.replace("-", "_")
        env = os.environ | {
            "CARGO_TARGET_DIR": str(target), "SDKROOT": str(work / "sdk"), "MACOSX_DEPLOYMENT_TARGET": OLDEST, "FORUM_LLD": str(lld), "ZIG": zig(),
            f"CC_{mark}": str(tools["cc"]), f"CXX_{mark}": str(tools["cc"]), f"AR_{mark}": str(tools["ar"]),
            f"CARGO_TARGET_{mark.upper()}_LINKER": str(tools["ld"]), f"CARGO_TARGET_{mark.upper()}_RUSTFLAGS": "-Clinker-flavor=ld64.lld",
        }
        common = ["--locked", "--target", triple]
        subprocess.run(["cargo", "build", *common, "--bins", "--features", "custom-protocol", *([] if debug else ["--release"])], cwd=CRATE, env=env, check=True)
        shutil.copy2(target / triple / ("debug" if debug else "release") / "forum-launcher", out / f"forum-launcher-{name}")
        if tests and name == processors[0]:
            # The answer is read, so it comes without colours, which GitHub's machines ask for.
            plain = env | {"CARGO_TERM_COLOR": "never"}
            said = subprocess.run(["cargo", "test", *common, "--lib", "--no-run"], cwd=CRATE, env=plain, check=True, stderr=subprocess.PIPE, text=True, encoding="utf-8").stderr
            print(said, file=sys.stderr)
            program = re.findall(r"Executable .*\((.+)\)", said)[-1]
            shutil.copy2(CRATE / program, out / "forum-launcher-tests")
    print("\n".join(f"{p.stat().st_size:>12}  {p}" for p in sorted(out.iterdir())))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--as"]:
        kind, rest = sys.argv[2], sys.argv[3:]
        sys.exit(compiler(rest) if kind == "cc" else link(rest) if kind == "ld" else subprocess.call([zig(), "ar", *rest]))
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("out", type=Path)
    parser.add_argument("--tests", action="store_true", help="the tests too, for the first processor")
    parser.add_argument("--debug", action="store_true")
    parser.add_argument("--processor", choices=PROCESSORS, help="only this one")
    wanted = parser.parse_args()
    build(wanted.out.resolve(), [wanted.processor] if wanted.processor else list(PROCESSORS), wanted.tests, wanted.debug)
