@echo off
rem Makes Reach start (hidden) every time you sign in to Windows. Run "Start Reach.bat" once first to see the pairing code.
set "S=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Reach.vbs"
> "%S%" echo CreateObject("WScript.Shell").Run "pythonw ""%~dp0agent\agent.py""", 0, False
echo Reach will now start when you sign in. To stop that, delete:
echo %S%
pause
