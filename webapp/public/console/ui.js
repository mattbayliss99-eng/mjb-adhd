/* State, unified MJB shell, mobile phone bar, and 3D book-open intro. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const byId = Object.fromEntries(PARTS.map(p => [p.id, p]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mjb.console.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mjb.console.' + k, JSON.stringify(v)); } catch {} }
};

function reduceSiteMotion() {
  try { return JSON.parse(localStorage.getItem('mjb-preview-prefs'))?.state?.motion === 'reduce'; }
  catch { return false; }
}
const TIERS = ['ultra', 'balanced', 'lite'];
const TIER_LABEL = { ultra: 'HDR: Ultra', balanced: 'HDR: Balanced', lite: 'HDR: Lite' };
const defaultTier = () => (window.innerWidth <= 768 ? 'balanced' : 'ultra');

const S = {
  view: 'brain', part: 'striatum', mode: 'parts', fam: null, chem: 'all', iron: false, pull: 0, cat: 2,
  still: reduceSiteMotion() || matchMedia('(prefers-reduced-motion:reduce)').matches,
  tier: store.get('tier', null) || defaultTier(),
  off: new Set(),
  seen: new Set(store.get('seen', [])),
  saved: new Set(store.get('saved', [])),
  trail: [], hover: null,
  labelSpread: Math.max(0, Math.min(100, Number(store.get('vis.spread', 65)))),
  sharpen: Math.max(0, Math.min(100, Number(store.get('vis.sharpen', 65)))),
  clarity: Math.max(0, Math.min(100, Number(store.get('vis.clarity', 72)))),
  zen: false
};
if (!TIERS.includes(S.tier)) S.tier = defaultTier();

const bus = new EventTarget();
const change = what => { bus.dispatchEvent(new CustomEvent('change', { detail: what })); };

/* ---------- readings ---------- */
const num = v => Array.isArray(v) ? v[0] : null;
function level(p, k) {
  const v = p.chem[k];
  if (v === undefined) return null;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.refRegion) return null;
    if (v.tier) return TIER[v.tier] ?? null;
    return null;
  }
  return typeof v === 'string' ? (TIER[v] ?? null) : num(v) / CHEM[k].top;
}
function lead(p) {
  if (p.makes) return p.makes;
  let best = null, top = 0;
  for (const k of ['da', 'ht', 'na', 'gaba']) {
    const l = level(p, k); if (l !== null && l > top) { top = l; best = k; }
  }
  return best;
}
const reading = (p, k) => {
  const v = p.chem[k];
  if (v === undefined) return 'No value shown';
  if (v && typeof v === 'object' && !Array.isArray(v)) return v.label || 'No value shown';
  if (typeof v === 'string') return v + ' (illustrative tier)';
  const u = CHEM[k].unit;
  if (v[1]) return String(v[1]);
  return String(v[0]) + (u === 'pmol/g' ? ' pmol/g' : u === 'BP' ? ' BP' : '');
};
const cite = keys => keys.map(k => `<a href="${REFS[k][2]}" target="_blank" rel="noopener" title="${REFS[k][1]}">${REFS[k][0]}</a>`).join(', ');
const state = ([, need, help]) => need.some(i => S.off.has(i)) ? 'd' : help.some(i => S.off.has(i)) ? 's' : 'r';


const consoleLegend = $('#helper-wrap');
const consoleCompact = matchMedia('(max-width: 768px), (max-height: 590px)');
function placeConsoleLegend() {
  const head = $('#sheet .sheet-head');
  if (consoleCompact.matches && S.view === 'brain' && head) head.after(consoleLegend);
  else $('#foot').before(consoleLegend);
}
consoleCompact.addEventListener('change', () => { placeConsoleLegend(); window.__console?.size(); });
$('#modes').insertAdjacentHTML('beforeend', '<small id="console-caution">These views cannot diagnose ADHD.</small>');
const legendCSS = document.createElement('style');
legendCSS.textContent = `
#console-caution { display:none; font-size:12px; line-height:1.35; text-align:center; color:var(--cream); background:#0e0d0be8; padding:1px 6px; border-radius:4px }
body:is(.zen-mode,.bottom-min,.helper-min) #stage:not([data-mode="parts"]) #console-caution { display:block }
#sheet #helper-wrap { margin:10px 0 0; max-width:100%; padding:8px 34px 8px 10px }
#sheet #helper-wrap #key { font-size:13.5px; line-height:1.42; max-width:none }
#sheet #helper-close { min-height:26px; height:26px; width:26px }
#sheet details.src summary { color:var(--teal); cursor:pointer; padding:8px 0 }
#sheet details.src ul { padding-left:18px }
#sheet details.src li { margin-bottom:7px }
#list { overflow-wrap:anywhere }
#list table { table-layout:fixed }
#list td button { white-space:normal; overflow-wrap:anywhere }
@media (max-width:768px), (max-height:590px) {
  #stage:not([data-mode="parts"]) #console-caution { display:block }
  #vis-drawer-tab, body.zen-mode #vis-drawer-tab { top:128px }
  #foot { gap:4px }
  #foot button { padding-inline:6px }
  #mode button { font-size:12px; padding-inline:6px; min-height:36px }
  #sub button { min-height:36px; font-size:12px; padding-inline:8px }
}
@media (max-width:768px) {
  #list table, #list tbody {display:block}
  #vis-drawer-tab, body.zen-mode #vis-drawer-tab { top:108px; padding:5px; min-height:29px; font-size:11px }
  #stage[data-mode="adhd"] #vis-drawer-tab {top:76px}
  #vis-drawer { max-height:calc(100% - 8px); overflow-y:auto }
}
@media (max-width:360px) {
  #mode button { font-size:11.5px; padding-inline:4px }
  #mode {gap:3px; padding-inline:3px}
  #foot button { padding-inline:4px; font-size:12px }
}
`;
document.head.append(legendCSS);
addEventListener('DOMContentLoaded', () => {
  const tag = $$('#labels button').find(el=>el.textContent===byId.striatum.name);
  if (tag) { tag.title=tag.textContent; tag.textContent='Dorsal striatum'; }
});

