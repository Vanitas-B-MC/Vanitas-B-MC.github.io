// js/ui-survival.js — interface de « Profondeurs » (monde et règles dans survival.js).
//
// L'écran montre 60 × 34 tuiles de 16 px autour du joueur. Chaque tuile est dessinée depuis une petite texture
// pixel art générée au démarrage, puis assombrie selon la lumière calculée par le moteur.
// Commandes : Q/A et D (ou ← →) pour marcher, Z/W, ↑ ou Espace pour sauter, clic (maintenu) pour utiliser l'objet
// en main (creuser, frapper, poser un bloc), 1-9 (ou & é " ' ( - è _ ç) / molette pour la barre, E : inventaire.

import * as S from "./survival.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const TP = 16;
const W = 960;
const H = 540;
const ZOOM = 1.5;                          // le monde est dessiné en pixels de 16, agrandis 1,5 fois
const VW = W / ZOOM;
const VH = H / ZOOM;
const VT_X = VW / TP;
const VT_Y = Math.ceil(VH / TP);
const DEPTH_REWARDS = [{ d: 30, credits: 800, blue: 0 }, { d: 60, credits: 2000, blue: 1 }, { d: 90, credits: 4000, blue: 1 }, { d: 115, credits: 8000, blue: 2 }];

export function createSurvivalUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let w = null;
  let tex = null;
  let icons = null;
  let lightT = 0;
  let saveT = 0;
  let cam = { x: 0, y: 0 };
  let aim = null;
  let mouseDown = false;
  let showInv = true;
  let held = null;               // index d'emplacement « pris » pour un déplacement
  let lastInvSig = "";
  const keys = new Set();
  const touch = { left: false, right: false, jump: false };
  let hotQueued = null;

  const sv = () => wallet.data.survival;

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "pf-canvas", tabindex: "0", "aria-label": "Profondeurs : le monde" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const tb = (label, key) => {
    const b = h("button", { class: "pf-tbtn", type: "button" }, label);
    const set = (v) => (e) => { e.preventDefault(); touch[key] = v; b.classList.toggle("is-on", v); };
    b.addEventListener("pointerdown", set(true));
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, set(false));
    return b;
  };
  const touchEl = h("div", { class: "pf-touch" }, h("div", {}, tb("◀", "left"), tb("▶", "right")), tb("Saut", "jump"));
  const stage = h("div", { class: "pf-stage chamfer" }, canvas, touchEl);
  const invEl = h("div", { class: "pf-inv" });
  const panelEl = h("div", { class: "pf-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Survie façon Terraria sous Night City. Coupe des arbres, fabrique un établi, creuse vers le cuivre, le fer, la néonite et le cristal. La nuit, les rôdeurs sortent… ",
      "Q D (ou ← →) marcher · Z, ↑ ou Espace sauter · clic maintenu : utiliser l'objet en main (creuser, frapper, poser) · 1-9 ou & é \" ' ( - è _ ç / molette : barre d'objets · E : inventaire et artisanat."),
    stage, invEl, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Textures ---------- */

  function off(size, draw) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const g = c.getContext("2d");
    draw(g);
    return c;
  }
  function noiseTile(base, spots = [], seed = 1, extra = null) {
    return [0, 1, 2].map((v) => off(TP, (g) => {
      let s = (seed * 97 + v * 31) >>> 0;
      const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) {
        const k = r();
        g.fillStyle = k < 0.15 ? base[2] : k < 0.5 ? base[1] : base[0];
        g.fillRect(x, y, 1, 1);
      }
      for (const [col, n] of spots) for (let i = 0; i < n; i++) { g.fillStyle = col; g.fillRect(Math.floor(r() * 14) + 1, Math.floor(r() * 14) + 1, 2, 2); }
      extra?.(g, r);
    }));
  }
  function makeTextures() {
    const t = {};
    t[S.T.terre] = noiseTile(["#5a3a24", "#4a2f1c", "#6e4a2e"], [], 1);
    t[S.T.herbe] = noiseTile(["#5a3a24", "#4a2f1c", "#6e4a2e"], [], 2, (g, r) => { g.fillStyle = "#2fbf6a"; g.fillRect(0, 0, 16, 4); for (let x = 0; x < 16; x += 2) { g.fillStyle = r() < 0.3 ? "#5dffb0" : "#2fbf6a"; g.fillRect(x, 4, 1, 1 + Math.floor(r() * 3)); } });
    t[S.T.pierre] = noiseTile(["#4a4858", "#3c3a4a", "#5a5868"], [], 3);
    t[S.T.tronc] = [0, 1, 2].map(() => off(TP, (g) => { g.fillStyle = "#5a3a24"; g.fillRect(3, 0, 10, 16); g.fillStyle = "#3a2414"; g.fillRect(5, 0, 2, 16); g.fillRect(10, 3, 1, 8); }));
    t[S.T.feuilles] = noiseTile(["#1f5a3a", "#174a2e", "#2f7a4a"], [["#ff5fae", 2]], 5);
    t[S.T.cuivre] = noiseTile(["#4a4858", "#3c3a4a", "#5a5868"], [["#e8833a", 5], ["#ffb070", 2]], 6);
    t[S.T.fer] = noiseTile(["#4a4858", "#3c3a4a", "#5a5868"], [["#c9b8a8", 5], ["#ffffff", 1]], 7);
    t[S.T.neonite] = noiseTile(["#3a2a48", "#2e2040", "#4a3458"], [["#ff2a6d", 5], ["#ffd0e0", 2]], 8);
    t[S.T.cristal] = noiseTile(["#2a3a4a", "#203040", "#34485a"], [["#00f0ff", 6], ["#e0ffff", 2]], 9);
    t[S.T.planches] = [0, 1, 2].map(() => off(TP, (g) => { g.fillStyle = "#9a6a3a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#6a4422"; for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillRect(7, 0, 1, 4); g.fillRect(3, 4, 1, 4); g.fillRect(11, 8, 1, 4); g.fillRect(5, 12, 1, 4); }));
    t[S.T.brique] = [0, 1, 2].map(() => off(TP, (g) => { g.fillStyle = "#8a3a3a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#4a2020"; for (let y = 0; y < 16; y += 4) { g.fillRect(0, y, 16, 1); for (let x = (y / 4) % 2 ? 4 : 0; x < 16; x += 8) g.fillRect(x, y, 1, 4); } }));
    t[S.T.torche] = [0].map(() => off(TP, (g) => { g.fillStyle = "#6a4422"; g.fillRect(7, 6, 2, 9); g.fillStyle = "#fcee0a"; g.fillRect(6, 2, 4, 5); g.fillStyle = "#ffffff"; g.fillRect(7, 3, 2, 2); }));
    t[S.T.etabli] = [0].map(() => off(TP, (g) => { g.fillStyle = "#9a6a3a"; g.fillRect(0, 5, 16, 4); g.fillStyle = "#6a4422"; g.fillRect(1, 9, 2, 7); g.fillRect(13, 9, 2, 7); g.fillStyle = "#c0c0c8"; g.fillRect(4, 3, 5, 2); }));
    t[S.T.forge] = [0].map(() => off(TP, (g) => { g.fillStyle = "#4a4858"; g.fillRect(1, 3, 14, 13); g.fillStyle = "#2a2838"; g.fillRect(4, 7, 8, 7); g.fillStyle = "#ff9a3c"; g.fillRect(5, 9, 6, 5); g.fillStyle = "#fcee0a"; g.fillRect(6, 11, 4, 3); }));
    t[S.T.beton] = noiseTile(["#7a7a84", "#6a6a74", "#8a8a94"], [["#5a3a2a", 1]], 15, (g) => { g.fillStyle = "#55555f"; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16); });
    t[S.T.socle] = noiseTile(["#14101e", "#0c0a14", "#1c1828"], [["#ff2a6d", 1]], 16);
    t[S.T.verre] = [0].map(() => off(TP, (g) => { g.fillStyle = "rgba(160,220,255,.25)"; g.fillRect(0, 0, 16, 16); g.strokeStyle = "rgba(200,240,255,.8)"; g.strokeRect(0.5, 0.5, 15, 15); g.fillStyle = "#ffffff"; g.fillRect(3, 3, 1, 4); }));
    t.wall = noiseTile(["#241a14", "#1e150f", "#2a1f17"], [], 20);
    return t;
  }

  function makeIcons() {
    const ic = {};
    const draw = (id, fn) => { ic[id] = off(TP, fn).toDataURL(); ic[`c_${id}`] = off(TP, fn); };
    for (const [id, it] of Object.entries(S.ITEMS)) {
      if (it.kind === "block") { const tt = tex[it.tile][0]; draw(id, (g) => g.drawImage(tt, 0, 0)); continue; }
      const col = { cuivre: "#e8833a", fer: "#c9b8a8", neonite: "#ff2a6d", cristal: "#00f0ff", gel: "#5dffb0", puce: "#fcee0a" };
      const metal = id.includes("cuivre") ? "#e8833a" : id.includes("fer") ? "#c9b8a8" : id.includes("neon") ? "#ff2a6d" : "#9a6a3a";
      if (it.kind === "mat" && id.startsWith("l_")) draw(id, (g) => { g.fillStyle = metal; g.fillRect(2, 7, 12, 5); g.fillStyle = "#ffffff55"; g.fillRect(3, 7, 10, 1); });
      else if (it.kind === "mat") draw(id, (g) => { g.fillStyle = col[id] || "#aaa"; g.beginPath(); g.arc(8, 8, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = "#ffffff88"; g.fillRect(6, 5, 2, 2); });
      else if (it.kind === "pick") draw(id, (g) => { g.strokeStyle = "#6a4422"; g.lineWidth = 2; g.beginPath(); g.moveTo(3, 14); g.lineTo(12, 5); g.stroke(); g.strokeStyle = metal; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 2); g.quadraticCurveTo(12, 3, 14, 9); g.stroke(); });
      else if (it.kind === "sword") draw(id, (g) => { g.strokeStyle = metal; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 12); g.lineTo(14, 2); g.stroke(); g.fillStyle = "#6a4422"; g.fillRect(2, 11, 4, 4); g.fillRect(4, 9, 3, 2); });
      else if (it.kind === "armor") draw(id, (g) => { g.fillStyle = metal; g.fillRect(3, 3, 10, 11); g.fillStyle = "#14101e"; g.fillRect(6, 3, 4, 3); });
      else if (it.kind === "potion") draw(id, (g) => { g.fillStyle = "#bfe8ff"; g.fillRect(6, 3, 4, 12); g.fillStyle = "#ff2a6d"; g.fillRect(6, 8, 4, 7); });
      else draw(id, (g) => { g.fillStyle = "#b77dff"; g.beginPath(); g.arc(8, 8, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fcee0a"; g.fillRect(7, 4, 2, 8); });
    }
    return ic;
  }

  /* ---------- Entrées ---------- */

  const KEYS = { q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right", z: "jump", w: "jump", arrowup: "jump", " ": "jump" };
  document.addEventListener("keydown", (e) => {
    if (!active || !w || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (KEYS[k]) { keys.add(KEYS[k]); e.preventDefault(); return; }
    const m = /^(Digit|Numpad)([1-9])$/.exec(e.code || "");
    const az = "&é\"'(-è_ç".indexOf(e.key);
    if (m) { hotQueued = Number(m[2]) - 1; e.preventDefault(); }
    else if (az >= 0) { hotQueued = az; e.preventDefault(); }
    else if (k === "e" || k === "i") { showInv = !showInv; renderInv(true); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => { keys.clear(); mouseDown = false; });
  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: cam.x + (((e.clientX - r.left) / r.width) * VW) / TP, y: cam.y + (((e.clientY - r.top) / r.height) * VH) / TP };
  };
  canvas.addEventListener("pointermove", (e) => { aim = toWorld(e); });
  canvas.addEventListener("pointerdown", (e) => { aim = toWorld(e); mouseDown = true; canvas.focus({ preventScroll: true }); canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener("pointerup", () => { mouseDown = false; });
  canvas.addEventListener("pointercancel", () => { mouseDown = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { if (!w) return; e.preventDefault(); hotQueued = (w.player.sel + (e.deltaY > 0 ? 1 : 8)) % 9; }, { passive: false });

  /* ---------- Démarrage et sauvegarde ---------- */

  function ensureWorld() {
    if (w) return;
    if (!tex) { tex = makeTextures(); icons = makeIcons(); }
    const st = sv();
    if (st.world) {
      try { w = S.newWorld(st.world.seed, st.world); } catch { w = null; }
    }
    if (!w) { w = S.newWorld((Math.random() * 2 ** 31) >>> 0); st.worlds++; persist(); }
    lightT = 0;
  }

  function persist() {
    if (!w) return;
    sv().world = S.serialize(w);
    wallet.saveSurvival();
  }

  function newWorld() {
    if (!window.confirm("Créer un nouveau monde ? L'actuel (constructions et inventaire) sera perdu.")) return;
    w = S.newWorld((Math.random() * 2 ** 31) >>> 0);
    sv().worlds++;
    persist();
    renderInv(true); renderPanel();
  }

  function checkRewards(evs) {
    const st = sv();
    const p = w.player;
    const depth = Math.max(0, Math.floor(p.y - w.surface[Math.max(0, Math.min(S.WW - 1, Math.floor(p.x)))]));
    if (depth > st.bestDepth) st.bestDepth = depth;
    for (const r of DEPTH_REWARDS) {
      if (depth >= r.d && st.rewardedDepth < r.d) {
        st.rewardedDepth = r.d;
        const credits = r.credits + wealthBonus(wallet.credits, 0.002 * (r.d / 30));
        wallet.addCredits(credits);
        if (r.blue) wallet.addBlue(r.blue);
        S.msg(w, `Profondeur ${r.d} atteinte : +${fmtShort(credits)} crédits${r.blue ? ` et +${r.blue} ●` : ""} !`, 5);
        persist();
      }
    }
    if (evs.includes("bossdown")) {
      const first = !st.bossKills;
      st.bossKills++;
      const credits = (first ? 15000 : 4000) + wealthBonus(wallet.credits, first ? 0.02 : 0.005);
      wallet.addCredits(credits);
      wallet.addBlue(first ? 5 : 1);
      S.msg(w, `Récompense : +${fmtShort(credits)} crédits et +${first ? 5 : 1} ● !`, 6);
      persist();
    }
  }

  /* ---------- Dessin ---------- */

  function drawSky() {
    const d = S.daylight(w);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const top = mix([6, 4, 18], [40, 60, 120], (d - 0.12) / 0.88);
    const bot = mix([30, 10, 40], [200, 110, 160], (d - 0.12) / 0.88);
    g.addColorStop(0, `rgb(${top})`); g.addColorStop(1, `rgb(${bot})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    if (d < 0.5) {
      ctx.fillStyle = `rgba(255,255,255,${(0.5 - d) * 1.6})`;
      for (let i = 0; i < 60; i++) ctx.fillRect((((i * 157 - cam.x * 2) % VW) + VW) % VW, (i * 71) % 160, 1.5, 1.5);
    }
    // soleil ou lune
    const ang = w.time * Math.PI * 2;
    ctx.fillStyle = d > 0.4 ? "#fcee0a" : "#e0e0ff";
    ctx.beginPath(); ctx.arc(VW / 2 + Math.cos(ang - Math.PI / 2) * 250, 200 + Math.sin(ang - Math.PI / 2) * 170, 18, 0, Math.PI * 2); ctx.fill();
    // ville lointaine (parallaxe)
    ctx.fillStyle = `rgba(10,6,24,${0.6 + (1 - d) * 0.3})`;
    const base = (50 - cam.y) * TP + 40;
    for (let i = -2; i < 20; i++) {
      const bx = i * 46 - ((cam.x * 6) % 46);
      const hh = 60 + ((i * 37 + Math.floor(cam.x * 6 / 46) * 37) % 120 + 120) % 120;
      ctx.fillRect(bx, base - hh, 40, hh + 400);
    }
  }

  function draw() {
    const p = w.player;
    cam.x = Math.max(0, Math.min(S.WW - VT_X, p.x + p.w / 2 - VT_X / 2));
    cam.y = Math.max(0, Math.min(S.WH - VT_Y, p.y + p.h / 2 - VT_Y / 2));
    ctx.setTransform(dpr * ZOOM, 0, 0, dpr * ZOOM, 0, 0);
    drawSky();
    const x0 = Math.floor(cam.x);
    const y0 = Math.floor(cam.y);
    const ox = (x0 - cam.x) * TP;
    const oy = (y0 - cam.y) * TP;
    for (let ty = 0; ty <= VT_Y; ty++) for (let tx = 0; tx <= VT_X; tx++) {
      const x = x0 + tx;
      const y = y0 + ty;
      if (x < 0 || y < 0 || x >= S.WW || y >= S.WH) continue;
      const t = w.tiles[S.idx(x, y)];
      const px = ox + tx * TP;
      const py = oy + ty * TP;
      const under = y > w.surface[x] + 1;
      if (t === S.T.air || !S.tileDef(t).solid) {
        if (under) ctx.drawImage(tex.wall[(x * 7 + y * 3) % 3], px, py);
      }
      if (t !== S.T.air) { const tt = tex[t]; ctx.drawImage(tt[(x * 7 + y * 13) % tt.length], px, py); }
      const l = w.light[S.idx(x, y)];
      const dark = 1 - Math.min(1, l * 1.15);
      if (dark > 0.02) { ctx.fillStyle = `rgba(4,2,10,${dark})`; ctx.fillRect(px, py, TP, TP); }
    }
    // fissures de minage
    if (w.mining && !w.mining.blocked) {
      const px = (w.mining.x - cam.x) * TP;
      const py = (w.mining.y - cam.y) * TP;
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1;
      const k = Math.min(4, Math.floor(w.mining.p * 5));
      for (let i = 0; i < k; i++) { ctx.beginPath(); ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + 8 + Math.cos(i * 1.7) * 7, py + 8 + Math.sin(i * 1.7) * 7); ctx.stroke(); }
    }
    // case visée
    if (aim) {
      const ax = Math.floor(aim.x);
      const ay = Math.floor(aim.y);
      const inReach = Math.hypot(ax + 0.5 - (p.x + p.w / 2), ay + 0.5 - (p.y + p.h / 2)) <= 5.5;
      ctx.strokeStyle = inReach ? "rgba(252,238,10,.8)" : "rgba(255,42,109,.4)";
      ctx.strokeRect((ax - cam.x) * TP + 0.5, (ay - cam.y) * TP + 0.5, TP - 1, TP - 1);
    }
    // objets au sol
    for (const d of w.drops) { const ic = icons[`c_${d.id}`]; if (ic) ctx.drawImage(ic, (d.x - cam.x) * TP - 6, (d.y - cam.y) * TP - 6 + Math.sin(d.t * 5) * 2, 12, 12); }
    // monstres
    for (const m of w.mobs) drawMob(m);
    // tirs
    for (const s of w.shots) { ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.arc((s.x - cam.x) * TP, (s.y - cam.y) * TP, 5, 0, Math.PI * 2); ctx.fill(); }
    if (!p.dead) drawPlayer();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawHud();
  }

  function drawPlayer() {
    const p = w.player;
    const x = (p.x - cam.x) * TP;
    const y = (p.y - cam.y) * TP;
    const f = p.facing;
    const walk = p.onGround && Math.abs(p.vx) > 0.5 ? Math.sin(performance.now() / 80) : 0;
    if (p.hurtT > 0 && Math.floor(p.hurtT * 20) % 2) return;
    const pw = p.w * TP;
    const R = (dx, dy, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + (f > 0 ? dx : pw - dx - ww)), Math.round(y + dy), ww, hh); };
    R(2, 15, 3, 7 + walk * 1, "#2a2440"); R(7, 15, 3, 7 - walk * 1, "#2a2440");
    const armorCol = p.armor ? (p.armor.includes("cuivre") ? "#e8833a" : p.armor.includes("fer") ? "#c9b8a8" : "#ff2a6d") : "#fcee0a";
    R(1, 6, 10, 10, armorCol);
    R(2, 0, 8, 7, "#f0c8a8");
    R(1, 0, 10, 3, "#ff2a6d");
    R(6, 3, 4, 2, "#00f0ff");
    // objet en main (balancé quand on l'utilise)
    const slot = p.inv[p.sel];
    if (slot && icons[`c_${slot.id}`]) {
      const using = mouseDown && ["pick", "sword"].includes(S.ITEMS[slot.id].kind);
      const ang = using ? Math.sin(performance.now() / 60) * 1.2 : 0.3;
      ctx.save();
      ctx.translate(x + pw / 2 + f * 6, y + 11);
      ctx.scale(f, 1);
      ctx.rotate(ang);
      ctx.drawImage(icons[`c_${slot.id}`], 0, -14, 14, 14);
      ctx.restore();
    }
  }

  function drawMob(m) {
    const x = (m.x - cam.x) * TP;
    const y = (m.y - cam.y) * TP;
    const mw = m.w * TP;
    const mh = m.h * TP;
    if (x < -100 || x > VW + 100) return;
    const hurt = m.hurtT > 0;
    if (m.type === "rodeur") {
      ctx.fillStyle = hurt ? "#ffffff" : "#5a6270"; ctx.fillRect(x + 2, y + 6, mw - 4, mh - 6);
      ctx.fillStyle = hurt ? "#ffffff" : "#8a8f9e"; ctx.fillRect(x + 3, y, mw - 6, 8);
      ctx.fillStyle = "#ff2a6d"; ctx.fillRect(x + (m.facing > 0 ? mw - 8 : 4), y + 3, 4, 2);
    } else if (m.type === "gelee") {
      ctx.fillStyle = hurt ? "#ffffff" : "rgba(93,255,176,.8)";
      ctx.beginPath(); ctx.ellipse(x + mw / 2, y + mh * 0.6, mw / 2, mh * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#14101e"; ctx.fillRect(x + mw / 2 - 4, y + mh * 0.45, 2, 2); ctx.fillRect(x + mw / 2 + 2, y + mh * 0.45, 2, 2);
    } else if (m.type === "drone") {
      ctx.fillStyle = "#7a7a8a"; ctx.fillRect(x - 2, y, mw + 4, 2);
      ctx.fillStyle = hurt ? "#ffffff" : "#3a3f4a"; ctx.beginPath(); ctx.arc(x + mw / 2, y + mh / 2 + 2, mh / 2 + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff2a6d"; ctx.fillRect(x + mw / 2 - 2, y + mh / 2, 4, 3);
    } else if (m.type === "mere") {
      ctx.save(); ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 20;
      ctx.fillStyle = hurt ? "#ffffff" : "#2a2f3a"; ctx.beginPath(); ctx.ellipse(x + mw / 2, y + mh / 2, mw / 2, mh / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.arc(x + mw / 2, y + mh / 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#7a7a8a"; ctx.fillRect(x - 10, y + 2, mw + 20, 3);
    }
  }

  function drawHud() {
    const p = w.player;
    // barre d'objets
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 44;
      ctx.fillStyle = i === p.sel ? "rgba(252,238,10,.35)" : "rgba(10,8,20,.7)";
      ctx.fillRect(x, 10, 40, 40);
      ctx.strokeStyle = i === p.sel ? "#fcee0a" : "#3a3450"; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 11, 38, 38);
      const s = p.inv[i];
      if (s) {
        ctx.drawImage(icons[`c_${s.id}`], x + 8, 18, 24, 24);
        if (s.n > 1) { ctx.fillStyle = "#fff"; ctx.font = "11px 'Share Tech Mono', monospace"; ctx.textAlign = "right"; ctx.fillText(String(s.n), x + 38, 46); }
      }
      ctx.fillStyle = "#a3a3bb"; ctx.font = "10px 'Share Tech Mono', monospace"; ctx.textAlign = "left"; ctx.fillText(String(i + 1), x + 3, 21);
    }
    const sel = p.inv[p.sel];
    if (sel) { ctx.fillStyle = "#fff"; ctx.font = "14px 'Share Tech Mono', monospace"; ctx.textAlign = "left"; ctx.fillText(S.ITEMS[sel.id].name, 12, 66); }
    // vie
    ctx.fillStyle = "rgba(10,8,20,.7)"; ctx.fillRect(W - 230, 10, 220, 26);
    ctx.fillStyle = "#ff2a6d"; ctx.fillRect(W - 226, 14, 212 * (p.hp / p.maxHp), 18);
    ctx.fillStyle = "#fff"; ctx.font = "13px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
    ctx.fillText(`${Math.ceil(p.hp)} / ${p.maxHp}${S.defense(w) ? ` · déf ${S.defense(w)}` : ""}`, W - 120, 28);
    // heure, jour, profondeur
    const hours = Math.floor(((w.time * 24) + 6) % 24);
    const depth = Math.floor(p.y - w.surface[Math.max(0, Math.min(S.WW - 1, Math.floor(p.x)))]);
    ctx.textAlign = "right"; ctx.fillStyle = S.isNight(w) ? "#b77dff" : "#fcee0a";
    ctx.fillText(`Jour ${w.day} · ${String(hours).padStart(2, "0")}h · ${depth > 0 ? `profondeur ${depth}` : "surface"}`, W - 12, 54);
    // boss
    if (w.boss) {
      ctx.fillStyle = "rgba(10,8,20,.8)"; ctx.fillRect(W / 2 - 200, H - 40, 400, 22);
      ctx.fillStyle = "#ff2a6d"; ctx.fillRect(W / 2 - 196, H - 36, 392 * (w.boss.hp / S.MOBS.mere.hp), 14);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("DRONE-MÈRE", W / 2, H - 46);
    }
    // messages
    ctx.textAlign = "left"; ctx.font = "15px 'Share Tech Mono', monospace";
    w.msgs.forEach((m, i) => { ctx.fillStyle = "#000"; ctx.fillText(m.text, 13, 91 + i * 20); ctx.fillStyle = i ? "#e0e0f0" : "#fcee0a"; ctx.fillText(m.text, 12, 90 + i * 20); });
    if (p.dead) {
      ctx.fillStyle = "rgba(40,0,10,.5)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ff2a6d"; ctx.font = "700 48px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Tu t'es effondré…", W / 2, H / 2);
    }
  }

  /* ---------- Inventaire et artisanat (HTML) ---------- */

  function slotEl(i) {
    const p = w.player;
    const s = p.inv[i];
    const kids = s ? [h("img", { src: icons[s.id], alt: "", width: "28", height: "28" }), s.n > 1 ? h("small", {}, String(s.n)) : null] : [];
    return h("button", {
      class: `pf-slot${i === p.sel ? " is-sel" : ""}${held === i ? " is-held" : ""}${i < 9 ? " is-hot" : ""}`, type: "button", title: s ? `${S.ITEMS[s.id].name}${s.n > 1 ? ` ×${s.n}` : ""}` : "Vide",
      onclick: () => {
        if (held !== null) { const a = p.inv[held]; p.inv[held] = p.inv[i]; p.inv[i] = a; held = null; }
        else if (s && S.ITEMS[s.id].kind === "armor" && i >= 9) S.equip(w, i);
        else if (i < 9 && !s) p.sel = i;
        else if (s) held = i;
        renderInv(true);
      },
      ondblclick: () => { if (s && S.ITEMS[s.id].kind === "armor") { held = null; S.equip(w, i); renderInv(true); } }
    }, kids);
  }

  function renderInv(force = false) {
    if (!w) return;
    const p = w.player;
    const sig = JSON.stringify([p.inv, p.sel, held, p.armor, showInv, S.RECIPES.map((r) => S.canCraft(w, r))]);
    if (!force && sig === lastInvSig) return;
    lastInvSig = sig;
    if (!showInv) { invEl.replaceChildren(h("button", { class: "button button-secondary", type: "button", onclick: () => { showInv = true; renderInv(true); } }, "Ouvrir l'inventaire et l'artisanat (E)")); return; }
    const recipes = S.RECIPES.map((r, i) => ({ r, i, ok: S.canCraft(w, r) })).sort((a, b) => Number(b.ok) - Number(a.ok));
    invEl.replaceChildren(
      h("section", { class: "pf-box chamfer" },
        h("h3", { class: "subhead" }, "Inventaire"),
        h("p", { class: "pf-note" }, "Clic sur un objet puis sur une autre case pour le déplacer. Les 9 premières cases forment la barre d'objets. Double-clic sur une armure pour l'équiper."),
        h("div", { class: "pf-grid" }, p.inv.map((_, i) => slotEl(i))),
        h("p", { class: "pf-note" }, `Armure équipée : ${p.armor ? `${S.ITEMS[p.armor].name} (défense ${S.ITEMS[p.armor].def})` : "aucune"}`)),
      h("section", { class: "pf-box chamfer" },
        h("h3", { class: "subhead" }, "Artisanat"),
        h("p", { class: "pf-note" }, "Certaines recettes demandent d'être près d'un établi ou d'une forge."),
        h("ul", { class: "pf-recipes" }, recipes.map(({ r, i, ok }) => h("li", { class: ok ? "is-ok" : "" },
          h("img", { src: icons[r.out], alt: "", width: "24", height: "24" }),
          h("span", { class: "pf-rname" }, `${S.ITEMS[r.out].name}${r.n > 1 ? ` ×${r.n}` : ""}`),
          h("span", { class: "pf-rneed" }, Object.entries(r.need).map(([id, n]) => `${n} ${S.ITEMS[id].name.toLowerCase()} (${S.countItem(w, id)})`).join(" · "), r.at ? ` · près ${r.at === "etabli" ? "d'un établi" : "d'une forge"}` : ""),
          h("button", { class: "button button-secondary pf-craft", type: "button", disabled: !ok, onclick: () => { S.craft(w, i); renderInv(true); } }, "Fabriquer"))))));
  }

  function renderPanel() {
    const st = sv();
    panelEl.replaceChildren(
      h("div", { class: "pf-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { persist(); S.msg(w, "Monde sauvegardé."); } }, "Sauvegarder"),
        h("button", { class: "button button-secondary", type: "button", onclick: newWorld }, "Nouveau monde")),
      h("p", { class: "pf-note" }, `Profondeur max : ${st.bestDepth} · Drone-mère vaincue : ${st.bossKills} fois · récompenses aux profondeurs 30, 60, 90 et 115, et contre la Drone-mère (balise à fabriquer à la forge, à utiliser la nuit).`));
  }

  /* ---------- Boucle ---------- */

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const input = {
      left: keys.has("left") || touch.left, right: keys.has("right") || touch.right, jump: keys.has("jump") || touch.jump,
      use: mouseDown, aim, hot: hotQueued
    };
    hotQueued = null;
    const evs = S.update(w, input, dt);
    if (evs.length) checkRewards(evs);
    lightT -= dt;
    if (lightT <= 0) {
      lightT = 0.1;
      S.computeLight(w, Math.floor(cam.x) - 12, Math.floor(cam.y) - 12, Math.floor(cam.x) + VT_X + 12, Math.floor(cam.y) + VT_Y + 12);
    }
    saveT += dt;
    if (saveT > 15) { saveT = 0; persist(); }
    draw();
    if (Math.floor(now / 300) !== Math.floor((now - dt * 1000) / 300)) renderInv();
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener("pagehide", () => { if (w) persist(); });

  return {
    activate() {
      active = true;
      ensureWorld();
      S.computeLight(w, 0, 0, S.WW - 1, S.WH - 1);
      renderInv(true);
      renderPanel();
      last = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      keys.clear();
      mouseDown = false;
      persist();
    }
  };
}
