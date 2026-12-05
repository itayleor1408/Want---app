@echo off
rem Starts Reach. The first time it installs what it needs (Python 3.10+ must be installed).
cd /d "%~dp0agent"
python -m pip install -q -r requirements.txt
python agent.py %*
pause
