@echo off
title Hush
cd /d "%~dp0agent"
where pythonw >nul 2>nul && (start "" pythonw agent.py & goto done)
where py >nul 2>nul && (py -3 agent.py & goto done)
python agent.py
:done
