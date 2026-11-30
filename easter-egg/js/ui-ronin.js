// js/ui-ronin.js — interface de « Ronin Néon » (la logique est dans ronin.js).
// Vue de dessus, caméra qui suit le joueur et glisse vers la souris, léger roulis façon Hotline Miami.
// Le décor de l'étage est dessiné une fois dans un canvas hors écran (redessiné quand une vitre casse).
// Commandes : ZQSD / WASD / flèches pour bouger, souris pour viser, clic gauche pour frapper ou tirer,
// clic droit, E ou Espace pour ramasser / lancer une arme, R pour recommencer l'étage.

import * as R from "./ronin.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const ZOOM = 1.6;              // la caméra est rapprochée, comme dans Hotline Miami

export function createRoninUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let g = null;
  let screen = "menu";           // menu · play · dead · done
  let diff = "normal";
  let levelIdx = 0;
  let result = null;
  let levelCanvas = null;
  let shake = 0;
  let deadT = 0;
  const mouse = { x: W / 2, y: H / 2, left: false, right: false };
  const keys = new Set();
  let cam = { x: 0, y: 0, rot: 0 };

  const sv = () => wallet.data.ronin;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "rn-canvas", tabindex: "0", "aria-label": "Ronin Néon : écran de jeu" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const stage = h("div", { class: "rn-stage chamfer" }, canvas);
  const panelEl = h("div", { class: "rn-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Action en vue de dessus façon Hotline Miami. Un seul coup tue, toi compris : nettoie l'étage puis rejoins la sortie (X). ",
      "ZQSD (ou WASD, ou flèches) pour bouger · souris pour viser · clic gauche : katana ou tir · clic droit, E ou Espace : ramasser / lancer une arme (une arme lancée assomme, achève au katana) · R : recommencer. ",
      "Les tirs font du bruit et attirent les gardes ; le katana est silencieux. Se joue au clavier et à la souris."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

  const KEYS = { z: "up", w: "up", arrowup: "up", s: "down", arrowdown: "down", q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right", e: "use", " ": "use" };
  document.addEventListener("keydown", (e) => {
    if (!active || screen === "menu" || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (k === "r") { e.preventDefault(); if (screen !== "done") restart(); return; }
    if (KEYS[k] && screen === "play") { keys.add(KEYS[k]); e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => { keys.clear(); mouse.left = mouse.right = false; });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    // en plein écran le canvas garde son rapport 16/9, centré
    const scale = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
    mouse.x = (e.clientX - r.left - ox) / scale;
    mouse.y = (e.clientY - r.top - oy) / scale;
  }
  canvas.addEventListener("pointermove", toCanvas);
  canvas.addEventListener("pointerdown", (e) => {
    toCanvas(e);
    canvas.focus({ preventScroll: true });
    if (screen === "dead") { if (deadT > 0.4) restart(); return; }
    if (e.button === 2) mouse.right = true; else mouse.left = true;
    e.preventDefault();
  });
  window.addEventListener("pointerup", (e) => { if (e.button === 2) mouse.right = false; else mouse.left = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // écran → monde (en tenant compte du roulis de la caméra)
  function screenToWorld(sx, sy) {
    const dx = (sx - W / 2) / ZOOM, dy = (sy - H / 2) / ZOOM;
    const c = Math.cos(-cam.rot), s = Math.sin(-cam.rot);
    return { x: cam.x + dx * c - dy * s, y: cam.y + dx * s + dy * c };
  }

  function input() {
    const aim = screenToWorld(mouse.x, mouse.y);
    return {
      up: keys.has("up"), down: keys.has("down"), left: keys.has("left"), right: keys.has("right"),
      aimX: aim.x, aimY: aim.y, attack: mouse.left, use: mouse.right || keys.has("use"),
    };
  }

  /* ---------- Décor de l'étage (pré-rendu) ---------- */

  function buildLevelCanvas() {
    const lv = g.lv;
    const L = R.LEVELS[g.level];
    const c = levelCanvas && levelCanvas.width === lv.w * R.TS ? levelCanvas : document.createElement("canvas");
    c.width = lv.w * R.TS; c.height = lv.h * R.TS;
    const x = c.getContext("2d");
    x.clearRect(0, 0, c.width, c.height);
    const T = R.TS;
    const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h ? 3 : lv.tiles[ty * lv.w + tx]);
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      const t = at(tx, ty);
      if (t === 0 || t === 2) {
        x.fillStyle = L.floor[(tx + ty) & 1];
        x.fillRect(tx * T, ty * T, T, T);
        x.fillStyle = "rgba(255,255,255,.025)";
        x.fillRect(tx * T, ty * T, T, 1);
        x.fillRect(tx * T, ty * T, 1, T);
      }
    }
    // murs : bloc sombre + liseré néon sur les faces qui touchent le sol
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      const t = at(tx, ty);
      if (t !== 1) continue;
      x.fillStyle = "#0a0912";
      x.fillRect(tx * T, ty * T, T, T);
      x.fillStyle = "#14121f";
      x.fillRect(tx * T + 3, ty * T + 3, T - 6, T - 6);
    }
    x.strokeStyle = L.wall;
    x.lineWidth = 2;
    x.shadowColor = L.wall;
    x.shadowBlur = 8;
    x.beginPath();
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (at(tx, ty) !== 1) continue;
      const open = (a) => a === 0 || a === 2;
      if (open(at(tx, ty - 1))) { x.moveTo(tx * T, ty * T + 1); x.lineTo(tx * T + T, ty * T + 1); }
      if (open(at(tx, ty + 1))) { x.moveTo(tx * T, ty * T + T - 1); x.lineTo(tx * T + T, ty * T + T - 1); }
      if (open(at(tx - 1, ty))) { x.moveTo(tx * T + 1, ty * T); x.lineTo(tx * T + 1, ty * T + T); }
      if (open(at(tx + 1, ty))) { x.moveTo(tx * T + T - 1, ty * T); x.lineTo(tx * T + T - 1, ty * T + T); }
    }
    x.stroke();
    x.shadowBlur = 0;
    // vitres
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (at(tx, ty) !== 2) continue;
      x.fillStyle = "rgba(120,230,255,.22)";
      x.fillRect(tx * T + 2, ty * T + 2, T - 4, T - 4);
      x.strokeStyle = "rgba(160,240,255,.8)";
      x.lineWidth = 1;
      x.strokeRect(tx * T + 2.5, ty * T + 2.5, T - 5, T - 5);
      x.beginPath(); x.moveTo(tx * T + 8, ty * T + 24); x.lineTo(tx * T + 22, ty * T + 8); x.stroke();
    }
    levelCanvas = c;
    g.tilesDirty = false;
  }

  /* ---------- Dessin ---------- */

  const BLOOD = ["#ff2a6d", "#ff5c8a"];

  function drawWeaponShape(id, len = 1) {
    ctx.fillStyle = "#222";
    ctx.strokeStyle = "#9aa";
    ctx.lineWidth = 1;
    if (id === "pistol") { ctx.fillRect(4, -2, 10 * len, 4); ctx.strokeRect(4, -2, 10 * len, 4); }
    else if (id === "shotgun") { ctx.fillStyle = "#3a2a1a"; ctx.fillRect(0, -2.5, 20 * len, 5); ctx.fillStyle = "#666"; ctx.fillRect(12, -1.5, 10 * len, 3); }
    else if (id === "smg") { ctx.fillRect(2, -3, 15 * len, 6); ctx.fillStyle = "#555"; ctx.fillRect(8, 3, 3, 5); }
  }

  function drawPerson(x, y, ang, look, opt = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const sc = opt.scale || 1;
    ctx.scale(sc, sc);
    // ombre
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(2, 3, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
    // jambes qui bougent
    if (opt.step !== undefined) {
      const s = Math.sin(opt.step * 14) * 5;
      ctx.fillStyle = look.legs;
      ctx.fillRect(-4 + s, -7, 7, 5);
      ctx.fillRect(-4 - s, 2, 7, 5);
    }
    // arme
    if (opt.weapon) drawWeaponShape(opt.weapon);
    // épaules
    ctx.fillStyle = look.body;
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
    if (look.trim) { ctx.strokeStyle = look.trim; ctx.lineWidth = 2; ctx.stroke(); }
    // bras tendus vers l'avant
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(7, opt.weapon ? -2 : -9, 2.6, 0, Math.PI * 2); ctx.arc(7, opt.weapon ? 2 : 9, 2.6, 0, Math.PI * 2); ctx.fill();
    // tête
    ctx.fillStyle = look.head;
    ctx.beginPath(); ctx.arc(1, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    if (look.visor) { ctx.fillStyle = look.visor; ctx.fillRect(3, -4, 3, 8); }
    // katana (joueur sans arme à feu)
    if (opt.katana) {
      ctx.strokeStyle = "#e8f6ff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(8, 9); ctx.lineTo(26, 14); ctx.stroke();
    }
    ctx.restore();
  }

  const LOOKS = {
    player: { body: "#fcee0a", trim: "#ff2a6d", head: "#ff2a6d", skin: "#f0c8a0", legs: "#222", visor: "#00f0ff" },
    k: { body: "#e8e6f0", trim: "#555", head: "#2a2a2a", skin: "#d9b08c", legs: "#333" },
    p: { body: "#e8e6f0", trim: "#555", head: "#2a2a2a", skin: "#d9b08c", legs: "#333" },
    f: { body: "#c9d2e0", trim: "#456", head: "#3a2a1a", skin: "#c69a74", legs: "#333" },
    m: { body: "#d8d0e8", trim: "#635", head: "#111", skin: "#d9b08c", legs: "#333", visor: "#ff2a6d" },
    b: { body: "#1a1a1a", trim: "#fcee0a", head: "#0d0d0d", skin: "#8a6a50", legs: "#111", visor: "#fcee0a" },
  };

  function drawDog(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.ang);
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(2, 3, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a4f5c";
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6a7080";
    ctx.beginPath(); ctx.ellipse(12, 0, 5.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff2a6d";
    ctx.fillRect(14, -3, 2, 2); ctx.fillRect(14, 1, 2, 2);
    ctx.restore();
  }

  function drawBody(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.deadAng);
    ctx.globalAlpha = 0.9;
    if (e.type === "c") {
      ctx.fillStyle = "#2e313a";
      ctx.beginPath(); ctx.ellipse(4, 0, 14, 6, 0.3, 0, Math.PI * 2); ctx.fill();
    } else {
      const L = LOOKS[e.type] || LOOKS.k;
      ctx.fillStyle = L.body;
      ctx.beginPath(); ctx.ellipse(6, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = L.head;
      ctx.beginPath(); ctx.arc(20, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = L.legs;
      ctx.fillRect(-12, -7, 9, 5); ctx.fillRect(-12, 2, 9, 5);
    }
    ctx.restore();
  }

  function render() {
    const p = g.p;
    if (g.tilesDirty || !levelCanvas) buildLevelCanvas();
    // caméra : entre le joueur et la souris
    const aim = screenToWorld(mouse.x, mouse.y);
    const tx = p.x + (aim.x - p.x) * 0.35;
    const ty = p.y + (aim.y - p.y) * 0.35;
    cam.x += (tx - cam.x) * 0.15;
    cam.y += (ty - cam.y) * 0.15;
    cam.rot = prefersReducedMotion() ? 0 : Math.sin(g.t * 0.5) * 0.025;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // fond qui pulse lentement, façon néon
    const pulse = prefersReducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(g.t * 1.3);
    ctx.fillStyle = `hsl(${280 + pulse * 40}, 60%, ${5 + pulse * 3}%)`;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake);
    ctx.rotate(cam.rot);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cam.x, -cam.y);

    ctx.drawImage(levelCanvas, 0, 0);

    // taches de « sang » néon
    for (const d of g.decals) {
      ctx.fillStyle = BLOOD[d.c];
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // sortie
    if (g.cleared) {
      const a = 0.5 + 0.5 * Math.sin(g.t * 6);
      ctx.strokeStyle = `rgba(93,255,176,${0.5 + a * 0.5})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(g.lv.exit.x - 14, g.lv.exit.y - 14, 28, 28);
      ctx.fillStyle = "#5dffb0";
      ctx.font = "700 14px 'Share Tech Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SORTIE", g.lv.exit.x, g.lv.exit.y - 24);
    }

    // douilles
    ctx.fillStyle = "#d9b13a";
    for (const s of g.shells) ctx.fillRect(s.x, s.y, 3, 1.5);

    // armes au sol
    for (const d of g.drops) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.ang);
      ctx.shadowColor = "#fcee0a"; ctx.shadowBlur = 6;
      drawWeaponShape(d.w.id);
      ctx.restore();
    }

    for (const e of g.enemies) if (e.dead) drawBody(e);

    for (const e of g.enemies) {
      if (e.dead) continue;
      if (e.stun > 0) {
        // garde assommé : au sol, des étoiles qui tournent
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang + 1.2); ctx.globalAlpha = 0.85;
        drawPerson(0, 0, 0, LOOKS[e.type] || LOOKS.k, { scale: 1.05 });
        ctx.restore();
        ctx.fillStyle = "#fcee0a";
        for (let i = 0; i < 3; i++) { const a = g.t * 5 + i * 2.1; ctx.fillRect(e.x + Math.cos(a) * 12 - 1.5, e.y - 16 + Math.sin(a) * 4, 3, 3); }
        continue;
      }
      if (e.type === "c") drawDog(e);
      else drawPerson(e.x, e.y, e.ang, LOOKS[e.type] || LOOKS.k, { weapon: e.weapon?.id, step: e.state === "idle" ? undefined : g.t, scale: e.type === "b" ? 1.35 : 1 });
      if (e.hurtT > 0) { ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2); ctx.fill(); }
      if (e.state === "alert" && e.react > 0) {
        ctx.fillStyle = "#ff2a6d"; ctx.font = "700 18px Rajdhani, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("!", e.x, e.y - 20);
      }
      if (e.wind > 0) { ctx.strokeStyle = "rgba(255,42,109,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8, e.ang - 0.8, e.ang + 0.8); ctx.stroke(); }
    }

    // armes lancées
    for (const t of g.thrown) { ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.spin); drawWeaponShape(t.w.id); ctx.restore(); }

    // joueur
    if (!p.dead) {
      drawPerson(p.x, p.y, p.ang, LOOKS.player, { weapon: p.weapon?.id, katana: !p.weapon && p.swing <= 0, step: p.step });
      if (p.swing > 0) {
        // traînée du coup de katana
        const k = 1 - p.swing / 0.18;
        ctx.strokeStyle = `rgba(232,246,255,${0.9 - k * 0.6})`;
        ctx.lineWidth = 6;
        ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y, 34, p.ang - 1.2 + k * 0.4, p.ang + 1.2 * k); ctx.stroke();
        ctx.shadowBlur = 0;
      }
    } else drawBody({ x: p.x, y: p.y, deadAng: p.ang + Math.PI, type: "player" });

    // balles
    ctx.lineCap = "round";
    for (const b of g.bullets) {
      ctx.strokeStyle = b.owner === "p" ? "#fcee0a" : "#ff5c8a";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // effets
    for (const f of g.fx) {
      if (f.kind === "flash") {
        ctx.fillStyle = `rgba(255,240,150,${f.t / 0.06})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, 9, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === "spark") {
        ctx.fillStyle = "#fff"; ctx.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
      } else if (f.kind === "glass") {
        ctx.fillStyle = `rgba(160,240,255,${f.t})`;
        for (let i = 0; i < 6; i++) ctx.fillRect(f.x + Math.cos(i * 1.7) * (1 - f.t) * 30, f.y + Math.sin(i * 2.3) * (1 - f.t) * 30, 3, 3);
      } else if (f.kind === "score") {
        ctx.fillStyle = `rgba(252,238,10,${Math.min(1, f.t * 2)})`;
        ctx.font = "700 16px Rajdhani, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y - 20 - (0.9 - f.t) * 30);
      }
    }
    ctx.restore();

    drawHud();
  }

  function drawHud() {
    const p = g.p;
    ctx.textBaseline = "alphabetic";
    // haut gauche : étage
    ctx.textAlign = "left";
    ctx.font = "700 22px Rajdhani, sans-serif";
    ctx.fillStyle = "#fff"; ctx.shadowColor = "#000"; ctx.shadowBlur = 6;
    ctx.fillText(`ÉTAGE ${g.level + 1} · ${R.LEVELS[g.level].name.toUpperCase()}`, 18, 32);
    // haut droite : score
    ctx.textAlign = "right";
    ctx.font = "700 30px Rajdhani, sans-serif";
    ctx.fillStyle = "#fcee0a";
    ctx.fillText(fmt(g.score), W - 18, 36);
    // combo
    if (g.combo >= 2) {
      ctx.textAlign = "center";
      ctx.font = `700 ${34 + Math.min(20, g.combo * 3)}px Rajdhani, sans-serif`;
      ctx.fillStyle = `rgba(255,42,109,${Math.min(1, g.comboT)})`;
      ctx.fillText(`${g.combo}× COMBO`, W / 2, 60);
    }
    // bas gauche : arme
    ctx.textAlign = "left";
    ctx.font = "700 20px Rajdhani, sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText(p.weapon ? `${R.WEAPONS[p.weapon.id].name} · ${p.weapon.ammo} balle${p.weapon.ammo > 1 ? "s" : ""}` : "Katana", 18, H - 20);
    // bas droite : gardes
    ctx.textAlign = "right";
    const left = R.remaining(g);
    ctx.fillStyle = left ? "#fff" : "#5dffb0";
    ctx.fillText(left ? `Gardes : ${left}` : "Étage nettoyé · va à la SORTIE", W - 18, H - 20);
    ctx.shadowBlur = 0;

    // flèche vers la sortie quand elle est hors de l'écran
    if (g.cleared && !p.dead) {
      const ex = (g.lv.exit.x - cam.x) * ZOOM, ey = (g.lv.exit.y - cam.y) * ZOOM;
      if (Math.abs(ex) > W / 2 - 30 || Math.abs(ey) > H / 2 - 30) {
        const a = Math.atan2(ey, ex) + cam.rot;
        const rx = W / 2 + Math.cos(a) * (Math.min(W, H) / 2 - 40);
        const ry = H / 2 + Math.sin(a) * (Math.min(W, H) / 2 - 40);
        ctx.save(); ctx.translate(rx, ry); ctx.rotate(a);
        ctx.fillStyle = "#5dffb0";
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    // viseur
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ff2a6d"; ctx.fillRect(mouse.x - 1.5, mouse.y - 1.5, 3, 3);

    if (screen === "dead") {
      ctx.fillStyle = "rgba(40,0,20,.55)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "700 64px Rajdhani, sans-serif"; ctx.fillStyle = "#ff2a6d"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 20;
      ctx.fillText("TU ES MORT", W / 2, H / 2 - 10); ctx.shadowBlur = 0;
      ctx.font = "20px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
      ctx.fillText("R ou clic pour recommencer l'étage", W / 2, H / 2 + 30);
    }
    if (screen === "done") {
      ctx.fillStyle = "rgba(0,20,10,.6)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "700 60px Rajdhani, sans-serif"; ctx.fillStyle = "#5dffb0";
      ctx.fillText("ÉTAGE TERMINÉ", W / 2, H / 2 - 50);
      ctx.font = "700 110px Rajdhani, sans-serif"; ctx.fillStyle = "#fcee0a";
      ctx.fillText(result.grade, W / 2, H / 2 + 70);
      ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
      ctx.fillText(`Score ${fmt(result.total)} · temps ${g.t.toFixed(1)} s · combo max ${g.bestCombo}`, W / 2, H / 2 + 110);
    }
  }

  function drawIdle() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b0712"; ctx.fillRect(0, 0, W, H);
    // bandes de couleur façon années 80
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ["#ff2a6d", "#ff7a3d", "#fcee0a", "#5dffb0", "#00f0ff", "#b026ff"][i];
      ctx.globalAlpha = 0.18;
      ctx.fillRect(0, 300 + i * 18, W, 10);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "italic 700 92px Rajdhani, sans-serif"; ctx.fillStyle = "#ff2a6d"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 26;
    ctx.fillText("RONIN NÉON", W / 2, 200); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Choisis un étage sous l'écran", W / 2, 270);
  }

  /* ---------- Partie ---------- */

  function startLevel(i) {
    levelIdx = i;
    g = R.newRun(i, diff);
    levelCanvas = null;
    cam = { x: g.p.x, y: g.p.y, rot: 0 };
    screen = "play";
    result = null;
    keys.clear();
    mouse.left = mouse.right = false;
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function restart() { startLevel(levelIdx); }

  const SOUND = { pistol: "pistol", shotgun: "shotgun", smg: "smg", swing: "swing", slash: "slash", hit: "hit", glass: "glass", pickup: "pickup", throw: "throw", stun: "stun", spot: "spot", empty: "empty", enemyShot: "pistol", enemySwing: "swing", clang: "block" };

  function onEvents(ev) {
    for (const e of ev) {
      if (SOUND[e]) sfx(SOUND[e]);
      if (e === "shotgun" || e === "hit") shake = Math.max(shake, 0.25);
      if (e === "death") {
        sfx("death");
        shake = 0.5;
        screen = "dead";
        deadT = 0;
        sv().deaths++;
        wallet.saveRonin();
      }
      if (e === "done") finish();
    }
  }

  function finish() {
    const st = sv();
    const { timeBonus, total } = R.finalScore(g);
    const gr = R.grade(g, total);
    const first = st.best[g.level] === undefined;
    const record = !first && total > st.best[g.level];
    st.best[g.level] = Math.max(st.best[g.level] || 0, total);
    const order = "DCBAS";
    if (!st.grades[g.level] || order.indexOf(gr) > order.indexOf(st.grades[g.level])) st.grades[g.level] = gr;
    st.kills += g.kills;
    const last = g.level === R.LEVELS.length - 1;
    if (g.level + 1 >= st.unlocked && !last) st.unlocked = g.level + 2;
    const firstFinish = last && !st.finished;
    if (last) st.finished++;
    const credits = Math.round(total / 6) + wealthBonus(wallet.credits, first ? 0.006 * (g.level + 1) : 0.002);
    const blue = first ? (last ? 3 : 1) : 0;
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    wallet.saveRonin();
    result = { total, timeBonus, grade: gr, credits, blue, first, record, firstFinish, last };
    screen = "done";
    renderPanel();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!g) drawIdle();
    else {
      if (screen === "play") {
        acc += dt;
        while (acc >= R.STEP) {
          acc -= R.STEP;
          const ev = R.update(g, input(), R.STEP);
          if (ev.length) onEvents(ev);
          if (screen !== "play") break;
        }
      } else {
        acc = 0;
        deadT += dt;
        if (screen === "dead") R.update(g, { aimX: g.p.x, aimY: g.p.y }, dt); // le monde continue un peu
      }
      shake = Math.max(0, shake - dt);
      render();
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Panneau sous l'écran ---------- */

  function renderPanel() {
    const st = sv();
    const kids = [];
    if (screen === "done" && result) {
      kids.push(h("div", { class: "rn-end chamfer" },
        h("h3", { class: "subhead" }, result.last ? "La tour Kagemori est tombée." : `Étage ${g.level + 1} terminé · note ${result.grade}`),
        h("p", {}, `Score ${fmt(result.total)} (dont ${fmt(result.timeBonus)} de bonus de temps)${result.record ? " · nouveau record !" : ""}`),
        h("p", {}, `+${fmtShort(result.credits)} crédits${result.blue ? ` · +${result.blue} ●` : ""}${result.firstFinish ? " · carte « Le Ronin » débloquée dans Duel Néon" : ""}`)));
    }
    const levels = h("div", { class: "rn-levels" });
    R.LEVELS.forEach((L, i) => {
      const locked = i >= st.unlocked;
      levels.append(h("button", {
        class: `rn-level chamfer${i === levelIdx && g ? " is-current" : ""}`, type: "button", disabled: locked,
        onclick: () => startLevel(i),
      },
      h("span", { class: "rn-level-n" }, `Étage ${i + 1}`),
      h("span", { class: "rn-level-name" }, locked ? "Verrouillé" : L.name),
      h("span", { class: "rn-level-best" }, st.best[i] !== undefined ? `${st.grades[i] || "-"} · ${fmtShort(st.best[i])}` : "—")));
    });
    kids.push(levels);
    kids.push(h("div", { class: "rn-actions" },
      screen === "done" && !result.last ? h("button", { class: "button button-primary", type: "button", onclick: () => startLevel(levelIdx + 1) }, "Étage suivant") : null,
      g ? h("button", { class: "button button-secondary", type: "button", onclick: () => startLevel(levelIdx) }, "Recommencer (R)") : null,
      h("button", { class: "button button-secondary", type: "button", onclick: () => { diff = diff === "normal" ? "hard" : "normal"; renderPanel(); } }, `Difficulté : ${R.DIFFS[diff].name}`),
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveRonin(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "rn-note" },
      `Gardes éliminés : ${fmt(st.kills)} · morts : ${fmt(st.deaths)}${st.finished ? ` · tour terminée ${st.finished} fois` : ""}. `,
      "Premier passage d'un étage : 1 ● (3 ● pour le dernier). Le mode Brutal rapporte 1,5× plus de points."));
    panelEl.replaceChildren(...kids.filter(Boolean));
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; keys.clear(); mouse.left = mouse.right = false; },
  };
}
