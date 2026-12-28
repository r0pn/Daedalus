#!/bin/bash
# Build a levelgen page into one file. Usage: bash levelgen/build.sh [page]  ->  levelgen/dist/<page>-MMDD-HHMM.html (Eastern time)
# Same recipe as tools/build.sh, kept here so the generator's test pages never touch the game's pages or dist.
set -e
D=$(cd "$(dirname "$0")/.." && pwd); P=${1:-sizes}; T=/tmp/dbuild
V=${V:-$P-$(TZ=America/New_York date +%m%d-%H%M)}
if [ ! -x $T/node_modules/.bin/esbuild ]; then mkdir -p $T && (cd $T && npm init -y >/dev/null && npm i esbuild@0.24 >/dev/null 2>&1); fi
$T/node_modules/.bin/esbuild "$D/levelgen/$P-page.js" --bundle --format=esm --minify --loader:.jpg=dataurl --alias:three="$D/vendor/three.module.js" --outfile=$T/$P.js --log-level=warning
mkdir -p "$D/levelgen/dist"
python3 -I - "$D/levelgen/$P-page.html" "$T/$P.js" "$D/levelgen/dist/$V.html" "$V" <<'PY'
import sys
h = open(sys.argv[1]).read(); b = open(sys.argv[2]).read()
h = h.replace('/*BUILD*/', sys.argv[4]).replace('<script>/*BUNDLE*/</script>', '<script type="module">' + b.replace('</script>', '<\\/script>') + '</script>')
open(sys.argv[3], 'w').write(h)
PY
echo "built $D/levelgen/dist/$V.html ($(wc -c < "$D/levelgen/dist/$V.html") bytes)"
