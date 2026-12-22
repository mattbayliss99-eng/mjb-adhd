/* Medihacker base: async storage adapters (draft by Claude, 5 Dec 2026).

   Interface (every method returns a Promise, so a packaged app can use real files):
     kind                 'web-local' | 'memory' | 'app-local'
     load()      -> { status, data?, raw?, code?, message? }
                    status: 'empty'       nothing stored yet
                            'ok'          data = parsed object (NOT yet validated; run MHModel.parseImportObject)
                            'recovered'   a save was cut off; the newer complete copy was used
                            'corrupt'     stored text could not be read; raw = the text, kept in a side slot
                            'unavailable' storage is blocked or missing (private mode, policy, etc.)
     save(profile) -> { ok, code?, message?, intact? }   intact:true means the previous save is untouched
     clear()     -> { ok, code?, message? }
     readUnreadable() -> string | null   the quarantined text after a 'corrupt' load, so the app can offer a download
     discardUnreadable() -> { ok }
     keepAside(raw) -> { ok }        keep a copy of stored text the app can't use (newer version); never replaces an existing kept copy

   Safe write: write the new text to a temp slot, then to the main slot, then remove the temp slot.
   On load, a complete temp copy wins (it is the newest), so a save cut off half way loses nothing.
   (localStorage.setItem is atomic per key, so on the web this mainly matters for the packaged-app file
   version. The same order is kept everywhere so behaviour and tests match.)

   Every adapter runs its operations one at a time, in order, so two quick saves never interleave.
   Works as window.MHStorage and as a Node module. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MHStorage = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const KEY = 'mjb.medihacker.mybuild.v0.3';
  const TMP_KEY = KEY + '.tmp';
  const UNREADABLE_KEY = KEY + '.unreadable';
  const PROBE_KEY = KEY + '.probe';
  const EPOCH_KEY = KEY + '.epoch';   // r7 integrated (Grok): changes on every Clear, so an older open tab cannot save over a cleared build

  const MESSAGES = {
    quota: 'This device is out of space for My build. Your last save is still there. Save a private backup file to keep your latest changes.',
    blocked: 'This browser is blocking storage (often private browsing). My build will last until you close this tab. Save a private backup file to keep it.',
    serialise: 'Something in My build could not be saved. Your last save is still there.',
    corrupt: 'The My build saved on this device could not be read. It has been kept aside, not deleted. You can download it or start fresh.',
    unavailable: 'Saving is not set up in this version of the app yet.',
    stale: 'My build was cleared or replaced in another tab or window. This tab will not save over it. Reload this page to carry on.',
    clearFailed: 'Could not clear My build on this device. Your build is still saved here. Try again, or close other tabs and try again.',
    unknown: 'Could not save on this device. Your last save is still there. Save a private backup file instead.'
  };

  function classify(e) {
    if (!e) return 'unknown';
    const name = e.name || '';
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014) return 'quota';
    if (name === 'SecurityError' || name === 'InvalidAccessError') return 'blocked';
    if (e.code && MESSAGES[e.code]) return e.code;
    return 'unknown';
  }
  const fail = (code, extra) => Object.assign({ ok: false, code, message: MESSAGES[code] || MESSAGES.unknown }, extra);
  function tryParse(text) {
    if (typeof text !== 'string' || !text) return { ok: false };
    try { const v = JSON.parse(text); return (v && typeof v === 'object' && !Array.isArray(v)) ? { ok: true, value: v } : { ok: false }; }
    catch (e) { return { ok: false }; }
  }
  function serialise(profile) {
    try { const t = JSON.stringify(profile); return typeof t === 'string' ? { ok: true, text: t } : { ok: false }; }
    catch (e) { return { ok: false }; }
  }
  /* Runs async tasks one at a time, in order. A failing task never blocks the next one. */
  function createQueue() {
    let tail = Promise.resolve();
    return function run(task) {
      const p = tail.then(task, task);
      tail = p.then(() => undefined, () => undefined);
      return p;
    };
  }

  /* A tiny key-value core shared by the web and memory adapters.
     kv: { get(key) -> string|null, set(key, text), remove(key) }  (sync or async; errors are thrown) */
  /* opts.validate(obj) -> boolean: the profile check (schema + migration) used before a temp or main copy is promoted.
     Without it, any readable JSON object counts (r7-01 behaviour). */
  function createKvAdapter(kind, getKv, opts) {
    opts = opts || {};
    const run = createQueue();
    const valid = v => { if (!opts.validate) return true; try { return !!opts.validate(v); } catch (e) { return false; } };
    let knownEpoch;   // the epoch this tab last loaded or cleared; undefined until first read
    const newEpoch = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    async function readEpoch(kv) { try { const e = await kv.get(EPOCH_KEY); return e == null ? '' : String(e); } catch (e) { return ''; } }

    async function load() {
      return run(async () => {
        const kv = await getKv();
        if (!kv) return { status: 'unavailable', code: 'blocked', message: MESSAGES.blocked };
        let main, tmp;
        knownEpoch = await readEpoch(kv);
        try { main = await kv.get(KEY); tmp = await kv.get(TMP_KEY); }
        catch (e) { return { status: 'unavailable', code: classify(e), message: MESSAGES[classify(e)] || MESSAGES.unknown }; }
        if (main == null && tmp == null) return { status: 'empty' };
        const t = tryParse(tmp), m = tryParse(main);
        const tValid = t.ok && valid(t.value), mValid = m.ok && valid(m.value);
        // Recovery must protect the original even when BOTH copies are damaged.
        // Verify the side copy before replacing an invalid main with a valid temp.
        async function preserve(raw) {
          try {
            if ((await kv.get(UNREADABLE_KEY)) == null) await kv.set(UNREADABLE_KEY, raw);
            return (await kv.get(UNREADABLE_KEY)) === raw;
          } catch (e) { return false; }
        }
        if (tValid) {
          if (main != null && !mValid && !(await preserve(main))) {
            // No safe place to put the original. Leave both copies in place.
            return { status: 'corrupt', raw: main, code: 'corrupt', message: MESSAGES.corrupt };
          }
          try {
            await kv.set(KEY, tmp);
            if ((await kv.get(KEY)) === tmp) await kv.remove(TMP_KEY);
          } catch (e) { /* the valid temp still supplies this session */ }
          return { status: 'recovered', data: t.value, raw: tmp };
        }
        if (mValid) {
          if (tmp != null && await preserve(tmp)) {
            try { await kv.remove(TMP_KEY); } catch (e) { /* valid main still available */ }
          }
          return { status: 'ok', data: m.value, raw: main, ...(tmp == null ? {} : { note: 'temp-invalid' }) };
        }
        // Preserve the actual bytes from a lone interrupted save, even empty text.
        const raw = main == null ? tmp : main;
        await preserve(raw);
        return { status: 'corrupt', raw, code: 'corrupt', message: MESSAGES.corrupt };
      });
    }

    async function save(profile) {
      return run(async () => {
        const kv = await getKv();
        if (!kv) return fail('blocked', { intact: true });
        const s = serialise(profile);
        if (!s.ok) return fail('serialise', { intact: true });
        if (knownEpoch === undefined) knownEpoch = await readEpoch(kv);
        if ((await readEpoch(kv)) !== knownEpoch) return fail('stale', { intact: true });
        try { await kv.set(TMP_KEY, s.text); }
        catch (e) { try { await kv.remove(TMP_KEY); } catch (e2) { /* ignore */ } return fail(classify(e), { intact: true }); }
        try { await kv.set(KEY, s.text); }
        catch (e) {
          // Main slot unchanged. Drop the temp copy so the next load does not promote a save the person was told failed.
          try { await kv.remove(TMP_KEY); } catch (e2) { /* ignore */ }
          return fail(classify(e), { intact: true });
        }
        try { await kv.remove(TMP_KEY); } catch (e) { /* harmless: identical copy */ }
        return { ok: true };
      });
    }

    async function clear() {
      return run(async () => {
        const kv = await getKv();
        if (!kv) return { ok: true };
        try { await kv.remove(KEY); await kv.remove(TMP_KEY); await kv.remove(UNREADABLE_KEY); }
        catch (e) { return fail(classify(e), { clearFailed: true, message: MESSAGES.clearFailed }); }
        // Verify: some browsers swallow errors. If anything is still there, report failure, not success.
        try { if ((await kv.get(KEY)) != null || (await kv.get(TMP_KEY)) != null || (await kv.get(UNREADABLE_KEY)) != null) return fail('unknown', { clearFailed: true, message: MESSAGES.clearFailed }); }
        catch (e) { return fail(classify(e), { clearFailed: true, message: MESSAGES.clearFailed }); }
        const ep = newEpoch();
        try { await kv.set(EPOCH_KEY, ep); } catch (e) { /* cleared; other tabs still see the removal through the storage event */ }
        knownEpoch = await readEpoch(kv);
        return { ok: true };
      });
    }

    async function readUnreadable() {
      return run(async () => { const kv = await getKv(); if (!kv) return null; try { return await kv.get(UNREADABLE_KEY); } catch (e) { return null; } });
    }
    async function discardUnreadable() {
      return run(async () => { const kv = await getKv(); if (!kv) return { ok: true }; try { await kv.remove(UNREADABLE_KEY); return { ok: true }; } catch (e) { return fail(classify(e)); } });
    }
    /* Keep a copy of stored text the app cannot use (e.g. made by a newer version) before anything can replace it.
       An existing kept copy is never overwritten. */
    async function keepAside(raw) {
      return run(async () => {
        const kv = await getKv();
        if (!kv || raw == null) return fail('blocked');
        try { if ((await kv.get(UNREADABLE_KEY)) == null) await kv.set(UNREADABLE_KEY, String(raw)); return { ok: true }; }
        catch (e) { return fail(classify(e)); }
      });
    }

    /* After another tab changed or cleared the build and this tab reloaded its state, accept the current epoch. */
    async function adoptEpoch() { return run(async () => { const kv = await getKv(); if (kv) knownEpoch = await readEpoch(kv); return knownEpoch; }); }
    return { kind, load, save, clear, readUnreadable, discardUnreadable, keepAside, adoptEpoch };
  }

  /* Web: window.localStorage (or any object with getItem/setItem/removeItem, for tests).
     Storage access is checked once with a probe write, because Safari private mode and some policies
     let you READ localStorage but throw on write, and some throw on simply touching window.localStorage. */
  function createWebLocalStorageAdapter(storage, opts) {
    let resolved; // undefined = not checked yet, null = unavailable
    function getKv() {
      if (resolved !== undefined) return resolved;
      let s = storage;
      if (!s) { try { s = root.localStorage; } catch (e) { s = null; } }
      if (s) {
        try { s.setItem(PROBE_KEY, '1'); s.removeItem(PROBE_KEY); }
        catch (e) { if (classify(e) !== 'quota') s = null; } // full but readable is still usable for load
      }
      resolved = s ? { get: k => s.getItem(k), set: (k, v) => s.setItem(k, v), remove: k => s.removeItem(k) } : null;
      return resolved;
    }
    return createKvAdapter('web-local', getKv, opts);
  }

  /* In-memory: for tests, for "blocked storage" fallback, and for an incognito-style session.
     opts.failNext(op) lets tests inject an error: return an Error to throw for that operation. */
  function createMemoryStorageAdapter(opts) {
    opts = opts || {};
    const map = new Map();
    const maybeFail = (op, key) => { const e = opts.failNext && opts.failNext(op, key); if (e) throw e; };
    const kv = {
      get: k => { maybeFail('get', k); return map.has(k) ? map.get(k) : null; },
      set: (k, v) => { maybeFail('set', k); map.set(k, String(v)); },
      remove: k => { maybeFail('remove', k); map.delete(k); }
    };
    const a = createKvAdapter('memory', () => kv, opts);
    a._dump = () => new Map(map); // tests only
    return a;
  }

  /* Packaged app (stub). Pass a bridge from the native shell:
       bridge.readText(name) -> Promise<string|null>
       bridge.writeText(name, text) -> Promise<void>      (should fsync before resolving)
       bridge.rename(from, to) -> Promise<void>           (atomic replace on the same volume)
       bridge.remove(name) -> Promise<void>
     The file version uses "write temp file, then rename over the main file", which is atomic on
     Android, iOS, Windows and Linux file systems. With no bridge every call reports 'unavailable'. */
  function createPackagedAppAdapter(bridge, opts) {
    opts = opts || {};
    const valid = v => { if (!opts.validate) return true; try { return !!opts.validate(v); } catch (e) { return false; } };
    const MAIN = 'mybuild-v0.3.json', TMP = MAIN + '.tmp', UNREADABLE = MAIN + '.unreadable';
    const run = createQueue();
    if (!bridge) {
      const no = async () => fail('unavailable');
      return { kind: 'app-local', load: async () => ({ status: 'unavailable', code: 'unavailable', message: MESSAGES.unavailable }), save: no, clear: no, readUnreadable: async () => null, discardUnreadable: no, keepAside: no };
    }
    const read = async n => { try { return await bridge.readText(n); } catch (e) { return null; } };
    return {
      kind: 'app-local',
      load: () => run(async () => {
        const main = await read(MAIN), tmp = await read(TMP);
        if (main == null && tmp == null) return { status: 'empty' };
        const m = tryParse(main), t = tryParse(tmp);
        if (m.ok && (valid(m.value) || !(t.ok && valid(t.value)))) { if (tmp != null) { try { await bridge.remove(TMP); } catch (e) { /* ignore */ } } return { status: 'ok', data: m.value, raw: main }; }
        if (t.ok && valid(t.value)) { try { await bridge.rename(TMP, MAIN); } catch (e) { /* ignore */ } return { status: 'recovered', data: t.value, raw: tmp }; }
        try { if ((await read(UNREADABLE)) == null) await bridge.writeText(UNREADABLE, String(main)); } catch (e) { /* ignore */ }
        return { status: 'corrupt', raw: String(main), code: 'corrupt', message: MESSAGES.corrupt };
      }),
      save: profile => run(async () => {
        const s = serialise(profile);
        if (!s.ok) return fail('serialise', { intact: true });
        try { await bridge.writeText(TMP, s.text); await bridge.rename(TMP, MAIN); return { ok: true }; }
        catch (e) { try { await bridge.remove(TMP); } catch (e2) { /* ignore */ } return fail(classify(e), { intact: true }); }
      }),
      clear: () => run(async () => {
        try { for (const n of [MAIN, TMP, UNREADABLE]) { try { await bridge.remove(n); } catch (e) { /* missing is fine */ } } return { ok: true }; }
        catch (e) { return fail(classify(e)); }
      }),
      readUnreadable: () => run(() => read(UNREADABLE)),
      keepAside: raw => run(async () => { try { if ((await read(UNREADABLE)) == null) await bridge.writeText(UNREADABLE, String(raw)); return { ok: true }; } catch (e) { return fail(classify(e)); } }),
      discardUnreadable: () => run(async () => { try { await bridge.remove(UNREADABLE); } catch (e) { /* ignore */ } return { ok: true }; })
    };
  }

  /* Autosave: listens to a store and saves the latest profile.
     - Changes inside `delayMs` are merged into one save (typing a name does not save on every key).
     - Never two saves at once; if the profile changes during a save, one more save runs after it.
     - onStatus({ state: 'saving' | 'saved' | 'error', code?, message? }) for the "Saved on this device" badge.
     - paused: true while the stored profile is unreadable or from a newer version, so nothing overwrites it
       until the person decides. Call resume() after they choose.
     The app should call flush() on 'pagehide' and when visibility becomes 'hidden'. */
  function createAutosave(store, adapter, opts) {
    opts = opts || {};
    const delay = opts.delayMs == null ? 250 : opts.delayMs;
    const onStatus = opts.onStatus || (() => {});
    const setT = opts.setTimeout || ((f, ms) => setTimeout(f, ms));
    const clearT = opts.clearTimeout || (t => clearTimeout(t));
    let timer = null, inFlight = null, dirty = false, paused = !!opts.paused, lastResult = null;

    async function saveNow() {
      if (paused) return { ok: false, code: 'paused' };
      if (inFlight) { dirty = true; return inFlight; }
      dirty = false;
      onStatus({ state: 'saving' });
      inFlight = adapter.save(store.get()).then(r => {
        lastResult = r;
        onStatus(r.ok ? { state: 'saved' } : { state: 'error', code: r.code, message: r.message });
        return r;
      });
      const r = await inFlight;
      inFlight = null;
      if (dirty) return saveNow();
      return r;
    }
    function schedule() {
      dirty = true;              // remembered while paused, so resume() + flush() saves the latest
      if (paused) return;
      if (timer) clearT(timer);
      if (delay <= 0) { timer = null; saveNow(); return; }
      timer = setT(() => { timer = null; saveNow(); }, delay);
    }
    const unsubscribe = store.subscribe((next, prev, meta) => { if (!meta || meta.persist !== false) schedule(); });
    return {
      /* Save now if anything changed since the last save (or always, with { force: true }).
         Without changes it does nothing, so a page reload never writes back data the person (or a test) just cleared. */
      flush(o) {
        if (timer) { clearT(timer); timer = null; }
        if (paused) return Promise.resolve({ ok: false, code: 'paused' });
        if (!(o && o.force) && !dirty && !inFlight) return Promise.resolve(lastResult || { ok: true, skipped: true });
        return saveNow();
      },
      isDirty: () => dirty,
      pause() { paused = true; if (timer) { clearT(timer); timer = null; } },
      resume() { paused = false; },
      isPaused: () => paused,
      lastResult: () => lastResult,
      dispose() { unsubscribe(); if (timer) clearT(timer); }
    };
  }

  return {
    KEY, TMP_KEY, UNREADABLE_KEY, EPOCH_KEY, MESSAGES,
    createWebLocalStorageAdapter, createMemoryStorageAdapter, createPackagedAppAdapter, createAutosave, classify
  };
});
