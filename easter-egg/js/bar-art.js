// js/bar-art.js — dessin de la salle du « Dernier Verre » et des clients (pixel art fait au canvas, sans image).
//
// drawScene(ctx, t, opts) dessine tout le décor à l'instant t (secondes) : pluie derrière la vitre, enseigne néon,
// étagère de bouteilles, client au comptoir, verre servi, améliorations achetées (jukebox, chat robot…).

import { INGREDIENTS } from "./bar-data.js";

export const W = 720;
export const H = 300;
const PX = 7;                      // taille d'un « pixel » des portraits

// Petit générateur pour les décors fixes (gouttes, fenêtres) : toujours les mêmes positions.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const R = seeded(42);
const DROPS = Array.from({ length: 70 }, () => ({ x: R(), y: R(), v: 0.6 + R() * 0.8, l: 6 + R() * 10 }));
const LIGHTS = Array.from({ length: 34 }, () => ({ x: R(), y: R() * 0.8, r: 2 + R() * 6, c: ["#ff2a6d", "#00f0ff", "#fcee0a", "#b77dff", "#5dffb0"][Math.floor(R() * 5)], p: R() * 6 }));
const BOTTLES = Array.from({ length: 14 }, (_, i) => ({ h: 26 + R() * 22, w: 10 + R() * 6, c: ["#ff5fae", "#ff9a3c", "#4fa8ff", "#5dffb0", "#b77dff", "#d0d0d8"][i % 6], neck: R() > 0.4 }));

// Couleur d'un mélange : moyenne des couleurs des ingrédients, pondérée par les doses.
export function mixColor(mix) {
  let r = 0, g = 0, b = 0, n = 0;
  for (const ing of INGREDIENTS) {
    const q = mix[ing.id] || 0;
    if (!q) continue;
    const c = parseInt(ing.color.slice(1), 16);
    r += ((c >> 16) & 255) * q; g += ((c >> 8) & 255) * q; b += (c & 255) * q; n += q;
  }
  if (!n) return "rgba(200,220,255,0.15)";
  return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
}

// Apparence aléatoire (mais stable) pour les clients de passage.
export function randomLook(seed) {
  const r = seeded(seed + 7);
  const p = (list) => list[Math.floor(r() * list.length)];
  return {
    skin: p(["#f0d2b8", "#e2b493", "#c68e6b", "#9a6a4f", "#6e4632", "#ffd9c4"]),
    hair: p(["#1a1a1a", "#5a3a22", "#d9b25a", "#c93a3a", "#3aa0ff", "#e6e6e6", "#7b4dff"]),
    hairStyle: p(["bob", "shaved", "long", "cap", "bun", "twin"]),
    eyes: p(["#3a2a1a", "#2a6aff", "#5dffb0", "#ffb347", "#ff2a6d"]),
    coat: p(["#1b1630", "#2f2f3a", "#40261a", "#123040", "#3a1030"]),
    accent: p(["#00f0ff", "#fcee0a", "#ff2a6d", "#5dffb0"]),
    visor: r() < 0.2, scar: r() < 0.2, chromeArm: r() < 0.2, earrings: r() < 0.3
  };
}

/* ---------- Portrait ---------- */

function block(ctx, ox, oy, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x * PX, oy + y * PX, w * PX, h * PX);
}

