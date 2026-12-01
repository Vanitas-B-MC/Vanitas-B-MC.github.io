// js/ui-legend.js — interface de « La Légende des Éclats » (moteur dans legend.js, monde dans legend-data.js).
// Écrans : menu (nouvelle graine, mode, reprise) → jeu (canvas + bandeau + commandes tactiles) → pause (objets, suivi
// des emplacements) → fin (temps, solution complète de la graine).
// Clavier : flèches / ZQSD / WASD, Espace ou J épée, K ou Maj objet, E ou Entrée interagir, Tab ou X changer d'objet, I ou Échap pause.

import * as L from "./legend.js";
import { h, fmt } from "./ui.js";
import { createSfx } from "./sfx.js";
import { wealthBonus } from "./rewards.js";

const TS = 16;          // pixels par case (monde)
const S = 3;            // facteur de rendu
const VW = L.RW * TS, VH = L.RH * TS;

const PAL = {
  bourg:   { g1: "#4f9e4a", g2: "#43904a", path: "#d2b07a", tree: "#1f5a30", tree2: "#2d7a3e", rock: "#7d7a88", water: "#2a6cb2", roof: "#c84a5a", wall: "#efe1c4" },
  prairie: { g1: "#5aa84e", g2: "#4c9a46", path: "#d8b47c", tree: "#1f5a30", tree2: "#2f7d40", rock: "#7d7a88", water: "#2a6cb2" },
  foret:   { g1: "#2f7a3e", g2: "#296e38", path: "#a8875a", tree: "#123c22", tree2: "#1d5a30", rock: "#6a6a74", water: "#1e5a8e" },
  marais:  { g1: "#3a7a64", g2: "#336e5a", path: "#9a8a62", tree: "#1a4a3a", tree2: "#26604a", rock: "#5e6a70", water: "#245a7a" },
  lac:     { g1: "#56a65a", g2: "#4a9850", path: "#d8b47c", tree: "#1f5a30", tree2: "#2f7d40", rock: "#7d7a88", water: "#2470c8" },
  plage:   { g1: "#e4cf96", g2: "#dcc488", path: "#f0dcaa", tree: "#2a6a3a", tree2: "#3a8a4a", rock: "#9a8a7a", water: "#2a8ad0" },
  mont:    { g1: "#8a7e6a", g2: "#7e725e", path: "#b8a47e", tree: "#3a4a3a", tree2: "#4a5a48", rock: "#5e5a66", water: "#2a6cb2" },
  ruines:  { g1: "#6a9a54", g2: "#5e8e4c", path: "#c2a878", tree: "#2a5a32", tree2: "#386e40", rock: "#8a8494", water: "#2a6cb2" },
  tour:    { g1: "#4a3e6a", g2: "#43385e", path: "#7a6aa0", tree: "#241a3a", tree2: "#30244a", rock: "#5a4e7a", water: "#3a2a8a", neon: "#ff2bd6" },
  maison:  { floor: "#a8743a", floor2: "#986832", wall: "#5a3a22", water: "#2a6cb2" },
  grotte:  { floor: "#4a3e36", floor2: "#42362e", wall: "#2a221e", water: "#1e3a5a" },
  d1:      { floor: "#3e5a44", floor2: "#38523e", wall: "#1e3426", trim: "#5dffb0", water: "#1e5a7a" },
  d2:      { floor: "#344a6a", floor2: "#2e4260", wall: "#18243a", trim: "#00f0ff", water: "#1e4a9a" },
  d3:      { floor: "#5e4638", floor2: "#563e32", wall: "#2e1e18", trim: "#ff9a3c", water: "#1e3a5a" },
  tourin:  { floor: "#3a2e52", floor2: "#342848", wall: "#1a1228", trim: "#ff2bd6", water: "#2a1a6a" },
};
const OW_PALS = [["mont", "mont", "mont", "tour"], ["foret", "prairie", "bourg", "ruines"], ["marais", "lac", "plage", "plage"]];
function palFor(mapId, rx, ry) {
  if (mapId === "monde") return PAL[OW_PALS[ry]?.[rx] ?? "prairie"];
  if (mapId === "tour") return PAL.tourin;
  return PAL[L.MAPS[mapId].def.pal] ?? PAL.d1;
}

