// The race picture over the board: clock, the medal to chase, split gaps, the finish card with medal and tables, retry.
// Its own DOM and CSS; reads nothing from the run, the page hands it numbers.
import { fmt, fmtDelta, LADDER } from './medals.js';
import { SCOPES } from './records.js';

export const MEDAL_COL = { bronze: '#c08350', silver: '#c9ced3', gold: '#e9b934', author: '#4cc46a' };
const CSS = `
#rc-clock{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 30px);text-align:center;font:700 30px/1 ui-monospace,Menlo,monospace;letter-spacing:.04em;color:#fff6e8;text-shadow:0 2px 6px rgba(0,0,0,.75);pointer-events:none;font-variant-numeric:tabular-nums}
#rc-chase{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);text-align:center;font:600 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;color:rgba(255,246,232,.85);text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none}
#rc-chase i{display:inline-block;width:9px;height:9px;border-radius:50%;margin:0 5px -1px 0;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
#rc-split{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 54px);text-align:center;pointer-events:none;opacity:0;transition:opacity .25s}
#rc-split.on{opacity:1;transition:none}#rc-split b{display:inline-block;padding:8px 16px;border-radius:8px;font:800 22px/1 ui-monospace,Menlo,monospace;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 1px 2px rgba(0,0,0,.5);box-shadow:0 0 0 2px rgba(255,255,255,.85),0 4px 14px rgba(0,0,0,.55)}
#rc-split b.fast{background:#1f5fd6}#rc-split b.slow{background:#c81e1e}#rc-split b.same{background:#3a3a3a}
#rc-retry{all:unset;position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 24px);width:40px;height:40px;border-radius:50%;background:rgba(250,240,222,.2);color:#fff6e8;font:600 20px/40px -apple-system,system-ui,sans-serif;text-align:center;z-index:6}
#rc-ghost{all:unset;position:fixed;right:58px;top:calc(env(safe-area-inset-top,0px) + 30px);padding:6px 9px;border-radius:999px;background:rgba(250,240,222,.2);color:#fff6e8;font:600 10px/1 -apple-system,system-ui,sans-serif;letter-spacing:.05em;z-index:6}
#rc-note{position:fixed;left:0;right:0;top:40%;text-align:center;pointer-events:none;font:600 14px/1.5 ui-monospace,Menlo,monospace;letter-spacing:.12em;color:rgba(255,246,232,.95);text-shadow:0 1px 3px rgba(0,0,0,.8);opacity:0;transition:opacity .3s}#rc-note.on{opacity:1}
#rc-card{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) scale(.96);width:min(300px,86vw);padding:18px 16px 14px;border-radius:16px;background:rgba(24,16,10,.88);color:#fbf0dc;box-shadow:0 12px 40px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;z-index:7;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#rc-card.on{opacity:1;pointer-events:auto;transform:translate(-50%,-50%) scale(1)}
#rc-card .t{font:700 34px/1 ui-monospace,Menlo,monospace;text-align:center;font-variant-numeric:tabular-nums}
#rc-card .m{display:flex;justify-content:center;align-items:center;gap:8px;margin:10px 0 4px;font:600 13px/1 -apple-system,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
#rc-card .m i{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 -3px 5px rgba(0,0,0,.35),inset 0 2px 3px rgba(255,255,255,.45)}
#rc-card .d{text-align:center;font:600 12px/1.4 ui-monospace,Menlo,monospace;opacity:.9}#rc-card .d .fast{color:#7fb0ff}#rc-card .d .slow{color:#ff8a8a}#rc-card .new{color:#ffd76a}
#rc-card .ladder{display:flex;justify-content:center;gap:10px;margin:10px 0 8px;font:500 10px/1.3 ui-monospace,Menlo,monospace;opacity:.9}#rc-card .ladder span{text-align:center}#rc-card .ladder i{display:block;margin:0 auto 3px;width:10px;height:10px;border-radius:50%;opacity:.35}#rc-card .ladder .won i{opacity:1}
#rc-card .tabs{display:flex;gap:4px;justify-content:center;margin:10px 0 6px}#rc-card .tabs span{padding:4px 7px;border-radius:999px;background:rgba(250,240,222,.12);font-size:10px;text-transform:capitalize}#rc-card .tabs span.on{background:rgba(250,240,222,.9);color:#3a2414}
#rc-card table{width:100%;border-collapse:collapse;font:500 11px/1.5 ui-monospace,Menlo,monospace}#rc-card td{padding:0 4px}#rc-card td.r{text-align:right}#rc-card tr.me{color:#ffd76a}#rc-card .off{text-align:center;font:500 11px/1.45 -apple-system,system-ui,sans-serif;opacity:.8;padding:6px 4px;min-height:60px}
#rc-card .btns{display:flex;gap:8px;margin-top:12px}#rc-card button{all:unset;flex:1;text-align:center;padding:11px 0;border-radius:999px;background:rgba(250,240,222,.92);color:#3a2414;font:600 14px/1 -apple-system,system-ui,sans-serif}#rc-card button.sec{background:rgba(250,240,222,.18);color:#fbf0dc}
`;
const dot = (m) => `<i style="background:${MEDAL_COL[m]}"></i>`;

