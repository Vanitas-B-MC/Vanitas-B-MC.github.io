// js/bubbles-art.js — dessins de « Bulles Néon » : tours, engins volants et projectiles.
// Deux styles : l'ancien (formes simples) et le nouveau, où l'apparence change avec les améliorations (comme dans
// BTD6). NEW_LOOK liste les tours qui utilisent le nouveau style ; NEW_PROJECTILES fait de même pour les projectiles.

import { TOWERS } from "./bubbles-data.js";

export const NEW_LOOK = new Set(Object.keys(TOWERS));
export const NEW_PROJECTILES = true;
export const useNew = (type) => NEW_LOOK.has(type);

const TAU = Math.PI * 2;
const GOLD = "#ffd54a";
export const colorOf = (type) => TOWERS[type]?.color || "#ffb347";

/* ====================================================================================
   Ancien style (conservé pour comparer)
   ==================================================================================== */

function star(c, n, R, r) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU - Math.PI / 2; const rr = i % 2 ? r : R; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }

export function drawTowerOld(c, type, x, y, r, ang = -Math.PI / 2, time = 0, tier = 0) {
  const T = TOWERS[type];
  const col = colorOf(type);
  const cat = T?.cat || "support";
  c.save();
  c.translate(x, y);
  c.fillStyle = "#12121c"; c.strokeStyle = col; c.lineWidth = 2;
  c.shadowColor = col; c.shadowBlur = tier >= 5 ? 16 : tier >= 3 ? 7 : 0;
  c.beginPath();
  if (cat === "support") { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
  else if (cat === "military") c.roundRect ? c.roundRect(-r, -r, r * 2, r * 2, 5) : c.rect(-r, -r, r * 2, r * 2);
  else c.arc(0, 0, r, 0, TAU);
  c.fill(); c.stroke();
  c.shadowBlur = 0;
  if (cat === "magic") { c.globalAlpha = 0.45; c.beginPath(); c.arc(0, 0, r + 3, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  c.fillStyle = col; c.strokeStyle = col;
  const k = r / 15;
  c.scale(k, k);
  const rot = () => c.rotate(ang);
  switch (type) {
    case "dart": rot(); c.fillRect(0, -2.5, 20, 5); break;
    case "boomerang": rot(); c.lineWidth = 3.5; c.beginPath(); c.moveTo(2, -9); c.lineTo(12, 0); c.lineTo(2, 9); c.stroke(); break;
    case "bomb": rot(); c.fillRect(0, -6, 18, 12); c.fillStyle = "#000"; c.beginPath(); c.arc(18, 0, 4, 0, TAU); c.fill(); break;
    case "tack": for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); c.fillRect(6, -1.5, 9, 3); c.restore(); } c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); break;
    case "ice": c.lineWidth = 2.5; for (let i = 0; i < 3; i++) { c.save(); c.rotate((i / 3) * Math.PI); c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.stroke(); c.restore(); } break;
    case "glue": rot(); c.fillRect(0, -3, 16, 6); c.fillStyle = "#b6ff3d"; c.beginPath(); c.arc(-3, 0, 6, 0, TAU); c.fill(); break;
    case "sniper": rot(); c.fillRect(-4, -2, 30, 4); c.fillRect(2, -5, 7, 3); break;
    case "heli": c.font = "bold 16px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("H", 0, 1); break;
    case "mortar": c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.fillStyle = "#000"; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.fill(); break;
    case "dartling": rot(); c.fillRect(0, -6, 20, 4); c.fillRect(0, 2, 20, 4); c.fillRect(-6, -7, 8, 14); break;
    case "ace": c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(0, -9); c.lineTo(5, 6); c.lineTo(-5, 6); c.closePath(); c.fill(); break;
    case "wizard": star(c, 5, 11, 5); break;
    case "super": c.font = "bold 17px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("S", 0, 1); break;
    case "ninja": c.rotate(time * 3); star(c, 4, 11, 3.5); break;
    case "alch": c.beginPath(); c.arc(0, 4, 7, 0, TAU); c.fill(); c.fillRect(-2.5, -10, 5, 9); break;
    case "druid": c.rotate(-0.6); c.beginPath(); c.ellipse(0, 0, 11, 5.5, 0, 0, TAU); c.fill(); c.strokeStyle = "#12121c"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke(); break;
    case "farm": c.font = "bold 16px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("₵", 0, 1); break;
    case "spike": for (let i = 0; i < 3; i++) { c.save(); c.rotate((i / 3) * TAU); c.beginPath(); c.moveTo(0, -11); c.lineTo(4, -2); c.lineTo(-4, -2); c.closePath(); c.fill(); c.restore(); } break;
    case "village": c.fillRect(-7, -1, 14, 9); c.beginPath(); c.moveTo(-10, -1); c.lineTo(0, -10); c.lineTo(10, -1); c.closePath(); c.fill(); break;
    case "engineer": c.rotate(0.7); c.fillRect(-2, -11, 4, 22); c.beginPath(); c.arc(0, -10, 5, 0, TAU); c.fill(); c.fillStyle = "#12121c"; c.fillRect(-1.5, -16, 3, 6); break;
    case "desperado": rot(); c.fillRect(0, -5, 16, 3.5); c.fillRect(0, 1.5, 16, 3.5); c.fillRect(-6, -4, 8, 8); break;
    case "sub": rot(); c.beginPath(); c.ellipse(0, 0, 13, 5.5, 0, 0, TAU); c.fill(); c.fillStyle = "#12121c"; c.fillRect(-3, -2, 6, 4); break;
    case "buccaneer": rot(); c.beginPath(); c.moveTo(14, 0); c.lineTo(4, -7); c.lineTo(-11, -6); c.lineTo(-11, 6); c.lineTo(4, 7); c.closePath(); c.fill(); c.fillStyle = "#fff"; c.fillRect(-3, -1, 3, 2); break;
    case "merm": c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -10); c.moveTo(-6, -10); c.lineTo(-6, -3); c.lineTo(6, -3); c.lineTo(6, -10); c.stroke(); break;
    case "sky": rot(); c.lineWidth = 2.2; c.beginPath(); c.arc(-4, 0, 11, -1.2, 1.2); c.stroke(); c.lineWidth = 1; c.beginPath(); c.moveTo(-4 + Math.cos(-1.2) * 11, Math.sin(-1.2) * 11); c.lineTo(-4 + Math.cos(1.2) * 11, Math.sin(1.2) * 11); c.stroke(); c.fillRect(-6, -1, 18, 2); break;
    case "scrapper": rot(); c.beginPath(); c.moveTo(4, -4); c.lineTo(15, -10); c.lineTo(15, 10); c.lineTo(4, 4); c.closePath(); c.fill(); c.beginPath(); c.arc(-3, 0, 7, 0, TAU); c.fill(); c.fillStyle = "#12121c"; c.beginPath(); c.arc(-3, 0, 3, 0, TAU); c.fill(); break;
    case "beast": c.beginPath(); c.arc(0, 3, 6, 0, TAU); c.fill(); for (const [px, py] of [[-7, -5], [0, -9], [7, -5]]) { c.beginPath(); c.arc(px, py, 3, 0, TAU); c.fill(); } break;
    default: rot(); c.fillRect(0, -2, 14, 4);
  }
  c.restore();
}

