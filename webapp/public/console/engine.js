/* MJB ADHD 3D Brain Console — Round 1 HDR / FSR-CAS Visual Engine
 * Self-hosted Three.js 0.128.0. Reads S, dispatches only via pick()/setCat(). */
(() => {
  const M = window.BRAIN_MESH, stage = $('#stage'), canvas = $('#gl');
  const fail = why => {
    $('#boot')?.remove();
    window.__bookIntro?.skip();
    setView('list', true);
    $('#list').insertAdjacentHTML('afterbegin', `<p style="color:var(--gold);margin-bottom:12px">The 3D view could not start here (${why}). The full content is below.</p>`);
    $$('[data-view=brain],[data-view=map]').forEach(b => b.disabled = true);
  };
  if (!window.THREE || !M) return fail('a file did not load');
  let R;
  try {
    R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  } catch {
    return fail('no WebGL');
  }

  /* ---------- HDR & Filmic Tone Mapping ---------- */
  R.outputEncoding = THREE.sRGBEncoding;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.16;
  R.physicallyCorrectLights = true;

  const V = (x, y, z) => new THREE.Vector3(x, z, -y); // scanner mm (right, front, up) -> three.js
  const scene = new THREE.Scene(), mapScene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.5, 260);
  const ctl = new THREE.OrbitControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 8, maxDistance: 130 });

  const root = new THREE.Group();
  root.scale.setScalar(0.1);
  root.position.set(0, -0.55, -1.6);
  scene.add(root);

  const T = { value: 0 }, HEAT = { value: 0 }, IRON = { value: 0 };

  /* ---------- Procedural Dark Nebula / Northern-Lights Environment Map ---------- */
  const envTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const x = c.getContext('2d');
    const bg = x.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#09090D');
    bg.addColorStop(0.45, '#0F0D0B');
    bg.addColorStop(1, '#050504');
    x.fillStyle = bg;
    x.fillRect(0, 0, 512, 256);

    // Northern-lights aurora bands + warm MJB gold rim streaks for crisp specular highlights
    const ribbons = [
      { y: 74, col: 'rgba(140, 196, 188, 0.42)', amp: 24, freq: 2, w: 28 },
      { y: 92, col: 'rgba(47, 224, 255, 0.36)', amp: 30, freq: 3, w: 22 },
      { y: 112, col: 'rgba(139, 92, 246, 0.34)', amp: 18, freq: 2, w: 30 },
      { y: 134, col: 'rgba(232, 212, 138, 0.38)', amp: 14, freq: 4, w: 16 },
      { y: 158, col: 'rgba(236, 72, 153, 0.22)', amp: 20, freq: 3, w: 20 }
    ];
    x.globalCompositeOperation = 'lighter';
    for (const r of ribbons) {
      x.beginPath();
      for (let i = 0; i <= 512; i += 8) {
        const y = r.y + Math.sin((i / 512) * Math.PI * 2 * r.freq) * r.amp;
        i === 0 ? x.moveTo(i, y) : x.lineTo(i, y);
      }
      x.strokeStyle = r.col;
      x.lineWidth = r.w;
      x.filter = 'blur(10px)';
      x.stroke();
    }
    x.filter = 'none';

    // Crisp specular light spots (studio key + rim)
    const spots = [
      [110, 68, 52, 'rgba(255, 244, 214, 0.52)'],
      [370, 82, 46, 'rgba(140, 224, 232, 0.48)'],
      [250, 48, 36, 'rgba(232, 212, 138, 0.36)'],
      [440, 145, 40, 'rgba(155, 134, 255, 0.32)']
    ];
    for (const [sx, sy, sr, col] of spots) {
      const g = x.createRadialGradient(sx, sy, 0, sx, sy, sr);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  })();

  /* ---------- Smoked-Glass Cortex & Deep-Nuclei HDR Shader ---------- */
  const vert = `
    attribute float curv;
    varying vec3 vN, vV, vP, vW;
    varying float vC;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal;
      vV = -mv.xyz;
      vP = position;
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      vC = curv;
      gl_Position = projectionMatrix * mv;
    }
  `;
  const frag = `
    uniform vec3 col;
    uniform float inten, heat, alpha, sel, dead, T, HEAT, IRON, glass, uClarity;
    uniform sampler2D envMap;
    varying vec3 vN, vV, vP, vW;
    varying float vC;

    float n3(vec3 p) { return fract(sin(dot(floor(p), vec3(12.98, 78.23, 37.71))) * 43758.5); }

    vec3 sampleEnv(vec3 dir) {
      vec3 d = normalize(dir);
      float u = atan(d.z, d.x) / 6.2831853 + 0.5;
      float v = asin(clamp(d.y, -1.0, 1.0)) / 3.1415926 + 0.5;
      return texture2D(envMap, vec2(u, v)).rgb;
    }

    vec3 iron(float h) {
      vec3 a = vec3(.05, .02, .13), b = vec3(.43, .10, .43), c = vec3(.86, .25, .22), d = vec3(1.0, .60, .15), e = vec3(1.0, .96, .78);
      return h < .25 ? mix(a, b, h * 4.) : h < .5 ? mix(b, c, h * 4. - 1.) : h < .75 ? mix(c, d, h * 4. - 2.) : mix(d, e, h * 4. - 3.);
    }

    void main() {
      vec3 N = normalize(vN), E = normalize(vV);
      float ndv = abs(dot(N, E));
      float fr = pow(1.0 - ndv, glass > .5 ? 2.6 : 2.1);
      float key = max(dot(N, normalize(vec3(-.52, .78, .44))), 0.0);
      float fill = max(dot(N, normalize(vec3(.88, -.12, .32))), 0.0);
      float rimL = max(dot(N, normalize(vec3(.2, .4, -.9))), 0.0);

      // Etched circuit traces following real cortical folds
      float k = vC * 3.6;
      float w = max(fwidth(k), 1e-4);
      float iso = 1.0 - smoothstep(0.35, 1.45, abs(fract(k - 0.5) - 0.5) / w);
      iso *= 1.0 - smoothstep(0.32, 0.85, w);
      float run = pow(0.5 + 0.5 * sin(vP.y * 0.13 + vP.z * 0.10 - T * 1.85 + vC * 7.2), 7.5);
      float groove = smoothstep(-0.12, 0.78, vC);

      // Specular reflection from dark nebula / northern-lights environment map
      vec3 refl = sampleEnv(reflect(-E, N));

      vec3 c;
      float a;
      if (HEAT < 0.5) {
        float lCol = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 vivid = clamp(mix(vec3(lCol), col, 1.0 + uClarity * 0.62), 0.0, 1.35);
        vec3 obsidian = vec3(0.022, 0.020, 0.018);
        vec3 body = mix(obsidian, vivid * (0.14 + 0.26 * uClarity), inten);
        float rimSharp = pow(1.0 - ndv, glass > 0.5 ? 3.2 : 2.6) * (0.35 + 0.82 * uClarity);
        c = body * (0.40 + 1.55 * key)
          + vec3(0.045, 0.048, 0.055) * fill
          + refl * (glass > 0.5 ? (0.44 * fr + 0.12) : (0.30 * fr + 0.09))
          + vivid * (fr * (glass > 0.5 ? (0.85 + 0.55 * uClarity) : (0.68 + 0.45 * uClarity))
              + rimSharp * 0.72
              + iso * ((0.22 + 0.28 * uClarity) + (1.35 + 0.45 * uClarity) * run)
              + pow(key, 16.0) * (0.38 + 0.24 * uClarity)
              + pow(rimL, 5.5) * 0.22) * inten;
        c *= 1.0 - groove * (0.46 + 0.14 * uClarity);
        // Brand-gold rim accent on selected part
        c += mix(vivid, vec3(0.95, 0.86, 0.52), 0.42) * sel * (0.16 + 0.56 * fr + 0.28 * key);
        // Unplugged dead state: desaturated obsidian + warning rose edge
        c = mix(c, vec3(dot(c, vec3(0.33))) * 0.38 + vec3(0.32, 0.04, 0.14) * fr, dead);
        a = glass > 0.5 ? clamp(alpha * (0.58 + 0.92 * uClarity) + fr * (0.76 + 0.22 * uClarity) + iso * (0.32 + 0.20 * uClarity) * inten + sel * 0.30, 0.0, 0.98) : 1.0;
      } else if (heat < 0.0) {
        float h = step(0.72, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.09));
        c = vec3(0.10, 0.105, 0.115) * (fr * 1.7 + h * 0.35);
        a = glass > 0.5 ? 0.48 : 1.0;
      } else {
        float h = clamp(heat + (key - 0.45) * 0.13 - groove * 0.10 + (n3(vP * 1.4 + T * 3.0) - 0.5) * 0.045, 0.0, 1.0);
        h = mix(h, h * 0.24, dead);
        c = IRON > 0.5 ? iron(h) : vec3(pow(h, 2.05)) * vec3(0.97, 1.0, 0.98) * 1.12 + 0.024;
        c *= 0.56 + 0.44 * ndv;
        c += vec3(0.91, 0.83, 0.54) * sel * pow(fr, 1.45) * 1.05;
        a = glass > 0.5 ? clamp(0.48 + alpha * 0.58 + sel * 0.32, 0.0, 1.0) : 1.0;
      }
      gl_FragColor = vec4(c, a);
    }
  `;

  const mat = glass => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    extensions: { derivatives: true },
    transparent: glass, depthWrite: !glass,
    uniforms: {
      col: { value: new THREE.Color('#fff') },
      inten: { value: 1 }, heat: { value: 0 }, alpha: { value: 0.2 },
      sel: { value: 0 }, dead: { value: 0 }, glass: { value: glass ? 1 : 0 }, uClarity: { value: 0.72 },
      envMap: { value: envTex }, T, HEAT, IRON
    }
  });

  /* ---------- R2.4: 9-Tap AMD FSR / Radeon Image Sharpening (RIS) Pass ---------- */
  const CASShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 800) },
      uSharpness: { value: 0.96 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      uniform float uSharpness;
      varying vec2 vUv;

      float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

      void main() {
        vec3 c  = texture2D(tDiffuse, vUv).rgb;
        vec3 n  = texture2D(tDiffuse, vUv + vec2(0.0,  uTexel.y)).rgb;
        vec3 s  = texture2D(tDiffuse, vUv + vec2(0.0, -uTexel.y)).rgb;
        vec3 e  = texture2D(tDiffuse, vUv + vec2( uTexel.x, 0.0)).rgb;
        vec3 w  = texture2D(tDiffuse, vUv + vec2(-uTexel.x, 0.0)).rgb;
        vec3 ne = texture2D(tDiffuse, vUv + vec2( uTexel.x,  uTexel.y)).rgb;
        vec3 nw = texture2D(tDiffuse, vUv + vec2(-uTexel.x,  uTexel.y)).rgb;
        vec3 se = texture2D(tDiffuse, vUv + vec2( uTexel.x, -uTexel.y)).rgb;
        vec3 sw = texture2D(tDiffuse, vUv + vec2(-uTexel.x, -uTexel.y)).rgb;

        float lC = luma(c), lN = luma(n), lS = luma(s), lE = luma(e), lW = luma(w);
        float lNE = luma(ne), lNW = luma(nw), lSE = luma(se), lSW = luma(sw);
        float minL = min(lC, min(min(lN, lS), min(lE, lW)));
        float maxL = max(lC, max(max(lN, lS), max(lE, lW)));
        minL = 0.5 * (minL + min(minL, min(min(lNE, lNW), min(lSE, lSW))));
        maxL = 0.5 * (maxL + max(maxL, max(max(lNE, lNW), max(lSE, lSW))));

        // True AMD CAS / RIS adaptive kernel + crisp edge micro-contrast
        float amp = clamp(min(minL, 1.0 - maxL) / max(maxL, 0.0001), 0.0, 1.0);
        float wCAS = -uSharpness * sqrt(amp) * 0.19;
        vec3 crossAvg = (n + s + e + w);
        vec3 diagAvg = (ne + nw + se + sw) * 0.35;
        vec3 sharp = (c + (crossAvg + diagAvg) * wCAS) / max(1.0 + 5.4 * wCAS, 0.001);

        // Additional crisp high-pass RIS detail lift along folds & section seams
        vec3 blur = (crossAvg * 0.16 + (ne + nw + se + sw) * 0.09);
        vec3 hiPass = c - blur;
        sharp = mix(sharp, sharp + hiPass * (0.38 * uSharpness), clamp(uSharpness * 0.7, 0.0, 1.0));
        sharp = clamp(sharp, 0.0, 1.30);

        vec2 d = vUv - 0.5;
        float vig = 1.0 - dot(d, d) * 0.24;
        gl_FragColor = vec4(sharp * vig, 1.0);
      }
    `
  };

  /* ---------- Geometry Loading ---------- */
  const bin = (s, C) => {
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return new C(u.buffer);
  };
  const points = p => {
    const q = bin(p, Int16Array), f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) {
      f[i] = q[i] / M.scale; f[i + 1] = q[i + 2] / M.scale; f[i + 2] = -q[i + 1] / M.scale;
    }
    return f;
  };
  const geo = (pos, idx, curv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    g.setAttribute('curv', new THREE.BufferAttribute(curv || new Float32Array(pos.length / 3), 1));
    return g;
  };
  const signed = u => Float32Array.from(u, v => (v - 128) / 127);
  const bands = pos => {
    const c = new Float32Array(pos.length / 3);
    for (let i = 0; i < c.length; i++) c[i] = Math.sin(pos[i * 3 + 2] * 0.32 + pos[i * 3] * 0.2) * 0.55 + Math.sin(pos[i * 3 + 1] * 0.45) * 0.35;
    return c;
  };

  const nodes = {}, meshes = [], hits = [];
  function add(id, g, side, glass, key) {
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    const m = new THREE.Mesh(g, mat(glass));
    const P = byId[id];
    const e = P ? V(P.ex[0] * side, P.ex[1], P.ex[2]) : new THREE.Vector3();
    const P0 = g.attributes.position.array;
    const mean = new THREE.Vector3(), far = new THREE.Vector3(), dir = e.clone().normalize();
    let best = -1e9;
    for (let i = 0; i < P0.length; i += 3) {
      mean.x += P0[i]; mean.y += P0[i + 1]; mean.z += P0[i + 2];
      const d = P0[i] * dir.x + P0[i + 1] * dir.y + P0[i + 2] * dir.z;
      if (d > best) { best = d; far.set(P0[i], P0[i + 1], P0[i + 2]); }
    }
    mean.multiplyScalar(3 / P0.length);
    m.userData = { id, side, key, centre: c, tagAt: mean.lerp(far, glass ? 0.6 : 0.2), ex: e, glass };
    m.renderOrder = glass ? 3 : 0;
    if (glass) {
      const d = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
      d.renderOrder = 2;
      m.add(d);
    }
    root.add(m);
    meshes.push(m);
    if (P) { (nodes[id] = nodes[id] || []).push(m); hits.push(m); }
    return m;
  }

  /* ---------- Glowing Region-Boundary Seams ---------- */
  function seams(m, idx, pos) {
    const seen = new Map();
    for (let i = 0; i < idx.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = idx[i + j], b = idx[i + (j + 1) % 3];
        const k = a < b ? a * 65536 + b : b * 65536 + a;
        seen.set(k, (seen.get(k) || 0) + 1);
      }
    }
    const out = [];
    for (const [k, n] of seen) {
      if (n === 1) {
        for (const v of [Math.floor(k / 65536), k % 65536]) out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      }
    }
    const l = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3)),
      new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    l.renderOrder = 4;
    m.add(l);
    m.userData.seam = l;
  }

  /* ---------- Pull-Apart Connector Pins, Sockets & Unplug Arc-Sparks ---------- */
  const connGroup = new THREE.Group();
  root.add(connGroup);
  const connectors = [];
  const socketGeo = new THREE.TorusGeometry(2.8, 0.44, 10, 28);
  const pinGeo = new THREE.CylinderGeometry(0.45, 0.34, 1, 10);
  const upVec = new THREE.Vector3(0, 1, 0);

  function buildConnectors() {
    for (const m of meshes) {
      if (!byId[m.userData.id]) continue;
      const home = m.userData.centre.clone();
      const dir = m.userData.ex.clone().normalize();
      if (dir.lengthSq() < 0.01) continue;

      const sockMat = new THREE.MeshBasicMaterial({ color: '#E8D48A', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const sock = new THREE.Mesh(socketGeo, sockMat);
      sock.position.copy(home);
      sock.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      sock.renderOrder = 5;
      connGroup.add(sock);

      const pinMat = new THREE.MeshBasicMaterial({ color: '#E8D48A', transparent: true, opacity: 0, depthWrite: false });
      const pinA = new THREE.Mesh(pinGeo, pinMat);
      const pinB = new THREE.Mesh(pinGeo, pinMat);
      pinA.renderOrder = pinB.renderOrder = 5;
      connGroup.add(pinA, pinB);

      // Tether rail / jagged disconnect arc
      const arcPos = new Float32Array(7 * 3);
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
      const arcMat = new THREE.LineBasicMaterial({ color: '#8CC4BC', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const arc = new THREE.Line(arcGeo, arcMat);
      arc.frustumCulled = false;
      arc.renderOrder = 6;
      connGroup.add(arc);

      const perp = new THREE.Vector3(-dir.z, 0.2, dir.x).normalize();
      connectors.push({ m, home, dir, perp, sock, sockMat, pinA, pinB, pinMat, arc, arcGeo, arcMat });
    }
  }

  function updateConnectors() {
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), mid = new THREE.Vector3();
    for (const c of connectors) {
      const disp = c.m.position.length();
      const dead = S.off.has(c.m.userData.id);
      const sel = S.part === c.m.userData.id;
      const show = !HEAT.value && (disp > 3.5 || dead);
      c.sock.visible = c.pinA.visible = c.pinB.visible = c.arc.visible = show;
      if (!show) continue;

      const fade = Math.min(1, disp / 16);
      const end = tmpA.copy(c.home).add(c.m.position);
      const span = end.distanceTo(c.home);
      const unit = tmpB.copy(end).sub(c.home).normalize();

      // Socket ring at chassis anchor
      c.sockMat.color.set(dead ? '#FF528E' : sel ? '#E8D48A' : '#8CC4BC');
      c.sockMat.opacity = (dead ? 0.85 + 0.15 * Math.sin(T.value * 10) : sel ? 0.72 : 0.34) * fade;
      c.sock.scale.setScalar(dead ? 1.15 + 0.12 * Math.sin(T.value * 8) : 1.0);

      // Dual metallic gold connector pins projecting from the displaced part toward the socket
      const pinLen = Math.min(span * 0.38, 9.5);
      c.pinMat.color.set(dead ? '#FF94BA' : '#E8D48A');
      c.pinMat.opacity = (dead ? 0.98 : sel ? 0.94 : 0.62) * fade;
      const pinCenter = mid.copy(end).addScaledVector(unit, -pinLen * 0.5);
      c.pinA.position.copy(pinCenter).addScaledVector(c.perp, 1.15);
      c.pinB.position.copy(pinCenter).addScaledVector(c.perp, -1.15);
      c.pinA.scale.set(1, pinLen, 1);
      c.pinB.scale.set(1, pinLen, 1);
      c.pinA.quaternion.setFromUnitVectors(upVec, unit);
      c.pinB.quaternion.setFromUnitVectors(upVec, unit);

      // Guide tether or electric disconnect arc across the gap
      const P = c.arcGeo.attributes.position.array;
      const N = 7;
      for (let i = 0; i < N; i++) {
        const f = i / (N - 1);
        let x = c.home.x + (end.x - c.home.x) * f;
        let y = c.home.y + (end.y - c.home.y) * f;
        let z = c.home.z + (end.z - c.home.z) * f;
        if (dead && i > 0 && i < N - 1) {
          const jitter = Math.sin(T.value * 28 + i * 9.3 + c.home.x) * 2.4;
          const jitter2 = Math.cos(T.value * 22 + i * 5.7 + c.home.z) * 2.0;
          x += c.perp.x * jitter; y += jitter2; z += c.perp.z * jitter;
        }
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      }
      c.arcGeo.attributes.position.needsUpdate = true;
      c.arcMat.color.set(dead ? '#FF528E' : sel ? '#E8D48A' : '#8CC4BC');
      c.arcMat.opacity = (dead ? 0.92 : sel ? 0.55 : 0.24) * fade;
    }
  }

  /* ---------- Build Brain Mesh Jobs ---------- */
  const jobs = [];
  for (const h of ['l', 'r']) jobs.push(() => {
    const C = M.cortex[h], pos = points(C.p), idx = bin(C.i, Uint16Array), lab = bin(C.l, Uint8Array), cur = signed(bin(C.c, Uint8Array)), whole = geo(pos, idx, cur);
    M.order.forEach((name, n) => {
      const f = [];
      for (let i = 0; i < idx.length; i += 3) {
        const a = lab[idx[i]], b = lab[idx[i + 1]], c = lab[idx[i + 2]];
        if ((a === b || a === c ? a : b) === n) f.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      const map = new Map(), sub = [];
      for (const v of f) { if (!map.has(v)) map.set(v, map.size); sub.push(map.get(v)); }
      const g = new THREE.BufferGeometry();
      for (const [k, s] of [['position', 3], ['normal', 3], ['curv', 1]]) {
        const src = whole.attributes[k].array, a = new Float32Array(map.size * s);
        for (const [v, i] of map) for (let j = 0; j < s; j++) a[i * s + j] = src[v * s + j];
        g.setAttribute(k, new THREE.BufferAttribute(a, s));
      }
      g.setIndex(sub);
      if (name === 'chassis') { g.dispose(); return; }
      const m = add(name, g, h === 'l' ? -1 : 1, true);
      seams(m, sub, g.attributes.position.array);
    });
  });

  jobs.push(() => {
    for (const p of PARTS) for (const k of p.mesh) if (M.parts[k + '_l']) for (const h of ['l', 'r']) {
      const q = M.parts[k + '_' + h], pos = points(q.p);
      add(p.id, geo(pos, bin(q.i, Uint16Array), bands(pos)), h === 'l' ? -1 : 1, false, k);
    }
  });
  jobs.push(() => {
    const q = M.parts.cerebellum, pos = points(q.p);
    add('cerebellum', geo(pos, bin(q.i, Uint16Array), signed(bin(q.c, Uint8Array))), 1, false);
  });
  jobs.push(() => {
    const blob = (id, side, x, y, z, rx, ry, rz, rot = 0) => {
      const g = new THREE.IcosahedronGeometry(1, 3), q = new THREE.BufferGeometry();
      g.scale(rx, rz, ry); g.rotateX(rot);
      const c = V(x, y, z); g.translate(c.x, c.y, c.z);
      q.setAttribute('position', g.attributes.position);
      q.setIndex([...Array(g.attributes.position.count).keys()]);
      q.setAttribute('normal', g.attributes.normal);
      q.setAttribute('curv', new THREE.BufferAttribute(bands(g.attributes.position.array), 1));
      add(id, q, side, false);
    };
    for (const s of [-1, 1]) {
      blob('stn', s, 11.5 * s, -14, -7, 4.6, 5.4, 2.6);
      blob('nigra', s, 9.5 * s, -19, -13, 3.6, 8, 3.2, 0.35);
      blob('hypothalamus', s, 4.2 * s, -3, -11, 3.6, 6, 4.6);
      blob('lc', s, 5.6 * s, -37, -25, 2.3, 2.6, 8, 0.3);
    }
    blob('raphe', 1, 0, -29, -13, 2.5, 2.8, 9, 0.25);

    const path = [[0,-27,0,9,7],[0,-26,-10,14,10],[0,-26,-20,14,11],[0,-25,-30,17,13],[0,-28,-38,15,12],[0,-34,-47,10,8.5],[0,-40,-58,8.5,7.5],[0,-45,-72,6.5,6]];
    const P = [], L = [], n = 28;
    path.forEach(([x, y, z, a, b]) => {
      for (let i = 0; i < n; i++) {
        const t = i / n * 6.2832, c = V(x + Math.cos(t) * a, y + Math.sin(t) * b, z);
        P.push(c.x, c.y, c.z);
      }
    });
    for (let r = 0; r < path.length; r++) for (let i = 0; i < n; i++) {
      L.push(r * n + i, r * n + (i + 1) % n);
      if (r && i % 4 === 0) L.push(r * n + i, (r - 1) * n + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(L);
    const stem = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#6E6350', transparent: true, opacity: 0.5 }));
    root.add(stem);
    stemLine = stem;
  });
  let stemLine;

  /* ---------- Multi-Strand Braided Cable Looms ---------- */
  const SEG = 26, STRANDS = 3, DOTS = 6;
  const wires = WIRES.map(([a, b, k]) => ({ a, b, k, vis: 0 }));
  const col3 = c => new THREE.Color(c);
  const kindCol = { da: col3(CHEM.da.col), ht: col3(CHEM.ht.col), na: col3(CHEM.na.col), loop: col3('#E8D48A') };
  let wireGeo, dotGeo, sides;
  const dotTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.28, '#fffd'); g.addColorStop(1, '#fff0');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  function buildWires() {
    sides = [];
    for (const w of wires) for (const s of [-1, 1]) sides.push({ w, s, p: new Float32Array((SEG + 1) * 3), seed: Math.random() });
    wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sides.length * STRANDS * SEG * 6), 3));
    wireGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sides.length * STRANDS * SEG * 6), 3));
    dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sides.length * DOTS * 3), 3));
    dotGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sides.length * DOTS * 3), 3));
    const l = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const d = new THREE.Points(dotGeo, new THREE.PointsMaterial({ vertexColors: true, map: dotTex, size: 0.72, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (const o of [l, d]) { o.frustumCulled = false; o.renderOrder = 6; root.add(o); }
    l.material.depthTest = d.material.depthTest = false;
  }

  const at = (id, s) => {
    const n = nodes[id], m = n.find(q => q.userData.side === s) || n[0];
    return m.userData.centre.clone().add(m.position);
  };

  function routeWires() {
    const mid = new THREE.Vector3(), tan = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
    const P = wireGeo.attributes.position.array;
    sides.forEach((q, idx) => {
      const a = at(q.w.a, q.s), b = at(q.w.b, q.s);
      mid.addVectors(a, b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      mid.x += q.s * len * 0.22; mid.y += len * 0.16;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, u = 1 - t;
        for (let j = 0; j < 3; j++) q.p[i * 3 + j] = u * u * a.getComponent(j) + 2 * u * t * mid.getComponent(j) + t * t * b.getComponent(j);
      }
      // Compute orthogonal frame for braided outer strands
      tan.copy(b).sub(a).normalize();
      n1.set(-tan.z, 0.15, tan.x).normalize();
      n2.crossVectors(tan, n1).normalize();

      for (let st = 0; st < STRANDS; st++) {
        const rad = st === 0 ? 0 : 0.85;
        const phase = st === 1 ? 0 : Math.PI;
        for (let i = 0; i < SEG; i++) {
          const base = ((idx * STRANDS + st) * SEG + i) * 6;
          for (let e = 0; e < 2; e++) {
            const k = i + e;
            const f = k / SEG;
            const env = Math.sin(f * Math.PI); // taper neatly into anchor sockets
            const ang = f * 22.0 + phase;
            const ox = (n1.x * Math.cos(ang) + n2.x * Math.sin(ang)) * rad * env;
            const oy = (n1.y * Math.cos(ang) + n2.y * Math.sin(ang)) * rad * env;
            const oz = (n1.z * Math.cos(ang) + n2.z * Math.sin(ang)) * rad * env;
            P[base + e * 3] = q.p[k * 3] + ox;
            P[base + e * 3 + 1] = q.p[k * 3 + 1] + oy;
            P[base + e * 3 + 2] = q.p[k * 3 + 2] + oz;
          }
        }
      }
    });
    wireGeo.attributes.position.needsUpdate = true;
  }

  function wantWire(w) {
    if (S.off.has(w.a)) return 0;
    if (S.mode === 'adhd') return 0;
    if (S.mode === 'chem' && CHEM[S.chem]) return w.k === S.chem ? 0.95 : 0;
    return w.a === S.part || w.b === S.part ? (S.off.has(w.b) ? 0.18 : 0.92) : 0;
  }

  function paintWires() {
    const C = wireGeo.attributes.color.array, P = dotGeo.attributes.position.array, D = dotGeo.attributes.color.array;
    sides.forEach((q, idx) => {
      const c = kindCol[q.w.k], v = q.w.vis;
      for (let st = 0; st < STRANDS; st++) {
        const strandGain = st === 0 ? 0.85 : 0.42;
        const f = v * strandGain;
        for (let i = 0; i < SEG * 2; i++) {
          const o = ((idx * STRANDS + st) * SEG * 2 + i) * 3;
          C[o] = c.r * f; C[o + 1] = c.g * f; C[o + 2] = c.b * f;
        }
      }
      for (let d = 0; d < DOTS; d++) {
        const t = (T.value * 0.26 + d / DOTS + q.seed) % 1;
        const x = t * SEG, i = Math.min(SEG - 1, x | 0), f = x - i;
        const o = (idx * DOTS + d) * 3;
        const fade = v * Math.sin(t * 3.1416) * 1.15;
        for (let j = 0; j < 3; j++) P[o + j] = q.p[i * 3 + j] * (1 - f) + q.p[i * 3 + 3 + j] * f;
        D[o] = c.r * fade; D[o + 1] = c.g * fade; D[o + 2] = c.b * fade;
      }
    });
    for (const a of [wireGeo.attributes.color, dotGeo.attributes.position, dotGeo.attributes.color]) a.needsUpdate = true;
  }

  /* ---------- Obsidian Nebula Room + Desktop Wet-Bench Reflection ---------- */
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(95, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { HEAT, T },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float HEAT, T;
        varying vec3 d;
        void main() {
          vec3 n = normalize(d);
          float h = n.y;
          // Deep MJB obsidian void with subtle northern-lights aurora mist
          vec3 c = mix(vec3(0.040, 0.036, 0.030), vec3(0.015, 0.014, 0.012), smoothstep(-0.35, 0.6, h));
          float aurora = pow(max(0.0, 1.0 - abs(h - 0.14 - 0.08 * sin(n.x * 3.2 + T * 0.18)) * 4.2), 2.5);
          c += vec3(0.04, 0.11, 0.11) * aurora * 0.55;
          c += vec3(0.09, 0.04, 0.12) * pow(max(0.0, dot(n, normalize(vec3(-0.82, -0.1, -0.58)))), 6.0);
          c += vec3(0.10, 0.08, 0.03) * pow(max(0.0, dot(n, normalize(vec3(0.85, 0.08, -0.45)))), 7.0);
          c *= 0.65 + 0.35 * smoothstep(-1.0, -0.1, h);
          if (HEAT > 0.5) c = vec3(0.025, 0.028, 0.032) + 0.018 * smoothstep(-0.6, 0.4, h);
          gl_FragColor = vec4(c, 1.0);
        }
      `
    })
  );
  haze.renderOrder = -10;
  scene.add(haze);
  const haze2 = haze.clone();
  mapScene.add(haze2);

  // Subtle ambient cosmic dust motes (replaces heavy violet rain)
  const RN = 110;
  const rainP = new Float32Array(RN * 6);
  const rainS = Array.from({ length: RN }, () => ({
    a: Math.random() * 6.283, r: 24 + Math.random() * 32,
    y: Math.random() * 40 - 14, v: 3.5 + Math.random() * 4.5, l: 0.4 + Math.random() * 0.9
  }));
  const rainG = new THREE.BufferGeometry();
  rainG.setAttribute('position', new THREE.BufferAttribute(rainP, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#8CC4BC', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }));
  rain.frustumCulled = false;
  scene.add(rain);

  // Calibrated MJB Gold & Aurora-Teal Bench Rings + Desktop Wet-Bench Reflective Obsidian Plane
  const bench = new THREE.Group();
  bench.position.y = -9.1;
  scene.add(bench);
  for (const [r, c, o, dash] of [
    [6.0, '#E8D48A', 0.62, 72],
    [8.3, '#C9A227', 0.34, 0],
    [8.65, '#8CC4BC', 0.24, 0],
    [11.6, '#2FE0FF', 0.22, 120],
    [15.4, '#8B5CF6', 0.16, 0]
  ]) {
    const p = [], n = dash || 160;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832, b = (i + (dash ? 0.45 : 1)) / n * 6.2832;
      p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(b) * r, 0, Math.sin(b) * r);
      if (dash && i % 6 === 0) p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * (r + 0.5), 0, Math.sin(a) * (r + 0.5));
    }
    const l = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)),
      new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    l.userData.v = (dash ? 1 : -0.4) * 0.04 / r * 6;
    bench.add(l);
  }

  // Wet-bench reflective obsidian floor plane (enabled on desktop Ultra tier)
  const wetBench = new THREE.Mesh(
    new THREE.CircleGeometry(18.5, 64),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { HEAT, T, envMap: { value: envTex } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv - 0.5; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float HEAT, T;
        uniform sampler2D envMap;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          float r = length(vUv) * 2.0;
          if (r > 1.0) discard;
          float falloff = pow(max(0.0, 1.0 - r), 1.85);
          // Brushed obsidian wet-bench reflection sheen
          float ripple = sin(r * 38.0 - T * 0.9) * 0.03;
          vec3 refl = texture2D(envMap, vec2(fract(vUv.x * 1.4 + 0.5 + ripple), clamp(0.45 - r * 0.3, 0.05, 0.95))).rgb;
          vec3 goldPool = vec3(0.28, 0.22, 0.09) * pow(max(0.0, 1.0 - r * 1.35), 2.6);
          vec3 tealPool = vec3(0.08, 0.24, 0.25) * pow(max(0.0, 1.0 - r * 1.05), 2.1);
          vec3 col = (vec3(0.03, 0.028, 0.024) + refl * 0.45 + goldPool + tealPool) * falloff;
          if (HEAT > 0.5) col = vec3(0.06, 0.065, 0.07) * falloff;
          gl_FragColor = vec4(col, falloff * 0.72);
        }
      `
    })
  );
  wetBench.rotation.x = -Math.PI / 2;
  wetBench.position.y = -0.05;
  wetBench.renderOrder = -2;
  bench.add(wetBench);

  // Unplug spark burst
  const burst = {
    t: 9, at: new THREE.Vector3(),
    v: Array.from({ length: 56 }, () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() * 5.5)),
    p: new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(56 * 3), 3)),
      new THREE.PointsMaterial({ color: '#FF6AA8', map: dotTex, size: 0.42, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })
    )
  };
  burst.p.frustumCulled = false;
  burst.p.visible = false;
  scene.add(burst.p);

  /* ---------- Site Map Scene ---------- */
  const map = { hubs: [], kids: [], g: new THREE.Group() };
  mapScene.add(map.g);
  const orb = (r, c) => {
    const g = new THREE.IcosahedronGeometry(r, 3), q = new THREE.BufferGeometry();
    q.setAttribute('position', g.attributes.position);
    q.setAttribute('normal', g.attributes.normal);
    q.setIndex([...Array(g.attributes.position.count).keys()]);
    const cv = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < cv.length; i++) cv[i] = g.attributes.position.array[i * 3 + 1] / r * 0.9;
    q.setAttribute('curv', new THREE.BufferAttribute(cv, 1));
    const m = new THREE.Mesh(q, mat(false));
    m.material.uniforms.col.value.set(c);
    return m;
  };
  function buildMap() {
    TREE.forEach(([name, col, kids], i) => {
      const a = -Math.PI / 2 + i / TREE.length * 6.2832;
      const c = new THREE.Vector3(Math.cos(a) * 9.4, -Math.sin(a) * 6.1, Math.sin(a * 2) * 1.6);
      const h = orb(1.0, col);
      h.position.copy(c);
      h.userData = { cat: i, home: c.clone() };
      map.g.add(h);
      map.hubs.push({
        m: h, el: label(name, col, () => setCat(i)), col,
        kids: kids.map((k, j) => {
          const half = (kids.length - 1) / 2, f = (j - half) / (half || 1), side = c.x > -0.5 ? 1 : -1;
          const p = new THREE.Vector3(c.x + side * (3.1 + (1 - f * f) * 1.5), c.y - (j - half) * 1.32, c.z + (j % 2 ? 0.5 : -0.3));
          const m = orb(0.34, col);
          map.g.add(m);
          m.userData = { url: k[1], home: p };
          return { m, el: label(k[0], col, null, k[1]), p, side };
        })
      });
    });
    const line = (pts, c, o) => {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }));
      map.g.add(l);
      return l;
    };
    const ring = [];
    map.hubs.forEach((h, i) => ring.push(h.m.position, map.hubs[(i + 1) % TREE.length].m.position));
    line(ring, '#8CC4BC', 0.38);
    map.hubs.forEach(h => { const p = []; h.kids.forEach(k => p.push(h.m.position, k.p)); h.line = line(p, h.col, 0.6); });
    map.core = orb(1.7, '#E8D48A');
    map.core.userData = { core: true, home: new THREE.Vector3(0, 0, 0) };
    map.g.add(map.core);
    map.coreRing = new THREE.Mesh(
      new THREE.RingGeometry(2.04, 2.26, 64),
      new THREE.MeshBasicMaterial({ color: '#E8D48A', transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    map.g.add(map.coreRing);
    const sp = [];
    map.hubs.forEach(h => sp.push(new THREE.Vector3(), h.m.position));
    line(sp, '#C9A227', 0.22);
    map.coreEl = label('MJB ADHD', '#E8D48A', () => setCat(-1));
    map.coreEl.classList.add('map-core-btn');
    map.coreEl.title = 'Click to re-centre on MJB ADHD overview';
  }

  /* ---------- R2.4 Exterior Elbow-Line Callout Labels ---------- */
  function label(t, c, fn, url) {
    const b = document.createElement(url ? 'a' : 'button');
    if (url) {
      b.href = url[0] === '#' ? url : SITE + url;
      if (url[0] === '#') b.dataset.go = url.slice(1);
      else { b.target = '_blank'; b.rel = 'noopener'; }
    }
    b.textContent = t; b.tabIndex = -1;
    b.style.setProperty('--c', c); b.style.display = 'none';
    if (fn) b.onclick = e => { e.stopPropagation(); fn(); };
    $('#labels').append(b);
    return b;
  }
  const tags = {};
  for (const p of PARTS) tags[p.id] = label(p.name, FAM[p.fam][1], () => pick(p.id));
  const labelSvg = $('#label-lines');
  const pv = new THREE.Vector3();
  const LANDMARKS = ['sensorimotor', 'parietal', 'prefrontal', 'lc', 'nigra', 'cingulate', 'occipital', 'hypothalamus', 'raphe'];

  function regionCol(id) {
    const p = byId[id];
    if (!p) return '#E8D48A';
    if (S.mode === 'chem') {
      if (S.chem === 'all') { const k = lead(p); return k ? CHEM[k].col : '#b9c4d6'; }
      return CHEM[S.chem]?.col || '#E8D48A';
    }
    if (S.mode === 'adhd') return EVID[p.adhd[0]]?.[1] || '#E8D48A';
    if (S.mode === 'heat') return '#E8D48A';
    return FAM[p.fam]?.[1] || '#E8D48A';
  }

  function place(el, world, taken, force, side) {
    pv.copy(world).project(cam);
    const x = (pv.x * 0.5 + 0.5) * W, y = (-pv.y * 0.5 + 0.5) * H;
    const w = el.w || (el.style.display = '', el.w = el.offsetWidth, el.w), h = 28;
    const X = Math.max(6, Math.min(W - w - 6, side ? (side > 0 ? x + 12 : x - w - 12) : x - w / 2));
    let hit = null;
    if (!force && Math.abs(pv.x) > 1.02) { el.style.display = 'none'; return; }
    for (const o of side ? [0, 9, -9, 18, -18] : force ? [0] : [0, -34, 34, -68, 68]) {
      const rawY = y - 14 + o;
      const Y = force ? Math.max(8, Math.min(H - h - 8, rawY)) : rawY;
      const box = [X - 3, Y - 3, X + w + 3, Y + h + 3];
      if (pv.z < 1 && (force || (Y > topPad && Y < H - footPad && !taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])))) {
        hit = [Y, box, o]; break;
      }
    }
    if (!hit) { el.style.display = 'none'; return; }
    taken.push(hit[1]);
    el.style.display = '';
    el.style.transform = `translate(${X | 0}px,${hit[0] | 0}px)`;
  }

  let topPad = 104, topPad0 = 104, footPad = 128;
  let lastPlacedLabels = [];

  function relaxColumn(items, yMin, yMax, boxH, minGap) {
    if (!items.length) return [];
    items.sort((a, b) => a.ay - b.ay);
    const avail = Math.max(boxH, yMax - yMin);
    let gap = minGap;
    if (items.length > 1) {
      const maxGap = Math.floor((avail - items.length * boxH) / (items.length - 1));
      if (maxGap < 4) {
        const keep = Math.max(1, Math.floor((avail + 4) / (boxH + 4)));
        items.sort((a, b) => a.prio - b.prio);
        items.length = keep;
        items.sort((a, b) => a.ay - b.ay);
        gap = 4;
      } else {
        gap = Math.max(4, Math.min(minGap, maxGap));
      }
    }
    const step = boxH + gap;
    // Initial Y centered on anchor
    for (const it of items) it.Y = Math.max(yMin, Math.min(yMax - boxH, it.ay - boxH / 2));
    // Forward push-down pass
    for (let i = 1; i < items.length; i++) {
      if (items[i].Y < items[i - 1].Y + step) items[i].Y = items[i - 1].Y + step;
    }
    // Backward clamp & push-up pass
    if (items[items.length - 1].Y > yMax - boxH) {
      items[items.length - 1].Y = yMax - boxH;
      for (let i = items.length - 2; i >= 0; i--) {
        if (items[i].Y > items[i + 1].Y - step) items[i].Y = items[i + 1].Y - step;
      }
    }
    if (items[0].Y < yMin) {
      items[0].Y = yMin;
      for (let i = 1; i < items.length; i++) {
        if (items[i].Y < items[i - 1].Y + step) items[i].Y = items[i - 1].Y + step;
      }
    }
    return items;
  }

  function labels() {
    const brain = S.view === 'brain', taken = [];
    lastPlacedLabels = [];
    if (brain) {
      const near = id => {
        const n = nodes[id]; let best, d = 1e9;
        for (const m of n) {
          const w = m.userData.tagAt.clone().add(m.position);
          root.localToWorld(w);
          const q = w.distanceToSquared(cam.position);
          if (q < d) { d = q; best = w; }
        }
        return best;
      };

      // 1. Compute 2D projected bounding box of the brain silhouette
      let bMinX = W * 0.5, bMaxX = W * 0.5, bMinY = H * 0.5, bMaxY = H * 0.5;
      const tmpV = new THREE.Vector3();
      for (const m of meshes) {
        tmpV.copy(m.userData.tagAt).add(m.position);
        root.localToWorld(tmpV);
        tmpV.project(cam);
        if (tmpV.z < 1) {
          const sx = (tmpV.x * 0.5 + 0.5) * W;
          const sy = (-tmpV.y * 0.5 + 0.5) * H;
          if (sx < bMinX) bMinX = sx;
          if (sx > bMaxX) bMaxX = sx;
          if (sy < bMinY) bMinY = sy;
          if (sy > bMaxY) bMaxY = sy;
        }
      }
      const bPad = Math.min(W, H) * 0.045;
      bMinX = Math.max(12, bMinX - bPad);
      bMaxX = Math.min(W - 12, bMaxX + bPad);
      const bCx = (bMinX + bMaxX) * 0.5;

      // 2. Select visible callout regions
      const src = S.mode === 'chem' && CHEM[S.chem] && CHEM[S.chem].from;
      const narrow = window.innerWidth <= 768;
      const spread = (S.labelSpread ?? 65) / 100;
      const cand = [];
      const addCand = id => { if (id && byId[id] && !cand.includes(id)) cand.push(id); };

      addCand(S.part);
      addCand(S.hover);
      addCand(src);
      for (const id of S.off) addCand(id);
      if (S.mode === 'parts' && S.fam) {
        for (const p of PARTS) if (p.fam === S.fam) addCand(p.id);
      }
      if (!narrow) {
        if (S.mode === 'chem' && S.chem !== 'all') {
          for (const p of PARTS) {
            const lv = level(p, S.chem);
            if (lv !== null && lv > 0.35) addCand(p.id);
          }
        } else if (!S.fam) {
          for (const id of LANDMARKS) addCand(id);
          if (pull > 0.52) for (const p of PARTS) addCand(p.id);
        }
      }

      // Hide all tags first
      for (const id in tags) tags[id].style.display = 'none';

      const compactStage = !narrow && W < 760;
      $('#labels').classList.toggle('compact', compactStage);
      const boxH = narrow ? 24 : compactStage ? 25 : 30;
      const yMin = topPad + 8;
      const yMax = Math.max(yMin + boxH + 4, H - footPad - 8);
      const leftCol = [], rightCol = [];

      cand.forEach((id, prio) => {
        const el = tags[id];
        const col = regionCol(id);
        el.style.setProperty('--c', col);
        el.classList.toggle('on', id === S.part);
        el.classList.toggle('off', S.off.has(id));
        const wPos = near(id);
        if (!wPos) return;
        pv.copy(wPos).project(cam);
        if (pv.z >= 1 || Math.abs(pv.x) > 1.08) return;
        const ax = (pv.x * 0.5 + 0.5) * W;
        const ay = (-pv.y * 0.5 + 0.5) * H;
        el.style.display = '';
        const w = el.offsetWidth || 120;
        el.w = w;
        const item = { id, el, col, ax, ay, w, prio, sel: id === S.part, off: S.off.has(id) };
        (ax < bCx ? leftCol : rightCol).push(item);
      });

      // Gently rebalance columns if one side is much taller than the other on desktop
      if (!narrow && Math.abs(leftCol.length - rightCol.length) >= 3) {
        const big = leftCol.length > rightCol.length ? leftCol : rightCol;
        const small = leftCol.length > rightCol.length ? rightCol : leftCol;
        big.sort((a, b) => Math.abs(a.ax - bCx) - Math.abs(b.ax - bCx));
        while (big.length - small.length >= 2) small.push(big.shift());
      }

      const minGap = narrow ? 6 : (6 + Math.round(spread * 16));
      const placedL = relaxColumn(leftCol, yMin, yMax, boxH, minGap);
      const placedR = relaxColumn(rightCol, yMin, yMax, boxH, minGap);

      // Hide any dropped items
      const kept = new Set([...placedL, ...placedR].map(it => it.id));
      for (const id of cand) if (!kept.has(id)) tags[id].style.display = 'none';

      // 3. Position exterior X columns scaled by Label Spread slider & draw SVG elbow lines
      const svgParts = [];
      const edgePad = narrow ? 6 : 12;

      for (const it of placedL) {
        const compactX = Math.max(edgePad, Math.min(it.ax - it.w - 18, bMinX - it.w - 10));
        const outerX = edgePad;
        let X = compactX + (outerX - compactX) * spread;
        if (!narrow) X = Math.max(edgePad, Math.min(Math.max(edgePad, bMinX - it.w - 10), X));
        else X = Math.max(edgePad, Math.min(W - it.w - edgePad, X));
        it.X = Math.round(X);
        it.Y = Math.round(it.Y);
        it.el.style.display = '';
        it.el.style.transform = `translate(${it.X}px,${it.Y}px)`;

        const lx = it.X + it.w;
        const ly = it.Y + boxH * 0.5;
        const dx = Math.max(10, it.ax - lx);
        const stub = Math.min(narrow ? 14 : 30, Math.max(10, dx * 0.24));
        const ex = lx + stub;
        const strokeCol = it.sel ? '#E8C547' : it.off ? '#FF528E' : it.col;
        const sw = it.sel ? 2.3 : 1.7;
        const rOut = it.sel ? 7.5 : 6;
        const rIn = it.sel ? 3.2 : 2.6;
        const pts = `${lx.toFixed(1)},${ly.toFixed(1)} ${ex.toFixed(1)},${ly.toFixed(1)} ${it.ax.toFixed(1)},${it.ay.toFixed(1)}`;
        svgParts.push(
          `<polyline points="${pts}" fill="none" stroke="${strokeCol}" stroke-width="${sw + 2.8}" stroke-opacity="0.24" stroke-linecap="round" stroke-linejoin="round"/>`,
          `<polyline points="${pts}" fill="none" stroke="${strokeCol}" stroke-width="${sw}" stroke-opacity="0.95" stroke-linecap="round" stroke-linejoin="round"/>`,
          `<circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="${rOut}" fill="${strokeCol}" fill-opacity="0.22" stroke="${strokeCol}" stroke-width="1.6"/>`,
          `<circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="${rIn}" fill="${it.sel ? '#FFF7D0' : strokeCol}"/>`
        );
        lastPlacedLabels.push({ id: it.id, side: 'L', x: it.X, y: it.Y, w: it.w, h: boxH, ax: it.ax, ay: it.ay });
      }

      for (const it of placedR) {
        const compactX = Math.min(W - it.w - edgePad, Math.max(it.ax + 18, bMaxX + 10));
        const outerX = W - it.w - edgePad;
        let X = compactX + (outerX - compactX) * spread;
        if (!narrow) X = Math.min(W - it.w - edgePad, Math.max(Math.min(W - it.w - edgePad, bMaxX + 10), X));
        else X = Math.max(edgePad, Math.min(W - it.w - edgePad, X));
        it.X = Math.round(X);
        it.Y = Math.round(it.Y);
        it.el.style.display = '';
        it.el.style.transform = `translate(${it.X}px,${it.Y}px)`;

        const lx = it.X;
        const ly = it.Y + boxH * 0.5;
        const dx = Math.max(10, lx - it.ax);
        const stub = Math.min(narrow ? 14 : 30, Math.max(10, dx * 0.24));
        const ex = lx - stub;
        const strokeCol = it.sel ? '#E8C547' : it.off ? '#FF528E' : it.col;
        const sw = it.sel ? 2.3 : 1.7;
        const rOut = it.sel ? 7.5 : 6;
        const rIn = it.sel ? 3.2 : 2.6;
        const pts = `${lx.toFixed(1)},${ly.toFixed(1)} ${ex.toFixed(1)},${ly.toFixed(1)} ${it.ax.toFixed(1)},${it.ay.toFixed(1)}`;
        svgParts.push(
          `<polyline points="${pts}" fill="none" stroke="${strokeCol}" stroke-width="${sw + 2.8}" stroke-opacity="0.24" stroke-linecap="round" stroke-linejoin="round"/>`,
          `<polyline points="${pts}" fill="none" stroke="${strokeCol}" stroke-width="${sw}" stroke-opacity="0.95" stroke-linecap="round" stroke-linejoin="round"/>`,
          `<circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="${rOut}" fill="${strokeCol}" fill-opacity="0.22" stroke="${strokeCol}" stroke-width="1.6"/>`,
          `<circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="${rIn}" fill="${it.sel ? '#FFF7D0' : strokeCol}"/>`
        );
        lastPlacedLabels.push({ id: it.id, side: 'R', x: it.X, y: it.Y, w: it.w, h: boxH, ax: it.ax, ay: it.ay });
      }

      if (labelSvg) {
        labelSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        labelSvg.innerHTML = svgParts.join('');
      }
    } else {
      for (const id in tags) tags[id].style.display = 'none';
      if (labelSvg) labelSvg.innerHTML = '';
    }

    const mp = S.view === 'map', w = new THREE.Vector3();
    topPad = mp ? 10 : topPad0;
    map.hubs.forEach((h, i) => { h.el.classList.toggle('on', i === S.cat); if (!mp) h.el.style.display = 'none'; });
    map.coreEl.classList.toggle('on', S.cat < 0);
    if (mp) {
      const s = S.cat >= 0 ? map.hubs[S.cat] : null;
      const lab = h => h.m.getWorldPosition(w).add(new THREE.Vector3(0, h === s ? -1.75 : -1.35, 0));
      if (s) {
        place(s.el, lab(s), taken, true);
        place(map.coreEl, w.set(0, -2.3, 0), taken, true);
        s.kids.forEach(k => place(k.el, k.m.getWorldPosition(w), taken, false, k.side));
        map.hubs.forEach(h => h !== s && place(h.el, lab(h), taken));
      } else {
        place(map.coreEl, w.set(0, -2.35, 0), taken, true);
        map.hubs.forEach(h => place(h.el, lab(h), taken));
      }
    } else {
      map.coreEl.style.display = 'none';
    }
    map.hubs.forEach((h, i) => { if (!mp || i !== S.cat) h.kids.forEach(k => k.el.style.display = 'none'); });
  }

  /* ---------- Scan Mode Appearance ---------- */
  const TINY = new Set(['raphe', 'lc', 'nigra', 'stn', 'hypothalamus']);
  const beacons = [-1, 1].map(() => {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: '#E8D48A', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
    b.renderOrder = 7; root.add(b); return b;
  });
  const tmp = new THREE.Color();
  function want(m) {
    const p = byId[m.userData.id], me = p.id === S.part, g = m.userData.glass;
    let col = FAM[p.fam][1], inten = 1.05, heat = 0;
    if (S.mode === 'parts' && S.fam && p.fam !== S.fam) { col = '#4b4668'; inten = 0.28; }
    else if (S.mode === 'parts' && !me && TINY.has(S.part)) inten = g ? 0.34 : 0.58;
    if (S.mode === 'heat') {
      const b = p.heat ? p.heat[m.userData.key] : p.burn;
      heat = b ? 0.12 + (b - 21.9) / 18.3 * 0.88 : -1;
    }
    if (S.mode === 'chem') {
      if (S.chem === 'all') {
        const k = lead(p);
        col = k ? CHEM[k].col : '#b9c4d6';
        inten = p.makes || !k ? 1.08 : 0.36 + 0.68 * level(p, k);
      } else {
        const l = level(p, S.chem), src = CHEM[S.chem].from === p.id;
        col = l === null && !src ? '#4b4668' : CHEM[S.chem].col;
        inten = src ? 1.3 : l === null ? 0.22 : 0.14 + 1.08 * Math.pow(l, 0.45);
      }
    }
    if (S.mode === 'adhd') {
      col = EVID[p.adhd[0]][1];
      inten = p.adhd[0] === 'quiet' ? 0.34 : 1.06;
    }
    return {
      col, inten, heat,
      sel: me ? 1 : S.hover === p.id ? 0.55 : 0,
      dead: S.off.has(p.id) ? 1 : 0,
      alpha: g ? (me ? 0.44 : S.mode === 'heat' ? 0.32 : 0.15 + 0.11 * pull) : 1
    };
  }

  /* ---------- Post-Processing, Quality Tiers & Camera ---------- */
  let W = 1, H = 1, comp, bloom, casPass, pass, ratio = Math.min(devicePixelRatio || 1, 2), fancy = true;
  let dirty = 3, pull = 0, moved = true;

  function applyTier() {
    const dpr = window.devicePixelRatio || 1;
    const isDesktop = window.innerWidth > 768;
    if (S.tier === 'ultra') {
      ratio = Math.min(dpr, 2);
      fancy = true;
      if (casPass) casPass.uniforms.uSharpness.value = ((S.sharpen ?? 65) / 100) * 1.48;
      if (bloom) { bloom.strength = 0.52; bloom.radius = 0.42; bloom.threshold = 0.36; }
      wetBench.visible = isDesktop;
    } else if (S.tier === 'balanced') {
      ratio = Math.min(dpr, 1.5);
      fancy = true;
      if (casPass) casPass.uniforms.uSharpness.value = ((S.sharpen ?? 65) / 100) * 1.32;
      if (bloom) { bloom.strength = 0.40; bloom.radius = 0.35; bloom.threshold = 0.42; }
      wetBench.visible = false;
    } else {
      ratio = 1;
      fancy = false;
      wetBench.visible = false;
    }
    size();
  }

  function setup() {
    const gl2 = R.capabilities.isWebGL2;
    const rt = gl2 ? new THREE.WebGLMultisampleRenderTarget(4, 4, { format: THREE.RGBAFormat }) : undefined;
    if (rt) rt.samples = 4;
    comp = new THREE.EffectComposer(R, rt);
    pass = new THREE.RenderPass(scene, cam);
    comp.addPass(pass);
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.52, 0.42, 0.36);
    comp.addPass(bloom);
    casPass = new THREE.ShaderPass(CASShader);
    comp.addPass(casPass);
    applyTier();
  }

  function size() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H || !comp) return;
    R.setPixelRatio(ratio); R.setSize(W, H, false);
    comp.setPixelRatio(ratio); comp.setSize(W, H);
    if (casPass) casPass.uniforms.uTexel.value.set(1 / (W * ratio), 1 / (H * ratio));
    cam.aspect = W / H; cam.updateProjectionMatrix();
    if (S.view === 'brain') {
      topPad0 = topPad = $('#modes').offsetHeight + 14;
      const sbEl = $('#stage-bottom');
      const eqEl = $('#eq-dock');
      const sbH = sbEl && getComputedStyle(sbEl).display !== 'none' ? sbEl.offsetHeight : 0;
      const eqH = eqEl && getComputedStyle(eqEl).display !== 'none' ? eqEl.offsetHeight : 0;
      footPad = (sbH + eqH) > 0 ? sbH + eqH + 20 : 24;
    } else {
      footPad = 14;
    }
    wetBench.visible = S.tier === 'ultra' && window.innerWidth > 768;
    centre();
    if (!fly) frame(true);
    dirty = 3;
  }

  // Keep the brain in the clear space between the scan buttons and the bottom controls.
  function centre() {
    const dy = S.view === 'brain' ? Math.round((footPad - topPad0) / 2 - H * 0.045) : 0;
    dy ? cam.setViewOffset(W, H, 0, dy, W, H) : cam.clearViewOffset();
  }

  let fly = null;
  const EYE = new THREE.Vector3(-0.86, 0.34, -0.72).normalize();
  const fit = r => r / Math.sin(cam.fov * Math.PI / 360) * Math.max(1, 1 / cam.aspect * 1.02, S.view === 'brain' ? 0.7 * H / Math.max(90, H - topPad0 - footPad) : 0);
  function go(target, dist, dir, instant) {
    const to = target.clone().add((dir || cam.position.clone().sub(ctl.target).normalize()).multiplyScalar(dist));
    if (S.still || instant) { cam.position.copy(to); ctl.target.copy(target); fly = null; ctl.update(); }
    else fly = { t: 0, a: cam.position.clone(), b: to, c: ctl.target.clone(), d: target.clone() };
    dirty = 3;
  }
  function frame(instant) {
    if (S.view === 'map') {
      const vTan = Math.tan(cam.fov * Math.PI / 360);
      const asp = Math.max(0.55, cam.aspect);
      if (S.cat < 0 || !map.hubs[S.cat]) {
        const halfW = 13.0, halfH = 9.4;
        const dist = Math.max(halfH / vTan, halfW / (vTan * asp)) * 1.08;
        return go(new THREE.Vector3(0, -0.3, 0), dist, new THREE.Vector3(0, 0.03, 1).normalize(), instant);
      }
      const hub = map.hubs[S.cat];
      const c = hub.m.userData.home, side = c.x > -0.5 ? 1 : -1;
      let minX = Math.min(-2.4, c.x), maxX = Math.max(2.4, c.x);
      let minY = Math.min(-2.8, c.y), maxY = Math.max(2.2, c.y);
      for (const k of hub.kids) {
        if (k.p.x < minX) minX = k.p.x;
        if (k.p.x > maxX) maxX = k.p.x;
        if (k.p.y < minY) minY = k.p.y;
        if (k.p.y > maxY) maxY = k.p.y;
      }
      if (side > 0) { maxX += 6.6; minX -= 2.8; }
      else { minX -= 6.6; maxX += 2.8; }
      minY -= 2.4; maxY += 2.2;
      const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5;
      const halfW = (maxX - minX) * 0.5, halfH = (maxY - minY) * 0.5;
      const dist = Math.max(halfH / vTan, halfW / (vTan * asp)) * 1.08;
      return go(new THREE.Vector3(cx, cy, 0), dist, new THREE.Vector3(-side * 0.05, 0.03, 1).normalize(), instant);
    }
    go(new THREE.Vector3(0, -0.25 - S.pull * 0.45, 0), fit(9.4 + S.pull * 6.6), null, instant);
  }
  function look(id) {
    const n = nodes[id]; if (!n) return;
    const m = n.find(q => q.userData.side === -1) || n[0], c = m.userData.centre;
    const d = new THREE.Vector3(c.x * 1.3 - 30, c.y * 0.7 + 24, c.z * 1.15 + (Math.abs(c.z) < 12 ? -14 : 0)).normalize();
    go(ctl.target.clone(), cam.position.distanceTo(ctl.target), d);
  }

  /* ---------- Pointer & Events ---------- */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const cast = e => {
    const r = canvas.getBoundingClientRect();
    pt.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pt, cam);
    const activeKids = S.cat >= 0 && map.hubs[S.cat] ? map.hubs[S.cat].kids.map(k => k.m) : [];
    const list = S.view === 'map' ? [map.core, ...map.hubs.map(h => h.m), ...activeKids] : hits;
    const h = ray.intersectObjects(list);
    return h.find(o => !o.object.userData.glass)?.object || h[0]?.object;
  };
  let down = null, hoverAt = null, idle = 0;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; idle = 0; });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) hoverAt = e; if (e.buttons) { idle = 0; dirty = Math.max(dirty, 15); } });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return;
    const o = cast(e); if (!o) return;
    if (S.view === 'map') {
      if (o.userData.core) setCat(-1);
      else if (o.userData.cat !== undefined) setCat(o.userData.cat);
      else if (o.userData.url) o.userData.url[0] === '#' ? pick(o.userData.url.slice(1)) : window.open(SITE + o.userData.url, '_blank', 'noopener');
    } else pick(o.userData.id);
  });
  canvas.addEventListener('wheel', () => { idle = 0; dirty = Math.max(dirty, 20); }, { passive: true });
  ctl.addEventListener('change', () => { dirty = Math.max(dirty, 6); });

  bus.addEventListener('change', e => {
    if (!ready) return;
    dirty = 90;
    const k = e.detail;
    if (k === 'tier') { applyTier(); return; }
    if (k === 'view') {
      pass.scene = S.view === 'map' ? mapScene : scene;
      if (S.view !== 'list') size();
    }
    if (k === 'part' && S.view === 'brain') look(S.part);
    if (k === 'cat' && S.view === 'map') frame();
    if (k === 'pull' || k === 'reset') frame(k === 'pull');
    if (k === 'off' && S.off.has(S.part)) {
      const m = nodes[S.part][0];
      burst.at.copy(m.userData.centre).add(m.position);
      root.localToWorld(burst.at);
      burst.t = 0;
    }
    if (k === 'still' && S.still) draw(0.016);
  });

  /* ---------- Main Loop with Visibility Pause & Auto-Tier ---------- */
  let ready = false, last = performance.now(), count = 0, slow = 0, pageHidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
    if (!pageHidden) last = performance.now();
  });

  function tick(now) {
    requestAnimationFrame(tick);
    if (!ready || pageHidden || S.view === 'list') return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.still && dirty <= 0) return;
    dirty--;
    draw(dt);
  }

  function draw(dt) {
    count++;
    if (!S.still) T.value += dt;
    const snap = S.still ? 1 : Math.min(1, dt * 8);
    HEAT.value = S.mode === 'heat' ? 1 : 0;
    IRON.value = S.iron ? 1 : 0;
    const cl = (S.clarity ?? 72) / 100;
    if (bloom) bloom.strength = HEAT.value ? 0.16 : (S.tier === 'ultra' ? 0.46 : 0.36);
    if (casPass) casPass.uniforms.uSharpness.value = ((S.sharpen ?? 65) / 100) * (S.tier === 'ultra' ? 1.48 : 1.32);

    if (S.view === 'map') {
      const coreSel = S.cat < 0;
      map.core.material.uniforms.sel.value = coreSel ? 1 : 0;
      map.core.material.uniforms.inten.value = coreSel ? 1.32 : (S.hover === '__core__' ? 1.14 : 0.92);
      map.core.scale.setScalar(coreSel ? 1.1 : 1.0);
      if (map.coreRing) {
        map.coreRing.visible = true;
        map.coreRing.material.opacity = coreSel ? 0.9 : (S.hover === '__core__' ? 0.6 : 0.26);
        map.coreRing.scale.setScalar(coreSel ? 1.08 : 1.0);
        map.coreRing.lookAt(cam.position);
      }
      map.hubs.forEach((h, i) => {
        const on = i === S.cat;
        h.m.material.uniforms.sel.value = on ? 1 : 0;
        h.m.material.uniforms.inten.value = coreSel ? 0.88 : (on ? 1.25 : 0.58);
        h.m.scale.setScalar(coreSel ? 1.0 : (on ? 1.22 : 0.9));
        h.line.visible = on;
        h.kids.forEach((k, j) => {
          k.m.visible = on;
          const a = h.m.userData.home;
          k.m.position.lerpVectors(a, k.p, on ? Math.min(1, (k.g = (k.g || 0) + snap * 0.6)) : k.g = 0);
          if (!S.still) k.m.position.y += Math.sin(T.value * 1.1 + j) * 0.07;
        });
      });
      if (!S.still) map.core.rotation.y += dt * 0.2;
    } else {
      if (Math.abs(pull - S.pull) > 0.0005) { pull += (S.pull - pull) * snap; moved = true; }
      for (const m of meshes) {
        const u = m.material.uniforms, d = m.userData, q = want(m);
        u.col.value.lerp(tmp.set(q.col), snap);
        for (const k of ['inten', 'sel', 'dead', 'alpha']) u[k].value += (q[k] - u[k].value) * snap;
        u.uClarity.value += (cl - u.uClarity.value) * snap;
        u.heat.value = q.heat < 0 ? -1 : (u.heat.value < 0 ? q.heat : u.heat.value + (q.heat - u.heat.value) * snap);
        d.out = (d.out || 0) + (q.dead * 28 - (d.out || 0)) * snap;
        if (Math.abs(q.dead * 28 - d.out) > 0.05) moved = true;
        const n = d.dir || (d.dir = d.ex.clone().normalize());
        m.position.set(d.ex.x * pull + n.x * d.out, d.ex.y * pull + n.y * d.out, d.ex.z * pull + n.z * d.out);
        if (d.seam) {
          const s = d.seam.material;
          s.color.set(u.sel.value > 0.5 ? '#E8D48A' : q.col);
          s.opacity = HEAT.value ? 0.06 + 0.85 * u.sel.value : Math.min(1, (0.34 + 0.54 * cl + 0.55 * u.sel.value + 0.14 * pull) * (1 - 0.78 * u.dead.value));
        }
      }
      stemLine.material.color.set(HEAT.value ? '#3a3d42' : '#73654D');
      stemLine.position.set(0, -26 * pull, 10 * pull);
      beacons.forEach((b, i) => {
        const m = (nodes[S.part] || [])[i];
        b.visible = TINY.has(S.part) && !!m && !S.off.has(S.part) && !HEAT.value;
        if (b.visible) {
          b.position.copy(m.userData.centre).add(m.position);
          b.scale.setScalar(S.still ? 24 : 24 + Math.sin(T.value * 3) * 5);
          b.material.opacity = 0.78;
        }
      });
      if (moved) { routeWires(); moved = false; }
      updateConnectors();
      for (const w of wires) w.vis += (wantWire(w) - w.vis) * snap;
      paintWires();
      if (!S.still) {
        bench.children.forEach(l => { if (l.userData.v) l.rotation.y += l.userData.v * dt * 4; });
        rainS.forEach((r, i) => {
          r.y -= r.v * dt; if (r.y < -16) r.y = 24;
          const x = Math.cos(r.a) * r.r, z = Math.sin(r.a) * r.r, o = i * 6;
          rainP[o] = rainP[o + 3] = x; rainP[o + 2] = rainP[o + 5] = z;
          rainP[o + 1] = r.y; rainP[o + 4] = r.y + r.l;
        });
        rainG.attributes.position.needsUpdate = true;
      }
      rain.visible = !HEAT.value && !S.still && S.tier !== 'lite';
      bench.children.forEach(l => { if (l !== wetBench) l.visible = !HEAT.value; });
      burst.p.visible = burst.t < 1.1;
      if (burst.p.visible) {
        burst.t += dt;
        const a = burst.p.geometry.attributes.position;
        burst.v.forEach((v, i) => a.setXYZ(i, burst.at.x + v.x * burst.t, burst.at.y + v.y * burst.t - 3 * burst.t * burst.t, burst.at.z + v.z * burst.t));
        a.needsUpdate = true;
        burst.p.material.opacity = 1 - burst.t / 1.1;
      }
    }
    if (hoverAt && count % 3 === 0) {
      const o = cast(hoverAt);
      S.hover = o ? (o.userData.core ? '__core__' : (o.userData.id || null)) : null;
      canvas.classList.toggle('over', !!o);
      hoverAt = null;
      dirty = Math.max(dirty, 12);
    }

    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 0.85);
      // R2.1: gentle spring-style ease with a tiny settle overshoot
      const s1 = 0.62, s3 = s1 + 1, ft = fly.t - 1;
      const k = 1 + s3 * ft * ft * ft + s1 * ft * ft;
      ctl.target.lerpVectors(fly.c, fly.d, k);
      const r = THREE.MathUtils.lerp(fly.a.distanceTo(fly.c), fly.b.distanceTo(fly.d), k);
      const v = fly.a.clone().sub(fly.c).normalize().lerp(fly.b.clone().sub(fly.d).normalize(), k);
      if (v.lengthSq() < 0.02) v.y += 0.3;
      cam.position.copy(ctl.target).add(v.normalize().multiplyScalar(r));
      if (fly.t >= 1) fly = null;
      dirty = 3; idle = 0;
    }

    idle += dt;
    ctl.autoRotate = !S.still && S.view === 'brain' && idle > 6 && !fly;
    ctl.autoRotateSpeed = 0.45;
    ctl.update();
    haze.position.copy(cam.position);
    haze2.position.copy(cam.position);
    fancy ? comp.render() : R.render(S.view === 'map' ? mapScene : scene, cam);
    labels();

    // Auto quality-tier downgrade on slow real hardware
    if (!S.still && count > 24) {
      slow = dt > 0.044 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 50) {
        slow = 0;
        if (S.tier === 'ultra') { S.tier = 'balanced'; syncTier(false); }
        else if (S.tier === 'balanced') { S.tier = 'lite'; syncTier(false); }
      }
    }
  }

  /* ---------- Progressive Start-Up + 3D Book-Open Brand Intro ---------- */
  jobs.push(buildConnectors, buildWires, buildMap, setup);
  let step = 0;
  const total = jobs.length;
  $('#tip').textContent = TIPS[Math.random() * TIPS.length | 0];
  (function next() {
    if (step < total) {
      jobs[step++]();
      $('#bar i').style.width = step / total * 100 + '%';
      return setTimeout(next, 0);
    }
    window.BRAIN_MESH = null;
    new ResizeObserver(size).observe(stage);
    size();
    ready = true;
    pass.scene = S.view === 'map' ? mapScene : scene;
    go(new THREE.Vector3(0, -0.25, 0), fit(9.4), EYE.clone(), true);
    if (S.view === 'map') frame(true);
    if (S.part !== 'striatum') look(S.part);
    if (S.view === 'brain') { S.pull = 0.42; $('#ex').value = 42; if ($('#val-ex')) $('#val-ex').textContent = '42%'; pull = 0.42; moved = true; frame(true); }
    draw(0.016);
    $('#boot').style.opacity = 0;
    setTimeout(() => $('#boot')?.remove(), S.still ? 0 : 380);
    window.__bookIntro?.play();
    requestAnimationFrame(tick);
  })();

  window.__console = {
    draw, S, change, cam, ctl, size,
    setTier: t => { S.tier = t; syncTier(); },
    stats: () => ({ tier: S.tier, ratio, fancy, wetBench: wetBench.visible, connectors: connectors.length, meshes: meshes.length, sharpness: casPass ? casPass.uniforms.uSharpness.value : 0, clarity: S.clarity, labelSpread: S.labelSpread }),
    labelState: () => lastPlacedLabels,
    mapState: () => {
      const proj = v => {
        const p = v.clone().project(cam);
        return { x: Math.round((p.x * 0.5 + 0.5) * W), y: Math.round((-p.y * 0.5 + 0.5) * H) };
      };
      const coreScreen = proj(map.core.position);
      const hubsScreen = map.hubs.map((h, i) => ({ i, ...proj(h.m.position) }));
      const activeKids = S.cat >= 0 && map.hubs[S.cat]
        ? map.hubs[S.cat].kids.map(k => ({
            text: k.el.textContent,
            rect: k.el.style.display === 'none' ? null : k.el.getBoundingClientRect(),
            ...proj(k.m.position)
          }))
        : [];
      return {
        cat: S.cat,
        W, H,
        target: { x: Number(ctl.target.x.toFixed(2)), y: Number(ctl.target.y.toFixed(2)) },
        core: coreScreen,
        hubs: hubsScreen,
        activeKids,
      };
    }
  };
})();