/* ---------- spec sheet ---------- */
function sheet() {
  const p = byId[S.part], cut = S.off.has(p.id), ev = EVID[p.adhd[0]], pos = PARTS.indexOf(p);
  const saved = S.saved.has(p.id);
  const pct = b => Math.max(0, Math.min(100, (b - 20) / 22 * 100));
  $('#sheet').style.setProperty('--c', FAM[p.fam][1]);
  $('#sheet').innerHTML = `
  <div class="sheet-head">
    <div><h2>${p.name}</h2><p class="role">${p.part}</p></div>
    <button id="save-part" aria-pressed="${saved}" title="Save this part for quick access">${saved ? '★ Saved' : '☆ Save'}</button>
  </div>
  <p class="job">${p.job}</p>${p.jobR?.length ? `<p class="src">${cite(p.jobR)}</p>` : ''}
  <button id="cut" class="${cut ? 'done' : ''}">${cut ? 'Plug back in' : 'Unplug to explore related functions'}</button>
  ${cut ? `<p style="margin-top:12px"><strong>${p.off[0]}:</strong> ${p.off[1]}</p>${p.off[2].length ? `<p class="src">${cite(p.off[2])}</p>` : ''}` : ''}
  ${S.off.size ? (() => {
    const activeNotes = JOBS.filter(j => state(j) !== 'r' && (j[3] || j[4]?.length));
    const noteHtml = activeNotes.map(j => `<p class="src"><strong>${j[0]}:</strong> ${j[3] ? j[3] + ' ' : ''}${j[4]?.length ? cite(j[4]) : ''}</p>`).join('');
    return `<ul id="jobs">${JOBS.map(j => { const s = state(j); return `<li class="${s}"><span>${j[0]}</span><b>${{ r: 'No link shown', s: 'Other link', d: 'Featured link' }[s]}</b></li>`; }).join('')}</ul>${noteHtml}<p class="src">This simplified model highlights connections. The effects of injury vary with its location, extent and the rest of the network. Unplugging a region does not simulate ADHD. Featured link and Other link are editorial examples.</p>${S.off.size > 1 || !cut ? '<button id="all" style="margin-top:10px">Plug everything back in</button>' : ''}`;
  })() : ''}
  <h3>Standout spec</h3><p>${p.spec}</p>${p.specR.length ? `<p class="src">${cite(p.specR)}</p>` : ''}
  ${(() => {
    const relWires = WIRES.filter(w => (w[0] === p.id || w[1] === p.id) && w[3]);
    if (!relWires.length && !p.wireNote) return '';
    const items = relWires.map(w => `<li><strong>${byId[w[0]].name.split(' · ')[0]} → ${byId[w[1]].name.split(' · ')[0]}:</strong> ${w[3]}${w[4]?.length ? ` <span class="src">(${cite(w[4])})</span>` : ''}</li>`).join('');
    const extra = p.wireNote ? `<li>${p.wireNote}${p.wireNoteR?.length ? ` <span class="src">(${cite(p.wireNoteR)})</span>` : ''}</li>` : '';
    return `<h3>Route notes</h3><ul class="wire-notes">${extra}${items}</ul><p class="src">Arrows show selected routes between parts of regions. Some pass through relays. Much of the evidence comes from animal studies. Moving lights illustrate direction only.</p>`;
  })()}
  <h3>Chemical markers</h3>
  <p class="src">The bars show different markers. BP means binding potential. Open the measurement notes for the methods.</p>
  <details class="src"><summary>Measurement notes</summary><ul>${Object.values(CHEM).map(c => `<li><strong>${c.name}</strong> · ${c.what}. ${cite([c.ref])}</li>`).join('')}</ul></details>
  <div class="bars">${Object.entries(CHEM).map(([k, c]) => { const l = level(p, k); return `<div style="--c:${c.col}"><span>${c.name}</span><u class="${l === null ? 'none' : ''}">${l === null ? '' : `<i style="width:${Math.max(l * 100, l ? 1.2 : 0)}%"></i>`}</u><em>${reading(p, k)}</em></div>`; }).join('')}</div>
  ${p.chemNote ? `<p class="src">${p.chemNote}</p>` : ''}
  <p class="src">Compare regions within one marker. Each scale uses a different measure. A longer bar cannot tell us how much transmitter is released or how strongly a circuit is inhibited. A full bar is the display maximum. High, Middle and Low are illustrative tiers. Hatching means no single value is displayed.</p>
  <h3>Resting glucose use</h3>
  ${p.burn ? `<div class="draw"><i style="left:${pct(33.5)}%"></i><b style="left:${pct(p.burn)}%"></b></div><p>${p.burnT}. <small>The black line is the Heiss 2004 cerebral cortex mean (33.5 µmol/100 g/min).</small></p><p class="src">${cite([...new Set([...(p.burnRef || ['heiss']), 'heiss'])])}</p>` : '<p>No value shown in the two PET studies used here, so this region is shaded with hatching in the Heat view.</p>'}
  <h3>ADHD evidence</h3><p class="src">Group comparisons cannot diagnose ADHD in one person. The letter d gives the difference in group means in standard deviation units.</p><span class="tag" style="--c:${ev[1]}">${ev[0]}</span><p>${p.adhd[1]}</p>${p.adhd[2].length ? `<p class="src">${cite(p.adhd[2])}</p>` : ''}
  ${p.animalNote ? `<h3>Separate animal study</h3><p>${p.animalNote}</p><p class="src">${cite(p.animalRef)}</p>` : ''}
  <details class="spoken-text"><summary>Read the console overview</summary><p>${VOICEOVER_TRANSCRIPT}</p></details><h3>Read next on the site</h3><ul class="go">${[...(functionGuides[p.id] || []), ...p.links].map(l => `<li><a href="${SITE + l[1]}" >${l[0]}</a></li>`).join('')}</ul>`;

  placeConsoleLegend();
  $('#save-part').onclick = () => {
    saved ? S.saved.delete(p.id) : S.saved.add(p.id);
    store.set('saved', [...S.saved]);
    sheet();
    renderSavedPop();
  };
  $('#cut').onclick = () => {
    const wasCut = cut;
    wasCut ? S.off.delete(p.id) : S.off.add(p.id);
    window.__audio?.playSfx(wasCut ? 'plug_restore' : 'unplug_arc');
    sheet();
    animateSheet();
    $('#cut').focus({ preventScroll: true });
    $('#sheet').scrollTop = 0;
    change('off');
  };
  const all = $('#all');
  if (all) all.onclick = () => {
    S.off.clear();
    window.__audio?.playSfx('plug_restore');
    sheet();
    change('off');
  };
  $('#walk span').textContent = `${pos + 1} of ${PARTS.length}`;
}

