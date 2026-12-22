<#
.SYNOPSIS
Refresh the packaged game HTML from the workspace root and rebuild + re-sign the APK.

.DESCRIPTION
Convenience wrapper around build.ps1. By default it copies the current
workspace-root game page (（电脑版）*.html, see lib.ps1) into app\src\main\assets\www\index.html,
checks the SHA-256, rebuilds every intermediate, re-signs the APK, copies it
to out\ and runs the static verification.

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1 -HtmlPath "C:\build\new-game.html"
#>
[CmdletBinding()]
param(
    [string]$HtmlPath = '',
    [string]$JdkPath = ''
)

$ErrorActionPreference = 'Stop'
$forward = @{}
if (![string]::IsNullOrWhiteSpace($HtmlPath)) { $forward['HtmlPath'] = $HtmlPath }
if (![string]::IsNullOrWhiteSpace($JdkPath)) { $forward['JdkPath'] = $JdkPath }

& (Join-Path $PSScriptRoot 'build.ps1') @forward
