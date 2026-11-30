// js/doom-assets.js — « Purge Néon » : textures et sprites générés par le code (aucune image externe).
//
// Textures : 64 × 64 pixels, calculées pixel par pixel dans des Uint32Array (format ABGR du canvas).
// Sprites (ennemis, objets, armes) : dessinés une fois avec l'API canvas 2D, puis convertis en Uint32Array
// pour être recopiés très vite dans l'image du moteur de rendu. Alpha 0 = transparent.

export const TS = 64;
const pack = (r, g, b, a = 255) => ((a << 24) | (Math.max(0, Math.min(255, b)) << 16) | (Math.max(0, Math.min(255, g)) << 8) | Math.max(0, Math.min(255, r))) >>> 0;

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function tex(fn, seed = 1) {
  const out = new Uint32Array(TS * TS);
  const r = rng(seed);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) out[y * TS + x] = fn(x, y, r);
  return out;
}

// Petit texte en pixels (3 × 5) pour l'interrupteur « EXIT ».
const GLYPH = { E: "111100110100111", X: "101101010101101", I: "111010010010111", T: "111010010010010" };

export function makeTextures() {
  const T = {};
  // béton néon
  T["1"] = tex((x, y, r) => {
    const n = 52 + r() * 18;
    let c = [n + 6, n, n + 14];
    if (y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 16) % 32 === 0) c = c.map((v) => v * 0.6);
    if (y >= 6 && y <= 8) c = y === 7 ? [255, 60, 140] : [150, 40, 90];
    return pack(...c);
  }, 11);
  // laboratoire : carrelage clair et bande cyan
  T["2"] = tex((x, y, r) => {
    const n = 175 + r() * 25;
    let c = [n - 10, n, n + 6];
    if (x % 16 === 0 || y % 16 === 0) c = [110, 120, 130];
    if (y >= 40 && y <= 43) c = [0, 220, 240];
    return pack(...c);
  }, 22);
  // façade corpo : verre sombre et fenêtres allumées
  T["3"] = tex((x, y, r) => {
    const wx = Math.floor(x / 8);
    const wy = Math.floor(y / 8);
    if (x % 8 === 0 || y % 8 === 0) return pack(30, 28, 44);
    const lit = ((wx * 7 + wy * 13) % 5) === 0;
    const n = r() * 10;
    return lit ? pack(240, 220, 120 + n) : pack(14 + n, 20 + n, 48 + n);
  }, 33);
  // circuit
  T["4"] = tex((x, y, r) => {
    let c = [10, 34 + r() * 10, 22];
    if ((x % 16 === 4 && y % 32 < 24) || (y % 16 === 10 && x % 24 > 4)) c = [90, 255, 140];
    if ((x % 16 === 4 || x % 16 === 5) && (y % 16 === 10 || y % 16 === 11)) c = [255, 240, 120];
    return pack(...c);
  }, 44);
  // pilier néon
  T["5"] = tex((x, y, r) => {
    const n = 16 + r() * 8;
    if (x >= 14 && x <= 18) return x === 16 ? pack(255, 120, 200) : pack(255, 42, 109);
    if (x >= 44 && x <= 48) return x === 46 ? pack(160, 255, 255) : pack(0, 240, 255);
    return pack(n, n, n + 10);
  }, 55);
  // portes
  const door = (trim) => tex((x, y, r) => {
    const border = x < 5 || x > 58 || y < 5 || y > 58;
    if (border) return (Math.floor((x + y) / 6) % 2) ? pack(252, 238, 10) : pack(20, 20, 20);
    if (trim && y > 26 && y < 38) return trim;
    const n = 90 + r() * 20;
    if (x === 31 || x === 32) return pack(40, 40, 50);
    return pack(n, n + 4, n + 14);
  }, 66);
  T.D = door(null);
  T.r = door(pack(255, 40, 60));
  T.b = door(pack(40, 120, 255));
  T.y = door(pack(255, 220, 40));
  // interrupteur de sortie (deux versions : verrouillé / actif)
  const exitTex = (on) => tex((x, y, r) => {
    const n = 60 + r() * 15;
    let c = [n, n, n + 10];
    if (x > 10 && x < 54 && y > 10 && y < 34) c = on ? [10, 60, 30] : [60, 10, 20];
    // lettres EXIT
    const lx = x - 14;
    const ly = y - 16;
    if (ly >= 0 && ly < 10 && lx >= 0 && lx < 36) {
      const ch = "EXIT"[Math.floor(lx / 9)];
      const gx = Math.floor((lx % 9) / 2);
      const gy = Math.floor(ly / 2);
      if (ch && gx < 3 && GLYPH[ch][gy * 3 + gx] === "1") c = on ? [90, 255, 140] : [255, 60, 80];
    }
    if ((x - 32) ** 2 + (y - 46) ** 2 < 36) c = on ? [90, 255, 140] : [255, 42, 109];
    return pack(...c);
  }, 77);
  T.E = exitTex(true);
  T.E_off = exitTex(false);
  // sol et plafond
  T.floor = tex((x, y, r) => {
    const n = 34 + r() * 10;
    if (x % 32 === 0 || y % 32 === 0) return pack(18, 16, 26);
    if ((x + y) % 32 === 3) return pack(n + 10, n, n + 30);
    return pack(n, n - 2, n + 8);
  }, 88);
  T.ceil = tex((x, y, r) => {
    const n = 18 + r() * 6;
    if (x > 20 && x < 44 && y > 26 && y < 38) return pack(200, 190, 230);
    if (x % 32 === 0 || y % 32 === 0) return pack(10, 10, 16);
    return pack(n, n, n + 6);
  }, 99);
  return T;
}