/* ================= Petits outils de dessin ================= */
const rect = (c, x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(x, y, w, hh); };
const circ = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const ell = (c, x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
const hsh = (x, y, k = 0) => { let v = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/* ================= Tuiles ================= */

function drawTile(c, g, mapId, x, y, P, ow) {
  const ch = L.tileAt(g, x, y, L.MAPS[mapId]);
  const X = (x % L.RW) * TS, Y = (y % L.RH) * TS;
  const ground = () => {
    if (ow) { rect(c, X, Y, TS, TS, hsh(x, y) > 0.5 ? P.g1 : P.g2); if (hsh(x, y, 3) > 0.7) { c.fillStyle = shade(P.g1, 0.18); c.fillRect(X + hsh(x, y, 4) * 12, Y + hsh(x, y, 5) * 12, 2, 3); } }
    else { rect(c, X, Y, TS, TS, (x + y) % 2 ? P.floor : P.floor2); c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 0.6; c.strokeRect(X + 0.3, Y + 0.3, TS - 0.6, TS - 0.6); }
  };
  const above = L.tileAt(g, x, y - 1, L.MAPS[mapId]);
  const below = L.tileAt(g, x, y + 1, L.MAPS[mapId]);
  switch (ch) {
    case ".": ground(); break;
    case ",": ground(); if (ow) for (let k = 0; k < 3; k++) { const fx = X + 3 + hsh(x, y, k) * 10, fy = Y + 3 + hsh(y, x, k) * 10; circ(c, fx, fy, 1.4, ["#ffd23a", "#ff6aa8", "#ffffff"][k]); } break;
    case ":": rect(c, X, Y, TS, TS, ow ? P.path : P.floor); if (ow) for (let k = 0; k < 2; k++) ell(c, X + 3 + hsh(x, y, k + 7) * 10, Y + 3 + hsh(x, y, k + 9) * 10, 1.6, 1, shade(P.path, -0.12)); break;
    case "#": {
      ground();
      circ(c, X + 8, Y + 9, 8, P.tree); circ(c, X + 6, Y + 7, 5.5, P.tree2); circ(c, X + 11, Y + 6, 4, P.tree2); circ(c, X + 6, Y + 5.5, 2, shade(P.tree2, 0.25));
      break;
    }
    case "T": {
      if (ow) { rect(c, X, Y, TS, TS, P.rock); rect(c, X, Y, TS, 3, shade(P.rock, 0.2)); rect(c, X, Y + TS - 3, TS, 3, shade(P.rock, -0.25)); c.strokeStyle = shade(P.rock, -0.3); c.lineWidth = 0.7; c.beginPath(); c.moveTo(X + 3 + hsh(x, y) * 8, Y + 3); c.lineTo(X + 6 + hsh(x, y, 2) * 6, Y + 11); c.stroke(); }
      else { rect(c, X, Y, TS, TS, P.wall); rect(c, X, Y, TS, 2, shade(P.wall, 0.15)); if (below !== "T" && below !== "#") { rect(c, X, Y + TS - 3, TS, 3, shade(P.wall, -0.3)); rect(c, X, Y + TS - 4, TS, 1, P.trim ?? shade(P.wall, 0.3)); } c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 0.6; c.strokeRect(X + 0.5, Y + 0.5, TS - 1, 7); c.strokeRect(X + 0.5 + (y % 2) * 4, Y + 8, TS - 1, 7.5); }
      break;
    }
    case "~": {
      rect(c, X, Y, TS, TS, P.water);
      c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(X + 2, Y + 5 + hsh(x, y) * 4); c.quadraticCurveTo(X + 6, Y + 3, X + 10, Y + 5 + hsh(x, y) * 4); c.stroke();
      if (above !== "~" && above !== "#") rect(c, X, Y, TS, 2, "rgba(255,255,255,.35)");
      break;
    }
    case "b": ground(); circ(c, X + 8, Y + 9, 6.5, ow ? P.tree2 : "#3a7a3a"); circ(c, X + 6, Y + 7, 3.5, shade(ow ? P.tree2 : "#3a7a3a", 0.25)); circ(c, X + 11, Y + 10, 2, shade(ow ? P.tree2 : "#3a7a3a", 0.15)); break;
    case "R": ground(); ell(c, X + 8, Y + 12, 7, 3, "rgba(0,0,0,.25)"); circ(c, X + 8, Y + 8, 7, "#6a6470"); circ(c, X + 6, Y + 6, 3.5, "#8a8494"); c.strokeStyle = "#4a4450"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(X + 9, Y + 4); c.lineTo(X + 11, Y + 9); c.stroke(); break;
    case "c": {
      if (ow) { rect(c, X, Y, TS, TS, P.rock); rect(c, X, Y, TS, 3, shade(P.rock, 0.2)); } else rect(c, X, Y, TS, TS, P.wall);
      c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(X + 8, Y + 1); c.lineTo(X + 6, Y + 6); c.lineTo(X + 10, Y + 9); c.lineTo(X + 7, Y + 15); c.moveTo(X + 6, Y + 6); c.lineTo(X + 2, Y + 8); c.stroke();
      break;
    }
    case "h": {
      rect(c, X, Y, TS, TS, "#07060c");
      if (above !== "h") { rect(c, X, Y, TS, 4, ow ? shade(P.g1, -0.4) : shade(P.floor, -0.45)); }
      for (let k = 0; k < 2; k++) circ(c, X + 3 + hsh(x, y, k) * 10, Y + 6 + hsh(x, y, k + 2) * 8, 0.6, "rgba(160,120,255,.35)");
      break;
    }
    case "O": ground(); ell(c, X + 8, Y + 12, 5, 2, "rgba(0,0,0,.3)"); rect(c, X + 5.5, Y + 3, 5, 9, "#8a5a2c"); rect(c, X + 5.5, Y + 3, 5, 2, "#c88a4a"); circ(c, X + 8, Y + 6, 1.6, "#ffd23a"); break;
    case "=": rect(c, X, Y, TS, TS, P.water ?? "#2a6cb2"); rect(c, X, Y + 2, TS, 12, "#8a5a2c"); for (let k = 0; k < 4; k++) rect(c, X + k * 4, Y + 2, 0.7, 12, "#5a3a1c"); break;
    case "C": case "Y": case "Z": {
      ground();
      const open = L.opened(g, x, y) || (ch === "C" && g.got.has(L.MAPS[mapId].chests[`${x},${y}`]));
      const body = ch === "Z" ? "#c8a020" : ch === "Y" ? "#7a7a8a" : "#9a5a24";
      ell(c, X + 8, Y + 13.5, 7, 2, "rgba(0,0,0,.3)");
      rect(c, X + 2, Y + 5, 12, 9, body); rect(c, X + 2, Y + 5, 12, 1.5, shade(body, 0.3));
      if (open) { rect(c, X + 3, Y + 6, 10, 4, "#1a1010"); rect(c, X + 2, Y + 2, 12, 3, shade(body, 0.2)); }
      else { rect(c, X + 2, Y + 3, 12, 4, shade(body, 0.15)); rect(c, X + 7, Y + 7, 2, 3, "#ffd23a"); }
      rect(c, X + 2, Y + 9, 12, 1, "rgba(0,0,0,.3)");
      break;
    }
    case "L": case "M": {
      rect(c, X, Y, TS, TS, P.wall ?? "#333");
      rect(c, X + 1, Y + 1, TS - 2, TS - 2, ch === "M" ? "#6a4a1a" : "#5a3a1a");
      for (let k = 0; k < 3; k++) rect(c, X + 1, Y + 3 + k * 5, TS - 2, 1, "#3a2410");
      if (ch === "M") { circ(c, X + 8, Y + 8, 3.5, "#ffd23a"); rect(c, X + 7, Y + 8, 2, 4, "#ffd23a"); }
      else { circ(c, X + 8, Y + 7, 2, "#c8c8d0"); rect(c, X + 7.4, Y + 8, 1.2, 3, "#c8c8d0"); }
      break;
    }
    case "E": { ground(); rect(c, X + 2, Y + 2, 12, 12, P.wall ?? "#333"); ell(c, X + 8, Y + 8, 5.5, 4, "#ffffff"); circ(c, X + 8, Y + 8, 2.6, g.flags.has(`eye:${mapId}:${x},${y}`) ? "#5dffb0" : "#ff2bd6"); circ(c, X + 7, Y + 7, 0.8, "#fff"); break; }
    case "X": { ground(); for (let k = 0; k < 4; k++) rect(c, X + 1 + k * 4, Y, 2, TS, "#8a8a9a"); rect(c, X, Y + 3, TS, 2, "#6a6a7a"); rect(c, X, Y + 11, TS, 2, "#6a6a7a"); break; }
    case "F": { ground(); circ(c, X + 8, Y + 8, 7, "#2a1a4a"); c.strokeStyle = "#ff2bd6"; c.lineWidth = 1.2; c.beginPath(); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.094; c.lineTo(X + 8 + Math.cos(a) * 5, Y + 8 + Math.sin(a) * 5); } c.closePath(); c.stroke(); break; }
    case "D": {
      const wallRow = below !== "D";
      rect(c, X, Y, TS, TS, wallRow ? "#8a8aa0" : "#5a5a72");
      if (wallRow) { rect(c, X + 2, Y, 3, TS, "#b8b8cc"); rect(c, X + 11, Y, 3, TS, "#b8b8cc"); }
      else { rect(c, X, Y + 12, TS, 4, "#3a3a52"); for (let k = 0; k < 2; k++) rect(c, X + k * 8, Y + 2, 7, 1, "#7a7a92"); if (above !== "D") rect(c, X, Y, TS, 2, "#00f0ff"); }
      break;
    }
    case "H": {
      const wallRow = below !== "H";
      if (wallRow) { rect(c, X, Y, TS, TS, P.wall ?? "#efe1c4"); rect(c, X, Y, TS, 2, "rgba(0,0,0,.15)"); if (hsh(x, y) > 0.5) { rect(c, X + 4, Y + 4, 8, 6, "#3a5a8a"); rect(c, X + 7.5, Y + 4, 1, 6, "#efe1c4"); } }
      else { rect(c, X, Y, TS, TS, P.roof ?? "#c84a5a"); for (let k = 0; k < 4; k++) rect(c, X, Y + k * 4 + 3, TS, 1, shade(P.roof ?? "#c84a5a", -0.25)); }
      break;
    }
    case "s": ground(); rect(c, X + 7, Y + 8, 2, 7, "#6a4024"); rect(c, X + 2, Y + 2, 12, 8, "#a8743a"); rect(c, X + 4, Y + 4, 8, 1, "#5a3a1c"); rect(c, X + 4, Y + 6.5, 6, 1, "#5a3a1c"); break;
    case "p": ground(); ell(c, X + 8, Y + 13, 5, 2, "rgba(0,0,0,.3)"); circ(c, X + 8, Y + 9, 5, "#a86a3a"); rect(c, X + 5, Y + 3, 6, 3, "#8a5228"); circ(c, X + 6.5, Y + 8, 1.5, "#c88a5a"); break;
    case "S": case "P": case "Q": case "U": {
      rect(c, X, Y, TS, TS, "#6a4a2a"); rect(c, X, Y, TS, 3, "#8a6a3a");
      if (ch === "P") { circ(c, X + 8, Y + 9, 4, "#2a2a3a"); rect(c, X + 8, Y + 3, 1, 3, "#ffd23a"); }
      if (ch === "Q") { for (let k = 0; k < 3; k++) { rect(c, X + 4 + k * 3, Y + 4, 1, 9, "#c8a060"); rect(c, X + 3.5 + k * 3, Y + 3, 2, 2, "#c8c8d0"); } }
      if (ch === "U") { rect(c, X + 6, Y + 4, 4, 2, "#c8c8d0"); circ(c, X + 8, Y + 10, 4, "#ff4a6a"); }
      if (ch === "S") { circ(c, X + 8, Y + 9, 5, g.got.has("boutique") ? "#4a3a2a" : "#ffd23a"); if (!g.got.has("boutique")) { c.fillStyle = "#2a1a10"; c.font = "bold 8px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", X + 8, Y + 9.5); } }
      break;
    }
    default:
      if (ch >= "1" && ch <= "9") {
        if (ow) { rect(c, X, Y, TS, TS, "#8a8aa0"); c.fillStyle = "#14121e"; c.beginPath(); c.moveTo(X + 2, Y + TS); c.lineTo(X + 2, Y + 7); c.arc(X + 8, Y + 7, 6, Math.PI, 0); c.lineTo(X + 14, Y + TS); c.fill(); }
        else { ground(); rect(c, X + 3, Y + 8, 10, 8, "#07060c"); }
      } else ground();
  }
}

