// js/garden-art.js — dessins de « Potager Néon » (plantes, rôdeurs, décors, effets), au canvas.
// Tout est dessiné en vectoriel (formes simples, dégradés, lueurs néon) : aucune image externe.

import { ROWS, COLS, PLANTS, ENEMIES, WORLDS } from "./garden.js";

export const W = 1000;
export const H = 560;
export const BX = 110;   // bord gauche du terrain (px)
export const BY = 92;    // haut du terrain
export const CW = 88;    // largeur d'une case
export const CH = 92;    // hauteur d'une case

export const cellX = (c) => BX + c * CW;
export const rowY = (r) => BY + r * CH;
export const xPx = (x) => BX + x * CW;

const TAU = Math.PI * 2;

function ell(ctx, x, y, rx, ry, fill, stroke = null, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function rrect(ctx, x, y, w, h, r, fill, stroke = null, lw = 2) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function glow(ctx, color, blur, fn) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  fn();
  ctx.restore();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * (1 + k))));
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}
const OUT = "#14101e";

/* =========================================================
   DÉCOR (dessiné une fois par niveau)
========================================================= */

const BG = {
  toit:   { a: "#4f9a4a", b: "#5aa852", sky1: "#1a0f3a", sky2: "#ff6ab0", edge: "#3a2a4a", wall: "#2a2140", trim: "#05d9e8" },
  desert: { a: "#d8b46a", b: "#e2c07a", sky1: "#2a1430", sky2: "#ff9a4a", edge: "#8a5a2a", wall: "#6a4a2a", trim: "#ffb03a" },
  usine:  { a: "#5a5a62", b: "#66666e", sky1: "#14141e", sky2: "#fcee0a", edge: "#2a2a30", wall: "#1e1e26", trim: "#fcee0a" },
  data:   { a: "#1e1e3a", b: "#242448", sky1: "#05030a", sky2: "#8a6cff", edge: "#101024", wall: "#0c0c1c", trim: "#8a6cff" }
};

export function renderBackground(def) {
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const th = BG[def.world] || BG.toit;
  // ciel / ville
  const sky = ctx.createLinearGradient(0, 0, 0, BY + 10);
  sky.addColorStop(0, th.sky1); sky.addColorStop(1, shade(th.sky2, -0.55));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, BY);
  ctx.fillStyle = shade(th.edge, -0.25); ctx.fillRect(0, BY, W, H - BY);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let x = 0; x < W; x += 26 + rnd() * 30) {
    const h = 25 + rnd() * 55;
    ctx.fillStyle = shade(th.sky1, 0.4 + rnd() * 0.3);
    ctx.fillRect(x, BY - h, 22 + rnd() * 26, h);
    for (let k = 0; k < 4; k++) if (rnd() < 0.6) { ctx.fillStyle = rnd() < 0.5 ? th.sky2 : "#05d9e8"; ctx.globalAlpha = 0.6; ctx.fillRect(x + 4 + rnd() * 14, BY - h + 6 + rnd() * (h - 12), 3, 2); ctx.globalAlpha = 1; }
  }
  if (def.world === "desert") { for (const [x, s] of [[520, 70], [700, 50], [860, 90]]) { ctx.fillStyle = "#6a3a2a"; ctx.beginPath(); ctx.moveTo(x - s, BY); ctx.lineTo(x, BY - s * 0.8); ctx.lineTo(x + s, BY); ctx.fill(); } }
  // terrain : damier
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const open = def.lanes.includes(r);
    const x = cellX(c), y = rowY(r);
    ctx.fillStyle = open ? ((r + c) % 2 ? th.a : th.b) : shade(th.edge, -0.1);
    ctx.fillRect(x, y, CW, CH);
    if (!open) { ctx.fillStyle = "rgba(0,0,0,.25)"; for (let k = 0; k < 4; k++) ctx.fillRect(x + 8 + k * 20, y + 20 + (k % 2) * 30, 12, 6); continue; }
    if (def.world === "toit") { ctx.fillStyle = "rgba(255,255,255,.05)"; for (let k = 0; k < 6; k++) ctx.fillRect(x + 6 + ((k * 37 + r * 11) % 76), y + 8 + ((k * 53 + c * 7) % 76), 2, 5); }
    if (def.world === "usine") { ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, CW - 6, CH - 6); for (const [dx, dy] of [[8, 8], [CW - 10, 8], [8, CH - 10], [CW - 10, CH - 10]]) ell(ctx, x + dx, y + dy, 2.5, 2.5, "#8a8a96"); }
    if (def.world === "data") { ctx.strokeStyle = "rgba(138,108,255,.25)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + CH / 2); ctx.lineTo(x + CW / 2, y + CH / 2); ctx.lineTo(x + CW / 2, y + CH); ctx.stroke(); ell(ctx, x + CW / 2, y + CH / 2, 3, 3, "rgba(138,108,255,.5)"); }
    if (def.world === "desert") { ctx.fillStyle = "rgba(120,80,30,.12)"; ctx.beginPath(); ctx.ellipse(x + 30 + (c * 13) % 30, y + 60, 22, 5, 0, 0, TAU); ctx.fill(); }
  }
  // dalles d'énergie
  for (const [k, kind] of Object.entries(def.tiles)) {
    const [r, c] = k.split(",").map(Number);
    const x = cellX(c), y = rowY(r);
    const col = kind === "a" ? "#05d9e8" : "#ff2a6d";
    ctx.fillStyle = `${col}33`; ctx.fillRect(x + 4, y + 4, CW - 8, CH - 8);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(x + 5, y + 5, CW - 10, CH - 10);
    ctx.fillStyle = col; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(kind === "a" ? "◆" : "●", x + CW / 2, y + CH - 12);
  }
  // bordure, maison
  ctx.fillStyle = th.edge; ctx.fillRect(BX - 6, BY, 6, ROWS * CH);
  ctx.fillStyle = th.wall; ctx.fillRect(0, BY - 20, BX - 46, H - BY + 20);
  ctx.fillStyle = shade(th.wall, 0.3); for (let y = BY; y < H; y += 24) ctx.fillRect(0, y, BX - 46, 2);
  ctx.fillStyle = th.trim; ctx.fillRect(BX - 50, BY - 20, 4, H - BY + 20);
  rrect(ctx, 14, BY + 2 * CH + 10, 36, 62, 4, "#3a2a1a", OUT, 3);
  ell(ctx, 42, BY + 2 * CH + 44, 3, 3, th.trim);
  // allée d'arrivée
  ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(BX + COLS * CW, BY, W - BX - COLS * CW, ROWS * CH);
  for (let r = 0; r < ROWS; r++) { ctx.fillStyle = "rgba(255,255,255,.04)"; ctx.fillRect(BX + COLS * CW, rowY(r) + CH - 2, W, 2); }
  return cv;
}

/* =========================================================
   PLANTES
   (x, y) = centre bas de la case ; t = temps ; p = la plante (peut être null pour une icône)
========================================================= */

