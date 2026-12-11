# Shelf installer / updater. Right-click Start > Terminal, paste this line, Enter:
#   irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/kind-mendel-qdnrkx/shelf/install.ps1 | iex
# Safe to run again: it updates Shelf and keeps your folders. No admin, no Python, nothing to start.

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Branch = 'claude/kind-mendel-qdnrkx'
$Zip    = "https://github.com/itayleor1408/Want---app/archive/refs/heads/$Branch.zip"
$Ext    = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.itayleor.shelf'

function Step($n, $t) { Write-Host "`n[$n/3] $t" -ForegroundColor Cyan }
function Ok($t)       { Write-Host "      $t" -ForegroundColor Green }
function Note($t)     { Write-Host "      $t" -ForegroundColor Yellow }

# 1. download and put the panel where Premiere and After Effects look for extensions
Step 1 'Downloading Shelf'
$tmpZip = Join-Path $env:TEMP 'shelf.zip'
$tmpDir = Join-Path $env:TEMP 'shelf-unzip'
Invoke-WebRequest $Zip -OutFile $tmpZip -UseBasicParsing -ErrorAction Stop
Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $tmpZip $tmpDir -Force -ErrorAction Stop
$src = Join-Path (Get-ChildItem $tmpDir | Select-Object -First 1).FullName 'shelf'
if (-not (Test-Path (Join-Path $src 'index.html'))) { throw 'The download looks wrong (no shelf folder inside it).' }

Step 2 'Installing the panel'
# Copy over the folder rather than replacing it: deleting it fails while the panel is open in
# After Effects, and moving into a folder that still exists nests everything one level deeper.
New-Item -ItemType Directory -Force -Path $Ext | Out-Null
$nested = Join-Path $Ext 'shelf'
if (Test-Path $nested) { Remove-Item $nested -Recurse -Force -ErrorAction SilentlyContinue }
try {
    Copy-Item -Path (Join-Path $src '*') -Destination $Ext -Recurse -Force -ErrorAction Stop
} catch {
    throw "Could not write to $Ext ($($_.Exception.Message)). Close Premiere and After Effects, then run this again."
}
Remove-Item $tmpDir, $tmpZip -Recurse -Force -ErrorAction SilentlyContinue

# Check what landed, rather than trusting the copy.
foreach ($need in 'index.html', 'host\shelf.jsx', 'host\thumbs.ps1', 'host\check.ps1', 'sorter\sort.py', 'sorter\cats.json', 'CSXS\manifest.xml') {
    if (-not (Test-Path (Join-Path $Ext $need))) { throw "$need is missing from $Ext. Delete that folder and run this again." }
}
Ok "Installed in $Ext"

# 3. let Adobe load an unsigned panel (the normal switch for a panel you built yourself)
Step 3 'Allowing the panel in Premiere and After Effects'
9..12 | ForEach-Object {
    $k = "HKCU:\Software\Adobe\CSXS.$_"
    New-Item -Path $k -Force -ErrorAction SilentlyContinue | Out-Null
    Set-ItemProperty -Path $k -Name PlayerDebugMode -Value '1' -ErrorAction SilentlyContinue
}
Ok 'Done'

$open = Get-Process -Name 'AfterFX', 'Adobe Premiere Pro' -ErrorAction SilentlyContinue
if ($open) { Note 'After Effects / Premiere are open. Restart them, or the panel will not be in the menu yet.' }

Write-Host "`nDone." -ForegroundColor Green
Write-Host "  After Effects:  Window > Extensions > Shelf" -ForegroundColor Gray
Write-Host "  Premiere Pro:   Window > Extensions > Shelf" -ForegroundColor Gray
Write-Host "  Open it, press the folder button, and choose where your b-roll lives." -ForegroundColor Gray
