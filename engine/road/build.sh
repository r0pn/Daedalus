#!/bin/bash
# Build the road page into one file. Usage: bash road/build.sh  ->  dist/road-MMDD-HHMM.html (Eastern time)
set -e
D=$(cd "$(dirname "$0")/.." && pwd); T=/tmp/dbuild
V=${V:-road-$(TZ=America/New_York date +%m%d-%H%M)}
if [ ! -x $T/node_modules/.bin/esbuild ]; then mkdir -p $T && (cd $T && npm init -y >/dev/null && npm i esbuild@0.24 >/dev/null 2>&1); fi
node "$D/road/test.mjs" > $T/road.log || { tail -5 $T/road.log; echo "road checks failed: no build"; exit 1; }
$T/node_modules/.bin/esbuild "$D/road/page.js" --bundle --format=esm --minify --loader:.jpg=dataurl --alias:three="$D/vendor/three.module.js" --outfile=$T/road.js --log-level=warning
mkdir -p "$D/dist"
python3 -I - "$D/road/page.html" "$T/road.js" "$D/dist/$V.html" "$V" <<'PY'
import sys
h = open(sys.argv[1]).read(); b = open(sys.argv[2]).read()
h = h.replace('/*BUILD*/', sys.argv[4]).replace('<script>/*BUNDLE*/</script>', '<script type="module">' + b.replace('</script>', '<\\/script>') + '</script>')
open(sys.argv[3], 'w').write(h)
PY
echo "built $D/dist/$V.html ($(wc -c < "$D/dist/$V.html") bytes)"
