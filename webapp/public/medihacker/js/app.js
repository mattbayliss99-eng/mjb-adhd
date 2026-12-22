/* Medihacker r7 — UI and interaction (vanilla JS, no backend, nothing uploaded).
   r7 (Claude): every change to My build goes through MHStore (store.update). Saving is done by MHStorage.createAutosave,
   which listens to the store; Undo takes back the last real change. No code here writes to storage directly. */
(function () {
  'use strict';
  if (/[?&]theme=navy/.test(location.search)) document.documentElement.setAttribute('data-theme', 'navy'); // r3 look, for comparison
  const M = window.MHModel;
  const C = window.MH_CONTENT;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  const DEV = /[?&]dev=1/.test(location.search) || window.MH_DEV === true;   // dev: freeze state so stray mutation throws
  let store = null;                // MHStore: the only owner of the profile
  let autosave = null;             // MHStorage autosave: saves after every committed change
  let storedRaw = null;            // text of a stored save we could not use (for "Download what's stored")
  let pausedAfterClear = false;    // after Clear: write nothing until the person makes a real change (FINDINGS #21)
  const KNOWN = { domainIds: C.areas.map(a => a.id), perkIds: C.cards.map(c => c.id) };
  // r7 integrated (Grok): both the main and the temp copy must pass the profile check before either is promoted.
  const storage = window.MHStorage.createWebLocalStorageAdapter(undefined, { validate: v => M.parseImportObject(v, KNOWN).ok });
  const BUILD_ID = window.MH_BUILD_ID || 'dev';
  let staleTab = false;            // another tab cleared or saved My build: this tab must not save over it

  const NAV = [
    { id: 'start', label: 'Start' },
    { id: 'areas', label: 'Areas' },
    { id: 'tree', label: 'Supports' },
    { id: 'first-step', label: 'First step' },
    { id: 'build', label: 'My build' },
    { id: 'passport', label: 'Passport' },
    { id: 'backup', label: 'Backup' }
  ];
  const FLOW = ['start', 'areas', 'tree', 'first-step', 'build', 'passport', 'backup'];
  const GROUP_BY_ID = {}; C.loadoutGroups.forEach(g => { GROUP_BY_ID[g.id] = g; });
  let buildGroup = 'toDiscuss';      // which loadout group the My build board is showing (view state only)
  let slotReturnFocus = null;
  let slotState = null;              // { mode: 'filled'|'empty', perkId?, group }

  let profile = null;              // always the store's current state (kept in step by onStoreChange)
  let current = 'start';
  let openCardId = null;
  let sheetReturnFocus = null;
  let loadedFromStorage = false;
  let firstStepDraft = null;       // UI state only: the schema has no field for it (FINDINGS #3)
  let saveBlocked = false;         // true when stored data was unreadable: never overwrite it until the person chooses (FINDINGS #1)
  let lastSaveOk = true;
  const isAugment = c => c && c.nodeType === 'character-augment';

  /* ---------- helpers ---------- */
  function announce(msg) { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  function cardById(id) { return C.cards.find(c => c.id === id); }
  function isInfoOnly(c) {
    return !!(c && (c.slotClass === 'none' || (c.practicalRoute && c.practicalRoute.firstStep && c.practicalRoute.firstStep.actionKind === 'none-today')));
  }
  const REFERENCE_ONLY = new Set(C.referenceOnlyIds || []);
  function canSlot(c) { return !!(c && !isInfoOnly(c) && !REFERENCE_ONLY.has(c.id)); }
  function isRetiredId(id) { return !!(id && !cardById(id)); }
  function areaById(id) { return C.areas.find(a => a.id === id); }
  /* One way to change My build. fn gets the current profile and returns a new one (or a model result {ok, profile}).
     meta.label is the text on the Undo button; meta.undoable:false for navigation and settings. */
  function commit(fn, meta) { return store.update(fn, meta); }
  function onSaveStatus(s) {
    if (s.state === 'saving') return;
    if (s.code === 'stale') { markStale('cleared'); return; }
    const ok = s.state === 'saved';
    $('#saved-badge').textContent = ok ? 'Saved on this device' : 'Not saved';
    if (!ok && lastSaveOk) announce(s.message || 'Could not save on this device.');   // only when the state changes (FINDINGS #10)
    lastSaveOk = ok;
  }
  function onStoreChange(next, prev, meta) {
    profile = next;
    if (pausedAfterClear && meta && meta.undoable !== false && meta.persist !== false) {
      pausedAfterClear = false; autosave.resume(); autosave.flush();   // first real change after Clear: save again
    }
    if (saveBlocked) $('#saved-badge').textContent = 'Not saved: choose an option above';
    if (meta && meta.type === 'undo') { afterUndo(meta.label); return; }
    if (meta && meta.undoable !== false && store.canUndo()) showUndo(store.undoLabel());
  }
  /* Another tab or window cleared or changed My build. Stop saving here and say so (never colour alone). */
  function markStale(why) {
    if (staleTab) { if (why === 'cleared') $('#stale-why').textContent = 'My build was cleared in another tab or window.'; return; }
    staleTab = true;
    if (autosave) autosave.pause();
    const b = $('#stale-banner');
    $('#stale-why').textContent = why === 'cleared'
      ? 'My build was cleared in another tab or window.'
      : 'My build was changed in another tab or window.';
    b.hidden = false;
    $('#saved-badge').textContent = 'Not saved: open in another tab';
    announce($('#stale-why').textContent + ' This tab will not save over it. Reload to carry on.');
  }
  function setResume(sectionId, perkId) {
    const patch = { sectionId };
    if (perkId !== undefined) patch.perkId = perkId;
    commit(p => M.setResume(p, patch), { undoable: false, type: 'resume' });
  }

  /* ---------- Undo (last real change only; navigation and settings never take the slot) ---------- */
  function undoMarkup(label) {
    return `<span class="undo-label">${esc(label || 'Last change')}</span>
      <button type="button" class="btn btn-ghost btn-undo" data-undo aria-keyshortcuts="Control+Z">Undo<span class="visually-hidden">: ${esc(label || 'last change')}</span></button>`;
  }
  function showUndo(label) {
    $$('.undo-slot').forEach(el => { el.innerHTML = undoMarkup(label); el.hidden = false; });
  }
  function hideUndo() {
    $$('.undo-slot').forEach(el => { el.hidden = true; el.innerHTML = ''; });
  }
  function undoVisible() { return !$('#undo-bar').hidden; }
  function doUndo() { if (store && store.canUndo()) store.undo(); }
  function afterUndo(label) {
    hideUndo();
    closeSlot({ restoreFocus: false });
    renderSection(current);
    renderNextBar();
    let target = null;
    if (!$('#card-sheet').hidden && openCardId) {
      refreshBuildPanel(openCardId);
      target = $('[data-loadout-set]', $('#card-sheet')) || $('#sheet-title');
    } else {
      target = $('#screen-' + current + ' h1');
    }
    if (target) { if (!target.hasAttribute('tabindex') && !/^(BUTTON|A|INPUT)$/.test(target.tagName)) target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    announce('Undone: ' + (label || 'last change') + '.');
  }

  /* ---------- navigation ---------- */
  function renderNav() {
    const ol = $('#step-list');
    ol.innerHTML = NAV.map((n, i) => `<li><button type="button" data-nav="${n.id}" ${current === n.id ? 'aria-current="step"' : ''}><span class="n">${i + 1}</span><span class="label">${esc(n.label)}</span></button></li>`).join('');
  }

  function showSection(id, opts) {
    opts = opts || {};
    if (!FLOW.includes(id)) id = 'start';
    closeSheet({ restoreFocus: false });
    closeSlot({ restoreFocus: false });
    if (!opts.noResumeSave) $('#resume-banner').hidden = true;
    if (id !== current) hideUndo();   // the Undo button belongs to the screen where the change was made
    current = id;
    FLOW.forEach(s => { const el = $('#screen-' + s); if (el) el.hidden = (s !== id); });
    renderNav();
    renderSection(id);
    renderNextBar();
    if (!opts.noResumeSave) setResume(id);
    if (opts.focus !== false) {
      const h = $('#screen-' + id + ' h1');
      if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      window.scrollTo(0, 0);
    }
    if (id === 'first-step') {
      requestAnimationFrame(() => { syncBarHeight(); scrollClearOfBar($('.route-grid')); });
    }
  }

  function renderSection(id) {
    if (id === 'areas') renderAreas();
    if (id === 'tree') renderTree();
    if (id === 'first-step') renderFirstStep();
    if (id === 'build') renderBuild();
    if (id === 'passport') renderPassport();
    if (id === 'backup') renderBackup();
  }

  /* Next action: always visible */
  function renderNextBar() {
    const next = $('#btn-next'), back = $('#btn-back');
    const i = FLOW.indexOf(current);
    back.hidden = i <= 0;
    let label = 'Next';
    if (current === 'start') label = 'Start with a blank build';
    if (current === 'areas') label = 'See everyday supports';
    if (current === 'tree') label = chosenFirstStep() ? 'Go to your first step' : 'Choose a first step';
    if (current === 'first-step') label = 'See My build';
    if (current === 'build') label = 'Preview my passport';
    if (current === 'passport') label = 'Private backup';
    if (current === 'backup') label = 'Back to My build';
    next.textContent = label;
  }
  function onNext() {
    if (current === 'start') { startBlank(); return; }
    if (current === 'tree' && !chosenFirstStep()) {
      const first = C.cards[0];
      openSheet(first.id, $('#btn-next'));
      return;
    }
    const i = FLOW.indexOf(current);
    if (current === 'backup') { showSection('build'); return; }
    showSection(FLOW[Math.min(i + 1, FLOW.length - 1)]);
  }
  function onBack() {
    const i = FLOW.indexOf(current);
    if (i > 0) showSection(FLOW[i - 1]);
  }

  /* ---------- S0 start ---------- */
  function startBlank() {
    if (!profile.starterBuildId && profile.selectedAreas.length === 0) announce('Blank build. Every area is Not rated.');
    showSection('areas');
  }
  function startMemory() {
    // Starter opens areas to explore. It never sets ratings.
    commit(p => Object.assign({}, p, {
      starterBuildId: C.starter.id,
      selectedAreas: Array.from(new Set((p.selectedAreas || []).concat(C.starter.exploreDomainIds)))
    }), { label: 'Opened the Memory starter' });
    announce('Memory starter opened. Ratings stay blank until you choose.');
    showSection('areas');
  }

  /* ---------- S1 areas ---------- */
  const RATING_OPTIONS = [
    { key: 'not-rated', label: 'Not rated' },
    { key: 'no-difficulty', label: "I don't have this difficulty" },
    { key: 'a-little', label: 'A little' },
    { key: 'somewhat', label: 'Somewhat' },
    { key: 'hard', label: 'Hard' },
    { key: 'very-hard', label: 'Very hard' }
  ];
  function ratingKeyOf(r) {
    if (!r || r.state === 'not-rated') return 'not-rated';
    if (r.state === 'no-difficulty') return 'no-difficulty';
    return r.level;
  }
  function setRating(domainId, key) {
    const a = areaById(domainId);
    const opt = RATING_OPTIONS.find(o => o.key === key);
    commit(p => M.setRating(p, domainId, key), { label: (a ? a.shortLabel : 'Area') + ' set to ' + (opt ? opt.label : key) });
  }
  function renderAreas() {
    const wrap = $('#area-list');
    wrap.innerHTML = C.areas.map(a => {
      const r = profile.ratings[a.id];
      const key = ratingKeyOf(r);
      const state = !r ? 'not-rated' : r.state;
      return `<div class="area-card" data-area="${a.id}">
        <div class="area-head">
          <h2 class="area-name">${esc(a.shortLabel)}</h2>
          <span class="rating-state" data-state="${esc(state)}" id="state-${a.id}">${esc(M.ratingLabel(r))}</span>
        </div>
        <p class="small t-body">${esc(a.plainQuestion)}</p>
        <div class="rating-grid" role="group" aria-label="Rating for ${esc(a.shortLabel)}">
          ${RATING_OPTIONS.map(o => `<button type="button" class="rating-opt" data-area="${a.id}" data-key="${o.key}" data-state="${o.key}" aria-pressed="${key === o.key}">${esc(o.label)}</button>`).join('')}
        </div>
      </div>`;
    }).join('');
    const rated = C.areas.filter(a => profile.ratings[a.id] && profile.ratings[a.id].state !== 'not-rated').length;
    $('#areas-status').textContent = `Areas you've answered: ${rated} of ${C.areas.length}. This is a count of answers, not a score.`;
  }

  /* ---------- S2 tree / list ---------- */
  function memorySelected() { return C.starter.exploreDomainIds.some(d => profile.selectedAreas.includes(d)); }
  function matchesArea(card) { return canSlot(card) && memorySelected() && card.domainIds.some(d => C.starter.exploreDomainIds.includes(d)); }
  function routeForCard(cardId) {
    const fs = profile.firstSteps.filter(f => f.perkId === cardId);
    return fs.length ? fs[fs.length - 1] : null;
  }
  function chosenFirstStep() { return profile.firstSteps.length ? profile.firstSteps[profile.firstSteps.length - 1] : null; }

  function inBuildChip(cardId) {
    const g = M.groupOf(profile, cardId);
    return g ? `<span class="build-chip">In My build: ${esc(M.LOADOUT_LABELS[g])}</span>` : '';
  }
  function augmentBadge(card) { return isAugment(card) ? `<span class="augment-badge">${esc(C.copy.augmentLabel)}</span>` : ''; }
  /* Perk state (Claude r7-03 design): worked out from the profile, never stored. Shape + text, never colour alone. */
  const STATE_CHIP = { using: '✓ Currently using', discuss: '? To discuss', parked: '‖ Parked', info: 'i Information' };
  function perkState(c) {
    if (!canSlot(c)) return 'info';
    const g = M.groupOf(profile, c.id);
    return g === 'currentlyUsing' ? 'using' : g === 'toDiscuss' ? 'discuss' : g === 'parked' ? 'parked' : 'idle';
  }
  function stateChip(st) { return STATE_CHIP[st] ? `<span class="state-chip state-${st}">${esc(STATE_CHIP[st])}</span>` : ''; }
  function nodeHtml(c) {
    const r = routeForCard(c.id);
    const st = perkState(c);
    const art = c.perkArt ? MHArt.perkIcon(c.id, { size: 48, className: 'node-art', dim: st === 'idle' || st === 'parked' }) : MHArt.icon(c.id, { size: 30, className: 'node-art' });
    return `<li><button type="button" class="node${isAugment(c) ? ' node-augment' : ''}${c.perkArt ? ' node-neon' : ''}" data-open-card="${c.id}" data-state="${st}">
        <span class="node-head">${art}<span class="node-title">${esc(c.displayTitle)}${c.perkArt && c.perkArt.label && c.perkArt.label !== c.displayTitle ? `<span class="perk-code">${esc(c.perkArt.label)}</span>` : ''}</span></span>
        ${stateChip(st)}
        ${augmentBadge(c)}
        <span class="node-sub">${esc(c.summary)}</span>
        ${matchesArea(c) ? `<span class="match-chip">${esc(C.copy.matchesArea)}</span>` : ''}
        ${r ? `<span class="route-chip">First step: ${esc(M.ROUTE_LABELS[r.route])}</span>` : ''}
      </button></li>`;
  }
  function renderTree() {
    const view = (profile.resume && profile.resume.view) || 'tree';
    $('#btn-view-tree').setAttribute('aria-pressed', String(view === 'tree'));
    $('#btn-view-list').setAttribute('aria-pressed', String(view === 'list'));
    $('#tree-view').hidden = view !== 'tree';
    $('#list-view').hidden = view !== 'list';
    $('#tree-view').innerHTML = C.branches.map(b => {
      const label = b.id === 'br-memory' ? (memorySelected() ? 'Memory' : 'Everyday supports') : b.label;
      const cards = b.cardIds.map(cardById).filter(Boolean);
      return `<div class="tree-branch-block" data-branch="${esc(b.id)}"${b.neon ? ` style="--neon:${esc(b.neon)}"` : ''}><div class="tree-root">${b.glyph ? `<span class="branch-glyph" aria-hidden="true">${esc(b.glyph)}</span> ` : ''}${esc(label)} <span class="small branch-count">(${cards.length})</span></div><ul class="tree-branches">${cards.map(nodeHtml).join('')}</ul></div>`;
    }).join('');
    $('#list-view').innerHTML = `<ul class="card-list" aria-label="Supports, list view">${C.cards.map(c => `<li class="list-item${isAugment(c) ? ' list-augment' : ''}">
        <h2 class="node-title list-title">${esc(c.displayTitle)}</h2>
        ${augmentBadge(c)}
        <p class="small t-body">${esc(c.summary)}</p>
        ${isInfoOnly(c) ? `<p class="small t-accent">${esc((C.copy && C.copy.infoOnlyNote) || 'This is an information card.')}</p>` : `<p class="small"><span class="t-accent">First step:</span> ${esc(c.practicalRoute.firstStep.action)}</p>`}
        ${matchesArea(c) ? `<span class="match-chip">${esc(C.copy.matchesArea)}</span>` : ''}
        ${inBuildChip(c.id)}
        <div class="row-actions"><button type="button" class="btn btn-secondary" data-open-card="${c.id}">Open<span class="visually-hidden"> ${esc(c.displayTitle)}</span></button></div>
      </li>`).join('')}</ul>`;
  }

  /* ---------- Trials report (more-info disclosure) ---------- */
  function tagsHtml(tags) {
    return (tags || []).map(t => `<span class="tag tag-${esc(t)}">${esc(t)}</span>`).join('');
  }
  function srcLinks(ids) {
    const list = C.sources.filter(s => (ids || []).includes(s.id));
    if (!list.length) return '';
    return `<ul class="small src-list">${list.map(s => `<li>${esc(s.citation)} <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">source</a></li>`).join('')}</ul>`;
  }
  function evidenceItem(it) {
    return `<li class="report-item">${tagsHtml(it.tags)}${esc(it.text)}${it.studyDesign ? `<span class="study-design small">Study: ${esc(it.studyDesign)}</span>` : ''}${srcLinks(it.sourceIds)}</li>`;
  }
  const OFFSET_KIND = { 'side-effect': 'Side effect', 'downside': 'Downside', 'benefit-risk-balance': 'Benefit and risk', 'cost-or-financial-waste': 'Cost', 'uncertainty': 'Uncertainty', 'access-or-practical': 'Practical' };
  function tradeOffItem(it) {
    return `<li class="report-item offset-item"><span class="offset-kind">${esc(OFFSET_KIND[it.kind] || 'Offset')}</span> ${tagsHtml(it.tags)}${esc(it.text)}${it.offset ? `<span class="offset-manage small"><span class="t-positive">Offset:</span> ${esc(it.offset)}</span>` : ''}${srcLinks(it.sourceIds)}</li>`;
  }
  function trialsReportHtml(card, allSrc) {
    const tr = card.trialsReport;
    if (!tr) return '<p class="small t-body">No evidence summary for this card yet.</p>';
    const to = tr.tradeOffsAndOffsets || { label: 'Trade-offs and offsets', items: [] };
    return `<div class="trials-report">
      <h3 class="t-title report-title">${esc(tr.title || 'Evidence and context')}</h3>
      <h4 class="t-accent report-sub">${esc(card.findingsLabel || 'Key evidence')}</h4>
      <ul class="report-list">${(tr.trialFindings || []).map(evidenceItem).join('') || '<li class="small">This entry gives a practical example. No study result is claimed here.</li>'}</ul>
      ${(tr.limitsAndNullResults || []).length ? `<h4 class="t-accent report-sub">Limits and null results</h4>
      <ul class="report-list">${tr.limitsAndNullResults.map(evidenceItem).join('')}</ul>` : ''}
      <h4 class="t-title report-sub offset-heading">${esc(to.label || 'Trade-offs and offsets')}</h4>
      ${to.intro ? `<p class="small t-body">${esc(to.intro)}</p>` : ''}
      <ul class="report-list">${(to.items || []).map(tradeOffItem).join('') || '<li class="small">No trade-offs listed for this card.</li>'}</ul>
      <h4 class="t-accent report-sub">Sources for this card</h4>
      ${srcLinks(allSrc.map(s => s.id)) || '<p class="small">No sources listed.</p>'}
    </div>`;
  }
  function cardSources(card) {
    const ids = new Set(card.sourceIds || []);
    collectSourceIds(card.cardFront, ids);
    collectSourceIds(card.trialsReport, ids);
    return C.sources.filter(s => ids.has(s.id));
  }
  function collectSourceIds(o, acc) {
    if (Array.isArray(o)) { o.forEach(x => collectSourceIds(x, acc)); return; }
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(k => { if (k === 'sourceIds' && Array.isArray(o[k])) o[k].forEach(i => acc.add(i)); else collectSourceIds(o[k], acc); });
    }
  }

  /* ---------- Card sheet (dialog) with W3C disclosure blocks ---------- */
  function disclosure(id, label, inner) {
    return `<div class="disclosure">
      <button type="button" class="disclosure-btn btn btn-ghost" aria-expanded="false" aria-controls="${id}"><span class="disc-arrow" aria-hidden="true">▸</span> <span class="disc-label">${esc(label)}</span></button>
      <div class="disclosure-panel" id="${id}" hidden>${inner}</div>
    </div>`;
  }
  /* Optional links: collapsed by default (GPT answer to Claude Q3). Same-branch entries plus any content links. */
  function relatedHtml(card) {
    const br = C.branches.find(b => b.cardIds.includes(card.id));
    const L = card.links || {};
    const linked = [].concat(L.prereqs || [], L.synergies || [], L.conflicts || []);
    const ids = Array.from(new Set(linked.concat(br ? br.cardIds : []))).filter(id => id !== card.id && cardById(id));
    if (!ids.length) return '';
    return disclosure('disc-links-' + card.id, 'Optional links: related entries (' + ids.length + ')',
      `<ul class="small related-list">${ids.map(id => `<li><button type="button" class="btn btn-ghost btn-link" data-open-card="${esc(id)}">${esc(cardById(id).displayTitle)}</button></li>`).join('')}</ul>`);
  }
  // A link from an article is a read-only visit until the reader acts.
  // Saving a resume point here would also pause edits in another open tab.
  let linkedSheet = false;
  function openSheet(cardId, trigger, fromLink = false) {
    const card = cardById(cardId);
    if (!card) return;
    linkedSheet = fromLink;
    openCardId = cardId;
    sheetReturnFocus = trigger || document.activeElement;
    $('#sheet-title').textContent = card.displayTitle;
    const fs = card.practicalRoute.firstStep;
    const allSrc = cardSources(card);
    const chosen = (firstStepDraft && firstStepDraft.perkId === cardId) ? firstStepDraft.action : fs.action;
    const options = [fs.action].concat(fs.options || []).slice(0, 6);
    $('#sheet-body').innerHTML = `
      ${augmentBadge(card)}
      <p class="t-body card-front-summary">${esc(card.summary)}</p>
      ${isAugment(card) ? `<p class="small t-accent">${esc(C.copy.augmentExplainer)}</p>` : ''}
      ${card.cardFront && card.cardFront.keyFinding && card.cardFront.keyFinding.text !== card.summary ? `<p class="small front-key">${tagsHtml(card.cardFront.keyFinding.tags)}${esc(card.cardFront.keyFinding.text)}</p>` : ''}
      ${matchesArea(card) ? `<span class="match-chip">${esc(C.copy.matchesArea)}</span>` : ''}
      <div class="read-row row-actions">
        <button type="button" class="btn btn-ghost" data-speak="card" aria-label="Read this card aloud">🔊 Read aloud</button>
        <button type="button" class="btn btn-ghost" data-voice-settings aria-haspopup="dialog" aria-controls="voice-settings" aria-label="Voice settings for this card">⚙ Voice settings</button>
      </div>
      <div class="sheet-read-dock"></div>
      ${isInfoOnly(card) ? `<p class="small t-accent info-only-note">${esc((C.copy && C.copy.infoOnlyNote) || 'This is an information card. It has no first step and is not added to a loadout slot.')}</p>` : `<div class="first-step-box" data-read="card">
        <div class="first-step-label">First step</div>
        <p class="t-body" id="sheet-first-action">${esc(fs.action)}</p>
        <p class="helper-line small"><strong>Helper (${esc(fs.helper.kind.replace('-', ' '))}):</strong> ${esc(fs.helper.text)}</p>
        <h3 class="t-title sub">Pick the smallest useful action</h3>
        <div class="option-grid" role="group" aria-label="Smallest useful action">
          ${options.map((o, i) => `<button type="button" class="option" data-pick-action="${esc(o)}" aria-pressed="${o === chosen}"><span class="opt-k">${i === 0 ? 'Suggested first step' : 'Option ' + (i + 1)}</span>${esc(o)}</button>`).join('')}
        </div>
      </div>
      ${buildPanelHtml(cardId)}`}
      ${relatedHtml(card)}
      ${disclosure('disc-trials-' + cardId, (card.cardFront && card.cardFront.moreInfoLabel) || 'Evidence and context', trialsReportHtml(card, allSrc))}
      ${isInfoOnly(card) ? '' : disclosure('disc-route-' + cardId, 'More options in this route', `
        <ul class="small">${(card.practicalRoute.stages || []).map(s => `<li>${esc(s.action)}</li>`).join('')}</ul>
        <p class="small t-body">These are options, not steps you must climb.</p>`)}
      ${isInfoOnly(card) ? '' : `<div class="row-actions sheet-actions">
        <button type="button" class="btn btn-next" id="btn-sheet-to-routes">Go to the three routes</button>
      </div>`}`;
    $('#sheet-backdrop').hidden = false;
    $('#card-sheet').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#sheet-title').focus({ preventScroll: true });
    if (!linkedSheet) setResume('card', cardId);
    if (undoVisible()) showUndo(store.undoLabel());   // fill the Undo slot inside the new sheet
  }
  function closeSheet(opts) {
    opts = opts || {};
    const sheet = $('#card-sheet');
    if (sheet.hidden) return;
    const closingId = openCardId;
    sheet.hidden = true;
    syncInert();
    $('#sheet-backdrop').hidden = true;
    document.body.style.overflow = '';
    if (openCardId && !linkedSheet && !opts.noResumeSave) setResume(current, openCardId);
    linkedSheet = false;
    openCardId = null;
    if (current === 'build' && closingId) {   // FINDINGS #7: refresh the board after a group change made inside the card
      const g = M.groupOf(profile, closingId); if (g) buildGroup = g;
      renderBuild();
      sheetReturnFocus = $(`[data-slot-open="${closingId}"]`) || $(`[data-loadout-tab="${buildGroup}"]`);
    }
    if (current === 'tree' && closingId) {    // r7-04: the tree showed the old state (dim, no chip) until you navigated away
      renderTree();
      sheetReturnFocus = $(`[data-open-card="${closingId}"]`) || sheetReturnFocus;
    }
    if (opts.restoreFocus !== false && sheetReturnFocus && document.contains(sheetReturnFocus)) {
      sheetReturnFocus.focus({ preventScroll: true });
    }
    sheetReturnFocus = null;
  }

  /* FINDINGS #9: make the page behind a dialog inert so screen readers cannot wander out of it. */
  function syncInert() {
    const anyOpen = ['#card-sheet', '#slot-sheet', '#voice-settings'].some(sel => { const el = $(sel); return el && !el.hidden; });
    ['header.app-header', 'main', '#next-bar', 'footer'].forEach(sel => { const el = $(sel); if (el) el.inert = anyOpen; });
  }
  if (window.MutationObserver) {
    const mo = new MutationObserver(syncInert);
    ['#card-sheet', '#slot-sheet', '#voice-settings'].forEach(sel => mo.observe($(sel), { attributes: true, attributeFilter: ['hidden'] }));
  }
  /* Focus trap for dialogs */
  function trapFocus(container, e) {
    if (e.key !== 'Tab') return;
    const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container).filter(el => !el.disabled && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }


  /* ---------- My build: loadout panel inside the card sheet ---------- */
  function buildPanelHtml(cardId) {
    const g = M.groupOf(profile, cardId);
    return `<div class="build-panel" role="group" aria-labelledby="bp-title">
      <h3 class="t-title sub" id="bp-title">Add to My build</h3>
      <div class="grid-3">${M.LOADOUT_GROUPS.map(id => `<button type="button" class="chip-btn" data-loadout-set="${id}" data-loadout-card="${cardId}" aria-pressed="${g === id}">${esc(GROUP_BY_ID[id].short)}</button>`).join('')}</div>
      ${g ? `<button type="button" class="btn btn-ghost" data-loadout-remove="${cardId}">Remove from My build</button>` : ''}
      <p class="small t-body" id="bp-status">${g ? 'In My build: ' + esc(M.LOADOUT_LABELS[g]) + '.' : 'Not in My build yet.'}</p>
      <div class="sheet-undo undo-slot" hidden></div>
    </div>`;
  }
  function applyLoadout(cardId, group) {
    const card = cardById(cardId);
    if (!canSlot(card)) { const msg = 'This is an information card. It can\'t be added to a slot.'; announce(msg); return { ok: false, error: msg }; }
    const from = M.groupOf(profile, cardId);
    const label = (from ? 'Moved ' : 'Added ') + (card ? card.displayTitle : 'card') + ' to ' + M.LOADOUT_LABELS[group];
    const r = commit(p => M.setLoadoutGroup(p, cardId, group), { label }).result;
    if (!r.ok) { announce(r.error || 'Could not add that.'); return r; }
    announce(card.displayTitle + ' is now in ' + M.LOADOUT_LABELS[group] + '.' + (r.overSoftLimit ? ' That is more than six in To discuss, which is fine, but fewer is easier to bring to an appointment.' : ''));
    return r;
  }
  function refreshBuildPanel(cardId) {
    const g = M.groupOf(profile, cardId);
    $$('[data-loadout-set]', $('#card-sheet')).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.loadoutSet === g)));
    const st = $('#bp-status');
    if (st) st.textContent = g ? 'In My build: ' + M.LOADOUT_LABELS[g] + '.' : 'Not in My build yet.';
    const old = $('[data-loadout-remove]', $('#card-sheet'));
    if (g && !old) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn btn-ghost'; btn.dataset.loadoutRemove = cardId; btn.textContent = 'Remove from My build';
      $('.build-panel .grid-3', $('#card-sheet')).after(btn);
    } else if (!g && old) old.remove();
  }

  /* ---------- S4b My build screen ---------- */
  function loadoutIds(group) {
    return ((profile.loadout && profile.loadout[group]) || []).filter(Boolean);
  }
  function slotFilledHtml(card, group) {
    const st = group === 'currentlyUsing' ? 'using' : group === 'toDiscuss' ? 'discuss' : 'parked';
    const br = card.perkArt && C.branches.find(b => b.id === card.perkArt.branchId);
    return `<button type="button" class="slot slot-filled${isAugment(card) ? ' slot-augment' : ''}" data-slot-open="${card.id}" data-slot-group="${group}" data-state="${st}"${br && br.neon ? ` style="--neon:${esc(br.neon)}"` : ''}>
      ${card.perkArt ? MHArt.perkIcon(card.id, { size: 56, className: 'slot-art', dim: st === 'parked' }) : MHArt.icon(card.id, { size: 34, className: 'slot-art' })}
      ${stateChip(st)}
      <span class="slot-title">${esc(card.displayTitle)}</span>
      <span class="slot-kind">${isAugment(card) ? esc(C.copy.augmentLabel) : 'Support'}</span>
    </button>`;
  }
  function slotRetiredHtml(id, group) {
    return `<button type="button" class="slot slot-retired" data-slot-open="${esc(id)}" data-slot-group="${group}">
      <span class="slot-title">${esc((C.copy && C.copy.retiredCardLabel) || 'Card no longer listed')}</span>
      <span class="slot-kind">${esc((C.copy && C.copy.retiredCardKept) || 'Kept in your build')}</span>
    </button>`;
  }
  function slotEmptyHtml(group, n) {
    return `<button type="button" class="slot slot-empty" data-slot-add="${group}" aria-label="Add a support to ${esc(GROUP_BY_ID[group].label)}, empty slot ${n}">
      <span class="slot-plus" aria-hidden="true">+</span><span class="slot-title">Add a support</span>
    </button>`;
  }
  function renderBuild() {
    const g = GROUP_BY_ID[buildGroup];
    const ids = loadoutIds(buildGroup);
    const items = ids.map(id => ({ id, card: cardById(id) }));
    const total = Math.max(g.slots, items.length + 1);
    const slots = items.map(({ id, card }) => card ? slotFilledHtml(card, buildGroup) : slotRetiredHtml(id, buildGroup));
    for (let n = items.length + 1; n <= total; n++) slots.push(slotEmptyHtml(buildGroup, n));
    const over = buildGroup === 'toDiscuss' && items.length > M.LOADOUT_SOFT_LIMIT;
    const steps = [];
    C.cards.forEach(c => { const r = routeForCard(c.id); if (r) steps.push({ c, r }); });
    $('#build-body').innerHTML = `
      ${profilesHtml()}
      <div class="panel build-name">
        <label for="build-name">Name this build (optional)</label>
        <input id="build-name" type="text" maxlength="${M.CAPS.label}" autocomplete="off" value="${esc(profile.label || '')}" aria-describedby="build-name-help">
        <p class="small t-body" id="build-name-help">A nickname only. It is never added to a passport.</p>
      </div>

      <h2 class="t-title sub">Areas</h2>
      <div class="grid-2 build-areas">
        ${C.areas.map(a => {
          const r = profile.ratings[a.id];
          const st = !r ? 'not-rated' : r.state;
          return `<button type="button" class="tile tile-area" data-nav-go="areas" data-state="${st}">
            <span class="tile-icon">${MHArt.icon(a.id === 'dom-memory-retrieval' ? 'retrieval' : 'memory', { size: 28 })}</span>
            <span class="tile-title">${esc(a.shortLabel || a.name)}</span>
            <span class="rating-state" data-state="${st}">${esc(M.ratingLabel(r))}</span>
          </button>`;
        }).join('')}
        <div class="tile tile-later" aria-disabled="true"><span class="tile-title">More areas</span><span class="tile-sub">Arrive in a later step. Only three Memory areas exist in this prototype.</span></div>
      </div>

      <h2 class="t-title sub" id="h-loadout">My loadout</h2>
      <div class="grid-3 loadout-tabs" role="group" aria-label="Loadout group">
        ${C.loadoutGroups.map(x => `<button type="button" class="chip-btn" data-loadout-tab="${x.id}" aria-pressed="${buildGroup === x.id}">${esc(x.short)} <span class="count">${loadoutIds(x.id).length}</span></button>`).join('')}
      </div>
      <p class="small t-body" id="loadout-hint">${esc(g.hint)}</p>
      <div class="slot-board" role="list" aria-labelledby="h-loadout">${slots.map(h => `<div role="listitem" class="slot-cell">${h}</div>`).join('')}</div>
      ${over ? '<p class="small t-priority">More than six here is fine. Fewer is easier to bring to an appointment.</p>' : ''}

      <h2 class="t-title sub">First steps I've chosen</h2>
      ${steps.length ? `<div class="grid-2">${steps.map(({ c, r }) => `<div class="tile tile-step"><span class="tile-title">${esc(c.displayTitle)}</span><span class="route-chip">${esc(M.ROUTE_LABELS[r.route])}</span><span class="tile-sub">${esc(r.action)}</span></div>`).join('')}</div>` : '<p class="small t-body">No first steps chosen yet. Open a support to pick one.</p>'}

      <h2 class="t-title sub">Take it further</h2>
      <div class="grid-2">
        <button type="button" class="tile" data-nav-go="passport"><span class="tile-icon">${MHArt.icon('hub-passport', { size: 28 })}</span><span class="tile-title">Passport</span><span class="tile-sub">Share what helps. Ratings and loadout are never included.</span></button>
        <button type="button" class="tile" data-nav-go="backup"><span class="tile-icon">${MHArt.icon('hub-backup', { size: 28 })}</span><span class="tile-title">Private backup</span><span class="tile-sub">Keep or move your whole build.</span></button>
      </div>`;
  }

  /* Slot dialog */
  /* ---------- r7-04: perk profiles (saved builds). Ratings, first steps and the Passport are shared. ---------- */
  let profileConfirm = null;   // id of a saved build waiting for "Delete?" confirmation
  let profileMsg = '';         // last refusal (e.g. the 6th build), shown under the buttons
  function maxProfiles() { return Math.min(M.CAPS.profiles, C.maxSavedBuilds || M.CAPS.profiles); }
  function profilesHtml() {
    const list = M.listProfiles(profile);
    const active = list.find(x => x.active) || list[0];
    const confirm = profileConfirm && list.find(x => x.id === profileConfirm);
    return `<div class="panel profiles">
      <h2 class="t-title sub" id="h-profiles">Saved builds <span class="count">${list.length} of ${maxProfiles()}</span></h2>
      <p class="small t-body" id="profiles-help">Each saved build has its own loadout. Your area answers, first steps and passport are shared by all of them.</p>
      <div class="profile-chips" role="group" aria-labelledby="h-profiles" aria-describedby="profiles-help">
        ${list.map(x => `<button type="button" class="chip-btn profile-chip" data-profile-switch="${esc(x.id)}" aria-pressed="${x.active}">
          ${x.active ? '<span class="profile-mark">● In use</span>' : '<span class="profile-mark">○</span>'}
          <span class="profile-name">${esc(x.name)}</span> <span class="count" aria-label="${x.count} supports">${x.count}</span></button>`).join('')}
      </div>
      <div class="row-actions profile-actions">
        <button type="button" class="btn btn-ghost" data-profile-new="copy">+ New: copy this build</button>
        <button type="button" class="btn btn-ghost" data-profile-new="empty">+ New: start empty</button>
        <button type="button" class="btn btn-ghost" data-profile-delete="${esc(active.id)}"${list.length < 2 ? ' aria-describedby="profile-only-one"' : ''}>Delete “${esc(active.name)}”</button>
      </div>
      ${list.length < 2 ? '<p class="small t-body" id="profile-only-one">This is your only saved build, so it can\'t be deleted.</p>' : ''}
      ${profileMsg ? `<p class="small t-priority profile-msg">⚠ ${esc(profileMsg)}</p>` : ''}
      ${confirm ? `<div class="profile-confirm" role="group" aria-labelledby="profile-confirm-q">
        <p id="profile-confirm-q"><strong>Delete “${esc(confirm.name)}”?</strong> Its loadout is removed. Your answers, first steps and passport stay. You can undo straight after.</p>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary" data-profile-delete-confirm="${esc(confirm.id)}">Delete</button>
          <button type="button" class="btn btn-ghost" data-profile-delete-cancel>Cancel</button>
        </div></div>` : ''}
    </div>`;
  }
  function refreshProfiles() { const el = $('.profiles'); if (el) el.outerHTML = profilesHtml(); }
  function profileName(id) { const x = M.listProfiles(profile).find(e => e.id === id); return x ? x.name : 'saved build'; }
  function focusAfterBuild(sel) { const el = $(sel) || $('#h-profiles'); if (el) { if (el.id === 'h-profiles') el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: false }); } }
  function newProfile(copy) {
    profileConfirm = null;
    const res = commit(p => M.createProfile(p, { copy }), { label: copy ? 'Added a copy of this build' : 'Added an empty build' }).result;
    if (!res.ok) { profileMsg = res.error; renderBuild(); focusAfterBuild('.profile-msg'); announce(res.error); return; }
    profileMsg = '';
    buildGroup = 'toDiscuss';
    renderBuild();
    focusAfterBuild('#build-name');
    announce('New saved build added: ' + profileName(res.id) + '. It is now in use. You can name it here.');
  }
  function switchToProfile(id) {
    profileConfirm = null; profileMsg = '';
    const name = profileName(id);
    const res = commit(p => M.switchProfile(p, id), { label: 'Switched to ' + name }).result;
    if (!res.ok) { profileMsg = res.error; renderBuild(); announce(res.error); return; }
    renderBuild();
    focusAfterBuild(`[data-profile-switch="${id}"]`);
    if (res.changed) announce('Now using ' + name + '.');
  }
  function deleteProfileConfirmed(id) {
    profileConfirm = null;
    const res = commit(p => M.deleteProfile(p, id), { label: 'Deleted ' + profileName(id) }).result;
    if (!res.ok) { profileMsg = res.error; renderBuild(); focusAfterBuild('.profile-msg'); announce(res.error); return; }
    profileMsg = '';
    renderBuild();
    focusAfterBuild(`[data-profile-switch="${M.activeProfileId(profile)}"]`);
    announce('Deleted ' + res.name + '. Now using ' + profileName(M.activeProfileId(profile)) + '.');
  }

  function openSlot(state, trigger) {
    slotState = state;
    slotReturnFocus = trigger || document.activeElement;
    const g = GROUP_BY_ID[state.group];
    if (state.mode === 'filled') {
      const card = cardById(state.perkId);
      if (!card) {
        $('#slot-title').textContent = (C.copy && C.copy.retiredCardLabel) || 'Card no longer listed';
        $('#slot-body').innerHTML = `<p class="t-body">${esc((C.copy && C.copy.retiredCardKept) || 'This card was in your build and has been kept, so nothing is lost.')}</p>
          <p class="small t-body">It is no longer in the catalogue (${esc(state.perkId)}).</p>
          <div class="row-actions"><button type="button" class="btn btn-ghost" data-slot-remove="${esc(state.perkId)}">Remove from My build</button></div>`;
        $('#sheet-backdrop').hidden = false;
        $('#slot-sheet').hidden = false;
        document.body.style.overflow = 'hidden';
        $('#slot-title').focus({ preventScroll: true });
        return;
      }
      const cur = M.groupOf(profile, card.id);
      $('#slot-title').textContent = card.displayTitle;
      $('#slot-body').innerHTML = `
        ${augmentBadge(card)}
        <p class="t-body">${esc(card.summary)}</p>
        <h3 class="t-title sub" id="slot-move-h">Where does this sit?</h3>
        <div class="grid-3" role="group" aria-labelledby="slot-move-h">${M.LOADOUT_GROUPS.map(id => `<button type="button" class="chip-btn" data-slot-move="${id}" aria-pressed="${cur === id}">${esc(GROUP_BY_ID[id].short)}</button>`).join('')}</div>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary" data-slot-card="${card.id}">Open card</button>
          <button type="button" class="btn btn-ghost" data-slot-remove="${card.id}">Remove from My build</button>
        </div>`;
    } else {
      $('#slot-title').textContent = 'Add a support to ' + g.label;
      $('#slot-body').innerHTML = `
        <p class="small t-body">Pick one. If it is already in another group it will move here.</p>
        <div class="grid-2 pick-grid">${C.cards.filter(c => !isInfoOnly(c)).map(c => {
          const cur = M.groupOf(profile, c.id);
          return `<button type="button" class="tile pick-tile${isAugment(c) ? ' pick-augment' : ''}" data-slot-pick="${c.id}" ${cur === state.group ? 'aria-disabled="true" disabled' : ''}>
            <span class="tile-icon">${MHArt.icon(c.id, { size: 28 })}</span>
            <span class="tile-title">${esc(c.displayTitle)}</span>
            ${augmentBadge(c)}
            <span class="tile-sub">${cur === state.group ? 'Already here' : (cur ? 'Now in ' + esc(M.LOADOUT_LABELS[cur]) + ': moves here' : 'Not in My build yet')}</span>
          </button>`;
        }).join('')}</div>`;
    }
    $('#sheet-backdrop').hidden = false;
    $('#slot-sheet').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#slot-title').focus({ preventScroll: true });
  }
  function closeSlot(opts) {
    opts = opts || {};
    const el = $('#slot-sheet');
    if (el.hidden) return;
    el.hidden = true;
    syncInert();
    if ($('#card-sheet').hidden) { $('#sheet-backdrop').hidden = true; document.body.style.overflow = ''; }
    slotState = null;
    if (opts.restoreFocus !== false) focusAfterSlot(slotReturnFocus);
    slotReturnFocus = null;
  }
  function focusAfterSlot(target) {
    const el = (target && document.contains(target)) ? target : $('#h-build');
    if (el) el.focus({ preventScroll: true });
  }

  /* ---------- S4 first step ---------- */
  function currentDraft() {
    const usable = c => c && !isInfoOnly(c);
    if (firstStepDraft && usable(cardById(firstStepDraft.perkId))) return firstStepDraft;
    const last = (profile.firstSteps || []).slice().reverse().find(f => usable(cardById(f.perkId)));
    if (last) return { perkId: last.perkId, action: last.action };
    const first = C.cards.find(usable) || C.cards[0];
    return { perkId: first.id, action: first.practicalRoute.firstStep.action };
  }
  function renderFirstStep() {
    const d = currentDraft();
    const card = cardById(d.perkId);
    const fs = card.practicalRoute.firstStep;
    const last = profile.firstSteps.filter(f => f.perkId === card.id).slice(-1)[0];
    const suggestions = C.passportSuggestions || [];
    $('#first-step-body').innerHTML = `
      <p class="t-accent small">${esc(card.displayTitle)}</p>
      <div class="first-step-box">
        <div class="first-step-label">Your smallest useful action</div>
        <p class="t-body" id="fs-action">${esc(d.action)}</p>
        <p class="helper-line small"><strong>What can help:</strong> ${esc(fs.helper.text)}</p>
        <div class="row-actions"><button type="button" class="btn btn-ghost" data-speak="first">🔊 Read aloud</button><button type="button" class="btn btn-ghost" data-voice-settings aria-haspopup="dialog" aria-controls="voice-settings" aria-label="Voice settings for the first step">⚙ Voice settings</button></div>
      </div>
      <h2 class="t-title sub">Which route fits today?</h2>
      <div class="route-grid" role="group" aria-label="Routes">
        <button type="button" class="route" data-route="can-try" aria-pressed="${!!(last && last.route === 'can-try')}">I can try this</button>
        <button type="button" class="route" data-route="need-help" aria-pressed="${!!(last && last.route === 'need-help')}">I need help getting started</button>
        <button type="button" class="route" data-route="leave-today" aria-pressed="${!!(last && last.route === 'leave-today')}">I'll leave this for today</button>
      </div>
      <div id="route-result" class="route-result" ${last ? '' : 'hidden'}>${last ? routeResultText(last) : ''}</div>
      <h2 class="t-title sub">Add to my passport</h2>
      <p class="small t-body">Tick what you'd want someone else to know. You can also write your own words.</p>
      <div class="suggest-grid">
        ${suggestions.map(s => {
          const on = passportHas(s.id);
          return `<label class="check"><input type="checkbox" data-suggest="${s.id}" ${on ? 'checked' : ''}><span>${esc(s.text)}<span class="small t-accent" style="display:block">${esc(sectionName(s.section))}</span></span></label>`;
        }).join('')}
      </div>
      <label for="own-words">Add something in your own words (optional)</label>
      <div class="grid-2">
        <textarea id="own-words" maxlength="200" placeholder="For example: I can't do phone calls without support"></textarea>
        <div class="row-actions" style="align-items:flex-start">
          <button type="button" class="btn btn-secondary" data-own="adjustments">Add as adjustment</button>
          <button type="button" class="btn btn-secondary" data-own="helps">Add as "this helps me"</button>
          <button type="button" class="btn btn-secondary" data-own="limits">Add as a limit</button>
        </div>
      </div>`;
  }
  function sectionName(s) { return { adjustments: 'Adjustment', helps: 'What helps me', limits: 'Limit', expectations: 'Expectation' }[s] || s; }
  function routeResultText(f) {
    const card = cardById(f.perkId);
    const rc = card && card.practicalRoute && card.practicalRoute.firstStep && card.practicalRoute.firstStep.routeCopy;
    const extra = rc && rc[f.route] ? ' <span class="t-body route-copy">' + esc(rc[f.route]) + '</span>' : '';
    if (f.route === 'can-try') return '<span class="t-positive">Saved: I can try this.</span> My build will remember this choice.' + extra;
    if (f.route === 'need-help') return '<span class="t-accent">Saved: I need help getting started.</span> A helper can be a tool, an adjustment or another person.' + extra;
    return '<span class="t-title">Saved: I\'ll leave this for today.</span> That\'s a normal choice. It will be here when you come back.' + extra;
  }
  function chooseRoute(route) {
    const d = currentDraft();
    const entry = { perkId: d.perkId, action: d.action, route, chosenAt: M.nowIso() };
    commit(p => Object.assign({}, p, { firstSteps: (p.firstSteps || []).concat([entry]).slice(-M.CAPS.firstSteps) }),
      { label: 'Route chosen: ' + M.ROUTE_LABELS[route] });
    renderFirstStep();
    announce('Route saved: ' + M.ROUTE_LABELS[route]);
    requestAnimationFrame(() => {
      syncBarHeight();
      const result = $('#route-result');
      if (result && !result.hidden) scrollClearOfBar(result);
    });
  }

  /* Scroll an element so it sits fully above the fixed next-action bar. */
  function scrollClearOfBar(el) {
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
    const bar = $('#next-bar');
    if (!bar) return;
    const r = el.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    if (r.bottom > b.top + 1 || r.top < 0) {
      el.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'auto' });
    }
  }

  /* ---------- Passport ---------- */
  /* Only the three list sections take items. "expectations" is free text in capacityNotes (FINDINGS #24). */
  const PASSPORT_LISTS = ['adjustments', 'whatHelps', 'limits'];
  function passportListKey(section) { const k = section === 'helps' ? 'whatHelps' : section; return PASSPORT_LISTS.includes(k) ? k : null; }
  function withPassportList(p, key, fn) {
    const pp = Object.assign({}, p.passport);
    pp[key] = fn((pp[key] || []).slice());
    return Object.assign({}, p, { passport: pp });
  }
  function passportHas(id) {
    const pp = profile.passport;
    return ['adjustments', 'whatHelps', 'limits'].some(k => (pp[k] || []).some(it => it.id === id));
  }
  function toggleSuggestion(id, on) {
    const s = (C.passportSuggestions || []).find(x => x.id === id);
    if (!s) return;
    const key = passportListKey(s.section);
    if (!key) return;
    commit(p => {
      const idx = ((p.passport && p.passport[key]) || []).findIndex(it => it.id === id);
      if ((on && idx >= 0) || (!on && idx < 0)) return p;   // already as asked: no change
      if (on && ((p.passport[key] || []).length >= M.CAPS.passportItems)) return p;
      return withPassportList(p, key, arr => { if (on) arr.push({ id: s.id, text: s.text, ownWords: false }); else arr.splice(idx, 1); return arr; });
    }, { label: (on ? 'Added' : 'Removed') + ' a passport line' });
  }
  function addOwnWords(section) {
    const ta = $('#own-words');
    const text = (ta.value || '').trim().slice(0, 200);
    if (!text) { announce('Write something first.'); return; }
    const key = passportListKey(section);
    if (!key) return;
    if (((profile.passport && profile.passport[key]) || []).length >= M.CAPS.passportItems) { announce('This list is full (max ' + M.CAPS.passportItems + ').'); return; }
    commit(p => withPassportList(p, key, arr => arr.concat([{ id: 'own-' + Date.now(), text, ownWords: true }])), { label: 'Added your own words to the passport' });
    ta.value = '';
    announce('Added to your passport.');
  }

  function renderPassport() {
    const ch = profile.passportExportChoices || { audience: 'employer-or-education', include: M.defaultIncludeFor('employer-or-education') };
    const allowed = M.PASSPORT_ALLOWLIST[ch.audience] || [];
    $('#passport-controls').innerHTML = `
      <h2 class="t-title sub">Who is it for?</h2>
      <div class="audience-grid" role="group" aria-label="Audience">
        ${M.AUDIENCES.map(a => `<button type="button" class="chip-btn" data-audience="${a}" aria-pressed="${ch.audience === a}">${esc(M.AUDIENCE_LABELS[a])}</button>`).join('')}
      </div>
      <h2 class="t-title sub">What to include</h2>
      <div class="check-grid">
        ${allowed.map(s => {
          const sens = M.SENSITIVE_SECTIONS.includes(s);
          const on = ch.include.includes(s);
          return `<label class="check"><input type="checkbox" data-include="${s}" ${on ? 'checked' : ''}><span>${esc(M.SECTION_LABELS[s])}${sens ? '<span class="sens">Sensitive: off unless you tick it</span>' : ''}</span></label>`;
        }).join('')}
        <div class="check" aria-disabled="true"><input type="checkbox" disabled aria-label="Ratings (never included)"><span>Ratings<span class="sens">Never included in a passport</span></span></div>
        <div class="check" aria-disabled="true"><input type="checkbox" disabled aria-label="Medicines (never included)"><span>Medicines<span class="sens">Never included in a passport</span></span></div>
      </div>`;
    const proj = M.projectPassport(profile, ch.audience, ch.include);
    const html = passportHtml(proj);
    $('#passport-preview').innerHTML = html;
    $('#print-passport').innerHTML = html;
  }
  function passportHtml(proj) {
    const body = proj.sections.length ? `<div class="pp-grid">${proj.sections.map(s => `<div>
        <h4>${esc(s.heading)}</h4>
        ${s.items ? (s.items.length ? `<ul>${s.items.map(i => `<li>${esc(i.text)}</li>`).join('')}</ul>` : '<p class="pp-empty">Nothing added yet.</p>') : `<p>${esc(s.text)}</p>`}
      </div>`).join('')}</div>` : '<p class="pp-empty">No sections ticked yet.</p>';
    return `<h3>My support passport</h3>
      <p style="font-size:0.9rem">For: ${esc(M.AUDIENCE_LABELS[proj.audience] || '')}</p>
      ${body}
      <p class="pp-foot">Written by me, in my own words where shown. Self-reported. Not a diagnosis or medical advice.<br>${esc(C.copy.crisisUK)}</p>`;
  }

  /* ---------- Backup ---------- */
  let pendingImport = null;
  function renderBackup() {
    if (!pendingImport) $('#import-preview').hidden = true;
  }
  function downloadBackup() {
    const text = M.exportBackup(profile);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    a.href = url;
    a.download = `mjb-medihacker-private-backup-${d.toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Private backup saved to your downloads.');
  }
  function summarize(p) {
    const rated = Object.values(p.ratings || {}).filter(r => r && r.state !== 'not-rated').length;
    const pp = p.passport || {};
    const items = ['adjustments', 'whatHelps', 'limits'].reduce((n, k) => n + ((pp[k] || []).length), 0);
    // r7.5: count supports across every saved build, not only the build in use.
    // The build in use is read from the working copy (p.loadout); the others from loadouts[].
    const countLo = lo => M.LOADOUT_GROUPS.reduce((n, g) => n + ((lo && lo[g]) || []).length, 0);
    const builds = Array.isArray(p.loadouts) && p.loadouts.length ? p.loadouts.length : 1;
    let lo;
    if (Array.isArray(p.loadouts) && p.loadouts.length) {
      const hasActive = p.loadouts.some(e => e && e.id === p.activeLoadoutId);
      lo = p.loadouts.reduce((n, e) => n + countLo(hasActive && e && e.id === p.activeLoadoutId ? p.loadout : e), 0);
    } else {
      lo = countLo(p.loadout);
    }
    const loText = builds > 1 ? `${lo} loadout support(s) across all saved builds` : `${lo} loadout support(s)`;
    return `${rated} area(s) answered · ${(p.firstSteps || []).length} first-step choice(s) · ${loText} · ${items} passport item(s) · ${builds} saved build(s)`;
  }
  function handleImportFile(file) {
    const box = $('#import-preview');
    pendingImport = null;
    if (!file) return;
    if (file.size > M.CAPS.fileBytes) {
      box.hidden = false;
      box.innerHTML = `<p class="warning-banner"><strong>⚠ Too large.</strong> This file is too large to be a Medihacker backup (max 512 KB).</p>`;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = M.parseImport(String(reader.result), KNOWN);
      box.hidden = false;
      if (!res.ok) {
        box.innerHTML = `<p class="warning-banner"><strong>⚠ Could not import.</strong></p><ul>${res.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul><p class="small">Nothing on this device was changed.</p>`;
        return;
      }
      pendingImport = res.profile;
      box.innerHTML = `<h2 class="t-title sub">Import preview</h2>
        <p>Backup contents: ${esc(summarize(res.profile))}</p>
        <p>On this device now: ${esc(summarize(profile))}</p>
        ${res.notes.length ? `<ul class="small">${res.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${res.warnings.length ? `<ul class="small">${res.warnings.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        <p class="small t-accent">Importing replaces My build on this device. Save a backup first if you want to keep it.</p>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary" id="btn-import-confirm">Replace with this backup</button>
          <button type="button" class="btn btn-ghost" id="btn-import-cancel">Cancel</button>
        </div>`;
      $('#btn-import-confirm').focus();
    };
    reader.onerror = () => { box.hidden = false; box.innerHTML = '<p class="warning-banner"><strong>⚠ Could not read the file.</strong></p>'; };
    reader.readAsText(file);
  }
  function confirmImport() {
    if (!pendingImport) return;
    const next = pendingImport; pendingImport = null;
    store.replace(next, { type: 'import', label: 'Imported a backup' });   // undoable once: "Undo: Imported a backup"
    $('#import-preview').hidden = true;
    $('#import-file').value = '';
    announce('Backup imported.');
    const target = profile.resume && FLOW.includes(profile.resume.sectionId) ? profile.resume.sectionId : 'areas';
    showSection(target);
  }

  /* ---------- Read aloud (device speech, public guide text only) ---------- */
  const synth = window.speechSynthesis || null;
  let voices = [];
  let speaking = false;
  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices() || [];
    const sel = $('#voice-select');
    const pref = (profile.voicePreferences && profile.voicePreferences.voiceId) || '';
    sel.innerHTML = `<option value="">Default voice</option>` + voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === pref ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})${v.localService ? '' : ' · online'}</option>`).join('');
    if (!voices.length) $('#voice-status').textContent = 'No voices found yet. Read aloud may not be available on this device.';
  }
  function speak(text, label) {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      showPlayer('Read aloud isn\'t available on this device right now.', true);
      return;
    }
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const pref = profile.voicePreferences || {};
      const v = voices.find(x => x.voiceURI === pref.voiceId);
      if (v) u.voice = v;
      u.rate = pref.rate || 1;
      u.onend = () => { speaking = false; $('#player').hidden = true; };
      u.onerror = (e) => { speaking = false; if (e && (e.error === 'interrupted' || e.error === 'canceled')) { $('#player').hidden = true; return; }
      showPlayer('Read aloud isn\'t available on this device right now.', true); };
      synth.speak(u);
      speaking = true;
      showPlayer('Reading: ' + label, false);
    } catch (e) {
      showPlayer('Read aloud isn\'t available on this device right now.', true);
    }
  }
  function showPlayer(label, isError) {
    const p = $('#player');
    // Keep the player reachable: dock it inside the card sheet when the sheet is open (phones use a full-screen sheet).
    const sheetOpen = !$('#card-sheet').hidden;
    const dock = sheetOpen ? $('#card-sheet .sheet-read-dock') : $('#next-bar');
    if (dock && p.parentElement !== dock) {
      if (dock === $('#next-bar')) dock.insertBefore(p, dock.firstChild); else dock.appendChild(p);
    }
    p.hidden = false;
    $('#player-label').textContent = label;
    $('#btn-player-toggle').hidden = isError;
    $('#btn-player-toggle').textContent = 'Pause';
  }
  function cardReadText(card) {
    const fs = card.practicalRoute.firstStep;
    return `${card.displayTitle}. ${card.summary} First step: ${fs.action} Helper: ${fs.helper.text}`;
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, summary, a');
    if (!t) return;
    if (t.dataset.nav) { showSection(t.dataset.nav); return; }
    if (t.id === 'btn-blank') { startBlank(); return; }
    if (t.id === 'btn-starter-memory') { startMemory(); return; }
    if (t.classList.contains('rating-opt')) {
      setRating(t.dataset.area, t.dataset.key);
      renderAreas();
      const again = $(`.rating-opt[data-area="${t.dataset.area}"][data-key="${t.dataset.key}"]`);
      if (again) again.focus({ preventScroll: true });
      announce(areaById(t.dataset.area).shortLabel + ': ' + t.textContent);
      return;
    }
    if (t.dataset.undo !== undefined) { doUndo(); return; }
    if (t.id === 'btn-view-tree' || t.id === 'btn-view-list') {
      commit(p => M.setResume(p, { view: t.id === 'btn-view-tree' ? 'tree' : 'list' }), { undoable: false, type: 'view' });
      renderTree();
      (t.id === 'btn-view-tree' ? $('#btn-view-tree') : $('#btn-view-list')).focus({ preventScroll: true });
      return;
    }
    if (t.dataset.openCard) { openSheet(t.dataset.openCard, t); return; }
    if (t.id === 'btn-sheet-close') { closeSheet(); return; }
    if (t.id === 'sheet-backdrop') { if (!$('#slot-sheet').hidden) closeSlot(); else closeSheet(); return; }
    if (t.id === 'btn-slot-close') { closeSlot(); return; }
    if (t.dataset.navGo) { showSection(t.dataset.navGo); return; }
    if (t.dataset.loadoutSet) {
      const id = t.dataset.loadoutCard; applyLoadout(id, t.dataset.loadoutSet); refreshBuildPanel(id);
      const b = $(`[data-loadout-set="${t.dataset.loadoutSet}"]`, $('#card-sheet')); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.loadoutRemove) {
      removeCard(t.dataset.loadoutRemove); refreshBuildPanel(t.dataset.loadoutRemove);
      announce('Removed from My build.');
      const b = $('[data-loadout-set]', $('#card-sheet')); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.profileSwitch) { switchToProfile(t.dataset.profileSwitch); return; }
    if (t.dataset.profileNew) { newProfile(t.dataset.profileNew === 'copy'); return; }
    if (t.dataset.profileDelete) {
      if (M.listProfiles(profile).length < 2) { profileMsg = 'This is your only saved build, so it can\'t be deleted. You can empty it instead.'; renderBuild(); focusAfterBuild('.profile-msg'); announce(profileMsg); return; }
      profileConfirm = t.dataset.profileDelete; profileMsg = ''; renderBuild(); focusAfterBuild('[data-profile-delete-confirm]'); return;
    }
    if (t.dataset.profileDeleteConfirm) { deleteProfileConfirmed(t.dataset.profileDeleteConfirm); return; }
    if (t.dataset.profileDeleteCancel !== undefined) { const id = profileConfirm; profileConfirm = null; renderBuild(); focusAfterBuild(`[data-profile-delete="${id}"]`); return; }
    if (t.dataset.loadoutTab) { buildGroup = t.dataset.loadoutTab; renderBuild(); const b = $(`[data-loadout-tab="${buildGroup}"]`); if (b) b.focus({ preventScroll: true }); announce(GROUP_BY_ID[buildGroup].label + ' group.'); return; }
    if (t.dataset.slotOpen) { openSlot({ mode: 'filled', perkId: t.dataset.slotOpen, group: t.dataset.slotGroup }, t); return; }
    if (t.dataset.slotAdd) { openSlot({ mode: 'empty', group: t.dataset.slotAdd }, t); return; }
    if (t.dataset.slotPick) {
      const id = t.dataset.slotPick, grp = slotState.group;
      if (!applyLoadout(id, grp).ok) return;   // keep the dialog open and focus where it is (FINDINGS #17)
      closeSlot({ restoreFocus: false });
      buildGroup = grp; renderBuild();
      const b = $(`[data-slot-open="${id}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.slotMove) {
      const id = slotState.perkId, grp = t.dataset.slotMove;
      if (!applyLoadout(id, grp).ok) return;   // FINDINGS #17
      closeSlot({ restoreFocus: false });
      buildGroup = grp; renderBuild();
      const b = $(`[data-slot-open="${id}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.slotRemove) {
      removeCard(t.dataset.slotRemove);
      closeSlot({ restoreFocus: false });
      renderBuild();
      announce('Removed from My build.');
      const b = $(`[data-loadout-tab="${buildGroup}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.slotCard) {
      const id = t.dataset.slotCard, trig = slotReturnFocus;
      closeSlot({ restoreFocus: false });
      openSheet(id, trig);
      return;
    }
    if (t.classList.contains('disclosure-btn') && t.tagName === 'BUTTON') {
      const open = t.getAttribute('aria-expanded') === 'true';
      t.setAttribute('aria-expanded', String(!open));
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = open;
      const arrow = t.querySelector('.disc-arrow');
      if (arrow) arrow.textContent = open ? '▸' : '▾';
      return;
    }
    if (t.dataset.pickAction) {
      const cardId = openCardId;
      firstStepDraft = { perkId: cardId, action: t.dataset.pickAction };   // UI state only: nothing to save
      $$('.option', $('#card-sheet')).forEach(o => o.setAttribute('aria-pressed', String(o.dataset.pickAction === t.dataset.pickAction)));
      announce('Smallest useful action: ' + t.dataset.pickAction);
      return;
    }
    if (t.id === 'btn-sheet-to-routes') {
      if (openCardId && !(firstStepDraft && firstStepDraft.perkId === openCardId)) {
        const c = cardById(openCardId);
        firstStepDraft = { perkId: openCardId, action: c.practicalRoute.firstStep.action };
      }
      closeSheet({ restoreFocus: false });
      showSection('first-step');
      return;
    }
    if (t.dataset.route) { chooseRoute(t.dataset.route); const b = $(`.route[data-route="${t.dataset.route}"]`); if (b) b.focus({ preventScroll: true }); return; }
    if (t.dataset.own) { addOwnWords(t.dataset.own); return; }
    if (t.dataset.audience) {
      const a = t.dataset.audience;
      commit(p => Object.assign({}, p, { passportExportChoices: { audience: a, include: M.defaultIncludeFor(a) } }), { label: 'Passport audience changed' });
      renderPassport();
      const b = $(`.chip-btn[data-audience="${a}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (t.id === 'btn-print') { window.print(); return; }
    if (t.id === 'btn-export') { downloadBackup(); return; }
    if (t.id === 'btn-import-cancel') { pendingImport = null; $('#import-preview').hidden = true; $('#import-file').value = ''; return; }
    if (t.id === 'btn-import-confirm') { confirmImport(); return; }
    if (t.id === 'btn-clear') {
      const box = $('#clear-preview');
      box.hidden = false;
      box.innerHTML = `<p class="warning-banner"><strong>⚠ This removes My build from this device.</strong></p>
        <p>On this device: ${esc(summarize(profile))}</p>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary" id="btn-clear-backup">Save a private backup first</button>
          <button type="button" class="btn btn-ghost" id="btn-clear-confirm">Clear now</button>
          <button type="button" class="btn btn-ghost" id="btn-clear-cancel">Cancel</button>
        </div>`;
      return;
    }
    if (t.id === 'btn-stale-reload') { location.reload(); return; }
    if (t.id === 'btn-clear-backup') { downloadBackup(); return; }
    if (t.id === 'btn-clear-confirm') { clearDevice(); return; }
    if (t.id === 'btn-clear-cancel') { $('#clear-preview').hidden = true; return; }
    if (t.id === 'btn-next') { onNext(); return; }
    if (t.id === 'btn-back') { onBack(); return; }
    if (t.dataset.speak === 'card' && openCardId) { const c = cardById(openCardId); speak(cardReadText(c), c.displayTitle); return; }
    if (t.dataset.speak === 'first') { const d = currentDraft(); speak('Your smallest useful action. ' + d.action, 'first step'); return; }
    if (t.id === 'btn-voice-settings' || t.hasAttribute('data-voice-settings')) { openVoiceSettings(t); return; }
    if (t.id === 'btn-voice-close') { closeVoiceSettings(); return; }
    if (t.id === 'btn-player-toggle') {
      if (!synth) return;
      if (synth.paused) { synth.resume(); t.textContent = 'Pause'; }
      else if (speaking) { synth.pause(); t.textContent = 'Resume'; }
      return;
    }
    if (t.id === 'btn-player-stop') { if (synth) synth.cancel(); speaking = false; $('#player').hidden = true; return; }
    if (t.id === 'btn-protect-download') { downloadStoredRaw(); return; }
    if (t.id === 'btn-protect-fresh') {
      saveBlocked = false; $('#protect-banner').hidden = true;
      autosave.resume(); autosave.flush({ force: true });
      announce('Started a fresh build. The unreadable copy is kept aside on this device.');
      return;
    }
    if (t.id === 'btn-resume-go') {
      const r = profile.resume || {};
      $('#resume-banner').hidden = true;
      if (r.sectionId === 'card' && r.perkId) { showSection('tree'); if (cardById(r.perkId)) openSheet(r.perkId); else announce('That card is no longer listed. You are on Supports.'); }
      else showSection(FLOW.includes(r.sectionId) ? r.sectionId : 'start');
      return;
    }
    if (t.id === 'btn-resume-dismiss') { $('#resume-banner').hidden = true; showSection('start'); return; }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('input[data-suggest]')) { toggleSuggestion(t.dataset.suggest, t.checked); return; }
    if (t.matches('input[data-include]')) {
      const s = t.dataset.include, on = t.checked;
      commit(p => {
        const ch = p.passportExportChoices || { audience: 'employer-or-education', include: [] };
        const include = (ch.include || []).filter(x => x !== s).concat(on ? [s] : []);
        return Object.assign({}, p, { passportExportChoices: Object.assign({}, ch, { include }) });
      }, { label: (on ? 'Included ' : 'Left out ') + (M.SECTION_LABELS[s] || s) + ' in the passport' });
      renderPassport();
      const again = $(`input[data-include="${s}"]`); if (again) again.focus({ preventScroll: true });
      return;
    }
    if (t.id === 'build-name') {
      const res = commit(p => M.setLabel(p, t.value), { label: 'Build name changed' }).result;
      const named = !!(store.get().label);
      if (res && res.truncated) t.value = store.get().label;
      refreshProfiles();   // r7-04: the chip and "Delete" button show the new name; focus stays in the field
      announce(named ? 'Build named.' : 'Build name cleared.');
      return;
    }
    if (t.id === 'import-file') { handleImportFile(t.files && t.files[0]); return; }
    if (t.id === 'voice-select' || t.id === 'voice-rate') {
      const voiceId = $('#voice-select').value || null, rate = parseFloat($('#voice-rate').value) || 1;
      commit(p => Object.assign({}, p, { voicePreferences: Object.assign({}, p.voicePreferences, { voiceId, rate }) }), { undoable: false, type: 'settings' });
    }
  });

  let voiceReturnFocus = null;
  function openVoiceSettings(trigger) {
    voiceReturnFocus = trigger;
    loadVoices();
    const pref = profile.voicePreferences || {};
    if (pref.rate) $('#voice-rate').value = pref.rate;
    $('#voice-settings').hidden = false;
    $('#voice-title').setAttribute('tabindex', '-1');
    $('#voice-title').focus();
  }
  function closeVoiceSettings() {
    // Closing settings keeps playback and place.
    $('#voice-settings').hidden = true;
    syncInert();
    if (voiceReturnFocus && document.contains(voiceReturnFocus)) voiceReturnFocus.focus({ preventScroll: true });
    voiceReturnFocus = null;
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
      const tag = (e.target && e.target.tagName) || '';
      const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable);
      if (!editing && store && store.canUndo() && (undoVisible() || !$$('.sheet-undo').every(el => el.hidden))) { e.preventDefault(); doUndo(); return; }
    }
    // Top-most dialog first: voice settings can open on top of the card sheet.
    if (!$('#voice-settings').hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeVoiceSettings(); return; }
      trapFocus($('#voice-settings'), e);
    } else if (!$('#slot-sheet').hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeSlot(); return; }
      trapFocus($('#slot-sheet'), e);
    } else if (!$('#card-sheet').hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      trapFocus($('#card-sheet'), e);
    }
  });

  /* Keep page padding in sync with the fixed next-action bar (which grows when the read-aloud player docks there). */
  function syncBarHeight() {
    const bar = $('#next-bar');
    const h = bar ? bar.getBoundingClientRect().height : 76;
    document.documentElement.style.setProperty('--bar-h', Math.ceil(h) + 'px');
  }
  if (window.ResizeObserver) new ResizeObserver(syncBarHeight).observe($('#next-bar'));
  window.addEventListener('resize', syncBarHeight);

  /* ---------- Boot ---------- */
  function protectUnreadable(why, raw, alreadyKept) {
    saveBlocked = true;
    storedRaw = raw == null ? null : String(raw);
    if (storedRaw != null && !alreadyKept) storage.keepAside(storedRaw);   // the adapter already keeps unreadable JSON aside
    const box = $('#protect-banner');
    $('#protect-why').textContent = why || 'The saved data could not be read.';
    $('#saved-badge').textContent = 'Not saved: choose an option above';
    box.hidden = false;
  }
  function removeCard(id) {
    if (!M.groupOf(profile, id)) return;
    const card = cardById(id);
    commit(p => M.removeFromLoadout(p, id), { label: 'Removed ' + (card ? card.displayTitle : 'a card no longer listed') + ' from My build' });
  }
  async function clearDevice() {
    const wasPaused = autosave.isPaused();
    autosave.pause();
    const res = await storage.clear();
    if (!res || !res.ok) {
      // r7 integrated: never announce success when storage failed. Keep the build as it is and say what happened.
      if (!wasPaused && !saveBlocked && !staleTab) autosave.resume();
      const msg = (res && res.message) || 'Could not clear My build on this device.';
      const box = $('#clear-preview');
      box.hidden = false;
      box.innerHTML = `<div class="clear-error" role="alert"><p><strong class="t-warn">⚠ Not cleared.</strong> ${esc(msg)}</p>
        <div class="row-actions"><button type="button" class="btn btn-ghost" id="btn-clear-confirm">Try again</button>
        <button type="button" class="btn btn-ghost" id="btn-clear-cancel">Cancel</button></div></div>`;
      $('#saved-badge').textContent = 'Not cleared';
      announce('Not cleared. ' + msg);
      const again = $('#btn-clear-confirm'); if (again) again.focus();
      return res;
    }
    pausedAfterClear = !saveBlocked;
    if (staleTab) { staleTab = false; $('#stale-banner').hidden = true; }
    store.replace(M.createBlankProfile(), { type: 'clear', undoable: false, persist: false });   // nothing is written until the next real change (FINDINGS #21)
    store.clearUndo(); hideUndo();
    $('#clear-preview').hidden = true;
    showSection('start');
    $('#saved-badge').textContent = 'Cleared from this device';
    announce('My build cleared from this device.');
    return res;
  }
  function downloadStoredRaw() {
    const blob = new Blob([storedRaw || ''], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'my-build-unreadable-PRIVATE.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function boot() {
    $('#crisis-text').textContent = C.copy.crisisUK;
    const tag = $('#build-tag'); if (tag) { tag.textContent = 'r7 preview'; tag.title = 'Build ' + BUILD_ID; tag.setAttribute('data-build', BUILD_ID); }
    const loaded = await storage.load();
    let initial = null, protect = null;
    if (loaded.status === 'ok' || loaded.status === 'recovered') {
      const res = M.parseImportObject(loaded.data, KNOWN);
      if (res.ok) { initial = res.profile; loadedFromStorage = true; }
      else protect = { why: res.errors && res.errors[0], raw: loaded.raw, kept: false };   // FINDINGS #1: never overwrite what we could not read
    } else if (loaded.status === 'corrupt') {
      protect = { why: 'The saved data could not be read.', raw: loaded.raw, kept: true };
    }
    store = window.MHStore.createStore(initial || M.createBlankProfile(), { freeze: DEV, onError: e => { if (window.console) console.error(e); } });
    profile = store.get();
    store.subscribe(onStoreChange);                       // first: keeps `profile` in step before anything else reacts
    autosave = window.MHStorage.createAutosave(store, storage, { delayMs: 0, paused: !!protect, onStatus: onSaveStatus });
    if (protect) protectUnreadable(protect.why, protect.raw, protect.kept);
    else if (loaded.status === 'unavailable') { $('#saved-badge').textContent = 'Not saved'; lastSaveOk = false; announce(loaded.message || 'Storage is blocked in this browser.'); }
    window.addEventListener('pagehide', () => autosave.flush());
    // r7 integrated: the 'storage' event fires in OTHER tabs only, so any change to our keys means this tab is out of date.
    window.addEventListener('storage', e => {
      if (e.storageArea && e.storageArea !== window.localStorage) return;
      if (e.key === window.MHStorage.EPOCH_KEY) markStale('cleared');
      else if (e.key === window.MHStorage.KEY || e.key === null) markStale(e.newValue == null ? 'cleared' : 'changed');
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave.flush(); });
    const r = profile.resume || {};
    let start = 'start';
    if (loadedFromStorage && r.sectionId && r.sectionId !== 'start') {
      $('#resume-banner').hidden = false;
      const label = r.sectionId === 'card' ? 'a card you had open' : (NAV.find(n => n.id === r.sectionId) || {}).label;
      $('#resume-text').textContent = `You're back where you left off: ${label || 'your last section'}.`;
    }
    showSection(start, { noResumeSave: true, focus: false });
    // Deep link from the website: #card=<perk id> opens that card (only if it exists; never changes My build).
    const m = /^#card=([a-z0-9-]+)$/.exec(location.hash || '');
    if (m && cardById(m[1])) { showSection('tree', { focus: false, noResumeSave: true }); openSheet(m[1], null, true); }
    // r7-04: a later "Open in Medihacker" link in a tab that already has Medihacker open (hash change, no reload).
    window.addEventListener('hashchange', () => {
      const h = /^#card=([a-z0-9-]+)$/.exec(location.hash || '');
      if (!h || !cardById(h[1])) return;
      closeSlot({ restoreFocus: false });
      if (!$('#card-sheet').hidden) closeSheet({ restoreFocus: false, noResumeSave: true });
      showSection('tree', { focus: false, noResumeSave: true }); openSheet(h[1], null, true);
    });
    syncBarHeight();
    if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }
  }

  // Expose for automated tests
  window.MHApp = {
    getDraft: () => firstStepDraft, isSaveBlocked: () => saveBlocked, getProfile: () => profile, showSection,
    getStorageKind: () => storage.kind, getSlotState: () => slotState,
    canUndo: () => !!(store && store.canUndo()), undoLabel: () => (store ? store.undoLabel() : null), undo: doUndo,
    flush: () => (autosave ? autosave.flush() : Promise.resolve({ ok: false })), isDev: () => DEV,
    buildId: BUILD_ID, isStale: () => staleTab, tryAddToLoadout: (id, g) => applyLoadout(id, g || 'toDiscuss'),
    canSlot: id => canSlot(cardById(id)), clearDevice
  };

  boot();
})();
