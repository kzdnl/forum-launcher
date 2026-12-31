#!/usr/bin/env python3
"""Build the universal mcLauncher disk image on a Mac, also on one with no Finder session.

With --built the programs come ready from cross-macos.py, and the Mac only packs and signs them.
The second image holds the same app under the name it had before 2.1.0: a launcher of those days
looks for that name in its update and would find nothing in the first one (src/former.rs).
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
import time


LAUNCHER = Path(__file__).resolve().parents[1]
NAME = "mcLauncher"
IMAGES = {NAME: "mcLauncher-macOS.dmg", "Forum Launcher": "Forum-Launcher-macOS.dmg"}
IDENTIFIER = "ru.forumminecraft.launcher"
# Without these words macOS ends the program at the first question instead of asking the player.
REASONS = ("NSMicrophoneUsageDescription", "NSLocalNetworkUsageDescription", "NSAppleEventsUsageDescription",
           "NSDownloadsFolderUsageDescription")


def run(*args):
    subprocess.run(args, cwd=LAUNCHER, check=True)


def make_image(*args):
    """hdiutil now and then finds the volume it has just filled still busy, so it is asked again."""
    for left in reversed(range(5)):
        done = subprocess.run(("hdiutil", "create", "-ov", *args), cwd=LAUNCHER, text=True, capture_output=True)
        if done.returncode == 0:
            return
        print((done.stderr or done.stdout).strip(), file=sys.stderr, flush=True)
        if left:
            time.sleep(15)
    raise SystemExit("hdiutil has not made the image")


def output(*args):
    return subprocess.check_output(args, cwd=LAUNCHER, text=True).strip()


def check_app(app, version):
    info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
    if (info["CFBundleIdentifier"] != IDENTIFIER or info["CFBundleShortVersionString"] != version
            or info["CFBundleVersion"] != version or info["CFBundleExecutable"] != "mclauncher"
            or not all(info.get(name) for name in REASONS)
            or not all(scheme in str(info.get("CFBundleURLTypes")) for scheme in ("mcdev", "forumcraft"))):
        sys.exit("Wrong macOS app, version, links or privacy declarations")
    program = app / "Contents/MacOS/mclauncher"
    if set(output("lipo", "-archs", program).split()) != {"arm64", "x86_64"}:
        sys.exit("Expected a universal arm64 + x86_64 launcher")
    if not (app / "Contents/Resources/NOTICE").is_file():
        sys.exit("The licences are missing from the app")
    run("codesign", "--verify", "--deep", "--strict", "--all-architectures", app)


def build(dest, built):
    if sys.platform != "darwin":
        sys.exit("This builder requires macOS")
    dest.mkdir(parents=True, exist_ok=True)
    version = json.loads((LAUNCHER / "src-tauri/tauri.conf.json").read_text())["version"]
    package = json.loads(output("cargo", "metadata", "--locked", "--no-deps", "--format-version", "1",
                                "--manifest-path", "src-tauri/Cargo.toml"))["packages"][0]
    # package.json is only a build tool for the skin viewer. Tauri and Cargo ship the app.
    if not re.fullmatch(r"[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}", version) or version != package["version"]:
        sys.exit(f"Launcher versions disagree: Tauri {version}, Cargo {package['version']}")
    target = Path(os.environ.get("CARGO_TARGET_DIR", LAUNCHER / "src-tauri/target")).resolve()
    os.environ["CARGO_TARGET_DIR"] = str(target)
    cli = ["tauri"] if shutil.which("tauri") else ["cargo", "tauri"]
    if built:
        program = target / "universal-apple-darwin/release/mclauncher"
        program.parent.mkdir(parents=True, exist_ok=True)
        run("lipo", "-create", "-output", program, built / "mclauncher-arm64", built / "mclauncher-x86_64")
        program.chmod(0o755)
        run(*cli, "bundle", "--ci", "--target", "universal-apple-darwin", "--bundles", "app", "--no-sign")
    else:
        run(*cli, "build", "--ci", "--target", "universal-apple-darwin", "--bundles", "app", "--no-sign", "--", "--locked")
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        stage = Path(tmp) / "volume"
        stage.mkdir()
        app = stage / f"{NAME}.app"
        run("ditto", target / "universal-apple-darwin/release/bundle/macos" / app.name, app)
        (stage / "Applications").symlink_to("/Applications")
        # There is no certificate of Apple: the signature only says that nothing in the app was
        # changed. The hardened runtime is left out, for it would ask for one more permission
        # for the microphone and for the players of music and gives nothing without a notary.
        run("codesign", "--force", "--timestamp=none", "--sign", "-", app)
        for name, file in IMAGES.items():
            # The signature is of what lies in the app: another name of the folder leaves it whole.
            app = app.rename(stage / f"{name}.app")
            check_app(app, version)
            image = Path(tmp) / file
            make_image("-format", "UDZO", "-fs", "HFS+", "-volname", name, "-srcfolder", stage, image)
            run("hdiutil", "verify", "-quiet", image)
            digest = hashlib.sha256(image.read_bytes()).hexdigest()
            image.replace(dest / file)
            print(f"{version}  {digest}  {dest / file}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="output directory")
    parser.add_argument("--built", type=Path, help="directory with the programs of cross-macos.py")
    wanted = parser.parse_args()
    build(wanted.directory.resolve(), wanted.built and wanted.built.resolve())
