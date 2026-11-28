// js/hunt-world-art.js — décors et personnages du monde de « Chasse aux Titans », dessinés en pixel art au canvas.
// Chaque carte a un thème (couleurs du sol, de l'herbe, style des obstacles). La carte fixe est dessinée une fois
// dans un canvas caché (renderMapLayer), puis la caméra n'en recopie qu'un morceau à chaque image.

import { TILE, LOOKS } from "./hunt-world.js";
import { TYPES, LEADERS, SPECIES } from "./hunt-data.js";
import { drawMon } from "./hunt-art.js";

const S = TILE;
const OUT = "#0a0a12";

/* =========================================================
   THÈMES
========================================================= */

export const THEMES = {
  ville:      { ground: "#5fae6a", ground2: "#4f9a5c", path: "#d9c9a3", path2: "#c4b48c", grass: "#2f8a4a", grassHi: "#59c46e", obstacle: "tree", o1: "#1f6e48", o2: "#39a065", o3: "#ff7ab8", water: "#2f7fd0", water2: "#6ab8ff", rock: "#8a8a96", accent: "#ff2a6d", roof: "#3a6ad0", fx: null },
  ruelles:    { ground: "#3a2c4e", ground2: "#33264a", path: "#2a2238", path2: "#ff2a6d", grass: "#5a1a7a", grassHi: "#d44cff", obstacle: "wall", o1: "#241a36", o2: "#3e2c5a", o3: "#05d9e8", water: "#1a3a6a", water2: "#05d9e8", rock: "#4e4060", accent: "#ff2a6d", roof: "#6a2a8a", fx: "rain" },
  egouts:     { ground: "#2c4a4a", ground2: "#264242", path: "#4a5a5a", path2: "#3e4e4e", grass: "#1f6a5a", grassHi: "#4ad6a8", obstacle: "pipe", o1: "#3a5a5a", o2: "#6a8a8a", o3: "#fcee0a", water: "#0f6a6a", water2: "#5ff0d0", rock: "#4a5a5a", accent: "#05d9e8", roof: "#2a6a7a", fx: "drip" },
  serres:     { ground: "#4a7a3a", ground2: "#426e34", path: "#8a6a4a", path2: "#7a5c3e", grass: "#1e6a2a", grassHi: "#7ee05a", obstacle: "jungle", o1: "#145a24", o2: "#2e8a3a", o3: "#ff6ab0", water: "#2a8a8a", water2: "#8af0e0", rock: "#6a6a5a", accent: "#4ccf6a", roof: "#9ad0c0", fx: "spores" },
  centrale:   { ground: "#5a5a52", ground2: "#52524a", path: "#3a3a3e", path2: "#fcee0a", grass: "#6a6a1a", grassHi: "#e8e040", obstacle: "crate", o1: "#3a3a3a", o2: "#6a6a6a", o3: "#fcee0a", water: "#2a4a8a", water2: "#8ab8ff", rock: "#6a6a70", accent: "#fcee0a", roof: "#5a5a6a", fx: "spark" },
  desert:     { ground: "#d9b46a", ground2: "#cba45c", path: "#b89050", path2: "#a88044", grass: "#c08a3a", grassHi: "#f0d08a", obstacle: "mesa", o1: "#9a5a2a", o2: "#c47a3a", o3: "#f0c070", water: "#3a9aa0", water2: "#9af0f0", rock: "#a87a4a", accent: "#ff6a3d", roof: "#c45a2a", fx: "sand" },
  fonderie:   { ground: "#4a3a34", ground2: "#42322c", path: "#2e2622", path2: "#5a2a1a", grass: "#5a3a2a", grassHi: "#a8704a", obstacle: "furnace", o1: "#2a1e1a", o2: "#4a3a34", o3: "#ff6a3d", water: "#d43a0a", water2: "#ffb03a", rock: "#3a2e2a", accent: "#ff6a3d", roof: "#7a2a1a", fx: "ember" },
  pic:        { ground: "#e8f0f8", ground2: "#d4e2f0", path: "#b8c8d8", path2: "#a8b8cc", grass: "#a8c8e0", grassHi: "#ffffff", obstacle: "pine", o1: "#2a4a5a", o2: "#3a6a7a", o3: "#ffffff", water: "#6ab0e0", water2: "#d0f0ff", rock: "#7a8a9a", accent: "#8ff0ff", roof: "#4a6a9a", fx: "snow" },
  datacentre: { ground: "#1a1a30", ground2: "#16162a", path: "#24243e", path2: "#3a3aa0", grass: "#1a3a5a", grassHi: "#3aa9ff", obstacle: "server", o1: "#101020", o2: "#2a2a44", o3: "#3ddc84", water: "#20205a", water2: "#8a6cff", rock: "#2a2a44", accent: "#8a6cff", roof: "#2a2a5a", fx: "glitch" },
  plateau:    { ground: "#6a5a8a", ground2: "#62527e", path: "#d8d0e8", path2: "#c4bcd8", grass: "#4a3a6a", grassHi: "#a88ae0", obstacle: "pillar", o1: "#8a7aa8", o2: "#d8d0e8", o3: "#fcee0a", water: "#3a5ab0", water2: "#a8c8ff", rock: "#8a7aa8", accent: "#fcee0a", roof: "#4a2a7a", fx: null },
  coeur:      { ground: "#0a0612", ground2: "#120a1e", path: "#1e1030", path2: "#ff2a6d", grass: "#2a0a3a", grassHi: "#ff2a6d", obstacle: "void", o1: "#050308", o2: "#2a0a3a", o3: "#ff2a6d", water: "#14062a", water2: "#8a2aff", rock: "#1a0a2a", accent: "#ff2a6d", roof: "#2a0a3a", fx: "glitch" }
};

