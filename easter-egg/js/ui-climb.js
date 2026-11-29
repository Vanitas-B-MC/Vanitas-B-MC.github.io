// js/ui-climb.js — interface d'« Ascension » (moteur dans climb.js, salles dans climb-levels.js).
//
// Boucle à pas fixe (60 images/s) et dessin en pixel art au canvas (320 × 184, agrandi sans flou).
// Commandes : clavier (flèches ; Espace/C saut ; X/Maj dash ; Z/V s'agripper), manette, boutons tactiles.
// Mode Assistance (comme dans Celeste) : dash infini, endurance infinie, invincibilité, jeu ralenti.

import * as E from "./climb.js";
import { CHAPTERS, berryCount } from "./climb-levels.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const SCALE = 3;
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${String(Math.floor((s % 1) * 10))}`;

export function createClimbUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let game = null;              // partie en cours (moteur)
  let chIdx = 0;
  let screen = "menu";          // menu · play · end
  let deathT = 0;               // animation de mort
  let fade = 0;                 // fondu entre deux salles
  let shake = 0;
  let particles = [];
  let trail = [];
  let flash = 0;                // cheveux blancs quand le dash se recharge
  let squash = 1;
  let endInfo = null;
  let assist = { infiniteDash: false, infiniteStamina: false, invincible: false, slow: false };
  let assistUsed = false;
  const keys = new Set();
  const touch = { x: 0, y: 0, jump: false, dash: false, grab: false };

  const sv = () => wallet.data.climb;
  const save = () => wallet.saveClimb();
  const chapter = () => CHAPTERS[chIdx];

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "cl-canvas", "aria-label": "Ascension : écran de jeu", tabindex: "0" });
  canvas.width = E.W * SCALE; canvas.height = E.H * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const hudEl = h("div", { class: "cl-hud chamfer" });
  const hintEl = h("p", { class: "cl-hint", "aria-live": "polite" });
  const panelEl = h("div", { class: "cl-panel" });

  const tbtn = (label, key, cls = "") => {
    const b = h("button", { class: `cl-tbtn ${cls}`, type: "button", "aria-label": label }, label);
    const on = (v) => (e) => { e.preventDefault(); if (key === "left") touch.x = v ? -1 : touch.x === -1 ? 0 : touch.x; else if (key === "right") touch.x = v ? 1 : touch.x === 1 ? 0 : touch.x; else if (key === "up") touch.y = v ? -1 : touch.y === -1 ? 0 : touch.y; else if (key === "down") touch.y = v ? 1 : touch.y === 1 ? 0 : touch.y; else touch[key] = v; b.classList.toggle("is-on", v); };
    b.addEventListener("pointerdown", on(true));
    b.addEventListener("pointerup", on(false));
    b.addEventListener("pointercancel", on(false));
    b.addEventListener("pointerleave", on(false));
    return b;
  };
  const touchEl = h("div", { class: "cl-touch" },
    h("div", { class: "cl-pad" }, tbtn("▲", "up", "is-up"), tbtn("◀", "left", "is-left"), tbtn("▶", "right", "is-right"), tbtn("▼", "down", "is-down")),
    h("div", { class: "cl-acts" }, tbtn("Agripper", "grab"), tbtn("Dash", "dash"), tbtn("Saut", "jump", "is-jump")));

  const stage = h("div", { class: "cl-stage chamfer" }, canvas);
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Un platformer façon Celeste : grimpe la tour Kagemori en 3 chapitres. ",
      "Flèches (ou Q et D) pour bouger · ↑, Espace ou C pour sauter · X ou Maj pour dasher (8 directions) · Z ou V (maintenu) pour t'agripper aux murs (↑ ↓ pour grimper). Manette et écran tactile acceptés."),
    hudEl, stage, hintEl, touchEl, panelEl);

  /* ---------- Entrées ---------- */

  const KEYMAP = {
    arrowleft: "left", q: "left", arrowright: "right", d: "right", arrowup: "up", arrowdown: "down",
    " ": "jump", c: "jump", k: "jump", x: "dash", shift: "dash", j: "dash", z: "grab", v: "grab", w: "grab", l: "grab"
  };
  document.addEventListener("keydown", (e) => {
    if (!active || screen !== "play" || e.target.closest?.("input, textarea, select")) return;
    const k = KEYMAP[e.key.toLowerCase()];
    if (!k) { if (e.key === "Escape" || e.key.toLowerCase() === "p") togglePause(); return; }
    e.preventDefault();
    keys.add(k);
  });
  document.addEventListener("keyup", (e) => { const k = KEYMAP[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => keys.clear());

  function readInput() {
    let x = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0) + touch.x;
    let y = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0) + touch.y;
    let dash = keys.has("dash") || touch.dash;
    let grab = keys.has("grab") || touch.grab;
    // ↑ fait aussi sauter (réglable). Pas quand on s'agrippe : là, ↑ sert à grimper.
    let jump = keys.has("jump") || touch.jump || (sv().upJump !== false && keys.has("up") && !grab);
    const pad = navigator.getGamepads?.().find((p) => p);
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.abs(ax) > 0.4) x += Math.sign(ax);
      if (Math.abs(ay) > 0.5) y += Math.sign(ay);
      const b = (i) => pad.buttons[i]?.pressed;
      if (b(14)) x -= 1; if (b(15)) x += 1; if (b(12)) y -= 1; if (b(13)) y += 1;
      jump = jump || b(0) || b(3);
      dash = dash || b(1) || b(2);
      grab = grab || b(4) || b(5) || b(6) || b(7);
    }
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), jump, dash, grab };
  }

  let paused = false;
  function togglePause() { paused = !paused; renderPanel(); }

  /* ---------- Partie ---------- */

  function startChapter(i, resume = null) {
    chIdx = i;
    game = E.newGame(chapter().rooms, { start: resume?.room || 0, assist });
    if (resume) { game.time = resume.time || 0; game.deaths = resume.deaths || 0; game.berries = [...(resume.berries || [])]; }
    assistUsed = !!resume?.assisted || Object.values(assist).some(Boolean);
    screen = "play";
    paused = false;
    deathT = 0; fade = 1; particles = []; trail = [];
    keys.clear();
    sv().run = { ch: chapter().id, room: game.roomIdx, time: game.time, deaths: game.deaths, berries: game.berries, assisted: assistUsed };
    save();
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function onEvents(evs) {
    const p = game.p;
    for (const e of evs) {
      if (e === "dash") { burst(p.x + 4, p.y + 6, 10, "#ffffff", 60); shake = Math.max(shake, 0.06); }
      else if (e === "jump" || e === "walljump") { dust(p.x + 4, p.y + 11); squash = 0.7; }
      else if (e === "refill") flash = 0.15;
      else if (e === "spring") { burst(p.x + 4, p.y + 11, 8, "#fcee0a", 50); squash = 0.6; }
      else if (e === "crystal") { burst(p.x + 4, p.y + 6, 14, "#5dffb0", 70); flash = 0.2; }
      else if (e === "berry") { burst(p.x + 4, p.y + 4, 16, "#ff5fae", 60); hintEl.textContent = "Fraise récoltée !"; }
      else if (e === "death") { deathT = 0.55; shake = 0.25; burst(p.x + 4, p.y + 5, 24, chapter().color, 110); }
      else if (e === "room") { fade = 1; trail = []; particles = []; saveRun(); renderHud(); hintEl.textContent = chapter().rooms[game.roomIdx].hint; }
      else if (e === "flag") finish();
    }
  }

  function saveRun() {
    const r = sv().run;
    if (!r) return;
    r.room = game.roomIdx; r.time = game.time; r.deaths = game.deaths; r.berries = [...game.berries]; r.assisted = assistUsed;
    save();
  }

  function finish() {
    const st = sv();
    const ch = chapter();
    const rec = st.ch[ch.id] || (st.ch[ch.id] = { done: false, bestTime: 0, bestDeaths: 0, berries: [] });
    const first = !rec.done;
    const newBerries = game.berries.filter((b) => !rec.berries.includes(b));
    rec.berries.push(...newBerries);
    const total = berryCount(ch);
    const allNow = rec.berries.length >= total && newBerries.length > 0;
    let credits = 0;
    let blue = 0;
    if (!assistUsed) {
      if (!rec.bestTime || game.time < rec.bestTime) rec.bestTime = game.time;
      if (!rec.done || game.deaths < rec.bestDeaths) rec.bestDeaths = game.deaths;
      credits = (first ? ch.reward.credits : Math.round(ch.reward.credits / 5)) + wealthBonus(wallet.credits, first ? 0.01 : 0.002);
      blue = (first ? ch.reward.blue : 0) + (allNow ? 2 : 0);
    }
    rec.done = true;
    st.unlocked = Math.max(st.unlocked, Math.min(CHAPTERS.length, chIdx + 2));
    st.deaths += game.deaths;
    st.run = null;
    endInfo = { name: ch.name, time: game.time, deaths: game.deaths, berries: game.berries.length, total, credits, blue, first, assisted: assistUsed, allNow };
    if (credits) wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    save();
    screen = "end";
    renderPanel();
  }

  /* ---------- Particules ---------- */

  function burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const v = speed * (0.4 + Math.random() * 0.6);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.3, color });
    }
  }
  function dust(x, y) { for (let i = 0; i < 5; i++) particles.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 20, life: 0.3, color: "#c9c3d8" }); }

  /* ---------- Dessin ---------- */

  const R = (x, y, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, hh); };
  const BUILDINGS = Array.from({ length: 22 }, (_, i) => ({ x: i * 17 - 10, w: 12 + ((i * 7) % 9), h: 40 + ((i * 37) % 90), seed: i }));

  function drawBackground(t) {
    const ch = chapter();
    const g = ctx.createLinearGradient(0, 0, 0, E.H);
    g.addColorStop(0, ch.sky[0]); g.addColorStop(1, ch.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, E.H);
    if (chIdx === 2) {
      for (let i = 0; i < 40; i++) R((i * 53) % E.W, (i * 29) % 90, 1, 1, i % 3 ? "#c9c3ff" : "#fcee0a");
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < 5; i++) { ctx.fillStyle = "#b9a6ff"; ctx.beginPath(); ctx.ellipse(((i * 90 + t * 6) % (E.W + 120)) - 60, 150 + (i % 2) * 12, 50, 8, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    // immeubles (parallaxe légère selon la salle), atténués pour bien lire le décor jouable
    ctx.globalAlpha = 0.5;
    const off = (game?.roomIdx || 0) * 23;
    for (const b of BUILDINGS) {
      const x = ((b.x - off) % (E.W + 40) + E.W + 40) % (E.W + 40) - 20;
      const top = E.H - b.h * (chIdx === 2 ? 0.45 : chIdx === 1 ? 0.8 : 1);
      R(x, top, b.w, E.H - top, chIdx === 1 ? "#0a1622" : "#140a1e");
      for (let wy = top + 4; wy < E.H; wy += 6) for (let wx = x + 2; wx < x + b.w - 2; wx += 4) {
        if (((wx * 13 + wy * 7 + b.seed) % 11) < 2) R(wx, wy, 1, 2, ((wx + wy) % 3) ? ch.color : "#fcee0a");
      }
    }
    ctx.globalAlpha = 1;
    // pluie (chapitres 1 et 2)
    if (chIdx < 2) {
      ctx.strokeStyle = "rgba(160,190,255,.22)"; ctx.lineWidth = 1;
      for (let i = 0; i < 50; i++) { const x = (i * 37 + t * 40) % E.W; const y = (i * 61 + t * 260) % E.H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 6); ctx.stroke(); }
    }
  }

  function drawTiles(t) {
    const room = game.room;
    const col = chapter().color;
    const solid = (x, y) => x < 0 || x >= E.COLS || y < 0 || y >= E.ROWS ? false : room.grid[y][x] === 1;
    for (let y = 0; y < E.ROWS; y++) for (let x = 0; x < E.COLS; x++) {
      if (room.grid[y][x] !== 1) continue;
      const px = x * 8;
      const py = y * 8;
      R(px, py, 8, 8, "#2a2142");
      if (((x * 7 + y * 3) % 5) === 0) R(px + 2, py + 3, 2, 1, "#3a2f5a");
      if (((x * 5 + y * 11) % 7) === 0) R(px + 5, py + 6, 1, 1, "#3a2f5a");
      if (!solid(x, y - 1)) { R(px, py, 8, 1, col); R(px, py + 1, 8, 1, "rgba(255,255,255,.18)"); }
      if (!solid(x, y + 1)) R(px, py + 7, 8, 1, "#5a4a86");
      if (!solid(x - 1, y)) R(px, py, 1, 8, "#5a4a86");
      if (!solid(x + 1, y)) R(px + 7, py, 1, 8, "#5a4a86");
    }
    // blocs friables
    for (const c of room.crumbles) {
      const px = c.tx * 8 + (c.state === "shake" ? Math.round(Math.sin(t * 80) * 1) : 0);
      const py = c.ty * 8;
      if (c.state === "gone") { ctx.strokeStyle = "rgba(255,180,90,.25)"; ctx.strokeRect(px + 0.5, py + 0.5, 7, 7); continue; }
      R(px, py, 8, 8, "#3a2614"); R(px, py, 8, 1, "#ffb347");
      R(px + 2, py + 2, 1, 3, "#1a1008"); R(px + 3, py + 4, 2, 1, "#1a1008"); R(px + 5, py + 5, 1, 2, "#1a1008");
    }
    // pics
    for (const s of room.spikes) {
      ctx.fillStyle = "#f0e6ff";
      const tx = Math.floor(s.x / 8) * 8;
      const ty = Math.floor(s.y / 8) * 8;
      ctx.beginPath();
      if (s.dir === "up") for (let k = 0; k < 2; k++) { ctx.moveTo(tx + k * 4, ty + 8); ctx.lineTo(tx + k * 4 + 2, ty + 4); ctx.lineTo(tx + k * 4 + 4, ty + 8); }
      else if (s.dir === "down") for (let k = 0; k < 2; k++) { ctx.moveTo(tx + k * 4, ty); ctx.lineTo(tx + k * 4 + 2, ty + 4); ctx.lineTo(tx + k * 4 + 4, ty); }
      else if (s.dir === "right") for (let k = 0; k < 2; k++) { ctx.moveTo(tx, ty + k * 4); ctx.lineTo(tx + 4, ty + k * 4 + 2); ctx.lineTo(tx, ty + k * 4 + 4); }
      else for (let k = 0; k < 2; k++) { ctx.moveTo(tx + 8, ty + k * 4); ctx.lineTo(tx + 4, ty + k * 4 + 2); ctx.lineTo(tx + 8, ty + k * 4 + 4); }
      ctx.fill();
    }
    // ressorts
    for (const s of room.springs) {
      const c = s.t > 0;
      R(s.x, s.y + 1, 8, 2, "#8a8aa0");
      R(s.x + 1, s.y - (c ? 0 : 2), 6, 1, "#fcee0a");
      if (!c) { R(s.x + 2, s.y - 1, 1, 1, "#b0b0c0"); R(s.x + 5, s.y, 1, 1, "#b0b0c0"); }
    }
    // cristaux
    for (const c of room.crystals) {
      const by = c.y + Math.round(Math.sin(t * 3 + c.x) * 1);
      if (c.t > 0) { ctx.strokeStyle = "rgba(93,255,176,.35)"; ctx.beginPath(); ctx.moveTo(c.x + 3, by - 1); ctx.lineTo(c.x + 7, by + 3); ctx.lineTo(c.x + 3, by + 7); ctx.lineTo(c.x - 1, by + 3); ctx.closePath(); ctx.stroke(); continue; }
      ctx.save(); ctx.shadowColor = "#5dffb0"; ctx.shadowBlur = 6; ctx.fillStyle = "#5dffb0";
      ctx.beginPath(); ctx.moveTo(c.x + 3, by - 1); ctx.lineTo(c.x + 7, by + 3); ctx.lineTo(c.x + 3, by + 7); ctx.lineTo(c.x - 1, by + 3); ctx.closePath(); ctx.fill(); ctx.restore();
      R(c.x + 2, by + 1, 1, 2, "#e8fff4");
    }
    // fraises
    const rec = sv().ch[chapter().id];
    for (const b of room.berries) {
      if (b.got) continue;
      const known = rec?.berries.includes(`${game.roomIdx}:${b.id}`);
      const by = b.y + Math.round(Math.sin(t * 2.5 + b.x) * 1.5);
      R(b.x + 1, by + 1, 4, 5, known ? "#5a6aff" : "#ff2a6d"); R(b.x, by + 2, 6, 3, known ? "#5a6aff" : "#ff2a6d");
      R(b.x + 1, by, 4, 1, "#5dffb0"); R(b.x + 2, by + 2, 1, 1, "#ffe0ea"); R(b.x + 4, by + 4, 1, 1, "#ffe0ea");
    }
    // drapeau
    for (const f of room.flags) {
      R(f.x + 1, f.y, 1, 16, "#e2e8f0");
      const wave = Math.round(Math.sin(t * 6));
      ctx.fillStyle = chapter().color;
      ctx.beginPath(); ctx.moveTo(f.x + 2, f.y); ctx.lineTo(f.x + 10, f.y + 2 + wave); ctx.lineTo(f.x + 2, f.y + 6); ctx.fill();
    }
  }

  function drawPlayer() {
    const p = game.p;
    if (deathT > 0) return;
    const hair = flash > 0 ? "#ffffff" : p.dashes > 0 ? "#ff2a6d" : "#00f0ff";
    for (const tr of trail) { ctx.globalAlpha = tr.a; R(tr.x, tr.y, 8, 11, tr.c); }
    ctx.globalAlpha = 1;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const sy = Math.max(0.7, Math.min(1.25, squash));
    const hh = Math.round(11 * sy);
    const top = y + 11 - hh;
    const tired = p.stamina < E.CONST.tired && p.state === "climb" && Math.floor(performance.now() / 100) % 2;
    const f = p.facing;
    // cheveux (montrent le dash disponible), tête, veste, jambes
    R(x + (f > 0 ? 0 : 2), top, 6, 3, hair); R(x + (f > 0 ? -1 : 6), top + 1, 3, 3, hair);
    R(x + 1, top + 2, 6, 3, tired ? "#ff8080" : "#f0c8a8");
    R(x, top + 5, 8, 1, "#14101e");
    R(x + (f > 0 ? 5 : 2), top + 3, 1, 1, "#14101e");
    R(x + 1, top + 5, 6, Math.max(2, hh - 8), "#fcee0a");
    R(x + (f > 0 ? 1 : 5), top + 5, 2, Math.max(2, hh - 8), "#b8a800");
    R(x + 1, y + 9, 2, 2, "#2a2440"); R(x + 5, y + 9, 2, 2, "#2a2440");
  }

  function draw(t) {
    ctx.save();
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (shake > 0 && !prefersReducedMotion()) ctx.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3));
    if (!game) { drawBackground(t); ctx.restore(); return; }
    drawBackground(t);
    drawTiles(t);
    drawPlayer();
    for (const pt of particles) { ctx.globalAlpha = Math.max(0, pt.life * 2); R(pt.x, pt.y, 1, 1, pt.color); }
    ctx.globalAlpha = 1;
    // endurance basse : petite jauge
    const p = game.p;
    if (p.state === "climb" || p.stamina < E.CONST.stamina) {
      const w = Math.round((p.stamina / E.CONST.stamina) * 10);
      R(p.x - 1, p.y - 4, 10, 2, "#14101e"); R(p.x - 1, p.y - 4, w, 2, p.stamina < E.CONST.tired ? "#ff2a6d" : "#5dffb0");
    }
    if (fade > 0) { ctx.globalAlpha = fade; R(0, 0, E.W, E.H, "#07060d"); ctx.globalAlpha = 1; }
    if (paused) {
      ctx.globalAlpha = 0.6; R(0, 0, E.W, E.H, "#07060d"); ctx.globalAlpha = 1;
      ctx.fillStyle = "#fcee0a"; ctx.font = "16px 'Share Tech Mono', monospace"; ctx.textAlign = "center"; ctx.fillText("PAUSE", E.W / 2, E.H / 2);
    }
    ctx.restore();
  }

  /* ---------- Boucle ---------- */

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (screen === "play" && game && !paused) {
      const speed = assist.slow ? 0.7 : 1;
      if (deathT > 0) {
        deathT -= dt;
        if (deathT <= 0) { E.respawn(game); fade = 0.6; renderHud(); }
      } else {
        acc += dt * speed;
        let n = 0;
        while (acc >= E.DT && n < 5) {
          acc -= E.DT; n++;
          const evs = E.update(game, readInput());
          if (evs.length) onEvents(evs);
          if (screen !== "play" || deathT > 0) { acc = 0; break; }
          const p = game.p;
          if (p.state === "dash") trail.push({ x: p.x, y: p.y, a: 0.5, c: p.dashes > 0 ? "#ff2a6d" : "#00f0ff" });
        }
      }
      for (const tr of trail) tr.a -= dt * 2.5;
      trail = trail.filter((tr) => tr.a > 0);
      for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 120 * dt; pt.life -= dt; }
      particles = particles.filter((pt) => pt.life > 0);
      fade = Math.max(0, fade - dt * 3);
      shake = Math.max(0, shake - dt);
      flash = Math.max(0, flash - dt);
      squash += (1 - squash) * Math.min(1, dt * 12);
      if (Math.floor(now / 250) !== Math.floor((now - dt * 1000) / 250)) renderHud();
    }
    draw(now / 1000);
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Panneaux ---------- */

  function renderHud() {
    if (!game || screen !== "play") { hudEl.replaceChildren(h("p", {}, "Choisis un chapitre.")); return; }
    const ch = chapter();
    hudEl.replaceChildren(
      h("p", {}, h("strong", { style: `color:${ch.color}` }, ch.name)),
      h("p", {}, "Salle ", h("strong", {}, `${game.roomIdx + 1} / ${ch.rooms.length}`), ` · ${ch.rooms[game.roomIdx].name}`),
      h("p", {}, "Morts ", h("strong", {}, fmt(game.deaths))),
      h("p", {}, "Fraises ", h("strong", {}, `${game.berries.length} / ${berryCount(ch)}`)),
      h("p", {}, "Temps ", h("strong", {}, fmtTime(game.time))),
      assistUsed ? h("p", { class: "cl-assist-tag" }, "Assistance") : "");
  }

  function assistBox() {
    const opt = (k, label) => h("label", { class: "cl-check" },
      h("input", { type: "checkbox", checked: assist[k], onchange: (e) => { assist[k] = e.target.checked; if (game) { game.assist = assist; if (e.target.checked) { assistUsed = true; saveRun(); } } renderHud(); } }),
      h("span", {}, label));
    const upOpt = h("label", { class: "cl-check" },
      h("input", { type: "checkbox", checked: sv().upJump !== false, onchange: (e) => { sv().upJump = e.target.checked; save(); } }),
      h("span", {}, "Sauter aussi avec la flèche ↑ (sinon : Espace ou C)"));
    return h("div", { class: "cl-settings" }, h("div", { class: "cl-assistbox" }, h("p", { class: "cl-note" }, "Commandes"), upOpt), h("details", { class: "cl-assistbox" },
      h("summary", {}, "Mode Assistance"),
      h("p", { class: "cl-note" }, "Comme dans Celeste : pour profiter du jeu à ton rythme. Un chapitre fini avec l'assistance ne rapporte pas de récompense."),
      opt("infiniteDash", "Dash infini"), opt("infiniteStamina", "Endurance infinie"), opt("invincible", "Invincible"), opt("slow", "Jeu ralenti (70 %)")));
  }

  function renderPanel() {
    const st = sv();
    renderHud();
    if (screen === "play") {
      hintEl.textContent = chapter().rooms[game.roomIdx].hint;
      panelEl.replaceChildren(h("div", { class: "cl-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: togglePause }, paused ? "Reprendre" : "Pause (Échap)"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { E.respawn(game); fade = 0.6; canvas.focus({ preventScroll: true }); } }, "Recommencer la salle"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { saveRun(); screen = "menu"; game = null; renderPanel(); } }, "Quitter (sauvegardé)")),
        assistBox());
      return;
    }
    hintEl.textContent = "";
    const kids = [];
    if (screen === "end" && endInfo) {
      const e = endInfo;
      kids.push(h("div", { class: "cl-end chamfer" },
        h("h3", { class: "subhead" }, `${e.name} : terminé !`),
        h("p", {}, `Temps ${fmtTime(e.time)} · ${fmt(e.deaths)} mort${e.deaths > 1 ? "s" : ""} · fraises ${e.berries} / ${e.total}`),
        e.assisted ? h("p", { class: "cl-note" }, "Terminé avec l'assistance : pas de récompense cette fois.") : h("p", {}, `+${fmtShort(e.credits)} crédits${e.blue ? ` · +${e.blue} ●` : ""}${e.allNow ? " (toutes les fraises !)" : ""}`)));
    }
    const resume = st.run ? CHAPTERS.findIndex((c) => c.id === st.run.ch) : -1;
    if (resume >= 0) kids.push(h("div", { class: "cl-resume chamfer" },
      h("p", {}, `Partie en cours : ${CHAPTERS[resume].name}, salle ${st.run.room + 1}.`),
      h("button", { class: "button button-primary", type: "button", onclick: () => startChapter(resume, st.run) }, "Continuer")));
    kids.push(h("div", { class: "cl-chapters" }, CHAPTERS.map((c, i) => {
      const rec = st.ch[c.id];
      const open = i < st.unlocked;
      return h("div", { class: `cl-chapter chamfer${open ? "" : " is-locked"}`, style: `--cc:${c.color}` },
        h("span", { class: "cl-chnum" }, `Chapitre ${i + 1}`), h("strong", {}, c.name), h("p", {}, c.text),
        h("p", { class: "cl-note" }, rec?.done
          ? `✓ Record : ${fmtTime(rec.bestTime || 0)} · ${rec.bestDeaths} morts · fraises ${rec.berries.length} / ${berryCount(c)}`
          : open ? `Récompense : ${fmtShort(c.reward.credits)} ¤ + ${c.reward.blue} ● (et 2 ● pour toutes les fraises)` : "🔒 Termine le chapitre précédent"),
        h("button", { class: "button button-primary", type: "button", disabled: !open, onclick: () => { if (st.run && !window.confirm("Commencer ce chapitre efface la partie en cours. Continuer ?")) return; startChapter(i); } }, rec?.done ? "Rejouer" : "Jouer"));
    })));
    kids.push(assistBox());
    kids.push(h("p", { class: "cl-note" }, `Morts au total : ${fmt(st.deaths)}`));
    panelEl.replaceChildren(...kids);
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; acc = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      keys.clear();
      if (game && screen === "play") saveRun();
    }
  };
}
