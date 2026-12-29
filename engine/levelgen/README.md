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
