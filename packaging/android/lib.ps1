# Shared helpers for the Android packaging scripts (build.ps1 / verify.ps1).
# Dot-source from a script whose $PSScriptRoot is packaging\android:
#   . (Join-Path $PSScriptRoot 'lib.ps1')

$script:Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# The desktop page in the workspace root is named by the user (e.g. （电脑版）椎普：穿云越谷v1.2.html). Follow that
# name so a rename never leaves a stale copy; with no page yet, fall back to the default name.
function Resolve-WorkspaceHtml {
    param([string]$Workspace)
    $pages = @(Get-ChildItem -LiteralPath $Workspace -Filter '*.html' -File -ErrorAction SilentlyContinue)
    $named = @($pages | Where-Object { $_.Name.StartsWith('（电脑版）') })
    if ($named.Count -eq 1) { return $named[0].FullName }
    if ($pages.Count -eq 1) { return $pages[0].FullName }
    return (Join-Path $Workspace '椎普穿云越谷.html')
}

function Get-AndroidPaths {
    param(
        [Parameter(Mandatory = $true)][string]$Root,
        [string]$JdkPath = ''
    )

    $Root = [System.IO.Path]::GetFullPath($Root)
    $sdk = Join-Path $Root 'toolcache\sdk'
    $bt = Join-Path $sdk 'build-tools\35.0.0'

    $jdk = $JdkPath
    if ([string]::IsNullOrWhiteSpace($jdk)) { $jdk = $env:JAVA_HOME }
    if ([string]::IsNullOrWhiteSpace($jdk) -or !(Test-Path -LiteralPath (Join-Path $jdk 'bin\javac.exe'))) {
        $jdk = ''
        $candidates = @(
            'C:\Program Files\Eclipse Adoptium\jdk-25.0.4.7-hotspot'
        )
        if ($env:ProgramFiles) {
            $candidates += (Join-Path $env:ProgramFiles 'Eclipse Adoptium\jdk-25.0.4.7-hotspot')
        }
        foreach ($c in $candidates) {
            if (Test-Path -LiteralPath (Join-Path $c 'bin\javac.exe')) { $jdk = $c; break }
        }
        if ([string]::IsNullOrWhiteSpace($jdk) -and $env:ProgramFiles) {
            $adoptium = Join-Path $env:ProgramFiles 'Eclipse Adoptium'
            if (Test-Path -LiteralPath $adoptium) {
                $d = Get-ChildItem -LiteralPath $adoptium -Directory -ErrorAction SilentlyContinue |
                    Where-Object { $_.Name -like 'jdk-*' } | Sort-Object Name -Descending | Select-Object -First 1
                if ($d) { $jdk = $d.FullName }
            }
        }
    }
    if ([string]::IsNullOrWhiteSpace($jdk) -or !(Test-Path -LiteralPath (Join-Path $jdk 'bin\javac.exe'))) {
        throw 'JDK (with javac) not found. Set JAVA_HOME or pass -JdkPath, e.g. C:\Program Files\Eclipse Adoptium\jdk-25.0.4.7-hotspot.'
    }

    $workspace = Split-Path -Parent (Split-Path -Parent $Root)
    $appMain = Join-Path $Root 'app\src\main'

    return [pscustomobject]@{
        Root         = $Root
        Workspace    = $workspace
        DefaultHtml  = (Resolve-WorkspaceHtml $workspace)
        Sdk          = $sdk
        BuildTools   = $bt
        Jdk          = $jdk
        Javac        = Join-Path $jdk 'bin\javac.exe'
        Jar          = Join-Path $jdk 'bin\jar.exe'
        Aapt2        = Join-Path $bt 'aapt2.exe'
        ApkSigner    = Join-Path $bt 'apksigner.bat'
        D8           = Join-Path $bt 'd8.bat'
        ZipAlign     = Join-Path $bt 'zipalign.exe'
        DexDump      = Join-Path $bt 'dexdump.exe'
        AndroidJar   = Join-Path $sdk 'platforms\android-35\android.jar'
        SevenZip     = 'C:\Program Files\7-Zip\7z.exe'
        AppMain      = $appMain
        ResDir       = Join-Path $appMain 'res'
        AssetsDir    = Join-Path $appMain 'assets'
        AssetHtml    = Join-Path $appMain 'assets\www\index.html'
        OverlayAsset = Join-Path $appMain 'assets\www\android-overlay.js'
        Manifest     = Join-Path $appMain 'AndroidManifest.xml'
        MainActivity = Join-Path $appMain 'java\com\zhuipu\crossing\MainActivity.java'
        BuildDir     = Join-Path $Root 'build'
        OutDir       = Join-Path $Root 'out'
        LogsDir      = Join-Path $Root 'logs'
        KeystoreDir  = Join-Path $Root 'keystore'
        SigningProps = Join-Path $Root 'keystore\signing.properties'
        FinalApk     = Join-Path $Root 'out\椎普穿云越谷.apk'
        AsciiApk     = Join-Path $Root 'out\zhuipu-crossing-v1.0.0.apk'
        VerifyReport = Join-Path $Root 'out\verify-report.txt'
        BuildLog     = Join-Path $Root 'logs\build.log'
    }
}

