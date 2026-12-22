#!/bin/bash
# Build 椎普穿云越谷.app on macOS.
# Needs the Xcode Command Line Tools (xcode-select --install); nothing else.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd ../.. && pwd)"

# the desktop page in the project root, named by the user (e.g. （电脑版）椎普：穿云越谷v1.2.html)
PAGE="$(ls -t "$ROOT"/（电脑版）*.html 2>/dev/null | head -1 || true)"
if [ -z "$PAGE" ]; then
    PAGE="$(ls -t "$ROOT"/*.html 2>/dev/null | head -1 || true)"
fi
if [ ! -f "$PAGE" ]; then
    echo "game page not found in $ROOT" >&2
    exit 1
fi

APP="build/椎普穿云越谷.app"
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp Info.plist "$APP/Contents/Info.plist"
cp "$PAGE" "$APP/Contents/Resources/index.html"
if [ -f AppIcon.icns ]; then
    cp AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
fi

ARCH="$(uname -m)"   # arm64 (Apple Silicon) or x86_64 (Intel)
swiftc -O -target "$ARCH-apple-macos11" -framework Cocoa -framework WebKit \
    -o "$APP/Contents/MacOS/zhuipu" Sources/main.swift

# ad-hoc signature: enough to run on the machine that built it
codesign --force --sign - "$APP" >/dev/null 2>&1 || true

echo "page : $PAGE"
echo "built: $APP ($(du -sh "$APP" | cut -f1))"
echo "open : open \"$APP\""