/* ================= Personnages ================= */

function drawHero(c, x, y, dir, walk, swing, hurt, swim, sword) {
  const bob = walk ? Math.abs(Math.sin(walk * 10)) * 1.2 : 0;
  c.save();
  c.translate(x, y - bob);
  if (hurt && Math.floor(performance.now() / 70) % 2) c.globalAlpha = 0.4;
  if (swim) { ell(c, 0, 4, 7, 3, "rgba(255,255,255,.4)"); c.beginPath(); c.rect(-10, -16, 20, 19); c.clip(); }
  ell(c, 0, 6, 5.5, 2, "rgba(0,0,0,.3)");
  const cape = "#6a3aa8", hood = "#7d4ac0", scarf = "#00e0f0", skin = "#f0c8a0";
  const step = walk ? Math.sin(walk * 10) * 1.6 : 0;
  // jambes
  rect(c, -3.5, 1 + Math.max(0, step) * 0.5, 3, 4.5, "#4a3020"); rect(c, 0.5, 1 + Math.max(0, -step) * 0.5, 3, 4.5, "#4a3020");
  // cape / corps
  c.fillStyle = cape; c.beginPath(); c.moveTo(-5.5, 2); c.lineTo(-4, -6); c.lineTo(4, -6); c.lineTo(5.5, 2); c.closePath(); c.fill();
  rect(c, -4, -2, 8, 1.5, "#3a2a1a");
  // bouclier (côté)
  if (dir !== 0) { const sx = dir === 1 ? -6 : dir === 3 ? 4 : 3.5; rect(c, sx, -5, 3, 6, "#8a9ab8"); rect(c, sx + 0.8, -4, 1.4, 4, "#ffd23a"); }
  // tête
  circ(c, 0, -9, 4.6, hood);
  if (dir === 0) { circ(c, 0, -9.5, 4, shade(hood, -0.15)); }
  else {
    const fx = dir === 1 ? 1.4 : dir === 3 ? -1.4 : 0;
    ell(c, fx, -8.2, 3.2, 2.8, skin);
    if (dir === 2) { rect(c, -1.8, -8.8, 1, 1.4, "#1a1028"); rect(c, 0.8, -8.8, 1, 1.4, "#1a1028"); }
    else rect(c, fx + (dir === 1 ? 1 : -2), -8.8, 1, 1.4, "#1a1028");
  }
  c.fillStyle = hood; c.beginPath(); c.moveTo(-4.6, -9); c.lineTo(0, -16); c.lineTo(4.6, -9); c.closePath(); c.fill();
  rect(c, -4.5, -5.6, 9, 2, scarf);
  if (dir !== 0) { rect(c, dir === 3 ? 2.5 : -5.5, -5, 2, 5 + Math.sin(performance.now() / 120) * 1, scarf); }
  c.restore();
  // épée
  if (swing > 0 && sword) {
    const k = 1 - swing / 0.24;
    const base = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][dir];
    const a = base - 1.2 + k * 2.4;
    c.save(); c.translate(x, y - 3);
    c.strokeStyle = sword >= 2 ? "#9af6ff" : "#e8eef8"; c.lineWidth = 2.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); c.stroke();
    c.globalAlpha = 0.35; c.strokeStyle = sword >= 2 ? "#00f0ff" : "#ffffff"; c.lineWidth = 8;
    c.beginPath(); c.arc(0, 0, 11, base - 1.2, a); c.stroke();
    c.restore();
  }
}

