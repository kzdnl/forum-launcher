#!/usr/bin/env bash
# open-copy.sh REVISION [REPOSITORY]: the launcher alone, as a commit of its open repository.
#
# GitHub's machines, Macs among them, cost nothing in a public repository, so the packages of macOS
# and Linux are built there. Only the paths below go out: neither the site nor the history of this
# repository. The commit is made of its files as they are kept here, byte by byte, and has the last
# commit of the open repository as its parent. Prints the commit; pushing it is a step of its own:
#   git push REPOSITORY COMMIT:refs/heads/main
#   git push REPOSITORY COMMIT:refs/tags/launcher-build-VERSION-N
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
revision=$(git rev-parse --verify "$1^{commit}")
repository=${2:-}
paths=(
  .gitattributes
  .github/workflows/launcher-packages.yml
  docs/launcher-systems.md
  internal/app/launcher-mac.sh
  launcher/LICENSE
  launcher/android-runtime/calls.c
  launcher/android-runtime/desktop.c
  launcher/NOTICE
  launcher/README.md
  launcher/client-mod/gradle.properties
  launcher/icon.svg
  launcher/licenses
  launcher/patience
  launcher/src-tauri
  launcher/tools/build-macos.py
  launcher/tools/cross-macos.py
  launcher/tools/cross-macos.txt
  launcher/tools/open-copy.sh
  launcher/tools/soft-gl.m
  launcher/tools/try-game.sh
  launcher/tools/try-setup.ps1
  launcher/ui
)
for path in "${paths[@]}"; do
  git cat-file -e "$revision:$path" || { echo "there is no $path in $revision" >&2; exit 1; }
done
version=$(git show "$revision:launcher/src-tauri/tauri.conf.json" | sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p' | head -n 1)
readme=$(git hash-object -w --stdin <<TEXT
# Forum Launcher

Minecraft-лаунчер [forum-minecraft.ru](https://forum-minecraft.ru/launcher) для Windows, Android, macOS и Linux: Rust, Tauri 2, Kotlin.
Здесь лежит код лаунчера, из которого машины GitHub собирают и проверяют пакеты macOS и Linux.

- Устройство и сборка: [launcher/README.md](launcher/README.md)
- Что умеет лаунчер на каждой системе: [docs/launcher-systems.md](docs/launcher-systems.md)
- Скачать готовый лаунчер и полный архив исходников выпуска: <https://forum-minecraft.ru/launcher>

Лицензия GPL-3.0-only: [LICENSE](LICENSE), использованные работы: [launcher/NOTICE](launcher/NOTICE).

Minecraft is a trademark of Mojang Synergies AB. This product is independent of Mojang and Microsoft.
TEXT
)
export GIT_INDEX_FILE
GIT_INDEX_FILE=$(mktemp -u)
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git ls-tree -r "$revision" -- "${paths[@]}" | git update-index --index-info
git update-index --add --cacheinfo "100644,$readme,README.md" \
  --cacheinfo "100644,$(git rev-parse "$revision:launcher/LICENSE"),LICENSE"
tree=$(git write-tree)
parent=()
if [ -n "$repository" ]; then
  # It is public, so nobody is asked who he is; one that does not answer stops the work.
  export GIT_TERMINAL_PROMPT=0 GCM_INTERACTIVE=never
  before=$(git -c credential.helper= ls-remote "$repository" refs/heads/main | cut -f1)
  if [ -n "$before" ]; then
    git -c credential.helper= fetch -q --no-tags "$repository" main
    parent=(-p "$before")
  fi
fi
owner=$(sed -n 's|.*github\.com[/:]\([^/]*\)/.*|\1|p' <<<"$repository")
export GIT_AUTHOR_NAME="Forum Launcher" GIT_AUTHOR_EMAIL="${owner:-forum-launcher}@users.noreply.github.com"
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
git commit-tree "$tree" "${parent[@]}" -m "Forum Launcher $version" -m "Source revision: $revision"