function catSheet() {
  if (S.cat < 0 || !TREE[S.cat]) {
    $('#sheet').style.setProperty('--c', '#E8D48A');
    $('#sheet').innerHTML = `<h2>MJB ADHD</h2><p class="role">Site map overview · ${TREE.length} branches</p><p class="job">Select any outer branch orb to fan out its pages, or click the central <strong>MJB ADHD</strong> node at any time to re-centre the constellation.</p><ul class="go" style="margin-top:14px">${TREE.map(([n, c, k], i) => `<li><button type="button" class="map-branch-btn" data-pick-cat="${i}" style="--bc:${c}"><span>${n}</span><small>${k.length} pages</small></button></li>`).join('')}</ul>`;
    $('#walk span').textContent = `Overview`;
    return;
  }
  const [name, col, kids] = TREE[S.cat];
  $('#sheet').style.setProperty('--c', col);
  $('#sheet').innerHTML = `<h2>${name}</h2><p class="role">${kids.length} ways in</p><p class="job">Pick a page, or click the central <strong>MJB ADHD</strong> node to re-centre the full map.</p><ul class="go" style="margin-top:14px">${kids.map(k => `<li>${link(k)}</li>`).join('')}</ul>`;
  $('#walk span').textContent = `${S.cat + 1} of ${TREE.length}`;
}
const link = ([t, u]) => u[0] === '#' ? `<a href="${u}" data-go="${u.slice(1)}">${t}</a>` : `<a href="${SITE + u}" target="_blank" rel="noopener">${t}</a>`;

/* ---------- moves ---------- */
function pick(id, { trail = true, quiet } = {}) {
  if (!byId[id]) return;
  if (trail && S.part !== id && S.view !== 'map') S.trail.push(S.part);
  S.part = id; S.seen.add(id); store.set('seen', [...S.seen]);
  if (S.view === 'map') setView('brain', true);
  sheet(); $('#sheet').scrollTop = 0; rail(); hash(id, quiet); crumb();
  $('#back').disabled = !S.trail.length;
  if (!quiet) { window.__audio?.playSfx('region_select'); lockFlash(); }
  animateSheet();
  change('part');
}
let own = null;
function hash(h, quiet) {
  if (location.hash.slice(1) !== h) {
    if (!quiet) own = h;
    quiet ? history.replaceState(null, '', '#' + h) : location.hash = h;
  }
}
function syncMapHint() {
  const h = $('#map-hint');
  if (h) h.hidden = S.view !== 'map' || S.cat < 0;
}
function setView(v, silent) {
  S.view = v;
  if (v !== 'brain') $('#foot').before(consoleLegend);
  $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  $('#list').hidden = v !== 'list';
  const isBrain = v === 'brain';
  $('#modes').style.display = $('#stage-bottom').style.display = isBrain ? '' : 'none';
  if ($('#eq-dock')) $('#eq-dock').style.display = isBrain ? '' : 'none';
  if ($('#vis-drawer-tab')) $('#vis-drawer-tab').style.display = isBrain ? '' : 'none';
  if (!isBrain && $('#vis-drawer')) setVisDrawer(false);
  if ($('#bottom-restore')) $('#bottom-restore').hidden = !isBrain || !document.body.classList.contains('bottom-min') || S.zen;
  if (v === 'list') list();
  if (v === 'map') catSheet(); else sheet();
  $('#next').textContent = v === 'map' ? 'Next topic' : 'Next part';
  if (!silent) hash(v === 'brain' ? S.part : v);
  syncMapHint();
  syncPhoneBar();
  crumb();
  change('view');
}
function setCat(i) {
  if (i === -1 || i === null) S.cat = -1;
  else S.cat = ((i % TREE.length) + TREE.length) % TREE.length;
  rail();
  if (S.view === 'map') catSheet();
  syncMapHint();
  crumb();
  $('#sheet').scrollTop = 0;
  change('cat');
}
function crumb() {
  $('#crumb').innerHTML = S.view === 'map'
    ? `Site map / <strong>${S.cat < 0 ? 'MJB ADHD (Overview)' : TREE[S.cat][0]}</strong>`
    : `Brain and genetics / Brain console / <strong>${S.view === 'list' ? 'All parts' : byId[S.part].name}</strong>`;
}

