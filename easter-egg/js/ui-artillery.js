// js/ui-artillery.js — interface de « Barrage Néon » (la logique est dans artillery.js).
// Le terrain est peint pixel par pixel dans une image hors écran à partir du masque, puis seules les zones touchées
// par les explosions sont repeintes. La caméra suit l'action ; « Vue d'ensemble » montre toute la carte.

import * as A from "./artillery.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const VW = 960;
const VH = 540;

const THEMES = {
  ile: { rock: [46, 28, 70], rock2: [70, 40, 96], edge: [0, 240, 255], sky: ["#0b0620", "#2a0f3a"], skyline: "#160a26" },
  archipel: { rock: [24, 44, 58], rock2: [34, 66, 80], edge: [93, 255, 176], sky: ["#04101c", "#0f2a3a"], skyline: "#0a1a26" },
  ruines: { rock: [50, 50, 60], rock2: [72, 70, 82], edge: [255, 154, 61], sky: ["#14080c", "#3a1420"], skyline: "#1c0c12" },
};

export function createArtilleryUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let g = null;
  let paused = false;
  let overview = false;
  let result = null;
  let banner = null;          // { text, sub, t }
  const keys = new Set();
  const cam = { x: A.W / 2, y: A.H / 2, zoom: 1 };
  const mouse = { x: 0, y: 0 };
  const particles = [];
  let terrain = null, tctx = null, timg = null, stars = null, theme = THEMES.ile;

  const sv = () => wallet.data.artillery;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "ar-canvas", tabindex: "0", "aria-label": "Barrage Néon : écran de jeu" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VW * dpr; canvas.height = VH * dpr;
  const ctx = canvas.getContext("2d");
  const stage = h("div", { class: "ar-stage chamfer" }, canvas);
  const weaponBar = h("div", { class: "ar-weapons", role: "toolbar", "aria-label": "Armes" });
  const touch = h("div", { class: "ar-touch" });
  const panelEl = h("div", { class: "ar-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Artillerie au tour par tour façon Worms. À chaque tour, un de tes mercenaires peut bouger, sauter, viser et tirer ; après le tir, tu as 3 s pour te mettre à l'abri. ",
      "Le terrain se creuse à chaque explosion, le vent dévie les roquettes, l'eau est mortelle et les chutes font mal. Après 20 tours, l'eau monte. ",
      "← → ou Q / D : marcher · ↑ ↓ ou Z / S : viser · Espace (maintenir) : puissance, relâcher pour tirer · Entrée : sauter · Retour arrière : saut arrière · 1 à 9, 0, N, P : armes · clic : cible (frappe aérienne, téléporteur) · V : vue d'ensemble · Échap : pause."),
    stage, weaponBar, touch, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

  const KEYS = {
    arrowleft: "left", q: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", z: "up", w: "up", arrowdown: "down", s: "down",
    " ": "fire", enter: "jump", backspace: "backflip",
  };
  const WEAPON_KEYS = Object.fromEntries(Object.entries(A.WEAPONS).map(([id, w]) => [w.key.toLowerCase(), id]));
  Object.assign(WEAPON_KEYS, { "&": "bazooka", "é": "grenade", "\"": "cluster", "'": "shotgun", "(": "bat", "-": "dynamite", "è": "mine", "_": "drone", "ç": "airstrike", "à": "teleport" });

  document.addEventListener("keydown", (e) => {
    if (!active || !g || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (k === "escape") { paused = !paused; keys.clear(); e.preventDefault(); renderPanel(); return; }
    if (paused || g.state === "over") return;
    if (k === "v") { overview = !overview; e.preventDefault(); return; }
    if (KEYS[k]) { keys.add(KEYS[k]); e.preventDefault(); return; }
    if (WEAPON_KEYS[k] && humanTurn()) { if (A.selectWeapon(g, WEAPON_KEYS[k])) { sfx("select"); renderWeapons(); } e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => { keys.clear(); if (active && g && g.state !== "over") { paused = true; renderPanel(); } });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / VW, r.height / VH);
    const ox = (r.width - VW * scale) / 2, oy = (r.height - VH * scale) / 2;
    mouse.x = (e.clientX - r.left - ox) / scale;
    mouse.y = (e.clientY - r.top - oy) / scale;
  }
  const toWorld = (sx, sy) => ({ x: cam.x + (sx - VW / 2) / cam.zoom, y: cam.y + (sy - VH / 2) / cam.zoom });
  canvas.addEventListener("pointermove", toCanvas);
  canvas.addEventListener("pointerdown", (e) => {
    toCanvas(e);
    canvas.focus({ preventScroll: true });
    if (!g) return;
    if (paused) { paused = false; renderPanel(); return; }
    if (humanTurn() && A.WEAPONS[g.weapon].kind === "target") {
      const w = toWorld(mouse.x, mouse.y);
      if (A.setTarget(g, w.x, w.y)) { overview = false; onEvents(g.events); renderWeapons(); }
      else sfx("empty");
    }
  });

  const humanTurn = () => g && g.state === "aim" && A.isHuman(g, A.activeUnit(g).team);

  // Commandes tactiles : maintenir un bouton = maintenir la touche.
  const TOUCH = [["left", "◀"], ["right", "▶"], ["up", "▲"], ["down", "▼"], ["jump", "Saut"], ["fire", "Tir"]];
  for (const [k, label] of TOUCH) {
    const b = h("button", { class: `ar-tbtn ar-t-${k}`, type: "button", "aria-label": { left: "Marcher à gauche", right: "Marcher à droite", up: "Viser plus haut", down: "Viser plus bas", jump: "Sauter", fire: "Tirer (maintenir pour la puissance)" }[k] }, label);
    const on = (e) => { e.preventDefault(); keys.add(k); b.classList.add("is-down"); };
    const off = () => { keys.delete(k); b.classList.remove("is-down"); };
    b.addEventListener("pointerdown", on);
    b.addEventListener("pointerup", off);
    b.addEventListener("pointerleave", off);
    b.addEventListener("pointercancel", off);
    touch.append(b);
  }
  touch.append(h("button", { class: "ar-tbtn", type: "button", onclick: () => { overview = !overview; } }, "Vue"));

  /* ---------- Terrain ---------- */

  const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

  function paintTerrain(x0, y0, w, hgt) {
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0);
    w = Math.min(A.W - x0, Math.ceil(w)); hgt = Math.min(A.H - y0, Math.ceil(hgt));
    if (w <= 0 || hgt <= 0) return;
    const img = tctx.createImageData(w, hgt);
    const d = img.data;
    const m = g.mask;
    const T = theme;
    for (let y = 0; y < hgt; y++) {
      const wy = y0 + y;
      for (let x = 0; x < w; x++) {
        const wx = x0 + x;
        const i = (y * w + x) * 4;
        if (m[wy * A.W + wx] !== 1) { d[i + 3] = 0; continue; }
        // distance au vide au-dessus (bord lumineux)
        let edge = 0;
        for (let k = 1; k <= 5; k++) if (wy - k < 0 || m[(wy - k) * A.W + wx] !== 1) { edge = 6 - k; break; }
        let side = 0;
        if (!edge) for (let k = 1; k <= 2; k++) if ((wx - k >= 0 && m[wy * A.W + wx - k] !== 1) || (wx + k < A.W && m[wy * A.W + wx + k] !== 1)) { side = 3 - k; break; }
        const n = hash(wx >> 3, wy >> 3);
        const fine = hash(wx, wy);
        const mix = n * 0.7 + fine * 0.3;
        let r = T.rock[0] + (T.rock2[0] - T.rock[0]) * mix;
        let gg = T.rock[1] + (T.rock2[1] - T.rock[1]) * mix;
        let b = T.rock[2] + (T.rock2[2] - T.rock[2]) * mix;
        // circuits gravés
        if (((wx + (wy >> 4) * 7) % 48 === 0 && n > 0.5) || ((wy % 32 === 0) && n > 0.78)) { r += 30; gg += 30; b += 40; }
        if (g.map === "ruines" && (wy % 24 < 2 || wx % 40 < 2)) { r -= 12; gg -= 12; b -= 12; }
        // assombrir en profondeur
        const depth = Math.min(1, (wy - 300) / 600);
        if (depth > 0) { r *= 1 - depth * 0.45; gg *= 1 - depth * 0.45; b *= 1 - depth * 0.45; }
        if (edge || side) {
          const k = Math.max(edge, side) / 5;
          r = r + (T.edge[0] - r) * k; gg = gg + (T.edge[1] - gg) * k; b = b + (T.edge[2] - b) * k;
        }
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    tctx.putImageData(img, x0, y0);
  }

  function applyCarves() {
    for (const c of g.carves) {
      if (c.all) paintTerrain(0, 0, A.W, A.H);
      else paintTerrain(c.x, c.y - 6, c.w, c.h + 12);
    }
    g.carves.length = 0;
  }

  /* ---------- Dessin ---------- */

  function drawBackground() {
    const gr = ctx.createLinearGradient(0, 0, 0, VH);
    gr.addColorStop(0, theme.sky[0]); gr.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, VW, VH);
    // étoiles et silhouette de ville (parallaxe)
    ctx.fillStyle = "rgba(255,255,255,.6)";
    for (const s of stars) ctx.fillRect(((s.x - cam.x * 0.05) % VW + VW) % VW, s.y, s.s, s.s);
    ctx.fillStyle = theme.skyline;
    const off = -cam.x * 0.15;
    for (let i = 0; i < 40; i++) {
      const bw = 40 + (i * 37) % 50, bh = 60 + (i * 53) % 140;
      const x = ((i * 90 + off) % 3600 + 3600) % 3600 - 200;
      ctx.fillRect(x * 0.6, VH - bh - 40 - (cam.y - A.H / 2) * 0.05, bw, bh + 200);
    }
  }

  function drawUnit(u, isActive) {
    const T = A.TEAMS[u.team];
    ctx.save();
    ctx.translate(u.x, u.y);
    if (!u.alive) { ctx.restore(); return; }
    const bob = u.ground ? Math.sin((u.step || 0) * 0.4) * 0.8 : 0;
    // corps
    ctx.fillStyle = T.dark;
    ctx.beginPath(); ctx.ellipse(0, 2 + bob, 6.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = T.color;
    ctx.beginPath(); ctx.ellipse(0, 1 + bob, 5.5, 6, 0, 0, Math.PI * 2); ctx.fill();
    // casque et visière
    ctx.fillStyle = "#1a1a24";
    ctx.beginPath(); ctx.arc(0, -4 + bob, 5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#fcee0a";
    ctx.fillRect(u.facing > 0 ? 0 : -4, -4 + bob, 4, 2);
    // arme tenue
    if (isActive && g.state === "aim") {
      const [dx, dy] = A.aimVector(u);
      ctx.strokeStyle = "#cfd3e6"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(dx * 12, -1 + dy * 12); ctx.stroke();
    }
    ctx.restore();
    // nom et PV
    ctx.textAlign = "center";
    ctx.font = "700 11px Rajdhani, sans-serif";
    ctx.fillStyle = T.color;
    ctx.fillText(u.name, u.x, u.y - 24);
    ctx.font = "11px 'Share Tech Mono', monospace";
    ctx.fillStyle = "#fff";
    ctx.fillText(String(Math.max(0, Math.round(u.shown))), u.x, u.y - 13);
  }

  function drawProjectile(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === "bazooka" || p.kind === "missile") {
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.kind === "missile" ? "#ff9a3d" : "#cfd3e6";
      ctx.fillRect(-7, -2.5, 12, 5);
      ctx.fillStyle = "#ff2a6d"; ctx.fillRect(4, -2.5, 4, 5);
    } else if (p.kind === "dynamite") {
      ctx.rotate(p.spin * 0.2);
      ctx.fillStyle = "#d02030"; ctx.fillRect(-3, -8, 6, 14);
      ctx.fillStyle = g.t % 0.2 < 0.1 ? "#fcee0a" : "#fff"; ctx.fillRect(-1, -11, 2, 3);
    } else {
      ctx.rotate(p.spin);
      const col = p.kind === "neon" || p.kind === "neonfrag" ? "#ff4fd8" : p.kind === "cluster" || p.kind === "frag" ? "#ffd23f" : "#4ad080";
      ctx.fillStyle = col;
      ctx.shadowColor = col; ctx.shadowBlur = p.kind.startsWith("neon") ? 12 : 0;
      ctx.beginPath(); ctx.arc(0, 0, p.kind === "frag" || p.kind === "neonfrag" ? 3 : 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (p.fuse > 0 && (p.kind === "grenade" || p.kind === "cluster" || p.kind === "neon" || p.kind === "dynamite")) {
      ctx.fillStyle = "#fff"; ctx.font = "700 11px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
      ctx.fillText(String(Math.ceil(p.fuse)), p.x, p.y - 12);
    }
  }

  function render(dt) {
    if (g.carves.length) applyCarves();
    // caméra : ce qui bouge en priorité
    const u = A.activeUnit(g);
    let focus = u;
    if (g.drone) focus = g.drone;
    else if (g.projectiles.length) focus = g.projectiles[0];
    else if (g.state === "settle") { const f = g.units.find((o) => o.alive && !o.ground); if (f) focus = f; }
    const wantZoom = overview ? Math.min(VW / A.W, VH / A.H) : 1.2;
    cam.zoom += (wantZoom - cam.zoom) * Math.min(1, dt * 6);
    const tx = overview ? A.W / 2 : focus.x, ty = overview ? A.H / 2 : focus.y - 40;
    cam.x += (tx - cam.x) * Math.min(1, dt * 4);
    cam.y += (ty - cam.y) * Math.min(1, dt * 4);
    const halfW = VW / 2 / cam.zoom, halfH = VH / 2 / cam.zoom;
    cam.x = Math.max(halfW, Math.min(A.W - halfW, cam.x));
    cam.y = Math.max(halfH - 100, Math.min(A.H - halfH, cam.y));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground();
    ctx.save();
    ctx.translate(VW / 2, VH / 2);
    if (shake > 0 && !prefersReducedMotion()) ctx.translate((Math.random() - 0.5) * 12 * shake, (Math.random() - 0.5) * 12 * shake);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    ctx.drawImage(terrain, 0, 0);

    // caisses, mines, drone
    for (const c of g.crates) {
      if (c.chute) { ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x, c.y - 22, 14, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c.x - 14, c.y - 22); ctx.lineTo(c.x - 5, c.y - 7); ctx.moveTo(c.x + 14, c.y - 22); ctx.lineTo(c.x + 5, c.y - 7); ctx.stroke(); }
      ctx.fillStyle = c.kind === "soin" ? "#e8e8f0" : "#b8902a"; ctx.fillRect(c.x - 8, c.y - 8, 16, 16);
      ctx.fillStyle = c.kind === "soin" ? "#e33" : "#fcee0a";
      if (c.kind === "soin") { ctx.fillRect(c.x - 1.5, c.y - 5, 3, 10); ctx.fillRect(c.x - 5, c.y - 1.5, 10, 3); }
      else { ctx.font = "700 12px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.fillText("?", c.x, c.y + 4); }
    }
    for (const m of g.mines) {
      ctx.fillStyle = "#2a2e38"; ctx.beginPath(); ctx.ellipse(m.x, m.y, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = !m.armed ? "#555" : m.fuse >= 0 ? (g.t % 0.15 < 0.075 ? "#ff2a6d" : "#fff") : g.t % 1 < 0.5 ? "#ff2a6d" : "#601020";
      ctx.fillRect(m.x - 1.5, m.y - 4, 3, 2);
    }
    if (g.drone) {
      const d = g.drone;
      ctx.fillStyle = "#3a4050"; ctx.fillRect(d.x - 7, d.y - 6, 14, 9);
      ctx.fillStyle = g.t % 0.3 < 0.15 ? "#ff2a6d" : "#fcee0a"; ctx.fillRect(d.x - 2, d.y - 9, 4, 3);
      ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(d.x - 4, d.y + 4, 2.5, 0, Math.PI * 2); ctx.arc(d.x + 4, d.y + 4, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "700 11px 'Share Tech Mono', monospace"; ctx.textAlign = "center"; ctx.fillText(String(Math.ceil(d.t)), d.x, d.y - 14);
    }

    for (const o of g.units) drawUnit(o, o.id === g.active);

    // viseur, puissance, flèche du joueur actif
    if (u.alive && g.state === "aim") {
      const [dx, dy] = A.aimVector(u);
      const kind = A.WEAPONS[g.weapon].kind;
      if (kind !== "target" && kind !== "skip" && kind !== "drop") {
        ctx.strokeStyle = A.TEAMS[u.team].color; ctx.lineWidth = 1.5;
        const cx = u.x + dx * 60, cy = u.y - 2 + dy * 60;
        ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10); ctx.stroke();
      }
      if (g.charging) {
        for (let i = 0; i < 12; i++) {
          if (i / 12 > g.power) break;
          const t = 16 + i * 5;
          ctx.fillStyle = `hsl(${60 - i * 5}, 100%, 55%)`;
          ctx.beginPath(); ctx.arc(u.x + dx * t, u.y - 2 + dy * t, 2 + i * 0.35, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (g.timer > 42) {
        const y = u.y - 44 + Math.sin(g.t * 8) * 4;
        ctx.fillStyle = A.TEAMS[u.team].color;
        ctx.beginPath(); ctx.moveTo(u.x - 6, y - 8); ctx.lineTo(u.x + 6, y - 8); ctx.lineTo(u.x, y); ctx.closePath(); ctx.fill();
      }
      // cible sous la souris
      if (kind === "target" && A.isHuman(g, u.team)) {
        const w = toWorld(mouse.x, mouse.y);
        ctx.strokeStyle = "#fcee0a"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(w.x, w.y, 16, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    for (const p of g.projectiles) {
      drawProjectile(p);
      if ((p.kind === "bazooka" || p.kind === "missile") && !prefersReducedMotion()) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: -10, t: 0.6, max: 0.6, kind: "smoke" });
    }
    // particules et effets
    for (const q of particles) {
      if (q.kind === "smoke") { ctx.fillStyle = `rgba(180,180,200,${(q.t / q.max) * 0.35})`; ctx.beginPath(); ctx.arc(q.x, q.y, 3 + (1 - q.t / q.max) * 5, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillStyle = q.color; ctx.globalAlpha = Math.min(1, q.t * 2); ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); ctx.globalAlpha = 1; }
    }
    for (const f of g.fx) {
      if (f.kind === "boom") {
        const k = 1 - f.t / 0.5;
        const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (0.6 + k));
        gr.addColorStop(0, `rgba(255,250,200,${1 - k})`); gr.addColorStop(0.5, `rgba(255,120,40,${0.8 * (1 - k)})`); gr.addColorStop(1, "rgba(255,40,80,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + k), 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === "tracer") {
        ctx.strokeStyle = `rgba(255,240,150,${f.t * 4})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
      } else if (f.kind === "tp") {
        ctx.strokeStyle = `rgba(176,38,255,${f.t / 0.6})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, (0.6 - f.t) * 60, 0, Math.PI * 2); ctx.stroke();
      } else if (f.kind === "text") {
        ctx.fillStyle = f.color; ctx.globalAlpha = Math.min(1, f.t * 1.5);
        ctx.font = "700 15px Rajdhani, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y - (1.6 - f.t) * 18);
        ctx.globalAlpha = 1;
      }
    }

    // eau
    ctx.fillStyle = "rgba(10,60,110,.82)";
    ctx.beginPath();
    ctx.moveTo(-200, A.H + 200);
    for (let x = -200; x <= A.W + 200; x += 20) ctx.lineTo(x, g.water + Math.sin(x * 0.02 + g.t * 2) * 4);
    ctx.lineTo(A.W + 200, A.H + 200);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(120,220,255,.8)"; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -200; x <= A.W + 200; x += 20) ctx.lineTo(x, g.water + Math.sin(x * 0.02 + g.t * 2) * 4);
    ctx.stroke();
    ctx.restore();

    drawHud();
  }

  let shake = 0;

  function drawHud() {
    const u = A.activeUnit(g);
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "#000"; ctx.shadowBlur = 5;
    // chrono
    ctx.textAlign = "center";
    ctx.font = "700 30px Rajdhani, sans-serif";
    ctx.fillStyle = g.state === "aim" && g.timer < 10 ? "#ff2a6d" : "#fff";
    const label = g.state === "aim" ? String(Math.ceil(g.timer)) : g.state === "retreat" ? `À l'abri ! ${Math.ceil(g.retreat)}` : g.state === "drone" ? "Drone !" : "…";
    ctx.fillText(label, VW / 2, 34);
    ctx.font = "700 15px Rajdhani, sans-serif";
    ctx.fillStyle = A.TEAMS[u.team].color;
    ctx.fillText(`${A.TEAMS[u.team].name} · ${u.name}${A.isHuman(g, u.team) ? "" : " (IA)"}`, VW / 2, 54);
    // vent
    const wx = VW / 2, wy = 70;
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(wx - 80, wy, 160, 10);
    ctx.fillStyle = g.wind >= 0 ? "#7ad8ff" : "#ffb070";
    ctx.fillRect(g.wind >= 0 ? wx : wx + g.wind * 80, wy, Math.abs(g.wind) * 80, 10);
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1; ctx.strokeRect(wx - 80 + 0.5, wy + 0.5, 159, 9);
    ctx.fillStyle = "#fff"; ctx.fillRect(wx - 0.5, wy - 2, 1, 14);
    ctx.font = "11px 'Share Tech Mono', monospace";
    ctx.fillText(`vent ${g.wind > 0 ? "→" : g.wind < 0 ? "←" : "·"} ${Math.abs(Math.round(g.wind * 10))}`, wx, wy + 24);
    // équipes
    ctx.textAlign = "left";
    [0, 1].forEach((t, i) => {
      const hp = g.units.filter((o) => o.team === t && o.alive).reduce((s, o) => s + o.shown, 0);
      const y = 22 + i * 22;
      ctx.fillStyle = A.TEAMS[t].color;
      ctx.font = "700 14px Rajdhani, sans-serif";
      ctx.fillText(A.TEAMS[t].name + (t === 1 && !g.versus ? " (IA)" : ""), 16, y + 4);
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(130, y - 6, 140, 10);
      ctx.fillStyle = A.TEAMS[t].color; ctx.fillRect(130, y - 6, Math.min(140, (hp / (g.size * 100)) * 140), 10);
    });
    // arme
    ctx.textAlign = "right";
    ctx.font = "700 16px Rajdhani, sans-serif";
    ctx.fillStyle = "#fcee0a";
    const ammo = g.ammo[u.team][g.weapon];
    ctx.fillText(`${A.WEAPONS[g.weapon].name}${Number.isFinite(ammo) ? ` ×${ammo}` : ""}${g.weapon === "shotgun" && g.state === "aim" ? ` · ${g.shotsLeft || 2} tir(s)` : ""}`, VW - 16, 26);
    ctx.font = "12px 'Share Tech Mono', monospace"; ctx.fillStyle = "#cfd3e6";
    ctx.fillText(`Tour ${g.turn + 1}${g.turn >= 19 ? " · mort subite" : ""}`, VW - 16, 44);
    ctx.shadowBlur = 0;

    if (banner && banner.t > 0) {
      ctx.globalAlpha = Math.min(1, banner.t * 2);
      ctx.textAlign = "center"; ctx.font = "700 40px Rajdhani, sans-serif";
      ctx.fillStyle = banner.color; ctx.shadowColor = banner.color; ctx.shadowBlur = 14;
      ctx.fillText(banner.text, VW / 2, VH / 2 - 40);
      ctx.shadowBlur = 0;
      if (banner.sub) { ctx.font = "16px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff"; ctx.fillText(banner.sub, VW / 2, VH / 2 - 10); }
      ctx.globalAlpha = 1;
    }
    if (paused) overlay("PAUSE", "Échap ou clic pour reprendre", "#00f0ff");
    if (g.state === "over" && result) {
      const col = result.winner >= 0 ? A.TEAMS[result.winner].color : "#fff";
      overlay(result.title, result.sub, col);
    }
  }

  function overlay(title, sub, col) {
    ctx.fillStyle = "rgba(3,3,10,.62)"; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = "center";
    ctx.font = "700 52px Rajdhani, sans-serif"; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16;
    ctx.fillText(title, VW / 2, VH / 2 - 6); ctx.shadowBlur = 0;
    ctx.font = "17px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
    ctx.fillText(sub, VW / 2, VH / 2 + 30);
  }

  function drawIdle() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = ctx.createLinearGradient(0, 0, 0, VH);
    gr.addColorStop(0, "#0b0620"); gr.addColorStop(1, "#2a0f3a");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
    const t = performance.now() / 1000;
    // une roquette qui traverse l'écran en cloche
    const k = (t % 3) / 3;
    const x = 80 + k * (VW - 160), y = 380 - Math.sin(k * Math.PI) * 220;
    ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#160a26";
    ctx.beginPath(); ctx.moveTo(0, VH);
    for (let i = 0; i <= VW; i += 20) ctx.lineTo(i, 420 + Math.sin(i * 0.015) * 30 + Math.sin(i * 0.04) * 12);
    ctx.lineTo(VW, VH); ctx.fill();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 86px Rajdhani, sans-serif"; ctx.fillStyle = "#00f0ff"; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 22;
    ctx.fillText("BARRAGE NÉON", VW / 2, 190); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Choisis tes réglages sous l'écran, puis lance la partie", VW / 2, 256);
    ctx.textBaseline = "alphabetic";
  }

  /* ---------- Partie ---------- */

  function start() {
    const st = sv();
    const map = st.map === "random" ? Object.keys(A.MAPS)[Math.floor(Math.random() * 3)] : st.map;
    g = A.newGame({ map, diff: st.diff, size: st.size, versus: st.versus });
    theme = THEMES[g.map];
    terrain = document.createElement("canvas");
    terrain.width = A.W; terrain.height = A.H;
    tctx = terrain.getContext("2d");
    stars = Array.from({ length: 70 }, () => ({ x: Math.random() * VW, y: Math.random() * VH * 0.6, s: Math.random() < 0.2 ? 2 : 1 }));
    applyCarves();
    const u = A.activeUnit(g);
    cam.x = u.x; cam.y = u.y; cam.zoom = 1.2;
    overview = false; paused = false; result = null;
    particles.length = 0;
    keys.clear();
    for (const o of g.units) o.shown = o.hp;
    turnBanner();
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function turnBanner() {
    const u = A.activeUnit(g);
    banner = { text: `${u.name} (${A.TEAMS[u.team].name})`, sub: A.isHuman(g, u.team) ? (g.versus ? `Joueur ${u.team + 1}, à toi !` : "À toi de jouer !") : "L'IA réfléchit…", color: A.TEAMS[u.team].color, t: 1.6 };
  }

  const SOUND = {
    rocket: "shot", throw: "throw", shotgun: "shotgun", swing: "swing", bat: "hit", boom: "boom", bigboom: "bomb", splash: "graze", plop: "graze",
    death: "ko", crate: "pickup", jump: "swing", beep: "select", airstrike: "special", teleport: "spell", drone: "power", timeout: "empty", denied: "empty", bounce: "block",
  };

  function onEvents(ev) {
    for (const e of ev) {
      if (SOUND[e]) sfx(SOUND[e]);
      if (e === "boom") { shake = Math.max(shake, 0.25); }
      if (e === "bigboom") { shake = Math.max(shake, 0.5); }
      if (e === "turn") { turnBanner(); renderWeapons(); }
      if (e === "over") finish();
    }
    // éclats de terre pour chaque explosion de ce pas
    for (const f of g.fx) if (f.kind === "boom" && !f.sparked) {
      f.sparked = true;
      if (prefersReducedMotion()) continue;
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 260;
        particles.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0.9, max: 0.9, color: i % 3 ? `rgb(${theme.edge.join(",")})` : "#ffb070" });
      }
    }
  }

  function finish() {
    const st = sv();
    const w = g.winner;
    st.games++;
    let credits = 0, blue = 0;
    if (g.versus) {
      result = { winner: w, title: w >= 0 ? `${A.TEAMS[w].name} gagnent !` : "Match nul", sub: `Joueur ${w + 1} remporte la bataille · Nouvelle partie sous l'écran` };
      if (w < 0) result.sub = "Tout le monde a coulé · Nouvelle partie sous l'écran";
    } else if (w === 0) {
      st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
      const mult = { easy: 1, normal: 2, hard: 4 }[g.diff];
      credits = 1500 * mult * g.size + wealthBonus(wallet.credits, 0.004 * mult);
      if (!st.firstWin[g.diff]) { st.firstWin[g.diff] = true; blue = { easy: 1, normal: 2, hard: 3 }[g.diff]; }
      wallet.addCredits(credits);
      if (blue) wallet.addBlue(blue);
      result = { winner: 0, title: "VICTOIRE !", sub: `+${fmtShort(credits)} crédits${blue ? ` · +${blue} ● (première victoire en ${A.DIFFS[g.diff].name})` : ""}` };
    } else {
      st.losses++; st.streak = 0;
      result = { winner: w, title: w === 1 ? "DÉFAITE" : "MATCH NUL", sub: "Les Rouilles tiennent le terrain · Retente ta chance" };
    }
    st.kills += g.stats.kills[0];
    wallet.saveArtillery();
    renderPanel();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!g) drawIdle();
    else {
      if (!paused) {
        acc += dt;
        const input = {};
        for (const k of ["left", "right", "up", "down", "jump", "backflip", "fire"]) input[k] = keys.has(k);
        let n = 0;
        while (acc >= A.STEP && n < 12) {
          acc -= A.STEP;
          n++;
          const ev = A.update(g, humanTurn() || g.state === "retreat" || g.state === "drone" ? input : {}, A.STEP);
          if (ev.length) onEvents(ev);
          if (g.carves.length) applyCarves();
        }
        if (n >= 12) acc = 0;
        for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.kind === "smoke" ? -20 : 500) * dt; q.t -= dt; }
        for (let i = particles.length - 1; i >= 0; i--) if (particles[i].t <= 0) particles.splice(i, 1);
        if (particles.length > 600) particles.splice(0, particles.length - 600);
        for (const o of g.units) o.shown += (o.hp - o.shown) * Math.min(1, dt * 4);
        shake = Math.max(0, shake - dt);
        if (banner) banner.t -= dt;
      }
      render(dt);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Barre d'armes et panneau ---------- */

  function renderWeapons() {
    if (!g || g.state === "over") { weaponBar.replaceChildren(); touch.hidden = true; return; }
    touch.hidden = false;
    const team = A.activeUnit(g).team;
    const mine = humanTurn();
    weaponBar.replaceChildren(...A.WEAPON_ORDER.map((id) => {
      const w = A.WEAPONS[id];
      const ammo = g.ammo[team][id];
      return h("button", {
        class: `ar-wbtn${g.weapon === id ? " is-current" : ""}`, type: "button", disabled: !mine || ammo <= 0,
        title: `${w.name} (${w.key}) : ${w.desc}`,
        onclick: () => { if (A.selectWeapon(g, id)) { sfx("select"); renderWeapons(); canvas.focus({ preventScroll: true }); } },
      }, h("span", { class: "ar-wkey" }, w.key), h("span", { class: "ar-wname" }, w.name), h("span", { class: "ar-wammo" }, Number.isFinite(ammo) ? `×${ammo}` : "∞"));
    }));
  }

  function renderPanel() {
    const st = sv();
    const opt = (label, cur, values, set) => h("div", { class: "ar-opt" },
      h("span", { class: "ar-opt-label" }, label),
      h("div", { class: "ar-opt-values", role: "group", "aria-label": label },
        ...values.map(([v, text]) => h("button", { class: `ar-chip${cur === v ? " is-on" : ""}`, type: "button", "aria-pressed": String(cur === v), onclick: () => { set(v); wallet.saveArtillery(); renderPanel(); } }, text))));
    const playing = g && g.state !== "over";
    const kids = [];
    if (!playing) {
      kids.push(h("div", { class: "ar-setup chamfer" },
        opt("Mode", st.versus ? "vs" : "ai", [["ai", "Contre l'IA"], ["vs", "2 joueurs (même écran)"]], (v) => { st.versus = v === "vs"; }),
        st.versus ? null : opt("Difficulté de l'IA", st.diff, Object.entries(A.DIFFS).map(([k, d]) => [k, d.name]), (v) => { st.diff = v; }),
        opt("Mercenaires par équipe", st.size, [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], (v) => { st.size = v; }),
        opt("Carte", st.map, [...Object.entries(A.MAPS), ["random", "Au hasard"]], (v) => { st.map = v; }),
        h("button", { class: "button button-primary ar-go", type: "button", onclick: start }, g ? "Nouvelle partie" : "Lancer la partie")));
    }
    kids.push(h("div", { class: "ar-actions" },
      playing ? h("button", { class: "button button-secondary", type: "button", onclick: () => { overview = !overview; canvas.focus({ preventScroll: true }); } }, "Vue d'ensemble (V)") : null,
      playing ? h("button", { class: "button button-secondary", type: "button", onclick: () => { g = null; renderWeapons(); renderPanel(); } }, "Abandonner") : null,
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveArtillery(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "ar-note" },
      `Parties : ${fmt(st.games)} · victoires contre l'IA : ${fmt(st.wins)} · défaites : ${fmt(st.losses)} · meilleure série : ${fmt(st.bestStreak)} · ennemis éliminés : ${fmt(st.kills)}. `,
      "Une victoire contre l'IA rapporte des crédits (plus en Difficile et avec de grandes équipes) ; la première victoire dans chaque difficulté donne 1, 2 ou 3 ●."));
    panelEl.replaceChildren(...kids.filter(Boolean));
    renderWeapons();
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; keys.clear();
      if (g && g.state !== "over") paused = true;
    },
  };
}
