/* Medihacker base: a small profile store (draft by Claude, 5 Dec 2026).
   get / update / subscribe / undo of the last change. Pure state, no DOM, no storage.

   Why: in r4 every handler mutated `profile` and then called saveProfile() and a render.
   With a store, a handler makes ONE call, and saving and rendering both listen for changes.

   update(fn, meta):
     fn receives the current profile and returns either
       - a new profile object, or
       - a result object from profile-model.js, like { ok, profile, ... }
     Returning the same object (or a result with ok:false) means "no change".
   meta:
     { label: 'Moved Sleep timing to Parked' }  text the UI can show on an Undo button
     { undoable: false }                          for resume point, view, voice settings: does not replace the
                                                  last undoable change (the change is also applied to the undo copy)
     { type: 'import' }                           passed to listeners so they can choose what to re-render
   Works as window.MHStore and as a Node module. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MHStore = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(k => deepFreeze(o[k]));
    }
    return o;
  }
  function unwrap(r, before) {
    if (r && typeof r === 'object' && 'ok' in r && 'profile' in r && !('format' in r)) return r.ok ? r.profile : before;
    return r;
  }

  /* opts:
       now()      clock for updatedAt (tests pass a fixed one)
       validate   function(profile) -> { ok, errors }. If given, an invalid result is refused.
       freeze     deep-freeze each state so stray mutation throws in strict mode (turn on in development)
       onError    called if a listener throws (listeners never break each other) */
  function createStore(initial, opts) {
    opts = opts || {};
    const clock = typeof opts.now === 'function' ? opts.now : () => new Date().toISOString();
    const freeze = opts.freeze ? deepFreeze : (x => x);
    let state = freeze(initial);
    let undoState = null;   // the state before the last undoable change
    let undoLabel = null;
    const listeners = new Set();

    function notify(next, prev, meta) {
      listeners.forEach(fn => {
        try { fn(next, prev, meta); }
        catch (e) { if (opts.onError) opts.onError(e); }
      });
    }

    function apply(fn, base) {
      const r = fn(base);
      return { next: unwrap(r, base), raw: r };
    }

    function update(fn, meta) {
      meta = Object.assign({ undoable: true }, meta);
      const before = state;
      const { next, raw } = apply(fn, before);
      if (next === undefined || next === null || next === before) return { changed: false, result: raw };
      let stamped = meta.stamp === false ? next : Object.assign({}, next, { updatedAt: clock() });
      if (opts.validate) {
        const v = opts.validate(stamped);
        if (!v.ok) return { changed: false, result: raw, errors: v.errors };
      }
      if (meta.undoable) {
        undoState = before;
        undoLabel = meta.label || null;
      } else if (undoState) {
        // Keep the undo copy in step, so undo never takes back a navigation or a setting.
        try {
          const r = apply(fn, undoState).next;
          if (r && r !== undoState) undoState = freeze(r);
        } catch (e) { /* if fn can't apply to the older state, keep the older state as it is */ }
      }
      state = freeze(stamped);
      notify(state, before, meta);
      return { changed: true, result: raw };
    }

    /* Swap in a whole profile (import, clear). Undoable by default, so "Undo import" works once. */
    function replace(next, meta) {
      return update(() => next, Object.assign({ type: 'replace' }, meta));
    }

    function undo() {
      if (!undoState) return false;
      const before = state;
      state = freeze(Object.assign({}, undoState, { updatedAt: clock() }));
      const label = undoLabel;
      undoState = null; undoLabel = null;
      notify(state, before, { type: 'undo', label, undoable: false });
      return true;
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return {
      get: () => state,
      update,
      replace,
      undo,
      canUndo: () => !!undoState,
      undoLabel: () => undoLabel,
      clearUndo: () => { undoState = null; undoLabel = null; },
      subscribe
    };
  }

  return { createStore, deepFreeze };
});
