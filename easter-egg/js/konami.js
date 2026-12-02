// easter-egg/js/konami.js — code Konami (↑ ↑ ↓ ↓ ← → ← → B A), détecté dans secret-code.js.
// Clin d'œil au jeu qui l'a rendu célèbre, où il donnait 30 vies : la page passe en « mode 8 bits » pendant
// 30 secondes. Tout est pixelisé (un filtre SVG), un petit HUD compte les vies (une par seconde), un bonhomme en
// pixel art court en bas de l'écran et un jingle chiptune joue au début et à la fin. Échap arrête tout.
// Retaper le code pendant l'effet redonne 30 vies.

const DURATION = 30;
const STYLE = `
.mc-8bit-on body > *:not(.mc-8bit-ui) { filter: url(#mc-8bit-pixel) contrast(1.12) saturate(1.35); }
.mc-8bit-ui { position: fixed; z-index: 3000; pointer-events: none; font-family: var(--font-mono, ui-monospace, Consolas, monospace); }
.mc-8bit-scan { inset: 0; background: repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 2px, transparent 2px 4px); mix-blend-mode: multiply; }
.mc-8bit-hud { top: 12px; left: 12px; right: 12px; display: flex; justify-content: space-between; gap: 12px; color: #fff; font-size: 16px; letter-spacing: .12em; text-shadow: 2px 2px 0 #000, 0 0 8px #000; }
.mc-8bit-hud b { color: var(--yellow, #fcee0a); }
.mc-8bit-hud .mc-8bit-low { color: #ff3355; animation: mc-8bit-blink .5s steps(2) infinite; }
.mc-8bit-banner { left: 50%; top: 40%; transform: translate(-50%, -50%); padding: 18px 28px; text-align: center; background: #000; border: 4px solid #fff; box-shadow: 8px 8px 0 #000; color: #fff; font-size: clamp(16px, 3vw, 26px); letter-spacing: .14em; line-height: 1.6; image-rendering: pixelated; }
.mc-8bit-banner b { display: block; color: var(--yellow, #fcee0a); font-size: 1.3em; }
.mc-8bit-runner { bottom: 10px; left: 0; width: 64px; height: 64px; image-rendering: pixelated; }
@keyframes mc-8bit-blink { 0% { opacity: 1; } 100% { opacity: .2; } }
@media (prefers-reduced-motion: reduce) { .mc-8bit-hud .mc-8bit-low { animation: none; } }
`;

// Bonhomme 16 × 16 en deux images de course (. vide, k contour, s peau, c combinaison, y visière, b bottes).
const FRAMES = [
  [
    "......kkkk......", ".....kccccK.....", "....kcyyyyck....", "....kcskskck....", "....kcssssck....", ".....kccccK.....",
    "...kkccccccckk..", "..kcckccccckcck.", "..kssk.cccc.kssk", "...kk.kccck..kk.", "......kcckck....", ".....kcck.kck...",
    "....kcck...kck..", "....kbbk...kbbk.", "...kbbbk...kbbbk", "....kkk.....kkk.",
  ],
  [
    "......kkkk......", ".....kccccK.....", "....kcyyyyck....", "....kcskskck....", "....kcssssck....", ".....kccccK.....",
    "....kkcccccck...", "...kcckccccckk..", "...kssk.cccckssk", "....kk.kcck.kk..", ".......kccck....", "......kcckk.....",
    "......kcck......", ".....kbbbk......", ".....kbbbbk.....", "......kkkk......",
  ],
];
const COLORS = { k: "#0a0a12", K: "#0a0a12", s: "#f2c79a", c: "#00c8ff", y: "#fcee0a", b: "#ff2a6d" };

let state = null;