/* ---------- rail ---------- */
function rail() {
  $('#route').innerHTML = ROUTE.map(r => `<li class="${r[1][0] === '#' ? 'here' : ''}">${link(r)}</li>`).join('');
  $('#seen span').textContent = `${S.seen.size} of ${PARTS.length}`;
  $('#seen i').style.width = S.seen.size / PARTS.length * 100 + '%';
  $('#tree').innerHTML = TREE.map(([n, c, k], i) => `<details style="--c:${c}" ${i === S.cat ? 'open' : ''}><summary data-cat="${i}"><i></i>${n}<span>${k.length}</span></summary>${k.map(l => link(l).replace('<a ', l[1][0] === '#' && S.view !== 'map' ? '<a class="here" ' : '<a ')).join('')}</details>`).join('');
}
$('#tree').onclick = e => {
  const s = e.target.closest('summary');
  if (s) {
    e.preventDefault();
    const i = +s.dataset.cat;
    if (i === S.cat && s.parentNode.open) s.parentNode.open = false;
    else { setCat(i); $(`[data-cat="${i}"]`).focus(); }
  }
};

function closePops() {
  $$('.sheet-pop').forEach(el => el.classList.remove('open'));
  syncPhoneBar();
}
function drawer(open) {
  $('#rail').classList.toggle('open', open);
  $('#browse').setAttribute('aria-expanded', open);
  syncPhoneBar();
}
$('#browse').onclick = () => { closePops(); drawer(!$('#rail').classList.contains('open')); };

document.addEventListener('click', e => {
  const pc = e.target.closest('[data-pick-cat]');
  if (pc) {
    e.preventDefault();
    setCat(+pc.dataset.pickCat);
    return;
  }
  const g = e.target.closest('[data-go]');
  if (g) {
    e.preventDefault();
    if (S.view !== 'brain') setView('brain', true);
    pick(g.dataset.go);
    drawer(false); closePops();
    return;
  }
  if (e.target.closest('[data-close-pop]')) { closePops(); return; }
  if (e.target.closest('[data-mjb-dock]') || !e.target.closest('#rail,#browse,#phone-bar,.sheet-pop')) {
    drawer(false); closePops();
  }
});

/* ---------- mobile phone bar ---------- */
function syncPhoneBar() {
  const railOpen = $('#rail').classList.contains('open');
  const savedOpen = $('#pop-saved').classList.contains('open');
  const toolsOpen = $('#pop-tools').classList.contains('open');
  $('#pb-topics').setAttribute('aria-pressed', railOpen);
  $('#pb-saved').setAttribute('aria-pressed', savedOpen);
  $('#pb-tools').setAttribute('aria-pressed', toolsOpen);
  $('#pb-brain').setAttribute('aria-pressed', !railOpen && !savedOpen && !toolsOpen && S.view === 'brain');
}
function renderSavedPop() {
  const savedList = [...S.saved].filter(id => byId[id]);
  const seenList = [...S.seen].filter(id => byId[id] && !S.saved.has(id));
  const row = id => `<li><button type="button" data-pick-pop="${id}"><span>${byId[id].name}</span><small style="color:var(--muted)">${byId[id].part}</small></button></li>`;
  $('#saved-body').innerHTML = `
    <p style="font-size:13.5px;color:var(--teal);margin-bottom:6px">Bookmarked (${savedList.length})</p>
    ${savedList.length ? `<ul class="pop-list">${savedList.map(row).join('')}</ul>` : '<p style="font-size:13.5px;color:var(--muted);margin-bottom:10px">Tap ☆ Save on any part to pin it here.</p>'}
    ${seenList.length ? `<p style="font-size:13.5px;color:var(--muted);margin:12px 0 6px">Recently inspected (${seenList.length})</p><ul class="pop-list">${seenList.slice(0, 6).map(row).join('')}</ul>` : ''}`;
}
$('#pop-saved').onclick = e => {
  const b = e.target.closest('[data-pick-pop]');
  if (b) { pick(b.dataset.pickPop); closePops(); drawer(false); }
};
$('#pb-topics').onclick = () => {
  const was = $('#rail').classList.contains('open');
  closePops(); drawer(!was);
};
$('#pb-brain').onclick = () => {
  closePops(); drawer(false);
  if (S.view !== 'brain') setView('brain');
};
$('#pb-saved').onclick = () => {
  const was = $('#pop-saved').classList.contains('open');
  drawer(false); closePops();
  if (!was) { renderSavedPop(); $('#pop-saved').classList.add('open'); $('#pop-saved [data-close-pop]').focus({ preventScroll: true }); }
  syncPhoneBar();
};
$('#pb-tools').onclick = () => {
  const was = $('#pop-tools').classList.contains('open');
  drawer(false); closePops();
  if (!was) { $('#pop-tools').classList.add('open'); $('#pop-tools [data-close-pop]').focus({ preventScroll: true }); }
  syncPhoneBar();
};
$$('[data-view-pop]').forEach(b => b.onclick = () => { setView(b.dataset.viewPop); closePops(); });

/* ---------- quality tier ---------- */
function syncTier(keep = true) {
  const lbl = TIER_LABEL[S.tier];
  $('#quality').textContent = lbl;
  $('#quality').dataset.tier = S.tier;
  $('#pt-quality').textContent = lbl;
  if (keep) store.set('tier', S.tier);
  change('tier');
}
function cycleTier() {
  S.tier = TIERS[(TIERS.indexOf(S.tier) + 1) % TIERS.length];
  syncTier();
}
$('#quality').onclick = cycleTier;
$('#pt-quality').onclick = cycleTier;

