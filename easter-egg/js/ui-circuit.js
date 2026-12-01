// js/ui-circuit.js — interface de « Coupe-Circuit » (la logique est dans circuit.js, les missions dans circuit-data.js).
// Vue de dessus, caméra qui suit le joueur et glisse vers la souris. L'éclairage est une petite image (un pixel par
// case) étirée avec lissage par-dessus le décor : ça donne des ombres douces pour presque rien.
// Commandes : ZQSD / WASD / flèches, Maj pour courir, souris pour viser, clic pour tirer, R recharger, E interagir,
// F étrangler, V couteau, G bouteille, H soin, 1/2/3 armes, Échap ou P pause.

import * as C from "./circuit.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const ZOOM = 1.55;
const TS = C.TS;

const LOOKS = {
  player: { body: "#1c2430", trim: "#00f0ff", head: "#11161e", skin: "#e0b48c", legs: "#0c0f14", visor: "#00f0ff" },
  p: { body: "#5a6478", trim: "#a8b4c8", head: "#2a2f3a", skin: "#d9b08c", legs: "#2a2f3a" },
  r: { body: "#3a4030", trim: "#8a9a60", head: "#20241a", skin: "#c69a74", legs: "#1a1d14", visor: "#ff9a3d", bulk: 1.18 },
  u: { body: "#d8761f", trim: "#ffd23f", head: "#ffd23f", skin: "#d9b08c", legs: "#3a3a4a" },
  t: { body: "#ece6d6", trim: "#d4a017", head: "#3a2a1a", skin: "#e8c8a8", legs: "#2a2a2a" },
};