export function makeHud(on = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const clock = el('div', 'rc-clock', '0.00'), chase = el('div', 'rc-chase'), split = el('div', 'rc-split'), note = el('div', 'rc-note'), card = el('div', 'rc-card');
  const retry = el('button', 'rc-retry', '&#x21bb;'), ghostB = el('button', 'rc-ghost', 'ghost: best');
  retry.onclick = (e) => { e.stopPropagation(); on.retry && on.retry(); }; ghostB.onclick = (e) => { e.stopPropagation(); on.ghost && on.ghost(); };
  let splitT = 0, scope = 'local';
  const H = {
    clock(t) { clock.textContent = fmt(t); },
    chase(next, best) { chase.innerHTML = (next ? dot(next.medal) + next.medal + ' ' + fmt(next.t) : dot('author') + 'all medals') + (best != null ? ' &nbsp; best ' + fmt(best) : ''); },
    ghostLabel(s) { ghostB.textContent = 'ghost: ' + s; },
    split(d, i, n) { clearTimeout(splitT); const c = Math.abs(d) < 0.005 ? 'same' : d < 0 ? 'fast' : 'slow'; split.innerHTML = `<b class="${c}">${fmtDelta(d)}</b>`; split.classList.add('on'); splitT = setTimeout(() => split.classList.remove('on'), 2200); },
    note(s, ms = 900) { note.textContent = s || ''; note.classList.toggle('on', !!s); if (s && ms) setTimeout(() => { if (note.textContent === s) note.classList.remove('on'); }, ms); },
    // r = { t, medal, times, prev, isBest, rank, tries, key, hasNext }
    async finish(r, tables, profile) {
      const same = r.prev != null && Math.abs(r.t - r.prev) < 0.005; const d = r.prev == null ? '<span class="new">first finish</span>' : same ? `best ${fmt(r.prev)} &nbsp;equal` : r.isBest ? `<span class="new">new best</span> <span class="fast">${fmtDelta(r.t - r.prev)}</span>` : `best ${fmt(r.prev)} <span class="slow">${fmtDelta(r.t - r.prev)}</span>`;
      const lad = LADDER.filter((k) => r.times[k] != null).map((k) => `<span class="${r.t <= r.times[k] + 1e-9 ? 'won' : ''}">${dot(k)}${fmt(r.times[k])}</span>`).join('');
      card.innerHTML = `<div class="t">${fmt(r.t)}</div><div class="m">${r.medal ? dot(r.medal) + r.medal : 'no medal'}</div><div class="d">${d}<br>try ${r.tries}</div><div class="ladder">${lad}</div>
        <div class="tabs">${SCOPES.map((s) => `<span data-s="${s}" class="${s === scope ? 'on' : ''}">${s}</span>`).join('')}</div><div class="rows"></div>
        <div class="btns"><button class="sec" data-b="next">${r.hasNext ? 'Next board' : 'Boards'}</button><button data-b="retry">Retry</button></div>`;
      card.querySelectorAll('.tabs span').forEach((s) => (s.onclick = () => { scope = s.dataset.s; card.querySelectorAll('.tabs span').forEach((x) => x.classList.toggle('on', x === s)); rows(); }));
      card.querySelector('[data-b=retry]').onclick = () => on.retry && on.retry(); card.querySelector('[data-b=next]').onclick = () => on.next && on.next();
      const rows = async () => {
        const box = card.querySelector('.rows'), a = await tables.top(r.key, scope, 'all');
        if (a.live) box.innerHTML = '<table>' + a.rows.slice(0, 5).map((x) => `<tr class="${x.date === r.date ? 'me' : ''}"><td>${x.place}</td><td>${x.medal ? dot(x.medal).replace('<i', '<i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + MEDAL_COL[x.medal] + '"') : ''} ${x.name}</td><td class="r">${fmt(x.t)}</td></tr>`).join('') + '</table>';
        else box.innerHTML = `<div class="off">${scope === 'world' ? 'World' : (a.place || 'Your ' + scope)} table: offline for now.<br>${a.waiting ? 'Your best is kept, packed and ready to send (' + profile.platform + ').' : 'Finish a run to have one ready.'}</div>`;
      };
      await rows(); card.classList.add('on');
    },
    hideCard() { card.classList.remove('on'); },
    get cardOn() { return card.classList.contains('on'); },
  };
  return H;
}