/* ---------- list view ---------- */
function list() {
  $('#list').innerHTML = `<h2>All 19 console regions</h2><p>Choose a region to open its text summary and sources. Explore 19 regions on a 3D brain model made from anatomical templates and five simplified shapes. <strong>These views cannot tell you whether one person has ADHD.</strong> The role names are analogies. Colours illustrate the Chemistry overview. The two PET studies used different methods, so small differences in resting glucose use are hard to interpret. Huisman values were converted from µmol/cm³/min assuming a density of 1.04 g/cm³. For the full 22-structure anatomical reference, see the <a href="${SITE}/brain/" target="_blank" rel="noopener">Brain Atlas</a>.</p><table><thead><tr><th>Region</th><th>Role</th><th>Resting glucose (µmol/100 g/min)</th><th>Colour key</th><th>ADHD evidence</th></tr></thead><tbody>${
    PARTS.map(p => `<tr><td><button data-pick="${p.id}">${p.name}</button></td><td>${p.part}</td><td data-l="Resting glucose (µmol/100 g/min)">${p.burnList ?? p.burn ?? 'No value shown'}${p.burnRef?.length ? ` <small>${cite(p.burnRef)}</small>` : ''}</td><td data-l="Colour key">${lead(p) ? CHEM[lead(p)].name : 'Illustrative'}</td><td data-l="ADHD evidence">${EVID[p.adhd[0]][0]}</td></tr>`).join('')}</tbody></table><p style="margin-top:18px">3D shapes: cortex and deep structures from the ENIGMA Toolbox (BSD 3-Clause, © 2020 saratheriver), cerebellum from SUITPy (MIT, © 2020 Diedrichsenlab). Five small structures are simplified and enlarged: subthalamic nucleus, hypothalamus, substantia nigra/VTA, dorsal raphe and locus coeruleus. Drawn with three.js (MIT).</p>`;
}
$('#list').onclick = e => {
  const b = e.target.closest('[data-pick]');
  if (b) { pick(b.dataset.pick); setView('list', true); $('#sheet').focus({ preventScroll: true }); }
};

/* ---------- scan controls ---------- */
const MODES = { parts: 'Components', heat: 'Heat', chem: 'Chemistry', adhd: 'ADHD evidence' };
function scan() {
  $('#mode').innerHTML = Object.entries(MODES).map(([k, t]) => `<button data-mode="${k}" aria-pressed="${S.mode === k}">${t}</button>`).join('');
  const b = (attr, v, t, on, c) => `<button data-${attr}="${v}" aria-pressed="${on}" ${c ? `style="--c:${c}"` : ''}>${t}</button>`;
  $('#sub').innerHTML = S.mode === 'parts' ? Object.entries(FAM).map(([k, f]) => b('fam', k, f[0], S.fam === k, f[1])).join('')
    : S.mode === 'heat' ? b('iron', 0, 'White-hot', !S.iron) + b('iron', 1, 'Iron', S.iron)
    : S.mode === 'chem' ? b('chem', 'all', 'All', S.chem === 'all') + Object.entries(CHEM).map(([k, c]) => b('chem', k, c.name, S.chem === k, c.col)).join('')
    : '';
  const c = CHEM[S.chem];
  $('#key').innerHTML = S.mode === 'parts' ? '<span class="note">Drag to turn. Tap a region to open it. Colours group related functions. Some routes pass through relays. Much of the evidence comes from animals. Moving lights show direction only.</span>'
    : S.mode === 'heat' ? `<div class="ramp" style="background:linear-gradient(90deg,${S.iron ? '#140a2e,#6d1a6e,#d8413c,#ff9a2b,#fff3c4' : '#0a0b0d,#3b3e42,#8b8f94,#d9dcdf,#fff'})"></div><div class="ends"><span>22 · pallidum</span><span>40 · putamen</span></div><span class="note">Estimated resting glucose use per 100 g per minute (µmol/100 g/min). Two PET studies used different methods. Small differences are hard to interpret. Hatching means no value shown. These views cannot tell you whether one person has ADHD.</span>`
    : S.mode === 'chem' ? (c ? `<span class="note">Marker · ${c.what}. Compare bars on the region sheets. Lighting is illustrative.${c.from ? ` The model highlights the ${byId[c.from].name.toLowerCase().replace('vta', 'VTA')} as a source regardless of the measured value. Moving lights show direction only.` : ''} These views cannot tell you whether one person has ADHD.</span>` : '<span class="note">The overview uses illustrative colours. Select one marker to compare regions. These views cannot tell you whether one person has ADHD.</span>')
    : `<div style="display:flex;flex-wrap:wrap;gap:2px 14px">${Object.values(EVID).map(e => `<span><i style="display:inline-block;width:11px;height:11px;background:${e[1]};margin-right:6px;border-radius:2px"></i>${e[0]}</span>`).join('')}</div><span class="note">Each colour highlights one finding or marks a gap in the selected studies. Effects and measures vary. d measures the difference in group averages in standard deviation units. These views cannot tell you whether one person has ADHD.</span>`;
  $('#stage').classList.toggle('heat', S.mode === 'heat');
  $('#stage').dataset.mode = S.mode;
  window.__console?.size();
}
$('#modes').onclick = e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.mode && d.mode !== S.mode) window.__audio?.playSfx('mode_shift');
  if (d.mode) S.mode = d.mode;
  if (d.fam) S.fam = S.fam === d.fam ? null : d.fam;
  if (d.iron) S.iron = d.iron === '1';
  if (d.chem) S.chem = d.chem;
  const key = Object.entries(d)[0];
  scan();
  if (consoleCompact.matches) $('#sheet').scrollTop = 0;
  $(`#modes [data-${key[0]}="${key[1]}"]`)?.focus();
  change('scan');
};
let pullSfxAt = 0, pullSfxVal = 0;
$('#ex').oninput = e => {
  S.pull = e.target.value / 100;
  if ($('#val-ex')) $('#val-ex').textContent = e.target.value + '%';
  // Throttled tactile slide hum: only after a meaningful move (>=7%) and at most every 340 ms.
  const now = performance.now();
  if (Math.abs(S.pull - pullSfxVal) >= 0.07 && now - pullSfxAt >= 340) {
    pullSfxAt = now; pullSfxVal = S.pull;
    window.__audio?.playSfx('pull_apart');
  }
  change('pull');
};
$('#back').onclick = () => { const id = S.trail.pop(); if (id) pick(id, { trail: false }); };
const doReset = () => { S.pull = 0; $('#ex').value = 0; if ($('#val-ex')) $('#val-ex').textContent = '0%'; S.fam = null; S.off.clear(); scan(); sheet(); change('reset'); };
if ($('#reset-view')) $('#reset-view').onclick = doReset;
if ($('#vis-reset-view')) $('#vis-reset-view').onclick = doReset;
$('#pt-reset').onclick = () => { doReset(); closePops(); };
$('#prev').onclick = () => S.view === 'map' ? setCat(S.cat < 0 ? TREE.length - 1 : S.cat - 1) : step(-1);
$('#next').onclick = () => S.view === 'map' ? setCat(S.cat < 0 ? 0 : S.cat + 1) : step(1);
function step(d) {
  const v = S.view;
  pick(PARTS[(PARTS.findIndex(p => p.id === S.part) + d + PARTS.length) % PARTS.length].id);
  if (v === 'list') setView('list', true);
}
$$('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));

function motion() {
  const lbl = S.still ? 'Motion off' : 'Motion on';
  $('#motion').textContent = lbl;
  $('#pt-motion').textContent = lbl;
  change('still');
}
$('#motion').onclick = () => { S.still = !S.still; motion(); };
document.addEventListener('mjb-motion', () => {
  S.still = document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (S.still) skipBookIntro();
  motion();
});
$('#pt-motion').onclick = () => { S.still = !S.still; motion(); };

/* ---------- R2.1: Unified Two-Stage Intro (Neuro-OS Boot -> Game-Engine HUD Lock-On) + Audio Controls ---------- */
let introTimers = [];
let introRunning = false;
let introSfxPlayed = { os: false, hud: false };

function clearIntroTimers() {
  introTimers.forEach(t => clearTimeout(t));
  introTimers = [];
}

function introSfx(stage) {
  if (stage === 1 && !introSfxPlayed.os) {
    introSfxPlayed.os = true;
    window.__audio?.playSfx('os_boot');
  }
  if (stage === 2 && !introSfxPlayed.hud) {
    introSfxPlayed.hud = true;
    window.__audio?.playSfx('engine_hud', { fadeIn: 0.28 });
  }
}

function skipBookIntro() {
  clearIntroTimers();
  introRunning = false;
  const el = $('#boot-intro');
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('stage1', 'stage2', 'done');
    el.dataset.stage = '0';
    el.setAttribute('aria-hidden', 'true');
  }
  $('#app').classList.remove('intro-blur', 'intro-resolving');
}

