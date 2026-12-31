# The pit (skiing bowls), first playable

Own test, not the game. One bowl leading into a second, nested on one axis, seen straight down.

- `world.js` one ground question (height + ground) read by the ball and the picture. Layout drawn at a 2 m pit, scaled by K.
- `ball.js` the ball at 240 Hz: rolling (5/7 of the slope), ground drag, dig (held finger), tilt tilts the whole pit by up to 8 degrees (like the maze), jumps, walls (the lip seen from below). Old tracks sink and pack the ground for the next try.
- `view.js` polar ground mesh, track map (2048, max-blended stamps), one sun with soft PCF shadow, sky fill, warm bounce opposite the sun, raking-sun fill rules in `setSun`, eye auto/close/far.
- `page.js` input, sun panel (height 4-80, bearing), eye button, `window.P` for checks and the Mac rig (`P.setBot('untouched'|'dive'|'orbit'|'dig')`, `P.stats()`, `P.setSun(el, az)`, `?bot=`, `?sun=el,az`, `?eye=`).
- `check.mjs` bot rules (run by build.sh). `bash pit/build.sh` -> `pit/dist/pit-MMDD-HHMM.html`.