export function createCircuitUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let g = null;
  let screen = "menu";         // menu · play · pause · dead · done
  let levelIdx = 0;
  let result = null;
  let levelCanvas = null;
  let shake = 0;
  let deadT = 0;
  const mouse = { x: W / 2, y: H / 2, left: false };
  const keys = new Set();
  let cam = { x: 0, y: 0 };

  const sv = () => wallet.data.circuit;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "cc-canvas", tabindex: "0", "aria-label": "Coupe-Circuit : écran de jeu" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const lightCanvas = document.createElement("canvas");
  const lightCtx = lightCanvas.getContext("2d");
  const stage = h("div", { class: "cc-stage chamfer" }, canvas);
  const panelEl = h("div", { class: "cc-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Infiltration en vue de dessus façon Intravenous. Reste dans l'ombre : sous une lampe, un garde te voit de loin ; dans le noir, seulement à bout portant. ",
      "Tire dans les lampes ou coupe le disjoncteur (mais un garde ira le remettre), lance des bouteilles pour attirer les gardes, glisse-toi dans les conduits, crochète les portes, et traîne les corps hors de vue. ",
      "ZQSD / WASD / flèches : bouger · Maj : courir (bruyant) · souris : viser · clic : tirer · R : recharger · E : interagir (maintenir pour crocheter ou pirater) · F : étrangler · V : couteau · G : bouteille · H : soin · 1 / 2 / 3 : armes · Échap ou P : pause. Se joue au clavier et à la souris."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

  const KEYS = {
    z: "up", w: "up", arrowup: "up", s: "down", arrowdown: "down", q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right",
    shift: "run", r: "reload", e: "use", f: "choke", v: "knife", g: "throw", h: "heal", "1": "slot1", "2": "slot2", "3": "slot3", "&": "slot1", "é": "slot2", "\"": "slot3",
  };
  document.addEventListener("keydown", (e) => {
    if (!active || !g || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (k === "escape" || k === "p") {
      if (screen === "play") { screen = "pause"; keys.clear(); e.preventDefault(); renderPanel(); }
      else if (screen === "pause") { screen = "play"; e.preventDefault(); renderPanel(); }
      return;
    }
    if (screen === "dead" && (k === "enter" || k === " ")) { e.preventDefault(); startLevel(levelIdx); return; }
    if (KEYS[k] && screen === "play") { keys.add(KEYS[k]); e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); if (e.key === "Shift") keys.delete("run"); });
  window.addEventListener("blur", () => { keys.clear(); mouse.left = false; if (active && screen === "play") { screen = "pause"; renderPanel(); } });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
    mouse.x = (e.clientX - r.left - ox) / scale;
    mouse.y = (e.clientY - r.top - oy) / scale;
  }
  canvas.addEventListener("pointermove", toCanvas);
  canvas.addEventListener("pointerdown", (e) => {
    toCanvas(e);
    canvas.focus({ preventScroll: true });
    if (screen === "dead") { if (deadT > 0.5) startLevel(levelIdx); return; }
    if (screen === "pause") { screen = "play"; renderPanel(); return; }
    if (e.button === 0) mouse.left = true;
    e.preventDefault();
  });
  window.addEventListener("pointerup", (e) => { if (e.button === 0) mouse.left = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  const screenToWorld = (sx, sy) => ({ x: cam.x + (sx - W / 2) / ZOOM, y: cam.y + (sy - H / 2) / ZOOM });

  function input() {
    const aim = screenToWorld(mouse.x, mouse.y);
    const o = { aimX: aim.x, aimY: aim.y, fire: mouse.left };
    for (const k of ["up", "down", "left", "right", "run", "reload", "use", "choke", "knife", "throw", "heal", "slot1", "slot2", "slot3"]) o[k] = keys.has(k);
    return o;
  }

  /* ---------- Décor (pré-rendu) ---------- */

  function buildLevelCanvas() {
    const lv = g.lv;
    const L = C.LEVELS[g.level];
    const c = levelCanvas && levelCanvas.width === lv.w * TS ? levelCanvas : document.createElement("canvas");
    c.width = lv.w * TS; c.height = lv.h * TS;
    const x = c.getContext("2d");
    x.clearRect(0, 0, c.width, c.height);
    const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h ? C.T.VOID : lv.tiles[ty * lv.w + tx]);
    const isFloorish = (t) => t !== C.T.WALL && t !== C.T.VOID;
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      const t = at(tx, ty);
      if (!isFloorish(t)) continue;
      x.fillStyle = L.floor[(tx + ty) & 1];
      x.fillRect(tx * TS, ty * TS, TS, TS);
      x.fillStyle = "rgba(255,255,255,.03)";
      x.fillRect(tx * TS, ty * TS, TS, 1);
      x.fillRect(tx * TS, ty * TS, 1, TS);
      if (t === C.T.VENT) {
        // conduit : grille métallique
        x.fillStyle = "#1d2228";
        x.fillRect(tx * TS + 2, ty * TS + 2, TS - 4, TS - 4);
        x.fillStyle = "#39424c";
        for (let i = 6; i < TS - 4; i += 5) x.fillRect(tx * TS + 4, ty * TS + i, TS - 8, 2);
      }
    }
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (at(tx, ty) !== C.T.WALL) continue;
      x.fillStyle = "#08080e";
      x.fillRect(tx * TS, ty * TS, TS, TS);
      x.fillStyle = "#11111a";
      x.fillRect(tx * TS + 3, ty * TS + 3, TS - 6, TS - 6);
    }
    x.strokeStyle = L.wall;
    x.lineWidth = 2;
    x.shadowColor = L.wall;
    x.shadowBlur = 6;
    x.globalAlpha = 0.75;
    x.beginPath();
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (at(tx, ty) !== C.T.WALL) continue;
      const open = (a) => isFloorish(a) && a !== C.T.VENT;
      if (open(at(tx, ty - 1))) { x.moveTo(tx * TS, ty * TS + 1); x.lineTo(tx * TS + TS, ty * TS + 1); }
      if (open(at(tx, ty + 1))) { x.moveTo(tx * TS, ty * TS + TS - 1); x.lineTo(tx * TS + TS, ty * TS + TS - 1); }
      if (open(at(tx - 1, ty))) { x.moveTo(tx * TS + 1, ty * TS); x.lineTo(tx * TS + 1, ty * TS + TS); }
      if (open(at(tx + 1, ty))) { x.moveTo(tx * TS + TS - 1, ty * TS); x.lineTo(tx * TS + TS - 1, ty * TS + TS); }
    }
    x.stroke();
    x.shadowBlur = 0;
    x.globalAlpha = 1;
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (at(tx, ty) !== C.T.GLASS) continue;
      x.fillStyle = "rgba(120,230,255,.18)";
      x.fillRect(tx * TS + 2, ty * TS + 2, TS - 4, TS - 4);
      x.strokeStyle = "rgba(160,240,255,.75)";
      x.lineWidth = 1;
      x.strokeRect(tx * TS + 2.5, ty * TS + 2.5, TS - 5, TS - 5);
      x.beginPath(); x.moveTo(tx * TS + 8, ty * TS + 24); x.lineTo(tx * TS + 22, ty * TS + 8); x.stroke();
    }
    levelCanvas = c;
    g.tilesDirty = false;
  }

  // Éclairage : un pixel par case, transparent là où c'est éclairé.
  // Une deuxième image, ajoutée en mode « lighter », réchauffe les zones éclairées.
  let lightImg = null, glowImg = null;
  const glowCanvas = document.createElement("canvas");
  const glowCtx = glowCanvas.getContext("2d");
  function buildLight() {
    const lv = g.lv;
    if (lightCanvas.width !== lv.w || lightCanvas.height !== lv.h) {
      lightCanvas.width = glowCanvas.width = lv.w; lightCanvas.height = glowCanvas.height = lv.h; lightImg = glowImg = null;
    }
    lightImg ||= lightCtx.createImageData(lv.w, lv.h);
    glowImg ||= glowCtx.createImageData(lv.w, lv.h);
    const d = lightImg.data, q = glowImg.data;
    for (let i = 0; i < lv.w * lv.h; i++) {
      const v = Math.min(1, g.light[i]);
      d[i * 4] = 2; d[i * 4 + 1] = 2; d[i * 4 + 2] = 12;
      d[i * 4 + 3] = Math.round(Math.pow(1 - v, 1.2) * 0.8 * 255);
      q[i * 4] = 255; q[i * 4 + 1] = 214; q[i * 4 + 2] = 150;
      q[i * 4 + 3] = Math.round(Math.max(0, v - 0.1) * 0.2 * 255);
    }
    lightCtx.putImageData(lightImg, 0, 0);
    glowCtx.putImageData(glowImg, 0, 0);
  }

  /* ---------- Dessin ---------- */

  function drawPerson(x, y, ang, look, opt = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const sc = (opt.scale || 1) * (look.bulk || 1);
    ctx.scale(sc, sc);
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(2, 3, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (opt.step !== undefined) {
      const s = Math.sin(opt.step * 12) * 5;
      ctx.fillStyle = look.legs;
      ctx.fillRect(-4 + s, -7, 7, 5);
      ctx.fillRect(-4 - s, 2, 7, 5);
    }
    if (opt.gun) {
      ctx.fillStyle = "#1a1a1a";
      ctx.strokeStyle = "#8a96a6";
      ctx.lineWidth = 1;
      if (opt.gun === "rifle") { ctx.fillRect(2, -2.5, 20, 5); ctx.strokeRect(2, -2.5, 20, 5); }
      else if (opt.gun === "taser") { ctx.fillStyle = "#ffd23f"; ctx.fillRect(4, -2, 10, 4); }
      else { ctx.fillRect(4, -2, 11, 4); ctx.strokeRect(4, -2, 11, 4); if (opt.silencer) { ctx.fillStyle = "#333"; ctx.fillRect(15, -1.5, 6, 3); } }
    }
    ctx.fillStyle = look.body;
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
    if (look.trim) { ctx.strokeStyle = look.trim; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(7, opt.gun ? -2 : -9, 2.6, 0, Math.PI * 2); ctx.arc(7, opt.gun ? 2 : 9, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = look.head;
    ctx.beginPath(); ctx.arc(1, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    if (look.visor) { ctx.fillStyle = look.visor; ctx.fillRect(3, -4, 2.5, 8); }
    ctx.restore();
  }

  function drawBody(e) {
    const L = LOOKS[e.type] || LOOKS.p;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.ang + 1.3);
    ctx.fillStyle = L.body;
    ctx.beginPath(); ctx.ellipse(4, 0, 13, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = L.head;
    ctx.beginPath(); ctx.arc(18, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = L.legs;
    ctx.fillRect(-14, -7, 9, 5); ctx.fillRect(-14, 2, 9, 5);
    ctx.restore();
  }

  function doorBar(tx, ty, tile) {
    const lv = g.lv;
    const wall = (x, y) => { const t = x < 0 || y < 0 || x >= lv.w || y >= lv.h ? 1 : lv.tiles[y * lv.w + x]; return t === C.T.WALL; };
    const horiz = wall(tx - 1, ty) || wall(tx + 1, ty);   // murs à gauche/droite : la porte barre un passage vertical
    const x0 = tx * TS, y0 = ty * TS;
    if (tile === C.T.OPEN) {
      ctx.fillStyle = "#5a4a3a";
      if (horiz) ctx.fillRect(x0 + 1, y0 + 2, 4, TS - 4); else ctx.fillRect(x0 + 2, y0 + 1, TS - 4, 4);
      return;
    }
    ctx.fillStyle = tile === C.T.LOCKED ? "#6a2a30" : "#7a5c3a";
    ctx.strokeStyle = tile === C.T.LOCKED ? "#ff5c6a" : "#c8a070";
    ctx.lineWidth = 1.5;
    if (horiz) { ctx.fillRect(x0, y0 + TS / 2 - 4, TS, 8); ctx.strokeRect(x0 + 0.5, y0 + TS / 2 - 3.5, TS - 1, 7); }
    else { ctx.fillRect(x0 + TS / 2 - 4, y0, 8, TS); ctx.strokeRect(x0 + TS / 2 - 3.5, y0 + 0.5, 7, TS - 1); }
    if (tile === C.T.LOCKED) { ctx.fillStyle = "#ffd23f"; ctx.fillRect(x0 + TS / 2 - 2.5, y0 + TS / 2 - 2.5, 5, 5); }
  }

  function render() {
    const p = g.p, lv = g.lv;
    if (g.tilesDirty || !levelCanvas) buildLevelCanvas();
    const aim = screenToWorld(mouse.x, mouse.y);
    const tx = p.x + (aim.x - p.x) * 0.3, ty = p.y + (aim.y - p.y) * 0.3;
    cam.x += (tx - cam.x) * 0.12;
    cam.y += (ty - cam.y) * 0.12;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#030308";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    if (shake > 0 && !prefersReducedMotion()) ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cam.x, -cam.y);
    ctx.drawImage(levelCanvas, 0, 0);

    // portes (elles changent pendant la partie)
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const t = lv.tiles[y * lv.w + x];
      if (t === C.T.DOOR || t === C.T.OPEN || t === C.T.LOCKED) doorBar(x, y, t);
    }
    // sang
    ctx.fillStyle = "rgba(150,20,40,.75)";
    for (const d of g.decals) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); }

    // sortie
    const ok = C.objectivesDone(g);
    ctx.strokeStyle = ok ? `rgba(93,255,176,${0.6 + 0.4 * Math.sin(g.t * 5)})` : "rgba(150,150,170,.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(lv.exit.x - 14, lv.exit.y - 14, 28, 28);
    ctx.setLineDash([]);
    // terminal
    if (lv.terminal) {
      const tm = lv.terminal;
      ctx.fillStyle = "#151a24"; ctx.fillRect(tm.x - 10, tm.y - 8, 20, 16);
      ctx.fillStyle = tm.done ? "#5dffb0" : g.t % 1 < 0.5 ? "#00f0ff" : "#0090a0";
      ctx.fillRect(tm.x - 7, tm.y - 5, 14, 9);
    }
    // disjoncteurs
    for (const b of lv.breakers) {
      ctx.fillStyle = "#2a2e38"; ctx.fillRect(b.x - 8, b.y - 10, 16, 20);
      ctx.strokeStyle = "#5a6070"; ctx.lineWidth = 1; ctx.strokeRect(b.x - 7.5, b.y - 9.5, 15, 19);
      ctx.fillStyle = b.on ? "#5dffb0" : "#ff2a6d"; ctx.fillRect(b.x - 2, b.y - 6, 4, 4);
      ctx.fillStyle = "#9aa"; ctx.fillRect(b.x - 4, b.on ? b.y - 1 : b.y + 3, 8, 3);
    }
    // objets
    for (const it of lv.items) {
      if (it.taken) continue;
      if (it.kind === "o") { ctx.fillStyle = "#3aa060"; ctx.fillRect(it.x - 2.5, it.y - 7, 5, 12); ctx.fillRect(it.x - 1, it.y - 10, 2, 4); }
      else if (it.kind === "h") { ctx.fillStyle = "#eee"; ctx.fillRect(it.x - 7, it.y - 6, 14, 12); ctx.fillStyle = "#e33"; ctx.fillRect(it.x - 1.5, it.y - 4, 3, 8); ctx.fillRect(it.x - 4, it.y - 1.5, 8, 3); }
      else if (it.kind === "m") { ctx.fillStyle = "#b8902a"; ctx.fillRect(it.x - 3, it.y - 7, 6, 14); }
      else if (it.kind === "$") { ctx.fillStyle = "#5dffb0"; ctx.fillRect(it.x - 6, it.y - 4, 12, 8); ctx.fillStyle = "#0a3a20"; ctx.fillRect(it.x - 4, it.y - 2, 8, 4); }
    }
    // lampes
    for (const l of lv.lamps) {
      const on = !l.broken && lv.breakers[l.c]?.on;
      ctx.fillStyle = l.broken ? "#2a2a2a" : on ? "#fff6c8" : "#555";
      ctx.beginPath(); ctx.arc(l.x, l.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#777"; ctx.lineWidth = 1; ctx.stroke();
    }

    for (const e of g.enemies) if (C.isDown(e)) drawBody(e);

    // personnages (avant l'obscurité : ils sont assombris avec le décor)
    for (const e of g.enemies) {
      if (C.isDown(e)) continue;
      const crouch = e.state === "cower" || e.state === "choked";
      drawPerson(e.x, e.y, e.ang, LOOKS[e.type], { gun: e.gun, step: ["idle", "cower", "choked"].includes(e.state) ? undefined : e.step, scale: crouch ? 0.85 : 1 });
    }
    if (!p.dead) drawPerson(p.x, p.y, p.ang, LOOKS.player, { gun: p.slot, silencer: p.slot === "pistol", step: p.step, scale: p.inVent ? 0.8 : 1 });

    // obscurité
    buildLight();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lightCanvas, 0, 0, lv.w * TS, lv.h * TS);

    // halo des lampes, faisceaux des lampes torches et des caméras
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(glowCanvas, 0, 0, lv.w * TS, lv.h * TS);
    for (const l of lv.lamps) {
      if (l.broken || !lv.breakers[l.c]?.on) continue;
      const gr = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 26);
      gr.addColorStop(0, "rgba(255,240,190,.35)"); gr.addColorStop(1, "rgba(255,240,190,0)");
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(l.x, l.y, 26, 0, Math.PI * 2); ctx.fill();
    }
    for (const e of g.enemies) {
      if (!e.torch) continue;
      const gr = ctx.createRadialGradient(e.x, e.y, 10, e.x, e.y, C.TORCH_R);
      gr.addColorStop(0, "rgba(255,240,170,.28)"); gr.addColorStop(1, "rgba(255,240,170,0)");
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, C.TORCH_R, e.ang - C.TORCH_ARC, e.ang + C.TORCH_ARC); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    for (const c of lv.cams) {
      ctx.fillStyle = c.broken ? "#333" : "#9aa4b4";
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang);
      ctx.fillRect(-6, -4, 12, 8); ctx.fillStyle = c.on ? (c.meter > 0 ? "#ff2a6d" : "#5dffb0") : "#444"; ctx.fillRect(5, -2, 3, 4);
      ctx.restore();
      if (!c.on) continue;
      const reach = 60 + 440 * Math.max(0.15, p.light);
      ctx.fillStyle = c.meter > 0 ? `rgba(255,42,109,${0.08 + c.meter * 0.2})` : "rgba(93,255,176,.07)";
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.arc(c.x, c.y, reach, c.ang - 0.45, c.ang + 0.45); ctx.closePath(); ctx.fill();
    }

    // repères au-dessus de l'obscurité : contour des personnages, jauge de détection, cônes de vue discrets
    const reach = 60 + 480 * p.light;
    for (const e of g.enemies) {
      if (C.isDown(e)) {
        if (!e.looted) { ctx.fillStyle = "#fcee0a"; ctx.fillRect(e.x - 1.5, e.y - 16, 3, 3); }
        continue;
      }
      const col = e.state === "alert" ? "#ff2a6d" : e.meter > 0.3 || e.state === "sus" || e.state === "search" ? "#fcee0a" : e.type === "u" ? "#ffa050" : "#a8b4c8";
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2); ctx.stroke();
      if (["idle", "patrol", "sus", "search", "return", "fix"].includes(e.state)) {
        const arc = e.state === "search" || e.state === "sus" ? 1.3 : C.VIEW_ARC;
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, reach, e.ang - arc, e.ang + arc); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (e.meter > 0.02 && e.state !== "alert") {
        ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(e.x - 10, e.y - 24, 20, 4);
        ctx.fillStyle = e.meter > 0.6 ? "#ff7a3d" : "#fcee0a"; ctx.fillRect(e.x - 10, e.y - 24, 20 * Math.min(1, e.meter), 4);
      }
      const mark = e.state === "alert" ? "!" : e.state === "sus" || e.state === "search" || e.state === "fix" ? "?" : e.state === "flee" ? "!!" : "";
      if (mark) {
        ctx.fillStyle = e.state === "alert" || e.state === "flee" ? "#ff2a6d" : "#fcee0a";
        ctx.font = "700 16px Rajdhani, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(mark, e.x, e.y - 28);
      }
    }
    if (!p.dead) {
      ctx.strokeStyle = p.inVent ? "rgba(0,240,255,.4)" : "#00f0ff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.stroke();
      if (p.choke) {
        ctx.strokeStyle = "#fcee0a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + (p.choke.t / p.choke.need) * Math.PI * 2); ctx.stroke();
      }
    }

    // bouteilles, balles, effets
    for (const t of g.thrown) { ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.spin); ctx.fillStyle = "#3aa060"; ctx.fillRect(-2.5, -6, 5, 12); ctx.restore(); }
    ctx.lineCap = "round";
    for (const b of g.bullets) {
      ctx.strokeStyle = b.taser ? "#7ad8ff" : b.owner === "p" ? "#fcee0a" : "#ff5c8a";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016); ctx.stroke();
    }
    for (const f of g.fx) {
      if (f.kind === "flash") { ctx.fillStyle = f.taser ? `rgba(120,210,255,${f.t / 0.06})` : `rgba(255,240,150,${f.t / 0.06})`; ctx.beginPath(); ctx.arc(f.x, f.y, 8, 0, Math.PI * 2); ctx.fill(); }
      else if (f.kind === "spark") { ctx.fillStyle = "#fff"; ctx.fillRect(f.x - 1.5, f.y - 1.5, 3, 3); }
      else if (f.kind === "ring") {
        const k = 1 - f.t / 0.45;
        ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - k)})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, f.r * k), 0, Math.PI * 2); ctx.stroke();
      } else if (f.kind === "glass" || f.kind === "shatter") {
        ctx.fillStyle = f.kind === "glass" ? `rgba(180,240,255,${f.t * 2})` : `rgba(80,200,120,${f.t * 2})`;
        for (let i = 0; i < 6; i++) ctx.fillRect(f.x + Math.cos(i * 1.7) * (1 - f.t) * 26, f.y + Math.sin(i * 2.3) * (1 - f.t) * 26, 2.5, 2.5);
      } else if (f.kind === "text") {
        ctx.fillStyle = f.color; ctx.globalAlpha = Math.min(1, f.t * 2);
        ctx.font = "700 13px Rajdhani, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y - (1.2 - f.t) * 16);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    drawHud();
  }

  function bar(x, y, w, hgt, v, col, label) {
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x, y, w, hgt);
    ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), hgt);
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, hgt - 1);
    if (label) { ctx.fillStyle = "#fff"; ctx.font = "700 12px 'Share Tech Mono', monospace"; ctx.textAlign = "left"; ctx.fillText(label, x, y - 4); }
  }

  function drawHud() {
    const p = g.p;
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "#000"; ctx.shadowBlur = 5;
    ctx.textAlign = "left"; ctx.font = "700 20px Rajdhani, sans-serif"; ctx.fillStyle = "#fff";
    ctx.fillText(`MISSION ${g.level + 1} · ${C.LEVELS[g.level].name.toUpperCase()}`, 16, 28);
    ctx.font = "15px 'Share Tech Mono', monospace";
    let y = 50;
    const line = (done, txt) => { ctx.fillStyle = done ? "#5dffb0" : "#d8d8e8"; ctx.fillText(`${done ? "✓" : "□"} ${txt}`, 16, y); y += 19; };
    if (g.obj.hack !== null) line(g.obj.hack, "Pirater le terminal");
    if (g.obj.target !== null) line(g.obj.target, "Neutraliser la cible");
    line(false, C.objectivesDone(g) ? "Rejoindre la sortie" : "Puis rejoindre la sortie");

    ctx.textAlign = "right";
    if (g.alarm) {
      ctx.fillStyle = g.t % 0.6 < 0.3 ? "#ff2a6d" : "#a01040";
      ctx.font = "700 24px Rajdhani, sans-serif";
      ctx.fillText(`ALARME · ${Math.ceil(g.alarmT)} s`, W - 16, 30);
    } else {
      ctx.fillStyle = g.alarmEver ? "#fcee0a" : g.seen ? "#fcee0a" : "#5dffb0";
      ctx.font = "700 18px Rajdhani, sans-serif";
      ctx.fillText(g.alarmEver ? "Calme revenu" : g.seen ? "Repéré, sans alarme" : "Indétecté", W - 16, 28);
    }
    ctx.shadowBlur = 0;

    // bas gauche : santé et arme
    bar(16, H - 74, 180, 10, p.hp / 100, p.hp < 35 ? "#ff2a6d" : "#5dffb0", `SANTÉ ${Math.ceil(p.hp)}`);
    const gun = p.guns[p.slot];
    const Wp = C.WEAPONS[p.slot];
    ctx.font = "700 16px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = "left";
    ctx.fillText(`${Wp.name} · ${gun.inMag} / ${Wp.mag}`, 16, H - 40);
    ctx.font = "13px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText(p.reloadT > 0 ? "Rechargement…" : gun.spare.length ? `Chargeurs : ${gun.spare.map((n) => `[${n}]`).join(" ")}` : "Plus de chargeur", 16, H - 22);
    ctx.fillText(`Bouteilles ${p.bottles} · soins ${p.medkits}${p.guns.rifle ? " · 2 : fusil" : ""}${p.guns.taser ? " · 3 : taser" : ""}`, 16, H - 6);

    // bas centre : visibilité
    const v = p.light;
    bar(W / 2 - 90, H - 30, 180, 10, v, v > 0.55 ? "#ff7a3d" : v > 0.25 ? "#fcee0a" : "#4a6a9a", p.inVent ? "DANS LE CONDUIT" : `VISIBILITÉ${p.running ? " · TU COURS" : ""}`);

    // invite d'interaction
    if (g.prompt && !p.dead) {
      ctx.textAlign = "center"; ctx.font = "700 16px Rajdhani, sans-serif";
      ctx.fillStyle = "#fcee0a"; ctx.shadowColor = "#000"; ctx.shadowBlur = 5;
      ctx.fillText(`E · ${g.prompt.text}`, W / 2, H - 62);
      ctx.shadowBlur = 0;
      if (g.prompt.progress > 0) bar(W / 2 - 60, H - 56, 120, 6, g.prompt.progress, "#00f0ff");
    }
    if (p.healT > 0) { ctx.textAlign = "center"; ctx.fillStyle = "#5dffb0"; ctx.font = "700 15px Rajdhani, sans-serif"; ctx.fillText("Soin en cours…", W / 2, H - 84); }
    if (p.hurtT > 0) { ctx.fillStyle = `rgba(255,0,40,${p.hurtT})`; ctx.fillRect(0, 0, W, H); }

    // flèche vers la sortie
    if (C.objectivesDone(g) && !p.dead) {
      const ex = (g.lv.exit.x - cam.x) * ZOOM, ey = (g.lv.exit.y - cam.y) * ZOOM;
      if (Math.abs(ex) > W / 2 - 30 || Math.abs(ey) > H / 2 - 30) {
        const a = Math.atan2(ey, ex);
        ctx.save(); ctx.translate(W / 2 + Math.cos(a) * (H / 2 - 50), H / 2 + Math.sin(a) * (H / 2 - 50)); ctx.rotate(a);
        ctx.fillStyle = "#5dffb0"; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-7, -9); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    // viseur
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#00f0ff"; ctx.fillRect(mouse.x - 1.5, mouse.y - 1.5, 3, 3);

    if (screen === "pause") overlay("PAUSE", "Échap, P ou clic pour reprendre", "#00f0ff");
    if (screen === "dead") overlay("MISSION ÉCHOUÉE", "Clic ou Entrée pour recommencer", "#ff2a6d");
    if (screen === "done") {
      ctx.fillStyle = "rgba(0,16,10,.7)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "700 52px Rajdhani, sans-serif"; ctx.fillStyle = "#5dffb0";
      ctx.fillText("MISSION ACCOMPLIE", W / 2, H / 2 - 60);
      ctx.font = "700 96px Rajdhani, sans-serif"; ctx.fillStyle = "#fcee0a";
      ctx.fillText(result.grade, W / 2, H / 2 + 50);
      ctx.font = "20px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
      ctx.fillText(`${result.title} · ${fmt(result.total)} points`, W / 2, H / 2 + 90);
    }
  }

  function overlay(title, sub, col) {
    ctx.fillStyle = "rgba(3,3,10,.62)"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.font = "700 56px Rajdhani, sans-serif"; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16;
    ctx.fillText(title, W / 2, H / 2 - 6); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
    ctx.fillText(sub, W / 2, H / 2 + 32);
  }

  function drawIdle() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#04040a"; ctx.fillRect(0, 0, W, H);
    // un cône de lampe torche qui balaie l'écran
    const a = Math.sin(performance.now() / 1400) * 0.5 + Math.PI / 2;
    const gr = ctx.createRadialGradient(W / 2, -40, 10, W / 2, -40, 560);
    gr.addColorStop(0, "rgba(255,240,170,.25)"); gr.addColorStop(1, "rgba(255,240,170,0)");
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(W / 2, -40); ctx.arc(W / 2, -40, 560, a - 0.35, a + 0.35); ctx.closePath(); ctx.fill();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 88px Rajdhani, sans-serif"; ctx.fillStyle = "#00f0ff"; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 22;
    ctx.fillText("COUPE-CIRCUIT", W / 2, 210); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Choisis une mission et ton équipement sous l'écran", W / 2, 280);
  }

  /* ---------- Partie ---------- */

  function startLevel(i) {
    const st = sv();
    if (C.gearCost(st.gear) > C.BUDGET[st.diff]) return;
    levelIdx = i;
    g = C.newRun(i, st.diff, st.gear);
    levelCanvas = null;
    cam = { x: g.p.x, y: g.p.y };
    screen = "play";
    result = null;
    keys.clear();
    mouse.left = false;
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  const SOUND = {
    shotSilenced: "punch", rifle: "smg", zap: "power", enemyShot: "pistol", enemyRifle: "smg", empty: "empty", reload: "select", reloaded: "pickup",
    hit: "hit", kill: "hit", knife: "slash", choke: "swing", ko: "stun", glass: "glass", lamp: "glass", lock: "block", unlock: "pickup",
    pickup: "pickup", throw: "throw", bottle: "glass", spot: "spot", alarm: "special", breaker: "block", door: "swing", hurt: "kick",
    objective: "power", heal: "select", healed: "power", switch: "select", denied: "empty",
  };

  function onEvents(ev) {
    for (const e of ev) {
      if (SOUND[e]) sfx(SOUND[e]);
      if (e === "hurt" || e === "rifle") shake = Math.max(shake, 0.25);
      if (e === "death") {
        sfx("death");
        shake = 0.5;
        screen = "dead";
        deadT = 0;
        sv().deaths++;
        wallet.saveCircuit();
        renderPanel();
      }
      if (e === "done") finish();
    }
  }

  function finish() {
    const st = sv();
    const r = C.finalScore(g);
    const first = st.best[g.level] === undefined;
    const record = !first && r.total > st.best[g.level];
    st.best[g.level] = Math.max(st.best[g.level] || 0, r.total);
    const order = "CBAS";
    if (!st.grades[g.level] || order.indexOf(r.grade) > order.indexOf(st.grades[g.level])) st.grades[g.level] = r.grade;
    const firstGhost = r.grade === "S" && !st.ghosts[g.level];
    if (r.grade === "S") st.ghosts[g.level] = true;
    st.kills += g.kills;
    st.kos += g.kos;
    const last = g.level === C.LEVELS.length - 1;
    if (!last && g.level + 1 >= st.unlocked) st.unlocked = g.level + 2;
    if (last) st.finished++;
    const credits = Math.round(r.total / 5) + wealthBonus(wallet.credits, first ? 0.006 * (g.level + 1) : 0.002);
    const blue = (first ? (last ? 3 : 1) : 0) + (firstGhost ? 1 : 0);
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    wallet.saveCircuit();
    result = { ...r, credits, blue, first, record, last, firstGhost };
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
        while (acc >= C.STEP) {
          acc -= C.STEP;
          const ev = C.update(g, input(), C.STEP);
          if (ev.length) onEvents(ev);
          if (screen !== "play") break;
        }
      } else {
        acc = 0;
        deadT += dt;
        if (screen === "dead") C.update(g, { aimX: g.p.x + Math.cos(g.p.ang), aimY: g.p.y + Math.sin(g.p.ang) }, dt);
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
      kids.push(h("div", { class: "cc-end chamfer" },
        h("h3", { class: "subhead" }, `${C.LEVELS[g.level].name} · note ${result.grade} (${result.title})`),
        h("ul", { class: "cc-score" }, ...result.parts.map(([label, v]) => h("li", {}, h("span", {}, label), h("strong", {}, `+${fmt(v)}`))),
          result.mult > 1 ? h("li", {}, h("span", {}, "Difficile"), h("strong", {}, `×${result.mult}`)) : null),
        h("p", {}, `Total ${fmt(result.total)}${result.record ? " · nouveau record !" : ""} · ${g.kills} mort${g.kills > 1 ? "s" : ""}, ${g.kos} assommé${g.kos > 1 ? "s" : ""}`),
        h("p", {}, `+${fmtShort(result.credits)} crédits${result.blue ? ` · +${result.blue} ●` : ""}${result.firstGhost ? " (dont 1 ● pour ton premier passage en Fantôme)" : ""}`),
        result.last && result.first ? h("p", { class: "cc-win" }, "La tour Halcyon est tombée sans que personne ne sache qui tu es.") : null));
    }

    // missions
    const levels = h("div", { class: "cc-levels" });
    C.LEVELS.forEach((L, i) => {
      const locked = i >= st.unlocked;
      levels.append(h("button", {
        class: `cc-level chamfer${i === levelIdx ? " is-current" : ""}`, type: "button", disabled: locked,
        onclick: () => { levelIdx = i; if (screen === "play" || screen === "pause") g = null, screen = "menu"; renderPanel(); },
      },
      h("span", { class: "cc-level-n" }, `Mission ${i + 1}`),
      h("span", { class: "cc-level-name" }, locked ? "Verrouillée" : L.name),
      h("span", { class: "cc-level-best" }, st.best[i] !== undefined ? `${st.grades[i] || "-"}${st.ghosts[i] ? " · fantôme" : ""} · ${fmtShort(st.best[i])}` : "—")));
    });
    kids.push(levels);

    if (screen !== "play" && screen !== "pause") {
      // briefing et équipement
      const L = C.LEVELS[levelIdx];
      const budget = C.BUDGET[st.diff];
      const left = budget - C.gearCost(st.gear);
      const gearRows = C.GEAR.map((it) => {
        const n = st.gear[it.id] || 0;
        const change = (d) => { st.gear[it.id] = Math.max(0, Math.min(it.max, n + d)); wallet.saveCircuit(); renderPanel(); };
        return h("div", { class: "cc-gear-row" },
          h("div", { class: "cc-gear-info" }, h("strong", {}, `${it.name} `), h("small", {}, `${it.cost} pt · ${it.desc}`)),
          h("div", { class: "cc-gear-ctrl" },
            h("button", { class: "cc-step", type: "button", disabled: n <= 0, "aria-label": `Retirer : ${it.name}`, onclick: () => change(-1) }, "−"),
            h("span", { class: "cc-gear-n" }, `${n} / ${it.max}`),
            h("button", { class: "cc-step", type: "button", disabled: n >= it.max || left < it.cost, "aria-label": `Ajouter : ${it.name}`, onclick: () => change(1) }, "+")));
      });
      kids.push(h("div", { class: "cc-brief chamfer" },
        h("div", { class: "cc-brief-text" },
          h("h3", { class: "subhead" }, `Mission ${levelIdx + 1} · ${L.name}`),
          h("p", {}, L.brief),
          h("p", { class: "cc-note" }, "De base : pistolet silencieux avec 2 chargeurs de 12, 1 bouteille et 1 kit de soin.")),
        h("div", { class: "cc-gear" },
          h("p", { class: "cc-points" }, `Équipement : ${left} point${left > 1 ? "s" : ""} restant${left > 1 ? "s" : ""} sur ${budget}`),
          ...gearRows,
          h("button", { class: "button button-primary cc-go", type: "button", disabled: left < 0, onclick: () => startLevel(levelIdx) },
            screen === "done" && levelIdx === g?.level ? "Rejouer la mission" : screen === "dead" ? "Réessayer" : "Lancer la mission"))));
    }

    kids.push(h("div", { class: "cc-actions" },
      screen === "done" && !result.last ? h("button", { class: "button button-primary", type: "button", onclick: () => { levelIdx = g.level + 1; screen = "menu"; g = null; renderPanel(); } }, "Mission suivante") : null,
      screen === "play" || screen === "pause" ? h("button", { class: "button button-secondary", type: "button", onclick: () => startLevel(levelIdx) }, "Recommencer") : null,
      screen === "play" || screen === "pause" ? h("button", { class: "button button-secondary", type: "button", onclick: () => { g = null; screen = "menu"; renderPanel(); } }, "Abandonner") : null,
      h("button", {
        class: "button button-secondary", type: "button", disabled: screen === "play" || screen === "pause",
        onclick: () => {
          st.diff = st.diff === "normal" ? "hard" : "normal";
          // en Difficile le budget est plus petit : on retire l'équipement en trop
          while (C.gearCost(st.gear) > C.BUDGET[st.diff]) { const it = [...C.GEAR].reverse().find((x) => st.gear[x.id] > 0); st.gear[it.id]--; }
          wallet.saveCircuit(); renderPanel();
        },
      }, `Difficulté : ${C.DIFFS[st.diff].name}`),
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveCircuit(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "cc-note" },
      `Gardes assommés : ${fmt(st.kos)} · tués : ${fmt(st.kills)} · échecs : ${fmt(st.deaths)}${st.finished ? ` · tour Halcyon tombée ${st.finished} fois` : ""}. `,
      "Notes : S Fantôme (jamais repéré, aucun mort), A Ombre, B Professionnel, C Boucher. Première réussite : 1 ● (3 ● pour la dernière), premier S : +1 ●. Difficile : ×1,5 points, gardes plus vifs, 5 points d'équipement."));
    panelEl.replaceChildren(...kids.filter(Boolean));
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0; keys.clear(); mouse.left = false;
      if (screen === "play") screen = "pause";
    },
  };
}
