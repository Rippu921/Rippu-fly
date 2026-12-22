<#
.SYNOPSIS
Static verification of the signed "椎普穿云越谷" Android APK.

.DESCRIPTION
Runs the Android build-tools checks that are possible without a device/emulator:
  * apksigner verify (v2/v3; v1 via --min-sdk-version 21)
  * aapt2 dump badging / permissions / xmltree
  * zipalign -c -v 4
  * 7-Zip archive test
  * APK ZIP contents, resources.arsc storage, classes.dex + dexdump
  * assets/www/index.html byte-for-byte hash/size comparison with the source HTML
Writes a report (default out\verify-report.txt) and throws on any failed check.

.EXAMPLE
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\verify.ps1
#>
[CmdletBinding()]
param(
    [string]$ApkPath = '',
    [string]$HtmlPath = '',
    [string]$JdkPath = '',
    [string]$ReportPath = ''
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

. (Join-Path $PSScriptRoot 'lib.ps1')
$paths = Get-AndroidPaths -Root $PSScriptRoot -JdkPath $JdkPath
$env:JAVA_HOME = $paths.Jdk

if ([string]::IsNullOrWhiteSpace($ApkPath)) { $ApkPath = $paths.FinalApk }
elseif (![System.IO.Path]::IsPathRooted($ApkPath)) { $ApkPath = Join-Path (Get-Location).Path $ApkPath }
$ApkPath = [System.IO.Path]::GetFullPath($ApkPath)

if ([string]::IsNullOrWhiteSpace($HtmlPath)) { $HtmlPath = $paths.DefaultHtml }
elseif (![System.IO.Path]::IsPathRooted($HtmlPath)) { $HtmlPath = Join-Path (Get-Location).Path $HtmlPath }
$HtmlPath = [System.IO.Path]::GetFullPath($HtmlPath)

if ([string]::IsNullOrWhiteSpace($ReportPath)) { $ReportPath = $paths.VerifyReport }
$ReportPath = [System.IO.Path]::GetFullPath($ReportPath)

if (!(Test-Path -LiteralPath $ApkPath -PathType Leaf)) {
    throw "APK not found: $ApkPath"
}
New-Item -ItemType Directory -Force -Path $paths.LogsDir, (Join-Path $paths.BuildDir 'verify') | Out-Null

$script:ReportLines = New-Object System.Collections.ArrayList
$script:FailCount = 0
$script:CheckCount = 0

function Add-Report {
    param([AllowEmptyString()][string]$Text = '')
    [void]$script:ReportLines.Add($Text)
}

function Add-Section {
    param([string]$Title)
    Add-Report ''
    Add-Report ('== ' + $Title + ' ==')
}

function Add-Check {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [bool]$Ok,
        [string]$Detail = ''
    )
    $script:CheckCount++
    if ($Ok) { $tag = 'PASS' } else { $tag = 'FAIL'; $script:FailCount++ }
    $line = "[$tag] $Name"
    if ($Detail) { $line += " -- $Detail" }
    Add-Report $line
    Write-Host $line
}

Add-Report '椎普穿云越谷 (Zhuipu Crossing) - Android APK static verification report'
Add-Report ('Generated : ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'))
Add-Report ('APK       : ' + $ApkPath)
Add-Report ('Source HTML: ' + $HtmlPath)

$apkHash = ''
$htmlHash = ''
$htmlLen = 0

