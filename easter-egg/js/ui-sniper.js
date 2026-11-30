// js/ui-sniper.js — interface de « Lunette » (la logique est dans sniper.js).
// La scène est dessinée en formes vectorielles (pas en image) pour rester nette dans la lunette :
// on la dessine une fois normalement, puis une seconde fois agrandie dans un cercle découpé (clip).
// Le réticule est gradué en mils : une graduation = MIL × zoom pixels, quelle que soit la distance.
// Commandes : clic gauche = ouvrir la lunette puis tirer · clic droit ou E = fermer / ouvrir la lunette ·
// Maj ou Espace (maintenus) = retenir son souffle · molette = zoom de la lunette.

import * as S from "./sniper.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = S.W;
const H = S.H;
const R_SCOPE = 205;

export function createSniperUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let m = null;
  let idx = 0;
  let screen = "menu";
  let scoped = false;
  let zoom = 4.5;
  let breathKey = false;
  let result = null;
  let recoil = 0;
  const mouse = { x: W / 2, y: H / 2 };
  const sway = { x: 0, y: 0 };
  let decor = null;

  const sv = () => wallet.data.sniper;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "sn-canvas", tabindex: "0", "aria-label": "Lunette : vue depuis le toit" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const tbtn = (label, on, off) => {
    const b = h("button", { class: "sn-tbtn", type: "button" }, label);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); on(); });
    if (off) for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, off);
    return b;
  };
  const touchEl = h("div", { class: "sn-touch" },
    tbtn("Souffle", () => { breathKey = true; }, () => { breathKey = false; }),
    tbtn("Tirer", () => shoot()),
    tbtn("Lunette", () => { scoped = !scoped; }));
  const stage = h("div", { class: "sn-stage chamfer" }, canvas, touchEl);
  const panelEl = h("div", { class: "sn-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Tir de précision depuis un toit de Night City, avec un fusil à fléchettes neurales (la cible s'endort). Lis les indices, trouve la bonne personne dans la foule et endors-la sans toucher de civil. ",
      "La fléchette tombe et dérive avec le vent : vise au-dessus de la tête (le réticule est gradué en mils, voir la table en bas à droite), contre le vent, et devant une cible qui marche. ",
      "Clic gauche : lunette puis tir · clic droit ou E : lunette · Maj ou Espace maintenus : retenir son souffle (quelques secondes) · molette : zoom. Un tir raté affole la foule et la cible s'enfuit."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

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
    if (screen !== "play") return;
    e.preventDefault();
    if (e.button === 2) { scoped = !scoped; return; }
    if (!scoped) { scoped = true; return; }
    if (e.pointerType === "mouse") shoot();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { if (screen !== "play" || !scoped) return; e.preventDefault(); zoom = Math.max(3, Math.min(8, zoom + (e.deltaY < 0 ? 0.5 : -0.5))); }, { passive: false });
  document.addEventListener("keydown", (e) => {
    if (!active || screen !== "play" || e.target.closest?.("input, textarea, select")) return;
    if (e.key === "Shift" || e.code === "Space") { breathKey = true; e.preventDefault(); }
    else if (e.key.toLowerCase() === "e") { scoped = !scoped; e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { if (e.key === "Shift" || e.code === "Space") breathKey = false; });
  window.addEventListener("blur", () => { breathKey = false; });

  const aim = () => ({ x: mouse.x + sway.x, y: mouse.y + sway.y });

  function shoot() {
    if (screen !== "play" || !m || m.over || !scoped) return;
    const a = aim();
    if (S.fire(m, a.x, a.y)) { sfx("pistol"); recoil = 1; }
  }

  /* ---------- Décor (tiré au sort une fois) ---------- */

  function makeDecor() {
    let seed = 4242;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const towers = [];
    for (let x = -20; x < W + 40;) {
      const w = 40 + r() * 70, hgt = 120 + r() * 170;
      const wins = [];
      for (let k = 0; k < 40; k++) if (r() < 0.6) wins.push([x + 4 + r() * (w - 8), 250 - hgt + 6 + r() * (hgt - 10), r() < 0.5 ? "#fcee0a" : r() < 0.5 ? "#00f0ff" : "#ff2a6d"]);
      towers.push({ x, w, h: hgt, wins });
      x += w + r() * 14;
    }
    const signs = [[140, 120, "#ff2a6d", "RAMEN"], [470, 90, "#00f0ff", "HOTEL"], [780, 130, "#fcee0a", "24/7"]];
    const lamps = [80, 330, 590, 860];
    const stalls = [[60, "#ff2a6d"], [250, "#00f0ff"], [460, "#fcee0a"], [690, "#5dffb0"], [880, "#b026ff"]];
    const tables = [120, 260, 400, 560, 700, 840];
    const cars = [[210, "#3a3a4a"], [720, "#4a2a3a"]];
    const flyers = Array.from({ length: 4 }, (_, i) => ({ y: 60 + i * 35, x: r() * W, v: (r() < 0.5 ? -1 : 1) * (20 + r() * 40) }));
    return { towers, signs, lamps, stalls, tables, cars, flyers };
  }

  /* ---------- Dessin de la scène (coordonnées de la scène) ---------- */

  function drawPed(p) {
    const L = S.LAYERS[p.layer];
    const s = p.scale;
    const coat = S.COATS.find((c) => c.id === p.coat).color;
    const x = p.x, gy = L.y;
    ctx.save();
    if (p.asleep) {
      // endormi : allongé par terre, avec des « z »
      ctx.fillStyle = coat; ctx.fillRect(x - 0.9 * s, gy - 0.3 * s, 1.3 * s, 0.3 * s);
      ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(x + 0.55 * s, gy - 0.16 * s, 0.13 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.max(6, 0.35 * s)}px Rajdhani, sans-serif`; ctx.textAlign = "center";
      ctx.fillText("z", x + 0.7 * s, gy - 0.6 * s - (m.t * 4 % 3)); ctx.restore(); return;
    }
    const walk = p.state === "walk" || p.flee;
    const swing = walk ? Math.sin(p.phase * 6) * 0.18 * s : 0;
    // jambes
    ctx.strokeStyle = "#15151c"; ctx.lineWidth = 0.13 * s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - 0.07 * s, gy - 0.85 * s); ctx.lineTo(x - 0.07 * s + swing, gy);
    ctx.moveTo(x + 0.07 * s, gy - 0.85 * s); ctx.lineTo(x + 0.07 * s - swing, gy); ctx.stroke();
    // manteau
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(x - 0.2 * s, gy - 1.5 * s); ctx.lineTo(x + 0.2 * s, gy - 1.5 * s);
    ctx.lineTo(x + 0.26 * s, gy - 0.7 * s); ctx.lineTo(x - 0.26 * s, gy - 0.7 * s); ctx.closePath(); ctx.fill();
    // sac
    if (p.bag === "mallette") { ctx.fillStyle = "#2a1a10"; ctx.fillRect(x + p.dir * 0.22 * s - 0.1 * s, gy - 0.95 * s, 0.22 * s, 0.17 * s); }
    else if (p.bag === "sac") { ctx.fillStyle = "#3a3a2a"; ctx.fillRect(x - p.dir * 0.28 * s - 0.08 * s, gy - 1.45 * s, 0.16 * s, 0.4 * s); }
    else if (p.bag === "parapluie") {
      ctx.strokeStyle = "#ccc"; ctx.lineWidth = 0.04 * s; ctx.beginPath(); ctx.moveTo(x + p.dir * 0.2 * s, gy - 1.2 * s); ctx.lineTo(x + p.dir * 0.2 * s, gy - 2.1 * s); ctx.stroke();
      ctx.fillStyle = "#2a2a6a"; ctx.beginPath(); ctx.arc(x + p.dir * 0.2 * s, gy - 2.1 * s, 0.45 * s, Math.PI, 0); ctx.fill();
    }
    // tête
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(x, gy - 1.64 * s, 0.13 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x - p.dir * 0.02 * s, gy - 1.68 * s, 0.13 * s, Math.PI, 0); ctx.fill();
    if (p.hat === "casquette") { ctx.fillStyle = "#c0392b"; ctx.fillRect(x - 0.13 * s, gy - 1.8 * s, 0.26 * s, 0.08 * s); ctx.fillRect(x + (p.dir > 0 ? 0.08 : -0.2) * s, gy - 1.74 * s, 0.12 * s, 0.03 * s); }
    else if (p.hat === "chapeau") { ctx.fillStyle = "#1a1a1a"; ctx.fillRect(x - 0.22 * s, gy - 1.76 * s, 0.44 * s, 0.04 * s); ctx.fillRect(x - 0.12 * s, gy - 1.92 * s, 0.24 * s, 0.17 * s); }
    else if (p.hat === "capuche") { ctx.fillStyle = coat; ctx.beginPath(); ctx.arc(x, gy - 1.66 * s, 0.17 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); }
    // yeux à implant
    ctx.fillStyle = "#00f0ff"; ctx.fillRect(x + p.dir * 0.05 * s, gy - 1.67 * s, 0.04 * s, 0.03 * s);
    ctx.restore();
  }

  function drawLayerDecor(li) {
    const L = S.LAYERS[li];
    const s = S.scaleOf(L);
    const y = L.y;
    if (li === 3) {
      // passerelle
      ctx.fillStyle = "#1a1828"; ctx.fillRect(0, y, W, 0.5 * s);
      ctx.fillStyle = "#10101a"; for (let x = 40; x < W; x += 180) ctx.fillRect(x, y + 0.5 * s, 0.6 * s, 30);
      ctx.strokeStyle = "#5a5878"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y - 1.1 * s); ctx.lineTo(W, y - 1.1 * s); ctx.stroke();
      for (let x = 0; x < W; x += 2 * s) { ctx.beginPath(); ctx.moveTo(x, y - 1.1 * s); ctx.lineTo(x, y); ctx.stroke(); }
      ctx.fillStyle = "#00f0ff"; for (let x = 60; x < W; x += 150) { ctx.fillRect(x, y - 3.2 * s, 0.15 * s, 3.2 * s); ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 8; ctx.fillRect(x - 0.2 * s, y - 3.3 * s, 0.55 * s, 0.25 * s); ctx.shadowBlur = 0; }
    } else if (li === 2) {
      // terrasse du club : sol, tables, guirlande
      ctx.fillStyle = "#1c1424"; ctx.fillRect(0, y, W, 0.6 * s);
      ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y - 3.4 * s + Math.sin(x / 40) * 4);
      ctx.stroke();
      for (let x = 10; x < W; x += 26) { ctx.fillStyle = ["#fcee0a", "#ff2a6d", "#00f0ff"][(x / 26) % 3 | 0]; ctx.fillRect(x, y - 3.4 * s + Math.sin(x / 40) * 4, 2, 2); }
      for (const tx of decor.tables) { ctx.fillStyle = "#3a2a3a"; ctx.fillRect(tx - 0.05 * s, y - 0.75 * s, 0.1 * s, 0.75 * s); ctx.fillStyle = "#5a4a5a"; ctx.fillRect(tx - 0.4 * s, y - 0.8 * s, 0.8 * s, 0.07 * s); }
    } else if (li === 1) {
      // marché : étals avec auvents
      ctx.fillStyle = "#161420"; ctx.fillRect(0, y, W, 0.6 * s);
      for (const [sx, col] of decor.stalls) {
        ctx.fillStyle = "#24202e"; ctx.fillRect(sx, y - 0.95 * s, 3 * s, 0.95 * s);
        ctx.fillStyle = col; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(sx - 0.2 * s, y - 2.5 * s); ctx.lineTo(sx + 3.2 * s, y - 2.5 * s); ctx.lineTo(sx + 3.4 * s, y - 2.1 * s); ctx.lineTo(sx - 0.4 * s, y - 2.1 * s); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#444"; ctx.fillRect(sx, y - 2.1 * s, 0.06 * s, 1.15 * s); ctx.fillRect(sx + 2.94 * s, y - 2.1 * s, 0.06 * s, 1.15 * s);
      }
    } else {
      // trottoir, voitures garées et lampadaires
      ctx.fillStyle = "#1a1922"; ctx.fillRect(0, y, W, H - y);
      ctx.fillStyle = "#2a2834"; ctx.fillRect(0, y, W, 0.25 * s);
      ctx.strokeStyle = "#fcee0a"; ctx.globalAlpha = 0.4; ctx.setLineDash([24, 18]); ctx.beginPath(); ctx.moveTo(0, y + 45); ctx.lineTo(W, y + 45); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      for (const [cx, col] of decor.cars) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y - 0.8 * s); ctx.lineTo(cx + 1 * s, y - 1.35 * s); ctx.lineTo(cx + 3 * s, y - 1.35 * s); ctx.lineTo(cx + 4 * s, y - 0.8 * s); ctx.lineTo(cx + 4.4 * s, y - 0.8 * s); ctx.lineTo(cx + 4.4 * s, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#88ccff"; ctx.globalAlpha = 0.5; ctx.fillRect(cx + 1.2 * s, y - 1.25 * s, 1.6 * s, 0.4 * s); ctx.globalAlpha = 1;
      }
    }
  }

  function drawLampsNear() {
    const L = S.LAYERS[0], s = S.scaleOf(L);
    for (const lx of decor.lamps) {
      ctx.fillStyle = "#24222e"; ctx.fillRect(lx, L.y - 6 * s, 0.14 * s, 6 * s);
      ctx.fillRect(lx, L.y - 6 * s, 1 * s, 0.12 * s);
      ctx.fillStyle = "#fff6c0"; ctx.shadowColor = "#fcee0a"; ctx.shadowBlur = 16;
      ctx.fillRect(lx + 0.7 * s, L.y - 5.9 * s, 0.35 * s, 0.12 * s); ctx.shadowBlur = 0;
    }
  }

  function drawScene() {
    // ciel et tours lointaines
    const gr = ctx.createLinearGradient(0, 0, 0, 300);
    gr.addColorStop(0, m?.C.rain ? "#06070e" : "#0c0618"); gr.addColorStop(1, m?.C.rain ? "#141a28" : "#2a0e2e");
    ctx.fillStyle = gr; ctx.fillRect(-W, -H, W * 3, H * 3);
    for (const t of decor.towers) {
      ctx.fillStyle = "#0b0a14"; ctx.fillRect(t.x, 250 - t.h, t.w, t.h + 30);
      for (const [wx, wy, c] of t.wins) { ctx.fillStyle = c; ctx.globalAlpha = 0.5; ctx.fillRect(wx, wy, 2, 3); }
      ctx.globalAlpha = 1;
    }
    for (const [sx, sy, col, txt] of decor.signs) {
      ctx.font = "700 22px Rajdhani, sans-serif"; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.textAlign = "left";
      ctx.fillText(txt, sx, sy); ctx.shadowBlur = 0;
    }
    for (const f of decor.flyers) { ctx.fillStyle = "#ff7a3d"; ctx.fillRect(f.x, f.y, 10, 3); ctx.fillStyle = "#fff"; ctx.fillRect(f.x + (f.v > 0 ? 9 : 0), f.y + 1, 2, 1); }
    // plans, du plus lointain au plus proche
    for (let li = S.LAYERS.length - 1; li >= 0; li--) {
      drawLayerDecor(li);
      for (const p of m.peds) if (p.layer === li && !p.gone) drawPed(p);
      for (const f of m.fx) if (f.layer === li) {
        ctx.globalAlpha = f.t;
        ctx.fillStyle = f.kind === "hit" ? "#5dffb0" : "#fcee0a";
        ctx.beginPath(); ctx.arc(f.x, f.y, 2 + (1 - f.t) * 6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    drawLampsNear();
    if (m.C.rain) {
      ctx.strokeStyle = "rgba(160,190,255,.25)"; ctx.lineWidth = 1; ctx.beginPath();
      const t = m.t;
      for (let i = 0; i < 160; i++) {
        const x = ((i * 97 + t * (60 + m.wind * 25)) % (W + 100)) - 50;
        const y = ((i * 53 + t * 520) % (H + 40)) - 20;
        ctx.moveTo(x, y); ctx.lineTo(x + m.wind * 1.5, y + 12);
      }
      ctx.stroke();
    }
  }

  /* ---------- Lunette et interface ---------- */

  function drawScope() {
    const a = aim();
    const mx = mouse.x, my = mouse.y;
    // assombrir le reste de l'écran
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.82)";
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(mx, my, R_SCOPE, 0, Math.PI * 2, true); ctx.fill("evenodd");
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, R_SCOPE, 0, Math.PI * 2); ctx.clip();
    ctx.translate(mx, my + recoil * 30); ctx.scale(zoom, zoom); ctx.translate(-a.x, -a.y);
    drawScene();
    ctx.restore();
    // réticule gradué en mils
    const step = S.MIL * zoom;
    ctx.save();
    ctx.strokeStyle = "rgba(10,10,10,.9)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(mx - R_SCOPE, my); ctx.lineTo(mx - 6, my); ctx.moveTo(mx + 6, my); ctx.lineTo(mx + R_SCOPE, my);
    ctx.moveTo(mx, my - R_SCOPE); ctx.lineTo(mx, my - 6); ctx.moveTo(mx, my + 6); ctx.lineTo(mx, my + R_SCOPE); ctx.stroke();
    ctx.font = "11px 'Share Tech Mono', monospace"; ctx.fillStyle = "rgba(255,240,120,.95)"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(255,240,120,.9)"; ctx.lineWidth = 1.2;
    for (let k = 1; k * step < R_SCOPE - 8; k++) {
      const len = k % 2 ? 4 : 8;
      ctx.beginPath(); ctx.moveTo(mx - len, my + k * step); ctx.lineTo(mx + len, my + k * step); ctx.stroke();      // chute
      ctx.beginPath(); ctx.moveTo(mx + k * step, my - len); ctx.lineTo(mx + k * step, my + len); ctx.stroke();      // vent →
      ctx.beginPath(); ctx.moveTo(mx - k * step, my - len); ctx.lineTo(mx - k * step, my + len); ctx.stroke();      // vent ←
      if (k % 2 === 0) { ctx.fillText(String(k), mx + 10, my + k * step); ctx.fillText(String(k), mx + k * step - 3, my + 16); }
    }
    ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.arc(mx, my, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#111"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(mx, my, R_SCOPE, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx, my, R_SCOPE + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawHud() {
    ctx.textBaseline = "top";
    // contrat et indices
    ctx.fillStyle = "rgba(8,6,14,.82)"; ctx.fillRect(10, 10, 300, 112);
    ctx.textAlign = "left"; ctx.font = "700 18px Rajdhani, sans-serif"; ctx.fillStyle = "#ff2a6d";
    ctx.fillText(`CIBLE · ${m.C.name.toUpperCase()}`, 18, 14);
    ctx.font = "13px 'Share Tech Mono', monospace"; ctx.fillStyle = "#e8e8f0";
    S.clueText(m).forEach((c, i) => ctx.fillText(`› ${c}`, 18, 38 + i * 19));
    // fléchettes et temps
    ctx.textAlign = "right"; ctx.fillStyle = "rgba(8,6,14,.82)"; ctx.fillRect(W - 190, 10, 180, 54);
    ctx.font = "700 20px Rajdhani, sans-serif"; ctx.fillStyle = m.timeLeft < 15 ? "#ff2a6d" : "#fff";
    ctx.fillText(`${Math.max(0, Math.ceil(m.timeLeft))} s`, W - 18, 14);
    ctx.fillStyle = "#5dffb0"; ctx.fillText("▮".repeat(m.ammo) + "▯".repeat(m.C.ammo - m.ammo), W - 18, 38);
    // vent, télémètre, souffle
    ctx.textAlign = "left"; ctx.fillStyle = "rgba(8,6,14,.82)"; ctx.fillRect(10, H - 74, 300, 64);
    ctx.font = "14px 'Share Tech Mono', monospace"; ctx.fillStyle = "#00f0ff";
    const arrow = m.wind > 0.05 ? "→" : m.wind < -0.05 ? "←" : "·";
    ctx.fillText(`Vent : ${Math.abs(m.wind).toFixed(1)} m/s ${arrow}`, 18, H - 68);
    const rng = S.rangeAt(aim().y);
    ctx.fillStyle = "#fcee0a"; ctx.fillText(`Télémètre : ${rng ? `${rng.d} m (${rng.name.toLowerCase()})` : "—"}`, 18, H - 48);
    ctx.fillStyle = "#8f8fb0"; ctx.fillText("Souffle", 18, H - 28);
    ctx.fillStyle = "#1a1826"; ctx.fillRect(84, H - 25, 210, 8);
    ctx.fillStyle = m.exhaust > 0 ? "#ff2a6d" : m.holding ? "#5dffb0" : "#2a6dff"; ctx.fillRect(84, H - 25, 210 * m.breath, 8);
    // table de tir
    ctx.fillStyle = "rgba(8,6,14,.82)"; ctx.fillRect(W - 300, H - 92, 290, 82);
    ctx.textAlign = "left"; ctx.font = "12px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Table de tir (mils à viser en plus)", W - 292, H - 86);
    ctx.fillStyle = "#fcee0a";
    const dl = S.LAYERS.map((L) => `${L.d} m : ${S.dropMil(L.d).toFixed(1).replace(".", ",")}`);
    ctx.fillText(`Chute  ${dl[0]} · ${dl[1]}`, W - 292, H - 66);
    ctx.fillText(`       ${dl[2]} · ${dl[3]}`, W - 292, H - 50);
    ctx.fillStyle = "#00f0ff";
    ctx.fillText(`Vent   ≈ ${S.driftMilPerMs(520).toFixed(2).replace(".", ",")} mil par m/s de vent`, W - 292, H - 30);
    if (!scoped && screen === "play") {
      ctx.textAlign = "center"; ctx.font = "15px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
      ctx.fillText("Clic : ouvrir la lunette", W / 2, H - 30);
    }
    if (screen === "end") {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(0, H / 2 - 70, W, 140);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "italic 700 56px Rajdhani, sans-serif";
      ctx.fillStyle = m.success ? "#5dffb0" : "#ff2a6d";
      ctx.fillText(m.success ? "CONTRAT REMPLI" : "CONTRAT ÉCHOUÉ", W / 2, H / 2 - 18);
      ctx.font = "16px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
      ctx.fillText(m.success ? `Cible endormie à ${m.distance} m · score ${fmt(S.missionScore(m))}` : m.reason, W / 2, H / 2 + 30);
    }
  }

  function drawIdle() {
    if (!m) { m = S.newMission(0); m.peds.forEach((p) => { p.isTarget = false; }); }
    S.update(m, 1 / 60, {});
    m.timeLeft = 999;
    drawScene();
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 150, W, 140);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "italic 700 90px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 24;
    ctx.fillText("LUNETTE", W / 2, 205); ctx.shadowBlur = 0;
    ctx.font = "16px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Choisis un contrat sous l'écran", W / 2, 262);
  }

  /* ---------- Boucle ---------- */

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!decor) decor = makeDecor();
    for (const f of decor.flyers) { f.x += f.v * dt; if (f.x < -20) f.x = W + 10; if (f.x > W + 20) f.x = -10; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (screen === "menu") drawIdle();
    else {
      if (screen === "play") {
        const ev = S.update(m, dt, { breath: breathKey && scoped });
        for (const e of ev) {
          if (e === "success") { sfx("pickup"); end(); }
          else if (e === "civilian" || e === "fail") { sfx("death"); end(); }
          else if (e === "miss") sfx("glass");
          else if (e === "exhale") sfx("empty");
        }
        // tremblement de la visée (respiration), en mils
        const A = S.swayMil(m) * S.MIL;
        const t = m.t;
        const k = prefersReducedMotion() ? 0.6 : 1;
        sway.x = A * k * (Math.sin(t * 0.9) * 0.8 + Math.sin(t * 2.3) * 0.35);
        sway.y = A * k * (Math.cos(t * 1.3) * 0.7 + Math.sin(t * 3.1) * 0.25);
        recoil = Math.max(0, recoil - dt * 4);
      }
      drawScene();
      if (scoped && screen === "play") drawScope();
      drawHud();
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Contrats ---------- */

  function start(i) {
    idx = i;
    m = S.newMission(i);
    screen = "play";
    scoped = false;
    result = null;
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function end() {
    screen = "end";
    scoped = false;
    const st = sv();
    let credits = 0, blue = 0, first = false, record = false;
    if (m.success) {
      const sc = S.missionScore(m);
      if (idx === null) {
        st.random++;
        record = sc > st.randomBest; st.randomBest = Math.max(st.randomBest, sc);
        credits = Math.round(sc / 2) + wealthBonus(wallet.credits, 0.003);
      } else {
        first = !st.done[idx];
        record = !first && sc > (st.best[idx] || 0);
        st.best[idx] = Math.max(st.best[idx] || 0, sc);
        st.done[idx] = true;
        if (idx + 1 >= st.unlocked && idx + 1 < S.CONTRACTS.length) st.unlocked = idx + 2;
        credits = first ? 1500 * (idx + 1) + wealthBonus(wallet.credits, 0.004 * (idx + 1)) : Math.round(sc / 3);
        if (first) blue = idx === S.CONTRACTS.length - 1 ? 3 : 1;
      }
      wallet.addCredits(credits);
      if (blue) wallet.addBlue(blue);
    }
    wallet.saveSniper();
    result = { success: m.success, credits, blue, first, record, score: S.missionScore(m), reason: m.reason, last: idx === S.CONTRACTS.length - 1 };
    renderPanel();
  }

  function renderPanel() {
    const st = sv();
    const kids = [];
    if (screen === "end" && result) {
      kids.push(h("div", { class: "sn-end chamfer" },
        h("h3", { class: "subhead" }, result.success ? (result.last && result.first ? "Le dernier contrat est rempli." : "Contrat rempli") : "Contrat échoué"),
        h("p", {}, result.success ? `Score ${fmt(result.score)}${result.record ? " · nouveau record !" : ""} · +${fmtShort(result.credits)} crédits${result.blue ? ` · +${result.blue} ●` : ""}${result.last && result.first ? " · carte « La Tireuse » débloquée dans Duel Néon" : ""}` : result.reason),
        h("div", { class: "sn-actions" },
          h("button", { class: "button button-primary", type: "button", onclick: () => start(idx) }, "Recommencer"),
          result.success && idx !== null && idx + 1 < S.CONTRACTS.length ? h("button", { class: "button button-secondary", type: "button", onclick: () => start(idx + 1) }, "Contrat suivant") : null)));
    }
    kids.push(h("div", { class: "sn-contracts" }, ...S.CONTRACTS.map((C, i) => {
      const locked = i >= st.unlocked;
      return h("button", { class: `sn-contract chamfer${st.done[i] ? " is-done" : ""}`, type: "button", disabled: locked, onclick: () => start(i) },
        h("span", { class: "sn-c-n" }, `Contrat ${i + 1}${st.done[i] ? " ✓" : ""}`),
        h("span", { class: "sn-c-name" }, locked ? "Verrouillé" : C.name),
        h("span", { class: "sn-c-text" }, locked ? "Remplis le contrat précédent." : C.text),
        st.best[i] ? h("span", { class: "sn-c-best" }, `Record ${fmt(st.best[i])}`) : null);
    })));
    kids.push(h("div", { class: "sn-actions" },
      h("button", { class: "button button-secondary", type: "button", disabled: !st.done[S.CONTRACTS.length - 1], title: st.done[S.CONTRACTS.length - 1] ? "" : "Termine les 8 contrats pour débloquer les contrats libres", onclick: () => start(null) }, "Contrat libre"),
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveSniper(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "sn-note" },
      `Contrats remplis : ${Object.keys(st.done).length} / ${S.CONTRACTS.length}${st.random ? ` · contrats libres : ${st.random} (record ${fmt(st.randomBest)})` : ""}. `,
      "Premier succès d'un contrat : 1 ● (3 ● pour le dernier). Exemple : à 520 m, sans vent, vise environ 4,5 mils au-dessus du centre de la cible."));
    panelEl.replaceChildren(...kids.filter(Boolean));
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; breathKey = false; scoped = false; },
  };
}