/* Stage 1 (~1.0s): Neuro-OS kernel boot. Stage 2 (~1.1s): boot card dissolves into HUD lock-on + focus pull. */
function playBookIntro({ force = false, stage1Ms = 1000, stage2Ms = 1100, sound = true } = {}) {
  const noIntro = new URLSearchParams(location.search).get('no-intro') === '1';
  let shown = false;
  try { shown = sessionStorage.getItem('mjb.console.intro') === '1'; sessionStorage.setItem('mjb.console.intro', '1'); } catch {}
  if (S.still || ((noIntro || shown) && !force)) { skipBookIntro(); return; }
  skipBookIntro();
  const el = $('#boot-intro'), app = $('#app');
  if (!el) return;
  introRunning = true;
  introSfxPlayed = { os: false, hud: false };

  el.classList.remove('hidden', 'stage1', 'stage2', 'done');
  el.setAttribute('aria-hidden', 'false');
  app.classList.remove('intro-resolving');
  app.classList.add('intro-blur');
  void el.offsetWidth;
  el.classList.add('stage1');
  el.dataset.stage = '1';
  if (sound) introSfx(1);

  introTimers.push(setTimeout(() => {
    el.classList.remove('stage1');
    el.classList.add('stage2');
    el.dataset.stage = '2';
    app.classList.remove('intro-blur');
    app.classList.add('intro-resolving');
    if (sound) introSfx(2);
  }, stage1Ms));
  introTimers.push(setTimeout(() => {
    el.classList.add('done');
  }, stage1Ms + stage2Ms - 300));
  introTimers.push(setTimeout(() => {
    skipBookIntro();
  }, stage1Ms + stage2Ms + 120));
}

$('#boot-intro').onclick = skipBookIntro;
// Browsers block audio before a user gesture: if the intro is still on screen at the first tap/key, start its current stage sound.
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => {
  if (!introRunning) return;
  const st = Number($('#boot-intro').dataset.stage);
  if (st >= 1) setTimeout(() => introSfx(st), 0);
}, { passive: true }));

$('#replay-intro').onclick = () => playBookIntro({ force: true });
$('#pt-intro').onclick = () => { closePops(); playBookIntro({ force: true }); };
window.__bookIntro = { play: playBookIntro, skip: skipBookIntro };
window.__consoleIntro = { play: playBookIntro, skip: skipBookIntro, stage: () => $('#boot-intro').dataset.stage };

