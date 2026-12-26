#!/bin/sh
# Genera el programa de Windows y su instalador.
# Requiere Go, go-winres (go install github.com/tc-hib/go-winres@latest) y makensis (paquete nsis).
VERSION=2.1.0
set -e
cd "$(dirname "$0")"
node test_core.js
rm -rf pc/web && cp -r docs pc/web
cd pc
go-winres simply --arch amd64 --icon web/icon-512.png --manifest gui --product-name Hidrantes --file-description Hidrantes --product-version $VERSION --file-version $VERSION
mkdir -p ../salida
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../salida/Hidrantes.exe .
cd instalador && makensis -V2 -DVERSION=$VERSION hidrantes.nsi
