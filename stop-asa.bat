@echo off
chcp 65001 >nul
cd /d "%~dp0"
title ASA Grand Hotel PMS - Stop All Services
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-asa.ps1"
echo.
pause