export function drawFlyerOld(c, kind, x, y, heading, time, up, col) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(6, 10, 12, 5, 0, 0, TAU); c.fill();
  c.rotate(heading || 0);
  if (kind === "scrapper") {
    c.fillStyle = "#12121c"; c.strokeStyle = col; c.lineWidth = 2;
    c.beginPath(); c.roundRect ? c.roundRect(-14, -10, 28, 20, 5) : c.rect(-14, -10, 28, 20); c.fill(); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(10, -6); c.lineTo(20, -11); c.lineTo(20, 11); c.lineTo(10, 6); c.fill();
    if (up[2] >= 5) sawRing(c, time, 30);
  } else if (kind === "heli" || kind === "miniheli") {
    const s = kind === "heli" ? 1 : 0.7;
    c.fillStyle = "#12121c"; c.strokeStyle = col; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, 13 * s, 7 * s, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = col; c.fillRect(-24 * s, -1.5, 12 * s, 3);
    c.rotate(time * 25); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-17 * s, 0); c.lineTo(17 * s, 0); c.moveTo(0, -17 * s); c.lineTo(0, 17 * s); c.stroke();
  } else if (kind === "ace" || kind === "plane") {
    if (kind === "plane") c.scale(0.6, 0.6);
    c.fillStyle = col; c.strokeStyle = "#fff"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(16, 0); c.lineTo(-10, -14); c.lineTo(-5, 0); c.lineTo(-10, 14); c.closePath(); c.fill(); c.stroke();
  } else {
    const s = kind === "phoenix2" ? 1.5 : 1;
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 14;
    c.beginPath(); c.moveTo(14 * s, 0); c.lineTo(-8 * s, -16 * s); c.lineTo(-3 * s, 0); c.lineTo(-8 * s, 16 * s); c.closePath(); c.fill();
  }
  c.restore();
}

function sawRing(c, time, R) {
  c.save(); c.rotate(time * 18); c.strokeStyle = "#e8fbff"; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(R, 0); c.lineTo(R + 6, 3); c.stroke(); }
  c.restore();
}

export function drawProjectileOld(c, p, time) {
  const k = p.a.kind;
  c.fillStyle = p.bomb ? (k === "cold" ? "#9ff3ff" : k === "normal" ? "#b6ff3d" : "#ff9a3d") : p.mode === "walker" ? "rgba(181,140,255,.8)" : p.a.ball ? "#00f0ff" : k === "fire" ? "#ff7a2a" : k === "magic" ? "#b58cff" : k === "energy" ? "#ff4fd8" : k === "normal" && p.a.glue ? "#b6ff3d" : p.frag ? "#ffd27a" : "#e8fbff";
  if (p.bomb || p.a.ball || p.mode === "walker" || p.a.r > 4 || k === "magic") { c.beginPath(); c.arc(p.x, p.y, p.r * (p.mode === "walker" ? 1 : 0.8), 0, TAU); c.fill(); }
  else if (p.mode === "rang") { c.save(); c.translate(p.x, p.y); c.rotate(time * 20); c.fillRect(-7, -2, 14, 4); c.fillRect(-2, -7, 4, 14); c.restore(); }
  else { const a = Math.atan2(p.vy, p.vx); c.save(); c.translate(p.x, p.y); c.rotate(a); c.fillRect(-6, -1.2, 12, 2.4); c.restore(); }
}

/* ====================================================================================
   Nouveau style : un petit robot néon vu de dessus, dont l'équipement change avec les améliorations.
   On dessine dans un repère de 15 px de rayon (mis à l'échelle). `up` = paliers des 3 chemins.
   ==================================================================================== */

// Chemin principal (le plus amélioré) et son palier.
const mainPath = (up) => { let p = -1, t = 0; up.forEach((n, i) => { if (n > t) { t = n; p = i; } }); return [p, t]; };

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function base(c, cat, col, tier5) {
  // socle : la forme dépend de la famille, l'anneau devient doré au palier 5
  c.fillStyle = "#0d0d16"; c.strokeStyle = tier5 ? GOLD : shade(col, -0.25); c.lineWidth = tier5 ? 2.5 : 1.8;
  c.beginPath();
  if (cat === "support") for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); }
  else if (cat === "military") c.roundRect ? c.roundRect(-14.5, -14.5, 29, 29, 6) : c.rect(-14.5, -14.5, 29, 29);
  else c.arc(0, 0, 15, 0, TAU);
  c.closePath(); c.fill(); c.stroke();
}

function body(c, col, r = 8.5) {
  const gr = c.createRadialGradient(-2.5, -2.5, 1, 0, 0, r);
  gr.addColorStop(0, shade(col, 0.45)); gr.addColorStop(1, shade(col, -0.35));
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = 1; c.stroke();
}
// visière (les « yeux ») tournée vers la cible, dans le repère déjà tourné
function visor(c, color = "#e8fbff") {
  c.strokeStyle = "#0b0b10"; c.lineWidth = 3.2; c.beginPath(); c.arc(0, 0, 5.4, -0.8, 0.8); c.stroke();
  c.strokeStyle = color; c.lineWidth = 1.1; c.beginPath(); c.arc(0, 0, 5.4, -0.6, 0.6); c.stroke();
}
function rect(c, x, y, w, h, fill, stroke) { c.fillStyle = fill; c.fillRect(x, y, w, h); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 0.8; c.strokeRect(x, y, w, h); } }
function circ(c, x, y, r, fill, stroke, lw = 1) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function spikes(c, n, R, len, fill, rot = 0) {
  c.fillStyle = fill;
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.25) * R, Math.sin(a - 0.25) * R); c.lineTo(Math.cos(a) * (R + len), Math.sin(a) * (R + len)); c.lineTo(Math.cos(a + 0.25) * R, Math.sin(a + 0.25) * R); c.fill(); }
}
function aura(c, color, R, time, alpha = 0.35) {
  const a = alpha * (0.75 + 0.25 * Math.sin(time * 4));
  const gr = c.createRadialGradient(0, 0, R * 0.3, 0, 0, R);
  gr.addColorStop(0, color.replace(")", `,${a})`).replace("rgb", "rgba")); gr.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
}
function cape(c, color) { c.fillStyle = color; c.beginPath(); c.moveTo(-3, -8); c.quadraticCurveTo(-15, 0, -3, 8); c.lineTo(-6, 0); c.closePath(); c.fill(); }

