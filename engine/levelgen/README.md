# Level generator (levelgen)

Makes boards as data for the Daedalus engine: draws the fastest clean run first, builds the board round it, proves it with bots.
Owned by the thread "Design an engine that generates levels". Reads core/, rules/, levels/check.js; writes only levelgen/out/.
Design doc: https://claude.ai/artifact/BqzEi3nQjkF98PKpgWJw94

```
node levelgen/gen.mjs --seeds 400 --keep 8 --levels 8 --name set-a   roads -> dress -> prove -> keep one; writes out/set-a.json, .js, -report.json (~2.5 min)
node levelgen/sheet.mjs set-a          out/set-a.svg: every board with its author line coloured by speed
node levelgen/carry.mjs set-a          the carry ratio of every corner (thrill band 0.5 to 0.8)
node levelgen/sizes.mjs [ball mm ...]  how long a maze can be per ball size (pull scaled with the ball)
node levelgen/walls.mjs set-a          wall-braking bot against the author run at several wall frictions (in memory only)
```

- flow.mjs: racingLine + minTime (line), profile (speed plan), drive (bot on rules/run.js; counts touches and rim time),
  author (quickest run touching nothing, robust to 0.7 mm / 0.06 deg), HANDS + cleanPace (simulated expert / regular / casual).
  `pull` (= ball / 11.2 mm) scales every length and the tilt, for smaller balls; the engine itself has no pull rule yet.
- road.mjs: makeRoad (self-avoiding road on a lane grid), levelFrom (level N = the road through turn N; walls; run-off pocket
  with a hole dead ahead of older turns; optional outer-corner holes), gridFor (the grid scaled to a ball).
- Board fields written: seed, turns, line [[x, z, v]], splits, play, medals { gold, silver, bronze, author }.
  gold = simulated expert's clean pace, silver / bronze = regular / casual finishing pace (touches allowed).

Known limits: wood floors only (no loose-ground drag in the speed plan); the line is relaxed and polished, not proven optimal;
the hands are first guesses never checked on a phone; the wall-braking bot is the author line driven too fast.
Open work: score roads on carry (most corners 0.5 to 0.8) and open corners to reach it; boards for 8 mm and smaller once the
engine scales the pull with the ball; test boards at 6 / 5 / 4 / 3 mm for robert's eye.

## The four runs (Dec 29: robert asked for a bare version of every run, to judge the fun)

Run rules: https://claude.ai/artifact/LKhtqNK8P4dZegNLZmSKCm . Top-down runs 1 to 3, and the gravity run 4.

```
node levelgen/runs.mjs make --run 1 --act 2      grow one act (acts are independent: run them side by side); out/run-N/level-L.json
node levelgen/runs.mjs crowd --run 1 [--part k/n] the player crowd on every board: medals, finish shares, time percentiles
node levelgen/runs.mjs join                      out/run-N.js (boards), out/runs-info.js (page), out/runs-report.json
node levelgen/sheetruns.mjs 1                    out/run-1-sheet.svg: every board, line coloured by speed, bot and crowd numbers
bash tools/build.sh runs   (V=runs-MMDD-HHMM)    the bare play page pages/runs.js: runs 1 to 3, medals with player shares, bot ghost
node levelgen/big18.mjs                           run 1: 23 hand-composed boards at 18 mm (hand.mjs kit) -> out/run-18, copied to out/run-1
node levelgen/composer.mjs --run 2 --from 10 --to 23   run 2 from level 10: boards composed from named pieces
node levelgen/runs.mjs weather --run 2 --part k/4      put the run's weather (rain) on its boards, re-proven by the bot
node levelgen/run3.mjs --part k/4                run 3: the designers' 23 weather boards on mud, sand, ice, snow -> out/run-3
node levelgen/gravgen.mjs                        run 4: 23 gravity tracks on road/gravity/api.js -> out/run-4.js (GEN4), out/run-4-report.json
node levelgen/sheetgrav.mjs > sheet.svg          run 4 picture sheet
```

- grow.mjs: the growing board. An open box on a lane grid; level 1 is empty. A "turn" is one straight wall on grid lines (free end or
  tied to the box), a "hole" is one hole. Candidates for a wall are checked on the grid (finish and every cell reachable, no dead-end
  corridor, no room the road never enters, never over a hole), measured on the engine's road finder, and the best few are proven by
  the author bot. Holes are tried where the crowd's balls actually stray. Every step is steered by two aims: the clean-run time of
  the level and the share of players who should finish it on the first try.
- crowd.mjs: the player model. A hand has one skill number z (-1 casual, 0 regular, +1 expert, continuous); 100 players are spread
  evenly over the bell curve; each gets ten tries (slower after a fall, braver after a finish). Out come: share who finish first try,
  within three, within ten; the best-time percentiles; medals (gold = one player in ten, silver one in three, bronze two in three,
  never under the bot's time, bronze never over 2.5 x the bot); `shareUnder(C, t)`; `calibrate(C, realBest, believedShare)` and
  `SHIFT.z` to move the whole crowd when real phone times exist. Until then the hands are guesses.
- runs.mjs: what each run asks (ball per act, lane width in balls, time aim, first-try aim, what each level adds, hole kinds).
- Limits today: wood only (run 2's puddles and run 3's grounds are not in: their boards are sized for them, their times will stretch);
  3 x 6-like small grids run out of room for walls, so late levels of an act sometimes take a hole where a turn was asked (the sheet
  says so); the top of run 2 needs a ball near 2.4 mm to approach 33 s.