// cx : centre ; top : haut du portrait. mood : "", "ok" ou "bad". t : temps (clignements).
export function drawPerson(ctx, cx, top, look, t, mood = "") {
  const big = !!look.big;
  const ox = Math.round(cx - 12 * PX);
  const oy = Math.round(top + Math.sin(t * 1.3) * 2);
  const b = (x, y, w, h, c) => block(ctx, ox, oy, x, y, w, h, c);
  const shade = (hex, f) => {
    const c = parseInt(hex.slice(1), 16);
    const k = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${k((c >> 16) & 255)},${k((c >> 8) & 255)},${k(c & 255)})`;
  };

  // Cheveux longs (derrière la tête)
  if (look.hairStyle === "long") b(6, 3, 12, 17, shade(look.hair, 0.8));
  if (look.hairStyle === "twin") { b(3, 6, 3, 12, look.hair); b(18, 6, 3, 12, look.hair); b(2, 15, 3, 4, shade(look.hair, 0.8)); b(19, 15, 3, 4, shade(look.hair, 0.8)); }
  if (look.hairStyle === "bun") { b(9, -1, 6, 3, look.hair); b(10, -2, 4, 1, shade(look.hair, 1.15)); }

  // Corps et manteau
  const sw = big ? 24 : 20;
  const sx = 12 - sw / 2;
  b(sx + 2, 19, sw - 4, 2, look.coat);
  b(sx, 21, sw, 9, look.coat);
  b(sx + 1, 21, 1, 9, shade(look.coat, 1.4));
  b(11, 19, 2, 6, shade(look.coat, 0.7));                   // col
  b(sx + 3, 22, 2, 1, look.accent);                        // liseré néon
  b(sx + sw - 5, 22, 2, 1, look.accent);
  if (look.chromeArm) { b(sx + sw - 4, 20, 4, 10, "#9aa3b0"); b(sx + sw - 3, 21, 1, 8, "#e2e8f0"); b(sx + sw - 4, 24, 4, 1, "#5a6270"); }
  if (look.android) { b(10, 23, 4, 1, look.accent); b(11, 25, 2, 2, look.accent); }

  // Cou et tête
  b(10, 16, 4, 4, shade(look.skin, 0.85));
  b(7, 4, 10, 13, look.skin);
  b(6, 6, 1, 9, look.skin);
  b(17, 6, 1, 9, look.skin);
  b(8, 16, 8, 1, shade(look.skin, 0.9));
  b(16, 6, 1, 10, shade(look.skin, 0.88));                  // ombre de joue
  if (look.android) { b(7, 10, 1, 1, "#9aa8c0"); b(16, 10, 1, 1, "#9aa8c0"); b(12, 4, 1, 4, "#b8c4d8"); }

  // Cheveux (dessus)
  const hs = look.hairStyle;
  if (hs === "bob" || hs === "twin" || hs === "long" || hs === "bun") {
    b(6, 3, 12, 3, look.hair);
    b(6, 6, 2, hs === "bob" ? 9 : 4, look.hair);
    b(16, 6, 2, hs === "bob" ? 9 : 4, look.hair);
    b(8, 6, 3, 1, look.hair);
    b(7, 3, 6, 1, shade(look.hair, 1.25));
  } else if (hs === "shaved") {
    b(7, 3, 10, 2, shade(look.hair, 1.0));
    b(6, 5, 1, 3, look.hair); b(17, 5, 1, 3, look.hair);
  } else if (hs === "cap") {
    b(6, 2, 12, 4, look.accent === "#fcee0a" ? "#2a3a30" : shade(look.coat, 1.3));
    b(5, 5, 14, 1, "#151515");
    b(10, 3, 4, 1, look.accent);
    b(6, 6, 1, 4, look.hair); b(17, 6, 1, 4, look.hair);
  }

  // Yeux (clignent toutes les ~4 s)
  const blink = (t % 4.2) < 0.13;
  if (blink) { b(9, 10, 2, 1, shade(look.skin, 0.6)); b(13, 10, 2, 1, shade(look.skin, 0.6)); }
  else {
    b(9, 9, 2, 2, "#f4f4f8"); b(13, 9, 2, 2, "#f4f4f8");
    b(10, 9, 1, 2, look.eyes); b(13, 9, 1, 2, look.eyes);
    if (look.android) { ctx.save(); ctx.shadowColor = look.eyes; ctx.shadowBlur = 10; b(9, 9, 2, 2, look.eyes); b(13, 9, 2, 2, look.eyes); ctx.restore(); }
  }
  b(9, 8, 2, 1, shade(look.hair === look.skin ? "#888888" : look.hair, 0.8));   // sourcils
  b(13, 8, 2, 1, shade(look.hair === look.skin ? "#888888" : look.hair, 0.8));
  if (mood === "bad") { b(9, 7, 1, 1, shade(look.hair, 0.8)); b(14, 7, 1, 1, shade(look.hair, 0.8)); }

  // Nez, bouche
  b(12, 11, 1, 2, shade(look.skin, 0.8));
  if (mood === "ok") { b(10, 14, 4, 1, "#7a2a3a"); b(9, 13, 1, 1, "#7a2a3a"); b(14, 13, 1, 1, "#7a2a3a"); }
  else if (mood === "bad") { b(10, 14, 4, 1, "#5a2a2a"); b(9, 15, 1, 1, "#5a2a2a"); b(14, 15, 1, 1, "#5a2a2a"); }
  else b(10, 14, 4, 1, shade(look.skin, 0.6));
  if (look.mustache) { b(9, 13, 6, 1, look.hair); b(8, 14, 2, 1, look.hair); b(14, 14, 2, 1, look.hair); }

  // Accessoires
  if (look.scar) { b(15, 8, 1, 4, "#c0485a"); b(14, 9, 1, 1, "#c0485a"); }
  if (look.earrings) { b(6, 13, 1, 2, look.accent); b(17, 13, 1, 2, look.accent); }
  if (look.monocle) {
    ctx.strokeStyle = look.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ox + 13.5 * PX, oy + 10 * PX, PX * 1.8, 0, Math.PI * 2); ctx.stroke();
    b(15, 11, 1, 5, shade(look.accent, 0.7));
  }
  if (look.visor) {
    ctx.save(); ctx.globalAlpha = 0.55; b(7, 9, 10, 2, look.accent); ctx.restore();
    b(6, 9, 1, 2, "#222"); b(17, 9, 1, 2, "#222");
  }
  if (look.holo) {
    ctx.save(); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3);
    b(20, 4 + Math.round(Math.sin(t * 2) * 1), 3, 2, look.accent); b(21, 7, 1, 1, look.accent);
    ctx.restore();
  }
}

/* ---------- Décor ---------- */

export function drawScene(ctx, t, opts = {}) {
  const { upgrades = [], look = null, mood = "", glass = null, sign = "LE DERNIER VERRE", night = 1 } = opts;
  const has = (id) => upgrades.includes(id);

  // Mur
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, "#120d1f"); wall.addColorStop(1, "#07060d");
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);

  // Vitre et pluie (gauche)
  const wx = 24, wy = 40, ww = 210, wh = 150;
  ctx.fillStyle = "#050a14"; ctx.fillRect(wx, wy, ww, wh);
  for (const l of LIGHTS) {
    const a = 0.35 + 0.25 * Math.sin(t * 0.8 + l.p);
    ctx.globalAlpha = a; ctx.fillStyle = l.c;
    ctx.beginPath(); ctx.arc(wx + l.x * ww, wy + 20 + l.y * (wh - 30), l.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(160,190,255,.35)"; ctx.lineWidth = 1;
  for (const d of DROPS) {
    const y = wy + ((d.y * wh + t * 90 * d.v) % wh);
    const x = wx + d.x * ww;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, Math.min(wy + wh, y + d.l)); ctx.stroke();
  }
  ctx.strokeStyle = "#2a2440"; ctx.lineWidth = 6; ctx.strokeRect(wx, wy, ww, wh);
  ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();

  // Enseigne néon (clignote un peu, plus stable avec l'enseigne achetée)
  const flick = has("sign") ? 1 : (Math.sin(t * 13) > 0.97 ? 0.35 : 1);
  ctx.save();
  ctx.font = "700 26px Rajdhani, 'Arial Narrow', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 18 * flick;
  ctx.fillStyle = `rgba(255,90,140,${0.95 * flick})`;
  ctx.fillText(sign, 470, 26);
  ctx.shadowBlur = 0; ctx.fillStyle = `rgba(255,225,235,${0.55 * flick})`; ctx.fillText(sign, 470, 26);
  if (has("sign")) { ctx.shadowColor = "#00f0ff"; ctx.strokeStyle = "rgba(0,240,255,.8)"; ctx.lineWidth = 2; ctx.strokeRect(330, 10, 280, 32); }
  ctx.restore();

  // Étagère de bouteilles (droite)
  ctx.fillStyle = "#1d1630"; ctx.fillRect(470, 110, 230, 6); ctx.fillRect(470, 60, 230, 4);
  let bx = 478;
  for (const bt of BOTTLES) {
    if (bx > 690) break;
    const by = 110 - bt.h;
    ctx.fillStyle = bt.c; ctx.globalAlpha = 0.85;
    ctx.fillRect(bx, by + 8, bt.w, bt.h - 8);
    if (bt.neck) ctx.fillRect(bx + bt.w / 2 - 2, by, 4, 9);
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff"; ctx.fillRect(bx + 2, by + 10, 2, bt.h - 14);
    ctx.globalAlpha = 1;
    bx += bt.w + 5;
  }

  // Écran holo
  if (has("holo")) {
    ctx.save(); ctx.globalAlpha = 0.8;
    ctx.fillStyle = "rgba(0,240,255,.08)"; ctx.fillRect(250, 50, 70, 50);
    ctx.strokeStyle = "rgba(0,240,255,.7)"; ctx.strokeRect(250, 50, 70, 50);
    for (let i = 0; i < 6; i++) {
      const hgt = 8 + 16 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = i % 2 ? "#ff5fae" : "#00f0ff"; ctx.fillRect(256 + i * 10, 96 - hgt, 6, hgt);
    }
    ctx.restore();
  }

  // Jukebox
  if (has("jukebox")) {
    ctx.fillStyle = "#2a1838"; ctx.fillRect(250, 150, 60, 90);
    ctx.fillStyle = "#3a2250"; ctx.beginPath(); ctx.arc(280, 152, 30, Math.PI, 0); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ["#ff2a6d", "#fcee0a", "#00f0ff", "#5dffb0"][(i + Math.floor(t * 2)) % 4];
      ctx.fillRect(256 + i * 13, 170, 9, 40);
    }
  }

  // Plantes
  if (has("plants")) {
    for (const px of [10, 680]) {
      ctx.fillStyle = "#3a2a20"; ctx.fillRect(px, 222, 28, 22);
      ctx.fillStyle = "#2fd68a";
      for (let i = 0; i < 5; i++) {
        const sway = Math.sin(t * 1.2 + i) * 2;
        ctx.beginPath(); ctx.ellipse(px + 4 + i * 5 + sway, 212 - (i % 2) * 8, 4, 12, (i - 2) * 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Client
  // Suspensions (cônes de lumière)
  for (const lx of [300, 640]) {
    ctx.strokeStyle = "#2a2440"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 54); ctx.stroke();
    ctx.fillStyle = "#3a2e50"; ctx.beginPath(); ctx.moveTo(lx - 14, 66); ctx.lineTo(lx + 14, 66); ctx.lineTo(lx + 6, 54); ctx.lineTo(lx - 6, 54); ctx.fill();
    const cone = ctx.createLinearGradient(0, 66, 0, 238);
    cone.addColorStop(0, "rgba(255,190,120,.16)"); cone.addColorStop(1, "rgba(255,190,120,0)");
    ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(lx - 12, 66); ctx.lineTo(lx + 12, 66); ctx.lineTo(lx + 70, 238); ctx.lineTo(lx - 70, 238); ctx.fill();
    ctx.fillStyle = "#ffd9a0"; ctx.fillRect(lx - 6, 65, 12, 3);
  }

  // Client
  if (look) drawPerson(ctx, 470, 70, look, t, mood);

  // Comptoir
  const top = 238;
  const ct = ctx.createLinearGradient(0, top, 0, H);
  ct.addColorStop(0, "#3a2a48"); ct.addColorStop(0.08, "#221a30"); ct.addColorStop(1, "#0c0914");
  ctx.fillStyle = ct; ctx.fillRect(0, top, W, H - top);
  ctx.fillStyle = "rgba(255,42,109,.55)"; ctx.fillRect(0, top, W, 2);
  ctx.fillStyle = "rgba(0,240,255,.25)"; ctx.fillRect(0, top + 18, W, 1);

  // Chat robot sur le comptoir
  if (has("cat")) {
    const cx = 610, cy = top - 2;
    ctx.fillStyle = "#c8ccd8"; ctx.fillRect(cx, cy - 18, 30, 18); ctx.fillRect(cx + 22, cy - 28, 14, 14);
    ctx.beginPath(); ctx.moveTo(cx + 22, cy - 28); ctx.lineTo(cx + 25, cy - 34); ctx.lineTo(cx + 28, cy - 28); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 30, cy - 28); ctx.lineTo(cx + 33, cy - 34); ctx.lineTo(cx + 36, cy - 28); ctx.fill();
    const blinkCat = (t % 5.3) < 0.15;
    ctx.fillStyle = "#00f0ff";
    if (!blinkCat) { ctx.fillRect(cx + 25, cy - 23, 3, 3); ctx.fillRect(cx + 31, cy - 23, 3, 3); }
    ctx.strokeStyle = "#c8ccd8"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.quadraticCurveTo(cx - 14, cy - 10 + Math.sin(t * 2) * 6, cx - 10, cy - 24); ctx.stroke();
  }

  // Verre servi
  if (glass) drawGlass(ctx, 470, top - 2, glass, 1);

  // Heure et nuit
  ctx.font = "13px 'Share Tech Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.fillText(`NUIT ${String(night).padStart(2, "0")}`, 30, 12);
}

// Verre (base au point x, y). glass : { color, big, ice }.
export function drawGlass(ctx, x, y, glass, scale = 1) {
  const w = (glass.big ? 34 : 26) * scale;
  const h = (glass.big ? 46 : 36) * scale;
  ctx.save();
  ctx.fillStyle = glass.color;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 3, y - h * 0.82); ctx.lineTo(x + w / 2 - 3, y - h * 0.82);
  ctx.lineTo(x + w / 2 - 6, y - 4); ctx.lineTo(x - w / 2 + 6, y - 4); ctx.closePath(); ctx.fill();
  if (glass.ice) { ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(x - 7 * scale, y - h * 0.7, 7 * scale, 7 * scale); ctx.fillRect(x + 1 * scale, y - h * 0.55, 6 * scale, 6 * scale); }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(220,235,255,.8)"; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x - w / 2 + 6, y - 2); ctx.lineTo(x + w / 2 - 6, y - 2); ctx.lineTo(x + w / 2, y - h);
  ctx.stroke();
  ctx.shadowColor = glass.color; ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(x - w / 2 + 4, y - h + 4, 2, h - 10);
  ctx.restore();
}
