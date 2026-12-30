// The game's bronze button (robert, first-release notes Dec 30: "bronze button, imperfect edges and corners, scuffed texture,
// embossed text; when clicking the button should slightly press down"). Look in shell/theme.css (.bronze); this only gives each
// button its own chipped outline, so no two read as the same stamped shape. Used by the game's cards and the rally dressed in the game.
let n = 0;
export function bronze(el, seed = ++n * 7919) {
  let s = seed >>> 0; const r = (a, b) => a + (b - a) * ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = (x, y) => `calc(${x}) calc(${y})`, c = () => r(1.5, 5).toFixed(1) + 'px', d = () => r(0, 1.6).toFixed(1) + 'px';
  const [a, b, e, f, g, h, i, j] = [c(), c(), c(), c(), c(), c(), c(), c()]; /* each corner chipped on its own */
  const top = [r(18, 40), r(55, 85)].map((x) => p(x.toFixed(0) + '%', d())), right = [p('100% - ' + d(), r(30, 70).toFixed(0) + '%')], bot = [r(60, 85), r(15, 40)].map((x) => p(x.toFixed(0) + '%', '100% - ' + d())), left = [p(d(), r(30, 70).toFixed(0) + '%')];
  el.style.clipPath = `polygon(${[p(a, '0px'), ...top, p('100% - ' + b, '0px'), p('100%', e), ...right, p('100%', '100% - ' + f), p('100% - ' + g, '100%'), ...bot, p(h, '100%'), p('0px', '100% - ' + i), ...left, p('0px', j)].join(',')})`;
  el.classList.add('bronze'); return el;
}
