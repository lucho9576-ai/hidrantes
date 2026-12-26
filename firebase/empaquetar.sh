#!/bin/sh
# Requiere: npm install firebase@13.5.1 esbuild (en la carpeta indicada por MODULOS)
set -e
cd "$(dirname "$0")"
NODE_PATH="$MODULOS" "$MODULOS/.bin/esbuild" entrada.js --bundle --minify --format=iife --global-name=FB --target=safari15 --legal-comments=none --outfile=../docs/vendor/firebase.js
