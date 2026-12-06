@echo off
rem Starts Reach. The first time it installs Python (if needed) and what Reach uses.
cd /d "%~dp0agent"
where python >nul 2>nul || (
  echo Installing Python, this takes a minute...
  winget install -e --id Python.Python.3.12 --scope user --accept-package-agreements --accept-source-agreements
  set "PATH=%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%PATH%"
)
python -m pip install -q -r requirements.txt
python agent.py %*
pause
