<#
.SYNOPSIS
(Re)provision the local Android SDK toolchain used by build.ps1.

.DESCRIPTION
Only needed if packaging\android\toolcache\sdk is missing or you want to rebuild it.
Normal rebuilds (build.ps1 / refresh.ps1) are fully offline and do not call this script.

What it does:
  * Uses the existing JDK 17+ (JAVA_HOME / -JdkPath / the Eclipse Adoptium JDK 25 path).
    The JDK is not downloaded by this script.
  * Downloads commandlinetools-win-13114758_latest.zip (143,040,480 bytes) if the
    checked-in copy in toolcache\downloads is missing, from the Tencent Cloud Android
    SDK mirror with the official Google URL as fallback (curl range chunks + resume).
  * Extracts cmdline-tools to <SdkRoot>\cmdline-tools\latest, accepts the SDK
    licenses, and installs: platform-tools, platforms;android-35, build-tools;35.0.0.

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\setup-toolchain.ps1

.EXAMPLE
# test into a separate directory without touching the working toolcache\sdk
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\setup-toolchain.ps1 -SdkRoot packaging\android\toolcache\sdk-fresh
#>
[CmdletBinding()]
param(
    [string]$SdkRoot = '',
    [string]$JdkPath = '',
    [string]$ToolsZip = ''
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

$root = $PSScriptRoot
. (Join-Path $root 'lib.ps1')
$p = Get-AndroidPaths -Root $root -JdkPath $JdkPath
$env:JAVA_HOME = $p.Jdk
$env:Path = (Join-Path $p.Jdk 'bin') + ';' + $env:Path

if ([string]::IsNullOrWhiteSpace($SdkRoot)) {
    $SdkRoot = $p.Sdk
} elseif (![System.IO.Path]::IsPathRooted($SdkRoot)) {
    $SdkRoot = Join-Path (Get-Location).Path $SdkRoot
}
$SdkRoot = [System.IO.Path]::GetFullPath($SdkRoot)

$sevenZip = $p.SevenZip
if (!(Test-Path -LiteralPath $sevenZip)) { $sevenZip = '7z.exe' }
$curl = 'C:\Windows\System32\curl.exe'
if (!(Test-Path -LiteralPath $curl)) { $curl = 'curl.exe' }

$expectedTools = @(
    (Join-Path $SdkRoot 'build-tools\35.0.0\aapt2.exe'),
    (Join-Path $SdkRoot 'build-tools\35.0.0\apksigner.bat'),
    (Join-Path $SdkRoot 'build-tools\35.0.0\d8.bat'),
    (Join-Path $SdkRoot 'build-tools\35.0.0\zipalign.exe'),
    (Join-Path $SdkRoot 'build-tools\35.0.0\dexdump.exe'),
    (Join-Path $SdkRoot 'platforms\android-35\android.jar'),
    (Join-Path $SdkRoot 'platform-tools\adb.exe')
)
$missing = @($expectedTools | Where-Object { !(Test-Path -LiteralPath $_) })
if ($missing.Count -eq 0) {
    Write-Host "Toolchain already provisioned at: $SdkRoot"
    Write-Host 'Nothing to do. (Delete the folder or pass another -SdkRoot to reprovision.)'
    exit 0
}

$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$setupLog = Join-Path $logDir 'setup-toolchain.log'
$script:SetupLog = $setupLog
[System.IO.File]::WriteAllText($setupLog, '', $script:Utf8NoBom)

function Say {
    param([AllowEmptyString()][string]$Text = '')
    Write-Host $Text
    Add-LogLine -LogPath $script:SetupLog -Text $Text
}

Say '======================================================================'
Say ' Android SDK toolchain provisioning for packaging\android'
Say '======================================================================'
Say ('Target SDK root : ' + $SdkRoot)
Say ('JDK             : ' + $p.Jdk)
Say ('curl            : ' + $curl)
Say ('7-Zip           : ' + $sevenZip)
Say ''

# ---------------------------------------------------------------------------
# 1. commandlinetools zip (download only if the local copy is missing/short)
# ---------------------------------------------------------------------------
$expectedSize = 143040480L
$expectedSha = '98b565cb657b012dae6794cefc0f66ae1efb4690c699b78a614b4a6a3505b003'
if ([string]::IsNullOrWhiteSpace($ToolsZip)) {
    $ToolsZip = Join-Path $root 'toolcache\downloads\commandlinetools-win-13114758_latest.zip'
} elseif (![System.IO.Path]::IsPathRooted($ToolsZip)) {
    $ToolsZip = Join-Path (Get-Location).Path $ToolsZip
}
$ToolsZip = [System.IO.Path]::GetFullPath($ToolsZip)
$zipDir = Split-Path -Parent $ToolsZip
New-Item -ItemType Directory -Force -Path $zipDir | Out-Null

function Test-ToolsZip {
    if (!(Test-Path -LiteralPath $ToolsZip)) { return $false }
    if ((Get-Item -LiteralPath $ToolsZip).Length -ne $expectedSize) { return $false }
    $h = Get-Sha256File -Path $ToolsZip
    return ($h -eq $expectedSha)
}

function Invoke-ChunkedDownload {
    param(
        [string]$Url,
        [string]$OutFile,
        [long]$ExpectedLength,
        [long]$ChunkBytes = 16777216,
        [int]$Attempts = 10
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        for ($attempt = 1; $attempt -le $Attempts; $attempt++) {
            $have = 0L
            if (Test-Path -LiteralPath $OutFile) { $have = (Get-Item -LiteralPath $OutFile).Length }
            if ($have -ge $ExpectedLength) { return $true }
            $start = $have
            $end = [Math]::Min($start + $ChunkBytes - 1, $ExpectedLength - 1)
            $want = $end - $start + 1
            $part = "$OutFile.part"
            if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
            Write-Host ("  [{0}] attempt {1}/{2}: bytes {3}-{4} of {5}" -f (Get-Date -Format 'HH:mm:ss'), $attempt, $Attempts, $start, $end, $ExpectedLength)
            & $curl --ssl-no-revoke -L -sS --connect-timeout 30 --max-time 240 -r "$start-$end" -o $part $Url 2>$null
            $got = 0L
            if (Test-Path -LiteralPath $part) { $got = (Get-Item -LiteralPath $part).Length }
            if ($got -eq $want) {
                $fs = [System.IO.File]::Open($OutFile, 'Append', 'Write')
                try {
                    $bytes = [System.IO.File]::ReadAllBytes($part)
                    $fs.Write($bytes, 0, $bytes.Length)
                } finally { $fs.Close() }
                Remove-Item -LiteralPath $part -Force
            } else {
                Write-Host ("  chunk failed (got {0} of {1} bytes); retrying..." -f $got, $want)
                Start-Sleep -Seconds 2
            }
        }
        if (Test-Path -LiteralPath $OutFile) { return ((Get-Item -LiteralPath $OutFile).Length -ge $ExpectedLength) }
        return $false
    } finally {
        $ErrorActionPreference = $prev
    }
}

if (!(Test-ToolsZip)) {
    if (Test-Path -LiteralPath $ToolsZip) { Remove-Item -LiteralPath $ToolsZip -Force }
    Say '[1/4] Downloading commandlinetools-win-13114758_latest.zip (143,040,480 bytes)'
    $urls = @(
        'https://mirrors.cloud.tencent.com/AndroidSDK/commandlinetools-win-13114758_latest.zip',
        'https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip'
    )
    $ok = $false
    foreach ($u in $urls) {
        Say ("      trying: $u")
        if (Invoke-ChunkedDownload -Url $u -OutFile $ToolsZip -ExpectedLength $expectedSize) {
            if ((Get-FileHash -LiteralPath $ToolsZip -Algorithm SHA256).Hash.ToLowerInvariant() -eq $expectedSha) {
                $ok = $true
                break
            }
            Say '      download SHA-256 mismatch; discarding and trying next URL'
            Remove-Item -LiteralPath $ToolsZip -Force
        } else {
            Say '      download incomplete; trying next URL'
        }
    }
    if (!$ok -or !(Test-ToolsZip)) {
        throw "Could not download a valid commandlinetools zip to $ToolsZip. Download it manually (URL above) and re-run with -ToolsZip <path>."
    }
} else {
    Say ('[1/4] Reusing verified tools zip: ' + $ToolsZip)
}
$zipHash = Get-Sha256File -Path $ToolsZip
Say ("      size={0} sha256={1}" -f (Get-Item -LiteralPath $ToolsZip).Length, $zipHash)
Say ''

# ---------------------------------------------------------------------------
# 2. Extract cmdline-tools to <SdkRoot>\cmdline-tools\latest
# ---------------------------------------------------------------------------
Say '[2/4] Extracting cmdline-tools'
$extractDir = Join-Path $SdkRoot 'cmdline-tools-extract'
if (Test-Path -LiteralPath $extractDir) { Remove-Item -LiteralPath $extractDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $SdkRoot, $extractDir | Out-Null
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $extractOut = & $sevenZip x $ToolsZip "-o$extractDir" -y 2>&1 | ForEach-Object { [string]$_ }
    $extractCode = $LASTEXITCODE
} finally { $ErrorActionPreference = $prev }
Add-LogLine -LogPath $setupLog -Text (($extractOut -join "`n") + "`n")
if ($extractCode -ne 0) { throw "7-Zip extraction failed with exit code $extractCode (see $setupLog)" }
$extractedRoot = Join-Path $extractDir 'cmdline-tools'
if (!(Test-Path -LiteralPath (Join-Path $extractedRoot 'bin\sdkmanager.bat'))) {
    throw "Unexpected commandlinetools zip layout: $extractedRoot\bin\sdkmanager.bat not found"
}
$latest = Join-Path $SdkRoot 'cmdline-tools\latest'
if (Test-Path -LiteralPath $latest) { Remove-Item -LiteralPath $latest -Recurse -Force }
New-Item -ItemType Directory -Force -Path $latest | Out-Null
Get-ChildItem -LiteralPath $extractedRoot | ForEach-Object {
    Move-Item -LiteralPath $_.FullName -Destination $latest -Force
}
Remove-Item -LiteralPath $extractDir -Recurse -Force
$sm = Join-Path $latest 'bin\sdkmanager.bat'
if (!(Test-Path -LiteralPath $sm)) { throw "sdkmanager not found after extraction: $sm" }
Say ("      sdkmanager: $sm")
Say ''

# ---------------------------------------------------------------------------
# 3. Accept licenses (non-interactive) and install the three SDK packages
# ---------------------------------------------------------------------------
Say '[3/4] Accepting SDK licenses'
$answers = (1..80 | ForEach-Object { 'y' }) -join "`n"
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $licOut = $answers | & $sm --sdk_root=$SdkRoot --licenses 2>&1 | ForEach-Object { [string]$_ }
    $licCode = $LASTEXITCODE
} finally { $ErrorActionPreference = $prev }
Add-LogLine -LogPath $setupLog -Text (($licOut -join "`n") + "`n")
if ($licCode -ne 0) { throw "sdkmanager --licenses failed with exit code $licCode (see $setupLog)" }
Say '      licenses accepted'
Say ''

