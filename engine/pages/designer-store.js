// Where robert's own boards are kept. Always on this device (localStorage); also in the page's own store when the page runs as a
// claude.ai artifact (claude.use('db')), which is the same for his phone and his Mac. The newer copy of a board wins when the two differ.
// A board is also a short code (and a link ?b=...), for moving one by hand where the shared store is not there.
const KEY = 'daedalus-designs-v1', COL = 'boards';
const local = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const keepLocal = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* private mode: this session only */ } };

export function makeStore(onChange) {
  const all = local(); let db = null, where = 'this device';
  const S = { get where() { return where; },
    list: () => Object.values(all).filter((d) => !d.gone).sort((a, b) => b.t - a.t),
    get: (id) => all[id],
    save(d) { d.t = Date.now(); all[d.id] = JSON.parse(JSON.stringify(d)); keepLocal(all); if (db) db.collection(COL).doc(d.id).set({ json: JSON.stringify(all[d.id]), t: d.t }).catch(() => {}); },
    remove(id) { const d = all[id]; if (!d) return; d.gone = true; S.save(d); } }; // a removed board is kept as a tombstone, so the other device removes it too
  // the shared store, when there is one: it answers late (or never) and the page works without it
  (async () => { try { for (let i = 0; i < 30 && !(globalThis.claude && claude.use); i++) await new Promise((ok) => setTimeout(ok, 100)); if (!globalThis.claude || !claude.use) return; const h = await claude.use('db'); if (!h) return; db = h; where = 'phone and Mac';
    db.collection(COL).onSnapshot((snap) => { let changed = false; for (const doc of snap.docs) { const v = doc.data(); let d; try { d = JSON.parse(v.json); } catch (e) { continue; }
        const mine = all[d.id]; if (!mine || mine.t < d.t) { all[d.id] = d; changed = true; } }
      if (!snap.metadata || !snap.metadata.fromCache) for (const d of Object.values(all)) if (!snap.docs.some((s) => s.id === d.id)) db.collection(COL).doc(d.id).set({ json: JSON.stringify(d), t: d.t }).catch(() => {}); /* boards made here before the store answered go up once */
      if (changed) { keepLocal(all); onChange(); } }, () => {}); onChange(); } catch (e) { /* no shared store here */ } })();
  return S;
}
// a board as a short code: JSON, then base64 that survives a URL
export const toCode = (d) => btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromCode(s) { try { s = s.trim().replace(/^.*[?&]b=/, '').replace(/&.*$/, '').replace(/-/g, '+').replace(/_/g, '/'); const d = JSON.parse(decodeURIComponent(escape(atob(s)))); return d && d.plan && d.plan.start && d.plan.end && d.set ? d : null; } catch (e) { return null; } }
