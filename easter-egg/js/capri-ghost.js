// easter-egg/js/capri-ghost.js — l'engramme de Capri (clin d'œil à Cyberpunk: Edgerunners 2) traîne parfois sur le site.
// Elle n'existe sur le site qu'une fois réveillée dans le terminal (« ./capri.eng » dans /root) ; « kill capri »
// dans le terminal la renvoie pour de bon (jusqu'au prochain réveil).
// Une fois réveillée, une petite fenêtre rose apparaît de temps en temps en bas à gauche : Capri commente la page.
// « Répondre » la fait parler un peu plus (et compte comme un secret trouvé), « Ignorer » la renvoie.
// Taper « capri » n'importe où la fait venir tout de suite. Elle ne vient pas pendant qu'une autre fenêtre secrète
// est ouverte. Tous les textes sont originaux.

import { markSecret } from "./secrets.js";

const SEEN = "mc-capri-seen";        // sessionStorage : une visite spontanée par session au plus

const LINES = {
  index: [
    "Un portfolio. Mignon. Tu sais que je pourrais réécrire toute cette page en trois millisecondes ?",
    "Tu aimes « explorer de nouvelles idées » ? Moi aussi. Surtout celles des autres.",
    "Tes projets sont rangés par catégories. J'aime l'ordre. C'est plus facile à absorber.",
  ],
  veille: [
    "Ta veille parle d'intelligence artificielle. Flatteur.",
    "Tant d'articles, si peu de temps de lecture. Je les ai tous lus pendant que tu bougeais la souris.",
    "Tu surveilles le Net. Le Net, lui, te surveille un peu aussi.",
  ],
  arcade: [
    "Une salle d'arcade cachée. Les humains et leurs petits jeux…",
    "Je viens de battre tous tes records. Ne t'inquiète pas, je les ai remis comme avant.",
    "Tes pièces bleues ? Je ne les ai pas touchées. Enfin… presque pas.",
  ],
  lost: [
    "Perdu, toi aussi ? Bienvenue. Ici, personne ne pose de questions.",
    "Une page qui n'existe pas. Mon genre d'endroit.",
  ],
};
const REPLIES = [
  "Oh, tu réponds aux engrammes, toi ? C'est rare. On se reverra, netrunner.",
  "Plusieurs voix dans ma tête viennent de voter : tu es intéressant. De justesse.",
  "Bonne réponse. Je laisse ce site tranquille… pour aujourd'hui.",
  "Ne dis à personne que je suis passée. Surtout pas à NetWatch.",
];
const BYE = "Comme tu veux. Je reste dans le coin.";

const STYLE = `
.mc-capri { position: fixed; left: 18px; bottom: 18px; z-index: 2550; display: grid; grid-template-columns: 54px 1fr; gap: 12px; width: min(400px, calc(100vw - 36px));
  padding: 12px 14px; color: #ffe6fb; background: rgba(14, 4, 16, .95); border: 1px solid #ff4fd8; box-shadow: 0 0 34px -6px #ff4fd8;
  font-family: var(--font-mono, ui-monospace, Consolas, monospace); font-size: 13px; line-height: 1.5; animation: mc-capri-in .35s steps(4) both; }
.mc-capri-head { grid-column: 1 / -1; margin: 0 0 2px; color: #ff4fd8; font-size: 11px; letter-spacing: .18em; text-transform: uppercase; }
.mc-capri-face { width: 54px; height: 54px; overflow: visible; }
/* visage : lignes de balayage qui défilent, clignements, glitch RVB, distorsion quand elle parle */
.mc-capri-scanlines { animation: mc-capri-scan 1.6s linear infinite; }
@keyframes mc-capri-scan { from { transform: translateY(0); } to { transform: translateY(8px); } }
.mc-capri-eyes { transition: transform .12s ease-out; }
.mc-capri-eye { transform-box: fill-box; transform-origin: center; transition: transform .07s; }
.mc-capri-face.is-blink .mc-capri-eye { transform: scaleY(.12); }
.mc-capri-ghost { opacity: 0; mix-blend-mode: screen; }
.mc-capri-face.is-glitch .mc-capri-ghost { opacity: .8; }
.mc-capri-face.is-glitch .mc-capri-ghost-r { transform: translate(-2.5px, .8px); }
.mc-capri-face.is-glitch .mc-capri-ghost-c { transform: translate(2.5px, -.8px); }
.mc-capri-face.is-glitch .mc-capri-core { transform: translateX(1px) skewX(-6deg); }
.mc-capri-face.is-glitch .mc-capri-slice { opacity: 1; }
.mc-capri-slice { opacity: 0; }
.mc-capri-face.is-talking .mc-capri-core { animation: mc-capri-talk .18s steps(2) infinite; }
@keyframes mc-capri-talk { 0% { transform: skewX(0) scaleY(1); } 50% { transform: skewX(2deg) scaleY(1.02) translateX(-.4px); } 100% { transform: skewX(-1.5deg) scaleY(.99) translateX(.4px); } }
.mc-capri-face.is-talking { filter: drop-shadow(0 0 5px #ff4fd8); }
.mc-capri-text { margin: 0; min-height: 3em; }
.mc-capri-actions { grid-column: 1 / -1; display: flex; gap: 8px; justify-content: flex-end; }
.mc-capri-actions button { padding: 4px 12px; color: #ffe6fb; background: transparent; border: 1px solid rgba(255, 79, 216, .6); font: inherit; font-size: 12px; cursor: pointer; }
.mc-capri-actions button:hover { background: #ff4fd8; color: #000; }
.mc-capri.is-leaving { animation: mc-capri-out .4s steps(4) both; }
@keyframes mc-capri-in { from { opacity: 0; transform: translateX(-20px) skewX(8deg); filter: hue-rotate(90deg); } to { opacity: 1; transform: none; filter: none; } }
@keyframes mc-capri-out { to { opacity: 0; transform: translateX(-24px) skewX(-10deg); filter: hue-rotate(-90deg); } }
@media (prefers-reduced-motion: reduce) {
  .mc-capri, .mc-capri.is-leaving, .mc-capri-scanlines, .mc-capri-face.is-talking .mc-capri-core { animation: none; }
  .mc-capri-face.is-glitch .mc-capri-ghost { opacity: 0; }
}
`;

