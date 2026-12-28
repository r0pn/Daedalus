// The frame governor: holds a steady frame rate instead of the fastest one.
// A phone that is driven flat out heats up and then slows its own chips (robert's iPhone, Dec 28: sand ran 42 frames a second for a
// minute, then 16; snow 43 then 20; mud 32 then 15, the game's own work taking twice as long for the same steps). So:
//   - if the board cannot hold the screen's full rate, it is drawn on every second screen refresh: steady, and the chip rests half the time;
//   - if it cannot hold even that, fewer pixels are drawn per screen point, one step at a time;
//   - now and then it tries one step back up, and waits twice as long before the next try if that fails.
// The page's loop asks skip(now) at each screen refresh and tells drawn(now) after each frame it drew. Nothing here knows what is drawn.
const STEPS = [3, 2.5, 2, 1.6]; /* no lower: on covered boards only about a quarter of the cost is pixels (Mac split on 1507), and at 1 pixel a point the phone still could not hold 30 while the picture went soft (robert's bench 1510) */
export function makeGovernor(stage, opt = {}) {
  const say = opt.say || (() => {}); let pace = 1, lastNow = 0, span = 16.7, bad = 0, good = 0, wait = 20000, tryAt = 0, trial = null, top = 9;
  const pxMax = () => Math.min(stage.pxFull(), top), step = (d) => { const cur = stage.px, i = STEPS.findIndex((s) => s <= cur + 1e-3), j = Math.max(0, Math.min(STEPS.length - 1, (i < 0 ? STEPS.length - 1 : i) + d)); let p = Math.min(STEPS[j], stage.pxFull()); if (p === cur) return false; stage.setPx(p); return true; };
  const G = { get pace() { return pace; }, get span() { return span; },
    reset() { pace = 1; bad = good = 0; trial = null; wait = 20000; tryAt = 0; lastNow = 0; },
    skip(now) { return pace === 2 && lastNow && now - lastNow < 29; }, /* at half rate a frame is drawn once 33 ms have passed since the last one, however the refreshes fell */
    drawn(now) { if (!lastNow) { lastNow = now; tryAt = now + wait; return; } const dt = now - lastNow; lastNow = now; if (dt > 400) return; /* a pause (page hidden, a board loading) is not a slow frame */
      span += (dt - span) * 0.08; const want = pace === 1 ? 16.7 : 33.4, late = span > want * 1.22;
      if (late) { bad += dt; good = 0; } else { good += dt; bad = Math.max(0, bad - dt * 0.5); }
      if (trial && bad > 1500) { /* the step up did not hold: take it back, wait longer */ if (trial === 'pace') pace = 2; else step(+1); trial = null; wait = Math.min(wait * 2, 160000); tryAt = now + wait; bad = 0; span = pace === 1 ? 16.7 : 33.4; say(G); return; }
      if (trial && good > 6000) { trial = null; wait = 20000; tryAt = now + wait; }
      if (!trial && bad > 2000) { bad = 0; if (pace === 1) { pace = 2; span = 33.4; } else if (!step(+1)) return; tryAt = now + wait; say(G); return; }
      if (!trial && now > tryAt && good > 5000) { if (stage.px < pxMax() - 1e-3) { step(-1); trial = 'px'; } else if (pace === 2) { pace = 1; trial = 'pace'; span = 16.7; } else { tryAt = now + wait; return; } bad = 0; good = 0; say(G); } } };
  return G; }
