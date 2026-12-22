/* Optional MJB companion. Load on demand, then call window.mjbCat.open().
 * All art and controls live here. No network, audio, canvas or idle render loop.
 */
(() => {
  "use strict";
  if (window.mjbCat) return;
  const enabled = "mjb.pet.enabled",
    config = "mjb.pet.v1";
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Works for this page only. */
    }
  }
  const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
  const css = /* CSS */ `
    :host { all:initial;position:fixed;inset:0;z-index:34;pointer-events:none;display:block;
      font:normal 1rem/1.35 var(--font-sans, system-ui),sans-serif;color:#fff5dc;color-scheme:dark;
      --gold:#f4d389;--edge:#856636;--dark:#151411;--cream:#fff5dc}
    [hidden],:host([hidden]){display:none!important}
    *{box-sizing:border-box}
    button,input,select{border:1px solid var(--edge);border-radius:10px;min-height:44px;
      padding:.48em .68em;font:inherit;color:inherit;background:#24201a;max-width:100%;min-width:0;
      touch-action:manipulation}
    button,select{cursor:pointer}
    button{font-weight:600;line-height:1.22;overflow-wrap:anywhere}
    button:hover,select:hover{background-color:#3f3322;border-color:var(--gold)}
    :focus-visible{outline:3px solid #91e4dd;outline-offset:2px;box-shadow:0 0 0 5px #14120e}
    #stage{padding-bottom:env(safe-area-inset-bottom,0px);padding-top:env(safe-area-inset-top,0px)}
    #cat,#toy{position:absolute;left:0;top:0;pointer-events:auto;touch-action:none;
      -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;
      padding:0;border:none;background:transparent;cursor:grab}
    #cat{width:94px;height:90px;z-index:2}
    #toy{width:46px;height:46px;z-index:3;display:grid;place-items:center;cursor:grab}
    #cat:active,#toy:active{cursor:grabbing}
    #cat svg,#toy svg{width:100%;height:100%;display:block;pointer-events:none;overflow:visible;
      filter:drop-shadow(0 1px 1.6px #0009)}
    #toy svg{width:29px;height:29px}
    #cat[data-state="mini"]{width:46px;height:46px;background:#141312;border:1px solid var(--gold);
      border-radius:50%;box-shadow:0 2px 6px #0005}
    #cat #mini,#cat[data-state="mini"] #portrait{display:none}
    #cat[data-state="mini"] #mini{display:block;width:29px;height:29px;margin:auto}
    #panel{pointer-events:auto;position:absolute;overflow:auto;overscroll-behavior:contain;
      width:min(18.5rem,100% - 20px);border:1px solid var(--edge);border-radius:18px;
      background:radial-gradient(ellipse at top left,#332918 0,transparent 56%),var(--dark);
      box-shadow:0 4px 28px #0009;padding:14px;z-index:4;display:grid;gap:10px}
    .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .row>*{flex:1 1 auto}
    #panel h2{font-size:1.13rem;color:var(--gold);font-weight:600;margin:0}
    #panel .icon{width:44px;height:44px;display:grid;place-items:center;padding:0;flex:none}
    #panel label{display:grid;gap:5px}
    #panel input::placeholder{color:#cebfa8}
    #panel input{width:100%;font-size:max(16px,1rem);background:#0f0d0b}
    #panel p{margin:0;color:#e1d4bd;font-size:.9rem}
    #panel footer{display:flex;gap:8px;flex-wrap:wrap}
    #panel footer button{flex:1}
    #fetch{background:var(--gold);color:#17100b;border-color:transparent}
    #fetch:hover{background:#ffeac2}
    #panel input[type="checkbox"]{width:20px;height:20px;min-height:20px;accent-color:var(--gold);margin:0}
    #panel .toggle{display:flex;align-items:center;gap:9px;min-height:44px;cursor:pointer}
    #hint{position:absolute;left:0;top:0;max-width:calc(100% - 14px);padding:7px 11px;font-size:.92rem;
      border:1px solid var(--edge);background:#191712;color:var(--cream);border-radius:10px;z-index:3}
    #status{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}
    #bed,#rim,#dream,#closed,#curl,#lift,#run,#rack{display:none}
    [data-state="sleep"] :is(#bed,#rim,#dream,#closed,#curl),
    [data-state="run"] #run,[data-state="swat"] #lift,[data-state="swat"] #rack,
    [data-state="stretch"] #closed{display:inline}
    [data-state="sleep"] :is(#torso,#eyes,#tail,#bell),
    [data-state="stretch"] #eyes,[data-state="swat"] #near,[data-state="run"] :is(#torso,#tail){display:none}
    [data-state="sleep"] #head{transform:translate(70px,65px) rotate(12deg) scale(.83)}
    [data-state="run"] #head{transform:translate(78px,58px) rotate(7deg) scale(.78)}
    [data-state="run"] #bell{transform:translate(68px,76px) scale(.7)}
    [data-state="swat"] #head{transform:translate(60px,43px) rotate(12deg)}
    #head{transform:translate(57px,39px) rotate(-5deg)}
    #bell{transform:translate(58px,66px)}
    #tail{transform-origin:34px 77px}
    #eyes{transform-origin:0 2px}
    #lift{transform-origin:66px 63px}
    #chest{transform-origin:49px 91px}
    #dream{transform-origin:40px 40px}
    #run .back{transform-origin:34px 67px}
    #run .front{transform-origin:63px 67px}
    .moving [data-state="sit"] #eyes{animation:blink 5.4s infinite}
    .moving [data-state="sit"] #tail{animation:wave 3.7s ease-in-out infinite}
    .moving [data-state="sit"] #chest{animation:breathe 3.7s ease-in-out infinite}
    .moving [data-state="sleep"] #dream{animation:float 3.2s ease-out infinite}
    .moving [data-state="swat"] #lift{animation:whack .86s ease-in-out both}
    .moving [data-state="stretch"] #head{animation:nod 1.85s ease-in-out both}
    .moving [data-state="stretch"] #near{animation:reach 1.85s ease-in-out both;transform-origin:64px 88px}
    .moving [data-state="stretch"] #tail{animation:arch 1.85s ease-in-out both}
    .moving [data-state="run"] .limb{animation:stride .31s ease-in-out alternate infinite}
    .moving [data-state="run"] .alt{animation-direction:alternate-reverse}
    @keyframes stride{from{transform:rotate(-49deg)}to{transform:rotate(50deg)}}
    @keyframes nod{38%,71%{transform:translate(73px,57px) rotate(9deg) scale(.9)}}
    @keyframes arch{38%,71%{transform:translate(-5px,-4px) rotate(27deg)}}
    @keyframes reach{38%,71%{transform:translate(17px,1px) rotate(-38deg)}}
    @keyframes wave{48%{transform:rotate(14deg)}}
    @keyframes breathe{50%{transform:scale(1.02,.97)}}
    @keyframes blink{0%,74%,78%,81%,85%,100%{transform:scaleY(1)}76%,83%{transform:scaleY(.05)}}
    @keyframes float{0%{transform:translateY(4px);opacity:0}30%{opacity:1}
      90%,100%{transform:translate(-5px,-12px);opacity:0}}
    @keyframes whack{0%,100%{transform:rotate(52deg)}38%{transform:rotate(-18deg)}55%{transform:rotate(28deg)}}
    @media print{:host{display:none!important}}
    @media (forced-colors:active){#panel,button,input,select{border:1px solid ButtonText}#cat,#toy{forced-color-adjust:none}}
  `;

  // Original vector puppet. Local joint origins permit independent limb, gaze and tail poses.
  const portrait = `<svg id="portrait" aria-hidden="true" viewBox="0 0 104 100" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <linearGradient id="coat" x1=".2" x2=".9" y1="0" y2="1">
        <stop stop-color="#343039"/><stop offset=".52" stop-color="#191820"/><stop offset="1" stop-color="#08090d"/>
      </linearGradient>
      <linearGradient id="amber" x2=".2" y2="1">
        <stop stop-color="#fff3ac"/><stop offset=".53" stop-color="#ffd061"/><stop offset="1" stop-color="#cb7623"/>
      </linearGradient>
      <path id="step" d="M0 0 Q-4 9 1 17L7 20Q11 24 5 25H-3Q-11 18 -8 2" stroke="#dfb464" stroke-width="1.7"/>
    </defs>
    <ellipse cx="52" cy="94" rx="39" ry="3.7" fill="#070605" opacity=".42"/>
    <g id="bed">
      <ellipse cx="52" cy="77" rx="48" ry="19" fill="#442a21" stroke="#edc06a" stroke-width="2"/>
      <ellipse cx="52" cy="76" rx="43" ry="14" fill="#291924"/>
    </g>
    <g id="tail">
      <path d="M43 86C5 92 11 65 13 55Q15 43 8 42" stroke="#e8bb70" stroke-width="15"/>
      <path d="M43 86C5 92 11 65 13 55Q15 43 8 42" stroke="url(#coat)" stroke-width="11"/>
      <path d="M7 55L18 57M7 63L17 65" stroke="#e4b453" stroke-width="3"/>
      <path d="M13 48Q12 43 8 42" stroke="url(#amber)" stroke-width="11"/>
    </g>
    <g id="torso" stroke="#f3c679" stroke-width="1.95" fill="url(#coat)">
      <g id="chest">
        <path d="M37 49Q22 74 31 88Q37 94 59 91Q77 91 76 74L70 48Z"/>
        <path d="M35 68Q24 76 32 88L42 92H55C64 89 55 83 48 83Q50 74 43 72" stroke="#96673b"/>
        <path d="M46 65L47 84Q43 93 57 91Q65 89 57 84L57 69" stroke="#bd955d"/>
      </g>
      <path id="near" d="M60 68L61 84C58 93 76 94 76 88Q76 85 71 84L73 66"/>
      <path id="lift" d="M60 60Q64 71 83 69C99 66 93 51 84 56L67 55"/>
    </g>
    <g id="run">
      <g fill="#0d0b10"><use href="#step" x="35" y="67" class="limb back"/><use href="#step" x="64" y="67" class="limb front alt"/></g>
      <path d="M36 62Q17 60 12 45" stroke="#e9bd72" stroke-width="12"/><path d="M36 62Q17 60 12 45" stroke="#131019" stroke-width="9"/>
      <circle cx="12" cy="45" r="5" fill="url(#amber)"/>
      <path d="M27 70C12 40 73 46 75 59Q78 78 58 76Q40 72 35 77Z" fill="url(#coat)" stroke="#edbe6b" stroke-width="2"/>
      <g fill="url(#coat)"><use href="#step" x="34" y="67" class="limb back alt"/><use href="#step" x="64" y="67" class="limb front"/></g>
    </g>
    <g id="curl">
      <path d="M15 73C9 40 43 29 69 58L75 80L27 84Z" fill="url(#coat)" stroke="#ebb463" stroke-width="2"/>
      <path d="M20 63Q17 79 43 77" stroke="#ddae60" stroke-width="12"/>
      <path d="M20 63Q17 79 43 77" stroke="#19171e" stroke-width="9"/>
      <path d="M37 77H43" stroke="#e5b351" stroke-width="9"/>
    </g>
    <g id="bell">
      <path d="M-15 -8Q0 0 14 -8" stroke="#ed9a31" stroke-width="5"/>
      <circle r="6" fill="url(#amber)" stroke="#feda87" stroke-width="1.4"/>
      <path d="M-1 5V2M-4 0H4" stroke="#6b421d" stroke-width="1.6"/>
    </g>
    <g id="head">
      <path d="M-29 -5Q-31 -24 -27 -31Q-23 -33 -12 -20Q-2 -23 8 -21L17 -30Q23 -36 25 -31L29 -5L32 4L28 3L31 10L25 10C20 24 -11 26 -22 14L-30 13L-27 8L-34 7Z" fill="url(#coat)" stroke="#f8cf83" stroke-width="2.2"/>
      <path d="M-25 -13L-25 -25L-16 -17ZM15 -18L22 -26L24 -13Z" fill="#d48758"/>
      <path d="M-8 -19L-5 -12L-2 -20L1 -10L5 -20" fill="#b78744"/>
      <path d="M-23 -9L-16 -12M12 -11L20 -13" stroke="#ebbd67" stroke-width="2.4"/>
      <g id="eyes">
        <path d="M-23 -6Q-23 10 -13 9Q-5 9 -4 -3Z M5 -2Q7 10 16 8Q24 7 23 -7Z" fill="url(#amber)"/>
        <g fill="#151017"><ellipse cx="-11" cy="2" rx="3.2" ry="6"/><ellipse cx="17" cy="1" rx="3.2" ry="6"/></g>
        <g fill="white"><circle cx="-13" cy="-1" r="1.7"/><circle cx="15" cy="-2" r="1.7"/></g>
      </g>
      <path id="closed" d="M-20 3Q-14 10 -7 3M8 3Q14 10 20 3" stroke="#ffd483" stroke-width="2.8"/>
      <path d="M-3 7Q0 5 4 7L1 10Z" fill="#f0a781"/>
      <path d="M1 10Q-4 15 -7 11M1 10Q6 15 10 10" stroke="#f8d8a1" stroke-width="1.7"/>
      <path d="M-19 9L-36 7M-19 12L-34 16M21 9L35 6M21 12L35 15" stroke="#f9d088" stroke-width="1.55"/>
    </g>
    <g id="rim">
      <path d="M5 75Q44 95 99 75Q96 99 52 98Q8 98 5 75Z" fill="#903f35" stroke="#edbe69" stroke-width="2"/>
      <path d="M14 83Q47 98 90 83" stroke="#ed9d60" stroke-width="2" stroke-dasharray="2 5"/>
    </g>
    <g id="dream" stroke="#fcc963" stroke-width="3.5">
      <path d="M36 33H44L36 41H44M49 16H61L49 28H61M68 6H82L68 20H82"/>
    </g>
    <path id="rack" d="M69 82H111" stroke="#dda346" stroke-width="4"/>
  </svg>`;

  const toys = {
    paper: `<svg aria-hidden="true" viewBox="0 0 32 32" stroke-linejoin="round">
      <path fill="#fff7df" stroke="#5e4c36" stroke-width="1.8" d="M3 11L11 2L21 3L28 8L30 21L24 29L12 30L3 23Z"/>
      <path fill="#c8bda7" d="M4 12L14 15L9 24L12 29L22 28L16 20L26 19L28 10L19 13L20 4L12 9Z"/>
      <path fill="none" stroke="#998469" stroke-width="1.5" d="M10 5L13 11L7 16M22 5L17 14L25 19L15 21L19 26"/>
    </svg>`,
    cap: `<svg aria-hidden="true" viewBox="0 0 32 32">
      <g transform="rotate(-22 16 16)">
        <path d="M2 12V21C2 30 30 30 30 21V12" fill="#247c80" stroke="#b3f1db" stroke-width="2"/>
        <path d="M6 14V23M10 17V25M15 17V26M20 17V25M25 15V23" stroke="#0e4a52" stroke-width="2"/>
        <ellipse cx="16" cy="12" rx="14" ry="7" fill="#71d4c3" stroke="#d0f9e2" stroke-width="2"/>
        <path d="M16 7L18 11L24 12L18 13L16 16L14 13L8 12L14 11Z" fill="#113535"/>
      </g></svg>`,
  };
  const glyph = (d) =>
    `<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24"><path d="${d}" stroke="currentColor" stroke-linecap="round" stroke-width="2" fill="none"/></svg>`;
  const markup = `<style>${css}</style><div id="stage">
    <button id="cat" aria-controls="panel" aria-expanded="false" aria-describedby="help">
      ${portrait}
      <svg id="mini" aria-hidden="true" viewBox="0 0 36 36" fill="#efc369">
        <path d="M9 24Q18 9 27 24Q32 33 23 32Q18 30 13 32Q4 33 9 24Z"/>
        <ellipse cx="5" cy="16" rx="3.6" ry="4.8"/><ellipse cx="13" cy="9" rx="3.8" ry="5.2"/>
        <ellipse cx="23" cy="9" rx="3.8" ry="5.2"/><ellipse cx="31" cy="16" rx="3.6" ry="4.8"/>
      </svg>
    </button>
    <button id="toy" hidden></button>
    <section id="panel" hidden aria-labelledby="heading" role="region">
      <div class="row">
        <h2 id="heading" tabindex="-1">MJB cat</h2>
        <button class="icon" id="miniBtn" aria-label="Minimise to a paw" title="Minimise to a paw">${glyph("M4 15H20")}</button>
        <button class="icon" id="off" aria-label="Turn off cat" title="Turn off cat">${glyph("M5 5L19 19M5 19L19 5")}</button>
      </div>
      <label>Cat’s name<input id="name" autocomplete="off" placeholder="Name on this device" maxlength="24" dir="auto"></label>
      <div class="row">
        <select id="choice" aria-label="Fetch toy"><option value="paper">Paper ball</option><option value="cap">Bottle cap</option></select>
        <button id="fetch">Fetch</button>
      </div>
      <div class="row"><button id="nap">Nap</button><button id="move">Move</button></div>
      <p id="help">Drag the cat or use the arrow keys. Tap the cat to open or close these controls.</p>
      <label class="toggle"><input id="still" type="checkbox"><span id="motionLabel">Pause animations</span></label>
      <footer><button id="done">Done</button></footer>
    </section>
    <div id="hint" aria-hidden="true" hidden></div>
    <span role="status" id="status"></span>
  </div>`;

  function create() {
    const host = document.createElement("mjb-companion");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = markup;
    document.body.append(host);
    const el = (id) => root.getElementById(id);
    const cat = el("cat"),
      panel = el("panel"),
      toy = el("toy"),
      hint = el("hint"),
      name = el("name");
    const settings = (() => {
      try {
        return JSON.parse(read(config));
      } catch {
        return null;
      }
    })();
    const unit = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
    const pos = { u: unit(settings?.u) ? settings.u : 1, v: unit(settings?.v) ? settings.v : 1 };
    name.value = typeof settings?.name === "string" ? settings.name.slice(0, 24) : "";
    el("choice").value = settings?.toy === "cap" ? "cap" : "paper";
    let still = settings?.still === true;
    let mini = settings?.mini === true;
    let asleep = settings?.asleep === true;
    let play = false,
      motion = false,
      gesture = null,
      lastFocus = null;
    let nextIdle = 0,
      hintTimer = 0,
      frame = 0,
      idleCount = 0;
    let width, height, left, top, floor, x, y, direction;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const on = (target, event, cb) =>
      target.addEventListener(event, cb, { signal: controller.signal });
    function save() {
      write(
        config,
        JSON.stringify({
          ...pos,
          name: name.value.trim(),
          toy: el("choice").value,
          mini,
          asleep,
          still,
        }),
      );
    }
    const label = () => name.value.trim() || "MJB cat";
    const focus = (target) => target?.focus({ preventScroll: true });
    function announce(message) {
      el("status").textContent = message;
    }
    function updateLabel() {
      cat.setAttribute(
        "aria-label",
        mini
          ? "Restore " + label()
          : label() + " · " + (panel.hidden ? "open" : "close") + " cat controls",
      );
      cat.setAttribute("aria-expanded", String(!panel.hidden));
      el("nap").textContent = asleep ? "Wake up" : "Nap";
    }
    function state(pose) {
      if (cat.dataset.state !== pose) cat.dataset.state = pose;
    }
    function hideHint() {
      clearTimeout(hintTimer);
      hint.hidden = true;
    }
    function showHint(message) {
      hideHint();
      hint.textContent = message;
      announce(message);
      hint.hidden = false;
      hint.style.left =
        clamp(x - hint.offsetWidth / 2, left + 6, left + width - hint.offsetWidth - 6) + "px";
      const above = y - 100 - hint.offsetHeight;
      hint.style.top = clamp(above > top ? above : y + 6, top, floor - hint.offsetHeight) + "px";
      hintTimer = setTimeout(hideHint, 4400);
    }
    // All coordinates use CSS pixels. Cat origin is between the feet, toy origin is its centre.
    const actions = document.querySelector("#next-bar, #phone-bar");
    function bounds() {
      const v = window.visualViewport;
      width = v?.width || document.documentElement.clientWidth;
      height = v?.height || window.innerHeight;
      left = v?.offsetLeft || 0;
      const safe = getComputedStyle(el("stage"));
      top = (v?.offsetTop || 0) + Math.min(64 + parseFloat(safe.paddingTop), height * 0.25);
      // Medihacker and the Console each add their own action row above or below
      // the site dock. Reserve both even while the dock is briefly hidden.
      const inset = parseFloat(safe.paddingBottom);
      const dock = window.innerWidth < 1020 ? 56 + inset : 0;
      const reserve = Math.max(94 + inset, (actions?.offsetHeight || 0) + dock + 12);
      floor = (v?.offsetTop || 0) + height - Math.min(reserve, height * 0.44);
      const pad = mini ? 28 : 53;
      x = left + pad + pos.u * Math.max(0, width - 2 * pad);
      const high = top + (mini ? 48 : 92);
      y = Math.min(floor, high + pos.v * Math.max(0, floor - high));
      direction = pos.u > 0.5 ? -1 : 1;
    }
    function drawCat(cx, cy, face) {
      cat.style.transform =
        "translate3d(" + (cx - (mini ? 23 : 47)) + "px," + (cy - (mini ? 46 : 86)) + "px,0)";
      el("portrait").style.transform = face < 0 ? "scaleX(-1)" : "none";
    }
    function drawToy(tx, ty, angle = 0) {
      toy.style.transform =
        "translate3d(" + (tx - 23) + "px," + (ty - 23) + "px,0) rotate(" + angle + "rad)";
    }
    function prepareToy(kind, interactive) {
      toy.innerHTML = toys[kind];
      toy.setAttribute(
        "aria-label",
        "Throw the " + (kind === "paper" ? "paper ball" : "bottle cap"),
      );
      toy.style.pointerEvents = interactive ? "auto" : "none";
      toy.tabIndex = interactive ? 0 : -1;
      toy.setAttribute("aria-hidden", String(!interactive));
      toy.hidden = false;
    }
    function perch() {
      bounds();
      state(mini ? "mini" : asleep ? "sleep" : "sit");
      drawCat(x, y, direction);
      updateLabel();
      if (play) {
        prepareToy(el("choice").value, true);
        drawToy(x + direction * 69, y - 17);
      } else toy.hidden = true;
    }
    function placePanel() {
      if (panel.hidden) return;
      panel.style.maxWidth = Math.max(120, width - 16) + "px";
      panel.style.maxHeight = Math.max(96, floor - top) + "px";
      const w = panel.offsetWidth,
        h = panel.offsetHeight;
      panel.style.left = clamp(x - w / 2, left + 8, left + width - w - 8) + "px";
      panel.style.top = clamp(y - 90 - h >= top ? y - 90 - h : y + 9, top, floor - h) + "px";
    }
    function halt() {
      clearTimeout(nextIdle);
      cancelAnimationFrame(frame);
      frame = 0;
      gesture = null;
      hideHint();
    }
    function reset() {
      halt();
      perch();
      placePanel();
      schedule();
    }
    function preferences() {
      const quiet = reduced.matches || document.documentElement.dataset.motion === "reduce";
      el("still").disabled = quiet;
      el("still").checked = quiet || still;
      el("motionLabel").textContent = quiet ? "Reduced motion is on" : "Pause animations";
      motion = !(still || quiet || document.hidden);
      el("stage").classList.toggle("moving", motion);
      reset();
    }
    function controls(open) {
      if (open) {
        if (document.activeElement !== host) lastFocus = document.activeElement;
        mini = false;
        play = false;
      }
      panel.hidden = !open;
      reset();
      save();
      if (open) panel.scrollTop = 0;
      focus(open ? el("heading") : cat);
    }
    function disable(external = false) {
      halt();
      if (!external) {
        save();
        write(enabled, "0");
      }
      controller.abort();
      observer.disconnect();
      sizer.disconnect();
      actionSize.disconnect();
      host.remove();
      widget = null;
      if (!external && lastFocus?.isConnected) focus(lastFocus);
    }
    function schedule() {
      if (!motion || mini || asleep || play || !panel.hidden || document.hidden) return;
      nextIdle = setTimeout(
        () => {
          // Short, infrequent unscripted antics. No interaction target is added to the page.
          if (++idleCount % 4 === 0) {
            asleep = true;
            perch();
            return;
          }
          if (idleCount % 2 === 0) {
            state("swat");
            prepareToy(Math.random() < 0.5 ? "paper" : "cap", false);
            drawToy(x + direction * 45, y - 25);
            nextIdle = setTimeout(
              () => toss(x + direction * 45, y - 25, direction * 215, -128, true),
              410,
            );
          } else {
            state("stretch");
            nextIdle = setTimeout(reset, 1900);
          }
        },
        18000 + Math.random() * 14000,
      );
    }

    // Semi-implicit integration for the loose toy, then a springy run and a leap back to the perch.
    function toss(tx, ty, vx, vy, mischief = false) {
      halt();
      if (!motion) {
        perch();
        showHint(label() + " brought it back.");
        return;
      }
      const end = left + width;
      let last = performance.now(),
        elapsed = 0,
        rotation = 0,
        cx = x,
        cy = y,
        speed = 0;
      let back = 0,
        start = 0,
        distance = 0;
      const gravity = 1650,
        speedLimit = clamp(width * 1.35, 450, 960);
      vx = clamp(vx, -1300, 1300);
      vy = clamp(vy, -1100, 1100);
      toy.style.pointerEvents = "none";
      let pose = null;
      function advance(dt) {
        elapsed += dt;
        if (!back) {
          vy += gravity * dt;
          tx += vx * dt;
          ty += vy * dt;
          if (tx < left + 18 || tx > end - 18) {
            tx = clamp(tx, left + 18, end - 18);
            vx *= -0.72;
          }
          if (ty < top + 16) {
            ty = top + 16;
            vy = Math.abs(vy) * 0.54;
          }
          if (ty > floor - 16) {
            ty = floor - 16;
            vy = vy > 78 ? -vy * 0.48 : 0;
            vx *= vy ? 0.83 : Math.exp(-5 * dt);
          }
          rotation += (vx * dt) / 20;
          if (mischief) {
            if (elapsed > 0.48) state("sit");
            if (elapsed > 2.25) {
              reset();
              return;
            }
          } else if (elapsed > 0.23) {
            state("run");
            const gap = tx - cx;
            speed = Math.min(speed + dt * 2300, speedLimit);
            cx = clamp(cx + clamp(gap, -speed * dt, speed * dt), left + 50, end - 50);
            cy = Math.min(floor, y + 0.5 * gravity * (elapsed - 0.23) ** 2);
            pose = [cx, cy, Math.sign(gap) || direction];
            if (
              (Math.abs(tx - cx) < 40 && Math.abs(cy - ty) < 42 && elapsed > 0.52) ||
              elapsed > 4
            ) {
              start = cx;
              distance = x - cx;
              back = 0.001;
            }
          }
        } else {
          back += dt;
          const p = clamp(
            back / (0.36 + Math.abs(distance) / speedLimit + Math.abs(y - cy) / 940),
            0,
            1,
          );
          if (p >= 1) {
            reset();
            announce(label() + " brought it back.");
            return;
          }
          const face = Math.sign(distance) || direction;
          const rx = start + distance * p;
          const ry = Math.max(top + 87, cy + (y - cy) * p - 4 * 34 * p * (1 - p));
          pose = [rx, ry, face];
          tx = rx + face * 24;
          ty = ry - 13;
        }
      }
      // Keep physics stable at low frame rates, including while the 3D console is rendering.
      // Integrate in short steps but only paint once per frame.
      function tick(now) {
        const seconds = clamp((now - last) / 1000, 0, 0.35);
        last = now;
        const steps = Math.ceil(seconds * 60);
        for (let i = 0; i < steps; i++) {
          advance(seconds / steps);
          if (!frame) return;
        }
        if (pose) drawCat(...pose);
        drawToy(tx, ty, rotation);
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    function moveTo(cx, cy) {
      const margin = mini ? 28 : 53;
      const high = top + (mini ? 48 : 92);
      pos.u = clamp((cx - left - margin) / Math.max(1, width - 2 * margin), 0, 1);
      pos.v = clamp((cy - high) / Math.max(1, floor - high), 0, 1);
      perch();
    }
    function drag(target) {
      let suppress = false;
      const isCat = target === cat;
      target.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0 || (!isCat && frame)) return;
        suppress = false;
        const rect = target.getBoundingClientRect();
        gesture = {
          id: e.pointerId,
          target,
          sx: e.clientX,
          sy: e.clientY,
          ox: isCat ? x : rect.left + rect.width / 2,
          oy: isCat ? y : rect.top + rect.height / 2,
          lastX: e.clientX,
          lastY: e.clientY,
          lastT: e.timeStamp,
          vx: 0,
          vy: 0,
        };
        target.setPointerCapture(e.pointerId);
      };
      target.onpointermove = (e) => {
        const g = gesture;
        if (!g || g.id !== e.pointerId || g.target !== target) return;
        const dx = e.clientX - g.sx,
          dy = e.clientY - g.sy;
        if (!suppress && Math.hypot(dx, dy) < 5) return;
        if (!suppress) {
          suppress = true;
          halt();
          gesture = g;
          panel.hidden = true;
        }
        if (isCat) {
          moveTo(g.ox + dx, g.oy + dy);
          return;
        }
        g.tx = clamp(g.ox + dx, left + 20, left + width - 20);
        g.ty = clamp(g.oy + dy, top + 20, floor - 20);
        const dt = Math.max(0.008, (e.timeStamp - g.lastT) / 1000);
        g.vx = (e.clientX - g.lastX) / dt;
        g.vy = (e.clientY - g.lastY) / dt;
        g.lastX = e.clientX;
        g.lastY = e.clientY;
        g.lastT = e.timeStamp;
        drawToy(g.tx, g.ty, dx / 24);
      };
      target.onpointerup = (e) => {
        const g = gesture;
        if (!g || g.id !== e.pointerId || g.target !== target) return;
        gesture = null;
        if (!suppress) return;
        if (isCat) {
          save();
          reset();
          return;
        }
        const v = e.timeStamp - g.lastT < 105 ? 1 : 0;
        toss(g.tx, g.ty, g.vx * v, g.vy * v);
      };
      target.onlostpointercapture = target.onpointercancel = (e) => {
        if (gesture?.id === e.pointerId) reset();
      };
      target.onclick = (e) => {
        if (suppress && e.detail !== 0) {
          suppress = false;
          return;
        }
        if (isCat) {
          if (mini) {
            mini = false;
            reset();
            save();
            return;
          }
          controls(panel.hidden);
        } else if (!frame) {
          toss(x + direction * 69, y - 17, direction * clamp(width * 0.9, 350, 1050), -530);
        }
      };
    }
    drag(cat);
    drag(toy);
    name.oninput = () => {
      updateLabel();
      save();
    };
    el("choice").onchange = save;
    el("still").onchange = () => {
      still = el("still").checked;
      save();
      preferences();
    };
    el("miniBtn").onclick = () => {
      mini = true;
      controls(false);
    };
    el("done").onclick = () => controls(false);
    el("off").onclick = () => disable();
    el("nap").onclick = () => {
      asleep = !asleep;
      controls(false);
      announce(label() + (asleep ? " is asleep." : " is awake."));
    };
    el("move").onclick = () => {
      if (pos.u > 0.5) pos.v = pos.v > 0.5 ? 0 : 1;
      pos.u = pos.u > 0.5 ? 0 : 1;
      controls(false);
    };
    el("fetch").onclick = () => {
      asleep = false;
      play = true;
      controls(false);
      focus(toy);
      showHint("Flick or tap the toy. Tap the cat to stop.");
    };
    root.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape" && (!panel.hidden || play)) {
        e.preventDefault();
        play = false;
        controls(false);
        return;
      }
      if (e.target !== cat || !e.key.startsWith("Arrow")) return;
      e.preventDefault();
      halt();
      moveTo(
        x + (e.key === "ArrowRight" ? 24 : e.key === "ArrowLeft" ? -24 : 0),
        y + (e.key === "ArrowDown" ? 24 : e.key === "ArrowUp" ? -24 : 0),
      );
      placePanel();
      save();
      schedule();
    });
    on(document, "pointerdown", (e) => {
      if (!panel.hidden && !e.composedPath().includes(host)) {
        panel.hidden = true;
        reset();
      }
    });
    on(document, "focusin", (e) => {
      if (!panel.hidden && !e.composedPath().includes(host)) {
        panel.hidden = true;
        reset();
      }
    });
    const observer = new MutationObserver(preferences);
    observer.observe(document.documentElement, { attributeFilter: ["data-motion"] });
    const sizer = new ResizeObserver(placePanel);
    sizer.observe(panel);
    const actionSize = new ResizeObserver(reset);
    if (actions) actionSize.observe(actions);
    on(window, "resize", reset);
    on(window, "storage", (event) => {
      if (event.key === null || (event.key === enabled && event.newValue !== "1")) disable(true);
    });
    if (window.visualViewport) {
      on(window.visualViewport, "resize", reset);
      on(window.visualViewport, "scroll", reset);
    }
    on(reduced, "change", preferences);
    on(document, "visibilitychange", preferences);
    preferences();
    return { open: () => controls(true), disable };
  }
  let widget = null;
  window.mjbCat = {
    open() {
      write(enabled, "1");
      (widget ??= create()).open();
    },
    close() {
      widget?.disable();
    },
  };
  if (read(enabled) === "1") widget = create();
})();
