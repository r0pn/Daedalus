# Gravity run (bare grey test, Dec 29)

robert: upright phone, heights, bobsleigh and rollercoaster, a heavy ball, free turns from the speed it has gathered. No engine on the ball: it only falls.

- rules.js: the ball on the inside of a round channel (radius Rc, lip at 80 degrees each side; past the lip there is no wood). Speed comes from the drop with the maze's rolling factor 5/7. The player's two acts: lean (a sideways push) and brake. Over the lip = 0.8 s lost, back 700 mm before, 60% of the speed. GR holds every number.
- tracks.js: a track is a list of ['s', length, slope], ['t', degrees (>0 right), radius, slope], ['gate']; slope = mm of drop per 100 mm, negative climbs.
- view.js (grey picture), cam.js (eye bolted to the track), gpage.html/js (page; thumbs or tilt behind a switch; arrows + space; R).
- Checks: test.mjs (bots: nobody, author, leans only, brakes only, outside line), live.cjs (real time + real keys), shot.cjs (stills). Build: bash build.sh -> dist/gravity-MMDD-HHMM.html.
- Address: ?bot ?bot=none ?auto ?manual ?mode=thumbs|tilt.
- Found: a bend that starts at once swings the ball to about twice its steady climb, so bends ease in over 700 mm; steady climb = atan(v2 / (R g 5/7)).