function drawEnemy(c, e, x, y, t) {
  const hit = e.hit > 0 && Math.floor(t * 30) % 2;
  c.save(); c.translate(x, y);
  if (hit) c.filter = "brightness(2.2)";
  ell(c, 0, 6, 5.5, 2, "rgba(0,0,0,.3)");
  const f = Math.sin(e.anim * 8);
  switch (e.t) {
    case "g": { const sq = e.hop > 0 ? 1.2 : 1 + f * 0.06; ell(c, 0, 2 - (e.hop > 0 ? 3 : 0), 6 / sq * 1.1, 5 * sq, "#3ad88a"); ell(c, -2, -1 - (e.hop > 0 ? 3 : 0), 2, 1.4, "#b0ffd8"); rect(c, -2.5, 0 - (e.hop > 0 ? 3 : 0), 1.2, 1.5, "#0a2a1a"); rect(c, 1.3, 0 - (e.hop > 0 ? 3 : 0), 1.2, 1.5, "#0a2a1a"); break; }
    case "m": case "n": case "a": {
      const big = e.t === "n";
      const s = big ? 1.25 : 1;
      c.scale(s, s);
      const body = e.t === "m" ? "#c84a3a" : e.t === "a" ? "#d88a2a" : "#7a8aa8";
      rect(c, -3.5, 1 + Math.max(0, f), 3, 4, "#2a2a3a"); rect(c, 0.5, 1 + Math.max(0, -f), 3, 4, "#2a2a3a");
      rect(c, -5, -6, 10, 8, body); rect(c, -5, -6, 10, 2, shade(body, 0.3));
      circ(c, 0, -9, 4.4, e.t === "n" ? "#9aaac8" : shade(body, -0.2));
      if (e.dir !== 0) rect(c, -3, -9.5, 6, 2, e.t === "n" ? "#ff2bd6" : "#1a1028");
      if (e.t === "m") { rect(c, 5, -12, 1.2, 16, "#8a6a3a"); c.fillStyle = "#d8d8e8"; c.beginPath(); c.moveTo(4.4, -12); c.lineTo(5.6, -15.5); c.lineTo(6.8, -12); c.fill(); }
      if (e.t === "a") { c.strokeStyle = "#8a5a2c"; c.lineWidth = 1.2; c.beginPath(); c.arc(6, -3, 5, -1.2, 1.2); c.stroke(); }
      if (e.t === "n") { rect(c, -8, -6, 3, 9, "#5a6a88"); rect(c, 5, -14, 1.5, 14, "#c8c8d8"); }
      break;
    }
    case "v": { const w = f * 4; c.fillStyle = "#7a4ab0"; c.beginPath(); c.moveTo(0, -4); c.lineTo(-8, -6 + w); c.lineTo(-4, -1); c.lineTo(0, -3); c.lineTo(4, -1); c.lineTo(8, -6 + w); c.closePath(); c.fill(); circ(c, 0, -3, 3, "#5a2a8a"); rect(c, -1.6, -4, 1, 1, "#ff4a6a"); rect(c, 0.6, -4, 1, 1, "#ff4a6a"); break; }
    case "u": { rect(c, -5, -10, 10, 15, "#4a2a5a"); rect(c, -5, -10, 10, 2, "#8a4aa8"); ell(c, 0, -4, 3.5, 2.6, "#ffffff"); circ(c, 0, -4, 1.6, "#ff2bd6"); break; }
    case "boss": drawBoss(c, e, t); break;
  }
  c.restore();
}

function drawBoss(c, e, t) {
  const stun = e.stun > 0;
  if (e.intro > 0) c.globalAlpha = 1 - e.intro / 1.2 * 0.7;
  switch (e.boss) {
    case "d1": {   // Gardien de Mousse : gros scarabée couvert de mousse
      ell(c, 0, 8, 16, 5, "rgba(0,0,0,.3)");
      const lg = Math.sin(e.anim * (e.state === "charge" ? 30 : 10)) * 2;
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) rect(c, sx * (9 + k), -4 + k * 5 + (k % 2 ? lg : -lg), sx * 6, 2, "#2a3a1a");
      ell(c, 0, 0, 13, 11, "#3a6a2a"); ell(c, 0, -2, 11, 9, "#4a8a3a");
      for (let k = 0; k < 6; k++) circ(c, -7 + hsh(k, 1) * 14, -8 + hsh(k, 2) * 12, 2.4, "#6ab84a");
      rect(c, -0.6, -10, 1.2, 18, "#2a4a1a");
      ell(c, 0, 10, 6, 3.5, "#2a3a1a"); circ(c, -2.5, 10, 1.2, e.state === "daze" ? "#ffd23a" : "#ff2a2a"); circ(c, 2.5, 10, 1.2, e.state === "daze" ? "#ffd23a" : "#ff2a2a");
      break;
    }
    case "d2": {   // Œil des Brumes
      for (let k = 0; k < 5; k++) { c.strokeStyle = "#3a6aa8"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-8 + k * 4, 6); c.quadraticCurveTo(-10 + k * 5 + Math.sin(t * 3 + k) * 4, 14, -8 + k * 4 + Math.sin(t * 4 + k) * 5, 22); c.stroke(); }
      circ(c, 0, 0, 12, "#2a4a7a"); circ(c, 0, 0, 10, stun ? "#ffffff" : "#4a7ab8");
      if (stun) { circ(c, 0, 0, 5, "#ff2bd6"); circ(c, 0, 0, 2.4, "#1a0a1a"); for (let k = 0; k < 3; k++) circ(c, Math.cos(t * 6 + k * 2) * 13, -14 + Math.sin(t * 6 + k * 2) * 2, 1.4, "#ffd23a"); }
      else { c.strokeStyle = "#1a2a4a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(0, 4, 9, 0); c.stroke(); }
      break;
    }
    case "d3": {   // Mâchoire de Roc
      ell(c, 0, 12, 16, 5, "rgba(0,0,0,.35)");
      rect(c, -14, -12, 28, 18, "#6a5a4e"); rect(c, -14, -12, 28, 4, "#8a7a6a");
      const open = e.mouth > 0 ? 7 : 1;
      rect(c, -10, 6, 20, open, "#1a0808"); rect(c, -14, 6 + open, 28, 6, "#5a4a3e");
      if (e.mouth > 0) { circ(c, 0, 8 + open / 2, 2.5, "#ff4a2a"); for (let k = 0; k < 4; k++) rect(c, -8 + k * 5, 6, 2, 2, "#e8e0d0"); }
      circ(c, -6, -4, 2.4, stun ? "#ffd23a" : "#ff9a3c"); circ(c, 6, -4, 2.4, stun ? "#ffd23a" : "#ff9a3c");
      if (stun) for (let k = 0; k < 3; k++) circ(c, Math.cos(t * 6 + k * 2) * 12, -16 + Math.sin(t * 6 + k * 2) * 2, 1.4, "#ffd23a");
      break;
    }
    case "tour": { // L'Archonte : silhouette masquée, cape, mains lumineuses
      ell(c, 0, 9, 9, 3, "rgba(0,0,0,.35)");
      c.fillStyle = "#1a1030"; c.beginPath(); c.moveTo(-11, 9); c.lineTo(-6, -10); c.lineTo(6, -10); c.lineTo(11, 9); c.closePath(); c.fill();
      rect(c, -6, -2, 12, 2, "#ff2bd6");
      circ(c, 0, -13, 5.5, "#2a1a4a"); ell(c, 0, -13, 4, 4.4, "#e8e4f4"); rect(c, -2.6, -14, 2, 1.2, "#ff2bd6"); rect(c, 0.6, -14, 2, 1.2, "#ff2bd6");
      c.fillStyle = "#ffd23a"; c.beginPath(); c.moveTo(-5, -18); c.lineTo(-3, -22); c.lineTo(0, -19); c.lineTo(3, -22); c.lineTo(5, -18); c.closePath(); c.fill();
      const gl = 2 + Math.sin(t * 8) * 1;
      circ(c, -9, 0, gl, "#ff2bd6"); circ(c, 9, 0, gl, "#00f0ff");
      if (stun) for (let k = 0; k < 3; k++) circ(c, Math.cos(t * 6 + k * 2) * 10, -24 + Math.sin(t * 6 + k * 2) * 2, 1.4, "#ffd23a");
      break;
    }
  }
}

