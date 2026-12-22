<#
.SYNOPSIS
One-command build of the signed "椎普穿云越谷" Android APK.

.DESCRIPTION
1. Copies the current workspace root HTML (or -HtmlPath) to
   app\src\main\assets\www\index.html and verifies the SHA-256.
2. Compiles resources (aapt2), MainActivity (javac), and dexes (d8).
3. Adds assets + classes.dex with `jar` so the APK entry names use forward
   slashes (aapt2 -A on Windows emits backslash asset entries, which Android's
   AssetManager cannot load as file:///android_asset/www/index.html).
4. zipaligns, signs with apksigner (v1 + v2 + v3), copies the APK to out\ and
   runs verify.ps1 (unless -SkipVerify).

The build is non-interactive and can be re-run after the game HTML changes.

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\build.ps1

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\build.ps1 -HtmlPath "C:\path\to\game.html"
#>
[CmdletBinding()]
param(
    [string]$HtmlPath = '',
    [string]$JdkPath = '',
    [switch]$SkipVerify
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

. (Join-Path $PSScriptRoot 'lib.ps1')
$p = Get-AndroidPaths -Root $PSScriptRoot -JdkPath $JdkPath
$env:JAVA_HOME = $p.Jdk
$env:Path = (Join-Path $p.Jdk 'bin') + ';' + $env:Path

$log = $p.BuildLog
if (Test-Path -LiteralPath $log) { Remove-Item -LiteralPath $log -Force }

function Say {
    param([AllowEmptyString()][string]$Text = '')
    Write-Host $Text
    Add-LogLine -LogPath $log -Text $Text
}

Say '======================================================================'
Say ' 椎普穿云越谷 (Zhuipu Crossing) - Android APK build'
Say '======================================================================'
Say ('Started : ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'))
Say ('Project : ' + $p.Root)
Say ('JDK     : ' + $p.Jdk)
Say ('SDK     : ' + $p.Sdk)
Say ''

# ---------------------------------------------------------------------------
# Locate source HTML
# ---------------------------------------------------------------------------
if ([string]::IsNullOrWhiteSpace($HtmlPath)) {
    $HtmlPath = $p.DefaultHtml
} elseif (![System.IO.Path]::IsPathRooted($HtmlPath)) {
    $HtmlPath = Join-Path (Get-Location).Path $HtmlPath
}
$HtmlPath = [System.IO.Path]::GetFullPath($HtmlPath)
if (!(Test-Path -LiteralPath $HtmlPath -PathType Leaf)) {
    throw "HTML source not found: $HtmlPath. Pass -HtmlPath explicitly or keep the game HTML at the workspace root."
}

# ---------------------------------------------------------------------------
# Pre-flight: tools, keystore and signing configuration
# ---------------------------------------------------------------------------
$tools = [ordered]@{
    'aapt2'      = $p.Aapt2
    'apksigner'  = $p.ApkSigner
    'd8'         = $p.D8
    'zipalign'   = $p.ZipAlign
    'dexdump'    = $p.DexDump
    'android.jar' = $p.AndroidJar
    'javac'      = $p.Javac
    'jar'        = $p.Jar
}
foreach ($name in $tools.Keys) {
    if (!(Test-Path -LiteralPath $tools[$name])) {
        throw ("Missing {0}: {1}. Run setup-toolchain.ps1 or see README.md for the expected toolcache." -f $name, $tools[$name])
    }
}
if (!(Test-Path -LiteralPath $p.SigningProps)) { throw "Missing signing config: $($p.SigningProps)" }
$props = Read-KeyValueFile -Path $p.SigningProps
foreach ($k in @('storeFile', 'storeType', 'keyAlias', 'storePassword', 'keyPassword')) {
    if (!($props.ContainsKey($k)) -or [string]::IsNullOrWhiteSpace([string]$props[$k])) {
        throw "signing.properties is missing key: $k"
    }
}
$storePath = [string]$props['storeFile']
if (![System.IO.Path]::IsPathRooted($storePath)) { $storePath = Join-Path $p.KeystoreDir $storePath }
$storePath = [System.IO.Path]::GetFullPath($storePath)
if (!(Test-Path -LiteralPath $storePath)) { throw "Keystore not found: $storePath" }

# ---------------------------------------------------------------------------
# Clean intermediates and stale outputs
# ---------------------------------------------------------------------------
New-Item -ItemType Directory -Force -Path $p.OutDir, $p.LogsDir | Out-Null
foreach ($stale in @($p.FinalApk, $p.AsciiApk, (Join-Path $p.OutDir 'SHA256SUMS.txt'), $p.VerifyReport)) {
    if (Test-Path -LiteralPath $stale) { Remove-Item -LiteralPath $stale -Force }
}
if (Test-Path -LiteralPath $p.BuildDir) {
    Remove-Item -LiteralPath $p.BuildDir -Recurse -Force
}
$genDir = Join-Path $p.BuildDir 'gen'
$classesDir = Join-Path $p.BuildDir 'classes'
$dexDir = Join-Path $p.BuildDir 'dex'
New-Item -ItemType Directory -Force -Path $genDir, $classesDir, $dexDir | Out-Null

# ---------------------------------------------------------------------------
# 1. Refresh the HTML asset from the live source HTML and verify byte identity
# ---------------------------------------------------------------------------
$srcItem = Get-Item -LiteralPath $HtmlPath
if ($srcItem.Length -le 0) { throw "HTML source is empty: $HtmlPath" }
$srcHash = Get-Sha256File -Path $HtmlPath
$assetDir = Split-Path -Parent $p.AssetHtml
New-Item -ItemType Directory -Force -Path $assetDir | Out-Null
$samePath = ([System.IO.Path]::GetFullPath($HtmlPath) -eq [System.IO.Path]::GetFullPath($p.AssetHtml))
if (!$samePath) {
    [System.IO.File]::Copy($HtmlPath, $p.AssetHtml, $true)
}
$assetHash = Get-Sha256File -Path $p.AssetHtml
$assetItem = Get-Item -LiteralPath $p.AssetHtml
if ($assetHash -ne $srcHash -or $assetItem.Length -ne $srcItem.Length) {
    throw ("HTML asset refresh verification FAILED: source={0}/{1} asset={2}/{3}" -f $srcItem.Length, $srcHash, $assetItem.Length, $assetHash)
}
Say '[1/8] HTML refreshed and verified'
Say ("      source : $HtmlPath")
Say ("      asset  : $($p.AssetHtml)")
Say ("      size   : {0} bytes" -f $assetItem.Length)
Say ("      sha256 : $assetHash")
Say ''

# ---------------------------------------------------------------------------
# 2. aapt2 compile + link (resources only; assets are merged later with jar)
# ---------------------------------------------------------------------------
$resZip = Join-Path $p.BuildDir 'resources.zip'
Invoke-Native -Exe $p.Aapt2 -Arguments @('compile', '--dir', $p.ResDir, '--no-crunch', '-o', $resZip) `
    -Label '[2/8] aapt2 compile resources' -LogPath (Join-Path $p.LogsDir '01-aapt2-compile.log') | Out-Null

$unsignedApk = Join-Path $p.BuildDir 'zhuipu-crossing-unsigned.apk'
Invoke-Native -Exe $p.Aapt2 -Arguments @(
    'link', '-o', $unsignedApk, '-I', $p.AndroidJar,
    '--manifest', $p.Manifest, '-R', $resZip,
    '--java', $genDir, '--auto-add-overlay'
) -Label '[3/8] aapt2 link resources + manifest' -LogPath (Join-Path $p.LogsDir '02-aapt2-link.log') | Out-Null
if (!(Test-Path -LiteralPath $unsignedApk)) { throw 'aapt2 link did not produce the unsigned APK' }
Say ''

# ---------------------------------------------------------------------------
# 3. javac -> Java 8 bytecode
# ---------------------------------------------------------------------------
$genJava = @(Get-ChildItem -LiteralPath $genDir -Recurse -Filter '*.java' | ForEach-Object { $_.FullName })
$javacArgs = @(
    '--release', '8', '-encoding', 'UTF-8', '-proc:none', '-Xlint:-options', '-nowarn',
    '-classpath', $p.AndroidJar, '-d', $classesDir, $p.MainActivity
) + $genJava
Invoke-Native -Exe $p.Javac -Arguments $javacArgs -Label '[4/8] javac MainActivity + R.java (Java 8 bytecode)' -LogPath (Join-Path $p.LogsDir '03-javac.log') | Out-Null

# ---------------------------------------------------------------------------
# 4. d8 -> classes.dex
# ---------------------------------------------------------------------------
$classFiles = @(Get-ChildItem -LiteralPath $classesDir -Recurse -Filter '*.class' | ForEach-Object { $_.FullName })
if ($classFiles.Count -eq 0) { throw 'javac produced no .class files' }
$d8Args = @('--release', '--min-api', '24', '--lib', $p.AndroidJar, '--output', $dexDir) + $classFiles
Invoke-Native -Exe $p.D8 -Arguments $d8Args -Label '[5/8] d8 dexing (min-api 24)' -LogPath (Join-Path $p.LogsDir '04-d8.log') | Out-Null
if (!(Test-Path -LiteralPath (Join-Path $dexDir 'classes.dex'))) { throw 'd8 did not produce classes.dex' }
Say ''

# ---------------------------------------------------------------------------
# 5. Merge assets/ and classes.dex with `jar` (forward-slash ZIP entries).
#    Do NOT use aapt2 -A here: on Windows aapt2 35.0.0 writes backslash entry
#    names (assets\www\index.html) which Android's AssetManager cannot open.
# ---------------------------------------------------------------------------
Invoke-Native -Exe $p.Jar -Arguments @(
    '--update', '--file', $unsignedApk,
    '-C', $p.AppMain, 'assets',
    '-C', $dexDir, 'classes.dex'
) -Label '[6/8] jar: add assets/www + classes.dex (forward-slash entries)' -LogPath (Join-Path $p.LogsDir '05-jar-assets-dex.log') | Out-Null

# Immediate structural guard against the aapt2 -A path-separator trap.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($unsignedApk)
try {
    $names = @($zip.Entries | ForEach-Object { $_.FullName })
    $badNames = @($names | Where-Object { $_.Contains('\') })
    if ($badNames.Count -gt 0) { throw ("APK contains backslash-separated entries: " + ($badNames -join ', ')) }
    $idx = $zip.GetEntry('assets/www/index.html')
    if ($null -eq $idx) { throw 'assets/www/index.html not found in APK under its forward-slash name' }
    if ($idx.Length -ne $assetItem.Length) { throw ("APK asset length mismatch: {0} vs {1}" -f $idx.Length, $assetItem.Length) }
    $dexEntry = $zip.GetEntry('classes.dex')
    if ($null -eq $dexEntry -or $dexEntry.Length -le 0) { throw 'classes.dex is missing from the APK' }
    $arsc = $zip.GetEntry('resources.arsc')
    if ($null -eq $arsc) { throw 'resources.arsc is missing from the APK' }
    if ($arsc.CompressedLength -ne $arsc.Length) { throw 'resources.arsc must be stored uncompressed for targetSdk 30+' }
    Say ("[6/8] merge check: assets/www/index.html present ({0} bytes), classes.dex present ({1} bytes)" -f $idx.Length, $dexEntry.Length)
} finally {
    $zip.Dispose()
}
Say ''

# ---------------------------------------------------------------------------
# 6. zipalign
# ---------------------------------------------------------------------------
$alignedApk = Join-Path $p.BuildDir 'zhuipu-crossing-aligned.apk'
Invoke-Native -Exe $p.ZipAlign -Arguments @('-f', '-v', '4', $unsignedApk, $alignedApk) `
    -Label '[7/8] zipalign -f -v 4' -LogPath (Join-Path $p.LogsDir '06-zipalign.log') -Quiet
if (!(Test-Path -LiteralPath $alignedApk)) { throw 'zipalign did not produce the aligned APK' }
Add-LogLine -LogPath $log -Text '      zipalign OK (4-byte aligned)'
Write-Host '      zipalign OK (4-byte aligned)'

# ---------------------------------------------------------------------------
# 7. Sign (v1 + v2 + v3) and install into out\
# ---------------------------------------------------------------------------
$signedApk = Join-Path $p.BuildDir 'zhuipu-crossing-signed.apk'
$signArgs = @(
    'sign',
    '--ks', $storePath,
    '--ks-type', [string]$props['storeType'],
    '--ks-key-alias', [string]$props['keyAlias'],
    '--ks-pass', ('pass:' + [string]$props['storePassword']),
    '--key-pass', ('pass:' + [string]$props['keyPassword']),
    '--v1-signing-enabled', 'true',
    '--v2-signing-enabled', 'true',
    '--v3-signing-enabled', 'true',
    '--v4-signing-enabled', 'false',
    '--out', $signedApk,
    $alignedApk
)
Invoke-Native -Exe $p.ApkSigner -Arguments $signArgs -Label '[7/8] apksigner sign (v1 + v2 + v3)' -LogPath (Join-Path $p.LogsDir '07-apksigner.log') | Out-Null
if (!(Test-Path -LiteralPath $signedApk)) { throw 'apksigner did not produce the signed APK' }

Copy-Item -LiteralPath $signedApk -Destination $p.FinalApk -Force
Copy-Item -LiteralPath $signedApk -Destination $p.AsciiApk -Force
$finalItem = Get-Item -LiteralPath $p.FinalApk
$finalHash = Get-Sha256File -Path $p.FinalApk
$asciiHash = Get-Sha256File -Path $p.AsciiApk
if ($finalHash -ne $asciiHash) { throw 'Primary and ASCII APK copies differ' }

$sumsText = @(
    "$finalHash  椎普穿云越谷.apk",
    "$finalHash  zhuipu-crossing-v1.0.0.apk"
) -join "`n"
Write-Utf8NoBom -Path (Join-Path $p.OutDir 'SHA256SUMS.txt') -Text ($sumsText + "`n")

Say ''
Say '[8/8] Signed APK written to out\'
Say ("      primary : $($p.FinalApk)")
Say ("      alias   : $($p.AsciiApk)")
Say ("      size    : {0} bytes ({1} MiB)" -f $finalItem.Length, [math]::Round($finalItem.Length / 1MB, 2))
Say ("      sha256  : $finalHash")
Say ''

# ---------------------------------------------------------------------------
# 8. Static verification (apksigner / aapt2 / zipalign / asset hash / dex ...)
# ---------------------------------------------------------------------------
if (!$SkipVerify) {
    & (Join-Path $PSScriptRoot 'verify.ps1') -ApkPath $p.FinalApk -HtmlPath $HtmlPath -JdkPath $p.Jdk -ReportPath $p.VerifyReport
    if ($LASTEXITCODE -ne 0) { throw "verify.ps1 failed with exit code $LASTEXITCODE" }
}

Say ''
Say '======================================================================'
Say ' BUILD OK'
Say '======================================================================'
Say ("Finished : " + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'))
Say ("APK      : " + $p.FinalApk)
Say ("Size     : {0} bytes ({1} MiB)" -f $finalItem.Length, [math]::Round($finalItem.Length / 1MB, 2))
Say ("SHA-256  : " + $finalHash)
Say ("HTML     : " + $HtmlPath)
Say ("HTML SHA : " + $srcHash)
if (!$SkipVerify) { Say ("Report   : " + $p.VerifyReport) }
