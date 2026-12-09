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
    Where-Object { $_.CommandLine -like '*hush*agent.py*' -or $_.CommandLine -like '*\agent.py*' } |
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
Remove-Item $Ext -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path (Split-Path $Ext) | Out-Null
Move-Item $src $Ext -ErrorAction Stop
Remove-Item $tmpDir, $tmpZip -Recurse -Force -ErrorAction SilentlyContinue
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

# winsdk reads the track name and aims pause/skip at Spotify exactly. It has no wheel for the
# newest Python, and Hush works without it (media keys instead), so a failure here is not fatal.
py -3 -m pip install -q --disable-pip-version-check --no-warn-script-location "winsdk>=1.0.0b10" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Note 'No track name in the panel (winsdk has no build for this Python). Pause and skip still work.'
} else {
    Ok 'Track name and Spotify-aimed controls ready'
}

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
