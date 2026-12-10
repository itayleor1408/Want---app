@echo off
title Shelf check
powershell -NoProfile -Sta -ExecutionPolicy Bypass -File "%APPDATA%\Adobe\CEP\extensions\com.itayleor.shelf\host\check.ps1"
if errorlevel 1 (
  echo.
  echo Could not run the check - Shelf is probably not installed yet.
  echo Run "Install Shelf.bat" first.
)
pause
