#!/bin/bash
# Build the pit test into one file. Usage: bash pit/fall/build.sh  ->  pit/dist/pit-MMDD-HHMM.html (Eastern time)
set -e
D=$(cd "$(dirname "$0")" && pwd); O=$(cd "$D/.." && pwd); T=/tmp/dbuild
V=${V:-pit-$(TZ=America/New_York date +%m%d-%H%M)}
if [ ! -x $T/node_modules/.bin/esbuild ]; then mkdir -p $T && (cd $T && npm init -y >/dev/null && npm i esbuild@0.24 >/dev/null 2>&1); fi
EC=$(bash "$D/engine.sh"); E=/tmp/pit-engine/engine
[ -n "$NOCHECK" ] || node "$D/check.mjs" > $T/pitfall.log || { cat $T/pitfall.log; echo "pit checks failed: no build"; exit 1; }
$T/node_modules/.bin/esbuild "$D/page.js" --bundle --format=esm --minify --loader:.jpg=dataurl --alias:three="$E/vendor/three.module.js" --outfile=$T/pitfall.js --log-level=warning
rm -rf $T/wsrc && mkdir -p $T/wsrc && cp "$D"/*.js $T/wsrc/ && ln -s "$D/node_modules" $T/wsrc/node_modules && echo "export const FILL = null;" > $T/wsrc/fill.js # the workers get the fill by message
$T/node_modules/.bin/esbuild $T/wsrc/tileworker.js --bundle --format=iife --minify --outfile=$T/tilew.js --log-level=warning
mkdir -p "$O/dist"
python3 -I - "$D/page.html" "$T/pitfall.js" "$O/dist/$V.html" "$V · engine $EC" "$T/tilew.js" <<'PY'
import sys
h = open(sys.argv[1]).read(); b = open(sys.argv[2]).read()
import json
w = open(sys.argv[5]).read()
h = h.replace('/*BUILD*/', sys.argv[4]).replace('<script>/*BUNDLE*/</script>', '<script>window.TILEW=' + json.dumps(w).replace('</', '<\\/') + ';</script><script type="module">' + b.replace('</script>', '<\\/script>') + '</script>')
open(sys.argv[3], 'w').write(h)
PY
echo "built $O/dist/$V.html ($(wc -c < "$O/dist/$V.html") bytes)"
