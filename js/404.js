// js/404.js — page 404 « Signal perdu » : affiche l'adresse demandée, propose une page proche si on la reconnaît,
// et un petit jeu pour patienter (rattraper les paquets de données qui tombent, éviter la glace rouge).

const path = decodeURIComponent(location.pathname + location.search);
document.getElementById("lost-path").textContent = path;
document.getElementById("year").textContent = new Date().getFullYear();
import("/easter-egg/js/secrets.js").then((m) => m.markSecret("404", { delay: 1500 })).catch(() => {});

// Une faute de frappe sur une page connue ? On propose la bonne.
const PAGES = [
  ["/", "l'accueil du portfolio", ["index", "accueil", "home", "portfolio"]],
  ["/veille.html", "la page Veille", ["veille", "news", "flux", "rss"]],
  ["/#projets", "mes projets", ["projet", "projects", "scrabble", "multiburo"]],
  ["/#contact", "le contact", ["contact", "mail", "email"]],
  ["/assets/CV-Mathieu-Contamin.pdf", "mon CV", ["cv", "resume", "curriculum"]],
];
const low = path.toLowerCase();
const guess = PAGES.find(([, , words]) => words.some((w) => low.includes(w)));
if (guess) {
  const hint = document.getElementById("lost-hint");
  hint.hidden = false;
  hint.append("→ tu cherchais peut-être ");
  const a = document.createElement("a");
  a.href = guess[0];
  a.textContent = guess[1];
  hint.append(a, " ?");
}

/* ---------- Mini-jeu ---------- */

const canvas = document.getElementById("lost-canvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("lost-score");
const W = canvas.width, H = canvas.height;
const KEY = "mc-404-best";
let best = 0;
try { best = Number(localStorage.getItem(KEY)) || 0; } catch { /* rien */ }
scoreEl.textContent = `Record : ${best}`;

const css = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const keys = new Set();
let game = null;
let raf = 0;
let last = 0;

function newGame() {
  return { x: W / 2, w: 90, items: [], spawn: 0, t: 0, score: 0, lives: 3, over: false, flash: 0, sparks: [] };
}

function start() {
  game = newGame();
  canvas.focus({ preventScroll: true });
}

function step(dt) {
  const g = game;
  if (!g || g.over) return;
  g.t += dt;
  const speed = 330;
  if (keys.has("left")) g.x -= speed * dt;
  if (keys.has("right")) g.x += speed * dt;
  g.x = Math.max(g.w / 2, Math.min(W - g.w / 2, g.x));
  const level = 1 + g.t / 20;
  g.spawn -= dt;
  if (g.spawn <= 0) {
    g.spawn = Math.max(0.28, 0.9 / level);
    const bad = Math.random() < Math.min(0.42, 0.2 + g.t / 120);
    g.items.push({ x: 20 + Math.random() * (W - 40), y: -16, v: (90 + Math.random() * 60) * level, bad, r: bad ? 12 : 10, spin: Math.random() * 6 });
  }
  for (const it of g.items) {
    it.y += it.v * dt;
    it.spin += dt * 3;
    if (it.y > H - 34 && it.y < H - 10 && Math.abs(it.x - g.x) < g.w / 2 + it.r) {
      it.dead = true;
      if (it.bad) { g.lives--; g.flash = 0.3; if (g.lives <= 0) end(); }
      else { g.score++; for (let i = 0; i < 6; i++) g.sparks.push({ x: it.x, y: H - 30, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 200, t: 0.5 }); }
    }
    if (it.y > H + 20) it.dead = true;
  }
  g.items = g.items.filter((it) => !it.dead);
  for (const s of g.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.t -= dt; }
  g.sparks = g.sparks.filter((s) => s.t > 0);
  g.flash = Math.max(0, g.flash - dt);
}

function end() {
  game.over = true;
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(KEY, String(best)); } catch { /* rien */ }
  }
  scoreEl.textContent = `Score : ${game.score} · Record : ${best}`;
}

