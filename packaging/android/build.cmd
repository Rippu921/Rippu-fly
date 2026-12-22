@echo off
rem Double-click / cmd-friendly wrapper for build.ps1 (bypasses PowerShell execution policy).
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build.ps1" %*
exit /b %ERRORLEVEL%
