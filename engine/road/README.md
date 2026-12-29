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
