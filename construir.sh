#!/bin/sh
# Genera el .exe de Windows. Requiere Go y go-winres (go install github.com/tc-hib/go-winres@latest).
set -e
cd "$(dirname "$0")"
node test_core.js
rm -rf pc/web && cp -r docs pc/web
cd pc
go-winres simply --arch amd64 --icon web/icon-512.png --manifest gui --product-name Hidrantes --file-description Hidrantes --product-version 1.0.0 --file-version 1.0.0
mkdir -p ../salida
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../salida/Hidrantes.exe .
