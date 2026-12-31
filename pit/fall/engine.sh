#!/bin/bash
# Fetch the game engine from its own branch (never copied into this one) and link it as @engine for node and esbuild.
# Prints the engine commit. Usage: bash pit/fall/engine.sh
set -e
D=$(cd "$(dirname "$0")" && pwd); R=$(cd "$D/../.." && pwd); E=/tmp/pit-engine; BR=claude/project-thread-ikhare
git -C "$R" fetch -q origin "$BR" 2>/dev/null || true
C=$(git -C "$R" rev-parse --short "origin/$BR")
if [ "$(cat $E/COMMIT 2>/dev/null)" != "$C" ]; then rm -rf $E; mkdir -p $E; git -C "$R" archive "origin/$BR" engine | tar -x -C $E; echo "$C" > $E/COMMIT; fi
mkdir -p "$D/node_modules"; ln -sfn $E/engine "$D/node_modules/@engine"
echo "$C"
