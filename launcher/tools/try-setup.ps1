# Installs the launcher on a clean Windows the way a player does: with the installer that the site
# gives today, with the new one over it, and with the new one while the forum cannot be reached.
# It takes the launcher of this computer away in between, so it is for the machines of the cloud.
# usage: try-setup.ps1 -Setup out\Forum-Launcher-Setup.exe -Version 2.0.0 [-Shots shots]
param([Parameter(Mandatory)][string]$Setup, [Parameter(Mandatory)][string]$Version, [string]$Shots = 'shots')
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This is for a clean machine: it removes the installed launcher.' }

$folder = Join-Path $env:LOCALAPPDATA 'Programs\Forum Launcher'
$program = Join-Path $folder 'Forum Launcher.exe'
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ru.forumminecraft.launcher'
$links = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) | ForEach-Object { Join-Path $_ 'Forum Launcher.lnk' }
$work = New-Item -ItemType Directory -Force (Join-Path $env:RUNNER_TEMP 'setup')
$Shots = (New-Item -ItemType Directory -Force $Shots).FullName

function Get-Launcher { Get-Process | Where-Object { $_.Path -eq $program } }

function Save-Shot([string]$name) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $picture = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $pen = [System.Drawing.Graphics]::FromImage($picture)
  try { $pen.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size); $picture.Save((Join-Path $Shots "$name.png")) }
  catch { "no picture: $_" }
  finally { $pen.Dispose(); $picture.Dispose() }
}

# Starts an installer, waits for the launcher that it opens and checks what it has left behind.
function Install-Launcher([string]$file, [string]$name) {
  Start-Process $file
  $until = (Get-Date).AddMinutes(4)
  while (-not (Get-Launcher)) {
    if ((Get-Date) -gt $until) { Save-Shot "$name-stuck"; throw "${name}: the launcher has not opened" }
    Start-Sleep -Milliseconds 500
  }
  Start-Sleep -Seconds 20
  if (-not (Get-Launcher)) { throw "${name}: the launcher has closed by itself" }
  Save-Shot $name
  Get-Launcher | Stop-Process -Force
  Start-Sleep -Seconds 2
  foreach ($link in $links) { if (-not (Test-Path $link)) { throw "${name}: no shortcut $link" } }
  $said = (Get-ItemProperty $entry).DisplayVersion
  "${name}: version $said, $((Get-Item $program).Length) bytes"
  $said
}

function Remove-Launcher {
  Remove-Item $folder -Recurse -Force
  Remove-Item $entry -Recurse -Force
  Remove-Item $links -Force
}

$old = Join-Path $work 'Forum-Launcher-Setup-site.exe'
Invoke-WebRequest -UseBasicParsing -TimeoutSec 300 -Uri 'https://forum-minecraft.ru/launcher/download/Forum-Launcher-Setup.exe' -OutFile $old
$first = Install-Launcher $old 'site'
$first

$second = Install-Launcher (Resolve-Path $Setup).Path 'over'
$second
if ($second[-1] -ne $Version) { throw "over: version $($second[-1]) in place of $Version" }

Remove-Launcher
$lone = Join-Path $work 'Forum-Launcher-Setup.exe'
Copy-Item $Setup $lone
New-NetFirewallRule -DisplayName 'forum-no-network' -Direction Outbound -Program $lone -Action Block | Out-Null
try { $third = Install-Launcher $lone 'offline' } finally { Remove-NetFirewallRule -DisplayName 'forum-no-network' }
$third
if ($third[-1] -ne $Version) { throw "offline: version $($third[-1]) in place of $Version" }
if ((Get-FileHash $program).Hash -ne (Get-FileHash $lone).Hash) { throw 'offline: another program stands in the folder' }
'The installer works: as it is on the site, over an old launcher and without the forum.'
