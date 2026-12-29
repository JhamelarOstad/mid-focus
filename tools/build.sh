#!/bin/bash
# Run before every commit that changes the app: writes the companion list in pals.js and the theme files and their list in look.js, then sw.js with a fresh version and file list, so phones get the update.
set -e; cd "$(dirname "$0")/.."
# Companions that come with the app. All other files in companions/ are downloads and stay out of the offline list.
OWN="zimi"
P=$(for f in companions/*.js; do n=$(basename "$f" .js); echo "$n: ['$(sha256sum "$f" | cut -c1-8)', $(wc -c < "$f")]"; done | paste -sd, | sed 's/,\([a-z]\)/, \1/g')
sed -i "s|const FILES = {.*};|const FILES = { $P };|" pals.js
# Themes: each one is tools/themes/<name>.css with the shared window parts and its fonts put inside. All of them are downloads.
mkdir -p themes; python3 -I tools/themes/pack.py
P=$(for f in themes/*.css; do n=$(basename "$f" .css); echo "$n: ['$(sha256sum "$f" | cut -c1-8)', $(wc -c < "$f")]"; done | paste -sd, | sed 's/,\([a-z]\)/, \1/g')
sed -i "s|const FILES = {.*};|const FILES = { $P };|" look.js
L=$( (find . -type f ! -path './.git/*' ! -path './tools/*' ! -path './licenses/*' ! -path './server/*' ! -path './companions/*' ! -path './themes/*' ! -path './android/*' ! -path './.github/*' ! -name privacy.html ! -name signin.html ! -name signin-page.js ! -name sw.js ! -name README.md ! -name .nojekyll; for n in $OWN; do echo "./companions/$n.js"; done) | LC_ALL=C sort)
V=$(sha256sum $L tools/sw.template.js | sha256sum | cut -c1-10)
F=$(echo "$L" | sed 's|^\./||; s|^index.html$|./|' | sed "s/.*/'&'/" | paste -sd,)
sed "s|/\*FILES\*/|$F|; s|__V__|$V|; s|^/\* Offline copy.*|/* Offline copy of the whole app. Made by tools/build.sh, do not edit. */|" tools/sw.template.js > sw.js
node --check sw.js; node --check pals.js; node --check look.js; echo "version $V"