const ROOM_THEMES = {
  center: { floor: "#f0e6ee", floor2: "#e2d4e0", wall: "#ff7ab8", wall2: "#d44c8c", accent: "#ff2a6d" },
  gym:    { floor: "#3a3a4a", floor2: "#32323e", wall: "#24243a", wall2: "#14142a", accent: "#05d9e8" },
  house:  { floor: "#c89a6a", floor2: "#b88a5c", wall: "#e8d4b8", wall2: "#c4a888", accent: "#3a9bff" },
  lab:    { floor: "#e8eef4", floor2: "#d8e0ea", wall: "#a8c0d8", wall2: "#7a98b8", accent: "#05d9e8" },
  ligue:  { floor: "#4a3a6a", floor2: "#42325e", wall: "#2a1a4a", wall2: "#1a0e30", accent: "#fcee0a" }
};

export function themeOf(map) {
  if (!map.interior) return THEMES[map.theme] || THEMES.ville;
  const base = { ...ROOM_THEMES[map.kind] };
  if (map.kind === "gym" && map.type) { base.accent = TYPES[map.type].color; base.floor = mix(TYPES[map.type].color, "#1a1a24", 0.78); base.floor2 = mix(TYPES[map.type].color, "#1a1a24", 0.84); }
  return base;
}