// Les dessins de chaque tour. a = angle de visée, t = temps, u = paliers, col = couleur de la tour.
const ART = {
  dart(c, a, t, u, col) {
    c.rotate(a); body(c, col); visor(c);
    if (u[0] >= 3) { // catapulte à piques → rouleau compresseur
      const R = u[0] >= 5 ? 7 : u[0] >= 4 ? 6 : 4.5;
      rect(c, 4, -2, 8, 4, "#6b4b2a");
      circ(c, 13 + R * 0.6, 0, R, u[0] >= 5 ? "#c0303a" : "#7a8494", "#0b0b10");
      spikes(c, 10, R, 2.5, u[0] >= 5 ? "#ffcf4a" : "#d8dde8", t * 2);
    } else if (u[2] >= 3) { // arbalète
      c.strokeStyle = u[2] >= 5 ? GOLD : "#c9a06a"; c.lineWidth = 2.2;
      c.beginPath(); c.arc(9, 0, 8, -1.1, 1.1); c.stroke();
      rect(c, 4, -1.2, 16, 2.4, u[2] >= 5 ? GOLD : "#8a6a3a");
      if (u[2] >= 4) circ(c, 7, -6, 2.2, "#0b0b10", "#00f0ff");
    } else if (u[1] >= 3) { // triple tir, puis club des fans
      for (const o of [-0.35, 0, 0.35]) { c.save(); c.rotate(o); rect(c, 5, -1.2, 13, 2.4, "#e8fbff"); c.restore(); }
      if (u[1] >= 4) cape(c, u[1] >= 5 ? "#ff4fd8" : "#2f6bff");
    } else {
      rect(c, 5, -1.3, 12 + u[0], 2.6, "#e8fbff");
      c.fillStyle = "#e8fbff"; c.beginPath(); c.moveTo(17 + u[0], -3); c.lineTo(21 + u[0], 0); c.lineTo(17 + u[0], 3); c.fill();
    }
    if (u[2] >= 2 && u[2] < 3) circ(c, 4, -5.5, 1.8, "#0b0b10", "#00f0ff");
  },
  boomerang(c, a, t, u, col) {
    c.rotate(a);
    if (u[1] >= 3) { rect(c, -2, 4, 10, 4, "#9aa4b8", "#0b0b10"); } // bras bionique
    body(c, col); visor(c);
    if (u[0] >= 2) { // glaives (lame ronde), puis seigneur des glaives
      c.save(); c.translate(11, 0); c.rotate(t * 8);
      circ(c, 0, 0, u[0] >= 4 ? 6.5 : 5, u[0] >= 5 ? GOLD : "#d8dde8", "#0b0b10");
      spikes(c, 6, u[0] >= 4 ? 6.5 : 5, 2, u[0] >= 5 ? GOLD : "#d8dde8");
      c.restore();
    } else {
      c.strokeStyle = u[2] >= 2 ? "#ff5a3d" : u[2] >= 4 ? "#2b2b33" : "#ffd27a"; c.lineWidth = 3;
      if (u[2] >= 3) { c.beginPath(); c.moveTo(6, -7); c.lineTo(17, 0); c.lineTo(6, 7); c.stroke(); }
      else { c.beginPath(); c.moveTo(7, -7); c.quadraticCurveTo(15, 0, 7, 7); c.stroke(); }
    }
    if (u[1] >= 4) { c.fillStyle = u[1] >= 5 ? "rgba(255,80,220,.7)" : "rgba(255,170,60,.7)"; c.beginPath(); c.moveTo(-7, -3); c.lineTo(-15 - Math.sin(t * 20) * 2, 0); c.lineTo(-7, 3); c.fill(); }
  },
  bomb(c, a, t, u, col) {
    c.rotate(a);
    const fat = 5 + Math.min(u[0], 4) * 0.8;
    if (u[1] >= 2) { // lance-missiles : tubes jumelés
      for (const o of [-4, 4]) rect(c, 0, o - 2.5, 16 + u[1], 5, u[1] >= 5 ? "#8a1d28" : "#3a3f4d", "#0b0b10");
      if (u[1] >= 3) for (const o of [-4, 4]) { c.fillStyle = "#ff4f4f"; c.beginPath(); c.moveTo(16 + u[1], o - 2.5); c.lineTo(19 + u[1], o); c.lineTo(16 + u[1], o + 2.5); c.fill(); }
    } else rect(c, 0, -fat, 15 + u[0], fat * 2, u[0] >= 5 ? "#5a1a1a" : "#2e3240", "#0b0b10");
    body(c, col, 8);
    if (u[2] >= 2) for (let i = 0; i < Math.min(u[2], 4) + 1; i++) circ(c, -4 + (i % 3) * 4, -4 + Math.floor(i / 3) * 8, 2, "#16161f", "#ff9a3d");
    else visor(c, "#16161f");
    if (u[0] >= 3) circ(c, 15 + u[0], 0, fat * 0.7, "#16161f");
  },
  tack(c, a, t, u, col) {
    const n = 8 + (u[2] >= 1 ? 2 : 0) + (u[2] >= 2 ? 2 : 0) + (u[2] >= 3 ? 4 : 0) + (u[2] >= 5 ? 16 : 0);
    const fire = u[0] >= 3, blades = u[1] >= 3;
    if (u[0] >= 4) { c.save(); c.rotate(t * 2); c.strokeStyle = u[0] >= 5 ? "#ffef7a" : "#ff6a2a"; c.lineWidth = 2.5; c.setLineDash([4, 3]); c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke(); c.setLineDash([]); c.restore(); }
    c.save(); if (u[1] >= 4) c.rotate(t * 6);
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate((i / n) * TAU);
      if (blades) { c.fillStyle = "#d8dde8"; c.beginPath(); c.moveTo(7, -2.5); c.lineTo(14, 0); c.lineTo(7, 2.5); c.fill(); }
      else rect(c, 7, -1.2, n > 16 ? 5 : 6, 2.4, fire ? "#ff7a2a" : "#c8ccd6");
      c.restore();
    }
    c.restore();
    body(c, fire ? "#ff5a3d" : col, 7);
    circ(c, 0, 0, 2.5, fire ? "#ffef7a" : "#0b0b10");
  },
  ice(c, a, t, u, col) {
    if (u[1] >= 3) aura(c, "rgb(159,243,255)", 15, t, u[1] >= 5 ? 0.7 : 0.4);
    c.rotate(u[2] >= 3 ? a : 0);
    body(c, u[0] >= 5 ? "#e8fbff" : col);
    if (u[2] >= 3) { rect(c, 3, -3, 13, 6, "#7fd8ff", "#0b0b10"); if (u[2] >= 5) { c.fillStyle = "#e8fbff"; c.beginPath(); c.moveTo(16, -4); c.lineTo(24, 0); c.lineTo(16, 4); c.fill(); } }
    c.strokeStyle = u[0] >= 3 ? "#ffffff" : "#0b3a4a"; c.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) { c.save(); c.rotate((i / 3) * Math.PI); c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.moveTo(4, -2); c.lineTo(6, 0); c.lineTo(4, 2); c.stroke(); c.restore(); }
    if (u[0] >= 4) spikes(c, 6, 8.5, 4, "#cdf6ff", Math.PI / 6);
  },
  glue(c, a, t, u, col) {
    c.rotate(a);
    const liquid = u[0] >= 3 ? (u[0] >= 5 ? "#c44dff" : "#7dff3d") : u[2] >= 4 ? GOLD : "#b6ff3d";
    const barrels = u[1] >= 3 ? 3 : 1;
    for (let i = 0; i < barrels; i++) rect(c, 3, -1.5 + (i - (barrels - 1) / 2) * 3.5, 12 + u[1] * 1.2, 3, "#3a3f4d", "#0b0b10");
    body(c, col, 7.5);
    circ(c, -4, 0, u[0] >= 3 || u[2] >= 3 ? 5.5 : 4.5, liquid, "#0b0b10");
    if (u[0] >= 4) for (let i = 0; i < 3; i++) circ(c, -4 + Math.cos(t * 3 + i * 2) * 2.5, Math.sin(t * 3 + i * 2) * 2.5, 1, "rgba(255,255,255,.7)");
    visor(c);
  },
  desperado(c, a, t, u, col) {
    c.rotate(a);
    if (u[1] >= 3) rect(c, 2, -1.5, 22, 3, u[1] >= 5 ? GOLD : "#6b4b2a", "#0b0b10"); // fusil
    else for (const o of u[0] >= 4 ? [-4, 0, 4] : [-3.5, 3.5]) rect(c, 3, o - 1.2, u[0] >= 3 ? 14 : 11, 2.4, u[0] >= 5 ? "#ff7a2a" : "#c8ccd6", "#0b0b10");
    body(c, col, 7.5);
    // chapeau de cow-boy (poncho rouge sur le chemin Errance)
    if (u[2] >= 3) { c.fillStyle = u[2] >= 5 ? "#c0303a" : "#8a3a2a"; c.beginPath(); c.ellipse(-2, 0, 6, 9.5, 0, 0, TAU); c.fill(); }
    circ(c, 0, 0, 6.5, "#6b4b2a", "#0b0b10"); circ(c, 0, 0, 3.5, u[0] >= 5 || u[1] >= 5 ? GOLD : "#8a6a3a");
  },
  sniper(c, a, t, u, col) {
    c.rotate(a);
    const heavy = u[0];
    rect(c, 0, -1.5 - heavy * 0.3, 24 + heavy * 1.5, 3 + heavy * 0.6, u[0] >= 5 ? GOLD : u[2] >= 5 ? "#c0303a" : "#3a3f4d", "#0b0b10");
    if (u[2] >= 3) rect(c, 5, 2, 5, 5, "#16161f", "#fcee0a"); // chargeur
    rect(c, 4, -5, 7, 3, "#16161f", u[1] >= 1 ? "#5dffb0" : null);
    body(c, u[1] >= 5 ? "#3c5a3a" : col, 8);
    if (u[1] >= 3) { rect(c, -9, -4, 5, 8, "#4b5a3a", "#0b0b10"); c.strokeStyle = "#c8ccd6"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-8, -4); c.lineTo(-11, -10); c.stroke(); }
    visor(c, u[1] >= 1 ? "#5dffb0" : "#e8fbff");
  },
  heli(c, a, t, u, col) { // piste d'hélicoptère (l'appareil est dessiné à part)
    c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.stroke();
    c.fillStyle = u[0] >= 5 || u[1] >= 5 || u[2] >= 5 ? GOLD : col; c.font = "bold 13px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("H", 0, 1);
  },
  mortar(c, a, t, u, col) {
    const tubes = u[1] >= 4 ? 3 : 1;
    body(c, u[2] >= 4 ? "#a0402a" : col, 9);
    for (let i = 0; i < tubes; i++) {
      const ox = tubes > 1 ? (i - 1) * 5.5 : 0;
      const R = 4 + Math.min(u[0], 5) * 0.6;
      circ(c, ox, 0, R, "#2e3240", "#0b0b10"); circ(c, ox, 0, R * 0.55, u[2] >= 2 ? "#ff6a2a" : "#0b0b10");
    }
    if (u[0] >= 5) circ(c, 0, 0, 11.5, null, GOLD, 1.5);
  },
  dartling(c, a, t, u, col) {
    c.rotate(a);
    if (u[0] >= 3) { // canon laser → rayon de la fin
      const big = u[0] >= 5 ? 1.6 : u[0] >= 4 ? 1.25 : 1;
      rect(c, 0, -3.5 * big, 15 * big, 7 * big, "#2e3240", "#0b0b10");
      circ(c, 15 * big, 0, 3.5 * big, u[0] >= 5 ? "#ff3d3d" : "#ff4fd8", "#e8fbff");
    } else if (u[1] >= 3) { // nacelles de roquettes
      for (const o of [-6, 6]) { rect(c, 0, o - 3, 13, 6, "#3a3f4d", "#0b0b10"); for (const d of [-1.5, 1.5]) circ(c, 13, o + d, 1.3, "#ff4f4f"); }
    } else if (u[2] >= 3) { // chevrotine : canon évasé
      c.fillStyle = "#3a3f4d"; c.beginPath(); c.moveTo(0, -3); c.lineTo(16, -7); c.lineTo(16, 7); c.lineTo(0, 3); c.fill();
      if (u[2] >= 4) for (const o of [-9, 9]) rect(c, -2, o - 2, 10, 4, "#2e3240", "#ff4f4f");
    } else { rect(c, 0, -5, 18, 3.5, "#c8ccd6"); rect(c, 0, 1.5, 18, 3.5, "#c8ccd6"); }
    body(c, col, 7.5); visor(c);
  },
  ace(c, a, t, u, col) { // piste de l'avion
    c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1.2; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.stroke(); c.setLineDash([]);
    c.fillStyle = u.some((n) => n >= 5) ? GOLD : col; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 5); c.lineTo(0, 3); c.lineTo(-5, 5); c.closePath(); c.fill();
  },
  wizard(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    const robe = p === 0 && n >= 3 ? "#6a3cff" : p === 1 && n >= 3 ? "#d8432a" : p === 2 && n >= 3 ? "#1f3a2a" : col;
    if (n >= 5) aura(c, p === 1 ? "rgb(255,120,40)" : p === 2 ? "rgb(61,220,104)" : "rgb(181,140,255)", 16, t, 0.55);
    if (p === 1 && n >= 4) { c.fillStyle = "rgba(255,120,40,.75)"; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-2, 0); c.quadraticCurveTo(-8, s * 16, 4, s * 13); c.closePath(); c.fill(); } }
    c.rotate(a);
    rect(c, 2, 4, 14, 1.8, "#8a6a3a"); circ(c, 16, 4.9, u[0] >= 3 ? 3 : 2.2, p === 2 && n >= 3 ? "#5dffb0" : "#e8d6ff", "#0b0b10");
    body(c, robe, 8.5);
    // chapeau pointu vu de dessus : étoile
    c.fillStyle = n >= 5 ? GOLD : shade(robe, 0.3); c.rotate(-a); star(c, 5, 5.5, 2.4);
  },
  super(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    if (p === 0 && n >= 3) aura(c, "rgb(255,213,74)", 17, t, n >= 5 ? 0.8 : 0.5);
    c.rotate(a);
    cape(c, p === 2 && n >= 3 ? "#1a1024" : p === 0 && n >= 3 ? "#ff9a3d" : "#c0303a");
    if (p === 1 && n >= 3) for (const o of [-8, 8]) { rect(c, 0, o - 2, 12, 4, "#9aa4b8", "#0b0b10"); circ(c, 12, o, 2, "#ff4fd8"); }
    body(c, p === 2 && n >= 3 ? "#2b2140" : p === 1 && n >= 3 ? "#8a93a6" : col, 8.5);
    c.rotate(-a);
    c.fillStyle = n >= 5 ? GOLD : "#fff"; c.font = "bold 9px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(p === 2 && n >= 3 ? "◆" : "S", 0, 0.5);
  },
  ninja(c, a, t, u, col) {
    c.rotate(a);
    body(c, u[1] >= 3 ? "#1a1a24" : "#2a1418", 8.5);
    rect(c, -2, -8.6, 3, 17.2, u[0] >= 5 ? GOLD : col); // bandeau
    visor(c, "#ffe0e0");
    const n = 1 + (u[0] >= 3 ? 1 : 0) + (u[0] >= 4 ? 2 : 0);
    for (let i = 0; i < n; i++) { c.save(); c.translate(11 + i * 0.5, (i - (n - 1) / 2) * 5); c.rotate(t * 10); c.fillStyle = "#d8dde8"; star(c, 4, 4, 1.3); c.restore(); }
    if (u[2] >= 3) circ(c, -6, 6, 3, "#16161f", "#ff9a3d");
  },
  alch(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    const brew = p === 0 && n >= 3 ? "#c44dff" : p === 1 && n >= 3 ? "#3dff6e" : p === 2 && n >= 3 ? GOLD : "#3ddc68";
    if (p === 1 && n >= 4) aura(c, "rgb(61,255,110)", 16, t, 0.5);
    c.rotate(a);
    body(c, col, 8);
    circ(c, 9, 3, 4, brew, "#0b0b10"); rect(c, 8, -3, 2, 3, "#c8ccd6");
    if (n >= 3) circ(c, -5, -5, 3, brew, "#0b0b10");
    visor(c);
  },
  druid(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    const tint = p === 0 && n >= 2 ? "#4fb6ff" : p === 1 && n >= 3 ? "#2e8a3a" : p === 2 && n >= 3 ? "#c0303a" : col;
    if (n >= 5) aura(c, p === 0 ? "rgb(79,182,255)" : p === 2 ? "rgb(255,60,60)" : "rgb(61,220,104)", 17, t, 0.6);
    c.rotate(a);
    rect(c, 2, -6, 14, 1.8, "#6b4b2a");
    body(c, tint, 8.5);
    for (let i = 0; i < 5; i++) { c.save(); c.rotate(-0.8 + i * 0.4); c.fillStyle = "#3ddc68"; c.beginPath(); c.ellipse(-6, 0, 3, 1.4, 0, 0, TAU); c.fill(); c.restore(); }
    if (p === 0 && n >= 2) { c.strokeStyle = "#fcee0a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(16, -9); c.lineTo(13, -6); c.lineTo(16, -4); c.lineTo(13, -1); c.stroke(); }
    visor(c, p === 2 && n >= 3 ? "#ff4f4f" : "#e8fbff");
  },
  merm(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    const tint = p === 2 && n >= 2 ? "#1d5a6a" : p === 1 && n >= 2 ? "#ff8ad8" : col;
    if (p === 0 && n >= 3) { c.strokeStyle = "rgba(127,200,255,.6)"; c.lineWidth = 1.5; for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, 0, 11 + i * 3 + Math.sin(t * 3) * 1, 0, TAU); c.stroke(); } }
    c.rotate(a);
    c.strokeStyle = n >= 5 ? GOLD : "#e8d27a"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, 6); c.lineTo(18, 6); c.moveTo(14, 3); c.lineTo(18, 3); c.lineTo(18, 9); c.lineTo(14, 9); c.stroke();
    body(c, tint, 8.5);
    c.fillStyle = shade(tint, -0.3); c.beginPath(); c.moveTo(-6, 0); c.lineTo(-13, -5); c.lineTo(-13, 5); c.fill();
    visor(c);
  },
  sky(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    const tint = p === 0 && n >= 2 ? "#e8f6ff" : p === 1 && n >= 2 ? "#fcee0a" : p === 2 && n >= 2 ? "#7fe8ff" : col;
    if (n >= 4) aura(c, p === 1 ? "rgb(252,238,10)" : p === 2 ? "rgb(127,232,255)" : "rgb(220,240,255)", 16, t, 0.5);
    c.rotate(a);
    c.strokeStyle = n >= 5 ? GOLD : "#c9a06a"; c.lineWidth = 2.2; c.beginPath(); c.arc(3, 0, 11, -1.15, 1.15); c.stroke();
    c.strokeStyle = tint; c.lineWidth = 0.8; c.beginPath(); c.moveTo(3 + Math.cos(-1.15) * 11, Math.sin(-1.15) * 11); c.lineTo(3 + Math.cos(1.15) * 11, Math.sin(1.15) * 11); c.stroke();
    body(c, col, 7.5);
    c.fillStyle = tint; c.beginPath(); c.moveTo(-4, -7); c.lineTo(-12, -2); c.lineTo(-6, 0); c.lineTo(-12, 2); c.lineTo(-4, 7); c.fill(); // ailes de la cape
    visor(c);
  },
  farm(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    if (p === 1 && n >= 3) { rect(c, -10, -9, 20, 18, "#2e3240", "#5dffb0"); circ(c, 0, 0, 5, "#16161f", GOLD); c.fillStyle = GOLD; c.font = "bold 8px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("₵", 0, 0.5); return; }
    if (p === 2 && n >= 3) { c.fillStyle = "#c0303a"; for (let i = 0; i < 4; i++) rect(c, -10 + i * 5, -10, 5, 6, i % 2 ? "#e8e8e8" : "#c0303a"); rect(c, -9, -4, 18, 12, "#6b4b2a", "#0b0b10"); return; }
    const rows = 2 + Math.min(n, 4);
    for (let i = 0; i < rows; i++) { c.strokeStyle = "#3ddc68"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-10, -9 + i * (18 / rows) + 2); c.lineTo(10, -9 + i * (18 / rows) + 2); c.stroke(); }
    for (let i = 0; i < Math.min(2 + n, 6); i++) circ(c, -7 + (i % 3) * 7, -5 + Math.floor(i / 3) * 9, 2.2, n >= 5 ? GOLD : "#5dffb0", "#0b0b10");
  },
  spike(c, a, t, u, col) {
    c.save(); c.rotate(t * (1 + u[1] * 0.6));
    for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); rect(c, 8, -1.5, 3.5, 3, "#5a6070"); c.restore(); }
    c.restore();
    body(c, "#3a3f4d", 9);
    if (u[0] >= 3) { circ(c, 0, 0, 4.5, u[0] >= 4 ? "#ff9a3d" : "#c8ccd6", "#0b0b10"); spikes(c, 8, 4.5, 2, u[0] >= 5 ? GOLD : "#e8e8e8"); }
    else spikes(c, 5, 2, 4, u[0] >= 2 ? "#ff7a2a" : "#e8e8e8");
    if (u[2] >= 3) circ(c, 0, 0, 10.5, null, "#5dffb0", 1);
  },
  village(c, a, t, u, col) {
    const [p, n] = mainPath(u);
    if (p === 2 && n >= 3) { // ville, puis mégapole
      for (const [x, y, w, h] of [[-9, -2, 6, 10], [-2, -8, 6, 16], [5, -4, 5, 12]]) rect(c, x, y, w, h, n >= 5 ? "#3a2a4a" : "#2e3240", col);
      if (n >= 5) circ(c, 0, -10, 2, GOLD);
      return;
    }
    rect(c, -8, -2, 16, 10, "#6b4b2a", "#0b0b10");
    c.fillStyle = p === 1 && n >= 3 ? "#2e3240" : col; c.beginPath(); c.moveTo(-11, -2); c.lineTo(0, -11); c.lineTo(11, -2); c.closePath(); c.fill();
    if (p === 0 && n >= 2) for (const x of [-11, 11]) circ(c, x, 6, 3, "#c0303a", "#e8d27a");
    if (p === 1 && n >= 2) { c.save(); c.translate(0, -12); c.rotate(t * 2); c.strokeStyle = "#5dffb0"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 4, -1, 1); c.stroke(); c.restore(); }
    if (n >= 5) circ(c, 0, -6, 2, GOLD);
  },
  engineer(c, a, t, u, col) {
    c.rotate(a);
    rect(c, 3, -2, 13 + u[2], 4, u[2] >= 3 ? "#ff9a3d" : "#9aa4b8", "#0b0b10"); // pistolet à clous
    if (u[2] >= 3) rect(c, 3, 2.5, 13, 3, "#9aa4b8", "#0b0b10");
    body(c, "#e8b030", 8);
    circ(c, -1, 0, 6, "#ffd54a", "#0b0b10"); // casque de chantier
    if (u[1] >= 4) aura(c, "rgb(255,179,71)", 15, t, 0.6);
    if (u[0] >= 3) { c.save(); c.translate(-7, 7); c.rotate(t * 3); spikes(c, 6, 2.5, 2, "#c8ccd6"); circ(c, 0, 0, 2.5, "#9aa4b8"); c.restore(); }
  },
  sub(c, a, t, u, col) {
    c.rotate(a);
    const [p, n] = mainPath(u);
    c.fillStyle = p === 0 && n >= 4 ? "#1d6a5a" : "#2a3a4a"; c.strokeStyle = n >= 5 ? GOLD : col; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(0, 0, 14, 6.5, 0, 0, TAU); c.fill(); c.stroke();
    rect(c, -4, -3, 7, 6, col, "#0b0b10"); // kiosque
    if (p === 1 && n >= 3) for (const x of [-10, -6]) circ(c, x, 0, 1.8, "#ff4f4f");
    if (p === 2 && n >= 1) for (const o of p === 2 && n >= 3 ? [-3, 0, 3] : [-2, 2]) rect(c, 11, o - 0.8, 6, 1.6, "#c8ccd6");
    if (p === 0 && n >= 4) circ(c, -9, 0, 2.5, "#5dffb0", null);
  },
  buccaneer(c, a, t, u, col) {
    c.rotate(a);
    const [p, n] = mainPath(u);
    const long = p === 0 && n >= 4 ? 4 : 0;
    c.fillStyle = p === 0 && n >= 3 ? "#4a5060" : "#6b4b2a"; c.strokeStyle = "#0b0b10"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(15 + long, 0); c.lineTo(6, -7); c.lineTo(-12 - long, -6); c.lineTo(-12 - long, 6); c.lineTo(6, 7); c.closePath(); c.fill(); c.stroke();
    if (p === 0 && n >= 4) { rect(c, -10, -4, 20, 8, "#3a3f4d"); c.strokeStyle = "#fff"; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); c.setLineDash([]); }
    else { c.fillStyle = p === 2 && n >= 3 ? (n >= 5 ? GOLD : "#e8d27a") : p === 1 && n >= 4 ? "#16161f" : "#e8e8e8"; c.beginPath(); c.moveTo(-2, -9); c.quadraticCurveTo(4, 0, -2, 9); c.closePath(); c.fill(); }
    if (p === 1 && n >= 4) { c.fillStyle = "#fff"; c.font = "6px monospace"; c.textAlign = "center"; c.fillText("☠", 1, 2); }
    if (p === 1 && n >= 3) for (const o of [-5, 5]) rect(c, 2, o - 1, 6, 2, "#16161f");
  },
  scrapper(c, a, t, u, col) {
    c.rotate(a);
    const big = u[0] >= 3 ? 1.35 : 1;
    c.fillStyle = u[0] >= 4 ? "#6a3cff" : "#3a3f4d"; c.beginPath(); c.moveTo(4, -4); c.lineTo(15 * big, -9 * big); c.lineTo(15 * big, 9 * big); c.lineTo(4, 4); c.closePath(); c.fill();
    c.strokeStyle = "#0b0b10"; c.lineWidth = 1; c.stroke();
    if (u[0] >= 4) { c.strokeStyle = "rgba(181,140,255,.8)"; c.beginPath(); c.arc(15 * big, 0, 5 + Math.sin(t * 6) * 1.5, 0, TAU); c.stroke(); }
    body(c, col, 8);
    if (u[1] >= 3) for (let i = 0; i < 3; i++) rect(c, -9 + i * 3, 3 + (i % 2), 3, 3, "#9aa4b8");
    circ(c, -2, 0, 3.5, "#16161f", u[1] >= 5 ? "#ff6a2a" : "#ffb347", 1.5);
  },
  beast(c, a, t, u, col) {
    c.rotate(a);
    rect(c, 2, -6, 14, 1.6, "#6b4b2a"); // bâton
    const [p, n] = mainPath(u);
    body(c, p === 0 ? "#2f6bff" : p === 1 ? "#3c8a4a" : p === 2 ? "#a07a55" : col, 8);
    if (p === 2) { c.fillStyle = "#e8e8e8"; c.beginPath(); c.moveTo(-3, -7); c.lineTo(-9, -12); c.lineTo(-1, -8); c.fill(); }
    if (p === 0) circ(c, -3, 0, 3, "#9fd8ff");
    if (p === 1) spikes(c, 3, 4, 3, "#e8d27a", Math.PI);
    if (n >= 5) circ(c, 0, 0, 10.5, null, GOLD, 1.5);
    visor(c);
  },
};

