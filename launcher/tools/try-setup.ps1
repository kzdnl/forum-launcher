# Installs the launcher on a clean Windows the way a player does: with the installer that the site
# gives today, with the update that a launcher of the former name gets, with the new installer over
# it, and with the new one while the site cannot be reached.
# It takes the launcher of this computer away in between, so it is for the machines of the cloud.
# usage: try-setup.ps1 -Setup out\mcLauncher-Setup.exe -Version 2.1.0 [-Bridge out\Forum-Launcher-Windows-x64.zip] [-Shots shots]
param([Parameter(Mandatory)][string]$Setup, [Parameter(Mandatory)][string]$Version, [string]$Bridge = '', [string]$Shots = 'shots')
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This is for a clean machine: it removes the installed launcher.' }

$programs = Join-Path $env:LOCALAPPDATA 'Programs'
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ru.forumminecraft.launcher'
$places = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))
# The launcher of today, and what it was before 2.1.0 (src/former.rs).
$new = @{ Name = 'mcLauncher'; Folder = "$programs\mcLauncher"; Program = "$programs\mcLauncher\mcLauncher.exe" }
$former = @{ Name = 'Forum Launcher'; Folder = "$programs\Forum Launcher"; Program = "$programs\Forum Launcher\forum-launcher.exe" }
$work = New-Item -ItemType Directory -Force (Join-Path $env:RUNNER_TEMP 'setup')
$Shots = (New-Item -ItemType Directory -Force $Shots).FullName

function Get-Launcher($which) { Get-Process | Where-Object { $_.Path -eq $which.Program } }
function Get-Links($which) { $places | ForEach-Object { Join-Path $_ "$($which.Name).lnk" } }

function Save-Shot([string]$name) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $picture = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $pen = [System.Drawing.Graphics]::FromImage($picture)
  try { $pen.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size); $picture.Save((Join-Path $Shots "$name.png")) }
  catch { "no picture: $_" }
  finally { $pen.Dispose(); $picture.Dispose() }
}

# Starts a program, waits for the launcher that it opens and checks what it has left behind.
# Gives the version that Windows has in its list of programs.
function Open-Launcher([string]$file, [string]$name, $wanted) {
  Start-Process $file
  $until = (Get-Date).AddMinutes(4)
  while (-not (Get-Launcher $wanted)) {
    if ((Get-Date) -gt $until) { Save-Shot "$name-stuck"; throw "${name}: the launcher has not opened" }
    Start-Sleep -Milliseconds 500
  }
  Start-Sleep -Seconds 20
  if (-not (Get-Launcher $wanted)) { throw "${name}: the launcher has closed by itself" }
  Save-Shot $name
  Get-Launcher $wanted | Stop-Process -Force
  Start-Sleep -Seconds 2
  foreach ($link in Get-Links $wanted) { if (-not (Test-Path $link)) { throw "${name}: no shortcut $link" } }
  $said = (Get-ItemProperty $entry).DisplayVersion
  "${name}: version $said, $((Get-Item $wanted.Program).Length) bytes"
  $said
}

# After the first start of the new launcher nothing of the former one stays.
function Assert-Moved([string]$name) {
  foreach ($gone in @($former.Folder) + @(Get-Links $former)) {
    if (-not (Test-Path $gone)) { continue }
    $inside = (Get-ChildItem $gone -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.Name }) -join ', '
    $windows = (Get-Process msedgewebview2 -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) since $($_.StartTime.ToString('HH:mm:ss'))" }) -join ', '
    throw "${name}: $gone has stayed at $(Get-Date -Format 'HH:mm:ss') with [$inside]; processes of windows: [$windows]"
  }
  $shell = New-Object -ComObject WScript.Shell
  foreach ($link in Get-Links $new) {
    $target = $shell.CreateShortcut($link).TargetPath
    if ($target -ne $new.Program) { throw "${name}: $link opens $target" }
  }
}

function Remove-Launcher($which) {
  Remove-Item $which.Folder -Recurse -Force
  Remove-Item $entry -Recurse -Force
  Remove-Item (Get-Links $which) -Force
}

# The installer of the site is of the former name until this release is out, and brings the launcher
# of that name; after that it brings one of today.
$old = Join-Path $work 'site-Setup.exe'
Invoke-WebRequest -UseBasicParsing -TimeoutSec 300 -UserAgent mclauncher-ci -Uri 'https://mcdev.su/launcher/download/Forum-Launcher-Setup.exe' -OutFile $old
$update = Invoke-RestMethod -TimeoutSec 60 -UserAgent mclauncher-ci -Uri 'https://mcdev.su/api/launcher/update?platform=windows&version=1.0.0'
$published = if ([version]$update.version -lt [version]'2.1.0') { $former } else { $new }
Open-Launcher $old 'site' $published

if ($Bridge -and $published.Name -eq $former.Name) {
  # An old launcher takes the program out of this archive and puts it in its own place; then it
  # starts itself anew, by its own path.
  $unpacked = Join-Path $work 'bridge'
  Expand-Archive $Bridge $unpacked -Force
  Move-Item $former.Program "$($former.Program).old" -Force
  Copy-Item (Join-Path $unpacked 'Forum-Launcher\Forum Launcher.exe') $former.Program
  Open-Launcher $former.Program 'renamed' $new
  Assert-Moved 'renamed'
  # And once more from the start, for the installer over the former launcher.
  Remove-Launcher $new
  Open-Launcher $old 'site-again' $former
}

$second = Open-Launcher (Resolve-Path $Setup).Path 'over' $new
$second
if ($second[-1] -ne $Version) { throw "over: version $($second[-1]) in place of $Version" }
Assert-Moved 'over'

Remove-Launcher $new
$lone = Join-Path $work 'mcLauncher-Setup.exe'
Copy-Item $Setup $lone
New-NetFirewallRule -DisplayName 'mclauncher-no-network' -Direction Outbound -Program $lone -Action Block | Out-Null
try { $third = Open-Launcher $lone 'offline' $new } finally { Remove-NetFirewallRule -DisplayName 'mclauncher-no-network' }
$third
if ($third[-1] -ne $Version) { throw "offline: version $($third[-1]) in place of $Version" }
if ((Get-FileHash $new.Program).Hash -ne (Get-FileHash $lone).Hash) { throw 'offline: another program stands in the folder' }
'The installer works: as it is on the site, over a former launcher, over an old one and without the site.'