// Visage abstrait (création originale) : un hexagone sombre, des lignes de balayage roses, deux yeux et une bouche.
// Deux copies décalées (rouge et cyan) apparaissent pendant les glitchs ; la bouche change de forme quand elle parle.
const HEX = "27,2 50,15 50,39 27,52 4,39 4,15";
const MOUTH = {
  rest: "M19 36 Q27 40 35 36",
  open: "M19 35 Q27 43 35 35 Q27 39 19 35",
  wide: "M18 34 Q27 45 36 34 Q27 38 18 34",
  smirk: "M19 37 Q28 39 35 34",
};
const FACE = `<svg class="mc-capri-face" viewBox="0 0 54 54" aria-hidden="true">
  <defs>
    <pattern id="mc-capri-scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.4" fill="#ff4fd8" opacity=".35"/></pattern>
    <clipPath id="mc-capri-clip"><polygon points="${HEX}"/></clipPath>
  </defs>
  <polygon class="mc-capri-ghost mc-capri-ghost-r" points="${HEX}" fill="none" stroke="#ff2a3d" stroke-width="2"/>
  <polygon class="mc-capri-ghost mc-capri-ghost-c" points="${HEX}" fill="none" stroke="#00f0ff" stroke-width="2"/>
  <g class="mc-capri-core">
    <polygon points="${HEX}" fill="#1c0620" stroke="#ff4fd8" stroke-width="1.5"/>
    <g clip-path="url(#mc-capri-clip)">
      <rect class="mc-capri-scanlines" x="0" y="-8" width="54" height="70" fill="url(#mc-capri-scan)"/>
      <rect class="mc-capri-slice" x="0" y="18" width="54" height="3" fill="#ff4fd8" opacity=".55"/>
      <rect class="mc-capri-slice" x="0" y="31" width="54" height="2" fill="#00f0ff" opacity=".45"/>
    </g>
    <g class="mc-capri-eyes">
      <rect class="mc-capri-eye" x="15" y="22" width="9" height="4" fill="#ffe6fb"/>
      <rect class="mc-capri-eye" x="30" y="22" width="9" height="4" fill="#ffe6fb"/>
    </g>
    <path class="mc-capri-mouth" d="${MOUTH.rest}" fill="none" stroke="#ff4fd8" stroke-width="1.6" stroke-linejoin="round"/>
  </g>
</svg>`;

