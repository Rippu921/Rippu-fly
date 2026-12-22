# Build the single-file Windows host for 椎普穿云越谷.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File packaging\win-exe\build.ps1
#
# Needs only what ships with Windows 10/11: the .NET Framework 4.x compiler (csc.exe). The WebView2 wrapper
# DLLs are in vendor\ (from the Microsoft.Web.WebView2 NuGet package, see README.md); no restore is performed.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent (Split-Path -Parent $here)          # zhuipu-game
# the desktop page is the single *.html in the project root; its name is the user's (e.g. （电脑版）椎普：穿云越谷v1.2.html)
$pages = @(Get-ChildItem -LiteralPath $root -Filter '*.html' -File)
if ($pages.Count -eq 0) { throw "no *.html in $root" }
$named = @($pages | Where-Object { $_.Name.StartsWith('（电脑版）') })
if ($named.Count -eq 1) { $page = $named[0] } elseif ($pages.Count -eq 1) { $page = $pages[0] } else { $page = $pages | Sort-Object LastWriteTime -Descending | Select-Object -First 1 }
$html = $page.FullName
$exeName = [System.IO.Path]::GetFileNameWithoutExtension($html) + '.exe'
$out = Join-Path $here 'out'
$v = Join-Path $here 'vendor\pkg-1.0.3124.44'
$core = Join-Path $v 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$loader = Join-Path $v 'runtimes\win-x64\native\WebView2Loader.dll'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach ($f in @($html, $core, $loader, $csc, (Join-Path $here 'src\Program.cs'), (Join-Path $here 'src\app.ico'), (Join-Path $here 'src\app.manifest'))) {
    if (-not (Test-Path -LiteralPath $f)) { throw "missing: $f" }
}
New-Item -ItemType Directory -Force -Path $out | Out-Null

# 1) payload: raw deflate of the game page (the exe inflates it into memory at start)
$payload = Join-Path $out 'payload.deflate'
$ms = New-Object System.IO.MemoryStream
$ds = New-Object System.IO.Compression.DeflateStream($ms, [System.IO.Compression.CompressionLevel]::Optimal, $false)
$in = [System.IO.File]::OpenRead($html)
try { $in.CopyTo($ds) } finally { $in.Close(); $ds.Close() }
[System.IO.File]::WriteAllBytes($payload, $ms.ToArray())
$ms.Close()

# 2) compile: everything goes into the one exe
$exe = Join-Path $out $exeName
& $csc /nologo /target:winexe /platform:x64 /optimize+ /utf8output /codepage:65001 `
    "/out:$exe" `
    "/win32icon:$(Join-Path $here 'src\app.ico')" `
    "/win32manifest:$(Join-Path $here 'src\app.manifest')" `
    /r:System.dll /r:System.Core.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll `
    "/r:$core" `
    "/resource:$payload,Zhuipu.Payload" `
    "/resource:$core,Zhuipu.WebView2.Core.dll" `
    "/resource:$loader,Zhuipu.WebView2Loader.dll" `
    (Join-Path $here 'src\Program.cs')
if ($LASTEXITCODE -ne 0) { throw "csc failed with exit code $LASTEXITCODE" }

$len = (Get-Item -LiteralPath $exe).Length
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
Write-Output ("Page  : {0}" -f $html)
Write-Output ("EXE   : {0}" -f $exe)
Write-Output ("Size  : {0} bytes ({1:N2} MiB)" -f $len, ($len / 1MB))
Write-Output ("SHA256: {0}" -f $hash)
if ($len -gt 40MB) { throw "exe is larger than 40 MB" }