/* =========================================================
   OUTILS
========================================================= */

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}
const rnd = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const px = (ctx, c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/* =========================================================
   TUILES
========================================================= */

function ground(ctx, th, x, y, tx, ty) {
  px(ctx, th.ground, x, y, S, S);
  for (let i = 0; i < 3; i++) if (rnd(tx, ty, i) < 0.5) px(ctx, th.ground2, x + Math.floor(rnd(tx, ty, i + 7) * 14), y + Math.floor(rnd(tx, ty, i + 13) * 14), 2, 1);
}

function path(ctx, th, x, y, tx, ty) {
  px(ctx, th.path, x, y, S, S);
  if (th.path2 && rnd(tx, ty, 3) < 0.35) px(ctx, th.path2, x + Math.floor(rnd(tx, ty, 4) * 12) + 1, y + Math.floor(rnd(tx, ty, 5) * 12) + 1, 2, 2);
}

function tallGrass(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  for (const [ox, oy] of [[1, 2], [8, 1], [4, 8], [11, 9]]) {
    px(ctx, OUT, x + ox, y + oy + 5, 6, 2);
    px(ctx, th.grass, x + ox, y + oy + 1, 1, 5); px(ctx, th.grass, x + ox + 2, y + oy, 1, 6); px(ctx, th.grass, x + ox + 4, y + oy + 1, 1, 5);
    px(ctx, th.grassHi, x + ox + 2, y + oy, 1, 2); px(ctx, th.grass, x + ox + 1, y + oy + 3, 4, 3);
  }
}

// Brins d'herbe dessinés par-dessus les pieds d'un personnage (comme dans Pokémon).
export function grassOverlay(ctx, th, x, y, frame) {
  const sway = frame % 2;
  for (const ox of [1, 5, 9, 13]) {
    px(ctx, th.grass, x + ox, y + 10 - sway, 1, 6); px(ctx, th.grass, x + ox + 1, y + 11, 1, 5);
    px(ctx, th.grassHi, x + ox, y + 10 - sway, 1, 1);
  }
}

function flowers(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  const cols = [th.accent, "#fcee0a", "#ffffff", th.o3];
  for (const [ox, oy] of [[3, 3], [10, 5], [5, 11], [12, 12]]) {
    const c = cols[Math.floor(rnd(tx + ox, ty + oy) * cols.length)];
    px(ctx, c, x + ox - 1, y + oy, 3, 1); px(ctx, c, x + ox, y + oy - 1, 1, 3); px(ctx, "#fff7c0", x + ox, y + oy, 1, 1);
  }
}

function water(ctx, th, x, y, tx, ty) {
  px(ctx, th.water, x, y, S, S);
  for (let i = 0; i < 2; i++) {
    const ox = Math.floor(rnd(tx, ty, i) * 10) + 1;
    const oy = Math.floor(rnd(tx, ty, i + 9) * 12) + 2;
    px(ctx, th.water2, x + ox, y + oy, 4, 1);
  }
}

function rock(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  px(ctx, OUT, x + 1, y + 4, 14, 11); px(ctx, OUT, x + 3, y + 2, 10, 2);
  px(ctx, th.rock, x + 2, y + 4, 12, 10); px(ctx, th.rock, x + 4, y + 3, 8, 1);
  px(ctx, mix(th.rock, "#ffffff", 0.35), x + 4, y + 4, 5, 2); px(ctx, mix(th.rock, "#000000", 0.35), x + 2, y + 12, 12, 2);
}

function fence(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  const c = th === THEMES.centrale ? "#fcee0a" : mix(th.o2, "#ffffff", 0.3);
  px(ctx, OUT, x, y + 4, S, 7);
  px(ctx, c, x, y + 5, S, 2); px(ctx, c, x, y + 8, S, 2);
  px(ctx, OUT, x + 2, y + 2, 4, 12); px(ctx, OUT, x + 10, y + 2, 4, 12);
  px(ctx, mix(c, "#000000", 0.2), x + 3, y + 3, 2, 10); px(ctx, mix(c, "#000000", 0.2), x + 11, y + 3, 2, 10);
}

function ledge(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  px(ctx, mix(th.ground, "#000000", 0.35), x, y + 9, S, 4);
  px(ctx, mix(th.ground, "#ffffff", 0.25), x, y + 8, S, 1);
  px(ctx, OUT, x, y + 13, S, 1);
}

function lamp(ctx, th, x, y, tx, ty, t) {
  if (t === "*") ground(ctx, th, x, y, tx, ty);
  const glow = th.o3;
  ctx.fillStyle = `${glow}33`; ctx.beginPath(); ctx.arc(x + 8, y + 3, 7, 0, Math.PI * 2); ctx.fill();
  px(ctx, OUT, x + 6, y + 2, 4, 13); px(ctx, "#5a5a6a", x + 7, y + 4, 2, 10);
  px(ctx, OUT, x + 4, y, 8, 4); px(ctx, glow, x + 5, y + 1, 6, 2);
  px(ctx, OUT, x + 4, y + 13, 8, 3); px(ctx, "#3a3a4a", x + 5, y + 14, 6, 1);
}

function obstacle(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  const { o1, o2, o3 } = th;
  switch (th.obstacle) {
    case "tree": case "jungle": {
      px(ctx, OUT, x + 6, y + 10, 4, 6); px(ctx, "#6a4a2a", x + 7, y + 10, 2, 5);
      px(ctx, OUT, x + 1, y + 1, 14, 11); px(ctx, OUT, x + 3, y, 10, 13);
      px(ctx, o1, x + 2, y + 2, 12, 9); px(ctx, o1, x + 4, y + 1, 8, 11);
      px(ctx, o2, x + 4, y + 2, 6, 4); px(ctx, o2, x + 3, y + 4, 3, 3);
      px(ctx, mix(o2, "#ffffff", 0.3), x + 5, y + 2, 2, 1);
      if (rnd(tx, ty) < 0.4) { px(ctx, o3, x + 10, y + 6, 2, 2); px(ctx, o3, x + 6, y + 8, 1, 1); }
      if (th.obstacle === "jungle") { px(ctx, o2, x + 1, y + 9, 3, 2); px(ctx, o2, x + 12, y + 8, 3, 2); }
      break;
    }
    case "wall": {
      px(ctx, o1, x, y, S, S);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) px(ctx, o2, x + c * 8 + (r % 2) * 4 - 2, y + r * 4 + 1, 7, 3);
      if (rnd(tx, ty) < 0.25) { px(ctx, OUT, x + 4, y + 3, 8, 6); px(ctx, rnd(tx, ty, 2) < 0.5 ? o3 : th.accent, x + 5, y + 4, 6, 4); }
      break;
    }
    case "pipe": {
      px(ctx, OUT, x, y + 2, S, 12); px(ctx, o1, x, y + 3, S, 10); px(ctx, o2, x, y + 4, S, 3); px(ctx, mix(o2, "#ffffff", 0.3), x, y + 4, S, 1);
      px(ctx, OUT, x + 6, y + 1, 4, 14); px(ctx, o2, x + 7, y + 2, 2, 12);
      if (rnd(tx, ty) < 0.3) px(ctx, o3, x + 7, y + 6, 2, 2);
      break;
    }
    case "crate": {
      px(ctx, OUT, x + 1, y + 1, 14, 14); px(ctx, o2, x + 2, y + 2, 12, 12); px(ctx, o1, x + 3, y + 3, 10, 10);
      for (let i = 0; i < 4; i++) px(ctx, o3, x + 3 + i * 3, y + 3 + (i % 2) * 7, 2, 3);
      px(ctx, mix(o2, "#ffffff", 0.3), x + 2, y + 2, 12, 1);
      break;
    }
    case "mesa": {
      px(ctx, OUT, x + 1, y + 2, 14, 14); px(ctx, o2, x + 2, y + 3, 12, 12); px(ctx, o1, x + 2, y + 10, 12, 5);
      px(ctx, mix(o2, "#ffffff", 0.25), x + 3, y + 3, 9, 2); px(ctx, o3, x + 5, y + 7, 4, 1);
      break;
    }
    case "furnace": {
      px(ctx, OUT, x, y, S, S); px(ctx, o2, x + 1, y + 1, 14, 14); px(ctx, o1, x + 3, y + 8, 10, 6);
      px(ctx, o3, x + 4, y + 9, 8, 2); px(ctx, "#fcee0a", x + 6, y + 9, 4, 1);
      px(ctx, OUT, x + 4, y + 2, 8, 2); px(ctx, mix(o2, "#ffffff", 0.2), x + 1, y + 1, 14, 1);
      break;
    }
    case "pine": {
      px(ctx, OUT, x + 6, y + 12, 4, 4); px(ctx, "#5a3a2a", x + 7, y + 12, 2, 3);
      const rows = [[7, 0, 2], [5, 2, 6], [4, 4, 8], [3, 6, 10], [2, 8, 12], [1, 10, 14]];
      for (const [ox, oy, w] of rows) { px(ctx, OUT, x + ox - 1, y + oy, w + 2, 3); px(ctx, o1, x + ox, y + oy + 1, w, 2); }
      for (const [ox, oy, w] of rows) px(ctx, o3, x + ox, y + oy, Math.ceil(w / 2), 1);
      break;
    }
    case "server": {
      px(ctx, OUT, x, y, S, S); px(ctx, o2, x + 1, y + 1, 14, 14);
      for (let r = 0; r < 4; r++) {
        px(ctx, o1, x + 2, y + 2 + r * 3, 12, 2);
        const on = rnd(tx, ty, r) < 0.6;
        px(ctx, on ? (rnd(tx, ty, r + 5) < 0.7 ? o3 : "#ff5a7a") : "#2a2a3a", x + 11, y + 2 + r * 3, 2, 1);
        px(ctx, "#3aa9ff", x + 3, y + 2 + r * 3, 1, 1);
      }
      break;
    }
    case "pillar": {
      px(ctx, OUT, x + 2, y, 12, S); px(ctx, o2, x + 3, y + 1, 10, 14); px(ctx, o1, x + 9, y + 1, 3, 14);
      px(ctx, OUT, x + 1, y, 14, 3); px(ctx, mix(o2, "#ffffff", 0.3), x + 2, y + 1, 12, 1); px(ctx, o3, x + 6, y + 6, 2, 2);
      break;
    }
    case "void": {
      px(ctx, o1, x, y, S, S);
      for (let i = 0; i < 5; i++) px(ctx, rnd(tx, ty, i) < 0.5 ? o2 : o3, x + Math.floor(rnd(tx, ty, i + 3) * 14), y + Math.floor(rnd(tx, ty, i + 8) * 15), Math.floor(rnd(tx, ty, i + 11) * 6) + 2, 1);
      break;
    }
    default: px(ctx, o1, x, y, S, S);
  }
}

