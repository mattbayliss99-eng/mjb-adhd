/* MJB Brain Console R2 — ElevenLabs Web Audio API Engine + Live FFT Analyser
 * Supports both modular ../audio/*.mp3 files and embedded window.__AUDIO_B64__ (offline standalone). */
(() => {
  const KEYS = {
    book_open: 'sfx_book_open',
    os_boot: 'sfx_os_boot',
    engine_hud: 'sfx_engine_hud',
    region_select: 'sfx_region_select',
    unplug_arc: 'sfx_unplug_arc',
    plug_restore: 'sfx_plug_restore',
    mode_shift: 'sfx_mode_shift',
    pull_apart: 'sfx_pull_apart',
  };
  const OVERVIEW_KEY = 'overview_console_intro';

  // Opt-in: sound stays off until the visitor turns Audio on or presses play (saved choice respected).
  let enabled = (() => { try { return localStorage.getItem('mjb.console.audio') === 'true'; } catch { return false; } })();
  let ctx = null;
  let masterGain = null;
  let analyser = null;
  let freqData = null;
  let activeSfx = 0;
  const bufCache = new Map();
  const pendingDecode = new Map();

  let overviewEl = null;
  let overviewSource = null;
  let overviewPlaying = false;
  const listeners = new Set();

  function emit() {
    const st = getOverviewState();
    for (const fn of listeners) {
      try { fn(st); } catch {}
    }
  }

  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function getAudioUrl(fileKey) {
    if (window.__AUDIO_B64__ && window.__AUDIO_B64__[fileKey]) {
      return 'data:audio/mpeg;base64,' + window.__AUDIO_B64__[fileKey];
    }
    return './audio/' + fileKey + '.mp3';
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? 0.92 : 0;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.76;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, unlock, { passive: true, once: true });
  });

  async function loadBuffer(fileKey) {
    if (bufCache.has(fileKey)) return bufCache.get(fileKey);
    if (pendingDecode.has(fileKey)) return pendingDecode.get(fileKey);
    const ac = ensureContext();
    if (!ac) return null;

    const p = (async () => {
      try {
        let ab;
        if (window.__AUDIO_B64__ && window.__AUDIO_B64__[fileKey]) {
          ab = b64ToArrayBuffer(window.__AUDIO_B64__[fileKey]);
        } else {
          const resp = await fetch('./audio/' + fileKey + '.mp3');
          if (!resp.ok) return null;
          ab = await resp.arrayBuffer();
        }
        const decoded = await ac.decodeAudioData(ab.slice(0));
        bufCache.set(fileKey, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        pendingDecode.delete(fileKey);
      }
    })();
    pendingDecode.set(fileKey, p);
    return p;
  }

  async function playSfx(name, { gain: gainOpt, fadeIn = 0 } = {}) {
    if (!enabled) return;
    const fileKey = KEYS[name] || name;
    const ac = ensureContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      try { await ac.resume(); } catch { return; }
    }
    const buf = await loadBuffer(fileKey);
    if (!buf || !enabled) return;
    try {
      const src = ac.createBufferSource();
      src.buffer = buf;
      const g = ac.createGain();
      const base = gainOpt ?? (name === 'region_select' || name === 'pull_apart' ? 0.62 : name === 'mode_shift' ? 0.75 : 0.85);
      g.gain.value = fadeIn > 0 ? 0.0001 : base;
      if (fadeIn > 0) g.gain.exponentialRampToValueAtTime(base, ac.currentTime + fadeIn);
      src.connect(g);
      g.connect(masterGain);
      activeSfx++;
      src.onended = () => {
        activeSfx = Math.max(0, activeSfx - 1);
      };
      src.start(0);
    } catch {}
  }

  function ensureOverviewEl() {
    if (overviewEl) return overviewEl;
    overviewEl = new Audio();
    overviewEl.preload = 'metadata';
    overviewEl.src = getAudioUrl(OVERVIEW_KEY);
    overviewEl.preservesPitch = true;
    overviewEl.mozPreservesPitch = true;
    overviewEl.webkitPreservesPitch = true;
    overviewEl.playbackRate = speed;
    overviewEl.addEventListener('play', () => { overviewPlaying = true; emit(); });
    overviewEl.addEventListener('pause', () => { overviewPlaying = false; emit(); });
    overviewEl.addEventListener('ended', () => { overviewPlaying = false; emit(); });
    overviewEl.addEventListener('timeupdate', emit);
    overviewEl.addEventListener('loadedmetadata', emit);
    return overviewEl;
  }

  function connectOverviewToGraph() {
    const ac = ensureContext();
    const el = ensureOverviewEl();
    if (ac && !overviewSource) {
      try {
        overviewSource = ac.createMediaElementSource(el);
        overviewSource.connect(masterGain);
      } catch {}
    }
  }

  async function toggleOverview() {
    const el = ensureOverviewEl();
    connectOverviewToGraph();
    if (!el.paused && !el.ended) {
      el.pause();
      return;
    }
    if (!enabled) setEnabled(true);
    const ac = ensureContext();
    if (ac && ac.state === 'suspended') {
      try { await ac.resume(); } catch {}
    }
    try {
      if (el.ended) el.currentTime = 0;
      await el.play();
    } catch {}
  }

  const SPEEDS = [0.75, 1, 1.25, 1.5];
  let speed = (() => {
    try { const v = Number(JSON.parse(localStorage.getItem('mjb.console.speed'))); return SPEEDS.includes(v) ? v : 1; } catch { return 1; }
  })();
  function setSpeed(v) {
    if (!SPEEDS.includes(v)) return speed;
    speed = v;
    try { localStorage.setItem('mjb.console.speed', JSON.stringify(v)); } catch {}
    if (overviewEl) {
      overviewEl.preservesPitch = true;
      overviewEl.playbackRate = v;
    }
    emit();
    return speed;
  }
  function cycleSpeed() {
    return setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]);
  }

  function seekOverview(frac) {
    const el = ensureOverviewEl();
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 45.56;
    el.currentTime = Math.max(0, Math.min(dur, frac * dur));
    emit();
  }

  function getOverviewState() {
    const el = overviewEl;
    const dur = el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 45.56;
    const cur = el ? el.currentTime : 0;
    return {
      enabled,
      playing: !!(el && !el.paused && !el.ended),
      currentTime: cur,
      duration: dur,
      speed,
      playbackRate: el ? el.playbackRate : speed,
    };
  }

  function setEnabled(val) {
    enabled = !!val;
    try { localStorage.setItem('mjb.console.audio', String(enabled)); } catch {}
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(enabled ? 0.92 : 0, ctx.currentTime, 0.03);
    }
    if (!enabled && overviewEl && !overviewEl.paused) {
      overviewEl.pause();
    }
    emit();
  }

  function toggle() {
    setEnabled(!enabled);
    return enabled;
  }

  function isPlaying() {
    return enabled && (activeSfx > 0 || overviewPlaying);
  }

  function getSpectrum(out) {
    if (!analyser || !freqData || !isPlaying()) return 0;
    analyser.getByteFrequencyData(freqData);
    const bins = freqData.length; // 128 bins (0..22kHz)
    const n = out.length;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      // Logarithmic-ish mapping across speech & harmonic SFX range (bins 1..72)
      const u = i / Math.max(1, n - 1);
      const b0 = Math.floor(1 + Math.pow(u, 1.55) * Math.min(72, bins - 2));
      const b1 = Math.min(bins - 1, b0 + 1);
      const v = ((freqData[b0] + freqData[b1]) * 0.5) / 255;
      const shaped = Math.min(0.98, Math.pow(v, 0.85) * 1.18);
      out[i] = shaped;
      sum += shaped;
    }
    return sum / n;
  }

  function onUpdate(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.__audio = {
    isEnabled: () => enabled,
    setEnabled,
    toggle,
    playSfx,
    toggleOverview,
    setSpeed,
    cycleSpeed,
    getSpeed: () => speed,
    SPEEDS,
    seekOverview,
    getOverviewState,
    isPlaying,
    getSpectrum,
    onUpdate,
    unlock,
  };
})();
