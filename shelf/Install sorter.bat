@echo off
title Shelf sorter
echo Installing the Shelf sorter. This is a one-time setup.
echo Nothing it does leaves this computer.
echo.

set EXT=%APPDATA%\Adobe\CEP\extensions\com.itayleor.shelf
if not exist "%EXT%\sorter\sort.py" (
  echo Shelf itself is not installed yet. Run "Install Shelf.bat" first.
  echo.
  pause
  exit /b 1
)

set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (
  echo No Python on this computer. Install it from https://www.python.org/downloads/
  echo Tick "Add python.exe to PATH" on the first screen, then run this again.
  echo.
  pause
  exit /b 1
)

echo Using: %PY%
echo.
echo 1/2  packages
%PY% -m pip install --user --upgrade --quiet onnxruntime numpy
if errorlevel 1 (
  echo.
  echo pip could not install them. Check that you are online and try again.
  echo.
  pause
  exit /b 1
)

echo 2/2  the model, about 90 MB, once
%PY% "%EXT%\sorter\sort.py" --setup
if errorlevel 1 (
  echo.
  echo The model did not download. Check that you are online and try again.
  echo.
  pause
  exit /b 1
)

echo.
echo Done. In Shelf, open the folders menu and press
echo "Sort into groups by what is in them".
echo.
pause
