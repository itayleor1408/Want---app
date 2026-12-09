@echo off
title Hush check
cd /d "%~dp0agent"
where py >nul 2>nul && (py -3 check.py & goto done)
python check.py
:done
echo.
pause