/* Audio Toggle, Speed Pill & 42s Spoken Overview Player */
function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function fmtSpeed(v) {
  return (v === 1 ? '1.0' : String(v)) + '×';
}
function syncAudioUI() {
  const au = window.__audio;
  if (!au) return;
  const st = au.getOverviewState();
  const btn = $('#audio-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', st.enabled ? 'true' : 'false');
    btn.textContent = st.enabled ? 'Audio: On' : 'Audio: Off';
  }
  const pta = $('#pt-audio');
  if (pta) pta.textContent = st.enabled ? 'Audio: On' : 'Audio: Off';
  const durSec = Math.round(st.duration || 45.56);
  const ovBtn = $('#ov-play');
  if (ovBtn) {
    ovBtn.setAttribute('aria-pressed', st.playing ? 'true' : 'false');
    ovBtn.innerHTML = st.playing
      ? '<span class="ov-ico">❚❚</span> <span class="ov-lbl">Pause Overview</span>'
      : `<span class="ov-ico">▶</span> <span class="ov-lbl">${durSec}s Audio Overview</span>`;
  }
  const ptOv = $('#pt-overview');
  if (ptOv) ptOv.textContent = st.playing ? '❚❚ Pause Overview' : `▶ ${durSec}s Overview`;
  const ovMini = $('#ov-mini');
  if (ovMini && !document.body.classList.contains('ov-open')) {
    ovMini.textContent = st.playing ? '❚❚ Playing' : '▶ Listen';
  }
  const seek = $('#ov-seek');
  if (seek && st.duration > 0) {
    seek.value = String(Math.round((st.currentTime / st.duration) * 1000));
  }
  const tm = $('#ov-time');
  if (tm) tm.textContent = fmtTime(st.currentTime / (st.speed || 1)) + ' / ' + fmtTime(st.duration / (st.speed || 1));
  const sp = $('#ov-speed');
  if (sp) {
    sp.textContent = fmtSpeed(st.speed || 1);
    sp.setAttribute('aria-label', 'Playback speed ' + (st.speed === 1 ? '1.0' : st.speed) + ' times, tap to change');
    sp.dataset.speed = String(st.speed || 1);
  }
}
$('#audio-toggle').onclick = () => { window.__audio?.toggle(); syncAudioUI(); };
$('#pt-audio').onclick = () => { window.__audio?.toggle(); syncAudioUI(); };
function player(open) {
  document.body.classList.toggle('ov-open', open);
  const st = window.__audio?.getOverviewState();
  const playing = st?.playing;
  $('#ov-mini').textContent = open ? '▾ Audio' : (playing ? '❚❚ Playing' : '▶ Listen');
  $('#ov-mini').setAttribute('aria-expanded', String(open));
  if (!open && $('#ov-transcript')) {
    $('#ov-transcript').hidden = true;
    $('#ov-transcript-btn')?.setAttribute('aria-expanded', 'false');
  }
  window.__console?.size();
}
$('#ov-mini').onclick = () => {
  const open = !document.body.classList.contains('ov-open');
  player(open);
};
if ($('#ov-close')) $('#ov-close').onclick = () => player(false);
$('#ov-play').onclick = () => { window.__audio?.toggleOverview(); };
$('#pt-overview').onclick = () => { closePops(); player(true); window.__audio?.toggleOverview(); };
$('#ov-seek').oninput = e => { window.__audio?.seekOverview(Number(e.target.value) / 1000); };
$('#ov-speed').onclick = () => { window.__audio?.cycleSpeed(); syncAudioUI(); };
const trBtn = $('#ov-transcript-btn'), trBox = $('#ov-transcript');
if (trBtn && trBox) {
  trBox.textContent = typeof VOICEOVER_TRANSCRIPT !== 'undefined' ? VOICEOVER_TRANSCRIPT : '';
  trBtn.onclick = () => {
    const open = trBox.hidden;
    trBox.hidden = !open;
    trBtn.setAttribute('aria-expanded', String(open));
    window.__console?.size();
  };
}
window.__audio?.onUpdate(syncAudioUI);
syncAudioUI();

/* ---------- R2.1 fluidity: panel fade-slide + live HUD lock-ring flash ---------- */
function animateSheet() {
  if (S.still) return;
  const sh = $('#sheet');
  sh.classList.remove('sheet-enter');
  void sh.offsetWidth;
  sh.classList.add('sheet-enter');
}
function lockFlash() {
  if (S.still || S.view !== 'brain') return;
  const lf = $('#lock-flash');
  if (!lf) return;
  lf.classList.remove('on');
  void lf.offsetWidth;
  lf.classList.add('on');
}

/* ---------- routing & keyboard ---------- */
addEventListener('hashchange', route);
function route() {
  const h = location.hash.slice(1);
  if (own === h) { own = null; return; }
  own = null;
  if (h === 'map' || h === 'list') {
    if (S.view !== h) setView(h, true);
  } else if (byId[h]) {
    if (S.view !== 'brain') setView('brain', true);
    if (S.part !== h) pick(h, { quiet: true });
  }
}
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#boot-intro').classList.contains('hidden')) {
    skipBookIntro(); return;
  }
  if (e.key === 'Escape') {
    const pop = $('.sheet-pop.open'), railOpen = $('#rail').classList.contains('open');
    if (pop || railOpen) {
      const back = pop ? $(pop.id === 'pop-saved' ? '#pb-saved' : '#pb-tools') : [$('#browse'), $('#pb-topics')].find(b => b.offsetParent);
      closePops(); drawer(false); back?.focus(); return;
    }
  }
  if (e.target.id !== 'gl') return;
  if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
  if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
});


/* ---------- R2.4 Visual Clarity Sliders, Collapsible Panels & Clean Stage (Zen) ---------- */
function syncVisSliders() {
  if ($('#ex')) $('#ex').value = String(Math.round(S.pull * 100));
  if ($('#val-ex')) $('#val-ex').textContent = Math.round(S.pull * 100) + '%';
  if ($('#vis-spread')) $('#vis-spread').value = String(S.labelSpread);
  if ($('#val-spread')) $('#val-spread').textContent = S.labelSpread + '%';
  if ($('#vis-sharpen')) $('#vis-sharpen').value = String(S.sharpen);
  if ($('#val-sharpen')) $('#val-sharpen').textContent = S.sharpen + '%';
  if ($('#vis-clarity')) $('#vis-clarity').value = String(S.clarity);
  if ($('#val-clarity')) $('#val-clarity').textContent = S.clarity + '%';
}
if ($('#vis-spread')) $('#vis-spread').oninput = e => {
  S.labelSpread = Number(e.target.value);
  store.set('vis.spread', S.labelSpread);
  if ($('#val-spread')) $('#val-spread').textContent = S.labelSpread + '%';
  change('vis');
};
if ($('#vis-sharpen')) $('#vis-sharpen').oninput = e => {
  S.sharpen = Number(e.target.value);
  store.set('vis.sharpen', S.sharpen);
  if ($('#val-sharpen')) $('#val-sharpen').textContent = S.sharpen + '%';
  change('vis');
};
if ($('#vis-clarity')) $('#vis-clarity').oninput = e => {
  S.clarity = Number(e.target.value);
  store.set('vis.clarity', S.clarity);
  if ($('#val-clarity')) $('#val-clarity').textContent = S.clarity + '%';
  change('vis');
};
if ($('#vis-reset')) $('#vis-reset').onclick = () => {
  S.pull = 0; S.labelSpread = 65; S.sharpen = 65; S.clarity = 72;
  store.set('vis.spread', 65); store.set('vis.sharpen', 65); store.set('vis.clarity', 72);
  syncVisSliders();
  change('vis');
  change('pull');
};

