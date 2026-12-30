#!/usr/bin/env bash
# Installs and starts real games with the code of the launcher and waits until each has loaded and
# has shown its menu for a while:
# Minecraft as Mojang gives it, one with Fabric and Forum Client, and one from before Macs with
# processors of Apple. Runs on the machines of GitHub, where there is a screen (macOS, or Xvfb).
# The log of each game and what the screen showed last go to the folder given.
# FORUM_TESTS names the tests when they are built already, see cross-macos.py.
# usage: try-game.sh OUT
set -uo pipefail
out=$(mkdir -p "$1" && cd "$1" && pwd)
root=$(cd "$(dirname "$0")/../.." && pwd)
qa=$(mktemp -d)
mkdir "$qa/mods"
cp "$root/internal/app/client/forum-client-1.21.1.jar" "$qa/mods/"
api=$(sed -n 's/^fabric_version=//p' "$root/launcher/client-mod/gradle.properties")
loader=$(sed -n 's/^loader_version=//p' "$root/launcher/client-mod/gradle.properties")
curl -sSfL --retry 3 -o "$qa/mods/fabric-api.jar" "https://maven.fabricmc.net/net/fabricmc/fabric-api/fabric-api/$api/fabric-api-$api.jar" || exit 1
if [ "$(uname)" = Darwin ]; then
  clang -dynamiclib -fno-objc-arc -Wno-deprecated-declarations -arch x86_64 -arch arm64 -mmacosx-version-min=11.0 \
    -framework AppKit -o "$qa/soft-gl.dylib" "$root/launcher/tools/soft-gl.m" || exit 1
  export JAVA_TOOL_OPTIONS="-agentpath:$qa/soft-gl.dylib"
fi

tests() {
  if [ -n "${FORUM_TESTS:-}" ]; then (cd "$root/launcher/src-tauri" && "$FORUM_TESTS" "$@")
  else cargo test --manifest-path "$root/launcher/src-tauri/Cargo.toml" --locked --lib -- "$@"; fi
}
look() {
  # Without the game there is nothing to see, and the picture of its menu would be lost.
  pgrep -f 'net\.minecraft\.client\.main\.Main|KnotClient' >/dev/null || return 1
  if [ "$(uname)" = Darwin ]; then screencapture -x "$1"; else import -window root "$1"; fi 2>/dev/null
  pgrep -f 'net\.minecraft\.client\.main\.Main|KnotClient' >/dev/null
}
play() {
  local name=$1 dir=$2
  shift 2
  (while sleep 3; do look "$qa/$name.png" && mv -f "$qa/$name.png" "$out/$name.png"; done) &
  local eye=$!
  (export FORUM_GAME_QA="$qa" FORUM_GAME_WAIT=420 FORUM_GAME_STAY=25 "$@"; tests --ignored --exact game::tests::launch_real_game) 2>&1 | grep -v ' Some(' | tail -n 40
  local code=${PIPESTATUS[0]}
  kill "$eye"
  cp "$qa/$dir/smoke.log" "$out/$name.log" 2>/dev/null
  echo "game $name: $([ "$code" = 0 ] && echo started || echo failed)" | tee -a "$out/games.txt"
  return "$code"
}

failed=0
play new qa-instance FORUM_GAME_VERSION=1.21.1 || failed=1
play client qa-fabric FORUM_GAME_VERSION=1.21.1 FORUM_GAME_LOADER="fabric:$loader" FORUM_GAME_MODS="$qa/mods" || failed=1
play old qa-old FORUM_GAME_VERSION=1.16.5 FORUM_GAME_DIR="$qa/qa-old" || failed=1
exit "$failed"