// Petit écran d'ordinateur (paillasse) sur une carte extérieure.
function terminal(ctx, th, x, y, tx, ty) {
  ground(ctx, th, x, y, tx, ty);
  px(ctx, OUT, x + 2, y + 2, 12, 13); px(ctx, "#2a2a44", x + 3, y + 3, 10, 7); px(ctx, "#3ddc84", x + 4, y + 4, 8, 5);
  for (let i = 0; i < 3; i++) px(ctx, "#0a2a1a", x + 5, y + 5 + i * 1.5, 5 - i, 1);
  px(ctx, "#4a4a5a", x + 3, y + 11, 10, 3);
}

/* ---------- Intérieurs ---------- */

function roomTile(ctx, th, t, x, y, tx, ty, map) {
  const floor = () => { px(ctx, (tx + ty) % 2 ? th.floor : th.floor2, x, y, S, S); };
  switch (t) {
    case "W": {
      const side = ty > 0 && (tx === 0 || tx === map.w - 1 || ty === map.h - 1);
      px(ctx, th.wall2, x, y, S, S);
      if (side) { px(ctx, mix(th.wall2, "#000000", 0.35), x, y, S, S); px(ctx, th.wall2, tx === 0 ? x + 12 : x, y, tx === 0 || tx === map.w - 1 ? 4 : S, ty === map.h - 1 ? 4 : S); break; }
      if (ty <= 1) { px(ctx, th.wall, x, y + 2, S, 10); px(ctx, mix(th.wall, "#ffffff", 0.25), x, y + 2, S, 1); px(ctx, OUT, x, y + 14, S, 2); }
      if (ty === 0 && tx % 3 === 1) { px(ctx, OUT, x + 4, y + 4, 8, 6); px(ctx, "#8ab8ff", x + 5, y + 5, 6, 4); px(ctx, "#ffffff", x + 5, y + 5, 2, 1); }
      break;
    }
    case "_": floor(); break;
    case "m": floor(); px(ctx, th.accent, x + 2, y + 2, 12, 12); px(ctx, mix(th.accent, "#000000", 0.3), x + 4, y + 4, 8, 8); break;
    case "c": floor(); px(ctx, OUT, x, y + 2, S, 14); px(ctx, "#ffffff", x, y + 3, S, 5); px(ctx, th.accent, x, y + 8, S, 6); px(ctx, mix(th.accent, "#ffffff", 0.4), x, y + 8, S, 1); break;
    case "k": floor(); px(ctx, OUT, x + 1, y + 3, 14, 12); px(ctx, "#8a5a3a", x + 2, y + 4, 12, 7); px(ctx, "#a8784a", x + 2, y + 4, 12, 2); px(ctx, "#5a3a2a", x + 3, y + 11, 2, 3); px(ctx, "#5a3a2a", x + 11, y + 11, 2, 3); break;
    case "p": floor(); px(ctx, OUT, x + 4, y + 9, 8, 7); px(ctx, "#c4703a", x + 5, y + 10, 6, 5); px(ctx, OUT, x + 2, y + 1, 12, 10); px(ctx, "#2e8a3a", x + 3, y + 2, 10, 8); px(ctx, "#59c46e", x + 5, y + 3, 4, 3); break;
    case "x": floor(); px(ctx, OUT, x + 1, y + 1, 14, 14); px(ctx, "#4a4a5a", x + 2, y + 2, 12, 12); px(ctx, "#05d9e8", x + 3, y + 3, 10, 6); px(ctx, "#ffffff", x + 4, y + 4, 3, 1); px(ctx, "#ff2a6d", x + 4, y + 11, 2, 2); px(ctx, "#3ddc84", x + 8, y + 11, 2, 2); break;
    case "S": floor(); px(ctx, OUT, x + 3, y + 11, 10, 5); px(ctx, "#8a8a96", x + 4, y + 12, 8, 3); px(ctx, OUT, x + 4, y, 8, 12); px(ctx, th.accent, x + 5, y + 1, 6, 10); px(ctx, mix(th.accent, "#ffffff", 0.4), x + 6, y + 2, 2, 3); break;
    case "d": floor(); px(ctx, OUT, x, y, S, S); px(ctx, "#5a3a8a", x + 1, y + 1, 14, 15); px(ctx, th.accent, x + 7, y + 3, 2, 12); px(ctx, th.accent, x + 3, y + 7, 10, 2); break;
    default: floor();
  }
}

