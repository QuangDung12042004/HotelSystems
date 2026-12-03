@echo off
chcp 65001 >nul
cd /d "%~dp0"
title ASA Grand Hotel PMS - Launcher
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-asa.ps1" %*
echo.
pause