/* ---------- Héros : socle étoilé doré, silhouette et emblème propres à chacun ---------- */

const GLYPH = {
  arc(c) { c.strokeStyle = "#e8d6a0"; c.lineWidth = 1.6; c.beginPath(); c.arc(4, 0, 9, -1.2, 1.2); c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(7.2, -8.4); c.lineTo(7.2, 8.4); c.stroke(); rect(c, 2, -0.7, 13, 1.4, "#c9a06a"); },
  flame(c, t) { c.fillStyle = "#ffb347"; c.beginPath(); c.moveTo(8, -5); c.quadraticCurveTo(18 + Math.sin(t * 12) * 2, 0, 8, 5); c.closePath(); c.fill(); c.fillStyle = "#fff3a0"; c.beginPath(); c.moveTo(9, -2); c.quadraticCurveTo(14, 0, 9, 2); c.closePath(); c.fill(); },
  bomb(c) { rect(c, 3, -2.5, 12, 5, "#5a5a68", "#0b0b10"); circ(c, 15, 0, 3, "#2a2a32", "#ff9a3d"); },
  leaf(c, t) { c.fillStyle = "#3ddc68"; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 2.1 + t); c.beginPath(); c.ellipse(11, 0, 4, 2, 0, 0, TAU); c.fill(); c.restore(); } },
  jet(c, t) { rect(c, -10, -5, 4, 10, "#7a8494"); c.fillStyle = `rgba(255,${120 + Math.sin(t * 20) * 60 | 0},60,.9)`; c.beginPath(); c.moveTo(-10, -3); c.lineTo(-16 - Math.random() * 3, 0); c.lineTo(-10, 3); c.fill(); rect(c, 5, -1.5, 11, 3, "#ff4fd8"); },
  tank(c) { rect(c, -9, -9, 18, 18, "#4f6a2f", "#0b0b10"); rect(c, 4, -2, 15, 4, "#2f3f1d"); },
  code(c, t) { c.fillStyle = "#5dffb0"; c.font = "bold 9px monospace"; c.textAlign = "center"; c.fillText(Math.floor(t * 4) % 2 ? "1" : "0", 0, -10); rect(c, 3, -4, 8, 8, "#14141e", "#5dffb0"); },
  fist(c) { circ(c, 10, -6, 4, "#7fb5ff", "#0b0b10"); circ(c, 10, 6, 4, "#7fb5ff", "#0b0b10"); },
  eye(c, t) { c.strokeStyle = "#b58cff"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(11, 0, 5, 3, 0, 0, TAU); c.stroke(); circ(c, 11 + Math.sin(t * 3) * 1.5, 0, 1.6, "#ff4fd8"); },
  sun(c, t) { c.save(); c.translate(11, 0); c.rotate(t); c.fillStyle = "#fcee0a"; star(c, 8, 5, 2.5); c.restore(); },
  drone(c, t) { for (let i = 0; i < 2; i++) { const a = t * 3 + i * Math.PI; circ(c, Math.cos(a) * 14, Math.sin(a) * 14, 2.5, "#2fd6c8", "#0b0b10"); } rect(c, 4, -3, 6, 6, "#14141e", "#2fd6c8"); },
  sword(c) { rect(c, 4, -1, 16, 2, "#e8fbff", "#7a8494"); rect(c, 3, -3.5, 2, 7, "#c9a06a"); },
  anchor(c) { c.strokeStyle = "#9fc3ff"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, 0); c.lineTo(15, 0); c.moveTo(13, -4); c.quadraticCurveTo(17, 0, 13, 4); c.stroke(); },
  brain(c, t) { c.strokeStyle = `rgba(255,79,216,${0.5 + 0.4 * Math.sin(t * 5)})`; c.lineWidth = 1.2; for (let i = 1; i <= 2; i++) { c.beginPath(); c.arc(0, 0, 10 + i * 3, -0.6, 0.6); c.stroke(); } },
  bag(c) { rect(c, 4, -5, 9, 10, "#8a5a2a", "#0b0b10"); c.fillStyle = "#ffd54a"; c.font = "bold 7px monospace"; c.textAlign = "center"; c.fillText("₵", 8.5, 2.5); },
  raven(c, t) { c.fillStyle = "#2a1a40"; c.save(); c.translate(11, 0); c.rotate(Math.sin(t * 6) * 0.3); c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -7); c.lineTo(4, -1); c.lineTo(-6, 7); c.closePath(); c.fill(); c.restore(); },
};
export function drawHero(c, type, x, y, r, ang = -Math.PI / 2, time = 0) {
  const T = TOWERS[type], col = colorOf(type);
  c.save(); c.translate(x, y); c.scale(r / 15, r / 15);
  c.shadowColor = col; c.shadowBlur = 8;
  c.fillStyle = "#0d0d16"; c.strokeStyle = GOLD; c.lineWidth = 2;
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - Math.PI / 2, rr = i % 2 ? 13 : 16; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke();
  c.shadowBlur = 0;
  c.rotate(ang);
  (GLYPH[T.glyph] || GLYPH.arc)(c, time);
  body(c, col, 8); visor(c);
  c.restore();
}
// Parangon : halo doré qui tourne, plus marqué tous les 20 degrés (comme dans BTD6).
export function drawParagonAura(c, x, y, r, time, degree) {
  const tier = Math.min(5, 1 + Math.floor((degree - 1) / 20));
  c.save(); c.translate(x, y);
  c.rotate(time * 0.8);
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.globalAlpha = 0.85;
  for (let i = 0; i < tier; i++) { c.beginPath(); c.arc(0, 0, r + 5 + i * 3, i * 0.6, i * 0.6 + Math.PI * 1.4); c.stroke(); }
  c.fillStyle = GOLD; c.rotate(-time * 1.6);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; c.beginPath(); c.arc(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6), 2.2, 0, TAU); c.fill(); }
  c.restore();
}