function stem(ctx, x, y, h, col = "#2e8a3a", sway = 0) {
  ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway, y - h / 2, x + sway * 1.5, y - h); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway, y - h / 2, x + sway * 1.5, y - h); ctx.stroke();
}
function leaf(ctx, x, y, dir, size = 16, col = "#3fae4a") {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.6, -size * 0.7, size * 1.3, -size * 0.2); ctx.quadraticCurveTo(size * 0.6, size * 0.35, 0, 0);
  ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = shade(col.startsWith("#") ? col : "#3fae4a", 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, -1); ctx.lineTo(size, -size * 0.25); ctx.stroke();
  ctx.restore();
}
function eyes(ctx, x, y, gap = 9, col = "#05d9e8", blink = false, look = 1) {
  for (const s of [-1, 1]) {
    if (blink) { ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + s * gap - 4, y); ctx.lineTo(x + s * gap + 4, y); ctx.stroke(); continue; }
    ell(ctx, x + s * gap, y, 5, 6, "#ffffff", OUT, 2);
    glow(ctx, col, 6, () => ell(ctx, x + s * gap + look * 1.5, y + 0.5, 2.6, 3.2, col));
    ell(ctx, x + s * gap + look * 1.5 - 1, y - 1.5, 1, 1, "#ffffff");
  }
}
function mouth(ctx, x, y, w = 6, open = 0) {
  ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath();
  if (open > 0) { ell(ctx, x, y + 1, w * 0.6, 2 + open * 4, "#3a0a1a", OUT, 2); return; }
  ctx.arc(x, y - 2, w, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
}

export function drawPlant(ctx, id, x, y, t, p = null, scale = 1) {
  const P = PLANTS[id];
  const sway = Math.sin(t * 2 + (p ? p.c * 1.7 + p.r : 0)) * 2.5;
  const shot = p?.shotT !== undefined && t - p.shotT < 0.15 ? 1 - (t - p.shotT) / 0.15 : 0;
  const blink = Math.sin(t * 0.9 + (p?.uid || 0)) > 0.985;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (p?.off > 0) ctx.filter = "grayscale(1) brightness(.7)";
  ell(ctx, 0, -2, 26, 7, "rgba(0,0,0,.25)");
  switch (id) {
    case "heliofleur": case "heliodouble": {
      const heads = id === "heliodouble" ? [[-13, -52, 0.8], [13, -58, 0.8]] : [[0, -56, 1]];
      stem(ctx, 0, 0, 40, "#2e8a3a", sway);
      leaf(ctx, 0, -12, -1, 15); leaf(ctx, 0, -16, 1, 15);
      for (const [hx, hy, s] of heads) {
        const cx = hx + sway, cy = hy;
        const pulse = 1 + Math.sin(t * 3 + hx) * 0.04;
        glow(ctx, P.color, 18, () => {
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU + t * 0.4;
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
            ctx.beginPath(); ctx.ellipse(0, -22 * s * pulse, 6 * s, 11 * s, 0, 0, TAU);
            ctx.fillStyle = k % 2 ? P.color : shade(P.color, -0.1); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
            ctx.restore();
          }
        });
        ell(ctx, cx, cy, 16 * s, 16 * s, "#7a4a1a", OUT, 2.5);
        ell(ctx, cx, cy, 12 * s, 12 * s, "#9a6028");
        eyes(ctx, cx, cy - 3 * s, 6 * s, "#ff2a6d", blink);
        mouth(ctx, cx, cy + 6 * s, 5 * s);
      }
      break;
    }
    case "pistil": case "double": case "cryo": {
      const col = id === "cryo" ? "#6ac8ff" : id === "double" ? "#2fb86a" : "#4ccf6a";
      stem(ctx, 0, 0, 34, "#2e8a3a", sway * 0.5);
      leaf(ctx, 0, -6, -1, 14); leaf(ctx, 0, -8, 1, 13);
      const hx = sway * 0.7 - shot * 4, hy = -46;
      if (id === "double") { leaf(ctx, hx - 16, hy - 12, -1, 14, "#1f8a4a"); leaf(ctx, hx - 14, hy - 4, -1, 12, "#1f8a4a"); }
      if (id === "cryo") for (const [dx, dy] of [[-18, -10], [-12, -20], [-2, -24]]) { ctx.fillStyle = "#d8f4ff"; ctx.beginPath(); ctx.moveTo(hx + dx, hy + dy + 8); ctx.lineTo(hx + dx + 4, hy + dy - 6); ctx.lineTo(hx + dx + 8, hy + dy + 8); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke(); }
      ell(ctx, hx, hy, 19, 18, col, OUT, 2.5);
      // canon
      rrect(ctx, hx + 10, hy - 8, 18 + shot * -3, 15, 6, shade(col, -0.15), OUT, 2.5);
      glow(ctx, id === "cryo" ? "#8ff0ff" : "#b6ff6a", 10, () => ell(ctx, hx + 27, hy - 0.5, 5, 6, id === "cryo" ? "#8ff0ff" : "#b6ff6a", OUT, 2));
      ell(ctx, hx - 6, hy - 8, 6, 4, "rgba(255,255,255,.35)");
      eyes(ctx, hx + 2, hy - 3, 0, id === "cryo" ? "#ffffff" : "#05d9e8", blink, 1);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 4, hy - 16); ctx.lineTo(hx - 10, hy - 26); ctx.stroke();
      glow(ctx, "#ff2a6d", 6, () => ell(ctx, hx - 10, hy - 27, 2.5, 2.5, "#ff2a6d"));
      break;
    }
    case "noix": {
      const cracks = p ? (p.hp < p.max / 3 ? 2 : p.hp < (p.max * 2) / 3 ? 1 : 0) : 0;
      const wob = Math.sin(t * 1.5) * 1;
      ell(ctx, wob, -36, 28, 36, "#b07a3a", OUT, 3);
      ell(ctx, wob - 8, -48, 10, 12, "rgba(255,255,255,.15)");
      for (const [dx, dy] of [[-18, -60], [18, -60], [-22, -20], [22, -20]]) ell(ctx, wob + dx, dy, 2.5, 2.5, "#e0c090", OUT, 1);
      eyes(ctx, wob + 2, -42, 9, "#05d9e8", blink, -0.6);
      mouth(ctx, wob + 2, -26, 5);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      if (cracks >= 1) { ctx.beginPath(); ctx.moveTo(wob + 10, -70); ctx.lineTo(wob + 4, -58); ctx.lineTo(wob + 12, -52); ctx.stroke(); }
      if (cracks >= 2) { ctx.beginPath(); ctx.moveTo(wob - 20, -14); ctx.lineTo(wob - 12, -22); ctx.lineTo(wob - 18, -32); ctx.stroke(); }
      if (p?.armor > 0) { ctx.globalAlpha = 0.85; rrect(ctx, wob - 26, -64, 52, 50, 8, "#9aa4b8", OUT, 3); ctx.globalAlpha = 1; for (const [dx, dy] of [[-18, -56], [18, -56], [-18, -22], [18, -22]]) ell(ctx, wob + dx, dy, 3, 3, "#e8eef8", OUT, 1.5); }
      break;
    }
    case "mine": {
      const armed = !p || p.arm <= 0;
      if (!armed) { ell(ctx, 0, -6, 22, 9, "#6a4a2a", OUT, 2); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -22); ctx.stroke(); ell(ctx, 0, -24, 3, 3, "#5a5a5a"); break; }
      ell(ctx, 0, -14, 22, 16, "#d9a05a", OUT, 2.5);
      for (const [dx, dy] of [[-10, -18], [8, -8], [12, -20]]) ell(ctx, dx, dy, 2, 1.5, "#a87040");
      eyes(ctx, 0, -16, 7, "#ff2a6d", false, 0);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -40); ctx.stroke();
      const on = Math.floor(t * 3) % 2 === 0;
      glow(ctx, "#ff2a6d", on ? 14 : 0, () => ell(ctx, 0, -42, 4, 4, on ? "#ff2a6d" : "#6a1a2a", OUT, 1.5));
      break;
    }
    case "cerise": {
      const shake = p ? Math.sin(t * 60) * 2 : 0;
      ctx.strokeStyle = "#2e8a3a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12 + shake, -36); ctx.quadraticCurveTo(0, -66, 4, -70); ctx.quadraticCurveTo(6, -60, 14, -38); ctx.stroke();
      leaf(ctx, 4, -70, 1, 12);
      for (const dx of [-14, 14]) {
        glow(ctx, "#ff2a6d", 12, () => ell(ctx, dx + shake, -22, 17, 17, "#e0204a", OUT, 2.5));
        ell(ctx, dx + shake - 6, -28, 5, 4, "rgba(255,255,255,.4)");
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(dx + shake - 9, -28); ctx.lineTo(dx + shake - 2, -25); ctx.moveTo(dx + shake + 9, -28); ctx.lineTo(dx + shake + 2, -25); ctx.stroke();
        ell(ctx, dx + shake - 4, -22, 2, 2.5, "#fcee0a"); ell(ctx, dx + shake + 4, -22, 2, 2.5, "#fcee0a");
      }
      break;
    }
    case "machoire": {
      const chewing = p && p.chew > 0;
      const open = !chewing ? (Math.sin(t * 2.4) + 1) * 0.5 : 0;
      stem(ctx, 0, 0, 30, "#2e8a3a", sway * 0.5);
      leaf(ctx, 0, -4, -1, 18, "#3fae4a"); leaf(ctx, 0, -6, 1, 16, "#3fae4a");
      const hx = 6 + sway, hy = -50;
      if (chewing) { ell(ctx, hx, hy, 24, 20 + Math.sin(t * 8) * 2, "#9a4aea", OUT, 3); ell(ctx, hx - 8, hy - 6, 6, 4, "rgba(255,255,255,.3)"); mouth(ctx, hx + 6, hy + 4, 8); break; }
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.3 - open * 0.5);
      ell(ctx, 4, -6, 26, 14, "#9a4aea", OUT, 3);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(-12 + k * 8, 6); ctx.lineTo(-8 + k * 8, 14); ctx.lineTo(-4 + k * 8, 6); ctx.fill(); }
      ctx.restore();
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.25 + open * 0.3);
      ell(ctx, 4, 8, 24, 10, "#7a3aca", OUT, 3);
      ctx.restore();
      glow(ctx, "#ff2a6d", 6, () => ell(ctx, hx - 6, hy - 14, 3, 3, "#ff2a6d"));
      break;
    }
    case "poingchou": {
      const punch = p?.punch !== undefined && t - p.punch < 0.2 ? 1 - (t - p.punch) / 0.2 : 0;
      const dir = p?.punchDir || 1;
      for (const [dx, dy, s] of [[-14, -20, 16], [14, -22, 16], [0, -34, 18]]) ell(ctx, dx, dy, s, s * 0.9, "#b6e88a", OUT, 2.5);
      ell(ctx, 0, -38, 15, 14, "#d4f4b0", OUT, 2);
      eyes(ctx, 0, -40, 6, "#ff2a6d", blink, dir);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-9, -48); ctx.lineTo(-2, -45); ctx.moveTo(9, -48); ctx.lineTo(2, -45); ctx.stroke();
      for (const s of [-1, 1]) {
        const ext = s === dir ? punch * 26 : 0;
        rrect(ctx, s * (18 + ext) - 9, -36, 18, 16, 6, "#ff2a6d", OUT, 2.5);
      }
      break;
    }
    case "catapulte": case "melon": case "givremelon": {
      const thrown = p?.throwT !== undefined && t - p.throwT < 0.35 ? 1 - (t - p.throwT) / 0.35 : 0;
      ell(ctx, 0, -12, 26, 12, id === "catapulte" ? "#3fae4a" : "#2e8a3a", OUT, 2.5);
      leaf(ctx, -6, -10, -1, 16); leaf(ctx, 6, -10, 1, 14);
      if (id === "catapulte") {
        ell(ctx, -4, -30, 12, 18, "#f7d046", OUT, 2.5);
        for (let k = 0; k < 6; k++) ell(ctx, -8 + (k % 2) * 7, -42 + Math.floor(k / 2) * 8, 2.5, 2.5, "#e0b020");
        eyes(ctx, -2, -32, 5, "#05d9e8", blink, 1);
      } else {
        const col = id === "melon" ? "#4ccf6a" : "#8ad8ff";
        ell(ctx, -6, -30, 18, 16, col, OUT, 2.5);
        ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = 2; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(-6, -30, Math.abs(k) * 5 + 1, 15, 0, 0, TAU); ctx.stroke(); }
        eyes(ctx, -4, -32, 6, id === "melon" ? "#ff2a6d" : "#ffffff", blink, 1);
      }
      ctx.save(); ctx.translate(8, -40); ctx.rotate(-0.5 - thrown * 1.4);
      ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, 0); ctx.stroke();
      ctx.strokeStyle = "#8a5a2a"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, 0); ctx.stroke();
      ell(ctx, 28, -3, 8, 5, "#8a5a2a", OUT, 2);
      if (!thrown) ell(ctx, 28, -8, id === "catapulte" ? 4 : 7, id === "catapulte" ? 4 : 6, id === "catapulte" ? "#f7d046" : id === "melon" ? "#4ccf6a" : "#8ad8ff", OUT, 1.5);
      ctx.restore();
      break;
    }
    case "tesla": {
      stem(ctx, 0, 0, 62, "#4a7a3a", sway * 0.6);
      leaf(ctx, 0, -10, -1, 18, "#5a9a4a"); leaf(ctx, 0, -22, 1, 16, "#5a9a4a");
      rrect(ctx, -7 + sway, -88, 14, 28, 7, "#6a4a2a", OUT, 2.5);
      eyes(ctx, sway, -76, 3.5, "#6ab8ff", blink, 0);
      const zap = Math.floor(t * 12) % 3;
      glow(ctx, "#6ab8ff", 16, () => {
        ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(sway, -88); ctx.lineTo(sway - 6 + zap * 3, -96); ctx.lineTo(sway + 4, -100); ctx.lineTo(sway - 2, -108); ctx.stroke();
      });
      break;
    }
    case "souche": {
      rrect(ctx, -24, -36, 48, 36, 8, "#7a4a2a", OUT, 3);
      ell(ctx, 0, -36, 24, 8, "#a06a3a", OUT, 2.5);
      ctx.strokeStyle = "#5a3a1a"; ctx.lineWidth = 1.5; ell(ctx, 0, -36, 14, 4, null, "#5a3a1a", 1.5);
      eyes(ctx, 0, -20, 8, "#ffb03a", false, 1);
      const f = Math.sin(t * 9) * 3;
      glow(ctx, "#ff6a3d", 22, () => {
        ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.moveTo(-18, -38); ctx.quadraticCurveTo(-14 + f, -70, 0, -84 - f); ctx.quadraticCurveTo(12 - f, -66, 18, -38); ctx.fill();
        ctx.fillStyle = "#ff9a3a"; ctx.beginPath(); ctx.moveTo(-10, -38); ctx.quadraticCurveTo(-6 - f, -60, 2, -70); ctx.quadraticCurveTo(8, -56, 10, -38); ctx.fill();
        ctx.fillStyle = "#fcee0a"; ctx.beginPath(); ctx.moveTo(-4, -38); ctx.quadraticCurveTo(0, -52 + f, 4, -38); ctx.fill();
      });
      break;
    }
    case "ronces": {
      ell(ctx, 0, -6, 36, 8, "#4a4a5a", OUT, 2);
      for (let k = -3; k <= 3; k++) {
        ctx.fillStyle = "#c8ccd8"; ctx.beginPath(); ctx.moveTo(k * 10 - 4, -6); ctx.lineTo(k * 10, -20 - (k % 2 ? 0 : 5)); ctx.lineTo(k * 10 + 4, -6); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
      }
      eyes(ctx, 0, -8, 6, "#ff2a6d", blink, 0);
      break;
    }
    case "prisme": {
      stem(ctx, 0, 0, 30, "#2e8a3a", sway * 0.4);
      leaf(ctx, 0, -6, -1, 14);
      const hx = sway * 0.5, hy = -46;
      ell(ctx, hx, hy, 15, 22, "#4ccf6a", OUT, 2.5);
      glow(ctx, "#ff7ab8", 16, () => { ctx.fillStyle = "#ff7ab8"; ctx.beginPath(); ctx.moveTo(hx + 4, hy - 12); ctx.lineTo(hx + 20, hy); ctx.lineTo(hx + 4, hy + 12); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); });
      ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.moveTo(hx + 6, hy - 8); ctx.lineTo(hx + 12, hy - 3); ctx.lineTo(hx + 6, hy - 2); ctx.fill();
      eyes(ctx, hx - 5, hy - 6, 0, "#ff7ab8", blink, 1);
      break;
    }
    case "champi": {
      rrect(ctx, -11, -30, 22, 30, 8, "#e8dcc8", OUT, 2.5);
      eyes(ctx, 0, -18, 5, "#c47aff", blink, 1);
      ell(ctx, 0, -34, 28, 16, "#9a4aea", OUT, 3);
      for (const [dx, dy, s] of [[-14, -38, 5], [8, -42, 6], [16, -32, 4], [-4, -30, 3]]) ell(ctx, dx, dy, s, s * 0.8, "#e8c8ff");
      rrect(ctx, 10, -22, 14, 8, 3, "#7a3aca", OUT, 2);
      break;
    }
    case "aloe": {
      for (const [a, l] of [[-0.6, 40], [-0.25, 52], [0.1, 56], [0.45, 46], [0.8, 34]]) {
        ctx.save(); ctx.rotate(a + Math.sin(t * 1.5 + a) * 0.04);
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-4, -l * 0.6, 0, -l); ctx.quadraticCurveTo(4, -l * 0.6, 6, 0);
        ctx.fillStyle = "#5fe0b0"; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      }
      eyes(ctx, 0, -22, 6, "#ff7ab8", blink, 0);
      glow(ctx, "#ffffff", 10, () => { ctx.fillStyle = "#ffffff"; ctx.fillRect(-3, -46, 6, 14); ctx.fillRect(-7, -42, 14, 6); });
      break;
    }
    default: ell(ctx, 0, -30, 20, 20, P?.color || "#888", OUT, 2);
  }
  ctx.restore();
  if (p?.boost > 0) glow(ctx, "#3dff8a", 20, () => { ctx.strokeStyle = "#3dff8a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 34, 34, 42, 0, 0, TAU); ctx.stroke(); });
  if (p?.off > 0) {
    ctx.fillStyle = "#3ddc84"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center";
    ctx.fillText(Math.random() < 0.5 ? "01101" : "ERR//", x, y - 74);
  }
}

// Petite icône de plante pour les cartes (canvas à part).
export function plantIcon(id, size = 64) {
  const cv = document.createElement("canvas");
  cv.width = size * 2; cv.height = size * 2;
  const ctx = cv.getContext("2d");
  ctx.scale(2, 2);
  drawPlant(ctx, id, size / 2, size - 4, 0, null, size / 100);
  return cv;
}

/* =========================================================
   RÔDEURS
========================================================= */

const SKIN = "#8aa88a";
const SKIN_D = "#5e7a62";

function zombieBody(ctx, x, y, e, t, opts = {}) {
  const d = ENEMIES[e.id];
  const s = opts.scale || 1;
  const walk = e.eating || e.stun > 0 ? 0 : Math.sin(e.walk * 2.2);
  const lean = opts.lean || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (e.dir > 0) ctx.scale(-1, 1);
  ell(ctx, 4, -2, 22, 6, "rgba(0,0,0,.3)");
  // jambes
  const legCol = opts.pants || "#3a3a5a";
  for (const k of [-1, 1]) {
    ctx.save(); ctx.translate(k * 6 + 4, -36); ctx.rotate(walk * 0.35 * k);
    rrect(ctx, -5, 0, 10, 34, 4, legCol, OUT, 2.5);
    rrect(ctx, -7, 30, 15, 7, 3, "#1e1e26", OUT, 2);
    if (opts.springs) { ctx.strokeStyle = "#c8ccd8"; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6, 36 + i * 4); ctx.lineTo(6, 38 + i * 4); ctx.stroke(); } }
    ctx.restore();
  }
  ctx.rotate(lean);
  // bras arrière
  const eat = e.eating ? Math.sin(t * 12) * 0.4 : 0;
  ctx.save(); ctx.translate(10, -66); ctx.rotate(-1.3 + eat + walk * 0.15);
  rrect(ctx, -4, 0, 8, 28, 4, SKIN_D, OUT, 2); ctx.restore();
  // torse
  rrect(ctx, -10, -74, 30, 42, 8, opts.coat || "#5a4a6a", OUT, 3);
  if (opts.tie) { ctx.fillStyle = opts.tie; ctx.beginPath(); ctx.moveTo(4, -72); ctx.lineTo(8, -50); ctx.lineTo(0, -50); ctx.fill(); }
  if (opts.cross) { ctx.fillStyle = "#3ddc84"; ctx.fillRect(1, -64, 6, 16); ctx.fillRect(-4, -59, 16, 6); }
  // tête
  const hb = Math.sin(t * 3 + e.uid) * 1.5;
  ell(ctx, 2, -90 + hb, 17, 18, SKIN, OUT, 3);
  ell(ctx, -4, -96 + hb, 5, 4, "rgba(255,255,255,.15)");
  glow(ctx, "#ff2a6d", 8, () => { ell(ctx, -6, -92 + hb, 4, 4, "#ff2a6d"); ell(ctx, 6, -93 + hb, 3, 3, "#fcee0a"); });
  ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-8, -80 + hb); ctx.lineTo(6, -79 + hb); ctx.stroke();
  for (let k = 0; k < 3; k++) { ctx.fillStyle = "#ffffff"; ctx.fillRect(-6 + k * 4, -82 + hb, 3, 3); }
  // circuit sur le crâne
  ctx.strokeStyle = "#05d9e8"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(8, -104 + hb); ctx.lineTo(12, -98 + hb); ctx.lineTo(16, -98 + hb); ctx.stroke();
  if (opts.head) opts.head(ctx, hb);
  // bras avant
  ctx.save(); ctx.translate(-6, -66); ctx.rotate(-1.45 - eat + walk * 0.15);
  rrect(ctx, -4, 0, 8, 28, 4, SKIN, OUT, 2.5);
  ell(ctx, 0, 30, 5, 5, SKIN, OUT, 2);
  ctx.restore();
  if (opts.front) opts.front(ctx);
  if (e.butter > 0) { ell(ctx, 2, -106 + hb, 12, 6, "#ffb020", OUT, 2); }
  ctx.restore();
}