export function startKonami() {
  if (state) { state.left = DURATION; toast("+30 VIES"); beep([880, 1175], 0.08); return; }
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);

  // Filtre de pixelisation : on garde un point coloré tous les 8 px, puis on l'étale en carré.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("mc-8bit-ui");
  svg.innerHTML = `<filter id="mc-8bit-pixel" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feFlood x="3" y="3" width="2" height="2"/>
    <feComposite width="8" height="8"/>
    <feTile result="grid"/>
    <feComposite in="SourceGraphic" in2="grid" operator="in"/>
    <feMorphology operator="dilate" radius="4"/>
  </filter>`;

  const ui = (cls, tag = "div") => { const e = document.createElement(tag); e.className = `mc-8bit-ui ${cls}`; e.setAttribute("aria-hidden", "true"); return e; };
  const scan = ui("mc-8bit-scan");
  const hud = ui("mc-8bit-hud");
  const lives = document.createElement("span");
  const hint = document.createElement("span");
  hint.textContent = "ÉCHAP : QUITTER";
  hud.append(lives, hint);
  const runner = ui("mc-8bit-runner", "canvas");
  runner.width = 16; runner.height = 16;
  const live = document.createElement("p");
  live.className = "visually-hidden";
  live.setAttribute("role", "status");
  live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)";
  live.textContent = "Code Konami accepté : mode 8 bits pendant 30 secondes. Échap pour quitter.";

  // L'interface est ajoutée à côté de <body> (pas dedans) pour échapper au filtre.
  for (const el of [svg, scan, hud, runner]) root.append(el);
  document.body.append(live);
  live.classList.add("mc-8bit-ui");
  root.classList.add("mc-8bit-on");

  state = { left: DURATION, x: -64, frame: 0, jump: 0, raf: 0, tick: 0, style, els: [svg, scan, hud, runner, live] };

  const drawRunner = () => {
    const ctx = runner.getContext("2d");
    ctx.clearRect(0, 0, 16, 16);
    FRAMES[state.frame].forEach((row, y) => [...row].forEach((c, x) => { if (COLORS[c]) { ctx.fillStyle = COLORS[c]; ctx.fillRect(x, y, 1, 1); } }));
  };
  const renderLives = () => {
    lives.innerHTML = "";
    lives.append("1UP  VIES ×");
    const b = document.createElement("b");
    b.textContent = String(state.left).padStart(2, "0");
    if (state.left <= 5) b.className = "mc-8bit-low";
    lives.append(b);
  };
  renderLives();
  drawRunner();
  banner("CODE KONAMI ACCEPTÉ", "+30 VIES", 2200);
  beep([523, 659, 784, 1047, 784, 1047], 0.09);

  state.tick = setInterval(() => {
    state.left--;
    renderLives();
    if (state.left > 0 && state.left <= 5) beep([440], 0.06);
    if (state.left <= 0) stopKonami(true);
  }, 1000);

  let last = performance.now();
  const loop = (now) => {
    if (!state) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) {
      state.x += dt * 170;
      if (state.x > window.innerWidth + 20) state.x = -64;
      state.anim = (state.anim || 0) + dt;
      if (state.anim > 0.12) { state.anim = 0; state.frame ^= 1; drawRunner(); }
      if (state.jump <= 0 && Math.random() < dt * 0.6) state.jump = 0.55;
      let y = 0;
      if (state.jump > 0) { state.jump -= dt; const t = 1 - state.jump / 0.55; y = Math.sin(Math.PI * Math.min(1, t)) * 60; }
      runner.style.transform = `translate(${state.x}px, ${-y}px)`;
    } else runner.style.transform = "translate(16px, 0)";
    state.raf = requestAnimationFrame(loop);
  };
  state.raf = requestAnimationFrame(loop);

  state.onKey = (e) => { if (e.key === "Escape") stopKonami(false); };
  document.addEventListener("keydown", state.onKey);
}

function stopKonami(gameOver) {
  if (!state) return;
  const s = state;
  state = null;
  clearInterval(s.tick);
  cancelAnimationFrame(s.raf);
  document.removeEventListener("keydown", s.onKey);
  const cleanup = () => {
    document.documentElement.classList.remove("mc-8bit-on");
    for (const el of s.els) el.remove();
    document.querySelectorAll(".mc-8bit-banner, .mc-8bit-toast").forEach((el) => el.remove());
    s.style.remove();
  };
  if (gameOver) {
    beep([784, 659, 523, 392, 262], 0.14);
    banner("GAME OVER", "MERCI D'AVOIR JOUÉ", 1800, cleanup);
  } else cleanup();
}

function banner(top, sub, ms, after) {
  document.querySelectorAll(".mc-8bit-banner").forEach((el) => el.remove());
  const el = document.createElement("div");
  el.className = "mc-8bit-ui mc-8bit-banner";
  el.setAttribute("aria-hidden", "true");
  const b = document.createElement("b");
  b.textContent = top;
  el.append(b, sub);
  document.documentElement.append(el);
  setTimeout(() => { el.remove(); after?.(); }, ms);
}

function toast(text) {
  const el = document.createElement("div");
  el.className = "mc-8bit-ui mc-8bit-banner mc-8bit-toast";
  el.textContent = text;
  el.style.top = "22%";
  document.documentElement.append(el);
  setTimeout(() => el.remove(), 1200);
}

// Petit jingle en onde carrée (comme une console 8 bits). Silencieux si le navigateur refuse l'audio.
let audio = null;
function beep(notes, len) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime + 0.02;
    notes.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = "square";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * len);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + i * len + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * len);
      o.connect(g).connect(audio.destination);
      o.start(t0 + i * len);
      o.stop(t0 + (i + 1) * len + 0.02);
    });
  } catch { /* pas de son, tant pis */ }
}
