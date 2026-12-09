#!/bin/sh
# Build für Cloudflare Pages: legt nur die Dateien der App nach dist/.
# README, Datenbank-Schema und der GitHub-Job werden so nicht mit veröffentlicht.
# Einstellungen bei Cloudflare: Build command „sh cloudflare-build.sh“, Build output directory „dist“.
set -e
rm -rf dist
mkdir -p dist
cp -R index.html config.js manifest.webmanifest sw.js _headers robots.txt css js icons dist/
echo "App-Dateien in dist/: $(find dist -type f | wc -l)"