/* ---------- Sprites (canvas 2D → Uint32Array) ---------- */

function sprite(w, hgt, draw) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = hgt;
  const c = cv.getContext("2d");
  c.imageSmoothingEnabled = false;
  draw(c);
  const d = c.getImageData(0, 0, w, hgt).data;
  const out = new Uint32Array(w * hgt);
  for (let i = 0; i < w * hgt; i++) {
    const a = d[i * 4 + 3];
    out[i] = a < 128 ? 0 : pack(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  }
  return { w, h: hgt, data: out };
}

const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const circ = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

function humanoid(c, { body, accent, head, visor, frame, attack, gun = true, blades = false, lean = 0 }) {
  const step = frame === 1 ? 3 : 0;
  // jambes
  rect(c, 24 - step, 44, 6, 18, "#1d1b26"); rect(c, 34 + step, 44, 6, 18, "#1d1b26");
  rect(c, 23 - step, 60, 8, 4, "#0c0b12"); rect(c, 33 + step, 60, 8, 4, "#0c0b12");
  // torse
  rect(c, 20 + lean, 22, 24, 24, body);
  rect(c, 22 + lean, 26, 20, 3, accent);
  rect(c, 30 + lean, 30, 4, 12, "#00000055");
  // tête
  rect(c, 25 + lean, 8, 14, 14, head);
  rect(c, 26 + lean, 13, 12, 4, visor);
  // bras
  if (blades) {
    const up = attack ? -14 : 0;
    rect(c, 14 + lean, 24 + up / 2, 6, 16, body); rect(c, 44 + lean, 24 + up / 2, 6, 16, body);
    c.strokeStyle = "#ff2a6d"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(16 + lean, 40 + up); c.lineTo(6 + lean, 54 + up * 1.6); c.stroke();
    c.beginPath(); c.moveTo(47 + lean, 40 + up); c.lineTo(58 + lean, 54 + up * 1.6); c.stroke();
  } else {
    rect(c, 14 + lean, 24, 6, 16, body);
    rect(c, 44 + lean, 24, 6, 12, body);
    if (gun) { rect(c, 40 + lean, 32, 14, 5, "#333"); if (attack) circ(c, 56 + lean, 34, 5, "#fcee0a"); }
  }
}

function deadBody(c, col, stage) {
  if (stage === 0) { rect(c, 18, 36, 28, 22, col); rect(c, 22, 26, 14, 12, col); }
  else if (stage === 1) { rect(c, 12, 48, 40, 12, col); rect(c, 10, 44, 12, 8, col); }
  else { rect(c, 8, 54, 48, 8, col); rect(c, 14, 58, 30, 5, "#5a0a2a"); rect(c, 40, 52, 10, 4, "#2a2a33"); }
}