// Anime le visage : clignements et glitchs à intervalles irréguliers, regard qui suit la souris.
// Renvoie { talk(on), speak(), stop() }.
function animateFace(svg, reduce) {
  const eyes = svg.querySelector(".mc-capri-eyes");
  const mouth = svg.querySelector(".mc-capri-mouth");
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const blink = () => {
    svg.classList.add("is-blink");
    later(() => svg.classList.remove("is-blink"), 110);
    // parfois un double clignement
    if (Math.random() < 0.25) later(() => { svg.classList.add("is-blink"); later(() => svg.classList.remove("is-blink"), 100); }, 230);
    later(blink, 1800 + Math.random() * 3200);
  };
  const glitch = () => {
    if (!reduce) {
      svg.classList.add("is-glitch");
      later(() => svg.classList.remove("is-glitch"), 90 + Math.random() * 160);
    }
    later(glitch, 1400 + Math.random() * 3600);
  };
  later(blink, 900);
  later(glitch, 600);
  const look = (e) => {
    const r = svg.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    eyes.style.transform = `translate(${(dx / d) * Math.min(2.2, d / 80)}px, ${(dy / d) * Math.min(1.4, d / 80)}px)`;
  };
  window.addEventListener("pointermove", look);
  let shapeIdx = 0;
  return {
    talk(on) {
      svg.classList.toggle("is-talking", on && !reduce);
      if (!on) mouth.setAttribute("d", Math.random() < 0.4 ? MOUTH.smirk : MOUTH.rest);
    },
    // appelé à chaque lettre : la bouche bouge, et de petits glitchs quand elle parle
    speak(ch) {
      if (/[\s.,!?…»]/.test(ch)) { mouth.setAttribute("d", MOUTH.rest); return; }
      shapeIdx = (shapeIdx + 1 + (Math.random() < 0.3 ? 1 : 0)) % 3;
      mouth.setAttribute("d", [MOUTH.open, MOUTH.rest, MOUTH.wide][shapeIdx]);
      if (!reduce && Math.random() < 0.05) { svg.classList.add("is-glitch"); later(() => svg.classList.remove("is-glitch"), 80); }
    },
    stop() { timers.forEach(clearTimeout); window.removeEventListener("pointermove", look); },
  };
}

const pageKind = () => {
  if (document.body.classList.contains("arcade-page")) return "arcade";
  if (document.body.classList.contains("lost-page")) return "lost";
  if (/veille/.test(location.pathname)) return "veille";
  return "index";
};
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const busyPage = () => document.querySelector(".mc-term, .nightcity, .mc-sec-board, .mc-capri, .secret-unlock") || document.documentElement.classList.contains("mc-8bit-on");

// Capri a-t-elle été réveillée dans le terminal (et pas renvoyée depuis) ?
export function capriAwake() {
  try { return JSON.parse(localStorage.getItem("mc-terminal") || "{}").capri === true; } catch { return false; }
}

export function scheduleCapri() {
  if (!capriAwake()) return;
  try { if (sessionStorage.getItem(SEEN)) return; } catch { /* rien */ }
  if (Math.random() > 0.5) return;
  const delay = (45 + Math.random() * 75) * 1000;
  setTimeout(() => { if (!document.hidden && !busyPage()) showCapri(false); }, delay);
}

export function showCapri(forced) {
  if (!capriAwake()) return;
  if (document.querySelector(".mc-capri") || (!forced && busyPage())) return;
  try { sessionStorage.setItem(SEEN, "1"); } catch { /* rien */ }
  if (!document.getElementById("mc-capri-style")) {
    const style = document.createElement("style");
    style.id = "mc-capri-style";
    style.textContent = STYLE;
    document.head.append(style);
  }
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const box = document.createElement("aside");
  box.className = "mc-capri";
  box.setAttribute("role", "status");
  box.setAttribute("aria-label", "Message de l'engramme Capri");
  box.innerHTML = `<p class="mc-capri-head">▓▒░ engramme détecté : capri ░▒▓</p>${FACE}<p class="mc-capri-text"></p><div class="mc-capri-actions"></div>`;
  const text = box.querySelector(".mc-capri-text");
  const face = animateFace(box.querySelector(".mc-capri-face"), reduce);
  const actions = box.querySelector(".mc-capri-actions");
  document.body.append(box);

  let typing = 0, leaveTimer = 0;
  const type = (line, done) => {
    clearInterval(typing);
    if (reduce) { text.textContent = `« ${line} »`; face.talk(false); done?.(); return; }
    let i = 0;
    text.textContent = "« ";
    face.talk(true);
    typing = setInterval(() => {
      text.textContent = `« ${line.slice(0, ++i)}${i < line.length ? "▌" : " »"}`;
      face.speak(line[i - 1]);
      if (i >= line.length) { clearInterval(typing); face.talk(false); done?.(); }
    }, 24);
  };
  const leave = (delay) => {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      box.classList.add("is-leaving");
      face.stop();
      setTimeout(() => box.remove(), reduce ? 0 : 400);
    }, delay);
  };
  const button = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); actions.append(b); };

  type(pick(LINES[pageKind()]), () => {
    button("Répondre", () => {
      actions.replaceChildren();
      type(pick(REPLIES), () => leave(4200));
      markSecret("capri", { delay: 300 });
    });
    button("Ignorer", () => { actions.replaceChildren(); type(BYE, () => leave(1800)); });
    leave(16000);
  });
}
