@echo off
title ASA Grand Hotel PMS - Launcher
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-asa.ps1" %*
echo.
pause
