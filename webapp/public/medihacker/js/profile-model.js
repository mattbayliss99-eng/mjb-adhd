/* Medihacker base: "My build" profile model (draft by Claude, 5 Dec 2026, for merge into r4+).
   Format 0.4 uses the existing storage key. Catalogue versions are separate.

   Rules this file keeps:
   - Pure functions only. No DOM, no storage, no clock unless you pass one (opts.now).
   - Nothing here mutates its input. Every change returns a NEW profile object.
     (r4 mutated in place. compat-r4.js gives the old mutating calls if you need them during the switch.)
   - Every profile this file creates or returns passes the schema (see tests/schema.test.js).

   Works as a browser global (window.MHModel) and as a Node module (require('./profile-model.js')). */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MHModel = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const FORMAT = 'mjb-medihacker-profile';
  const FORMAT_VERSION = '0.4';   // r7-04: 0.4 adds perk profiles (loadouts[], activeLoadoutId)
  const CONTENT_VERSION = '0.3.4';  // New saves only. Preserve version history on import.
  const LEGACY_FORMAT = 'mjb-medihacker-build';

  /* Input caps. Schema limits are copied here. Two limits are stricter than the schema and are marked "local". */
  const CAPS = {
    fileBytes: 512 * 1024,        // local: import size limit (bytes, not characters)
    ratings: 60,
    firstSteps: 60,
    passportItems: 20,
    pinnedNotes: 20,
    userQuestions: 20,
    medicineQuestions: 20,
    helpsMe: 40,
    itemText: 200,
    noteText: 300,
    longText: 600,
    selectedAreas: 30,
    label: 40,
    loadoutPerGroup: 30,          // local: the schema has no limit here
    resumeText: 80,
    passportItemId: 60,
    voiceId: 200,
    profiles: 5,                  // r7-04: saved builds (perk profiles); same as content maxSavedBuilds
    profileId: 40
  };

  const LOADOUT_GROUPS = ['toDiscuss', 'currentlyUsing', 'parked'];
  const LOADOUT_LABELS = { toDiscuss: 'To discuss', currentlyUsing: 'Currently using', parked: 'Parked' };
  const LOADOUT_SOFT_LIMIT = 6;   // "To discuss" only. More is allowed and never blocked.

  const RATING_STATES = ['not-rated', 'no-difficulty', 'rated'];
  const RATING_LEVELS = ['a-little', 'somewhat', 'hard', 'very-hard'];
  const LEVEL_LABELS = { 'a-little': 'A little', 'somewhat': 'Somewhat', 'hard': 'Hard', 'very-hard': 'Very hard' };
  const ROUTES = ['can-try', 'need-help', 'leave-today'];
  const ROUTE_LABELS = { 'can-try': 'I can try this', 'need-help': 'I need help getting started', 'leave-today': "I'll leave this for today" };

  /* The schema enum has 5 audiences. r4 listed 4 ("other" was missing). */
  const AUDIENCES = ['employer-or-education', 'family', 'clinician', 'me', 'other'];
  const AUDIENCE_LABELS = { 'employer-or-education': 'Work or education', 'family': 'Family', 'clinician': 'Clinician', 'me': 'Just for me', 'other': 'Someone else' };
  /* Passport allowlist by audience. Anything not listed never reaches a passport.
     An unknown audience falls back to the MOST restrictive list, never a wider one. */
  const PASSPORT_ALLOWLIST = {
    'employer-or-education': ['adjustments', 'whatHelps', 'limits', 'expectations'],
    'other': ['adjustments', 'whatHelps', 'limits', 'expectations'],
    'family': ['adjustments', 'whatHelps', 'limits', 'expectations', 'aboutMe'],
    'clinician': ['aboutMe', 'adjustments', 'whatHelps', 'limits', 'expectations', 'questionsForClinician'],
    'me': ['aboutMe', 'adjustments', 'whatHelps', 'limits', 'expectations', 'questionsForClinician']
  };
  const MOST_RESTRICTIVE_AUDIENCE = 'employer-or-education';
  const SENSITIVE_SECTIONS = ['ratings', 'medicines', 'aboutMe', 'questionsForClinician'];
  const SECTION_LABELS = {
    adjustments: 'Adjustments that help', whatHelps: 'What helps me', limits: 'Limits, in my own words',
    expectations: 'Realistic expectations', aboutMe: 'About me', questionsForClinician: "Questions I'd like to discuss"
  };
  /* Section id "expectations" is stored in the schema field passport.capacityNotes. */
  const EXPECTATIONS_FIELD = 'capacityNotes';

  const SECTIONS = ['start', 'areas', 'tree', 'card', 'first-step', 'build', 'passport', 'backup'];
  const VIEWS = ['tree', 'list'];
  const INCLUDE_IDS = ['aboutMe', 'adjustments', 'whatHelps', 'limits', 'expectations', 'questionsForClinician',
    'displayName', 'difficultyAreas', 'ratings', 'medicines'];

  /* Allowed keys, copied from the schema (additionalProperties: false). */
  const KEYS = {
    top: ['format', 'formatVersion', 'contentVersion', 'buildId', 'label', 'createdAt', 'updatedAt', 'loadout',
      'userQuestions', 'acknowledgements', 'starterBuildId', 'tutorialProgress', 'passport', 'ratings', 'selectedAreas',
      'firstSteps', 'resume', 'pinnedNotes', 'voicePreferences', 'passportExportChoices', 'loadouts', 'activeLoadoutId'],
    loadoutEntry: ['id', 'label', 'currentlyUsing', 'toDiscuss', 'parked'],
    loadout: ['currentlyUsing', 'toDiscuss', 'parked', 'medicineQuestions', 'helpsMe'],
    passport: ['displayName', 'aboutMe', 'whatHelps', 'adjustmentsThatHelp', 'capacityNotes', 'questionsForClinician',
      'audience', 'adjustments', 'limits'],
    passportItem: ['id', 'text', 'sourcePerkId', 'ownWords'],
    rating: ['state', 'level', 'note'],
    firstStep: ['perkId', 'action', 'route', 'helpedOnHardDay', 'note', 'chosenAt'],
    resume: ['sectionId', 'perkId', 'view', 'scrollAnchor', 'updatedAt'],
    pinnedNote: ['id', 'text', 'perkId'],
    voicePreferences: ['voiceId', 'rate', 'volume', 'enabled'],
    passportExportChoices: ['audience', 'include'],
    medicineQuestion: ['perkId', 'question'],
    helpsMe: ['perkId', 'text']
  };

  /* ---------- small helpers ---------- */
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = v => typeof v === 'string';
  const isBool = v => typeof v === 'boolean';
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const isDomainId = v => isStr(v) && /^dom-[a-z0-9-]+$/.test(v);
  const isPerkId = v => isStr(v) && /^perk-[a-z0-9-]+$/.test(v);
  const isLoadoutId = v => isStr(v) && /^lo-[a-z0-9-]{1,40}$/.test(v);
  const isVersion2 = v => isStr(v) && /^\d+\.\d+$/.test(v);
  const isVersion3 = v => isStr(v) && /^\d+\.\d+\.\d+$/.test(v);
  /* JSON Schema maxLength counts code points, not UTF-16 units. "🚀" is 1, not 2. */
  const cpLen = s => Array.from(s).length;
  const cpSlice = (s, n) => Array.from(s).slice(0, n).join('');
  const isDateTime = v => isStr(v) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i.test(v) && !Number.isNaN(Date.parse(v));
  const pick = (o, keys) => { const out = {}; keys.forEach(k => { if (o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined) out[k] = o[k]; }); return out; };
  const clone = v => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

  function nowIso(opts) { return (opts && typeof opts.now === 'function') ? opts.now() : new Date().toISOString(); }
  function randomId(opts) {
    if (opts && typeof opts.randomId === 'function') return opts.randomId();
    const a = new Uint8Array(8);
    const c = root.crypto;
    if (c && c.getRandomValues) c.getRandomValues(a);
    else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return 'p-' + Array.from(a).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function byteLength(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  }
  function compareVersions(a, b) {
    const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d < 0 ? -1 : 1;
    }
    return 0;
  }

  /* ---------- blank profile ---------- */
  function defaultIncludeFor(audience) {
    const allowed = PASSPORT_ALLOWLIST[audience] || PASSPORT_ALLOWLIST[MOST_RESTRICTIVE_AUDIENCE];
    return allowed.filter(s => !SENSITIVE_SECTIONS.includes(s));
  }

  function createBlankProfile(opts) {
    const t = nowIso(opts);
    return {
      format: FORMAT,
      formatVersion: FORMAT_VERSION,
      contentVersion: CONTENT_VERSION,
      buildId: randomId(opts),
      createdAt: t,
      updatedAt: t,
      starterBuildId: null,
      selectedAreas: [],
      ratings: {},
      loadout: { currentlyUsing: [], toDiscuss: [], parked: [], medicineQuestions: [], helpsMe: [] },
      loadouts: [{ id: 'lo-1', currentlyUsing: [], toDiscuss: [], parked: [] }],
      activeLoadoutId: 'lo-1',
      firstSteps: [],
      resume: { sectionId: 'start', perkId: null, view: 'tree', scrollAnchor: null, updatedAt: t },
      pinnedNotes: [],
      passport: { aboutMe: '', adjustments: [], whatHelps: [], limits: [], capacityNotes: '' },
      passportExportChoices: { audience: MOST_RESTRICTIVE_AUDIENCE, include: defaultIncludeFor(MOST_RESTRICTIVE_AUDIENCE) }
    };
  }

  function ratingLabel(r) {
    if (!r || r.state === 'not-rated') return 'Not rated';
    if (r.state === 'no-difficulty') return "I don't have this difficulty";
    return LEVEL_LABELS[r.level] || 'Rated';
  }

  /* ---------- validation (schema 0.3.1, hand-written, no dependencies) ----------
     Returns { ok, errors[], warnings[] }. Errors are plain-English sentences the app can show.
     known = { domainIds?, perkIds? }: ids in the current content library. Unknown ids are warnings, not errors. */
  function validateProfile(p, known) {
    const errors = [], warnings = [];
    const err = m => errors.push(m), warn = m => warnings.push(m);
    known = known || {};
    const kd = known.domainIds ? new Set(known.domainIds) : null;
    const kp = known.perkIds ? new Set(known.perkIds) : null;
    const knownDomain = (id) => { if (kd && !kd.has(id)) warn('Area no longer listed: ' + id); };
    const knownPerk = (id) => { if (kp && !kp.has(id)) warn('Card no longer listed: ' + id); };
    const extraKeys = (o, allowed, where) => Object.keys(o).forEach(k => { if (!allowed.includes(k)) err('Unexpected field "' + k + '" in ' + where + '.'); });
    const text = (v, max, what) => { if (!isStr(v)) { err(what + ' must be text.'); return false; } if (cpLen(v) > max) { err(what + ' is too long (max ' + max + ' characters).'); return false; } return true; };
    const list = (v, max, what) => { if (!Array.isArray(v)) { err(what + ' must be a list.'); return false; } if (max != null && v.length > max) { err('Too many items in ' + what + ' (max ' + max + ').'); return false; } return true; };
    const nullableStr = (v, what, max) => { if (v === null) return; text(v, max == null ? Infinity : max, what); };

    if (!isObj(p)) return { ok: false, errors: ['The file is not a Medihacker profile.'], warnings };
    extraKeys(p, KEYS.top, 'the profile');
    if (p.format !== FORMAT) err('This is not a Medihacker "My build" backup file.');
    if (p.formatVersion !== FORMAT_VERSION) err('Unsupported profile version: ' + String(p.formatVersion));
    if (!isVersion3(p.contentVersion)) err('Missing or invalid contentVersion.');
    if (!isDateTime(p.createdAt)) err('Missing or invalid createdAt.');
    if (p.updatedAt !== undefined && !isDateTime(p.updatedAt)) err('Invalid updatedAt.');
    if (p.buildId !== undefined && !isStr(p.buildId)) err('Invalid buildId.');
    if (p.label !== undefined) text(p.label, CAPS.label, 'The build name');
    if (p.starterBuildId !== undefined) nullableStr(p.starterBuildId, 'starterBuildId');

    // ratings
    if (!isObj(p.ratings)) err('Missing ratings.');
    else {
      const keys = Object.keys(p.ratings);
      if (keys.length > CAPS.ratings) err('Too many ratings (max ' + CAPS.ratings + ').');
      for (const k of keys) {
        const r = p.ratings[k];
        if (!isDomainId(k)) { err('Invalid area id in ratings: ' + k); continue; }
        knownDomain(k);
        if (!isObj(r) || !RATING_STATES.includes(r.state)) { err('Invalid rating state for ' + k + '.'); continue; }
        extraKeys(r, KEYS.rating, 'rating ' + k);
        if (r.state === 'rated' && !RATING_LEVELS.includes(r.level)) err('Rated area ' + k + ' needs a level.');
        if (r.state !== 'rated' && 'level' in r) err('Only rated areas can have a level (' + k + ').');
        if (r.note !== undefined) text(r.note, CAPS.itemText, 'Rating note for ' + k);
      }
    }

    // selectedAreas
    if (p.selectedAreas !== undefined && list(p.selectedAreas, CAPS.selectedAreas, 'selected areas')) {
      p.selectedAreas.forEach(a => { if (!isDomainId(a)) err('Invalid selected area: ' + String(a)); else knownDomain(a); });
    }

    // firstSteps
    if (p.firstSteps !== undefined && list(p.firstSteps, CAPS.firstSteps, 'first steps')) {
      p.firstSteps.forEach((f, i) => {
        const n = '#' + (i + 1);
        if (!isObj(f)) { err('Invalid first step ' + n + '.'); return; }
        extraKeys(f, KEYS.firstStep, 'first step ' + n);
        if (!isPerkId(f.perkId)) err('Invalid card id in first step ' + n + '.'); else knownPerk(f.perkId);
        if (!ROUTES.includes(f.route)) err('Invalid route in first step ' + n + '.');
        if (!isStr(f.action)) err('First step ' + n + ' has no action.'); else text(f.action, CAPS.itemText, 'First step ' + n);
        if (!isDateTime(f.chosenAt)) err('First step ' + n + ' has no valid date.');
        if (f.helpedOnHardDay !== undefined && !isBool(f.helpedOnHardDay)) err('Invalid helpedOnHardDay in first step ' + n + '.');
        if (f.note !== undefined) text(f.note, CAPS.itemText, 'First step note ' + n);
      });
    }

    // loadout
    if (p.loadout !== undefined) {
      if (!isObj(p.loadout)) err('Invalid loadout.');
      else {
        extraKeys(p.loadout, KEYS.loadout, 'the loadout');
        const seen = new Set();
        for (const g of LOADOUT_GROUPS) {
          const arr = p.loadout[g];
          if (arr === undefined) continue;
          if (!list(arr, CAPS.loadoutPerGroup, LOADOUT_LABELS[g])) continue;
          arr.forEach(id => {
            if (!isStr(id)) { err('Invalid card id in ' + LOADOUT_LABELS[g] + '.'); return; }
            // Schema allows any string here. Content ids are perk-*, so anything else is only a warning.
            if (!isPerkId(id)) warn('Unusual card id in ' + LOADOUT_LABELS[g] + ': ' + id);
            if (seen.has(id)) warn('A card was listed in more than one group; the first group is kept.');
            seen.add(id);
            knownPerk(id);
          });
        }
        const mq = p.loadout.medicineQuestions;
        if (mq !== undefined && list(mq, CAPS.medicineQuestions, 'medicine questions')) {
          mq.forEach((q, i) => {
            if (!isObj(q) || !isPerkId(q.perkId)) { err('Invalid medicine question #' + (i + 1) + '.'); return; }
            extraKeys(q, KEYS.medicineQuestion, 'medicine question #' + (i + 1));
            if (q.question !== undefined) text(q.question, CAPS.noteText, 'Medicine question #' + (i + 1));
          });
        }
        const hm = p.loadout.helpsMe;
        if (hm !== undefined && list(hm, CAPS.helpsMe, '"This helps me"')) {
          hm.forEach((h, i) => {
            if (!isObj(h)) { err('Invalid "This helps me" item #' + (i + 1) + '.'); return; }
            extraKeys(h, KEYS.helpsMe, '"This helps me" item #' + (i + 1));
            text(h.text, CAPS.itemText, '"This helps me" item #' + (i + 1));
            if (h.perkId !== undefined) nullableStr(h.perkId, '"This helps me" card id');
          });
        }
      }
    }

    // loadouts (0.4): 1-5 saved builds, unique ids, the active one must exist
    if (p.loadouts !== undefined || p.activeLoadoutId !== undefined) {
      if (list(p.loadouts, CAPS.profiles, 'saved builds')) {
        if (!p.loadouts.length) err('There must be at least one saved build.');
        const ids = new Set();
        p.loadouts.forEach((e, i) => {
          const n = 'saved build #' + (i + 1);
          if (!isObj(e)) { err('Invalid ' + n + '.'); return; }
          extraKeys(e, KEYS.loadoutEntry, n);
          if (!isLoadoutId(e.id)) err('Invalid id in ' + n + '.');
          else if (ids.has(e.id)) err('Two saved builds share an id.');
          ids.add(e.id);
          if (e.label !== undefined) text(e.label, CAPS.label, 'The name of ' + n);
          LOADOUT_GROUPS.forEach(g => {
            if (!list(e[g], CAPS.loadoutPerGroup, LOADOUT_LABELS[g] + ' in ' + n)) return;
            e[g].forEach(id => { if (!isStr(id)) err('Invalid card id in ' + n + '.'); else knownPerk(id); });
          });
        });
        if (!isLoadoutId(p.activeLoadoutId) || !ids.has(p.activeLoadoutId)) err('The saved build in use is missing.');
      }
    } else if (p.formatVersion === FORMAT_VERSION) err('Missing saved builds.');

    // userQuestions
    if (p.userQuestions !== undefined && list(p.userQuestions, CAPS.userQuestions, 'your questions')) {
      p.userQuestions.forEach((q, i) => text(q, CAPS.noteText, 'Question #' + (i + 1)));
    }

    // acknowledgements, tutorialProgress (schema allows extra keys here)
    if (p.acknowledgements !== undefined) {
      const a = p.acknowledgements;
      if (!isObj(a)) err('Invalid acknowledgements.');
      else {
        ['notMedicalAdvice', 'notADiagnosis'].forEach(k => { if (a[k] !== undefined && !isBool(a[k])) err('Invalid acknowledgement ' + k + '.'); });
        if (a.knownEffectEntries !== undefined && (!Array.isArray(a.knownEffectEntries) || !a.knownEffectEntries.every(isStr))) err('Invalid knownEffectEntries.');
      }
    }
    if (p.tutorialProgress !== undefined) {
      const t = p.tutorialProgress;
      if (!isObj(t)) err('Invalid tutorialProgress.');
      else {
        if (t.lastStage !== undefined && !Number.isInteger(t.lastStage)) err('Invalid tutorial stage.');
        if (t.completed !== undefined && !isBool(t.completed)) err('Invalid tutorial completed flag.');
      }
    }

    // passport
    if (p.passport !== undefined) {
      const pp = p.passport;
      if (!isObj(pp)) err('Invalid passport.');
      else {
        extraKeys(pp, KEYS.passport, 'the passport');
        if (pp.displayName !== undefined) text(pp.displayName, CAPS.label, 'Display name');
        if (pp.aboutMe !== undefined) text(pp.aboutMe, CAPS.longText, 'About me');
        if (pp.capacityNotes !== undefined) text(pp.capacityNotes, CAPS.longText, 'Realistic expectations');
        if (pp.audience !== undefined && !AUDIENCES.includes(pp.audience)) err('Unknown passport audience.');
        for (const key of ['adjustments', 'whatHelps', 'limits', 'adjustmentsThatHelp']) {
          const arr = pp[key];
          if (arr === undefined) continue;
          if (!list(arr, CAPS.passportItems, 'passport ' + key)) continue;
          arr.forEach((it, i) => {
            if (!isObj(it) || !isStr(it.id) || !isStr(it.text)) { err('Invalid passport item in ' + key + '.'); return; }
            extraKeys(it, KEYS.passportItem, 'a passport item');
            text(it.id, CAPS.passportItemId, 'Passport item id');
            text(it.text, CAPS.itemText, 'Passport item in ' + key);
            if (it.sourcePerkId !== undefined) nullableStr(it.sourcePerkId, 'Passport item source');
            if (it.ownWords !== undefined && !isBool(it.ownWords)) err('Invalid ownWords flag in ' + key + '.');
          });
        }
        if (pp.questionsForClinician !== undefined && list(pp.questionsForClinician, CAPS.userQuestions, 'questions for a clinician')) {
          pp.questionsForClinician.forEach((q, i) => text(q, CAPS.noteText, 'Clinician question #' + (i + 1)));
        }
      }
    }

    // resume
    if (p.resume !== undefined) {
      const r = p.resume;
      if (!isObj(r)) err('Invalid resume point.');
      else {
        extraKeys(r, KEYS.resume, 'the resume point');
        if (r.sectionId !== undefined && text(r.sectionId, CAPS.resumeText, 'Resume section') && !SECTIONS.includes(r.sectionId)) warn('Unknown resume section; starting at the beginning.');
        if (r.perkId !== undefined) nullableStr(r.perkId, 'Resume card');
        if (r.view !== undefined && !VIEWS.includes(r.view)) err('Invalid resume view.');
        if (r.scrollAnchor !== undefined) nullableStr(r.scrollAnchor, 'Resume anchor', CAPS.resumeText);
        if (r.updatedAt !== undefined && !isDateTime(r.updatedAt)) err('Invalid resume date.');
      }
    }

    // pinnedNotes
    if (p.pinnedNotes !== undefined && list(p.pinnedNotes, CAPS.pinnedNotes, 'pinned notes')) {
      p.pinnedNotes.forEach((n, i) => {
        if (!isObj(n) || !isStr(n.id)) { err('Invalid pinned note #' + (i + 1) + '.'); return; }
        extraKeys(n, KEYS.pinnedNote, 'pinned note #' + (i + 1));
        text(n.text, CAPS.noteText, 'Pinned note #' + (i + 1));
        if (n.perkId !== undefined) nullableStr(n.perkId, 'Pinned note card');
      });
    }

    // voicePreferences
    if (p.voicePreferences !== undefined) {
      const v = p.voicePreferences;
      if (!isObj(v)) err('Invalid voice settings.');
      else {
        extraKeys(v, KEYS.voicePreferences, 'voice settings');
        if (v.voiceId !== undefined) nullableStr(v.voiceId, 'Voice', CAPS.voiceId);
        if (v.rate !== undefined && !(isNum(v.rate) && v.rate >= 0.5 && v.rate <= 2)) err('Voice speed must be between 0.5 and 2.');
        if (v.volume !== undefined && v.volume !== null && !(isNum(v.volume) && v.volume >= 0 && v.volume <= 1)) err('Voice volume must be between 0 and 1.');
        if (v.enabled !== undefined && !isBool(v.enabled)) err('Invalid voice enabled flag.');
      }
    }

    // passportExportChoices
    if (p.passportExportChoices !== undefined) {
      const c = p.passportExportChoices;
      if (!isObj(c)) err('Invalid passport choices.');
      else {
        extraKeys(c, KEYS.passportExportChoices, 'passport choices');
        if (c.audience !== undefined && !AUDIENCES.includes(c.audience)) err('Unknown passport audience.');
        if (c.include !== undefined && (!Array.isArray(c.include) || !c.include.every(x => INCLUDE_IDS.includes(x)))) err('Unknown passport section.');
      }
    }

    return { ok: errors.length === 0, errors: Array.from(new Set(errors)), warnings: Array.from(new Set(warnings)) };
  }

  /* ---------- normalise ----------
     Makes a 0.3-shaped object safe for the app: fills optional containers, removes fields the schema
     does not allow, de-duplicates. It does NOT invent answers: a bad rating stays bad and validation rejects it.
     Returns { profile, notes[] }. */
  function normaliseProfile(input, opts) {
    const notes = [];
    if (!isObj(input)) return { profile: input, notes };
    const src = clone(input);
    const blank = createBlankProfile(Object.assign({}, opts, { randomId: () => (isStr(src.buildId) ? src.buildId : randomId(opts)) }));
    const dropped = Object.keys(src).filter(k => !KEYS.top.includes(k));
    if (dropped.length) notes.push('Some extra data this version does not use was left out (' + dropped.join(', ') + ').');
    const p = Object.assign({}, blank, pick(src, KEYS.top));

    if (p.label === null || (isStr(p.label) && !p.label.trim())) delete p.label;
    if (!Array.isArray(p.selectedAreas)) p.selectedAreas = [];
    else p.selectedAreas = Array.from(new Set(p.selectedAreas));
    if (!Array.isArray(p.firstSteps)) p.firstSteps = [];
    if (!Array.isArray(p.pinnedNotes)) p.pinnedNotes = [];

    // loadout
    const lo = isObj(src.loadout) ? src.loadout : {};
    p.loadout = Object.assign({}, blank.loadout, pick(lo, KEYS.loadout));
    let movedDup = false;
    const seen = new Set();
    LOADOUT_GROUPS.forEach(g => {
      if (!Array.isArray(p.loadout[g])) { p.loadout[g] = []; return; }
      p.loadout[g] = p.loadout[g].filter(id => { if (seen.has(id)) { movedDup = true; return false; } seen.add(id); return true; });
    });
    if (movedDup) notes.push('A support was listed in more than one group. It was kept in the first group only.');
    ['medicineQuestions', 'helpsMe'].forEach(k => { if (!Array.isArray(p.loadout[k])) p.loadout[k] = []; });

    // loadouts (0.4). Kept as given (validation refuses more than 5); the active entry is rebuilt from loadout + label.
    if (Array.isArray(src.loadouts)) {
      const ids = new Set();
      p.loadouts = src.loadouts.filter(isObj).map(e => {
        const out = pick(e, KEYS.loadoutEntry);
        LOADOUT_GROUPS.forEach(g => { out[g] = Array.isArray(out[g]) ? Array.from(new Set(out[g])) : []; });
        if (out.label === null || (isStr(out.label) && !out.label.trim())) delete out.label;
        return out;
      }).filter(e => { if (ids.has(e.id)) { notes.push('Two saved builds had the same id; the second was left out.'); return false; } ids.add(e.id); return true; });
    }

    // passport: r3/r4 wrote "expectations"; the schema field is "capacityNotes".
    const pps = isObj(src.passport) ? src.passport : {};
    const pp = Object.assign({}, blank.passport, pick(pps, KEYS.passport));
    if (isStr(pps.expectations) && pps.expectations.trim() && !(isStr(pps.capacityNotes) && pps.capacityNotes.trim())) {
      pp.capacityNotes = pps.expectations;
    }
    // Deprecated alias: merge adjustmentsThatHelp into adjustments (schema note), by id, up to the cap.
    if (Array.isArray(pps.adjustmentsThatHelp)) {
      const ids = new Set((Array.isArray(pp.adjustments) ? pp.adjustments : []).map(x => x && x.id));
      pp.adjustments = (Array.isArray(pp.adjustments) ? pp.adjustments : []).concat(pps.adjustmentsThatHelp.filter(x => x && !ids.has(x.id))).slice(0, CAPS.passportItems);
      delete pp.adjustmentsThatHelp;
    }
    ['adjustments', 'whatHelps', 'limits'].forEach(k => { if (!Array.isArray(pp[k])) pp[k] = []; });
    p.passport = pp;

    // resume
    const rs = isObj(src.resume) ? src.resume : {};
    p.resume = Object.assign({}, blank.resume, pick(rs, KEYS.resume));
    if (!SECTIONS.includes(p.resume.sectionId)) p.resume.sectionId = 'start';
    if (!VIEWS.includes(p.resume.view)) p.resume.view = 'tree';

    if (isObj(src.voicePreferences)) p.voicePreferences = pick(src.voicePreferences, KEYS.voicePreferences);
    if (isObj(src.passportExportChoices)) {
      const c = pick(src.passportExportChoices, KEYS.passportExportChoices);
      if (Array.isArray(c.include)) c.include = Array.from(new Set(c.include));
      p.passportExportChoices = Object.assign({}, blank.passportExportChoices, c);
    }
    return { profile: syncActive(p), notes };
  }

  /* ---------- perk profiles (saved builds, 0.4) ----------
     loadouts[] holds every saved build. `loadout` (groups) and `label` are the ACTIVE build's working copy, so all
     existing loadout code keeps working. syncActive() copies the working copy back into loadouts[active]; every
     loadout change, name change and normalise goes through it, so the two can't drift apart. */
  function entryFrom(id, label, lo) {
    const e = { id };
    if (isStr(label) && label.trim()) e.label = label;
    LOADOUT_GROUPS.forEach(g => { e[g] = ((lo && lo[g]) || []).slice(); });
    return e;
  }
  function syncActive(p) {
    if (!isObj(p)) return p;
    const list = Array.isArray(p.loadouts) && p.loadouts.length ? p.loadouts : [{ id: 'lo-1' }];
    const activeId = list.some(e => isObj(e) && e.id === p.activeLoadoutId) ? p.activeLoadoutId : list[0].id;
    const loadouts = list.map(e => (isObj(e) && e.id === activeId) ? entryFrom(activeId, p.label, p.loadout) : e);
    return Object.assign({}, p, { loadouts, activeLoadoutId: activeId });
  }
  function profileName(e, i) { return (e && isStr(e.label) && e.label) ? e.label : 'Build ' + (i + 1); }
  function cleanName(text) { const c = isStr(text) ? text.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim() : ''; return c ? cpSlice(c, CAPS.label) : ''; }
  /* [{ id, name, named, active, count }] in order. */
  function listProfiles(profile) {
    const p = syncActive(profile);
    return p.loadouts.map((e, i) => ({ id: e.id, name: profileName(e, i), named: !!e.label, active: e.id === p.activeLoadoutId,
      count: LOADOUT_GROUPS.reduce((n, g) => n + (e[g] || []).length, 0) }));
  }
  function activeProfileId(profile) { return syncActive(profile).activeLoadoutId; }
  function useEntry(p, e) {   // make entry e the active working copy (shared medicineQuestions/helpsMe kept)
    const lo = Object.assign({}, p.loadout);
    LOADOUT_GROUPS.forEach(g => { lo[g] = (e[g] || []).slice(); });
    const next = Object.assign({}, p, { loadout: lo, activeLoadoutId: e.id });
    if (e.label) next.label = e.label; else delete next.label;
    return next;
  }
  /* New saved build. opts: { label, copy: true (copy the current one) | false (start empty) }. Becomes active.
     Returns { ok, profile, id, error? }. The 6th is refused. */
  function createProfile(profile, opts) {
    opts = opts || {};
    const p = syncActive(profile);
    if (p.loadouts.length >= CAPS.profiles) return { ok: false, profile, error: 'You can keep up to ' + CAPS.profiles + ' saved builds. Delete one first.' };
    let n = p.loadouts.length + 1, id;
    do { id = 'lo-' + n++; } while (p.loadouts.some(e => e.id === id));
    const label = cleanName(opts.label);
    const cur = p.loadouts.find(e => e.id === p.activeLoadoutId);
    const e = opts.copy ? entryFrom(id, label, cur) : entryFrom(id, label, {});
    const next = useEntry(Object.assign({}, p, { loadouts: p.loadouts.concat([e]) }), e);
    return { ok: true, profile: syncActive(next), id };
  }
  function switchProfile(profile, id) {
    const p = syncActive(profile);
    if (id === p.activeLoadoutId) return { ok: true, profile, changed: false };
    const e = p.loadouts.find(x => x.id === id);
    if (!e) return { ok: false, profile, error: 'That saved build no longer exists.' };
    return { ok: true, profile: syncActive(useEntry(p, e)), changed: true };
  }
  function renameProfile(profile, id, text) {
    const p = syncActive(profile);
    const i = p.loadouts.findIndex(x => x.id === id);
    if (i < 0) return { ok: false, profile, error: 'That saved build no longer exists.' };
    const label = cleanName(text);
    if (id === p.activeLoadoutId) { const r = setLabel(p, label); return { ok: true, profile: r.profile, truncated: cpLen(isStr(text) ? text.trim() : '') > CAPS.label }; }
    const e = Object.assign({}, p.loadouts[i]);
    if (label) e.label = label; else delete e.label;
    const loadouts = p.loadouts.slice(); loadouts[i] = e;
    return { ok: true, profile: Object.assign({}, p, { loadouts }), truncated: cpLen(isStr(text) ? text.trim() : '') > CAPS.label };
  }
  /* Delete a saved build. The last one can't be deleted (clear it instead). Deleting the active one switches to the
     first remaining build. Returns { ok, profile, name, error? }. */
  function deleteProfile(profile, id) {
    const p = syncActive(profile);
    const i = p.loadouts.findIndex(x => x.id === id);
    if (i < 0) return { ok: false, profile, error: 'That saved build no longer exists.' };
    if (p.loadouts.length === 1) return { ok: false, profile, error: 'This is your only saved build, so it can\'t be deleted. You can empty it instead.' };
    const name = profileName(p.loadouts[i], i);
    const loadouts = p.loadouts.filter(x => x.id !== id);
    let next = Object.assign({}, p, { loadouts });
    if (id === p.activeLoadoutId) next = useEntry(next, loadouts[0]);
    return { ok: true, profile: syncActive(next), name };
  }

  /* ---------- migration ----------
     One table, keyed "format@formatVersion". Each step returns { data, notes } at the next version.
     To add 0.4 later: add 'mjb-medihacker-profile@0.3': v03to04 and bump FORMAT_VERSION. Nothing else changes.

     OQ-29: what does a legacy allocation of 0 mean? In 0.1/0.2, allocation was a points budget, so 0 meant
     "no points spent here", not "I said I don't have this difficulty". Default here: leave it Not rated
     (no key), and tell the person. Pass { legacyZero: 'no-difficulty' } to keep r4's reading. */
  function migrateLegacy(old, opts) {
    opts = opts || {};
    const legacyZero = opts.legacyZero === 'no-difficulty' ? 'no-difficulty' : 'not-rated';
    const notes = [];
    const p = createBlankProfile(opts);
    if (isDateTime(old.createdAt)) p.createdAt = old.createdAt;
    p.starterBuildId = isStr(old.starterBuildId) ? old.starterBuildId : null;
    const zeros = [];
    const alloc = isObj(old.allocation) ? old.allocation : {};
    for (const [dom, val] of Object.entries(alloc)) {
      if (!isDomainId(dom) || !isNum(val)) continue;
      if (val <= 0) {
        zeros.push(dom);
        if (legacyZero === 'no-difficulty') p.ratings[dom] = { state: 'no-difficulty' };
        continue;
      }
      if (val === 1) p.ratings[dom] = { state: 'rated', level: 'a-little' };
      else if (val <= 3) p.ratings[dom] = { state: 'rated', level: 'somewhat' };
      else if (val === 4) p.ratings[dom] = { state: 'rated', level: 'hard' };
      else p.ratings[dom] = { state: 'rated', level: 'very-hard' };
    }
    if (zeros.length) {
      notes.push(legacyZero === 'not-rated'
        ? 'Older builds used points. ' + zeros.length + ' area(s) had 0 points, so they are left as Not rated. You can answer them again.'
        : 'Older builds used points. ' + zeros.length + ' area(s) with 0 points were read as "I don\'t have this difficulty".');
    }
    if (isObj(old.loadout)) {
      const seen = new Set();
      LOADOUT_GROUPS.forEach(g => {
        const arr = Array.isArray(old.loadout[g]) ? old.loadout[g] : [];
        p.loadout[g] = arr.filter(id => isPerkId(id) && !seen.has(id) && seen.add(id)).slice(0, CAPS.loadoutPerGroup);
      });
    }
    if (isStr(old.label) && old.label.trim()) p.label = cpSlice(old.label.trim(), CAPS.label);
    if (old.shareCode) notes.push('The older share code was not imported (share codes are not in the first release).');
    if (isObj(old.passport)) {
      const pp = old.passport;
      if (isStr(pp.aboutMe)) p.passport.aboutMe = cpSlice(pp.aboutMe, CAPS.longText);
      const toItems = (arr, prefix) => (Array.isArray(arr) ? arr : []).slice(0, CAPS.passportItems).map((x, i) =>
        isStr(x) ? { id: prefix + '-' + i, text: cpSlice(x, CAPS.itemText), ownWords: true }
          : (isObj(x) && isStr(x.note) ? { id: prefix + '-' + i, text: cpSlice(x.note, CAPS.itemText), ownWords: true } : null)).filter(Boolean);
      p.passport.whatHelps = toItems(pp.whatHelps, 'legacy-helps');
      p.passport.adjustments = toItems(pp.adjustmentsThatHelp, 'legacy-adj');
      if (isStr(pp.capacityNotes)) p.passport.capacityNotes = cpSlice(pp.capacityNotes, CAPS.longText);
      if (Array.isArray(pp.difficultyPoints) && pp.difficultyPoints.length) notes.push('Older difficulty points were not carried into the passport, because a passport never shows ratings.');
    }
    notes.unshift('Imported an older Medihacker build (version ' + String(old.formatVersion || '?') + ') and converted it to My build ' + FORMAT_VERSION + '.');
    return { profile: syncActive(p), notes };
  }

  /* 0.3 -> 0.4: the one loadout becomes saved build 1 (keeping its name). Ratings, first steps and the Passport are
     untouched because they stay shared. Nothing is dropped. */
  function v03to04(d) {
    const lo = isObj(d.loadout) ? d.loadout : {};
    const data = Object.assign({}, d, { formatVersion: '0.4', loadouts: [entryFrom('lo-1', isStr(d.label) ? cpSlice(d.label, CAPS.label) : undefined, lo)], activeLoadoutId: 'lo-1' });
    return { data, notes: ['Updated to My build 0.4: your build is now saved build 1. You can add up to ' + (CAPS.profiles - 1) + ' more.'] };
  }

  const MIGRATIONS = {
    'mjb-medihacker-build@0.1': (d, o) => { const m = migrateLegacy(d, o); return { data: m.profile, notes: m.notes }; },
    'mjb-medihacker-build@0.2': (d, o) => { const m = migrateLegacy(d, o); return { data: m.profile, notes: m.notes }; },
    'mjb-medihacker-profile@0.3': d => v03to04(d)
    // 'mjb-medihacker-profile@0.4': v04to05,   <- next format version goes here
  };
  const CURRENT_KEY = FORMAT + '@' + FORMAT_VERSION;

  /* Bring any known file up to the current version. Returns { ok, data?, notes[], kind, code?, errors[] }.
     code: 'not-medihacker' | 'newer-version' | 'unsupported-version' */
  function migrate(data, opts) {
    const notes = [];
    if (!isObj(data)) return { ok: false, code: 'not-medihacker', errors: ['This file is not a Medihacker backup.'], notes };
    let cur = data, kind = data.format === LEGACY_FORMAT ? 'legacy' : 'current';
    for (let guard = 0; guard < 10; guard++) {
      const key = String(cur.format) + '@' + String(cur.formatVersion);
      if (key === CURRENT_KEY) return { ok: true, data: cur, notes, kind };
      if (cur.format !== FORMAT && cur.format !== LEGACY_FORMAT) return { ok: false, code: 'not-medihacker', errors: ['This is not a Medihacker "My build" backup file.'], notes };
      if (cur.format === FORMAT && isVersion2(cur.formatVersion) && compareVersions(cur.formatVersion, FORMAT_VERSION) > 0) {
        return { ok: false, code: 'newer-version', errors: ['This backup was made by a newer version of Medihacker (profile version ' + cur.formatVersion + '). Update the app to open it. Nothing on this device was changed.'], notes };
      }
      const step = MIGRATIONS[key];
      if (!step) return { ok: false, code: 'unsupported-version', errors: ['This backup uses profile version ' + String(cur.formatVersion) + ', which this version cannot read.'], notes };
      const r = step(cur, opts);
      notes.push.apply(notes, r.notes || []);
      cur = r.data;
    }
    return { ok: false, code: 'unsupported-version', errors: ['This backup could not be converted.'], notes };
  }

  /* ---------- import / export ---------- */
  /* Takes an already-parsed object (e.g. from storage). Same result shape as parseImport. */
  function parseImportObject(data, known, opts) {
    const m = migrate(data, opts);
    if (!m.ok) return { ok: false, code: m.code, profile: null, kind: m.kind || null, errors: m.errors, warnings: [], notes: m.notes || [] };
    const n = normaliseProfile(m.data, opts);
    const v = validateProfile(n.profile, known);
    return {
      ok: v.ok, code: v.ok ? null : 'invalid', profile: v.ok ? n.profile : null, kind: m.kind === 'legacy' ? 'legacy' : 'v0.3',
      errors: v.errors, warnings: v.warnings, notes: m.notes.concat(n.notes)
    };
  }

  /* Parse an imported file's text. Returns { ok, code, profile, kind, errors[], warnings[], notes[] }.
     It never touches storage: the old profile stays until the app swaps it in after the person confirms. */
  function parseImport(text, known, opts) {
    const fail = (code, msg) => ({ ok: false, code, profile: null, kind: null, errors: [msg], warnings: [], notes: [] });
    if (!isStr(text)) return fail('no-content', 'No file content.');
    if (byteLength(text) > CAPS.fileBytes) return fail('too-large', 'This file is too large to be a Medihacker backup (max 512 KB).');
    let data;
    try { data = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { return fail('invalid-json', 'This file is not valid JSON.'); }
    return parseImportObject(data, known, opts);
  }

  /* Export the whole profile as a versioned backup file (JSON text). Normalised first so the file matches
     the schema. It still exports if validation fails: the person's own data is never held back. */
  function exportBackup(profile, opts) {
    const n = normaliseProfile(profile, opts);
    const copy = n.profile;
    copy.updatedAt = nowIso(opts);
    return JSON.stringify(copy, null, 2);
  }

  /* ---------- loadout (pure; a card sits in at most one group) ---------- */
  function groupOf(profile, perkId) {
    const lo = (profile && profile.loadout) || {};
    return LOADOUT_GROUPS.find(g => Array.isArray(lo[g]) && lo[g].includes(perkId)) || null;
  }
  function withLoadout(profile, fn) {
    const lo = Object.assign({}, (profile && profile.loadout) || {});
    LOADOUT_GROUPS.forEach(g => { lo[g] = Array.isArray(lo[g]) ? lo[g].slice() : []; });
    fn(lo);
    return syncActive(Object.assign({}, profile, { loadout: lo }));
  }
  /* Returns a new profile without the card in any group. */
  function removeFromLoadout(profile, perkId) {
    return withLoadout(profile, lo => { LOADOUT_GROUPS.forEach(g => { lo[g] = lo[g].filter(id => id !== perkId); }); });
  }
  /* Put a card in a group (moving it out of any other). Returns { ok, profile, changed, overSoftLimit, from, error? }.
     If the target group is full the profile is returned UNCHANGED (r4 removed the card first and then failed). */
  function setLoadoutGroup(profile, perkId, group, opts) {
    if (!LOADOUT_GROUPS.includes(group)) return { ok: false, profile, changed: false, error: 'Unknown group.' };
    if (!isPerkId(perkId)) return { ok: false, profile, changed: false, error: 'Unknown card.' };
    const from = groupOf(profile, perkId);
    const lo = (profile && profile.loadout) || {};
    const targetLen = Array.isArray(lo[group]) ? lo[group].length : 0;
    if (from === group) return { ok: true, profile, changed: false, from, overSoftLimit: group === 'toDiscuss' && targetLen > LOADOUT_SOFT_LIMIT };
    if (targetLen >= CAPS.loadoutPerGroup) return { ok: false, profile, changed: false, from, error: 'That group is full (' + CAPS.loadoutPerGroup + '). Move something out first.' };
    const index = opts && Number.isInteger(opts.index) ? opts.index : null;
    const next = withLoadout(profile, l => {
      LOADOUT_GROUPS.forEach(g => { l[g] = l[g].filter(id => id !== perkId); });
      if (index === null || index >= l[group].length) l[group].push(perkId);
      else l[group].splice(Math.max(0, index), 0, perkId);
    });
    return { ok: true, profile: next, changed: true, from, overSoftLimit: group === 'toDiscuss' && next.loadout[group].length > LOADOUT_SOFT_LIMIT };
  }
  /* Reorder inside a group (for drag or "move up/down" buttons). Returns { ok, profile, changed }. */
  function moveWithinGroup(profile, perkId, toIndex) {
    const g = groupOf(profile, perkId);
    if (!g) return { ok: false, profile, changed: false, error: 'That card is not in My build.' };
    const arr = profile.loadout[g];
    const from = arr.indexOf(perkId);
    const to = Math.max(0, Math.min(arr.length - 1, toIndex | 0));
    if (from === to) return { ok: true, profile, changed: false };
    const next = withLoadout(profile, l => { l[g].splice(from, 1); l[g].splice(to, 0, perkId); });
    return { ok: true, profile: next, changed: true };
  }
  function loadoutCounts(profile) {
    const out = {};
    LOADOUT_GROUPS.forEach(g => { out[g] = ((profile && profile.loadout && profile.loadout[g]) || []).length; });
    return out;
  }

  /* ---------- small setters the UI needs (pure) ---------- */
  /* Build name: trimmed, control characters removed, max 40 code points. Empty removes it. */
  function setLabel(profile, text) {
    const clean = isStr(text) ? text.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const next = Object.assign({}, profile);
    if (!clean) { delete next.label; return { ok: true, profile: syncActive(next), truncated: false, cleared: true }; }
    const truncated = cpLen(clean) > CAPS.label;
    next.label = truncated ? cpSlice(clean, CAPS.label) : clean;
    return { ok: true, profile: syncActive(next), truncated, cleared: false };
  }
  /* key: 'not-rated' | 'no-difficulty' | one of RATING_LEVELS. A note on the rating is kept. */
  function setRating(profile, domainId, key) {
    if (!isDomainId(domainId)) return { ok: false, profile, error: 'Unknown area.' };
    const prev = (profile.ratings || {})[domainId];
    let r;
    if (key === 'not-rated' || key === 'no-difficulty') r = { state: key };
    else if (RATING_LEVELS.includes(key)) r = { state: 'rated', level: key };
    else return { ok: false, profile, error: 'Unknown rating.' };
    if (prev && isStr(prev.note)) r.note = prev.note;
    const ratings = Object.assign({}, profile.ratings, { [domainId]: r });
    if (Object.keys(ratings).length > CAPS.ratings) return { ok: false, profile, error: 'Too many rated areas.' };
    return { ok: true, profile: Object.assign({}, profile, { ratings }) };
  }
  /* Resume point. Unknown sections fall back to 'start'. */
  function setResume(profile, patch, opts) {
    const r = Object.assign({}, profile.resume, patch, { updatedAt: nowIso(opts) });
    if (!SECTIONS.includes(r.sectionId)) r.sectionId = 'start';
    if (!VIEWS.includes(r.view)) r.view = 'tree';
    return Object.assign({}, profile, { resume: r });
  }

  /* ---------- passport projection ----------
     Built fresh, field by field, from the allowlist. Never a copy of the profile with fields removed.
     It can only contain: format, formatVersion, audience, and sections of {id, heading, items:[{text}] | text}.
     Ratings, loadout, build name (label), medicines, ids, notes and first steps can never appear. */
  function projectPassport(profile, audience, include) {
    const aud = AUDIENCES.includes(audience) ? audience : MOST_RESTRICTIVE_AUDIENCE;
    const allowed = PASSPORT_ALLOWLIST[aud];
    const inc = new Set((Array.isArray(include) ? include : []).filter(s => allowed.includes(s)));
    const pp = (profile && isObj(profile.passport)) ? profile.passport : {};
    const out = { format: 'mjb-medihacker-passport', formatVersion: FORMAT_VERSION, audience: aud, sections: [] };
    const itemText = it => (isObj(it) && isStr(it.text)) ? it.text : (isStr(it) ? it : '');
    const items = (arr, max) => (Array.isArray(arr) ? arr : []).map(itemText).map(t => t.trim()).filter(Boolean)
      .slice(0, CAPS.passportItems).map(t => ({ text: cpSlice(t, max) }));
    const addList = (id, arr, max) => { const li = items(arr, max); if (inc.has(id) && li.length) out.sections.push({ id, heading: SECTION_LABELS[id], items: li }); };
    const addText = (id, v) => { if (inc.has(id) && isStr(v) && v.trim()) out.sections.push({ id, heading: SECTION_LABELS[id], text: cpSlice(v.trim(), CAPS.longText) }); };
    // Ticked sections appear only if they have content, so the reader never sees empty boxes.
    addList('adjustments', pp.adjustments, CAPS.itemText);
    addList('whatHelps', pp.whatHelps, CAPS.itemText);
    addList('limits', pp.limits, CAPS.itemText);
    addText('expectations', pp[EXPECTATIONS_FIELD]);
    addText('aboutMe', pp.aboutMe);
    addList('questionsForClinician', pp.questionsForClinician, CAPS.noteText);
    return out;
  }

  return {
    FORMAT, FORMAT_VERSION, CONTENT_VERSION, LEGACY_FORMAT, CAPS, KEYS,
    RATING_STATES, RATING_LEVELS, LEVEL_LABELS, ROUTES, ROUTE_LABELS,
    AUDIENCES, AUDIENCE_LABELS, PASSPORT_ALLOWLIST, SENSITIVE_SECTIONS, SECTION_LABELS, SECTIONS, EXPECTATIONS_FIELD,
    LOADOUT_GROUPS, LOADOUT_LABELS, LOADOUT_SOFT_LIMIT, MIGRATIONS,
    createBlankProfile, validateProfile, normaliseProfile, migrate, migrateLegacy, parseImport, parseImportObject, exportBackup,
    groupOf, removeFromLoadout, setLoadoutGroup, moveWithinGroup, loadoutCounts,
    setLabel, setRating, setResume, projectPassport, defaultIncludeFor, ratingLabel, nowIso, compareVersions, byteLength,
    listProfiles, activeProfileId, createProfile, switchProfile, renameProfile, deleteProfile, syncActive, v03to04
  };
});
