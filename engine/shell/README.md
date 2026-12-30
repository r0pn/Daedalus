# shell: the game's screens and save

- `save.js` one local-storage key `daedalus-save-1`: settings, best time + medal + tries per board id, last board played, what is open (board n opens when n-1 is finished; run n opens when run n-1 is all finished; setting "Open every board" or `?all` opens all).
- `screens.js` title, runs, boards, records (Mine; City/Country/World say "not online yet"), settings, credits, loading, pause, result, end of run. Drawing and taps only; actions are callbacks.
- Page: `pages/game.{html,js}`. Build: `V=game-MMDD-HHMM bash tools/build.sh game`.
- Half-Life 2 brief (robert, Dec 29 2:26 PM): plain left text menu, flat square panels over the live board, Verdana. Title backdrop: Wood 18 at dusk seen from a low drifting eye (stage.frame eye); the author's line is replayed until the player tilts, then the ball rolls on the player's tilt (no clock). The menu text leans with the tilt (CSS --tx/--tz). Starting a board swoops the eye down to the playing view (0.9 s).
- Hooks added outside shell: `input/tilt.js` t.mode ('drag' ignores the phone angle), `matter/sound.js` S.setVolume / S.pause. `window.__dHaptics` = vibration setting, for the iPhone app shim.
- Test hooks on window.D: play(r,i), win() (puts the ball on the end hole), tick, bot, save, set, screen.
