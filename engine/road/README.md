# Road lab: the follow camera (prototype 1 of "Daedalus: the runs")

One grey road, half tight corridor, half long fast track, and ONE camera system with a height number h (0 low and close, 1 high).
Nothing in core/, rules/, view/, levels/ or pages/ is changed. The ball, roll, tilt lag and limit, walls and holes are the engine's.

```
track.js    the road as a turtle line -> floor grid (2 mm), wall rectangles, holes, checkpoints
roadRun.js  one run: engine stepBall on the road instead of the box (finer steps of the same rule when fast)
cam.js      the camera: height h, heading 'road' or 'ball', wall between eye and ball, tilt turned to the heading
bot.js      a bot driving with the player's tilt
view.js     plain grey picture
test.mjs    checks run before each build (bot finishes at three speeds, never off the floor)
shot.cjs    stills: NODE_PATH=$(npm root -g) node road/shot.cjs <build> <outdir> [query]
```
Build: `bash road/build.sh` -> dist/road-MMDD-HHMM.html. Address: ?bot[=track speed] ?h=0..1 ?mode=road|ball ?at=mm ?manual&auto.

## Roads and modes (Dec 29)
`?road=1` corridor + track (first prototype) · `2` wide round maze lane · `3` the ride (tilt, smooth walls, flow, music) · `4` the rally (default).
```
flow.js     clean / perfect bends, the flow number the music reads
music.js    live music in layers that follow the flow
rally.js    the rally's own rules (push, left/right steer, brake, drift, two-stage dash, launch): every number in RALLY
```
The rally does not use the engine ball: it is a pushed ball with its own rules, beside the maze's locked tilt roll.

## Rally, night of Dec 29 (the studio panel's and the racing consultants' order)
- `woodView.js`: the picture for the rides and the rally (roads 3 and 4): birch track on a walnut table, the maze's dawn light, bent birch rails with ruler ticks (10 / 50 / 100 mm), a seam every 250 mm, a burnt number every metre, brass rings at the gates, enamel kerbs and chevrons at tight bends, the best run's line left on the floor, the ball glowing under a dash. `?grey` shows the old plain picture. Roads 1 and 2 stay grey (`view.js`). `fx.js`: puffs and the ghost, shared.
- Rules (`rally.js`, all in `RALLY`): a wall takes 8% of speed at a graze up to 60% head-on, switches the push off for 0.25 s, ends a dash and a drift's charge, and always sends the ball on down the road. The launch is a skill: hold through three red lamps, let go within 0.22 s of green for a perfect launch (a single dash on top); let go before green and the lamps start over; the clock runs from green. A held drift reaches a single dash in about 1.1 s; the double needs wiggles (capped at 6 units of tilt travel a second).
- Three sectors (`['sectors', 3]` in the road), split delta at each gate. Medals from the author bot's own run at load (the drifting bot that never touches a wall): author, gold +8%, silver +20%, bronze +40%; nothing locked.
- Page: timer slab, retry corner (also R), settings pill (road chooser and the tilt roads' camera chips), finish card (any tap, the button or space = again).
- Checks: `test.mjs` (bots on all roads; riding the walls must be 25% slower than clean, measured 69%), `keys.cjs <build>` (two laps through the real space and arrow keys), `live.cjs <build> <dir>` (bot in real time, stills of each moment).
