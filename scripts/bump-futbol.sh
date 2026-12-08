#!/bin/sh
# Sube la versión de la web de fútbol (scripts, VER y version.json) para que la app instalada se actualice sola.
V=$(date +%Y%m%d%H%M)
sed -i -E "s/\?v=[0-9a-z]+\"/?v=$V\"/g; s/const VER = \"[0-9a-z]+\"/const VER = \"$V\"/" docs/futbol/index.html
printf '{"v":"%s"}\n' "$V" > docs/futbol/version.json
echo "Versión $V"