export function drawEnemy(ctx, e, t) {
  const x = xPx(e.x) + 26;
  const y = rowY(e.r) + CH - 8;
  const flash = e.hitT !== undefined && t - e.hitT < 0.07;
  const slowed = e.slow > 0 || e.stun > 0;
  ctx.save();
  if (slowed) ctx.filter = e.stun > 0 && !e.butter ? "hue-rotate(160deg) saturate(1.6) brightness(1.15)" : "hue-rotate(150deg) saturate(1.3)";
  if (flash) ctx.filter = "brightness(2.2)";
  const id = e.id;
  const helm = (fn) => (ctx2, hb) => fn(ctx2, hb);
  switch (id) {
    case "rodeur": case "meneur": case "coureur": case "diablotin": case "soigneur": case "hacker": case "cone": case "bidon": case "sauteur": case "fouisseur": case "bouclier": {
      if (id === "fouisseur" && e.under) {
        ell(ctx, x, y - 6, 26, 9, "#6a4a2a", OUT, 2);
        for (let k = 0; k < 4; k++) ell(ctx, x - 20 + k * 13 + Math.sin(t * 9 + k) * 2, y - 12 - (k % 2) * 4, 4, 3, "#8a6a3a");
        ctx.restore();
        return;
      }
      const opts = {};
      if (id === "cone" && e.armor > 0) opts.head = helm((c, hb) => { c.fillStyle = "#ff8a2a"; c.beginPath(); c.moveTo(-14, -100 + hb); c.lineTo(3, -138 + hb); c.lineTo(18, -100 + hb); c.closePath(); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke(); c.fillStyle = "#ffffff"; c.fillRect(-7, -116 + hb, 18, 4); if (e.armor < e.armorMax / 2) { c.strokeStyle = OUT; c.beginPath(); c.moveTo(0, -128 + hb); c.lineTo(6, -118 + hb); c.stroke(); } });
      if (id === "bidon" && e.armor > 0) opts.head = helm((c, hb) => { rrect(c, -16, -122 + hb, 36, 28, 3, "#9aa4b8", OUT, 2.5); c.fillStyle = "#6a7488"; c.fillRect(-16, -114 + hb, 36, 3); c.fillRect(-16, -104 + hb, 36, 3); if (e.armor < e.armorMax / 2) { c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -122 + hb); c.lineTo(0, -110 + hb); c.lineTo(-4, -100 + hb); c.stroke(); } });
      if (id === "fouisseur") opts.head = helm((c, hb) => { if (e.armor > 0) { ell(c, 2, -104 + hb, 18, 10, "#fcee0a", OUT, 2.5); glow(c, "#ffffff", 10, () => ell(c, -12, -104 + hb, 4, 4, "#ffffff")); } });
      if (id === "hacker") { opts.coat = "#1a1a2a"; opts.head = helm((c, hb) => { if (e.armor > 0) { c.fillStyle = "#1a1a2a"; c.beginPath(); c.arc(2, -92 + hb, 21, Math.PI, 0); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke(); } }); opts.front = (c) => { rrect(c, -30, -64, 24, 16, 2, "#2a2a3a", OUT, 2); glow(c, "#3ddc84", 8, () => { c.fillStyle = "#3ddc84"; c.fillRect(-27, -61, 18, 9); }); }; }
      if (id === "meneur") opts.front = (c) => { c.strokeStyle = "#5a3a1a"; c.lineWidth = 4; c.beginPath(); c.moveTo(-14, -40); c.lineTo(-14, -140); c.stroke(); const wv = Math.sin(t * 5) * 4; c.fillStyle = "#ff2a6d"; c.beginPath(); c.moveTo(-14, -140); c.quadraticCurveTo(-34, -136 + wv, -54, -138); c.lineTo(-54, -112); c.quadraticCurveTo(-34, -110 - wv, -14, -114); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke(); c.fillStyle = "#fcee0a"; c.font = "bold 14px sans-serif"; c.fillText("☠", -40, -120); };
      if (id === "coureur") { opts.coat = "#ff2a6d"; opts.pants = "#2a2a40"; opts.lean = -0.2; }
      if (id === "soigneur") { opts.coat = "#e8eef4"; opts.cross = true; }
      if (id === "sauteur") { opts.coat = "#3a8ad0"; opts.springs = !e.jumped; }
      if (id === "rodeur") opts.tie = "#ff2a6d";
      if (id === "bouclier" && e.shield > 0) opts.front = (c) => { c.globalAlpha = 0.9; rrect(c, -36, -112, 16, 92, 4, "#2a3a5a", OUT, 3); c.globalAlpha = 1; c.fillStyle = "#05d9e8"; c.fillRect(-33, -104, 10, 6); c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(-33, -94, 3, 60); if (e.shield < e.shieldMax / 2) { c.strokeStyle = "#ffffff"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-34, -70); c.lineTo(-26, -60); c.lineTo(-32, -48); c.stroke(); } };
      const jumping = id === "sauteur" && e.jumpT !== undefined && t - e.jumpT < 0.5;
      zombieBody(ctx, x, y - (jumping ? Math.sin(((t - e.jumpT) / 0.5) * Math.PI) * 40 : 0), e, t, { ...opts, scale: id === "diablotin" ? 0.62 : 1 });
      if (e.glow) glow(ctx, "#3dff8a", 22, () => { ctx.strokeStyle = "rgba(61,255,138,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + 2, y - 60, 30, 64, 0, 0, TAU); ctx.stroke(); });
      if (id === "soigneur") { ctx.strokeStyle = `rgba(61,220,132,${0.25 + Math.sin(t * 4) * 0.1})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 40, 70, 30, 0, 0, TAU); ctx.stroke(); }
      break;
    }
    case "colosse": {
      ctx.save(); ctx.translate(x + 10, y); ctx.scale(1.55, 1.55); ctx.translate(-(x + 10), -y);
      zombieBody(ctx, x + 10, y, e, t, { coat: "#4a3a2a", pants: "#2a2a2a", head: (c, hb) => { rrect(c, -14, -112 + hb, 32, 10, 3, "#3a3a3a", OUT, 2); glow(c, "#ff2a6d", 10, () => c.fillRect(-10, -109 + hb, 24, 4)); },
        front: (c) => { const sw = e.smashT > 0 ? -e.smashT * 1.6 : Math.sin(t * 2) * 0.1; c.save(); c.translate(-8, -60); c.rotate(-0.6 + sw); rrect(c, -6, -70, 12, 84, 3, "#9aa4b8", OUT, 3); c.fillStyle = "#ff2a6d"; c.fillRect(-6, -70, 12, 6); c.restore(); } });
      if (!e.thrown) { ctx.save(); ctx.translate(x + 30, y - 110); ctx.scale(0.45, 0.45); zombieBody(ctx, 0, 0, { ...e, eating: null, dir: -1, butter: 0 }, t, {}); ctx.restore(); }
      ctx.restore();
      if (e.glow) glow(ctx, "#3dff8a", 22, () => { ctx.strokeStyle = "rgba(61,255,138,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + 12, y - 90, 46, 96, 0, 0, TAU); ctx.stroke(); });
      break;
    }
    case "kamikaze": {
      const bob = Math.abs(Math.sin(e.walk * 2.2)) * 4;
      for (const k of [-1, 1]) rrect(ctx, x + k * 10 - 3, y - 18, 6, 18, 3, "#2a2a3a", OUT, 2);
      glow(ctx, "#ff2a6d", 10, () => ell(ctx, x, y - 38 - bob, 22, 22, "#2a2a3a", OUT, 3));
      ell(ctx, x - 8, y - 46 - bob, 5, 4, "rgba(255,255,255,.2)");
      ctx.fillStyle = "#ff2a6d"; ctx.font = "bold 14px monospace"; ctx.textAlign = "center"; ctx.fillText("☢", x, y - 33 - bob);
      ctx.strokeStyle = "#c8a060"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 8, y - 58 - bob); ctx.quadraticCurveTo(x + 18, y - 70 - bob, x + 12, y - 76 - bob); ctx.stroke();
      if (Math.floor(t * 10) % 2) glow(ctx, "#fcee0a", 14, () => ell(ctx, x + 12, y - 78 - bob, 4, 4, "#fcee0a"));
      glow(ctx, "#ff2a6d", 6, () => { ell(ctx, x - 7, y - 44 - bob, 3, 3, "#ff2a6d"); ell(ctx, x + 5, y - 44 - bob, 3, 3, "#ff2a6d"); });
      break;
    }
    case "drone": {
      const hov = Math.sin(t * 4 + e.uid) * 4;
      const dy = y - 86 + hov;
      ell(ctx, x, y - 4, 18, 5, "rgba(0,0,0,.3)");
      ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 28, dy - 8); ctx.lineTo(x + 28, dy - 8); ctx.stroke();
      for (const k of [-1, 1]) { const spin = Math.abs(Math.sin(t * 40 + k)) * 14 + 4; ell(ctx, x + k * 28, dy - 12, spin, 2.5, "rgba(200,220,255,.7)"); }
      rrect(ctx, x - 18, dy - 8, 36, 22, 8, "#3a3a4e", OUT, 3);
      glow(ctx, "#ff2a6d", 12, () => ell(ctx, x - 8, dy + 3, 6, 6, "#ff2a6d", OUT, 2));
      ell(ctx, x - 10, dy + 1, 2, 2, "#ffffff");
      if (e.eating) glow(ctx, "#ff2a6d", 10, () => { ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, dy + 8); ctx.lineTo(x - 26, y - 30); ctx.stroke(); });
      if (e.glow) glow(ctx, "#3dff8a", 22, () => { ctx.strokeStyle = "rgba(61,255,138,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, dy, 36, 22, 0, 0, TAU); ctx.stroke(); });
      break;
    }
    case "boss": {
      const enr = e.hp < e.max / 2;
      const bx = x + 20, by = y;
      const st = Math.sin(t * 2) * 3;
      ell(ctx, bx, by - 6, 70, 12, "rgba(0,0,0,.35)");
      for (const k of [-1, 1]) { rrect(ctx, bx + k * 30 - 12, by - 70, 24, 66, 6, "#3a3a4e", OUT, 3); rrect(ctx, bx + k * 30 - 18, by - 12, 36, 12, 4, "#1e1e26", OUT, 2); }
      rrect(ctx, bx - 56, by - 170 + st, 112, 100, 18, "#4a4a62", OUT, 4);
      ctx.fillStyle = enr ? "#ff2a6d" : "#05d9e8"; ctx.fillRect(bx - 46, by - 92 + st, 92, 6);
      ell(ctx, bx, by - 196 + st, 44, 34, SKIN, OUT, 4);
      ell(ctx, bx - 14, by - 208 + st, 10, 6, "rgba(255,255,255,.15)");
      glow(ctx, "#ff2a6d", 18, () => { ell(ctx, bx - 16, by - 200 + st, 9, 7, "#ff2a6d"); ell(ctx, bx + 14, by - 200 + st, 7, 6, enr ? "#ff2a6d" : "#fcee0a"); });
      for (let k = 0; k < 6; k++) { ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 18 + k * 7, by - 180 + st, 5, 6); }
      rrect(ctx, bx - 92, by - 150 + st, 40, 26, 8, "#5a5a72", OUT, 3);
      glow(ctx, "#ff6a3d", 12, () => ell(ctx, bx - 92, by - 137 + st, 6, 9, "#ff6a3d", OUT, 2));
      rrect(ctx, bx + 50, by - 160 + st, 34, 40, 8, "#5a5a72", OUT, 3);
      ctx.fillStyle = "#fcee0a"; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center"; ctx.fillText("☠", bx, by - 116 + st);
      break;
    }
    default: zombieBody(ctx, x, y, e, t, {});
  }
  ctx.restore();
  // barre de vie (rôdeurs blindés et gros)
  const total = e.max + (e.armorMax || 0) + (e.shieldMax || 0);
  const now = Math.max(0, e.hp) + e.armor + e.shield;
  if (now < total && !e.under) {
    const w = ENEMIES[id].big ? 70 : 40;
    const yy = id === "boss" ? y - 240 : id === "colosse" ? y - 190 : id === "drone" ? y - 118 : y - (id === "cone" ? 148 : 132);
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x - w / 2, yy, w, 5);
    ctx.fillStyle = e.armor > 0 || e.shield > 0 ? "#9aa4b8" : id === "boss" ? "#ff2a6d" : "#3ddc84";
    ctx.fillRect(x - w / 2, yy, (w * now) / total, 5);
  }
}

// Portrait d'un rôdeur pour l'almanach.
export function enemyIcon(id, size = 80) {
  const cv = document.createElement("canvas");
  cv.width = size * 2; cv.height = size * 2;
  const ctx = cv.getContext("2d");
  ctx.scale(2, 2);
  const big = id === "colosse" || id === "boss";
  const s = big ? 0.32 : 0.55;
  ctx.translate(size / 2 - xPx(0) * s - 26 * s, size - 6 - (rowY(0) + CH - 8) * s);
  ctx.scale(s, s);
  const fake = { id, uid: 3, x: 0, r: 0, hp: 1, max: 1, armor: ENEMIES[id].armor || 0, armorMax: ENEMIES[id].armor || 0, shield: ENEMIES[id].shield || 0, shieldMax: ENEMIES[id].shield || 0, walk: 0.4, slow: 0, stun: 0, butter: 0, dir: -1, under: false, thrown: false, jumped: false, smashT: 0 };
  drawEnemy(ctx, fake, 0);
  return cv;
}

/* =========================================================
   PROJECTILES, PHOTONS, NITRO, FAUCHEUSES
========================================================= */

const PROJ_COL = { pea: "#b6ff6a", ice: "#8ff0ff", plasma: "#ff6a3d", kernel: "#f7d046", butter: "#ffb020", melon: "#4ccf6a", frostmelon: "#8ad8ff" };

export function drawProj(ctx, pr, t) {
  const col = PROJ_COL[pr.kind] || "#ffffff";
  if (pr.lob) {
    if (t < pr.t0) return;
    const k = Math.min(1, (t - pr.t0) / pr.dur);
    const x0 = xPx(pr.x0), x1 = xPx(pr.tx);
    const y0 = rowY(pr.r0) + CH - 60, y1 = rowY(pr.r) + CH - 60;
    const x = x0 + (x1 - x0) * k;
    const y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 110;
    const big = pr.kind === "melon" || pr.kind === "frostmelon";
    glow(ctx, col, 10, () => ell(ctx, x, y, big ? 11 : 6, big ? 10 : 6, col, OUT, 2));
    if (big) { ctx.strokeStyle = shade(col, -0.35); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, 4, 9, t * 6, 0, TAU); ctx.stroke(); }
    return;
  }
  const x = xPx(pr.x), y = rowY(pr.r) + CH - 52;
  const s = pr.big ? 2 : 1;
  if (pr.kind === "plasma") {
    ctx.fillStyle = "rgba(255,106,61,.35)"; ctx.beginPath(); ctx.ellipse(x - 12 * s, y, 16 * s, 5 * s, 0, 0, TAU); ctx.fill();
  }
  glow(ctx, col, 12, () => ell(ctx, x, y, 7 * s, 7 * s, col, OUT, 2));
  ell(ctx, x - 2, y - 2, 2 * s, 2 * s, "rgba(255,255,255,.7)");
}

export function drawSun(ctx, s, t) {
  if (s.t > t) return;
  const x = xPx(s.x), y = BY + s.y * CH + 30;
  const fade = t - s.born > 11 ? Math.max(0.2, 1 - (t - s.born - 11) / 3) : 1;
  const big = s.v >= 50;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y); ctx.rotate(t * 0.8);
  glow(ctx, "#fcee0a", 24, () => {
    ctx.fillStyle = "rgba(252,238,10,.35)";
    for (let k = 0; k < 8; k++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, big ? 30 : 24); ctx.lineTo(4, 0); ctx.fill(); }
    ell(ctx, 0, 0, big ? 19 : 15, big ? 19 : 15, "#fcee0a", "#ffffff", 2);
  });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = fade; ell(ctx, x - 4, y - 4, 4, 3, "rgba(255,255,255,.8)"); ctx.restore();
}

export function drawDrop(ctx, d, t) {
  const x = xPx(d.x), y = rowY(d.r) + CH - 30 + Math.sin(t * 4) * 3;
  glow(ctx, "#3dff8a", 22, () => rrect(ctx, x - 12, y - 18, 24, 30, 8, "#1a8a4a", "#3dff8a", 3));
  ctx.fillStyle = "#e8fff0"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center"; ctx.fillText("N", x, y + 2);
}

export function drawMower(ctx, r, x = -0.55, active = true) {
  const px = xPx(x), y = rowY(r) + CH - 22;
  if (!active) return;
  rrect(ctx, px - 22, y - 18, 44, 22, 6, "#ff2a6d", OUT, 2.5);
  rrect(ctx, px - 14, y - 30, 24, 14, 4, "#2a2a3a", OUT, 2);
  glow(ctx, "#05d9e8", 8, () => ell(ctx, px + 2, y - 23, 4, 3, "#05d9e8"));
  for (const k of [-1, 1]) ell(ctx, px + k * 14, y + 4, 7, 7, "#1e1e26", OUT, 2);
}

export function drawTomb(ctx, r, c, tomb) {
  const x = cellX(c) + CW / 2, y = rowY(r) + CH - 10;
  ell(ctx, x, y, 30, 8, "rgba(0,0,0,.3)");
  ctx.beginPath(); ctx.moveTo(x - 24, y); ctx.lineTo(x - 24, y - 50); ctx.quadraticCurveTo(x, y - 74, x + 24, y - 50); ctx.lineTo(x + 24, y); ctx.closePath();
  ctx.fillStyle = "#b8925a"; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#8a6a3a"; ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center"; ctx.fillText("𓂀", x, y - 30);
  if (tomb.hp < tomb.max / 2) { ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, y - 60); ctx.lineTo(x - 2, y - 44); ctx.lineTo(x - 8, y - 30); ctx.stroke(); }
}

/* =========================================================
   EFFETS
========================================================= */

export function drawFx(ctx, f, t) {
  const k = Math.max(0, Math.min(1, (t - f.t) / (f.d || 0.5)));
  if (t < f.t) return;
  const cy = (r) => rowY(r) + CH - 46;
  ctx.save();
  switch (f.k) {
    case "boom": {
      const x = xPx(f.x), y = cy(f.r), R = f.rad * CW * (0.4 + k * 0.8);
      ctx.globalAlpha = 1 - k;
      glow(ctx, f.col, 30, () => ell(ctx, x, y, R, R * 0.8, f.col));
      ell(ctx, x, y, R * 0.6, R * 0.5, "#fff7c0");
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ell(ctx, x + Math.cos(a) * R * 1.2, y + Math.sin(a) * R, 5, 5, "#2a2a2a"); }
      break;
    }
    case "splat": { ctx.globalAlpha = 1 - k; const x = xPx(f.x), y = cy(f.r); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ell(ctx, x + Math.cos(a) * 30 * k, y + Math.sin(a) * 18 * k, 6, 5, f.col); } break; }
    case "hit": { ctx.globalAlpha = 1 - k; const col = PROJ_COL[f.kind] || "#fff"; const x = xPx(f.x), y = cy(f.r) - 6; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; ell(ctx, x + Math.cos(a) * 12 * k, y + Math.sin(a) * 12 * k, 3, 3, col); } break; }
    case "zap": {
      ctx.globalAlpha = 1 - k;
      glow(ctx, "#6ab8ff", 16, () => {
        ctx.strokeStyle = "#e0f0ff"; ctx.lineWidth = 3; ctx.beginPath();
        f.pts.forEach(([x, r], i) => { const px = xPx(x), py = cy(r) - 20; if (!i) ctx.moveTo(px, py - 30); else { const prev = f.pts[i - 1]; const mx = (xPx(prev[0]) + px) / 2; ctx.lineTo(mx, py - 12 + (i % 2 ? 14 : -14)); ctx.lineTo(px, py); } });
        ctx.stroke();
      });
      break;
    }
    case "laser": { ctx.globalAlpha = 1 - k; const x = xPx(f.x), y = cy(f.r) - 4; glow(ctx, "#ff7ab8", 20, () => { ctx.fillStyle = "#ff7ab8"; ctx.fillRect(x, y - (f.big ? 14 : 4), W - x, f.big ? 28 : 8); ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y - (f.big ? 4 : 1.5), W - x, f.big ? 8 : 3); }); break; }
    case "fume": { ctx.globalAlpha = (1 - k) * 0.8; const x = xPx(f.x), y = cy(f.r); for (let i = 0; i < (f.big ? 14 : 7); i++) ell(ctx, x + i * 24 * (0.5 + k), y + Math.sin(i * 2 + t * 4) * 10, 14 + k * 10, 12 + k * 8, "#c47aff"); break; }
    case "freeze": { ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = "#8ff0ff"; ctx.fillRect(BX, rowY(f.r), W - BX, CH); break; }
    case "spikes": { ctx.globalAlpha = 1 - k; ctx.fillStyle = "#c8ccd8"; for (let x = BX; x < W; x += 22) { ctx.beginPath(); ctx.moveTo(x, rowY(f.r) + CH - 10); ctx.lineTo(x + 8, rowY(f.r) + CH - 50 * (1 - k)); ctx.lineTo(x + 16, rowY(f.r) + CH - 10); ctx.fill(); } break; }
    case "boost": { const x = cellX(f.c) + CW / 2, y = rowY(f.r) + CH - 40; ctx.globalAlpha = 1 - k; glow(ctx, "#3dff8a", 20, () => { ctx.strokeStyle = "#3dff8a"; ctx.lineWidth = 4; for (const s of [1, 0.6]) { ctx.beginPath(); ctx.ellipse(x, y, 50 * k * s + 10, 40 * k * s + 8, 0, 0, TAU); ctx.stroke(); } }); break; }
    case "glow": { const x = cellX(f.c) + CW / 2, y = rowY(f.r) + CH - 56; ctx.globalAlpha = (1 - k) * 0.6; glow(ctx, "#fcee0a", 30, () => ell(ctx, x, y, 28, 28, "rgba(252,238,10,.4)")); break; }
    case "die": { ctx.globalAlpha = 1 - k; const x = xPx(f.x) + 26, y = rowY(f.r) + CH - 10; for (let i = 0; i < (f.big ? 16 : 8); i++) { const a = (i / 8) * Math.PI; ell(ctx, x + Math.cos(a) * 40 * k * (f.big ? 2 : 1), y - 30 - Math.sin(a) * 50 * k, 5, 5, i % 2 ? "#8aa88a" : "#3a3a5a"); } ctx.fillStyle = "#05d9e8"; ctx.font = "bold 13px monospace"; ctx.textAlign = "center"; ctx.fillText("× DÉCO ×", x, y - 70 - k * 30); break; }
    case "plantdie": { ctx.globalAlpha = 1 - k; const x = cellX(f.c) + CW / 2, y = rowY(f.r) + CH - 30; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; leafBit(ctx, x + Math.cos(a) * 30 * k, y + Math.sin(a) * 20 * k - 20 * k, a); } break; }
    case "chomp": { ctx.globalAlpha = 1 - k; ctx.fillStyle = "#ffffff"; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center"; ctx.fillText("CROC !", cellX(f.c) + CW, rowY(f.r) + 20 - k * 20); break; }
    case "smash": { ctx.globalAlpha = 1 - k; const x = cellX(f.c) + CW / 2, y = rowY(f.r) + CH - 10; ell(ctx, x, y, 40 + k * 30, 8 + k * 6, null, "#c8a070", 4); break; }
    case "hack": { ctx.globalAlpha = 1 - k; ctx.fillStyle = "#3ddc84"; ctx.font = "bold 13px monospace"; ctx.textAlign = "center"; ctx.fillText("ACCÈS REFUSÉ", cellX(f.c) + CW / 2, rowY(f.r) + 14 - k * 10); break; }
    case "heal": case "eheal": { ctx.globalAlpha = 1 - k; const x = f.k === "heal" ? cellX(f.c) + CW / 2 : xPx(f.x) + 26; const y = rowY(f.r) + CH - 80 - k * 30; ctx.fillStyle = "#3ddc84"; ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center"; ctx.fillText("+", x, y); break; }
    case "dirt": { ctx.globalAlpha = 1 - k; const x = xPx(f.x), y = rowY(f.r) + CH - 10; for (let i = 0; i < 8; i++) ell(ctx, x + (i - 4) * 8, y - Math.sin((i / 8) * Math.PI) * 40 * k, 5, 4, "#8a6a3a"); break; }
    case "teleport": { ctx.globalAlpha = 1 - k; const x = xPx(f.x) + 40, y = rowY(f.r) + CH - 100; glow(ctx, "#8a6cff", 30, () => { ctx.strokeStyle = "#8a6cff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, 60 * (1 - k) + 10, 110 * (1 - k) + 10, 0, 0, TAU); ctx.stroke(); }); break; }
    case "summon": { ctx.globalAlpha = 1 - k; ctx.fillStyle = "#ff2a6d"; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center"; ctx.fillText("RENFORTS !", xPx(f.x) + 30, rowY(f.r) - 10); break; }
    case "missile": {
      const x = cellX(f.c) + CW / 2, y = rowY(f.r) + CH / 2;
      const blink = Math.floor(t * 8) % 2;
      ctx.strokeStyle = blink ? "#ff2a6d" : "#fcee0a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 30 - k * 10, 0, TAU); ctx.moveTo(x - 40, y); ctx.lineTo(x + 40, y); ctx.moveTo(x, y - 40); ctx.lineTo(x, y + 40); ctx.stroke();
      if (k > 0.6) { const kk = (k - 0.6) / 0.4; ell(ctx, x + 200 * (1 - kk), y - 300 * (1 - kk), 8, 8, "#ff6a3d", OUT, 2); }
      break;
    }
    case "throw": { const x = xPx(f.x0 + (f.x1 - f.x0) * k) + 26, y = rowY(f.r) + CH - 60 - Math.sin(k * Math.PI) * 160; ell(ctx, x, y, 12, 12, "#8aa88a", OUT, 2); break; }
    default: break;
  }
  ctx.restore();
}

function leafBit(ctx, x, y, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ell(ctx, 0, 0, 7, 3.5, "#3fae4a", OUT, 1.5);
  ctx.restore();
}

export const worldColor = (w) => WORLDS[w]?.color || "#3ddc84";