Say '[4/4] Installing platform-tools, platforms;android-35, build-tools;35.0.0'
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $installOut = & $sm --sdk_root=$SdkRoot 'platform-tools' 'platforms;android-35' 'build-tools;35.0.0' 2>&1 | ForEach-Object { [string]$_ }
    $installCode = $LASTEXITCODE
} finally { $ErrorActionPreference = $prev }
Add-LogLine -LogPath $setupLog -Text (($installOut -join "`n") + "`n")
$installOut | Select-Object -Last 6 | ForEach-Object { Write-Host $_ }
if ($installCode -ne 0) { throw "sdkmanager install failed with exit code $installCode (see $setupLog)" }

$missing = @($expectedTools | Where-Object { !(Test-Path -LiteralPath $_) })
if ($missing.Count -gt 0) {
    throw ("Toolchain installation incomplete; missing: " + ($missing -join ', '))
}
Say ''
Say 'SDK toolchain provisioning OK'
Say ("  SDK root: $SdkRoot")
Say ("  aapt2   : $((Get-Item -LiteralPath (Join-Path $SdkRoot 'build-tools\35.0.0\aapt2.exe')).Length) bytes")
Say ("  android.jar: $((Get-Item -LiteralPath (Join-Path $SdkRoot 'platforms\android-35\android.jar')).Length) bytes")
