@echo off
title Shelf
echo Installing Shelf... leave this window open.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/kind-mendel-qdnrkx/shelf/install.ps1 | iex"
echo.
echo Now restart After Effects or Premiere, and open Window -^> Extensions -^> Shelf.
pause