/* =========================================================
   BÂTIMENTS
========================================================= */

function building(ctx, th, b, leaderType) {
  const x = b.x * S, y = b.y * S, w = b.w * S, hgt = b.h * S;
  const roofH = Math.floor(hgt * 0.45);
  let roof = th.roof, wall = "#e8e0d4", trim = OUT;
  if (b.kind === "center") roof = "#ff2a6d";
  if (b.kind === "gym") roof = TYPES[leaderType]?.color || th.accent;
  if (b.kind === "lab") { roof = "#c8d4e0"; wall = "#f4f4ff"; }
  if (b.kind === "ligue") { roof = "#4a2a7a"; wall = "#d8d0e8"; }
  if (b.kind === "house" && b.opt?.id === "maison") roof = "#3a9bff";
  // ombre
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x + 4, y + 6, w, hgt - 2);
  // murs
  px(ctx, trim, x, y + roofH - 2, w, hgt - roofH + 2);
  px(ctx, wall, x + 1, y + roofH, w - 2, hgt - roofH - 1);
  px(ctx, mix(wall, "#000000", 0.18), x + 1, y + hgt - 4, w - 2, 3);
  // toit
  px(ctx, trim, x - 1, y, w + 2, roofH + 1);
  px(ctx, roof, x, y + 1, w, roofH - 1);
  for (let i = 0; i < roofH - 2; i += 3) px(ctx, mix(roof, "#000000", 0.18), x, y + 2 + i, w, 1);
  px(ctx, mix(roof, "#ffffff", 0.35), x, y + 1, w, 2);
  // fenêtres
  const winY = y + roofH + 4;
  for (let i = 0; i < b.w; i++) {
    if (i === b.door[0] - b.x || (b.w > 4 && (i === 0 || i === b.w - 1))) continue;
    if (b.h - Math.ceil(roofH / S) < 2 && i % 2) continue;
    px(ctx, OUT, x + i * S + 3, winY, 10, 8);
    px(ctx, b.kind === "center" ? "#ffd6ea" : "#8ab8ff", x + i * S + 4, winY + 1, 8, 6);
    px(ctx, "#ffffff", x + i * S + 4, winY + 1, 3, 1);
  }
  // porte
  const dx = b.door[0] * S, dy = b.door[1] * S;
  px(ctx, trim, dx + 2, dy + 2, 12, 14);
  px(ctx, b.kind === "gym" ? "#1a1a24" : "#3a2a4a", dx + 3, dy + 3, 10, 13);
  px(ctx, b.kind === "center" ? "#ff2a6d" : th.accent, dx + 3, dy + 3, 10, 2);
  // enseignes
  if (b.kind === "center") {
    const cx = x + w / 2, cy = y + roofH / 2 + 1;
    px(ctx, OUT, cx - 7, cy - 6, 14, 12); px(ctx, "#ffffff", cx - 6, cy - 5, 12, 10);
    px(ctx, "#ff2a6d", cx - 1, cy - 4, 3, 8); px(ctx, "#ff2a6d", cx - 4, cy - 1, 9, 2);
  } else if (b.kind === "gym") {
    const cx = x + w / 2, cy = y + roofH / 2 + 1;
    px(ctx, OUT, cx - 9, cy - 7, 18, 14); px(ctx, "#14141e", cx - 8, cy - 6, 16, 12);
    px(ctx, roof, cx - 5, cy - 3, 10, 6); px(ctx, "#ffffff", cx - 2, cy - 1, 4, 2);
    px(ctx, roof, x + 2, y + hgt - 4, w - 4, 2);
  } else if (b.kind === "lab") {
    px(ctx, OUT, x + w - 12, y - 10, 2, 12); px(ctx, "#05d9e8", x + w - 14, y - 12, 6, 3);
    px(ctx, OUT, x + 6, y + roofH + 2, 14, 6); px(ctx, "#05d9e8", x + 7, y + roofH + 3, 12, 4);
  } else if (b.kind === "ligue") {
    for (let i = 1; i < b.w - 1; i += 2) { if (i === b.door[0] - b.x) continue; px(ctx, OUT, x + i * S + 4, y + roofH, 8, hgt - roofH - 2); px(ctx, "#f4f0ff", x + i * S + 5, y + roofH, 6, hgt - roofH - 3); }
    const cx = x + w / 2;
    px(ctx, OUT, cx - 10, y + 4, 20, 14); px(ctx, "#fcee0a", cx - 9, y + 5, 18, 12); px(ctx, "#4a2a7a", cx - 5, y + 8, 10, 6);
  }
}

