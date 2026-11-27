@echo off
title ASA Grand Hotel PMS - Stop All Services
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-asa.ps1"
echo.
pause
