@echo off
rem Double-click / cmd-friendly wrapper for verify.ps1 (bypasses PowerShell execution policy).
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0verify.ps1" %*
exit /b %ERRORLEVEL%
