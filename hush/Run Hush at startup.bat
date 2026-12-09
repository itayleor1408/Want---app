@echo off
rem Puts a shortcut to Hush in the Startup folder, so it is there after you sign in.
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Hush.lnk"
powershell -NoProfile -Command ^
  "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%LNK%');" ^
  "$s.TargetPath='%~dp0Start Hush.bat'; $s.WorkingDirectory='%~dp0';" ^
  "$s.WindowStyle=7; $s.Description='Hush: turn Spotify down while Premiere plays'; $s.Save()"
echo Hush will now start with Windows.
pause
