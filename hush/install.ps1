# Hush installer / updater. Right-click Start > Terminal, paste, Enter:
#   irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/kind-mendel-qdnrkx/hush/install.ps1 | iex
# Safe to run again: it updates Hush and skips what is already set up. No admin needed.

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Branch = 'claude/kind-mendel-qdnrkx'
$Zip    = "https://github.com/itayleor1408/Want---app/archive/refs/heads/$Branch.zip"
$Ext    = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.itayleor.hush'

function Step($n, $t) { Write-Host "`n[$n/6] $t" -ForegroundColor Cyan }
function Ok($t)       { Write-Host "      $t" -ForegroundColor Green }
function Note($t)     { Write-Host "      $t" -ForegroundColor Yellow }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path','User') + ';' + [Environment]::GetEnvironmentVariable('Path','Machine') }

# 1. stop a running Hush so its files can be replaced (it restores Spotify's volume on the way out)
Step 1 'Stopping Hush if it is running'
Get-CimInstance Win32_Process -Filter "Name like 'python%' or Name like 'pyw%'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*com.itayleor.hush*' -or $_.CommandLine -like '*hush*agent.py*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Ok 'Done'

# 2. download, and put the panel where Premiere and After Effects look for extensions
Step 2 'Downloading Hush'
$tmpZip = Join-Path $env:TEMP 'hush.zip'
$tmpDir = Join-Path $env:TEMP 'hush-unzip'
Invoke-WebRequest $Zip -OutFile $tmpZip -UseBasicParsing -ErrorAction Stop
Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $tmpZip $tmpDir -Force -ErrorAction Stop
$src = Join-Path (Get-ChildItem $tmpDir | Select-Object -First 1).FullName 'hush'
if (-not (Test-Path (Join-Path $src 'agent\requirements.txt'))) { throw 'The download looks wrong (no agent folder inside it).' }

# Copy over the folder instead of replacing it. Deleting it first fails while the panel is
# open in After Effects, and Move-Item into a folder that still exists nests everything one
# level deeper (com.itayleor.hush\hush\agent) -- which is exactly what went wrong before.
New-Item -ItemType Directory -Force -Path $Ext | Out-Null
$nested = Join-Path $Ext 'hush'
if (Test-Path $nested) { Remove-Item $nested -Recurse -Force -ErrorAction SilentlyContinue }   # clean up that mistake
try {
    Copy-Item -Path (Join-Path $src '*') -Destination $Ext -Recurse -Force -ErrorAction Stop
} catch {
    throw "Could not write to $Ext ($($_.Exception.Message)). Close Premiere and After Effects, then run this again."
}
Remove-Item $tmpDir, $tmpZip -Recurse -Force -ErrorAction SilentlyContinue

# Check what actually landed, rather than trusting the copy.
foreach ($need in 'agent\requirements.txt', 'agent\agent.py', 'panel\index.html', 'CSXS\manifest.xml') {
    if (-not (Test-Path (Join-Path $Ext $need))) { throw "$need is missing from $Ext. Delete that folder and run this again." }
}
Ok "Installed in $Ext"

# 3. Python and the two audio packages
Step 3 'Python'
Refresh-Path
if (-not (Get-Command py -ErrorAction SilentlyContinue)) {
    winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Null
    Refresh-Path
    if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw 'Python did not install. Get it from python.org, then run this again.' }
}
py -3 -m pip install -q --disable-pip-version-check --no-warn-script-location -r (Join-Path $Ext 'agent\requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Installing the Python packages failed (see above).' }
Ok 'Ready'

# Windows' media session is what reads the track name and aims pause / skip at Spotify itself
# rather than at whatever last played. Two packages give it: winsdk, which stopped shipping
# builds after Python 3.12, and the per-namespace winrt packages that replaced it. Try winsdk,
# then those. Hush ducks the volume without either, so neither failure is fatal.
$media = $false
py -3 -m pip install -q --disable-pip-version-check --no-warn-script-location "winsdk>=1.0.0b10" 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) { $media = $true } else {
    py -3 -m pip install -q --disable-pip-version-check --no-warn-script-location `
        "winrt-Windows.Media.Control" "winrt-Windows.Foundation" "winrt-Windows.Storage.Streams" 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { $media = $true }
}
if ($media) { Ok 'Track name and Spotify-aimed pause / skip ready' }
else { Note 'No track name in the panel. Pause and skip fall back to the media keys.' }

# 4. let Adobe load an unsigned panel (this is the normal switch for a panel you built yourself)
Step 4 'Allowing the panel in Premiere and After Effects'
9..12 | ForEach-Object {
    $k = "HKCU:\Software\Adobe\CSXS.$_"
    New-Item -Path $k -Force -ErrorAction SilentlyContinue | Out-Null
    Set-ItemProperty -Path $k -Name PlayerDebugMode -Value '1' -ErrorAction SilentlyContinue
}
Ok 'Done. Restart Premiere / After Effects if they are open.'

# 5. start with Windows
Step 5 'Starting Hush with Windows'
$lnk = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup\Hush.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = Join-Path $Ext 'Start Hush.bat'
$s.WorkingDirectory = $Ext
$s.WindowStyle = 7
$s.Description = 'Hush: turn Spotify down while Premiere plays'
$s.Save()
Ok 'Done'

# 6. start it now
Step 6 'Starting Hush'
Start-Process -FilePath (Join-Path $Ext 'Start Hush.bat') -WorkingDirectory $Ext -WindowStyle Hidden
Start-Sleep -Seconds 3
try {
    Invoke-RestMethod 'http://127.0.0.1:8777/state' -TimeoutSec 4 | Out-Null
    Ok 'Hush is listening.'
} catch {
    Note 'Hush did not answer yet. Open the folder above and double-click "Start Hush.bat" to see any error.'
}

Write-Host "`nDone." -ForegroundColor Green
Write-Host "  In Premiere / After Effects:  Window > Extensions > Hush" -ForegroundColor Gray
Write-Host "  Or in a browser:              http://127.0.0.1:8777" -ForegroundColor Gray