function drawShot(c, s, x, y, t) {
  switch (s.t) {
    case "arrow": case "earrow": { const a = Math.atan2(s.vy, s.vx); c.save(); c.translate(x, y); c.rotate(a); rect(c, -6, -0.6, 10, 1.2, s.t === "arrow" ? "#e8d8b0" : "#a87a4a"); c.fillStyle = "#d8d8e8"; c.beginPath(); c.moveTo(4, -2); c.lineTo(7, 0); c.lineTo(4, 2); c.fill(); rect(c, -7, -1.6, 2, 3.2, "#ff4a6a"); c.restore(); break; }
    case "orb": circ(c, x, y, 3.4, "#ff2bd6"); circ(c, x, y, 1.6, "#ffffff"); break;
    case "bubble": circ(c, x, y, 3.6, "rgba(140,200,255,.55)"); circ(c, x - 1, y - 1, 1, "#ffffff"); break;
    case "bolt": { c.save(); c.globalCompositeOperation = "lighter"; circ(c, x, y, 6, s.mine ? "rgba(0,240,255,.4)" : "rgba(255,43,214,.4)"); circ(c, x, y, 3, s.mine ? "#9af6ff" : "#ff8ae8"); c.restore(); break; }
    case "beam": { c.save(); c.translate(x, y); c.rotate(Math.atan2(s.vy, s.vx)); c.globalCompositeOperation = "lighter"; ell(c, 0, 0, 7, 2.2, "rgba(0,240,255,.6)"); ell(c, 0, 0, 4, 1, "#ffffff"); c.restore(); break; }
    case "rock": { const k = Math.max(0, s.fall / 1.2); ell(c, s.tx * TS, s.ty * TS + 4, 6 * (1 - k * 0.5), 2.4 * (1 - k * 0.5), "rgba(0,0,0,.35)"); circ(c, s.tx * TS, s.ty * TS - k * 70, 5, "#6a5a4e"); break; }
  }
}

function drawDrop(c, d, x, y, t) {
  const bob = Math.sin(t * 5 + x) * 1.2;
  if (d.life < 2 && Math.floor(t * 12) % 2) return;
  switch (d.t) {
    case "heart": c.fillStyle = "#ff3a5a"; c.beginPath(); c.moveTo(x, y + 3 + bob); c.bezierCurveTo(x - 6, y - 2 + bob, x - 3, y - 6 + bob, x, y - 2 + bob); c.bezierCurveTo(x + 3, y - 6 + bob, x + 6, y - 2 + bob, x, y + 3 + bob); c.fill(); break;
    case "rubis": case "rubis5": { const col = d.t === "rubis" ? "#3ad86a" : "#3a8aff"; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 5 + bob); c.lineTo(x + 3, y - 1 + bob); c.lineTo(x, y + 4 + bob); c.lineTo(x - 3, y - 1 + bob); c.closePath(); c.fill(); rect(c, x - 1, y - 3 + bob, 1, 3, "rgba(255,255,255,.7)"); break; }
    case "bomb": circ(c, x, y + bob, 3.6, "#2a2a3a"); rect(c, x - 0.5, y - 6 + bob, 1, 3, "#ffd23a"); break;
    case "arrows": for (let k = 0; k < 3; k++) rect(c, x - 3 + k * 2.4, y - 4 + bob, 1, 8, "#c8a060"); break;
    case "container": { c.save(); c.globalCompositeOperation = "lighter"; circ(c, x, y + bob, 9, "rgba(255,80,120,.25)"); c.restore(); c.fillStyle = "#ff3a5a"; c.beginPath(); c.moveTo(x, y + 6 + bob); c.bezierCurveTo(x - 10, y - 2 + bob, x - 5, y - 10 + bob, x, y - 3 + bob); c.bezierCurveTo(x + 5, y - 10 + bob, x + 10, y - 2 + bob, x, y + 6 + bob); c.fill(); c.strokeStyle = "#ffd23a"; c.lineWidth = 1; c.stroke(); break; }
    case "shard": { c.save(); c.globalCompositeOperation = "lighter"; circ(c, x, y + bob, 12, ["rgba(93,255,176,.3)", "rgba(0,240,255,.3)", "rgba(255,154,60,.3)"][d.n - 1]); c.restore(); c.fillStyle = ["#5dffb0", "#00f0ff", "#ff9a3c"][d.n - 1]; c.beginPath(); c.moveTo(x, y - 9 + bob); c.lineTo(x + 5, y + bob); c.lineTo(x, y + 9 + bob); c.lineTo(x - 5, y + bob); c.closePath(); c.fill(); rect(c, x - 1, y - 5 + bob, 1.5, 6, "#ffffff"); break; }
  }
}

/* ================= Interface ================= */

