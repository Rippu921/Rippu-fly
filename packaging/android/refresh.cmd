@echo off
rem Double-click / cmd-friendly wrapper for refresh.ps1 (bypasses PowerShell execution policy).
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0refresh.ps1" %*
exit /b %ERRORLEVEL%
