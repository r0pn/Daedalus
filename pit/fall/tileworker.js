// One tile-making worker (world.js startTileWorkers): makes the tile asked for and hands its arrays back without copying them.
// Its first message is the hollows' fill (built without fill.js: the page already carries it once).
import { makeTile, setFill } from './world.js';
self.onmessage = (e) => { if (e.data.fill !== undefined) { setFill(e.data.fill); return; }
  const { ti, tj, key } = e.data, t = makeTile(ti, tj); self.postMessage({ key, HY: t.HY, SN: t.SN, MG: t.MG, IN: t.IN }, [t.HY.buffer, t.SN.buffer, t.MG.buffer, t.IN.buffer]); };