export function createLegendUI(root, wallet) {
  const sv = () => wallet.data.legend;
  const save = () => { if (game) L.syncRun(game); wallet.saveLegend(); };
  const sfx = createSfx(() => sv().sfx);
  let active = false, raf = 0, last = 0;
  let game = null;           // état de jeu en cours
  let screen = "menu";       // menu | play | pause | end
  let endInfo = null;
  let seedDraft = L.randomSeed();
  let walkT = 0;
  const keys = new Set();
  const pressed = { attack: false, use: false, interact: false, cycle: 0 };

  const canvas = h("canvas", { class: "lg-canvas", width: String(VW * S), height: String(VH * S), tabindex: "0", "aria-label": "Écran de jeu" });
  const ctx = canvas.getContext("2d");
  const hud = h("div", { class: "lg-hud" });
  const msgEl = h("div", { class: "lg-msg", hidden: true });
  const overlay = h("div", { class: "lg-overlay", hidden: true });
  const touch = h("div", { class: "lg-touch" });
  const stage = h("div", { class: "lg-stage" }, canvas, msgEl, overlay);
  const playEl = h("div", { class: "lg-play", hidden: true }, hud, stage, touch);
  const menuEl = h("div", { class: "lg-menu" });
  root.append(menuEl, playEl);

  // ----- commandes tactiles
  const tdir = { x: 0, y: 0 };
  const pad = h("div", { class: "lg-pad" });
  for (const [lab, dx, dy, cls] of [["▲", 0, -1, "up"], ["◀", -1, 0, "left"], ["▶", 1, 0, "right"], ["▼", 0, 1, "down"]]) {
    const b = h("button", { type: "button", class: `lg-pad-${cls}`, "aria-label": lab });
    b.textContent = lab;
    const on = (e) => { e.preventDefault(); tdir.x = dx; tdir.y = dy; };
    const off = (e) => { e.preventDefault(); if (tdir.x === dx && tdir.y === dy) { tdir.x = 0; tdir.y = 0; } };
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointerleave", off); b.addEventListener("pointercancel", off);
    pad.append(b);
  }
  const tbtn = (label, cls, fn) => { const b = h("button", { type: "button", class: `lg-tbtn ${cls}` }, label); b.addEventListener("pointerdown", (e) => { e.preventDefault(); fn(); }); return b; };
  touch.append(pad, h("div", { class: "lg-tbtns" },
    tbtn("⚔", "is-a", () => { pressed.attack = true; }),
    tbtn("✦", "is-b", () => { pressed.use = true; }),
    tbtn("✋", "is-c", () => { pressed.interact = true; }),
    tbtn("⇄", "is-d", () => { pressed.cycle = 1; }),
    tbtn("☰", "is-e", () => togglePause())));

  // ----- clavier
  const isTyping = (e) => ["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName);
  document.addEventListener("keydown", (e) => {
    if (!active || isTyping(e)) return;
    const k = e.key.toLowerCase();
    if (screen === "end" || screen === "menu") return;
    if (k === "i" || k === "escape") { e.preventDefault(); togglePause(); return; }
    if (screen !== "play") return;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
    if (e.repeat) { keys.add(k); return; }
    keys.add(k);
    if (k === " " || k === "j") pressed.attack = true;
    if (k === "k" || k === "shift") pressed.use = true;
    if (k === "e" || k === "enter") pressed.interact = true;
    if (k === "tab" || k === "x") pressed.cycle = e.shiftKey ? -1 : 1;
    if (game?.dead && (k === " " || k === "enter")) { L.respawn(game); save(); }
  });
  document.addEventListener("keyup", (e) => { keys.delete(e.key.toLowerCase()); });
  canvas.addEventListener("pointerdown", () => { canvas.focus({ preventScroll: true }); if (game?.dead) { L.respawn(game); save(); } });

  function readInput() {
    let dx = 0, dy = 0;
    if (keys.has("arrowleft") || keys.has("q") || keys.has("a")) dx -= 1;
    if (keys.has("arrowright") || keys.has("d")) dx += 1;
    if (keys.has("arrowup") || keys.has("z") || keys.has("w")) dy -= 1;
    if (keys.has("arrowdown") || keys.has("s")) dy += 1;
    if (!dx && !dy) { dx = tdir.x; dy = tdir.y; }
    const out = { dx, dy, attack: pressed.attack, use: pressed.use, interact: pressed.interact, cycle: pressed.cycle };
    pressed.attack = pressed.use = pressed.interact = false; pressed.cycle = 0;
    return out;
  }

  // ----- sons des événements
  const SND = { swing: "swing", hit: "hit", kill: "punch", hurt: "stun", arrow: "throw", bombset: "select", boom: "boom", hook: "throw", pull: "power", tink: "block",
    chest: "select", fanfare: "super", item: "power", pickup: "pickup", door: "spell", secret: "special", lift: "kick", cut: "slash", pot: "glass", die: "death",
    boss: "special", bosshit: "hit", bossdie: "ko", stun: "stun", reflect: "block", cast: "spell", shoot: "shot", buy: "pickup", heal: "power", fairy: "super", seal: "super", block: "block", roar: "special", tp: "spell", select: "select", win: "super", thud: "kick" };

  /* ----- partie ----- */
  function startRun(seed, mode) {
    const st = sv();
    st.run = L.newRun(seed.trim() || L.randomSeed(), mode);
    st.runs++;
    st.mode = mode;
    game = L.createGame(st.run);
    screen = "play";
    endInfo = null;
    save();
    showScreen();
    canvas.focus({ preventScroll: true });
  }
  function resumeRun() {
    if (!sv().run) return;
    game = L.createGame(sv().run);
    screen = "play";
    showScreen();
    canvas.focus({ preventScroll: true });
  }
  function togglePause() {
    if (screen === "play") { screen = "pause"; save(); }
    else if (screen === "pause") screen = "play";
    showScreen();
    if (screen === "play") canvas.focus({ preventScroll: true });
  }
  function finish() {
    const st = sv();
    const run = game.run;
    const first = !st.wins;
    const isNewSeed = !st.seedsWon.includes(run.seed);
    st.wins++;
    st.best = st.best ? Math.min(st.best, run.time) : run.time;
    if (isNewSeed) st.seedsWon.push(run.seed);
    const blue = first ? 6 : isNewSeed ? 2 : 0;
    const credits = 5000 + wealthBonus(wallet.credits, 0.02);
    if (blue) wallet.addBlue(blue);
    wallet.addCredits(credits);
    st.last = { seed: run.seed, mode: run.mode, time: run.time, items: run.items };
    endInfo = { time: run.time, seed: run.seed, mode: run.mode, deaths: run.deaths, found: run.got.length, blue, credits, items: run.items };
    st.run = null;
    game = null;
    screen = "end";
    wallet.saveLegend();
    showScreen();
  }

  /* ----- écrans DOM ----- */
  const fmtTime = (t) => { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`; };

  function spoilerEl(items) {
    const run = { items };
    const spheres = L.spoiler(run);
    return h("details", { class: "lg-spoiler" }, h("summary", {}, "Solution de la graine (sphères)"),
      h("ol", {}, ...spheres.map((sp, i) => h("li", {}, h("strong", {}, `Sphère ${i + 1} : `), sp.map((x) => `${x.item} (${x.loc})`).join(" · ")))));
  }

  function renderMenu() {
    const st = sv();
    const modeSel = h("select", { onchange: (e) => { st.mode = e.target.value; wallet.saveLegend(); } },
      h("option", { value: "random", selected: st.mode === "random" }, "Randomizer : objets mélangés"),
      h("option", { value: "classic", selected: st.mode === "classic" }, "Classique : placement fixe"));
    const seedIn = h("input", { type: "text", value: seedDraft, maxlength: "40", "aria-label": "Graine", oninput: (e) => { seedDraft = e.target.value; } });
    menuEl.replaceChildren(
      h("div", { class: "lg-menu-card chamfer" },
        h("p", { class: "lg-lead" }, "Explore le monde, fouille trois donjons, bats leurs gardiens pour réunir les trois Éclats, puis gravis la Tour de l'Archonte. ",
          "En Randomizer, les 25 objets sont mélangés selon la graine : le grappin peut être dans ta maison, l'épée au fond d'un donjon… mais la partie est toujours faisable."),
        st.run ? h("div", { class: "lg-resume" },
          h("p", {}, `Partie en cours : graine ${st.run.seed} · ${st.run.shards} / 3 éclats · ${st.run.got.length} / ${L.LOCATIONS.length} objets · ${fmtTime(st.run.time)}`),
          h("button", { class: "button button-primary", type: "button", onclick: resumeRun }, "Continuer")) : null,
        h("div", { class: "lg-new" },
          h("label", {}, h("span", {}, "Graine "), seedIn, h("button", { class: "button button-secondary lg-mini", type: "button", onclick: () => { seedDraft = L.randomSeed(); renderMenu(); } }, "🎲")),
          h("label", {}, h("span", {}, "Mode "), modeSel),
          h("label", {}, h("input", { type: "checkbox", checked: st.sfx, onchange: (e) => { st.sfx = e.target.checked; wallet.saveLegend(); } }), h("span", {}, " Bruitages")),
          h("button", { class: "button button-primary", type: "button", onclick: () => { if (st.run && !confirm("Abandonner la partie en cours ?")) return; startRun(seedDraft, st.mode); } }, st.run ? "Nouvelle partie (abandonne l'actuelle)" : "Nouvelle partie")),
        h("p", { class: "lg-note" }, "Commandes : flèches / ZQSD · Espace ou J : épée · K ou Maj : objet · E ou Entrée : ouvrir, lire, soulever · Tab ou X : changer d'objet · I ou Échap : pause, objets et suivi."),
        h("p", { class: "lg-note" }, st.wins ? `Victoires : ${st.wins} · meilleur temps : ${fmtTime(st.best)} · graines réussies : ${st.seedsWon.length}` : "Première victoire : 6 pièces bleues, puis 2 pour chaque nouvelle graine terminée."),
        st.last?.items ? h("div", { class: "lg-last" }, h("p", { class: "lg-note" }, `Dernière graine terminée : ${st.last.seed} (${st.last.mode === "classic" ? "classique" : "randomizer"}) en ${fmtTime(st.last.time)}`), spoilerEl(st.last.items)) : null));
  }

  function renderOverlay() {
    if (screen === "pause" && game) {
      const run = game.run;
      const inv = h("div", { class: "lg-inv" }, ...["epee", "arc", "bombes", "grappin", "gants", "palmes", "lanterne", "flacon", "tunique", "bouclier", "carquois"].map((id) => {
        const has = run.inv[id];
        const it = L.ITEMS[id];
        return h("div", { class: `lg-inv-cell${has ? " is-on" : ""}${L.USE_ITEMS[run.sel] === id ? " is-sel" : ""}`, title: `${it.name}${has ? "" : " (pas encore trouvé)"} — ${it.desc}` },
          h("span", { class: "lg-inv-ico" }, it.icon), h("span", {}, id === "epee" && has >= 2 ? "Épée de lumière" : it.name));
      }));
      const regions = {};
      for (const loc of L.LOCATIONS) (regions[loc.region] ??= []).push(loc);
      const track = h("div", { class: "lg-track" }, ...Object.entries(regions).map(([rid, locs]) => h("div", { class: "lg-track-reg" },
        h("strong", {}, L.REGIONS[rid].name),
        h("ul", {}, ...locs.map((loc) => { const st = L.locStatus(run, loc); return h("li", { class: `is-${st}` }, st === "done" ? "✓ " : st === "open" ? "● " : "🔒 ", loc.name.includes(" : ") ? loc.name.split(" : ").pop() : loc.name.replace(`${L.REGIONS[rid].name} `, "").replace(/^\((.*)\)$/, "$1")); })))));
      const dun = h("p", { class: "lg-note" }, ["d1", "d2", "d3"].map((d) => `${L.REGIONS[d].name} : ${game.flags.has(`boss:${d}`) ? "✓ vaincu" : `clés ${run.keys[d] ?? 0}${run.bigkeys[d] ? " + grande clé" : ""}`}`).join(" · "));
      overlay.replaceChildren(h("div", { class: "lg-pause chamfer" },
        h("h3", {}, `Pause · graine ${run.seed}${run.mode === "classic" ? " (classique)" : ""}`),
        h("p", { class: "lg-note" }, `${fmtTime(run.time)} · ${run.got.length} / ${L.LOCATIONS.length} objets · ${run.shards} / 3 éclats · fragments ${run.frag % 4} / 4 · ${run.deaths} chute${run.deaths > 1 ? "s" : ""}`),
        inv, dun,
        h("p", { class: "lg-note" }, "Suivi : ✓ trouvé · ● accessible avec tes objets · 🔒 il manque quelque chose."),
        track,
        h("div", { class: "lg-pause-acts" },
          h("button", { class: "button button-primary", type: "button", onclick: togglePause }, "Reprendre"),
          h("button", { class: "button button-secondary", type: "button", onclick: () => { save(); game = null; screen = "menu"; showScreen(); } }, "Menu (sauvegardé)"))));
    } else if (screen === "end" && endInfo) {
      overlay.replaceChildren(h("div", { class: "lg-pause chamfer lg-end" },
        h("h3", {}, "L'Archonte est vaincu !"),
        h("p", {}, `Les trois Éclats brillent à nouveau. Graine ${endInfo.seed} (${endInfo.mode === "classic" ? "classique" : "randomizer"}) terminée en ${fmtTime(endInfo.time)}, avec ${endInfo.found} / ${L.LOCATIONS.length} objets et ${endInfo.deaths} chute${endInfo.deaths > 1 ? "s" : ""}.`),
        h("p", { class: "lg-reward" }, `+${fmt(endInfo.credits)} crédits${endInfo.blue ? ` · +${endInfo.blue} pièces bleues` : " (graine déjà réussie : pas de pièces bleues)"}`),
        spoilerEl(endInfo.items),
        h("div", { class: "lg-pause-acts" }, h("button", { class: "button button-primary", type: "button", onclick: () => { screen = "menu"; seedDraft = L.randomSeed(); showScreen(); } }, "Retour au menu"))));
    }
  }

  function showScreen() {
    menuEl.hidden = screen !== "menu";
    playEl.hidden = screen === "menu";
    overlay.hidden = screen !== "pause" && screen !== "end";
    if (screen === "menu") renderMenu();
    else renderOverlay();
  }

  /* ----- bandeau (HUD) ----- */
  let hudKey = "";
  function renderHud() {
    if (!game) return;
    const run = game.run;
    const sel = L.selectedItem(game);
    const map = L.MAPS[run.map];
    const key = JSON.stringify([run.hp, run.maxHp, run.rubis, run.bombs, run.arrows, run.keys[run.map], run.bigkeys[run.map], run.shards, sel, run.flaconFull, run.map, run.inv.epee]);
    if (key === hudKey) return;
    hudKey = key;
    const hearts = h("span", { class: "lg-hearts", "aria-label": `${run.hp / 2} cœurs sur ${run.maxHp / 2}` });
    for (let i = 0; i < run.maxHp / 2; i++) { const v = Math.max(0, Math.min(2, run.hp - i * 2)); hearts.append(h("span", { class: v === 2 ? "is-full" : v === 1 ? "is-half" : "" }, "♥")); }
    hud.replaceChildren(...[
      hearts,
      h("span", { class: "lg-hud-it" }, h("b", { class: "lg-rubis" }, "◆"), String(run.rubis)),
      run.inv.bombes ? h("span", { class: "lg-hud-it" }, "💣", String(run.bombs)) : null,
      run.inv.arc ? h("span", { class: "lg-hud-it" }, "➶", String(run.arrows)) : null,
      map.def.dungeon ? h("span", { class: "lg-hud-it" }, "🗝", String(run.keys[run.map] ?? 0), run.bigkeys[run.map] ? " + grande" : "") : null,
      h("span", { class: "lg-hud-it lg-shards" }, ...[1, 2, 3].map((n) => h("span", { class: n <= run.shards ? "is-on" : "" }, "◆"))),
      h("span", { class: "lg-hud-sel", title: "Objet sélectionné (K pour l'utiliser, Tab pour changer)" }, sel ? `${L.ITEMS[sel].icon} ${L.ITEMS[sel].name}` : "— aucun objet —"),
      run.inv.flacon ? h("span", { class: "lg-hud-it", title: "Flacon" }, run.flaconFull ? "🧚" : "⚱") : null].filter(Boolean));
  }

  /* ----- rendu canvas ----- */
  const roomCache = new Map();
  function roomCanvas(mapId, rx, ry) {
    const map = L.MAPS[mapId];
    const k = `${mapId}|${rx},${ry}|${game.flags.size}|${game.temp.size}|${game.got.size}`;
    let c = roomCache.get(k);
    if (c) return c;
    if (roomCache.size > 40) roomCache.clear();
    c = document.createElement("canvas");
    c.width = VW * S; c.height = VH * S;
    const g2 = c.getContext("2d");
    g2.scale(S, S);
    const P = palFor(mapId, rx, ry);
    const ow = !!map.def.ow;
    if (rx < 0 || ry < 0 || rx >= map.gw || ry >= map.gh) { g2.fillStyle = "#000"; g2.fillRect(0, 0, VW, VH); }
    else for (let y = 0; y < L.RH; y++) for (let x = 0; x < L.RW; x++) drawTile(g2, game, mapId, rx * L.RW + x, ry * L.RH + y, P, ow);
    roomCache.set(k, c);
    return c;
  }

  function draw(now) {
    const g = game;
    if (!g) return;
    const run = g.run;
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    // caméra
    let camX, camY;
    const [rx, ry] = g.room.split(",").map(Number);
    if (g.trans) {
      const [nx, ny] = g.trans.to.split(",").map(Number);
      const k = Math.min(1, g.trans.t);
      const e = k * k * (3 - 2 * k);
      camX = (rx + (nx - rx) * e) * L.RW; camY = (ry + (ny - ry) * e) * L.RH;
      ctx.drawImage(roomCanvas(run.map, rx, ry), (rx * L.RW - camX) * TS * S, (ry * L.RH - camY) * TS * S);
      ctx.drawImage(roomCanvas(run.map, nx, ny), (nx * L.RW - camX) * TS * S, (ny * L.RH - camY) * TS * S);
    } else {
      camX = rx * L.RW; camY = ry * L.RH;
      ctx.drawImage(roomCanvas(run.map, rx, ry), 0, 0);
    }
    ctx.setTransform(S, 0, 0, S, -camX * TS * S, -camY * TS * S);
    const W = (x) => x * TS;
    // eau scintillante (léger)
    // bombes
    for (const b of g.bombsLive) { const bx = W(b.x), by = W(b.y); ell(ctx, bx, by + 5, 5, 2, "rgba(0,0,0,.3)"); circ(ctx, bx, by, 5, b.t < 0.5 && Math.floor(t * 20) % 2 ? "#ff4a4a" : "#2a2a3a"); circ(ctx, bx - 1.5, by - 1.5, 1.4, "#6a6a7a"); rect(ctx, bx - 0.5, by - 8, 1, 3, "#8a6a3a"); circ(ctx, bx, by - 8.5, 1.4 + Math.random(), "#ffd23a"); }
    // objets au sol
    for (const d of g.drops) drawDrop(ctx, d, W(d.x), W(d.y), t);
    // ennemis et héros triés par profondeur
    const ents = g.enemies.filter((e) => !e.dead || e.t === "boss").map((e) => ({ y: e.y, d: () => { if (!e.dead) drawEnemy(ctx, e, W(e.x), W(e.y), t); } }));
    const swimming = L.tileAt(g, Math.floor(run.px), Math.floor(run.py + 0.2)) === "~";
    const moving = !!(keys.size || tdir.x || tdir.y) && !g.hook;
    if (moving) walkT += 1 / 60; else walkT = 0;
    ents.push({ y: run.py, d: () => drawHero(ctx, W(run.px), W(run.py) + 2, run.dir, walkT, g.swing, g.inv > 0, swimming, run.inv.epee) });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.d();
    // grappin
    if (g.hook) {
      const hk = g.hook;
      const hx = run.px + hk.dx * hk.d, hy = run.py + 0.1 + hk.dy * hk.d;
      if (!hk.pull) {
        ctx.strokeStyle = "#c8c8d8"; ctx.lineWidth = 1; ctx.setLineDash([2, 1.5]);
        ctx.beginPath(); ctx.moveTo(W(run.px), W(run.py + 0.1)); ctx.lineTo(W(hx), W(hy)); ctx.stroke(); ctx.setLineDash([]);
        circ(ctx, W(hx), W(hy), 2.4, "#e8e8f0"); circ(ctx, W(hx), W(hy), 1, "#00f0ff");
      } else { ctx.strokeStyle = "#c8c8d8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(W(run.px), W(run.py)); ctx.lineTo(W(hk.pull.x), W(hk.pull.y)); ctx.stroke(); }
    }
    // projectiles
    for (const s of g.shots) drawShot(ctx, s, W(s.x), W(s.y), t);
    // effets
    for (const f of g.fx) {
      const x = W(f.x), y = W(f.y);
      if (f.t === "boom") { ctx.save(); ctx.globalCompositeOperation = "lighter"; const r = (1 - f.life / 0.9) * 22 + 6; circ(ctx, x, y, r, `rgba(255,160,60,${Math.min(1, f.life * 1.6)})`); circ(ctx, x, y, r * 0.5, `rgba(255,240,180,${Math.min(1, f.life * 2)})`); ctx.restore(); }
      else if (f.t === "poof" || f.t === "dust" || f.t === "warpfx") { for (let k = 0; k < 5; k++) { const a = k * 1.26, d = (0.5 - f.life) * 20; circ(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4 * f.life * 2, f.t === "warpfx" ? "rgba(255,43,214,.7)" : "rgba(220,220,230,.8)"); } }
      else if (f.t === "leaf" || f.t === "shard") { for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4, d = (0.5 - f.life) * 22; rect(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d - (0.5 - f.life) * 10, 2.5, 2, f.t === "leaf" ? "#4a9a3a" : "#a86a3a"); } }
    }
    // obscurité
    if (L.isDark(g) && !g.trans) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const px = (run.px - camX) * TS * S, py = (run.py - camY) * TS * S;
      const rad = (run.inv.lanterne ? 4.4 : 1.4) * TS * S;
      const gr = ctx.createRadialGradient(px, py, rad * 0.35, px, py, rad);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(4,2,10,${run.inv.lanterne ? 0.9 : 0.97})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (run.inv.lanterne) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const g3 = ctx.createRadialGradient(px, py, 0, px, py, rad * 0.6); g3.addColorStop(0, "rgba(255,190,90,.12)"); g3.addColorStop(1, "rgba(255,190,90,0)"); ctx.fillStyle = g3; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // barre de vie du boss
    const boss = g.enemies.find((e) => e.t === "boss" && !e.dead);
    if (boss) {
      const bw = canvas.width * 0.5, bx = (canvas.width - bw) / 2, by = canvas.height - 30;
      ctx.fillStyle = "rgba(10,8,20,.8)"; ctx.fillRect(bx - 4, by - 18, bw + 8, 30);
      ctx.fillStyle = "#3a1a2a"; ctx.fillRect(bx, by, bw, 8);
      ctx.fillStyle = "#ff2bd6"; ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.max), 8);
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.fillText(L.BOSSES[boss.boss].name, canvas.width / 2, by - 4);
    }
    // nom de la zone au changement
    if (g.dead) {
      ctx.fillStyle = "rgba(20,0,10,.7)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#ff4a6a"; ctx.font = "bold 40px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Tu es tombé…", canvas.width / 2, canvas.height / 2 - 10);
      ctx.fillStyle = "#fff"; ctx.font = "18px Rajdhani, sans-serif"; ctx.fillText("Espace, Entrée ou toucher l'écran pour repartir (objets conservés)", canvas.width / 2, canvas.height / 2 + 24);
    }
  }

  function renderMsg() {
    const m = game?.msg;
    if (!m) { if (!msgEl.hidden) msgEl.hidden = true; return; }
    if (msgEl.textContent !== m.text) msgEl.textContent = m.text;
    msgEl.hidden = false;
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (screen === "play" && game) {
      const ev = L.update(game, readInput(), dt);
      for (const e of ev) { const s = SND[e]; if (s) sfx(s); if (e === "warp" || e === "trans" || e === "fanfare" || e === "die") save(); }
      if (game.win) { draw(now); finish(); raf = requestAnimationFrame(frame); return; }
    }
    if (game) { draw(now); renderHud(); renderMsg(); }
    raf = requestAnimationFrame(frame);
  }

  // sauvegarde régulière
  setInterval(() => { if (active && game && screen === "play") save(); }, 15000);

  showScreen();
  return {
    activate() { active = true; last = 0; if (screen === "menu") renderMenu(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      keys.clear();
      if (game) save();
      if (screen === "play") { screen = "pause"; showScreen(); }
    },
  };
}
