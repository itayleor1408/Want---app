# Reach installer / updater. Run in an admin PowerShell or Terminal:
#   irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/lucid-turing-5svmqn/remote/install.ps1 | iex
# Safe to run again: it updates Reach and skips what is already set up.

$ErrorActionPreference = 'Continue'   # each important step checks itself; native tools write to stderr
$ProgressPreference = 'SilentlyContinue'   # makes downloads much faster in Windows PowerShell
$Branch = 'claude/lucid-turing-5svmqn'
$Zip    = "https://github.com/itayleor1408/Want---app/archive/refs/heads/$Branch.zip"
$Dir    = Join-Path $env:LOCALAPPDATA 'Reach'
$Agent  = Join-Path $Dir 'remote\agent\agent.py'
$Conf   = Join-Path $env:APPDATA 'ReachPC\config.json'

function Step($n, $text) { Write-Host "`n[$n/7] $text" -ForegroundColor Cyan }
function Ok($text)       { Write-Host "      $text" -ForegroundColor Green }
function Note($text)     { Write-Host "      $text" -ForegroundColor Yellow }
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + [Environment]::GetEnvironmentVariable('Path', 'Machine')
}

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Note 'Not running as administrator: the firewall step will be skipped. (Right-click Start > Terminal (Admin) to fix.)' }

# 1. stop a Reach that is already running, so its files can be replaced
Step 1 'Stopping Reach if it is running'
Get-CimInstance Win32_Process -Filter "Name like 'python%' or Name like 'pyw%'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*agent.py*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Ok 'Done'

# 2. download the latest Reach
Step 2 'Downloading Reach'
$tmpZip = Join-Path $env:TEMP 'reach.zip'
$tmpDir = Join-Path $env:TEMP 'reach-unzip'
Invoke-WebRequest $Zip -OutFile $tmpZip -UseBasicParsing -ErrorAction Stop
Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $tmpZip $tmpDir -Force -ErrorAction Stop
Remove-Item $Dir -Recurse -Force -ErrorAction SilentlyContinue
Move-Item (Get-ChildItem $tmpDir | Select-Object -First 1).FullName $Dir -ErrorAction Stop
Remove-Item $tmpDir, $tmpZip -Recurse -Force -ErrorAction SilentlyContinue
Ok "Installed in $Dir"

# 3. Python
Step 3 'Python'
Refresh-Path
if (Get-Command py -ErrorAction SilentlyContinue) {
    Ok 'Already installed'
} else {
    winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Null
    Refresh-Path
    if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw 'Python did not install. Install it from python.org, then run this again.' }
    Ok 'Installed'
}
py -3 -m pip install -q --disable-pip-version-check --no-warn-script-location -r (Join-Path $Dir 'remote\agent\requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Installing Python packages failed (see the message above).' }
$pyw = (py -3 -c "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))").Trim()
if (-not (Test-Path $pyw)) { $pyw = 'pyw' }
Ok 'Packages ready'

# 4. Tailscale (reach the PC from anywhere, with one address)
Step 4 'Tailscale'
$ts = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
if (-not (Test-Path $ts)) {
    winget install -e --id Tailscale.Tailscale --silent --accept-package-agreements --accept-source-agreements | Out-Null
    Start-Sleep 5
}
if (Test-Path $ts) {
    $state = (& $ts status --json 2>$null | ConvertFrom-Json -ErrorAction SilentlyContinue)
    if (-not $state -or $state.BackendState -ne 'Running') {
        Note 'Sign in: open the link below (Ctrl+click). Use the same account on your phone.'
        & $ts up --timeout 300s
    }
    Ok 'Connected'
} else {
    Note 'Tailscale did not install. Get it from tailscale.com/download and run this again.'
}

# 5. firewall: let the phone in (home network and Tailscale)
Step 5 'Firewall'
if ($admin) {
    Remove-NetFirewallRule -DisplayName 'Reach' -ErrorAction SilentlyContinue
    New-NetFirewallRule -DisplayName 'Reach' -Direction Inbound -Protocol TCP -LocalPort 8765 -Profile Any -Action Allow | Out-Null
    Ok 'Port 8765 open'
} else {
    Note 'Skipped (needs administrator)'
}

# 6. start with Windows, hidden
Step 6 'Start with Windows'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'Reach.vbs'
$q = '"'   # VBScript: a quote inside a string is written twice
$vbs = 'CreateObject("WScript.Shell").Run ' + $q + $q + $q + $pyw + $q + $q + ' ' + $q + $q + $Agent + $q + $q + $q + ', 0, False'
Set-Content $startup $vbs
Ok 'Reach starts by itself when you sign in'

# 7. start Reach now and show how to connect
Step 7 'Starting Reach'
Start-Process $pyw -ArgumentList "`"$Agent`"" -WindowStyle Hidden
for ($i = 0; $i -lt 30 -and -not (Test-Path $Conf); $i++) { Start-Sleep -Milliseconds 500 }
Start-Sleep 2
$pin = if (Test-Path $Conf) { (Get-Content $Conf -Raw | ConvertFrom-Json).pin } else { '(see the Reach window)' }
$up = $false
try { $up = (Invoke-WebRequest 'http://localhost:8765/api/ping' -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch {}

$addrs = @()
if (Test-Path $ts) {
    $st = (& $ts status --json 2>$null | ConvertFrom-Json -ErrorAction SilentlyContinue)
    if ($st -and $st.Self) {
        $name = ($st.Self.DNSName -split '\.')[0]
        if ($name) { $addrs += "http://$name`:8765      (anywhere, with Tailscale on in the phone)" }
        $tip = $st.Self.TailscaleIPs | Where-Object { $_ -like '100.*' } | Select-Object -First 1
        if ($tip) { $addrs += "http://$tip`:8765   (same, if the name does not open)" }
    }
}
$lan = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))' -and $_.PrefixOrigin -ne 'WellKnown' } |
    Select-Object -First 1 -ExpandProperty IPAddress
if ($lan) { $addrs += "http://$lan`:8765   (home Wi-Fi only)" }

Write-Host ''
if ($up) { Write-Host '  Reach is running.' -ForegroundColor Green } else { Write-Host '  Reach did not answer yet. Wait 10 seconds and open the address anyway.' -ForegroundColor Yellow }
Write-Host '  On your phone open:'
$addrs | ForEach-Object { Write-Host "     $_" -ForegroundColor White }
Write-Host ''
Write-Host "  Pairing code:  $pin" -ForegroundColor White
Write-Host ''
Write-Host '  Run this same line again any time to update Reach.'
Write-Host ''