function setVisDrawer(open) {
  const dr = $('#vis-drawer'), tab = $('#vis-drawer-tab');
  if (!dr || !tab) return;
  dr.hidden = !open;
  document.body.classList.toggle('vis-drawer-open', !!open);
  tab.setAttribute('aria-expanded', String(!!open));
  tab.textContent = open ? '⚙ Visuals ◂' : '⚙ Visuals ▸';
}
if ($('#vis-drawer-tab')) $('#vis-drawer-tab').onclick = () => setVisDrawer($('#vis-drawer').hidden);
if ($('#vis-drawer-close')) $('#vis-drawer-close').onclick = () => setVisDrawer(false);
if ($('#pt-visuals')) $('#pt-visuals').onclick = () => {
  closePops();
  setVisDrawer($('#vis-drawer').hidden);
};

function setRailMin(min) {
  $('#app').classList.toggle('rail-min', min);
  const b = $('#toggle-rail');
  if (b) { b.textContent = min ? '› Nav' : '‹ Nav'; b.setAttribute('aria-expanded', String(!min)); }
  window.__console?.size();
}
function setPanelMin(min) {
  $('#app').classList.toggle('panel-min', min);
  const b = $('#toggle-panel');
  if (b) { b.textContent = min ? '‹ Info' : 'Info ›'; b.setAttribute('aria-expanded', String(!min)); }
  window.__console?.size();
}
function setEqMin(min) {
  const isMin = !!min;
  document.body.classList.toggle('eq-min', isMin);
  store.set('eq.min', isMin);
  const r = $('#eq-restore');
  if (r) r.hidden = !isMin;
  window.__console?.size();
}
function setHelperMin(min) {
  const isMin = !!min;
  document.body.classList.toggle('helper-min', isMin);
  store.set('helper.min', isMin);
  if (!isMin && consoleCompact.matches) $('#sheet').scrollTop = 0;
  const r = $('#helper-restore');
  if (r) r.hidden = !isMin;
  window.__console?.size();
}
function setBottomMin(min) {
  document.body.classList.toggle('bottom-min', min);
  const b = $('#toggle-bottom'), r = $('#bottom-restore');
  if (b) { b.textContent = min ? 'Controls ▴' : 'Controls ▾'; b.setAttribute('aria-expanded', String(!min)); }
  if (r) r.hidden = !min || S.zen || S.view !== 'brain';
  window.__console?.size();
}
function setZen(on) {
  S.zen = !!on;
  document.body.classList.toggle('zen-mode', S.zen);
  if ($('#zen-toggle')) $('#zen-toggle').setAttribute('aria-pressed', String(S.zen));
  if ($('#zen-exit')) $('#zen-exit').hidden = !S.zen;
  if ($('#bottom-restore')) $('#bottom-restore').hidden = S.zen || !document.body.classList.contains('bottom-min') || S.view !== 'brain';
  window.__console?.size();
}

if ($('#toggle-rail')) $('#toggle-rail').onclick = () => setRailMin(!$('#app').classList.contains('rail-min'));
if ($('#toggle-panel')) $('#toggle-panel').onclick = () => setPanelMin(!$('#app').classList.contains('panel-min'));
if ($('#eq-close')) $('#eq-close').onclick = e => { e.stopPropagation(); setEqMin(true); };
if ($('#eq-restore')) $('#eq-restore').onclick = () => setEqMin(false);
if ($('#eq-wrap')) {
  $('#eq-wrap').addEventListener('dblclick', e => {
    if (e.target.closest('#eq-close')) return;
    setEqMin(true);
  });
  let lastEqTap = 0;
  $('#eq-wrap').addEventListener('touchend', e => {
    if (e.target.closest('#eq-close')) return;
    const now = performance.now();
    if (now - lastEqTap < 340) { lastEqTap = 0; setEqMin(true); }
    else lastEqTap = now;
  }, { passive: true });
}
if ($('#helper-close')) $('#helper-close').onclick = () => setHelperMin(true);
if ($('#helper-restore')) $('#helper-restore').onclick = () => setHelperMin(false);
if ($('#toggle-bottom')) $('#toggle-bottom').onclick = () => setBottomMin(!document.body.classList.contains('bottom-min'));
if ($('#bottom-restore')) $('#bottom-restore').onclick = () => setBottomMin(false);
if ($('#zen-toggle')) $('#zen-toggle').onclick = () => setZen(!S.zen);
if ($('#zen-exit')) $('#zen-exit').onclick = () => setZen(false);
if ($('#pt-zen')) $('#pt-zen').onclick = () => { closePops(); setZen(!S.zen); };

addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.zen) { setZen(false); return; }
  if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (!$('#boot-intro').classList.contains('hidden')) return;
    setZen(!S.zen);
  }
});

window.__uiR25 = { setZen, setRailMin, setPanelMin, setEqMin, setHelperMin, setBottomMin, setVisDrawer, setCat, player, syncVisSliders };
window.__uiR24 = window.__uiR25;
syncVisSliders();
setEqMin(!!store.get('eq.min', false));
setHelperMin(!!store.get('helper.min', false));

S.seen.add(S.part);
rail(); scan(); sheet(); motion(); syncTier(false); route(); crumb(); syncPhoneBar();
