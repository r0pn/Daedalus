// A record packed small enough to keep and to send: tilt numbers as signed deltas in a variable-length byte code, then
// base64. A held tilt costs one byte a step per axis; a 10 s run is ~5 KB. The packing is lossless: unpack(pack(r)) == r.
const B64 = typeof btoa === 'function' ? { to: (s) => btoa(s), from: (s) => atob(s) } : { to: (s) => Buffer.from(s, 'binary').toString('base64'), from: (s) => Buffer.from(s, 'base64').toString('binary') };

function zz(n) { return n >= 0 ? n * 2 : -n * 2 - 1; } const unzz = (u) => (u & 1 ? -(u + 1) / 2 : u / 2);
export function packInts(a, stride = 2) {
  const out = []; const prev = new Array(stride).fill(0);
  for (let i = 0; i < a.length; i++) { const k = i % stride; let u = zz(a[i] - prev[k]); prev[k] = a[i]; while (u >= 128) { out.push((u & 127) | 128); u = Math.floor(u / 128); } out.push(u); }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode.apply(null, out.slice(i, i + 8192)); return B64.to(s);
}
export function unpackInts(str, stride = 2) {
  const s = B64.from(str), a = [], prev = new Array(stride).fill(0); let u = 0, mul = 1;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u += (c & 127) * mul; if (c & 128) { mul *= 128; continue; } const k = a.length % stride; prev[k] += unzz(u); a.push(prev[k]); u = 0; mul = 1; }
  return a;
}
// a whole record as plain JSON with the long arrays packed
export function pack(rec) { return { ...rec, tilt: packInts(rec.tilt, 2), clock: packInts(rec.clock, 2), packed: 1 }; }
export function unpack(p) { if (!p.packed) return p; const r = { ...p, tilt: unpackInts(p.tilt, 2), clock: unpackInts(p.clock, 2) }; delete r.packed; return r; }