export function drawTowerNew(c, type, x, y, r, ang = -Math.PI / 2, time = 0, up = [0, 0, 0]) {
  const T = TOWERS[type];
  if (T?.hero) { drawHero(c, type, x, y, r, ang, time); return; }
  const col = colorOf(type);
  const [, top] = mainPath(up);
  c.save();
  c.translate(x, y);
  c.scale(r / 15, r / 15);
  if (top >= 3) { c.shadowColor = top >= 5 ? GOLD : col; c.shadowBlur = top >= 5 ? 14 : 6; }
  base(c, T?.cat || "support", col, top >= 5);
  c.shadowBlur = 0;
  (ART[type] || ART.dart)(c, ang, time, up, col);
  c.restore();
}

/* ---------- Engins volants, nouveau style ---------- */

export function drawFlyerNew(c, kind, x, y, heading, time, up, col) {
  const [p, n] = mainPath(up || [0, 0, 0]);
  c.save();
  c.translate(x, y);
  c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(7, 12, 13, 5, 0, 0, TAU); c.fill();
  c.rotate(heading || 0);
  if (kind === "heli" || kind === "miniheli") {
    const s = kind === "heli" ? 1 : 0.65;
    c.scale(s, s);
    const dark = p === 0 && n >= 4;
    const hull = dark ? "#2b2f3d" : p === 1 && n >= 4 ? "#4b5a3a" : "#3a4a5a";
    rect(c, -26, -1.5, 16, 3, hull); circ(c, -26, 0, 4, null, "rgba(255,255,255,.5)", 1); // queue + rotor arrière
    c.fillStyle = hull; c.strokeStyle = n >= 5 ? GOLD : col; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, 14, dark ? 9 : 7.5, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "rgba(159,243,255,.8)"; c.beginPath(); c.ellipse(8, 0, 4, 4.5, 0, 0, TAU); c.fill();
    if (p === 0 && n >= 1) for (const o of [-9, 9]) rect(c, -2, o - 1.5, 10 + n, 3, "#16161f", "#5dffb0");
    if (p === 0 && n >= 4) for (const o of [-12, 12]) circ(c, 2, o, 2.5, "#ff4f4f", "#0b0b10");
    const rotors = p === 1 && n >= 4 ? [-7, 7] : [0];
    for (const rx of rotors) { c.save(); c.translate(rx, 0); c.rotate(time * 25); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 2; c.beginPath(); c.moveTo(-19, 0); c.lineTo(19, 0); c.moveTo(0, -19); c.lineTo(0, 19); c.stroke(); c.restore(); }
  } else if (kind === "ace" || kind === "plane") {
    if (kind === "plane") c.scale(0.6, 0.6);
    const bomber = p === 1 && n >= 3, fighter = p === 0 && n >= 3, spectre = p === 2 && n >= 4;
    const S = spectre ? (n >= 5 ? 1.55 : 1.35) : 1;
    if (n >= 5) aura(c, "rgb(255,213,74)", 24 * S, time, 0.3);   // halo sous l'avion, pas par-dessus
    c.scale(S, S);
    c.fillStyle = bomber ? "#6b7a55" : spectre ? (n >= 5 ? "#8a93a6" : "#6b7488") : "#d8dde8"; c.strokeStyle = n >= 5 ? GOLD : col; c.lineWidth = 1.4;
    c.beginPath();
    if (fighter) { c.moveTo(18, 0); c.lineTo(-4, -15); c.lineTo(-2, -3); c.lineTo(-12, -6); c.lineTo(-10, 0); c.lineTo(-12, 6); c.lineTo(-2, 3); c.lineTo(-4, 15); }
    else if (bomber) { c.moveTo(14, 0); c.lineTo(2, -3); c.lineTo(0, -18); c.lineTo(-6, -18); c.lineTo(-6, -3); c.lineTo(-13, -3); c.lineTo(-15, -8); c.lineTo(-15, 8); c.lineTo(-13, 3); c.lineTo(-6, 3); c.lineTo(-6, 18); c.lineTo(0, 18); c.lineTo(2, 3); }
    else { c.moveTo(16, 0); c.lineTo(-2, -2.5); c.lineTo(-4, -14); c.lineTo(-8, -14); c.lineTo(-7, -2.5); c.lineTo(-12, -2); c.lineTo(-14, -6); c.lineTo(-14, 6); c.lineTo(-12, 2); c.lineTo(-7, 2.5); c.lineTo(-8, 14); c.lineTo(-4, 14); c.lineTo(-2, 2.5); }
    c.closePath(); c.fill(); c.stroke();
    circ(c, 8, 0, 2.5, "rgba(159,243,255,.9)");
    if (spectre) for (const o of [-9, 9]) circ(c, -2, o, 1.8, "#ff4f4f", "#0b0b10");
  } else if (kind === "scrapper") {
    c.rotate(0);
    rect(c, -14, -10, 28, 20, "#2e3240", col);
    for (const [xx, yy] of [[-10, -12], [6, -12], [-10, 10], [6, 10]]) rect(c, xx, yy, 6, 3, "#16161f");
    c.fillStyle = "#3a3f4d"; c.beginPath(); c.moveTo(10, -6); c.lineTo(21, -12); c.lineTo(21, 12); c.lineTo(10, 6); c.fill();
    circ(c, -3, 0, 4, "#ffb347", "#0b0b10");
    if (up && up[2] >= 5) sawRing(c, time, 30);
  } else {
    const s = kind === "phoenix2" ? 1.5 : 1;
    const flap = Math.sin(time * 12) * 3;
    c.shadowColor = col; c.shadowBlur = 16;
    const gr = c.createLinearGradient(-10 * s, 0, 16 * s, 0); gr.addColorStop(0, "#ff3d1a"); gr.addColorStop(1, "#ffd54a");
    c.fillStyle = gr;
    c.beginPath(); c.moveTo(16 * s, 0); c.quadraticCurveTo(0, -8 * s, -6 * s, -(18 + flap) * s); c.lineTo(-3 * s, -3 * s); c.lineTo(-14 * s, -5 * s); c.lineTo(-10 * s, 0); c.lineTo(-14 * s, 5 * s); c.lineTo(-3 * s, 3 * s); c.lineTo(-6 * s, (18 + flap) * s); c.quadraticCurveTo(0, 8 * s, 16 * s, 0); c.fill();
  }
  c.restore();
}

