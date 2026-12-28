#!/bin/bash
# Build the act lab page into one file: bash act/build.sh -> dist/act-MMDD-HHMM.html (Eastern time).
# Runs the engine's rule checks and the act fairness check first; refuses to build if either fails.
set -e
D=$(cd "$(dirname "$0")/.." && pwd); T=/tmp/dbuild
V=${V:-act-$(TZ=America/New_York date +%m%d-%H%M)}
if [ ! -x $T/node_modules/.bin/esbuild ]; then mkdir -p $T && (cd $T && npm init -y >/dev/null && npm i esbuild@0.24 >/dev/null 2>&1); fi
node "$D/tests/rules.test.mjs" > $T/rules.log || { tail -5 $T/rules.log; echo "rules checks failed: no build"; exit 1; }
node "$D/act/acts.test.mjs" > $T/acts.log || { cat $T/acts.log; echo "act checks failed: no build"; exit 1; }
$T/node_modules/.bin/esbuild "$D/act/page.js" --bundle --format=esm --minify --loader:.jpg=dataurl --alias:three="$D/vendor/three.module.js" --outfile=$T/act.js --log-level=warning
mkdir -p "$D/dist"
python3 -I - "$D/act/page.html" "$T/act.js" "$D/dist/$V.html" "$V" <<'PY'
import sys
h = open(sys.argv[1]).read(); b = open(sys.argv[2]).read()
h = h.replace('/*BUILD*/', sys.argv[4]).replace('<script>/*BUNDLE*/</script>', '<script type="module">' + b.replace('</script>', '<\\/script>') + '</script>')
open(sys.argv[3], 'w').write(h)
PY
echo "built $D/dist/$V.html ($(wc -c < "$D/dist/$V.html") bytes)"