/* =========================================================
   COUCHE FIXE DE LA CARTE
========================================================= */

export function renderMapLayer(map) {
  const canvas = document.createElement("canvas");
  canvas.width = map.w * S;
  canvas.height = map.h * S;
  const ctx = canvas.getContext("2d");
  const th = themeOf(map);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = map.tiles[ty][tx];
      const x = tx * S, y = ty * S;
      if (map.interior) { roomTile(ctx, th, t, x, y, tx, ty, map); continue; }
      switch (t) {
        case ".": path(ctx, th, x, y, tx, ty); break;
        case '"': tallGrass(ctx, th, x, y, tx, ty); break;
        case "~": water(ctx, th, x, y, tx, ty); break;
        case "#": rock(ctx, th, x, y, tx, ty); break;
        case "=": fence(ctx, th, x, y, tx, ty); break;
        case "f": flowers(ctx, th, x, y, tx, ty); break;
        case "L": ledge(ctx, th, x, y, tx, ty); break;
        case "*": lamp(ctx, th, x, y, tx, ty, t); break;
        case "T": obstacle(ctx, th, x, y, tx, ty); break;
        case "x": terminal(ctx, th, x, y, tx, ty); break;
        default: ground(ctx, th, x, y, tx, ty);
      }
    }
  }
  // bords des chemins (un liseré sombre côté herbe)
  if (!map.interior) {
    for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) {
      if (map.tiles[ty][tx] !== ".") continue;
      const edge = mix(th.path, "#000000", 0.25);
      if (map.tiles[ty - 1]?.[tx] === ",") px(ctx, edge, tx * S, ty * S, S, 1);
      if (map.tiles[ty + 1]?.[tx] === ",") px(ctx, edge, tx * S, ty * S + S - 1, S, 1);
      if (map.tiles[ty]?.[tx - 1] === ",") px(ctx, edge, tx * S, ty * S, 1, S);
      if (map.tiles[ty]?.[tx + 1] === ",") px(ctx, edge, tx * S + S - 1, ty * S, 1, S);
    }
  }
  for (const b of map.buildings) building(ctx, th, b, b.kind === "gym" ? gymType(map) : null);
  return canvas;
}

function gymType(map) {
  const i = ["ruelles", "egouts", "serres", "centrale", "desert", "fonderie", "pic", "datacentre"].indexOf(map.zone);
  return i >= 0 ? LEADERS[i].type : null;
}

// Petits reflets animés sur l'eau / la lave.
export function animateWater(ctx, map, camX, camY, vw, vh, time) {
  if (map.interior) return;
  const th = themeOf(map);
  const x0 = Math.max(0, Math.floor(camX / S)), y0 = Math.max(0, Math.floor(camY / S));
  const x1 = Math.min(map.w - 1, Math.ceil((camX + vw) / S)), y1 = Math.min(map.h - 1, Math.ceil((camY + vh) / S));
  const phase = Math.floor(time / 450);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (map.tiles[ty][tx] !== "~") continue;
    const k = (tx * 7 + ty * 3 + phase) % 5;
    if (k > 1) continue;
    px(ctx, th.water2, Math.round(tx * S - camX + 3 + k * 4), Math.round(ty * S - camY + 6 + k * 3), 5, 1);
  }
}

