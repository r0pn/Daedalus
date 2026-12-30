# Gravity run (bare grey test, Dec 29)

robert: upright phone, heights, bobsleigh and rollercoaster, a heavy ball, free turns from the speed it has gathered. No engine on the ball: it only falls.

- rules.js: SECOND SHAPE (after robert's notes on the round gutter: too narrow, the ball turned by itself, wants tall walls to slide on, faster). A flat floor 200 wide; each edge curls up in a quarter pipe (radius 110): a kerb to 80 degrees on straights and insides, a wall to 120 degrees (overhanging) on the outside of bends, set by the track's own curvature. On the floor the ball goes where it is leant; in a bend it runs to the wall and rides it. Over the top = 0.8 s lost, back 700 mm before, 60% of the speed. Speed from the drop with the maze's rolling factor 5/7. GR holds every number.
- tracks.js: a track is a list of ['s', length, slope], ['t', degrees (>0 right), radius, slope], ['gate']; slope = mm of drop per 100 mm, negative climbs.
- view.js (grey picture), cam.js (eye bolted to the track, goes up the wall with the ball and rolls the horizon), gpage.html/js (page; thumbs or tilt behind a switch; arrows + space; R).
- api.js: for the level generator: report(spec), ride(track, bot), selfCross(track), BOTS (author, nobody, outside, brakes). No drawing, runs in node.
- Start: the ball is launched at GR.launch (1.5 m/s). Finish card per the UI spec (groove/bible/ui-spec-kojima-1230.md): time, medal reached, next medal's time, Again and Next; Next loads the following track in place (view.dispose), so sound and tilt permission carry on. The author's time is a hidden medal.
- Checks: test.mjs (bots: nobody, author, leans only, brakes only, outside line), live.cjs (real time + real keys), frame.cjs (ball stays inside the screen, horizon rolls), shot.cjs (stills). Build: bash build.sh -> dist/gravity-MMDD-HHMM.html.
- Address: ?track=1..23 (the generator's run 4, gen4.js = a copy of engine/levelgen/out/run-4.js) or ?track=h1 (hand-made), ?bot ?bot=none ?auto ?manual ?mode=thumbs|tilt. Checks take TRACK=n in the environment.
- Found: a bend that starts at once swings the ball to about twice its steady climb, so bends ease in over 700 mm; steady climb = atan(v2 / (R g 5/7)).
- Found on the second shape: riding the wall round the outside is about as fast as the low inside line (15.0 against 15.5 s), both about 3 s quicker than touching nothing (18.2 s, over the top once in sector 3).