function Write-Utf8NoBom {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [AllowEmptyString()][string]$Text = ''
    )
    $dir = Split-Path -Parent $Path
    if ($dir -and !(Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    [System.IO.File]::WriteAllText($Path, $Text, $script:Utf8NoBom)
}

function Add-LogLine {
    param(
        [Parameter(Mandatory = $true)][string]$LogPath,
        [AllowEmptyString()][string]$Text = ''
    )
    $dir = Split-Path -Parent $LogPath
    if ($dir -and !(Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    [System.IO.File]::AppendAllText($LogPath, $Text + [Environment]::NewLine, $script:Utf8NoBom)
}

function Get-Sha256File {
    param([Parameter(Mandatory = $true)][string]$Path)
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-Sha256Bytes {
    param([Parameter(Mandatory = $true)][byte[]]$Bytes)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $hash = $sha.ComputeHash($Bytes)
        return ([System.BitConverter]::ToString($hash) -replace '-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

# Runs a native tool, captures stdout+stderr, optionally logs the output and
# throws when the exit code is non-zero. Works around Windows PowerShell 5.1's
# habit of turning native stderr into terminating errors under EAP=Stop.
function Invoke-Native {
    param(
        [Parameter(Mandatory = $true)][string]$Exe,
        [string[]]$Arguments = @(),
        [string]$Label = '',
        [string]$LogPath = '',
        [switch]$Quiet
    )

    if ($Label) { Write-Host "==> $Label" }
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $out = @()
    $code = 1
    try {
        $out = & $Exe @Arguments 2>&1 | ForEach-Object { [string]$_ }
        $code = $LASTEXITCODE
        if ($null -eq $code) { $code = 0 }
    } catch {
        $out = @("$_")
        $code = 1
    } finally {
        $ErrorActionPreference = $prev
    }
    if ($null -eq $out) { $out = @() }
    $out = @($out)
    if ($LogPath) {
        Write-Utf8NoBom -Path $LogPath -Text (($out -join [Environment]::NewLine) + [Environment]::NewLine)
    }
    if (!$Quiet) {
        foreach ($line in $out) { Write-Host $line }
    }
    if ($code -ne 0) {
        $name = $Exe
        if ($Label) { $name = $Label }
        throw ("{0} failed with exit code {1}. See log: {2}" -f $name, $code, $LogPath)
    }
    return $out
}

function Read-KeyValueFile {
    param([Parameter(Mandatory = $true)][string]$Path)
    $h = @{}
    foreach ($line in (Get-Content -LiteralPath $Path -Encoding UTF8)) {
        $t = $line.Trim()
        if ($t.Length -eq 0 -or $t.StartsWith('#')) { continue }
        $i = $t.IndexOf('=')
        if ($i -gt 0) {
            $h[$t.Substring(0, $i).Trim()] = $t.Substring($i + 1).Trim()
        }
    }
    return $h
}
