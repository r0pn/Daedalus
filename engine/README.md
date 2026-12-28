# Daedalus engine

The wooden tilt-maze game, built fresh on Dec 27 2026. Apart from Groove. The frozen old game (maze-1227-1527) is in the
project files under `backups/`; nothing here reads it.

```
core/     the ball and the box: materials table, board, ball physics        (no drawing, runs in node)
matter/   things on a board: weather recipes, sound, loose matter (sand, snow, mud: one grid, one rule), water (later: wear)
rules/    what a run does: fixed-step run, road finder, bot                 (no drawing, runs in node)
levels/   data only: the boards and the format check
view/     the picture: one stage and light path, board view, looks, assets
input/    tilt from phone, finger or keys
pages/    thin entry files: which boards + which systems
tools/    build, stills, the one-time import
tests/    checks every build must pass
```

Build: `bash tools/build.sh` -> `dist/daedalus-MMDD-HHMM.html` (Eastern time). The build refuses to run if `tests/rules.test.mjs` fails.
Benchmark: `V=bench-MMDD-HHMM bash tools/build.sh bench` -> a bot loops one board (?level= ?cover= ?seg=) while sun and weather change live; frame cost on screen, `B.results()` for the Mac. A yardstick: it owns no system.
Stills: `NODE_PATH=$(npm root -g) node tools/shot.cjs <build> out.png "level=6&weather=rain" <steps> <tiltX> <tiltZ>`
Picture checks (holes must not disturb floor light): `node tests/render.cjs <build>`
Feel checks against the frozen game: `node tests/compare-old.cjs <old build> <new build>` (roll) and `tests/compare-old-holes.cjs` (falling in or passing a hole)

## Rules of this tree
1. No copies of source. New work is a page here or a git branch. No patch files.
2. A level is data. No level names or level numbers in code; the format check refuses unknown fields.
3. Every system asks the board the same two questions: `heightAt(x, z)` and `matAt(x, z)`.
4. One material table, one light path, one weather recipe per weather. No per-board variants.
5. Rules never import the view. Game, bots and generator step the same `rules/run.js`.
6. Old-versus-new switches are listed in `SWITCHES.md` with a date and are deleted after robert's verdict.
7. Every accepted fix adds a check to `tests/`.
8. No file over 600 lines.

## Build order
1 core (done: daedalus-1227-1624) · 2 boards from data (done with 1) · 3 light + six weather light recipes, contact shade (done: daedalus-1227-1913) ·
4 ground map + loose matter (sand, snow, mud, first water: daedalus-1227-2019) · 5 wear, damage, board memory · 6 the act slot · 7 live ball size · 8 several floors,
sand over walls, walls failing · 9 race, medals, editor, sound

## Kept ready by design
- High scores per map by world, country, region, city and platform (robert, Dec 27): a run is fixed-step and gives the same
  result from the same inputs, so a result can be sent as level id + level version + platform + the tilt inputs, replayed
  and checked on a server, and shown as a ghost. Nothing in rules/ may read the clock, the screen or random numbers.
  `rules/record.js` is that record: tilt per step, real time per frame (slowed play shows), room for the raw sensor trace.
- Hole edges start sharp and wear locally: each hole can carry `edge` (rounding per sector), already read by the rim contact.
