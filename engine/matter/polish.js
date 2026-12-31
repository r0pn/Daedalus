// Lane polish, the frozen game's rule. Each time the rolling ball enters a new millimetre of bare wood it rubs it a little;
// rubbed wood rolls easier (up to 60% less rolling drag, 50% less air-like drag), so the line you rolled becomes a road.
// It builds over the tries on one board; whoever owns the board's memory (the page) carries `data` from try to try.
// A ranked run starts on fresh wood. The picture reads the same map (view/wearView.js).
export const PW = 64, PH = 128; // about 1 mm per cell

export function makePolish(board) {
  const { W, H } = board, data = new Uint8Array(PW * PH); let last = -1;
  const P = { PW, PH, data, rev: 0,
    at(x, z) { const i = Math.floor((x / W + 0.5) * PW), j = Math.floor((z / H + 0.5) * PH); return i < 0 || j < 0 || i >= PW || j >= PH ? 0 : Math.min(1, data[j * PW + i] / 160); },
    rub(x, z) { const i = Math.floor((x / W + 0.5) * PW), j = Math.floor((z / H + 0.5) * PH); if (i < 3 || j < 3 || i >= PW - 3 || j >= PH - 3) return;
      const n = j * PW + i; if (n === last) return; last = n;
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const m = n + b * PW + a; data[m] = Math.min(255, data[m] + Math.round(20 * Math.exp(-(a * a + b * b) / 4.5))); } // a lane about as wide as the ball's shadow core
      P.rev++; },
    set(from) { if (from && from.length === data.length) data.set(from); else data.fill(0); last = -1; P.rev++; },
    clear() { data.fill(0); last = -1; P.rev++; },
    save() { return { d: data.slice(), last }; }, load(m) { data.set(m.d); last = m.last; }, // for looking ahead (rules/run.js escapes): the map exactly as it was, nothing redrawn
  };
  return P;
}