/* =========================================================
   PERSONNAGES (16 × 16, 4 directions, 2 images de marche)
   o contour · s peau · h cheveux · t haut · b bas · a accent · e yeux
========================================================= */

const SPRITES = {
  down: [
    ["....oooooooo....", "...ohhhhhhhho...", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohssssssssho..", "..ossessssesso..", "..osssssssssso..", "...oossssssoo...", "..oattttttttao..", ".osttttttttttso.", ".osttttaatttttso", "..oobbbbbbbboo..", "...obbbbbbbbo...", "...obbo..obbo...", "...ooo....ooo..."],
    ["....oooooooo....", "...ohhhhhhhho...", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohssssssssho..", "..ossessssesso..", "..osssssssssso..", "...oossssssoo...", "..oattttttttao..", ".osttttttttttso.", ".osttttaatttttso", "..oobbbbbbbboo..", "...obbbbbbbbo...", "...obbo..ooo....", "...ooo.........."]
  ],
  up: [
    ["....oooooooo....", "...ohhhhhhhho...", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "...oohhhhhhoo...", "..oattttttttao..", ".osttttttttttso.", ".osttttttttttso.", "..oobbbbbbbboo..", "...obbbbbbbbo...", "...obbo..obbo...", "...ooo....ooo..."],
    ["....oooooooo....", "...ohhhhhhhho...", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "..ohhhhhhhhhho..", "...oohhhhhhoo...", "..oattttttttao..", ".osttttttttttso.", ".osttttttttttso.", "..oobbbbbbbboo..", "...obbbbbbbbo...", "....ooo..obbo...", ".........ooo...."]
  ],
  left: [
    ["....ooooooo.....", "...ohhhhhhho....", "..ohhhhhhhhho...", "..ohhhhhhhhho...", "..osshhhhhhho...", "..oeshhhhhhho...", "..ossssshhhho...", "...ooossssoo....", "...otttttttao...", "...osttttttto...", "...otttttttto...", "...oobbbbbboo...", "....obbbbbbo....", "....obbo.obo....", "....ooo..oo....."],
    ["....ooooooo.....", "...ohhhhhhho....", "..ohhhhhhhhho...", "..ohhhhhhhhho...", "..osshhhhhhho...", "..oeshhhhhhho...", "..ossssshhhho...", "...ooossssoo....", "...otttttttao...", "...ottttttsto...", "...otttttttto...", "...oobbbbbboo...", ".....obbbbo.....", ".....obbbo......", ".....oooo......."]
  ]
};

const spriteCache = new Map();

export function lookColors(look) {
  if (Array.isArray(look)) return look;
  return LOOKS[look] || LOOKS.old;
}

// Renvoie un petit canvas 16 × 16 (mis en cache).
export function charSprite(look, dir, frame) {
  const cols = lookColors(look);
  const key = `${cols.join("")}|${dir}|${frame}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement("canvas");
  c.width = 16; c.height = 16;
  const ctx = c.getContext("2d");
  const src = SPRITES[dir === "right" ? "left" : dir][frame % 2];
  const map = { o: OUT, s: cols[0], h: cols[1], t: cols[2], b: cols[3], a: cols[4], e: "#14141e" };
  src.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const col = map[ch];
      if (!col) return;
      ctx.fillStyle = col;
      ctx.fillRect(dir === "right" ? 15 - x : x, y + 1, 1, 1);
    });
  });
  spriteCache.set(key, c);
  return c;
}

export function drawChar(ctx, look, dir, frame, x, y, { bob = 0 } = {}) {
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath(); ctx.ellipse(x + 8, y + 15, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(charSprite(look, dir, frame), Math.round(x), Math.round(y - 4 - bob));
}

/* ---------- Objets et décor animés ---------- */

export function drawCapsule(ctx, x, y, time, color = "#ff2a6d") {
  const b = Math.sin(time / 300) > 0.6 ? 1 : 0;
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x + 8, y + 13, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
  px(ctx, OUT, x + 3, y + 3 - b, 10, 10); px(ctx, OUT, x + 4, y + 2 - b, 8, 12);
  px(ctx, color, x + 4, y + 3 - b, 8, 4); px(ctx, "#f4f4ff", x + 4, y + 8 - b, 8, 4);
  px(ctx, OUT, x + 3, y + 7 - b, 10, 1); px(ctx, "#f4f4ff", x + 7, y + 6 - b, 2, 3); px(ctx, "#05d9e8", x + 7, y + 7 - b, 2, 1);
  px(ctx, "#ffffff", x + 5, y + 4 - b, 2, 1);
}

export function drawSign(ctx, x, y) {
  px(ctx, OUT, x + 7, y + 8, 2, 8); px(ctx, OUT, x + 1, y + 1, 14, 9);
  px(ctx, "#2a2a44", x + 2, y + 2, 12, 7); px(ctx, "#05d9e8", x + 3, y + 3, 8, 1); px(ctx, "#05d9e8", x + 3, y + 5, 10, 1); px(ctx, "#ff2a6d", x + 3, y + 7, 6, 1);
}

export function drawGate(ctx, x, y, time, edge) {
  const on = Math.floor(time / 120) % 6 !== 0;
  const vertical = edge === "E" || edge === "W";
  px(ctx, OUT, x + (vertical ? 5 : 0), y + (vertical ? 0 : 5), vertical ? 6 : 16, vertical ? 16 : 6);
  ctx.fillStyle = on ? "#ff2a6d" : "#8a1a3a";
  for (let i = 0; i < 3; i++) {
    if (vertical) ctx.fillRect(x + 6 + i * 2, y, 1, 16);
    else ctx.fillRect(x, y + 6 + i * 2, 16, 1);
  }
  if (on) { ctx.fillStyle = "rgba(255,42,109,.18)"; ctx.fillRect(x, y, 16, 16); }
}

export function drawPcGlow(ctx, x, y, time) {
  if (Math.floor(time / 500) % 2) px(ctx, "#ffffff", x + 4, y + 4, 8, 1);
}

// Titan légendaire : la créature elle-même, avec une aura qui pulse.
const legendCache = new Map();
export function drawLegend(ctx, speciesId, x, y, time) {
  if (!legendCache.has(speciesId)) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d");
    g.scale(2, 2);
    drawMon(g, speciesId, 32, { flip: true });
    legendCache.set(speciesId, c);
  }
  const pulse = 0.5 + Math.sin(time / 260) * 0.5;
  const color = TYPES[SPECIES[speciesId]?.types[0]]?.color || "#ff2a6d";
  const grad = ctx.createRadialGradient(x + 8, y + 6, 2, x + 8, y + 6, 18 + pulse * 4);
  grad.addColorStop(0, `${color}88`);
  grad.addColorStop(1, `${color}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(x - 16, y - 18, 48, 48);
  const bob = Math.sin(time / 400) * 1.5;
  ctx.drawImage(legendCache.get(speciesId), x - 8, y - 18 + bob, 32, 32);
}

/* ---------- Météo / ambiance par thème ---------- */

export function makeParticles(kind, vw, vh) {
  if (!kind) return [];
  const n = { rain: 40, drip: 10, spores: 18, spark: 10, sand: 30, ember: 22, snow: 36, glitch: 6 }[kind] || 0;
  return Array.from({ length: n }, () => ({ x: Math.random() * vw, y: Math.random() * vh, s: Math.random() }));
}

export function drawParticles(ctx, kind, parts, vw, vh, dt, time) {
  for (const p of parts) {
    switch (kind) {
      case "rain": p.y += dt * (0.22 + p.s * 0.1); p.x -= dt * 0.04; ctx.fillStyle = "rgba(120,200,255,.45)"; ctx.fillRect(p.x, p.y, 1, 4); break;
      case "drip": p.y += dt * 0.08; ctx.fillStyle = "rgba(95,240,208,.7)"; ctx.fillRect(p.x, p.y, 1, 2); break;
      case "spores": p.y -= dt * 0.012; p.x += Math.sin(time / 700 + p.s * 9) * 0.2; ctx.fillStyle = `rgba(190,255,140,${0.35 + p.s * 0.4})`; ctx.fillRect(p.x, p.y, 1, 1); break;
      case "spark": if (Math.random() < 0.02) { p.x = Math.random() * vw; p.y = Math.random() * vh; } ctx.fillStyle = Math.sin(time / 60 + p.s * 30) > 0.7 ? "#fcee0a" : "rgba(0,0,0,0)"; ctx.fillRect(p.x, p.y, 2, 1); break;
      case "sand": p.x += dt * (0.12 + p.s * 0.08); p.y += Math.sin(time / 300 + p.s * 7) * 0.15; ctx.fillStyle = "rgba(240,208,138,.55)"; ctx.fillRect(p.x, p.y, 2, 1); break;
      case "ember": p.y -= dt * (0.025 + p.s * 0.03); p.x += Math.sin(time / 400 + p.s * 5) * 0.2; ctx.fillStyle = p.s > 0.5 ? "#ffb03a" : "#ff6a3d"; ctx.fillRect(p.x, p.y, 1, 1); break;
      case "snow": p.y += dt * (0.02 + p.s * 0.03); p.x += Math.sin(time / 600 + p.s * 8) * 0.25; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(p.x, p.y, p.s > 0.6 ? 2 : 1, p.s > 0.6 ? 2 : 1); break;
      case "glitch": if (Math.random() < 0.04) { p.x = Math.random() * vw; p.y = Math.random() * vh; p.w = 6 + Math.random() * 30; } ctx.fillStyle = p.s > 0.5 ? "rgba(255,42,109,.25)" : "rgba(5,217,232,.25)"; ctx.fillRect(p.x, p.y, p.w || 10, 1); break;
      default: break;
    }
    if (p.y > vh + 4) { p.y = -4; p.x = Math.random() * vw; }
    if (p.y < -4) { p.y = vh + 2; p.x = Math.random() * vw; }
    if (p.x > vw + 4) p.x = -4;
    if (p.x < -4) p.x = vw + 2;
  }
}
