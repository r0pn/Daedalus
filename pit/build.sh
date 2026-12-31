#!/bin/bash
# Build the pit test into one file. Usage: bash pit/build.sh  ->  pit/dist/pit-MMDD-HHMM.html (Eastern time)
set -e
D=$(cd "$(dirname "$0")" && pwd); T=/tmp/dbuild
V=${V:-pit-$(TZ=America/New_York date +%m%d-%H%M)}
if [ ! -x $T/node_modules/.bin/esbuild ]; then mkdir -p $T && (cd $T && npm init -y >/dev/null && npm i esbuild@0.24 >/dev/null 2>&1); fi
node "$D/check.mjs" > $T/pit.log || { cat $T/pit.log; echo "pit checks failed: no build"; exit 1; }
$T/node_modules/.bin/esbuild "$D/page.js" --bundle --format=esm --minify --alias:three="$D/vendor/three.module.js" --outfile=$T/pit.js --log-level=warning
mkdir -p "$D/dist"
python3 -I - "$D/page.html" "$T/pit.js" "$D/dist/$V.html" "$V" <<'PY'
import sys
h = open(sys.argv[1]).read(); b = open(sys.argv[2]).read()
h = h.replace('/*BUILD*/', sys.argv[4]).replace('<script>/*BUNDLE*/</script>', '<script type="module">' + b.replace('</script>', '<\\/script>') + '</script>')
open(sys.argv[3], 'w').write(h)
PY
echo "built $D/dist/$V.html ($(wc -c < "$D/dist/$V.html") bytes)"
