@echo off
title Hush
cd /d "%~dp0agent"

rem Run it with a visible console on purpose: if Python or a package is missing, the error
rem has to be readable. pythonw would hide it, which looks exactly like "nothing happened".
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY (where python >nul 2>nul && set "PY=python")
if not defined PY (
  echo Python was not found on this PC.
  echo Run the Hush installer again, or install Python from python.org.
  echo.
  pause
  exit /b 1
)

echo Hush is starting.   Panel: http://127.0.0.1:8777
echo Close this window to stop it.
echo.
%PY% agent.py
echo.
echo Hush stopped. If there is an error above, that is what to send over.
pause
