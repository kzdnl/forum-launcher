#!/bin/bash
# mcLauncher @VERSION@ для macOS / for macOS
# @BASE@/launcher/
#
# Команда скачивает образ с mcDev, сверяет его контрольную сумму, кладёт лаунчер в «Программы»
# и открывает его. Прежний Forum Launcher он при этом заменяет, вход, сборки и миры остаются. Прав
# администратора команда не просит, других файлов не трогает. Если установка не удалась, mcDev
# узнаёт шаг, на котором она остановилась, и версию macOS, больше ничего.
# The command downloads the image from mcDev, compares its checksum, puts the launcher into
# Applications and opens it. It takes the place of the former Forum Launcher; the sign-in, the packs
# and the worlds stay. The command asks for no administrator and touches no other files. When the
# installation fails, mcDev learns the step it stopped at and the version of macOS, nothing else.

set -u

# The whole work is one function: a script that was cut off on its way does nothing.
mclauncher() {
  # The launcher was called Forum Launcher before 2.1.0, and so are the programs of those days.
  local link="@BASE@/launcher/download/@FILE@" sum="@SHA256@" name="mcLauncher.app" former="Forum Launcher.app"
  local russian="" system dir folder home fresh old got

  case "$(defaults read -g AppleLanguages 2>/dev/null | tr -d ' "\n' | cut -c2-3)" in ru | uk | be | kk) russian=1 ;; esac
  say_it() { if [ -n "$russian" ]; then printf '%s\n' "$1"; else printf '%s\n' "$2"; fi; }
  stop_it() { say_it "$1" "$2" >&2; return 1; }
  tell_it() {
    curl -fsS -m 10 -o /dev/null -H "Content-Type: application/json" -A "mcLauncherSetup/@VERSION@ (macos; mcdev.su)" \
      -d "{\"step\":\"setup\",\"kind\":\"$1\",\"message\":\"Команда установки macOS: $2\",\"detail\":\"${3:-}\",\"launcher\":\"@VERSION@\",\"system\":\"macOS $(sw_vers -productVersion) $(uname -m)\",\"from\":\"$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')\"}" \
      "@BASE@/api/launcher/fault" >/dev/null 2>&1 || true
  }
  runs_it() { pgrep -x mclauncher >/dev/null || pgrep -x forum-launcher >/dev/null; }

  if [ "$(uname -s)" != Darwin ]; then
    stop_it "Эта команда только для macOS. Другие системы: @BASE@/launcher/" "This command is for macOS only. Other systems: @BASE@/launcher/"
    return 1
  fi
  if [ -z "$sum" ]; then
    stop_it "Пакет для macOS ещё готовится. Загляните позже: @BASE@/launcher/" "The package for macOS is not ready yet. Look in later: @BASE@/launcher/"
    return 1
  fi
  system="$(sw_vers -productVersion | cut -d. -f1)"
  if [ "$system" -lt 11 ] 2>/dev/null; then
    stop_it "Нужна macOS 11 или новее." "macOS 11 or newer is needed."
    return 1
  fi
  if runs_it; then
    stop_it "mcLauncher сейчас открыт. Закройте его и повторите команду." "mcLauncher is open now. Close it and run the command again."
    return 1
  fi

  dir="$(mktemp -d "${TMPDIR:-/tmp}/mclauncher.XXXXXX")" || return 1
  # shellcheck disable=SC2064
  trap "hdiutil detach -quiet -force '$dir/image' 2>/dev/null; rm -rf '$dir'" EXIT

  say_it "Скачиваю mcLauncher @VERSION@…" "Downloading mcLauncher @VERSION@…"
  got=0
  curl -fL --progress-bar --retry 5 --retry-delay 2 --connect-timeout 20 -A "mcLauncherSetup/@VERSION@ (macos; mcdev.su)" -o "$dir/launcher.dmg" "$link" || got=$?
  if [ "$got" != 0 ]; then
    tell_it download "образ не скачался" "curl $got"
    stop_it "Не удалось скачать лаунчер. Проверьте интернет и повторите команду." "The launcher could not be downloaded. Check the internet and run the command again."
    return 1
  fi
  got="$(shasum -a 256 "$dir/launcher.dmg" | cut -d' ' -f1)"
  if [ "$got" != "$sum" ]; then
    tell_it checksum "контрольная сумма не совпала"
    stop_it "Файл скачался с ошибкой: контрольная сумма не совпала. Повторите команду." "The file came damaged: its checksum differs. Run the command again."
    return 1
  fi

  mkdir "$dir/image"
  got=""
  hdiutil attach -quiet -nobrowse -readonly -noautoopen -mountpoint "$dir/image" "$dir/launcher.dmg" || got=image
  # An image of a release before the new name has the program under the former one.
  if [ -z "$got" ] && [ ! -e "$dir/image/$name" ]; then name="$former"; fi
  # Without rights to the common folder the launcher settles in the player's own one.
  folder=/Applications
  if [ ! -w "$folder" ] || { [ -e "$folder/$name" ] && [ ! -w "$folder/$name" ]; }; then
    folder="$HOME/Applications"
    mkdir -p "$folder" || return 1
  fi
  home="$folder/$name" fresh="$folder/.$name.new" old="$folder/.$name.old"
  say_it "Устанавливаю в ${folder}…" "Installing into ${folder}…"
  rm -rf "$fresh" "$old"
  [ -n "$got" ] || ditto "$dir/image/$name" "$fresh" || got=copy
  [ -n "$got" ] || codesign --verify --deep --strict "$fresh" || got=signature
  if [ -n "$got" ]; then
    rm -rf "$fresh"
    tell_it "$got" "лаунчер не распаковался" "$got"
    stop_it "Не удалось распаковать лаунчер. Проверьте свободное место и повторите команду." "The launcher could not be unpacked. Check the free space and run the command again."
    return 1
  fi
  if [ -e "$home" ] && ! mv "$home" "$old"; then
    rm -rf "$fresh"
    tell_it replace "прежняя версия не заменилась"
    stop_it "Не удалось заменить прежнюю версию в $folder." "The former version in $folder could not be replaced."
    return 1
  fi
  if ! mv "$fresh" "$home"; then
    [ -e "$old" ] && mv "$old" "$home"
    tell_it write "лаунчер не записался"
    stop_it "Не удалось записать лаунчер в $folder." "The launcher could not be written into $folder."
    return 1
  fi
  rm -rf "$old"
  # One launcher stays, not two: what it keeps lies elsewhere and is the same for both names.
  if [ "$name" != "$former" ]; then rm -rf "/Applications/$former" "$HOME/Applications/$former" 2>/dev/null; fi
  say_it "Готово: mcLauncher @VERSION@ установлен и открывается." "Done: mcLauncher @VERSION@ is installed and is being opened."
  open "$home"
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    # A launcher that falls at once is seen for a moment.
    if runs_it && sleep "${MCLAUNCHER_WAIT:-4}" && runs_it; then return 0; fi
    sleep 1
  done
  tell_it unopened "лаунчер установлен и не открылся"
  stop_it "Лаунчер установлен, но не открылся. Откройте его из папки «Программы»; если не поможет, напишите нам: @BASE@/contact/" \
    "The launcher is installed but has not opened. Open it from the Applications folder; if that does not help, write to us: @BASE@/contact/"
}

mclauncher