try {
    Add-Section '1. ARTIFACT'
    $apkItem = Get-Item -LiteralPath $ApkPath
    $apkHash = Get-Sha256File -Path $ApkPath
    Add-Report ("Path    : $ApkPath")
    Add-Report ("Size    : {0} bytes ({1} MiB)" -f $apkItem.Length, [math]::Round($apkItem.Length / 1MB, 2))
    Add-Report ("SHA-256 : $apkHash")
    Add-Check 'APK exists and is non-trivial (> 1 MiB)' ($apkItem.Length -gt 1MB) ("$($apkItem.Length) bytes")

    $asciiApk = $paths.AsciiApk
    if ((Test-Path -LiteralPath $asciiApk) -and ($asciiApk -ne $ApkPath)) {
        $asciiHash = Get-Sha256File -Path $asciiApk
        Add-Report ("ASCII alias: $asciiApk")
        Add-Report ("  size={0} sha256={1}" -f (Get-Item -LiteralPath $asciiApk).Length, $asciiHash)
        Add-Check 'ASCII alias APK is byte-identical to the primary APK' ($asciiHash -eq $apkHash)
    }

    $htmlExists = Test-Path -LiteralPath $HtmlPath -PathType Leaf
    Add-Check 'Source HTML exists (comparison baseline)' $htmlExists $HtmlPath
    if ($htmlExists) {
        $htmlItem = Get-Item -LiteralPath $HtmlPath
        $htmlLen = $htmlItem.Length
        $htmlHash = Get-Sha256File -Path $HtmlPath
        Add-Report ("Source HTML: {0} bytes, sha256={1}" -f $htmlLen, $htmlHash)
    }

    Add-Section '2. ZIP CONTENTS AND ASSET INTEGRITY'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zipNames = @()
    $dexBytes = $null
    $indexBytes = $null

    $zip = [System.IO.Compression.ZipFile]::OpenRead($ApkPath)
    try {
        $zipNames = @($zip.Entries | ForEach-Object { $_.FullName })
        Add-Report ("Entry count: $($zipNames.Count)")
        $badNames = @($zipNames | Where-Object { $_.Contains('\') })
        Add-Check 'All ZIP entry names use forward slashes' ($badNames.Count -eq 0) ("bad names: " + ($badNames -join ', '))

        foreach ($required in @('AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/www/index.html', 'assets/www/android-overlay.js')) {
            $e = $zip.GetEntry($required)
            Add-Check "APK contains $required" ($e -ne $null) $(if ($e -ne $null) { "$($e.Length) bytes" } else { '' })
        }

        $v1Files = @($zipNames | Where-Object { $_ -like 'META-INF/*' })
        Add-Check 'v1 JAR signature artifacts present (META-INF/MANIFEST.MF, *.SF, *.RSA)' ($v1Files.Count -ge 3) (($v1Files | Sort-Object) -join ', ')

        $eIndex = $zip.GetEntry('assets/www/index.html')
        if ($eIndex -ne $null) {
            $ms = New-Object System.IO.MemoryStream
            $st = $eIndex.Open()
            try { $st.CopyTo($ms) } finally { $st.Dispose() }
            $indexBytes = $ms.ToArray()
            $idxHash = Get-Sha256Bytes -Bytes $indexBytes
            Add-Report ("assets/www/index.html in APK: {0} bytes, sha256={1}" -f $indexBytes.Length, $idxHash)
            Add-Check 'APK asset size equals source HTML size' ($indexBytes.Length -eq $htmlLen) ("apk=$($indexBytes.Length) source=$htmlLen")
            Add-Check 'APK asset SHA-256 equals current source HTML SHA-256' ($idxHash -eq $htmlHash) ("apk=$idxHash source=$htmlHash")
        }

        if (Test-Path -LiteralPath $paths.AssetHtml) {
            $assetCopyHash = Get-Sha256File -Path $paths.AssetHtml
            Add-Check 'Project asset copy app/src/main/assets/www/index.html matches source HTML' ($assetCopyHash -eq $htmlHash) ("$assetCopyHash")
        } else {
            Add-Check 'Project asset copy exists at app/src/main/assets/www/index.html' $false
        }

        $eOverlay = $zip.GetEntry('assets/www/android-overlay.js')
        if ($eOverlay -ne $null) {
            $ms2 = New-Object System.IO.MemoryStream
            $st2 = $eOverlay.Open()
            try { $st2.CopyTo($ms2) } finally { $st2.Dispose() }
            $ovHash = Get-Sha256Bytes -Bytes $ms2.ToArray()
            $ovSrcHash = ''
            if (Test-Path -LiteralPath $paths.OverlayAsset) { $ovSrcHash = Get-Sha256File -Path $paths.OverlayAsset }
            Add-Check 'Overlay asset in APK matches project android-overlay.js' ($ovHash -eq $ovSrcHash) ("apk=$ovHash project=$ovSrcHash")
        }

        $eArsc = $zip.GetEntry('resources.arsc')
        if ($eArsc -ne $null) {
            $stored = ($eArsc.CompressedLength -eq $eArsc.Length)
            Add-Check 'resources.arsc is stored uncompressed (required for targetSdk 30+)' $stored ("size=$($eArsc.Length) compressed=$($eArsc.CompressedLength)")
        }

        $eDex = $zip.GetEntry('classes.dex')
        if ($eDex -ne $null -and $eDex.Length -gt 0) {
            $ms3 = New-Object System.IO.MemoryStream
            $st3 = $eDex.Open()
            try { $st3.CopyTo($ms3) } finally { $st3.Dispose() }
            $dexBytes = $ms3.ToArray()
            Add-Check 'classes.dex is present and non-empty' ($dexBytes.Length -gt 1000) ("$($dexBytes.Length) bytes")
        }

        Add-Report 'Selected APK entries (size / compressed):'
        foreach ($n in @('AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/www/index.html', 'assets/www/android-overlay.js', 'META-INF/ZHUIPU.SF', 'META-INF/ZHUIPU.RSA', 'META-INF/MANIFEST.MF')) {
            $ee = $zip.GetEntry($n)
            if ($ee -ne $null) {
                Add-Report ("  {0}  ({1} / {2} bytes)" -f $n, $ee.Length, $ee.CompressedLength)
            }
        }
    } finally {
        $zip.Dispose()
    }

    Add-Section '3. DEX (classes.dex)'
    $dexPath = Join-Path (Join-Path $paths.BuildDir 'verify') 'classes.dex'
    if ($dexBytes -ne $null) {
        [System.IO.File]::WriteAllBytes($dexPath, $dexBytes)
        $dexHeader = @(Invoke-Native -Exe $paths.DexDump -Arguments @('-f', $dexPath) -Label 'dexdump -f classes.dex' -LogPath (Join-Path $paths.LogsDir 'verify-dexdump-header.log') -Quiet)
        $dexFull = @(Invoke-Native -Exe $paths.DexDump -Arguments @($dexPath) -Label 'dexdump classes.dex (class list)' -LogPath (Join-Path $paths.LogsDir 'verify-dexdump.log') -Quiet)
        $headerText = $dexHeader -join "`n"
        $fullText = $dexFull -join "`n"
        Add-Check 'DEX header valid (DEX version 037)' ($headerText -match "DEX version '037'")
        Add-Check 'classes.dex defines com.zhuipu.crossing.MainActivity' ($fullText -match 'Lcom/zhuipu/crossing/MainActivity;')
        Add-Check 'classes.dex defines R resources class' ($fullText -match 'Lcom/zhuipu/crossing/R;')
        Add-Report 'DEX header excerpt:'
        $dexHeader | Where-Object { $_ -match 'DEX version|file_size|class_defs_size|Opened' } | ForEach-Object { Add-Report ('  ' + $_.Trim()) }
    } else {
        Add-Check 'classes.dex extracted for dexdump' $false
    }

    Add-Section '4. MANIFEST, BADGING AND PERMISSIONS (aapt2)'
    $badging = @(Invoke-Native -Exe $paths.Aapt2 -Arguments @('dump', 'badging', $ApkPath) -Label 'aapt2 dump badging' -LogPath (Join-Path $paths.LogsDir 'verify-badging.log') -Quiet)
    $b = $badging -join "`n"
    Add-Check 'package = com.zhuipu.crossing, versionCode=6, versionName=1.2.1' ($b -match "package: name='com\.zhuipu\.crossing' versionCode='6' versionName='1\.2\.1'")
    Add-Check 'minSdkVersion = 24' ($b -match "minSdkVersion:'24'")
    Add-Check 'targetSdkVersion = 35' ($b -match "targetSdkVersion:'35'")
    Add-Check 'application label = 椎普：穿云越谷' ($b -match "application-label:'椎普：穿云越谷'")
    Add-Check 'launchable activity = com.zhuipu.crossing.MainActivity' ($b -match "launchable-activity: name='com\.zhuipu\.crossing\.MainActivity'")
    Add-Check 'no permissions requested (fully offline; no INTERNET)' (-not ($b -match '(?m)^uses-permission'))
    Add-Check 'application is not debuggable' (-not ($b -match 'application-debuggable'))

    Add-Report 'Selected aapt2 dump badging lines:'
    $badging | Where-Object { $_ -match '^(package:|minSdkVersion:|targetSdkVersion:|application-label:|application:|launchable-activity:|uses-feature:|uses-implied-feature:|supports-screens:|supports-any-density:|locales:|densities:|native-code:)' } | ForEach-Object { Add-Report ('  ' + $_) }

    $perms = @(Invoke-Native -Exe $paths.Aapt2 -Arguments @('dump', 'permissions', $ApkPath) -Label 'aapt2 dump permissions' -LogPath (Join-Path $paths.LogsDir 'verify-permissions.log') -Quiet)
    $permLines = @($perms | Where-Object { $_ -match 'uses-permission' })
    Add-Check 'aapt2 dump permissions reports no uses-permission entries' ($permLines.Count -eq 0) (($perms | Where-Object { $_.Trim().Length -gt 0 }) -join ' | ')

    $xt = @(Invoke-Native -Exe $paths.Aapt2 -Arguments @('dump', 'xmltree', '--file', 'AndroidManifest.xml', $ApkPath) -Label 'aapt2 dump xmltree AndroidManifest.xml' -LogPath (Join-Path $paths.LogsDir 'verify-manifest-xmltree.log') -Quiet)
    $x = $xt -join "`n"
    Add-Check 'MainActivity screenOrientation = sensorLandscape (value 6)' ($x -match 'screenOrientation[^\r\n]*=6(\r?\n|$)')
    Add-Check 'MainActivity exported = true' ($x -match 'exported[^\r\n]*=true')
    Add-Check 'application hardwareAccelerated = true' ($x -match 'hardwareAccelerated[^\r\n]*=true')
    Add-Check 'legacy back handling enabled (enableOnBackInvokedCallback = false)' ($x -match 'enableOnBackInvokedCallback[^\r\n]*=false')
    Add-Check 'cleartext traffic disabled in manifest' ($x -match 'usesCleartextTraffic[^\r\n]*=false')

    Add-Report 'Selected AndroidManifest.xml (aapt2 xmltree) lines:'
    $xt | Where-Object { $_ -match 'versionCode|versionName|minSdkVersion|targetSdkVersion|hardwareAccelerated|usesCleartextTraffic|enableOnBackInvokedCallback|exported|screenOrientation|windowSoftInputMode|android:name\(' } | Select-Object -First 24 | ForEach-Object { Add-Report ('  ' + $_.Trim()) }

    Add-Section '5. SIGNING (apksigner)'
    $sigDefault = @(Invoke-Native -Exe $paths.ApkSigner -Arguments @('verify', '--verbose', '--print-certs', $ApkPath) -Label 'apksigner verify --verbose --print-certs' -LogPath (Join-Path $paths.LogsDir 'verify-apksigner.log') -Quiet)
    $sd = $sigDefault -join "`n"
    Add-Check 'apksigner verify: Verifies' ($sd -match '(?m)^Verifies\s*$')
    Add-Check 'APK Signature Scheme v2 verified' ($sd -match 'Verified using v2 scheme \(APK Signature Scheme v2\): true')
    Add-Check 'APK Signature Scheme v3 verified' ($sd -match 'Verified using v3 scheme \(APK Signature Scheme v3\): true')
    Add-Check 'exactly one signer' ($sd -match 'Number of signers: 1')
    $expectedCert = '8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e'
    Add-Check 'signer certificate SHA-256 matches project keystore (zhuipu)' ($sd -match [regex]::Escape($expectedCert)) $expectedCert

    $sig21 = @(Invoke-Native -Exe $paths.ApkSigner -Arguments @('verify', '--verbose', '--min-sdk-version', '21', $ApkPath) -Label 'apksigner verify --min-sdk-version 21 (v1 check)' -LogPath (Join-Path $paths.LogsDir 'verify-apksigner-v1.log') -Quiet)
    $s21 = $sig21 -join "`n"
    Add-Check 'v1 JAR signature also verifies (with --min-sdk-version 21)' ($s21 -match 'Verified using v1 scheme \(JAR signing\): true')

    Add-Report 'apksigner verify --verbose --print-certs (selected lines):'
    $sigDefault | Where-Object { $_ -match '^(Verifies|Verified using|Number of signers|Signer #1 certificate DN|Signer #1 certificate SHA-256 digest|Signer #1 certificate SHA-1 digest|Signer #1 key algorithm|Signer #1 key size|Signer #1 public key SHA-256)' } | ForEach-Object { Add-Report ('  ' + $_) }
    Add-Report 'Note: default verification uses the manifest minSdk (24), so apksigner exercises v2/v3. The v1 JAR signature is present and verifies at --min-sdk-version 21.'

    Add-Section '6. ALIGNMENT AND ARCHIVE INTEGRITY'
    $alignOut = @(Invoke-Native -Exe $paths.ZipAlign -Arguments @('-c', '-v', '4', $ApkPath) -Label 'zipalign -c -v 4' -LogPath (Join-Path $paths.LogsDir 'verify-zipalign.log') -Quiet)
    $alignText = $alignOut -join "`n"
    Add-Check 'zipalign -c -v 4 passed' ($alignText -match 'Verification succesful|Verification successful')
    Add-Report ('zipalign: ' + (($alignOut | Where-Object { $_ -match 'Verification|resources.arsc|index.html' } | Select-Object -Last 3) -join ' ; '))

    if (Test-Path -LiteralPath $paths.SevenZip) {
        $sevenOut = @(Invoke-Native -Exe $paths.SevenZip -Arguments @('t', $ApkPath) -Label '7z t (archive integrity test)' -LogPath (Join-Path $paths.LogsDir 'verify-7ztest.log') -Quiet)
        $sevenText = $sevenOut -join "`n"
        Add-Check '7-Zip archive test: Everything is Ok' ($sevenText -match 'Everything is Ok')
        $sevenStats = @($sevenOut | Where-Object { $_ -match 'Files:|Size:|Compressed:' } | Select-Object -Last 3)
        Add-Report ('7z t: ' + ($sevenStats -join ' ' ))
    } else {
        Add-Report '7-Zip not found; skipped 7z archive test (optional).'
    }
} catch {
    Add-Check 'Verification run completed without an unexpected exception' $false $_.Exception.Message
} finally {
    Add-Section 'RESULT'
    $verdict = 'FAIL'
    if ($script:FailCount -eq 0) { $verdict = 'PASS' }
    Add-Report ("Checks: {0} total, {1} passed, {2} failed" -f $script:CheckCount, ($script:CheckCount - $script:FailCount), $script:FailCount)
    Add-Report ("RESULT: $verdict")
    Add-Report ("APK SHA-256: $apkHash")
    Write-Utf8NoBom -Path $ReportPath -Text (($script:ReportLines -join [Environment]::NewLine) + [Environment]::NewLine)
    Write-Host ''
    Write-Host ("Verification report: $ReportPath")
    Write-Host ("Checks: {0} total, {1} failed" -f $script:CheckCount, $script:FailCount)
}

if ($script:FailCount -gt 0) {
    throw ("APK verification FAILED: {0} of {1} checks failed. See {2}" -f $script:FailCount, $script:CheckCount, $ReportPath)
}
Write-Host ("VERIFY OK: {0} checks passed. APK SHA-256: {1}" -f $script:CheckCount, $apkHash)
