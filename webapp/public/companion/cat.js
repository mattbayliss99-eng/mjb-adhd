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
    #toy[data-held] svg{width:20px;height:20px}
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
    #portrait.left #dream path{transform-box:fill-box;transform-origin:center;transform:scaleX(-1)}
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
    #species {display:grid;grid-template-columns:1fr 1fr;gap:7px}
    #species button {display:flex;align-items:center;justify-content:center;gap:7px;padding:4px 6px}
    #species [aria-pressed=true] {color:#ffe2a1;background:#47351e;border-color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold)}
    #species svg {width:38px;height:34px;pointer-events:none;flex:none}
    #panel #heading {font-size:1.08rem}
    #panel .row select {max-width:100%;flex:2 1 7em}
    #panel #fetch {flex:1 1 auto}
    #cat:not([data-pet=dog]) #hound, #cat[data-pet=dog] #feline,
    :is(#pupNap,#gallop,#snooze),[data-pet=dog] #rack {display:none}
    [data-state=sleep] #pupNap,[data-state=run] #gallop,
    [data-state=sleep] #snooze,[data-state=stretch] #snooze {display:inline}
    #cat:is([data-state=sleep],[data-state=run]) #pupSit,
    #cat:is([data-state=sleep],[data-state=stretch]) :is(#dogEyes,#pant),
    #cat[data-state=run] #pant {display:none}
    #dogHead {transform:translate(55px,34px) rotate(-5deg)}
    #cat[data-state=sleep] #dogHead{transform:translate(68px,64px) rotate(8deg) scale(.78)}
    #cat[data-state=run] #dogHead{transform:translate(74px,47px) rotate(8deg) scale(.71)}
    #cat[data-state=swat] #dogHead{transform:translate(56px,38px) rotate(10deg)}
    #cat[data-state=run] #snout{transform:translate(4px,0)}
    #cat[data-state=run] #ears{transform:translate(-4px,-2px) skewX(-10deg)}
    #wag{transform-origin:33px 81px}
    #dogBody{transform-origin:51px 92px}
    #forepaw{transform-origin:67px 67px}
    .ear{transform-origin:-21px -19px}
    #tongue{transform-origin:1px 20px}
    .moving [data-state=drop] #wag{animation:wag .17s ease-in-out infinite alternate}
    .moving [data-state=drop] #dogHead{animation:deliver .34s ease-out}
    @keyframes deliver{0%{transform:translate(63px,42px) rotate(6deg)}}
    .moving [data-state=sit] #wag{animation:wag .57s ease-in-out infinite alternate}
    .moving [data-state=sit] #dogBody{animation:breathe 3.1s ease-in-out infinite}
    .moving [data-state=sit] #dogNod{animation:listen 6.6s ease-in-out infinite}
    .moving [data-state=sit] #dogEyes{animation:blink 5.1s infinite}
    .moving [data-state=sit] #tongue{animation:pant .52s ease-in-out infinite alternate}
    .moving [data-state=sit] .ear.other{animation:prick 6.6s ease-in-out infinite}
    .moving [data-state=sleep] #pupNap{animation:breathe 3.6s ease-in-out infinite;transform-origin:50px 84px}
    .moving [data-state=stretch] #dogHead{animation:bow 1.86s ease-in-out both}
    .moving [data-state=stretch] #dogBody{animation:dip 1.86s ease-in-out both}
    .moving [data-state=stretch] #forepaw{animation:offer 1.86s ease-in-out both}
    .moving [data-state=stretch] #wag{animation:wag .27s ease-in-out infinite alternate}
    .moving [data-state=swat] #forepaw{animation:paw .85s ease-in-out both}
    .moving [data-state=run] .dogLeg{animation:bound .38s ease-in-out infinite}
    .moving [data-state=run] .dogLeg.front{animation-direction:reverse;animation-delay:-.13s}
    .moving [data-state=run] .rear.far{animation-delay:-.085s}
    .moving [data-state=run] .dogLeg.front.far{animation-delay:-.22s}
    .moving [data-state=run] .ear{animation:flop .19s ease-in-out alternate infinite}
    .moving [data-state=run] .other{animation-delay:-.05s}
    @keyframes wag{from{transform:rotate(-24deg)}to{transform:rotate(21deg)}}
    @keyframes pant{to{transform:scaleY(.64)}}
    @keyframes listen{0%,100%{transform:rotate(0)}14%,23%{transform:translateY(1px) rotate(14deg)}
      34%,65%{transform:rotate(3deg)}75%,82%{transform:rotate(-3deg)}}
    @keyframes prick{9%,18%,26%{transform:rotate(0)}14%,21%{transform:rotate(17deg)}}
    @keyframes flop{from{transform:rotate(-8deg)}to{transform:rotate(24deg)}}
    @keyframes bound{0%,100%{transform:rotate(46deg)}46%{transform:rotate(-47deg)}75%{transform:translateY(-5px) rotate(-12deg)}}
    @keyframes bow{36%,70%{transform:translate(62px,58px) rotate(10deg) scale(.94)}}
    @keyframes dip{36%,70%{transform:translate(-3px,-1px) scale(1.06,.85)}}
    @keyframes offer{36%,70%{transform:translate(4px,4px) rotate(-42deg)}}
    @keyframes paw{26%{transform:rotate(-117deg)}52%{transform:rotate(-68deg)}}
    @media print{:host{display:none!important}}
    @media (forced-colors:active){#panel,button,input,select{border:1px solid ButtonText}#cat,#toy{forced-color-adjust:none}}
  `;

  // A different skeleton for the dog. The folded ears follow the head,
  // while the front and back paws move independently through the stride.
  const dogArt = `
    <defs>
      <linearGradient id="fur" x1=".35" y1="0" x2=".65" y2="1">
        <stop stop-color="#464753"/><stop offset=".32" stop-color="#23242d"/><stop offset="1" stop-color="#101118"/>
      </linearGradient>
      <linearGradient id="tan" x1=".5" y1="0" x2=".4" y2="1">
        <stop stop-color="#ffc587"/><stop offset=".55" stop-color="#e59a53"/><stop offset="1" stop-color="#ac572c"/>
      </linearGradient>
      <radialGradient id="silver" cx=".5" cy=".9" r=".88">
        <stop stop-color="#f5ead4"/><stop offset=".51" stop-color="#c9c0b1"/><stop offset=".84" stop-color="#d99c6d"/><stop offset="1" stop-color="#ac693b"/>
      </radialGradient>
      <linearGradient id="choc" x2="0" y2="1">
        <stop stop-color="#27140d"/><stop offset=".6" stop-color="#8f5029"/><stop offset="1" stop-color="#ecab61"/>
      </linearGradient>
      <g id="flap">
        <path d="M-17 -21Q-24 -24 -37 -14Q-40 -12 -37 -6L-30 10Q-28 14 -25 6Q-24 -9 -17 -21Z" fill="url(#fur)" stroke="#efc67d" stroke-width="2"/>
        <path d="M-33 -12Q-25 -18 -22 -18Q-30 -11 -30 1" stroke="#62606a" stroke-width="2"/>
        <path d="M-36 -9L-30 6L-31 -6Z" fill="#15151c"/>
      </g>
      <g id="chestnut">
        <ellipse rx="6.7" ry="7.4" fill="url(#choc)" stroke="#0c0a0d" stroke-width="1.6"/>
        <ellipse cx=".7" cy="-.7" rx="4.9" ry="5.7" fill="#09090e"/>
        <circle cx="-1.7" cy="-3.3" r="2.15" fill="#fffdf5"/><circle cx="3" cy="1" r=".9" fill="#ffd5a3"/>
      </g>
      <g id="paw">
        <path d="M-7 0Q-7 -6 0 -6Q7 -6 8 0Q9 5 0 5Q-8 5 -7 0Z" fill="url(#tan)" stroke="#f4cb88" stroke-width="1.6"/>
        <path d="M-2 1L-2 4M2 1L3 4" stroke="#8d4827" stroke-width="1.3"/>
      </g>
      <g id="houndLeg">
        <path d="M-4 0L-4 14Q-2 22 3 23L8 18L4 13L5 0" fill="url(#fur)" stroke="#e6b677" stroke-width="1.8"/>
        <path d="M-3 12L4 10L8 19L2 23L-3 17Z" fill="url(#tan)"/>
        <use href="#paw" transform="translate(6 22) scale(.83 .8)"/>
      </g>
    </defs>
    <g id="hound" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g id="pupSit">
        <g id="wag">
          <path d="M36 85Q7 89 10 63Q16 75 34 74Z" fill="url(#fur)" stroke="#f3c97e" stroke-width="2"/>
          <path d="M14 73Q18 79 24 79" stroke="#64616b" stroke-width="1.6"/>
        </g>
        <g id="dogBody">
          <path d="M34 51Q28 61 28 73C14 74 16 92 29 92H73Q91 84 76 70L71 51Z" fill="url(#fur)" stroke="#ffd18b" stroke-width="2.2"/>
          <path d="M23 81Q25 74 33 79L40 89L28 90Z" fill="url(#tan)"/>
          <use href="#paw" x="30" y="87"/>
          <path d="M38 56Q39 70 54 76Q67 71 69 55" fill="url(#tan)"/>
          <path d="M39 58Q52 70 69 58" stroke="#007a79" stroke-width="5"/>
          <path d="M39 57Q52 68 68 57" stroke="#78dfcc" stroke-width="1.4"/>
          <circle cx="55" cy="66" r="4.5" fill="url(#amber)" stroke="#ffe4a8" stroke-width="1.3"/>
          <path d="M54 65L56 67" stroke="#ae692b" stroke-width="1.4"/>
          <path d="M35 66L37 89H49L48 72" fill="url(#fur)" stroke="#846450" stroke-width="1.5"/>
          <path d="M37 77L48 80L49 90H37Z" fill="url(#tan)"/>
          <use href="#paw" x="43" y="90"/>
        </g>
        <g id="forepaw">
          <path d="M60 72L61 89H73L74 64" fill="url(#fur)" stroke="#d89c5d" stroke-width="1.65"/>
          <path d="M61 80L73 77L73 91H61Z" fill="url(#tan)"/>
          <use href="#paw" x="67" y="90"/>
        </g>
      </g>
      <g id="pupNap">
        <path d="M14 77C4 45 45 39 66 58L76 82H24Z" fill="url(#fur)" stroke="#f4c778" stroke-width="2"/>
        <path d="M19 61Q7 84 50 78Q24 73 27 63" fill="#1c1b23" stroke="#d6aa68" stroke-width="2"/>
        <use href="#paw" x="49" y="80"/><use href="#paw" x="63" y="81"/>
      </g>
      <g id="gallop">
        <g transform="translate(29 63)"><use href="#houndLeg" class="dogLeg rear far"/></g>
        <g transform="translate(60 63)"><use href="#houndLeg" class="dogLeg front far"/></g>
        <path d="M35 58Q15 58 6 39Q4 58 28 66" fill="url(#fur)" stroke="#efbb72" stroke-width="2"/>
        <path d="M20 64C18 49 36 46 47 49Q68 52 74 48Q82 73 61 75C42 74 43 65 31 73Q22 74 20 64Z" fill="url(#fur)" stroke="#f3c984" stroke-width="2"/>
        <path d="M35 53Q43 51 51 54" stroke="#50505b" stroke-width="2"/>
        <g transform="translate(29 64)"><use href="#houndLeg" class="dogLeg rear"/></g>
        <g transform="translate(62 64)"><use href="#houndLeg" class="dogLeg front"/></g>
        <path d="M60 51L70 69" stroke="#67cbbb" stroke-width="4"/>
        <circle cx="70" cy="71" r="3.5" fill="url(#amber)"/>
      </g>
      <g id="dogHead">
        <g id="dogNod">
          <path d="M-26 -10Q-24 -26 -3 -26Q19 -27 26 -13Q32 -2 28 10L29 14L26 13Q23 25 2 26Q-20 26 -25 15L-28 16L-27 11Q-32 5 -26 -10Z" fill="url(#fur)" stroke="#f4ca83" stroke-width="2.2"/>
          <path d="M-17 -19Q-10 -24 0 -23M4 -23L9 -22" stroke="#77747a" stroke-width="1.5" opacity=".65"/>
          <g id="ears"><use href="#flap" class="ear"/><g transform="scale(-1 1)"><use href="#flap" class="ear other"/></g></g>
          <path d="M-21 5Q-27 5 -22 13Q-19 18 -14 17L-16 11ZM21 5Q27 5 22 13Q19 18 14 17L16 11Z" fill="url(#tan)"/>
          <g id="brows" fill="url(#tan)">
            <path d="M-19 -10C-21 -15 -13 -19 -10 -13Q-8 -10 -12 -10Q-17 -8 -19 -10Z"/>
            <path d="M19 -10C21 -15 13 -19 10 -13Q8 -10 12 -10Q17 -8 19 -10Z"/>
          </g>
          <g id="dogEyes"><use href="#chestnut" x="-13"/><use href="#chestnut" x="13"/></g>
          <path id="snooze" d="M-19 1Q-13 7 -7 1M7 1Q13 7 19 1" stroke="#f2cb97" stroke-width="2.7"/>
          <g id="snout">
            <path d="M-6 5Q0 0 7 5C17 8 21 19 11 23Q2 28 -10 24C-23 22 -17 9 -6 5Z" fill="url(#silver)"/>
            <path d="M-12 17L-10 18M-10 13L-8 14M11 13L9 14M11 17L14 16M-8 21L-5 22M9 20L7 22" stroke="#fff2d8" stroke-width="1.4" opacity=".86"/>
            <g id="pant">
              <path d="M-9 16Q0 20 9 16Q7 25 0 25Q-7 24 -9 16" fill="#2b111e"/>
              <path id="tongue" d="M-4 20Q1 18 6 20L6 23C6 31 -4 31 -4 24Z" fill="#f0858d" stroke="#622336" stroke-width="1.2"/>
              <path d="M1 20V23" stroke="#b84b61" stroke-width="1.3"/>
            </g>
            <path d="M0 12V16M-10 16Q-7 20 0 16Q7 20 10 16" stroke="#331f21" stroke-width="1.85"/>
            <path d="M-9 8C-10 2 9 2 9 8Q8 13 0 15Q-8 14 -9 8" fill="#14131b" stroke="#08090b" stroke-width="1.2"/>
            <path d="M-6 7Q-3 4 4 6" stroke="#777783" stroke-width="1.8"/>
            <path d="M-6 10H-4M4 10H6" stroke="#050507" stroke-width="2.2"/>
          </g>
        </g>
      </g>
    </g>`;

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
    <g id="feline">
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
    <g id="head"><g id="catFace">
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
    </g></g>
    ${dogArt}
    <g id="rim">
      <path d="M5 75Q44 95 99 75Q96 99 52 98Q8 98 5 75Z" fill="#903f35" stroke="#edbe69" stroke-width="2"/>
      <path d="M14 83Q47 98 90 83" stroke="#ed9d60" stroke-width="2" stroke-dasharray="2 5"/>
    </g>
    <g id="dream" stroke="#fcc963" stroke-width="3.5">
      <path d="M36 33H44L36 41H44"/><path d="M49 16H61L49 28H61"/><path d="M68 6H82L68 20H82"/>
    </g>
    <path id="rack" d="M69 82H111" stroke="#dda346" stroke-width="4"/>
  </svg>`;

  const toyNames = { paper: "paper ball", cap: "bottle cap", tennis: "tennis ball" };
  const toys = {
    tennis: `<svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
      <defs>
        <radialGradient id="felt" cx=".32" cy=".22" r=".8">
          <stop stop-color="#f3ff75"/><stop offset=".47" stop-color="#c7ed36"/>
          <stop offset=".8" stop-color="#a6ca20"/><stop offset="1" stop-color="#6b9016"/>
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14.4" stroke="#344311" stroke-width="2" fill="url(#felt)"/>
      <path d="M2.4 11C9 11 16 6 19.1 2M13 30C14 19 23 13 30 14" stroke="#fffeea" stroke-width="2.2"/>
      <circle cx="16" cy="16" r="14.4" stroke="#effb94" stroke-width="1.1"/>
      <path d="M7 16h.5m12 7h.5m-3 -16h.5m9 13h.5m-15 1h.5m7 -8h.5" stroke="#fff" stroke-opacity=".38" stroke-linecap="round" stroke-width="1.5"/>
    </svg>`,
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
        <h2 id="heading" tabindex="-1">MJB pets</h2>
        <button class="icon" id="miniBtn" aria-label="Minimise to a paw" title="Minimise to a paw">${glyph("M4 15H20")}</button>
        <button class="icon" id="off" aria-label="Turn off pet" title="Turn off pet">${glyph("M5 5L19 19M5 19L19 5")}</button>
      </div>
      <div id="species" role="group" aria-label="Choose a pet">
        <button id="species-cat" aria-pressed="true">
          <svg aria-hidden="true" viewBox="-39 -35 78 66" fill="none" stroke-linecap="round" stroke-linejoin="round"><use href="#catFace"/></svg>
          Cat
        </button>
        <button id="species-dog" aria-pressed="false">
          <svg aria-hidden="true" viewBox="-40 -35 80 66" fill="none" stroke-linecap="round" stroke-linejoin="round"><use href="#dogNod"/></svg>
          Dog
        </button>
      </div>
      <label><span id="nameLabel">Cat’s name</span><input id="name" autocomplete="off" placeholder="Name on this device" maxlength="24" dir="auto"></label>
      <div class="row">
        <select id="choice" aria-label="Fetch toy"><option value="paper">Paper ball</option><option value="cap">Bottle cap</option></select>
        <button id="fetch">Fetch</button>
      </div>
      <div class="row"><button id="nap">Nap</button><button id="move">Move</button></div>
      <p id="help">Drag your pet to move it or use the arrow keys. Tap for controls.</p>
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
    // Preserve the original cat profile in v1 even while the dog is selected.
    const profile = (value, preferred) => ({
      name: typeof value?.name === "string" ? value.name.slice(0, 24) : "",
      toy: value?.toy === "cap" ? "cap" : preferred,
    });
    const pets = { cat: profile(settings, "paper"), dog: profile(settings?.dog, "tennis") };
    let species = settings?.species === "dog" ? "dog" : "cat";
    const choice = el("choice");
    function selectPet() {
      const dog = species === "dog";
      cat.dataset.pet = species;
      el("species-cat").setAttribute("aria-pressed", String(!dog));
      el("species-dog").setAttribute("aria-pressed", String(dog));
      el("nameLabel").textContent = dog ? "Dog’s name" : "Cat’s name";
      name.value = pets[species].name;
      choice.options[0].value = dog ? "tennis" : "paper";
      choice.options[0].textContent = dog ? "Tennis ball" : "Paper ball";
      choice.value = pets[species].toy;
    }
    selectPet();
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
      pets[species].name = name.value.trim();
      pets[species].toy = choice.value;
      write(
        config,
        JSON.stringify({
          ...pos,
          ...pets.cat,
          dog: pets.dog,
          species,
          mini,
          asleep,
          still,
        }),
      );
    }
    const label = () => name.value.trim() || "MJB " + species;
    const focus = (target) => target?.focus({ preventScroll: true });
    function announce(message) {
      el("status").textContent = message;
    }
    function updateLabel() {
      cat.setAttribute(
        "aria-label",
        mini
          ? "Restore " + label()
          : label() + " · " + (panel.hidden ? "open" : "close") + " " + species + " controls",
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
    // All coordinates use CSS pixels. Pet origin is between the feet, toy origin is its centre.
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
      const portrait = el("portrait");
      portrait.style.transform = face < 0 ? "scaleX(-1)" : "none";
      portrait.classList.toggle("left", face < 0);
    }
    function drawToy(tx, ty, angle = 0) {
      toy.style.transform =
        "translate3d(" + (tx - 23) + "px," + (ty - 23) + "px,0) rotate(" + angle + "rad)";
    }
    function prepareToy(kind, interactive) {
      toy.innerHTML = toys[kind];
      toy.setAttribute(
        "aria-label",
        "Throw the " + toyNames[kind],
      );
      toy.style.pointerEvents = interactive ? "auto" : "none";
      toy.tabIndex = interactive ? 0 : -1;
      toy.setAttribute("aria-hidden", String(!interactive));
      toy.hidden = false;
    }
    function perch() {
      bounds();
      toy.removeAttribute("data-held");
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
            const surprise = Math.random() < 0.5 ? "paper" : "cap";
            prepareToy(species === "dog" ? "tennis" : surprise, false);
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
      const dog = species === "dog";
      const tennis = dog && (mischief || choice.value === "tennis");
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
      let pose = null,
        facing = direction,
        caughtX = 0,
        caughtY = 0,
        drop = 0;
      function finish() {
        reset();
        announce(label() + " brought it back.");
      }
      function advance(dt) {
        elapsed += dt;
        // Finish with a short drop and a bounce, then leave the toy in reach.
        if (drop) {
          drop += dt;
          const p = Math.min(1, drop / 0.34);
          tx = x + direction * (10 + 59 * p);
          const fall = Math.min(1, p / 0.6);
          const hop = Math.max(0, (p - 0.6) / 0.4);
          ty = y - 31 + 14 * fall ** 2 - 5 * 4 * hop * (1 - hop);
          rotation += direction * dt * 12;
          if (p === 1) finish();
          return;
        }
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
            vy = vy > 78 ? -vy * (tennis ? 0.67 : 0.48) : 0;
            vx *= vy ? 0.83 : Math.exp(-5 * dt);
          }
          rotation += (vx * dt) / (tennis ? 14 : 20);
          if (mischief) {
            if (elapsed > 0.48) state("sit");
            if (elapsed > 2.25) {
              reset();
              return;
            }
          } else if (elapsed > 0.23) {
            state("run");
            const gap = tx - cx;
            if (dog && Math.abs(gap) > 5) facing = Math.sign(gap);
            const approach = dog ? gap - facing * 21 : gap;
            speed = Math.min(speed + dt * 2300, speedLimit);
            cx = clamp(cx + clamp(approach, -speed * dt, speed * dt), left + 50, end - 50);
            cy = Math.min(floor, y + 0.5 * gravity * (elapsed - 0.23) ** 2);
            pose = [cx, cy, dog ? facing : Math.sign(gap) || direction];
            if (
              (Math.abs(tx - cx) < 40 && Math.abs(cy - ty) < 42 && elapsed > 0.52) ||
              elapsed > 4
            ) {
              start = cx;
              distance = x - cx;
              back = 0.001;
              if (dog) {
                caughtX = tx;
                caughtY = ty;
                toy.dataset.held = "true";
              }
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
            if (!dog) return finish();
            state("drop");
            pose = null;
            drawCat(x, y, direction);
            toy.removeAttribute("data-held");
            tx = x + direction * 10;
            ty = y - 31;
            drop = 0.001;
            return;
          }
          const face = Math.sign(distance) || direction;
          const rx = start + distance * p;
          const ry = Math.max(top + 87, cy + (y - cy) * p - 4 * 34 * p * (1 - p));
          pose = [rx, ry, face];
          if (dog) {
            const lift = 1 - Math.min(1, back / 0.13);
            const mouth = rx + face * 21;
            tx = mouth + (caughtX - mouth) * lift ** 2;
            ty = ry - 27 + (caughtY - ry + 27) * lift ** 2;
          } else {
            tx = rx + face * 24;
            ty = ry - 13;
          }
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
        // Keep a carried ball attached to the muzzle through each bound.
        const bounce = dog && pose ? 4 * Math.sin(Math.PI * (elapsed - 0.23) / 0.38) ** 2 : 0;
        if (pose) drawCat(pose[0], pose[1] - bounce, pose[2]);
        drawToy(tx, ty - (back ? bounce : 0), rotation);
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
      let suppress = false,
        tapped = false;
      const isCat = target === cat;
      // After a fast drag Android can omit the next click. Handle short
      // touches once, cancelling the emulated click before opening a panel
      // over the same point. Mouse and keyboard still use the native click.
      target.addEventListener("touchend", (e) => {
        if (tapped && e.cancelable && !e.touches.length) {
          e.preventDefault();
          focus(target);
          target.click();
        }
        tapped = false;
      }, { passive: false });
      target.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0 || (!isCat && frame)) return;
        suppress = tapped = false;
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
        if (!suppress) {
          tapped = e.pointerType === "touch" && e.timeStamp - g.lastT < 500;
          return;
        }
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
    choice.onchange = save;
    for (const kind of ["cat", "dog"]) {
      el("species-" + kind).onclick = () => {
        if (species === kind) return;
        save();
        species = kind;
        asleep = false;
        idleCount = 0;
        selectPet();
        reset();
        save();
        announce(label() + " selected. Fetch with the " + toyNames[choice.value] + ".");
      };
    }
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
      showHint("Flick or tap the " + toyNames[choice.value] + ". Tap the " + species + " to stop.");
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
