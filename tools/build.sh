#!/bin/bash
# Run before every commit that changes the app: writes sw.js with a fresh version and file list, so phones get the update.
set -e; cd "$(dirname "$0")/.."
L=$(find . -type f ! -path './.git/*' ! -path './tools/*' ! -path './licenses/*' ! -path './server/*' ! -name privacy.html ! -name sw.js ! -name README.md ! -name .nojekyll | LC_ALL=C sort)
V=$(sha256sum $L tools/sw.template.js | sha256sum | cut -c1-10)
F=$(echo "$L" | sed 's|^\./||; s|^index.html$|./|' | sed "s/.*/'&'/" | paste -sd,)
sed "s|/\*FILES\*/|$F|; s|__V__|$V|; s|^/\* Offline copy.*|/* Offline copy of the whole app. Made by tools/build.sh, do not edit. */|" tools/sw.template.js > sw.js
node --check sw.js; echo "version $V"