export function makeSprites() {
  const S = {};
  // garde cyborg
  for (const f of [0, 1]) S[`g_walk${f}`] = sprite(64, 64, (c) => humanoid(c, { body: "#4a4f5e", accent: "#ff9a3c", head: "#2a2d38", visor: "#ff2a6d", frame: f }));
  S.g_attack = sprite(64, 64, (c) => humanoid(c, { body: "#4a4f5e", accent: "#ff9a3c", head: "#2a2d38", visor: "#ff2a6d", frame: 0, attack: true }));
  S.g_pain = sprite(64, 64, (c) => humanoid(c, { body: "#6a6f7e", accent: "#ff9a3c", head: "#2a2d38", visor: "#ffffff", frame: 0, lean: -3 }));
  for (const st of [0, 1, 2]) S[`g_dead${st}`] = sprite(64, 64, (c) => deadBody(c, "#4a4f5e", st));
  // cyberpsycho
  for (const f of [0, 1]) S[`c_walk${f}`] = sprite(64, 64, (c) => { humanoid(c, { body: "#3a1030", accent: "#00f0ff", head: "#d8a888", visor: "#00f0ff", frame: f, gun: false, blades: true }); rect(c, 30, 2, 4, 8, "#ff2a6d"); });
  S.c_attack = sprite(64, 64, (c) => { humanoid(c, { body: "#3a1030", accent: "#00f0ff", head: "#d8a888", visor: "#ffffff", frame: 0, gun: false, blades: true, attack: true }); rect(c, 30, 2, 4, 8, "#ff2a6d"); });
  S.c_pain = sprite(64, 64, (c) => { humanoid(c, { body: "#5a2050", accent: "#00f0ff", head: "#d8a888", visor: "#ffffff", frame: 1, gun: false, blades: true, lean: 3 }); });
  for (const st of [0, 1, 2]) S[`c_dead${st}`] = sprite(64, 64, (c) => deadBody(c, "#3a1030", st));
  // drone
  const drone = (c, eye, f, broken = 0) => {
    const y = 26 + (f ? 2 : 0) + broken * 14;
    rect(c, 8, y - 14, 48, 3, "#888"); rect(c, 30, y - 14, 4, 8, "#666");
    circ(c, 32, y, 15, "#5a6270"); circ(c, 32, y, 11, "#2a2f3a");
    circ(c, 32, y, 6, eye); circ(c, 30, y - 2, 2, "#ffffff");
    rect(c, 14, y + 12, 6, 6, "#444"); rect(c, 44, y + 12, 6, 6, "#444");
  };
  for (const f of [0, 1]) S[`z_walk${f}`] = sprite(64, 64, (c) => drone(c, "#ff2a6d", f));
  S.z_attack = sprite(64, 64, (c) => { drone(c, "#ffd0e0", 0); circ(c, 32, 26, 9, "#ff2a6d88"); });
  S.z_pain = sprite(64, 64, (c) => drone(c, "#ffffff", 1));
  S.z_dead0 = sprite(64, 64, (c) => drone(c, "#552233", 0, 1));
  S.z_dead1 = sprite(64, 64, (c) => { rect(c, 14, 52, 36, 10, "#3a3f4a"); circ(c, 30, 52, 6, "#5a6270"); });
  S.z_dead2 = sprite(64, 64, (c) => { rect(c, 10, 58, 44, 6, "#2a2f3a"); rect(c, 18, 55, 8, 4, "#5a6270"); rect(c, 38, 56, 6, 3, "#ff2a6d"); });
  // méca (boss)
  const mech = (c, f, attack, hurt) => {
    const step = f ? 3 : 0;
    rect(c, 14 - step, 40, 10, 24, "#2a2d38"); rect(c, 40 + step, 40, 10, 24, "#2a2d38");
    rect(c, 8, 14, 48, 28, hurt ? "#8a8f9e" : "#4a4f5e");
    rect(c, 12, 18, 40, 4, "#fcee0a");
    rect(c, 24, 4, 16, 12, "#2a2d38"); rect(c, 27, 8, 10, 4, "#ff2a6d");
    rect(c, 0, 20, 10, 18, "#3a3d48"); rect(c, 54, 20, 10, 18, "#3a3d48");
    rect(c, 0, 36, 8, 8, "#1a1a22"); rect(c, 56, 36, 8, 8, "#1a1a22");
    if (attack) { circ(c, 4, 44, 6, "#ff9a3c"); circ(c, 60, 44, 6, "#ff9a3c"); }
    rect(c, 22, 28, 20, 8, "#00f0ff");
  };
  for (const f of [0, 1]) S[`M_walk${f}`] = sprite(64, 64, (c) => mech(c, f, false, false));
  S.M_attack = sprite(64, 64, (c) => mech(c, 0, true, false));
  S.M_pain = sprite(64, 64, (c) => mech(c, 1, false, true));
  for (const st of [0, 1, 2]) S[`M_dead${st}`] = sprite(64, 64, (c) => { deadBody(c, "#4a4f5e", st); if (st === 2) rect(c, 20, 56, 24, 4, "#fcee0a"); });
  // baril
  S.barrel = sprite(64, 64, (c) => { rect(c, 20, 30, 24, 34, "#2f6a3a"); rect(c, 20, 34, 24, 3, "#1a3a20"); rect(c, 20, 56, 24, 3, "#1a3a20"); rect(c, 22, 28, 20, 4, "#5dffb0"); circ(c, 32, 46, 5, "#fcee0a"); });
  // objets (en bas du carré : ils sont posés au sol)
  S.h = sprite(64, 64, (c) => { rect(c, 18, 44, 28, 18, "#eeeeee"); rect(c, 29, 47, 6, 12, "#ff2a3a"); rect(c, 24, 50, 16, 6, "#ff2a3a"); });
  S.m = sprite(64, 64, (c) => { rect(c, 28, 40, 8, 22, "#bfe8ff"); rect(c, 29, 46, 6, 10, "#5dffb0"); rect(c, 31, 34, 2, 6, "#ddd"); });
  S.a = sprite(64, 64, (c) => { rect(c, 18, 38, 28, 24, "#1f6f7a"); rect(c, 22, 42, 20, 16, "#00f0ff"); rect(c, 26, 36, 12, 4, "#1f6f7a"); });
  S.o = sprite(64, 64, (c) => { rect(c, 26, 46, 12, 16, "#555"); for (let i = 0; i < 3; i++) rect(c, 27 + i * 4, 42, 2, 5, "#e0b040"); });
  S.s = sprite(64, 64, (c) => { rect(c, 20, 48, 24, 14, "#8a1a1a"); for (let i = 0; i < 4; i++) rect(c, 22 + i * 6, 44, 4, 6, "#ff3b3b"); });
  S.e = sprite(64, 64, (c) => { rect(c, 22, 44, 20, 18, "#204050"); rect(c, 26, 48, 12, 10, "#00f0ff"); rect(c, 29, 40, 6, 4, "#888"); });
  S.S = sprite(64, 64, (c) => { rect(c, 6, 50, 50, 6, "#3a2a1a"); rect(c, 6, 48, 34, 4, "#555"); rect(c, 40, 50, 16, 10, "#5a3a1a"); });
  S.C = sprite(64, 64, (c) => { rect(c, 6, 46, 44, 10, "#3a3d48"); for (let i = 0; i < 4; i++) rect(c, 4, 47 + i * 2, 20, 1, "#888"); rect(c, 46, 50, 12, 10, "#2a2d38"); });
  S.L = sprite(64, 64, (c) => { rect(c, 6, 46, 50, 10, "#20303a"); rect(c, 10, 48, 30, 6, "#00f0ff"); rect(c, 44, 52, 12, 10, "#20303a"); });
  const card = (col) => sprite(64, 64, (c) => { rect(c, 22, 42, 20, 14, col); rect(c, 24, 44, 8, 4, "#ffffff"); rect(c, 24, 52, 16, 2, "#00000066"); });
  S.R = card("#ff3b4a"); S.B = card("#3a7bff"); S.Y = card("#fcd40a");
  // projectiles et effets
  S.plasma = sprite(64, 64, (c) => { circ(c, 32, 32, 10, "#ff2a6d"); circ(c, 32, 32, 5, "#ffd0e0"); });
  S.pplasma = sprite(64, 64, (c) => { circ(c, 32, 32, 9, "#00f0ff"); circ(c, 32, 32, 4, "#e0ffff"); });
  S.rocket = sprite(64, 64, (c) => { circ(c, 32, 32, 8, "#ff9a3c"); circ(c, 32, 32, 4, "#fff2a0"); });
  S.bullet = sprite(64, 64, (c) => { circ(c, 32, 32, 7, "#fcee0a"); circ(c, 32, 32, 3, "#ffffff"); });
  S.puff = sprite(64, 64, (c) => { circ(c, 32, 32, 5, "#c0c0c8"); circ(c, 36, 29, 3, "#e0e0e8"); });
  S.zap = sprite(64, 64, (c) => { circ(c, 32, 32, 10, "#00f0ff88"); circ(c, 32, 32, 5, "#ffffff"); });
  S.zapr = sprite(64, 64, (c) => { circ(c, 32, 32, 10, "#ff2a6d88"); circ(c, 32, 32, 5, "#ffffff"); });
  for (const f of [0, 1, 2]) S[`boom${f}`] = sprite(64, 64, (c) => { const r = 12 + f * 9; circ(c, 32, 32, r, ["#fff2a0", "#ff9a3c", "#ff3b3b"][f]); circ(c, 32, 32, r * 0.6, ["#ffffff", "#fff2a0", "#ff9a3c"][f]); });

  /* --- mode Brutal --- */
  // mitrailleur lourd : armure épaisse, canon rotatif
  const heavy = (c, f, attack, hurt) => {
    humanoid(c, { body: hurt ? "#7a7f5e" : "#4f5a3a", accent: "#fcee0a", head: "#2a2d20", visor: "#ff3b3b", frame: f, gun: false, lean: hurt ? -3 : 0 });
    rect(c, 16, 18, 32, 8, "#3a4228");
    rect(c, 36, 30, 22, 10, "#2a2d38"); for (let i = 0; i < 3; i++) rect(c, 50, 31 + i * 3, 12, 2, "#888");
    if (attack) { circ(c, 62, 35, 7, "#fcee0a"); circ(c, 62, 35, 3, "#ffffff"); }
  };
  for (const f of [0, 1]) S[`H_walk${f}`] = sprite(64, 64, (c) => heavy(c, f, false, false));
  S.H_attack = sprite(64, 64, (c) => heavy(c, 0, true, false));
  S.H_pain = sprite(64, 64, (c) => heavy(c, 1, false, true));
  for (const st of [0, 1, 2]) S[`H_dead${st}`] = sprite(64, 64, (c) => deadBody(c, "#4f5a3a", st));
  // drone kamikaze : charge explosive clignotante
  const kami = (c, f, lit) => {
    drone(c, lit ? "#ffffff" : "#fcee0a", f);
    rect(c, 24, 38 + (f ? 2 : 0), 16, 10, "#8a1a1a"); rect(c, 26, 40 + (f ? 2 : 0), 12, 2, lit ? "#fcee0a" : "#ff3b3b");
  };
  for (const f of [0, 1]) S[`k_walk${f}`] = sprite(64, 64, (c) => kami(c, f, f === 1));
  S.k_attack = S.k_walk1; S.k_pain = S.k_walk1;
  S.k_dead0 = S.z_dead0; S.k_dead1 = S.z_dead1; S.k_dead2 = S.z_dead2;
  // brute : grosse carrure, poings hydrauliques
  const brute = (c, f, attack, hurt) => {
    const step = f ? 3 : 0;
    rect(c, 18 - step, 44, 10, 20, "#1d1b26"); rect(c, 36 + step, 44, 10, 20, "#1d1b26");
    rect(c, 12, 16, 40, 30, hurt ? "#9a5a5a" : "#6a2a2a");
    rect(c, 16, 20, 32, 3, "#ff9a3c");
    rect(c, 26, 4, 12, 13, "#c88a6a"); rect(c, 27, 9, 10, 3, "#ff2a6d");
    const up = attack ? -10 : 0;
    rect(c, 2, 18 + up, 10, 22, "#4a1a1a"); rect(c, 52, 18 + up, 10, 22, "#4a1a1a");
    rect(c, 0, 38 + up, 14, 10, "#888"); rect(c, 50, 38 + up, 14, 10, "#888");
  };
  for (const f of [0, 1]) S[`B_walk${f}`] = sprite(64, 64, (c) => brute(c, f, false, false));
  S.B_attack = sprite(64, 64, (c) => brute(c, 0, true, false));
  S.B_pain = sprite(64, 64, (c) => brute(c, 1, false, true));
  for (const st of [0, 1, 2]) S[`B_dead${st}`] = sprite(64, 64, (c) => deadBody(c, "#6a2a2a", st));
  // morceaux qui volent (stylisés) et taches au sol
  S.blood = sprite(64, 64, (c) => { circ(c, 32, 32, 9, "#a0102a"); circ(c, 29, 29, 4, "#ff3b4a"); });
  S.oil = sprite(64, 64, (c) => { circ(c, 32, 32, 8, "#1a1a2a"); circ(c, 30, 30, 3, "#5d4aff"); });
  S.spark = sprite(64, 64, (c) => { circ(c, 32, 32, 7, "#fcee0a"); circ(c, 32, 32, 3, "#ffffff"); });
  S.chunk = sprite(64, 64, (c) => { rect(c, 22, 24, 20, 14, "#5a2030"); rect(c, 26, 26, 8, 6, "#8a8f9e"); rect(c, 36, 30, 4, 6, "#00f0ff"); });
  const stain = (col, col2) => sprite(64, 64, (c) => { c.fillStyle = col; c.beginPath(); c.ellipse(32, 60, 26, 4, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = col2; c.beginPath(); c.ellipse(26, 60, 9, 2, 0, 0, Math.PI * 2); c.fill(); });
  S.blood_floor = stain("#6a0a1a", "#a0102a");
  S.oil_floor = stain("#14141e", "#3a2a8a");
  S.spark_floor = stain("#2a2a33", "#5a5a40");
  S.chunk_floor = sprite(64, 64, (c) => { rect(c, 18, 56, 26, 7, "#4a1a28"); rect(c, 24, 54, 8, 4, "#8a8f9e"); rect(c, 36, 57, 6, 3, "#6a0a1a"); });
  // ramassables : super fusil, lance-roquettes, roquettes
  S.W = sprite(64, 64, (c) => { rect(c, 6, 50, 42, 8, "#3a2a1a"); rect(c, 6, 47, 34, 3, "#666"); rect(c, 6, 51, 34, 3, "#666"); rect(c, 46, 50, 12, 10, "#5a3a1a"); rect(c, 30, 46, 6, 3, "#ff3b3b"); });
  S.K = sprite(64, 64, (c) => { rect(c, 4, 46, 52, 12, "#3a4228"); circ(c, 8, 52, 6, "#222"); rect(c, 26, 56, 8, 8, "#2a2d20"); rect(c, 40, 44, 10, 3, "#fcee0a"); });
  S.k = sprite(64, 64, (c) => { for (let i = 0; i < 3; i++) { rect(c, 20 + i * 9, 40, 6, 22, "#4f5a3a"); rect(c, 20 + i * 9, 36, 6, 5, "#ff3b3b"); } });
  S.procket = sprite(64, 64, (c) => { circ(c, 32, 32, 9, "#ff9a3c"); circ(c, 32, 32, 5, "#fff2a0"); circ(c, 32, 32, 2, "#ffffff"); });
  return S;
}

/* ---------- Armes (vue à la première personne, 160 × 100) ---------- */

export function makeWeapons() {
  const W = {};
  const gunBase = (c) => { rect(c, 70, 70, 22, 30, "#d8a888"); rect(c, 66, 88, 30, 12, "#2a2440"); };
  W.blade_idle = sprite(160, 100, (c) => { rect(c, 92, 64, 18, 36, "#d8a888"); c.strokeStyle = "#ff2a6d"; c.lineWidth = 4; c.beginPath(); c.moveTo(102, 66); c.lineTo(120, 20); c.stroke(); c.strokeStyle = "#ffd0e0"; c.lineWidth = 1; c.beginPath(); c.moveTo(102, 66); c.lineTo(120, 20); c.stroke(); });
  W.blade_fire = sprite(160, 100, (c) => { rect(c, 60, 66, 18, 34, "#d8a888"); c.strokeStyle = "#ff2a6d"; c.lineWidth = 5; c.beginPath(); c.moveTo(68, 68); c.lineTo(20, 40); c.stroke(); c.strokeStyle = "#ffffff"; c.lineWidth = 2; c.beginPath(); c.moveTo(68, 68); c.lineTo(20, 40); c.stroke(); });
  W.pistol_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 72, 52, 18, 24, "#3a3d48"); rect(c, 75, 46, 12, 8, "#4a4f5e"); rect(c, 79, 48, 4, 3, "#00f0ff"); });
  W.pistol_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 72, 56, 18, 24, "#3a3d48"); rect(c, 75, 50, 12, 8, "#4a4f5e"); circ(c, 81, 40, 10, "#fcee0a"); circ(c, 81, 40, 5, "#ffffff"); });
  W.shotgun_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 68, 40, 26, 40, "#3a2a1a"); rect(c, 72, 30, 8, 20, "#555"); rect(c, 82, 30, 8, 20, "#555"); rect(c, 66, 60, 30, 8, "#5a3a1a"); });
  W.shotgun_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 68, 46, 26, 40, "#3a2a1a"); rect(c, 72, 36, 8, 20, "#555"); rect(c, 82, 36, 8, 20, "#555"); circ(c, 81, 26, 16, "#ff9a3c"); circ(c, 81, 26, 8, "#fff2a0"); });
  W.chaingun_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 62, 44, 38, 36, "#2a2d38"); for (let i = 0; i < 4; i++) rect(c, 68 + i * 7, 22, 4, 26, "#888"); rect(c, 64, 50, 34, 4, "#fcee0a"); });
  W.chaingun_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 62, 46, 38, 36, "#2a2d38"); for (let i = 0; i < 4; i++) rect(c, 70 + i * 7, 24, 4, 26, "#aaa"); circ(c, 81, 16, 14, "#fcee0a"); circ(c, 81, 16, 7, "#ffffff"); });
  W.plasma_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 60, 40, 42, 40, "#20303a"); rect(c, 66, 46, 30, 8, "#00f0ff"); rect(c, 74, 26, 14, 18, "#304a5a"); });
  W.plasma_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 60, 42, 42, 40, "#20303a"); rect(c, 66, 48, 30, 8, "#e0ffff"); rect(c, 74, 28, 14, 18, "#304a5a"); circ(c, 81, 20, 12, "#00f0ff"); circ(c, 81, 20, 6, "#ffffff"); });
  // mode Brutal
  W.ssg_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 64, 42, 34, 40, "#3a2a1a"); rect(c, 70, 24, 10, 26, "#666"); rect(c, 82, 24, 10, 26, "#666"); rect(c, 72, 24, 6, 3, "#222"); rect(c, 84, 24, 6, 3, "#222"); rect(c, 62, 62, 38, 8, "#5a3a1a"); });
  W.ssg_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 64, 50, 34, 40, "#3a2a1a"); rect(c, 70, 32, 10, 26, "#666"); rect(c, 82, 32, 10, 26, "#666"); circ(c, 81, 22, 22, "#ff9a3c"); circ(c, 81, 22, 12, "#fff2a0"); circ(c, 81, 22, 5, "#ffffff"); });
  W.rocket_idle = sprite(160, 100, (c) => { gunBase(c); rect(c, 56, 40, 50, 30, "#3a4228"); circ(c, 81, 40, 12, "#222"); circ(c, 81, 40, 6, "#ff3b3b"); rect(c, 58, 50, 46, 3, "#fcee0a"); });
  W.rocket_fire = sprite(160, 100, (c) => { gunBase(c); rect(c, 56, 46, 50, 30, "#3a4228"); circ(c, 81, 40, 12, "#222"); circ(c, 81, 26, 18, "#ff9a3c"); circ(c, 81, 26, 9, "#fff2a0"); });
  // coup de pied
  W.kick = sprite(160, 100, (c) => { rect(c, 70, 50, 30, 34, "#1d1b26"); rect(c, 60, 30, 46, 24, "#0c0b12"); rect(c, 62, 34, 42, 3, "#ff2a6d"); });
  return W;
}
