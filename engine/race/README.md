# Race: time attack, medals, ghosts, records (build step 9)

Page `pages/race.js` (build: `V=race-$(TZ=America/New_York date +%m%d-%H%M) bash tools/build.sh race`). Reads the engine, never changes it.

- `medals.js` ladder bronze < silver < gold < author. Author = the bot's clean run (no wall touch), only a medal when faster than gold.
- `course.js` road + split marks (level.splits on generated boards, else 1/4, 1/2, 3/4 of the bot's road) and a forward-only tracker.
- `ghost.js` a record played again with no screen: path (30 Hz), split times, still-finishes check. `authorRun` makes the author record.
- `codec.js` records packed (delta + varint + base64), lossless, ~1 KB a second.
- `verify.js` what a records server does: replay must finish at the claimed time to the step; tilt inside 5 deg; pace (real vs game time); input rate (a phone gives ~60 changes a second). Verdict ok / flag / reject.
- `records.js` local tables per board + version + screen shape; best kept as a packed record (your ghost); stale bests (rules changed) set aside; an outbox of bests ready to send with player place (city, region, country) and platform. `makeTables(records, online)`: world/country/region/city answer from `online` once it exists; today they say offline.
- `hud.js`, `ghostView.js` the picture (ghost on layer 1: not mirrored, no shadow).
- Checks: `node race/race.test.mjs`. Page probe: `node race/qa/race-page.cjs <build> <outdir> [level]`, ghost still: `race/qa/ghost-still.cjs`.

Rules of play: the clock starts at the first tilt over 0.35 deg; every try starts on fresh wood (polish, marks, rim wear are not carried, so records replay); a fall resets in 0.65 s; retry button, R key.
