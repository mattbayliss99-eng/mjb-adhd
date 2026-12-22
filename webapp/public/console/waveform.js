/* Northern-Lights / Nebula-Galaxy Audio-EQ Telemetry Waveform (R2)
 * Driven by live Web Audio API FFT spectrum whenever ElevenLabs audio plays,
 * smoothly blending back to brain-telemetry harmonics (S.mode, S.part, S.chem, S.off, S.pull). */
(() => {
  const wrap = $('#eq-wrap');
  const canvas = $('#eq-canvas');
  const statusEl = $('#eq-status');
  const readoutEl = $('#eq-readout');
  if (!canvas || !wrap) return;
  const ctx = canvas.getContext('2d');
  const BARS = 44;
  const current = new Float32Array(BARS);
  const peaks = new Float32Array(BARS);
  const target = new Float32Array(BARS);
  const fftBuf = new Float32Array(BARS);
  let audioBlend = 0;
  let W = 300, H = 48, dpr = 1, t = 0, last = performance.now(), running = true;

  const CHEM_KEYS = ['da', 'ht', 'na', 'ach', 'gaba'];
  const MODE_NAMES = { parts: 'Components', heat: 'Thermal', chem: 'Chemistry', adhd: 'ADHD Evidence' };

  function resize() {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  resize();

  function computeProfile(dt) {
    const p = byId[S.part];
    const dead = S.off.has(p.id);
    const au = window.__audio;
    const liveAudio = !!(au && au.isPlaying());
    const ovPlaying = !!(au && au.getOverviewState().playing);

    if (liveAudio) {
      au.getSpectrum(fftBuf);
      audioBlend = Math.min(1, audioBlend + dt * 11);
    } else {
      audioBlend = Math.max(0, audioBlend - dt * 3.2);
    }

    wrap.classList.toggle('interrupted', dead && audioBlend < 0.35);
    wrap.classList.toggle('audio-live', audioBlend > 0.2);

    statusEl.textContent = ovPlaying
      ? 'AUDIO OVERVIEW · LIVE FFT SPECTRUM'
      : liveAudio
        ? 'AURORA EQ · LIVE AUDIO SPECTRUM'
        : dead
          ? 'SIGNAL INTERRUPTED · UNPLUGGED'
          : S.mode === 'heat'
            ? 'AMBIENT VISUAL · NOT A READING'
            : S.mode === 'chem'
              ? 'AMBIENT VISUAL · NOT A READING'
              : S.mode === 'adhd'
                ? 'AMBIENT VISUAL · NOT A READING'
                : 'AMBIENT VISUAL · NOT A READING';
    readoutEl.textContent = `${p.name} · ${MODE_NAMES[S.mode] || S.mode}${S.pull > 0.05 ? ` · ${Math.round(S.pull * 100)}% Exploded` : ''}`;

    const chemVals = CHEM_KEYS.map(k => {
      const v = level(p, k);
      return v === null ? 0.14 : Math.max(0.18, Math.min(1, Math.pow(v, 0.52)));
    });
    const burnNorm = p.burn ? Math.max(0.18, Math.min(1, (p.burn - 20) / 21)) : 0.22;
    const evidAmp = { both: 0.92, activity: 0.78, size: 0.68, quiet: 0.32 }[p.adhd[0]] || 0.5;

    for (let i = 0; i < BARS; i++) {
      const u = i / (BARS - 1);
      const env = Math.sin(u * Math.PI);
      let synthV;
      if (dead) {
        const glitch = Math.sin(i * 17.3 + t * 14) > 0.88 ? 0.34 : 0.05;
        synthV = glitch * (0.4 + 0.6 * env);
      } else {
        const wave1 = 0.5 + 0.5 * Math.sin(u * 10.5 - t * 2.4 + i * 0.12);
        const wave2 = 0.5 + 0.5 * Math.cos(u * 21.0 + t * 3.7);
        let v = 0.2;
        if (S.mode === 'chem') {
          const band = Math.min(4, Math.floor(u * 5));
          const bVal = chemVals[band];
          const focus = S.chem === 'all' || CHEM_KEYS[band] === S.chem ? 1.0 : 0.32;
          v = (0.12 + 0.88 * bVal * (0.55 + 0.45 * wave1)) * focus;
        } else if (S.mode === 'heat') {
          v = (0.15 + 0.85 * burnNorm) * (0.5 + 0.35 * wave1 + 0.15 * wave2);
        } else if (S.mode === 'adhd') {
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.0 + u * 6.283);
          v = (0.14 + 0.82 * evidAmp) * pulse * (0.65 + 0.35 * wave2);
        } else {
          const band = Math.min(4, Math.floor(u * 5));
          v = (0.24 + 0.52 * chemVals[band] + 0.24 * burnNorm) * (0.52 + 0.33 * wave1 + 0.15 * wave2);
        }
        synthV = Math.min(0.98, Math.max(0.06, v * (0.35 + 0.65 * env) + S.pull * 0.08));
      }

      const fftV = Math.max(0.08, Math.min(0.98, fftBuf[i] * (0.65 + 0.35 * env) + 0.06));
      target[i] = synthV * (1 - audioBlend) + fftV * audioBlend;
    }
  }

  function draw(dt) {
    if (!W || !H) return;
    computeProfile(dt);
    const dead = S.off.has(S.part) && audioBlend < 0.35;
    const snap = S.still ? 1 : Math.min(1, dt * (audioBlend > 0.2 ? 18 : 9));

    ctx.clearRect(0, 0, W, H);

    // Subtle cosmic nebula wash backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, 0);
    if (dead) {
      bgGrad.addColorStop(0, 'rgba(55, 12, 28, 0.35)');
      bgGrad.addColorStop(0.5, 'rgba(130, 22, 62, 0.24)');
      bgGrad.addColorStop(1, 'rgba(55, 12, 28, 0.35)');
    } else if (S.mode === 'heat' && audioBlend < 0.4) {
      bgGrad.addColorStop(0, 'rgba(30, 14, 48, 0.32)');
      bgGrad.addColorStop(0.45, 'rgba(180, 62, 42, 0.25)');
      bgGrad.addColorStop(0.8, 'rgba(232, 212, 138, 0.24)');
      bgGrad.addColorStop(1, 'rgba(30, 14, 48, 0.32)');
    } else {
      const boost = 1 + audioBlend * 0.45;
      bgGrad.addColorStop(0, `rgba(14, 46, 48, ${(0.28 * boost).toFixed(2)})`);
      bgGrad.addColorStop(0.28, `rgba(47, 224, 255, ${(0.18 * boost).toFixed(2)})`);
      bgGrad.addColorStop(0.58, `rgba(139, 92, 246, ${(0.20 * boost).toFixed(2)})`);
      bgGrad.addColorStop(0.82, `rgba(236, 72, 153, ${(0.17 * boost).toFixed(2)})`);
      bgGrad.addColorStop(1, `rgba(201, 162, 39, ${(0.20 * boost).toFixed(2)})`);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Aurora ribbon curve behind EQ bars
    const baseY = H - 5;
    const maxH = H - 18;
    const barGrad = ctx.createLinearGradient(0, 0, W, 0);
    if (dead) {
      barGrad.addColorStop(0, '#7A1F40');
      barGrad.addColorStop(0.5, '#FF528E');
      barGrad.addColorStop(1, '#7A1F40');
    } else if (S.mode === 'heat' && audioBlend < 0.4) {
      barGrad.addColorStop(0, '#8A2BE2');
      barGrad.addColorStop(0.35, '#E04F33');
      barGrad.addColorStop(0.7, '#FFB338');
      barGrad.addColorStop(1, '#FFF3C4');
    } else {
      barGrad.addColorStop(0, '#8CC4BC');
      barGrad.addColorStop(0.24, '#2FE0FF');
      barGrad.addColorStop(0.52, '#8B5CF6');
      barGrad.addColorStop(0.76, '#EC4899');
      barGrad.addColorStop(1, '#E8D48A');
    }

    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let i = 0; i < BARS; i++) {
      current[i] += (target[i] - current[i]) * snap;
      peaks[i] = Math.max(current[i], peaks[i] - dt * 0.42);
      const x = (i + 0.5) / BARS * W;
      const y = baseY - current[i] * maxH;
      if (i === 0) ctx.lineTo(x, y);
      else {
        const px = (i - 0.5) / BARS * W;
        const py = baseY - current[i - 1] * maxH;
        ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
      }
    }
    ctx.lineTo(W, baseY);
    ctx.closePath();
    ctx.globalAlpha = 0.24 + audioBlend * 0.14;
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp EQ harmonic bars + gold peak caps
    const step = W / BARS;
    const bw = Math.max(2, step * 0.56);
    for (let i = 0; i < BARS; i++) {
      const x = i * step + (step - bw) * 0.5;
      const bh = Math.max(2, current[i] * maxH);
      const y = baseY - bh;
      ctx.fillStyle = barGrad;
      ctx.globalAlpha = 0.88 + audioBlend * 0.1;
      ctx.fillRect(x, y, bw, bh);

      const py = baseY - Math.max(2, peaks[i] * maxH) - 2;
      ctx.fillStyle = dead ? '#FFA6C9' : '#E8D48A';
      ctx.globalAlpha = 0.95;
      ctx.fillRect(x, py, bw, 2);
    }
    ctx.globalAlpha = 1;
  }

  bus.addEventListener('change', () => draw(0.016));
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) last = performance.now();
  });

  function loop(now) {
    requestAnimationFrame(loop);
    if (!running || S.view !== 'brain') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!S.still) t += dt;
    draw(dt);
  }
  draw(0.016);
  requestAnimationFrame(loop);
})();