function draw() {
  const cyan = css("--cyan", "#00f0ff"), yellow = css("--yellow", "#fcee0a"), pink = css("--pink", "#ff2a6d");
  ctx.fillStyle = "#04040a";
  ctx.fillRect(0, 0, W, H);
  // grille qui défile
  ctx.strokeStyle = "rgba(0,240,255,.08)";
  ctx.lineWidth = 1;
  const off = ((game?.t || performance.now() / 1000) * 30) % 30;
  for (let y = -30 + off; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (!game) {
    ctx.fillStyle = yellow;
    ctx.font = "700 34px Rajdhani, sans-serif";
    ctx.fillText("PAQUETS PERDUS", W / 2, H / 2 - 20);
    ctx.fillStyle = "#cfd3e6";
    ctx.font = "16px 'Share Tech Mono', monospace";
    ctx.fillText("Espace ou clic pour commencer", W / 2, H / 2 + 20);
    return;
  }
  const g = game;
  for (const it of g.items) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.spin);
    if (it.bad) {
      ctx.fillStyle = pink;
      ctx.shadowColor = pink; ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.lineTo(Math.cos(a) * it.r, Math.sin(a) * it.r); }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = "#5dffb0";
      ctx.shadowColor = "#5dffb0"; ctx.shadowBlur = 10;
      ctx.fillRect(-it.r, -it.r, it.r * 2, it.r * 2);
      ctx.fillStyle = "#0a3a20"; ctx.shadowBlur = 0;
      ctx.fillRect(-it.r + 4, -2, it.r * 2 - 8, 4);
    }
    ctx.restore();
  }
  for (const s of g.sparks) { ctx.fillStyle = `rgba(93,255,176,${s.t * 2})`; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
  // le collecteur
  ctx.fillStyle = cyan;
  ctx.shadowColor = cyan; ctx.shadowBlur = 14;
  ctx.fillRect(g.x - g.w / 2, H - 26, g.w, 8);
  ctx.fillRect(g.x - g.w / 2, H - 34, 6, 10);
  ctx.fillRect(g.x + g.w / 2 - 6, H - 34, 6, 10);
  ctx.shadowBlur = 0;
  if (g.flash > 0) { ctx.fillStyle = `rgba(255,42,109,${g.flash})`; ctx.fillRect(0, 0, W, H); }
  ctx.textAlign = "left";
  ctx.fillStyle = yellow;
  ctx.font = "700 20px Rajdhani, sans-serif";
  ctx.fillText(`PAQUETS ${g.score}`, 14, 20);
  ctx.textAlign = "right";
  ctx.fillStyle = pink;
  ctx.fillText("♥".repeat(Math.max(0, g.lives)), W - 14, 20);
  if (g.over) {
    ctx.fillStyle = "rgba(4,4,10,.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = pink;
    ctx.font = "700 40px Rajdhani, sans-serif";
    ctx.fillText("CONNEXION PERDUE", W / 2, H / 2 - 22);
    ctx.fillStyle = "#fff";
    ctx.font = "16px 'Share Tech Mono', monospace";
    ctx.fillText(`${g.score} paquet${g.score > 1 ? "s" : ""} sauvé${g.score > 1 ? "s" : ""} · Espace ou clic pour rejouer`, W / 2, H / 2 + 18);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  step(dt);
  draw();
  raf = requestAnimationFrame(frame);
}

// Entrées : flèches / Q D / A D, souris, doigt.
const DIRS = { arrowleft: "left", q: "left", a: "left", arrowright: "right", d: "right" };
canvas.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === " " || k === "enter") { e.preventDefault(); if (!game || game.over) start(); return; }
  if (DIRS[k]) { keys.add(DIRS[k]); e.preventDefault(); }
});
canvas.addEventListener("keyup", (e) => { const d = DIRS[e.key.toLowerCase()]; if (d) keys.delete(d); });
canvas.addEventListener("blur", () => keys.clear());
const toCanvasX = (clientX) => { const r = canvas.getBoundingClientRect(); return ((clientX - r.left) / r.width) * W; };
canvas.addEventListener("pointerdown", (e) => { if (!game || game.over) start(); else game.x = toCanvasX(e.clientX); });
canvas.addEventListener("pointermove", (e) => { if (game && !game.over) game.x = toCanvasX(e.clientX); });

// Le jeu ne tourne que quand on le voit (économise la batterie).
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  else { cancelAnimationFrame(raf); raf = 0; }
}).observe(canvas);