/* ---------- Projectiles, nouveau style ---------- */

const KIND_COL = { sharp: "#e8fbff", fire: "#ff7a2a", magic: "#c79bff", energy: "#ff4fd8", cold: "#9ff3ff", explosive: "#ff9a3d", normal: "#b6ff3d" };

export function drawProjectileNew(c, p, time) {
  const k = p.a.kind;
  const sp = Math.hypot(p.vx || 0, p.vy || 0);
  const ang = Math.atan2(p.vy || 0, p.vx || 1);
  const col = KIND_COL[k] || "#e8fbff";
  c.save();
  c.translate(p.x, p.y);
  if (p.mode === "walker") { // bulle morte-vivante
    if (p.big) c.scale(2.2, 1.5);   // dirigeable mort-vivant (Prince des ténèbres)
    c.globalAlpha = 0.7; circ(c, 0, 0, 7, "rgba(120,80,180,.6)", "#c79bff", 1.5);
    c.fillStyle = "#e8d6ff"; c.fillRect(-3, -2, 2, 2); c.fillRect(1, -2, 2, 2);
  } else if (p.mode === "rang") { // lame courbe qui tourne
    c.rotate(time * 18);
    c.strokeStyle = k === "fire" ? "#ff5a3d" : "#ffd27a"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(-7, -6); c.quadraticCurveTo(2, 0, -7, 6); c.stroke(); c.lineCap = "butt";
  } else if (p.a.plasma) { // boule de plasma (Maître du plasma suprême)
    const R = p.r * 0.9;
    const gr = c.createRadialGradient(0, 0, 1, 0, 0, R * 1.6); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, "#c8a8ff"); gr.addColorStop(0.7, "rgba(140,80,255,.55)"); gr.addColorStop(1, "rgba(0,240,255,0)");
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R * 1.6, 0, TAU); c.fill();
    c.strokeStyle = "rgba(0,240,255,.8)"; c.lineWidth = 1; c.rotate(time * 6);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, R * (0.7 + i * 0.15), i, i + 2); c.stroke(); }
  } else if (p.a.ball) { // boule à pointes qui roule
    c.rotate(time * 8);
    circ(c, 0, 0, p.r * 0.75, p.a.ceram >= 6 ? "#c0303a" : "#7a8494", "#0b0b10");
    spikes(c, 8, p.r * 0.75, 3, "#e8e8e8");
  } else if (p.bomb) {
    // traînée
    if (sp) { c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(-Math.cos(ang) * 12, -Math.sin(ang) * 12); c.stroke(); }
    if (k === "cold") { c.rotate(time * 4); c.fillStyle = "#cdf6ff"; star(c, 6, 6, 3); }
    else if (k === "normal") { circ(c, 0, 0, 5.5, "#7dff3d", "#2e6a1a"); circ(c, -1.5, -1.5, 1.6, "rgba(255,255,255,.7)"); }
    else if (p.a.seek) { c.rotate(ang); rect(c, -6, -2, 10, 4, "#c8ccd6", "#0b0b10"); c.fillStyle = "#ff4f4f"; c.beginPath(); c.moveTo(4, -2); c.lineTo(8, 0); c.lineTo(4, 2); c.fill(); c.fillStyle = "#ffb347"; c.beginPath(); c.moveTo(-6, -1.5); c.lineTo(-10 - Math.random() * 3, 0); c.lineTo(-6, 1.5); c.fill(); }
    else { circ(c, 0, 0, 5, "#3a3f4d", "#ff9a3d", 1.2); circ(c, -1.5, -1.5, 1.4, "rgba(255,255,255,.5)"); c.fillStyle = Math.sin(time * 40) > 0 ? "#ffef7a" : "#ff6a2a"; c.fillRect(2.5, -5.5, 2, 2); }
  } else if (p.a.laser) { // tir laser
    c.rotate(ang); c.strokeStyle = "rgba(255,79,216,.5)"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(-9, 0); c.lineTo(5, 0); c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, 0); c.lineTo(4, 0); c.stroke(); c.lineCap = "butt";
  } else if (k === "magic") {
    const gr = c.createRadialGradient(0, 0, 0, 0, 0, p.r * 1.6); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.4, col); gr.addColorStop(1, "rgba(181,140,255,0)");
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, p.r * 1.6, 0, TAU); c.fill();
  } else if (k === "fire") {
    c.rotate(ang);
    const gr = c.createLinearGradient(-10, 0, 4, 0); gr.addColorStop(0, "rgba(255,60,20,0)"); gr.addColorStop(1, "#ffd54a");
    c.fillStyle = gr; c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(0, -4, -10, 0); c.quadraticCurveTo(0, 4, 4, 0); c.fill();
  } else if (k === "energy") {
    c.rotate(ang); c.strokeStyle = col; c.lineWidth = 2; c.shadowColor = col; c.shadowBlur = 6;
    c.beginPath(); c.moveTo(-9, 0); c.lineTo(-5, -2); c.lineTo(-1, 2); c.lineTo(4, 0); c.stroke();
  } else if (k === "cold") {
    c.rotate(ang); c.fillStyle = "#cdf6ff"; c.beginPath(); c.moveTo(6, 0); c.lineTo(0, -2.5); c.lineTo(-6, 0); c.lineTo(0, 2.5); c.fill();
  } else if (p.a.glue) {
    c.rotate(ang); c.fillStyle = "#b6ff3d"; c.beginPath(); c.moveTo(5, 0); c.quadraticCurveTo(0, -3.5, -5, 0); c.quadraticCurveTo(0, 3.5, 5, 0); c.fill();
  } else if (p.frag) {
    c.rotate(ang); c.fillStyle = "#ffd27a"; c.beginPath(); c.moveTo(3, 0); c.lineTo(-2, -1.5); c.lineTo(-2, 1.5); c.fill();
  } else { // fléchette : tige, pointe, empennage
    c.rotate(ang);
    c.strokeStyle = "rgba(232,251,255,.25)"; c.lineWidth = 1; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-14, 0); c.stroke();
    rect(c, -6, -0.8, 9, 1.6, "#c8ccd6");
    c.fillStyle = "#e8fbff"; c.beginPath(); c.moveTo(6, 0); c.lineTo(2.5, -2.2); c.lineTo(2.5, 2.2); c.fill();
    c.fillStyle = "#ff4f6a"; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-8.5, -2.5); c.lineTo(-4.5, 0); c.lineTo(-8.5, 2.5); c.fill();
  }
  c.restore();
}

// Obus en cloche (mortier, alchimiste, météores…) : ombre au sol + projectile en hauteur.
export function drawLob(c, l, isNew) {
  if (l.t < 0) return;
  const k = l.t / l.T;
  const gx = l.x0 + (l.x - l.x0) * k, gy = l.y0 + (l.y - l.y0) * k;
  const hgt = Math.sin(k * Math.PI) * 60;
  const col = l.a.kind === "normal" ? "#3ddc68" : l.a.kind === "fire" ? "#ff6e3d" : l.a.kind === "cold" ? "#9ff3ff" : "#d6a35c";
  if (!isNew) { c.fillStyle = col; c.beginPath(); c.arc(gx, gy - hgt, 5 + Math.sin(k * Math.PI) * 3, 0, TAU); c.fill(); return; }
  c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(gx, gy, 5 - hgt / 30, 2.5, 0, 0, TAU); c.fill();
  c.strokeStyle = "rgba(255,255,255,.25)"; c.setLineDash([2, 4]); c.beginPath(); c.arc(l.x, l.y, 8 + (1 - k) * 8, 0, TAU); c.stroke(); c.setLineDash([]);
  const R = 4.5 + Math.sin(k * Math.PI) * 2.5;
  if (l.a.kind === "normal") { circ(c, gx, gy - hgt, R, "rgba(61,220,104,.85)", "#e8e8e8", 1); rect(c, gx - 1, gy - hgt - R - 3, 2, 3, "#c8ccd6"); }
  else circ(c, gx, gy - hgt, R, "#2e3240", col, 1.5);
}

// Rayons (lasers, rayons de soleil) : un cœur clair dans une lueur colorée.
export function drawBeam(c, x0, y0, x1, y1, w, color, isNew) {
  if (!isNew) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); return; }
  c.lineCap = "round";
  c.strokeStyle = color; c.globalAlpha *= 0.45; c.lineWidth = w * 2.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.globalAlpha /= 0.45; c.strokeStyle = "#ffffff"; c.lineWidth = Math.max(1, w * 0.6); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.lineCap = "butt";
}
