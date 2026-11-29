// js/perso-art.js — rendu du personnage détaillé (page secrète personnage.html).
// Le corps et le visage de base sont ceux de l'OC (perso-oc.js, pixels exacts). Les éléments du catalogue sont dessinés
// par code (perso-items.js) avec le petit moteur de perso-paint.js, dans deux vues :
//   - « body »     : le personnage en pied, 96 × 200 pixels (≈ 664 px de haut affiché ×4) ;
//   - « portrait » : le buste en gros plan dans un cadre, 112 × 152 pixels.

import { View, mix, rgb, remapper } from "./perso-paint.js";
import { OC } from "./perso-oc.js";
import { ART, ORDER, drawBase, drawFrameBox } from "./perso-items.js";
import "./perso-wardrobe.js";   // ajoute la garde-robe au catalogue

export { ART };

/* ---------- Palettes ---------- */
// Une rampe = 6 couleurs du plus sombre au plus clair (voir perso-paint.js).

// Rampes exactes de l'OC (prises sur son dessin) : recolorer avec elles redonne le dessin d'origine.
// Rampes de référence des fichiers PNG (cheveux cuivrés, iris framboise) : les couleurs choisies sont calées dessus.
const FILE_RAMP = {
  hair: ["#3a1408", "#8e4024", "#b2572d", "#cc7444", "#d98650", "#f0a46c"],
  eye: ["#3a0818", "#78143b", "#8c1340", "#cf0e50", "#ff32a9", "#ffcaf1"]
};
// Liseré des chaussettes de l'OC (lavande).
const STRIPE_RAMP = ["#1a1c38", "#3a3e70", "#5a60a0", "#7177c1", "#959cea", "#c8ccff"];
const OC_RAMP = {
  hair: ["#3a0e10", "#a1282c", "#d3353a", "#f5454b", "#f7686d", "#ffa3a6"],
  skin: ["#3a1a0a", "#6e3311", "#af705e", "#fcd5be", "#fff7ef", "#ffffff"],
  eye: ["#2a0535", "#4d0a5f", "#7b0f97", "#ad16d4", "#bf43df", "#ebc3f5"],
  cloth: ["#2e4a5e", "#5d8fae", "#77acca", "#94c4de", "#afd8ef", "#d2ebf8"]
};

const skinRamp = ([c, sh]) => [mix(sh, "#1a0804", 0.86), mix(sh, "#4a1800", 0.8), mix(sh, "#6a2a10", 0.42), sh, c, mix(c, "#ffffff", 0.55)];
const clothRamp = ([n, o, r]) => [mix(o, "#0a0614", 0.72), mix(o, "#120a1c", 0.4), o, mix(o, n, 0.5), n, r];
const eyeRamp = ([c, f]) => [mix(f, "#000000", 0.7), mix(f, "#000000", 0.4), f, mix(f, c, 0.6), c, mix(c, "#ffffff", 0.65)];

// Teintes de peau : [clair, ombre] (+ r : rampe complète).
export const SKINS = [
  { id: "petale", name: "Pétale (OC)", c: ["#fff7ef", "#fcd5be"], r: OC_RAMP.skin },
  { id: "porcelaine", name: "Porcelaine", c: ["#ffe6d8", "#f2c4b0"] },
  { id: "peche", name: "Pêche", c: ["#ffd6bf", "#eeb096"] },
  { id: "dore", name: "Doré", c: ["#f1c08f", "#d69a68"] },
  { id: "miel", name: "Miel", c: ["#d9995f", "#b5773f"] },
  { id: "cannelle", name: "Cannelle", c: ["#a8693c", "#86502a"] },
  { id: "cacao", name: "Cacao", c: ["#70432a", "#55301c"] },
  { id: "ebene", name: "Ébène", c: ["#4f2e1e", "#3a2014"] },
  { id: "spectre", name: "Spectre", c: ["#cfd8ff", "#a6b0e0"], price: { cur: "blue", n: 15 } },
  { id: "android", name: "Androïde", c: ["#b8c7d0", "#8a9ca8"], price: { cur: "blue", n: 25 } },
  { id: "demon", name: "Démon", c: ["#ff8a8a", "#d65a6a"], price: { cur: "souls", n: 600 } },
  { id: "alien", name: "Alien", c: ["#9ee8a8", "#6cc080"], price: { cur: "trophies", n: 3000 } }
];

// Couleurs de cheveux et de vêtements : [normal, ombre, reflet] (+ r : rampe complète).
export const COLORS = [
  { id: "corail", name: "Corail (OC)", c: ["#f7686d", "#d3353a", "#ffa3a6"], r: OC_RAMP.hair },
  { id: "cuivre", name: "Cuivré", c: ["#d98650", "#b2572d", "#f0a46c"], r: FILE_RAMP.hair },
  { id: "layette", name: "Bleu layette (OC)", c: ["#afd8ef", "#77acca", "#d2ebf8"], r: OC_RAMP.cloth },
  { id: "lavande", name: "Lavande (OC)", c: ["#959cea", "#7177c1", "#c8ccff"], r: STRIPE_RAMP },
  { id: "noir", name: "Noir", c: ["#3a3646", "#24202e", "#625c78"] },
  { id: "brun", name: "Brun", c: ["#6b4430", "#4a2c1e", "#94634a"] },
  { id: "chatain", name: "Châtain", c: ["#a0683e", "#784a28", "#c99064"] },
  { id: "blond", name: "Blond", c: ["#f2cf6e", "#d0a444", "#fff0a8"] },
  { id: "roux", name: "Roux", c: ["#e0632c", "#b0441a", "#ff9a5c"] },
  { id: "blanc", name: "Blanc", c: ["#ececf4", "#b6b6cc", "#ffffff"] },
  { id: "gris", name: "Gris", c: ["#8c8ca4", "#62627a", "#b4b4c8"] },
  { id: "rouge", name: "Rouge", c: ["#d8304a", "#a01c34", "#ff6a7e"] },
  { id: "rose", name: "Rose", c: ["#ff8ab8", "#d85a92", "#ffc0dc"] },
  { id: "violet", name: "Violet", c: ["#7c5cd6", "#563aa8", "#b8a2ff"] },
  { id: "bleu", name: "Bleu", c: ["#3c6ee0", "#2648a8", "#7aa2ff"] },
  { id: "marine", name: "Marine", c: ["#2c3458", "#1b2038", "#48527e"] },
  { id: "cyan", name: "Cyan", c: ["#2cc8e0", "#1890a8", "#8af0ff"] },
  { id: "vert", name: "Vert", c: ["#3aa860", "#247440", "#78d898"] },
  { id: "kaki", name: "Kaki", c: ["#6f7448", "#4c5030", "#949a68"] },
  { id: "jaune", name: "Jaune", c: ["#f0d030", "#c4a218", "#fff27a"] },
  { id: "orange", name: "Orange", c: ["#f08a2c", "#c4641a", "#ffb86a"] },
  { id: "neon-rose", name: "Rose néon", c: ["#ff2a6d", "#c0104a", "#ff8ab0"], price: { cur: "blue", n: 10 } },
  { id: "neon-cyan", name: "Cyan néon", c: ["#00f0ff", "#00a8c0", "#b0fbff"], price: { cur: "blue", n: 10 } },
  { id: "neon-jaune", name: "Jaune Cyberpunk", c: ["#fcee0a", "#c8b800", "#fffaa0"], price: { cur: "blue", n: 10 } },
  { id: "neon-vert", name: "Vert toxique", c: ["#3dff9a", "#14b864", "#b4ffd6"], price: { cur: "blue", n: 10 } },
  { id: "or", name: "Or", c: ["#ffc83a", "#c08a1e", "#fff0a0"], price: { cur: "souls", n: 800 } },
  { id: "abysse", name: "Abysse", c: ["#2a1848", "#140a28", "#6a3cb0"], price: { cur: "souls", n: 1200 } },
  { id: "menthe", name: "Menthe", c: ["#9ae8c4", "#5cbc96", "#d0fff0"] },
  { id: "peche-c", name: "Pêche", c: ["#ffc0a0", "#e08a6a", "#ffe4d4"] },
  { id: "saumon", name: "Saumon", c: ["#ff8a80", "#d0584e", "#ffc4be"] },
  { id: "bordeaux", name: "Bordeaux", c: ["#8a1c3a", "#5a0c22", "#c04868"] },
  { id: "lilas", name: "Lilas", c: ["#c8a8ff", "#9a78d8", "#ecdcff"] },
  { id: "rose-pale", name: "Rose pâle", c: ["#ffd0e0", "#e8a0b8", "#fff0f6"] },
  { id: "ciel", name: "Bleu ciel", c: ["#9ad4ff", "#5ea4e0", "#d4eeff"] },
  { id: "turquoise", name: "Turquoise", c: ["#2ad4c0", "#14a090", "#8af4e8"] },
  { id: "sable", name: "Sable", c: ["#e8d0a0", "#c0a070", "#fff0d0"] },
  { id: "chocolat", name: "Chocolat", c: ["#5a3420", "#3a1e10", "#8a5a3a"] },
  { id: "olive", name: "Olive", c: ["#8a8a3a", "#5e5e20", "#b8b868"] },
  { id: "corbeau", name: "Bleu corbeau", c: ["#2a3050", "#161a30", "#4a5884"] },
  { id: "argent", name: "Argent", c: ["#c8ccd8", "#9098ac", "#f0f4ff"], price: { cur: "blue", n: 15 } },
  { id: "aurore", name: "Aurore", c: ["#ff9ad8", "#c060b0", "#ffe0f6"], price: { cur: "trophies", n: 800 } },
  { id: "titan", name: "Titane", c: ["#7a8aa8", "#4c5a78", "#c8d8f8"], price: { cur: "trophies", n: 2500 } }
];

// Couleurs des yeux : [clair, foncé] (+ r : rampe complète).
export const EYE_COLORS = [
  { id: "amethyste", name: "Améthyste (OC)", c: ["#bf43df", "#7b0f97"], r: OC_RAMP.eye },
  { id: "framboise", name: "Framboise", c: ["#ff32a9", "#8c1340"], r: FILE_RAMP.eye },
  { id: "turquoise", name: "Turquoise", c: ["#40c8dc", "#1e6e96"] },
  { id: "bleu", name: "Bleu", c: ["#5a8cff", "#2a44a8"] },
  { id: "vert", name: "Vert", c: ["#54c86a", "#22743a"] },
  { id: "noisette", name: "Noisette", c: ["#c8964e", "#6a4422"] },
  { id: "marron", name: "Marron", c: ["#9a6440", "#4a2a18"] },
  { id: "gris", name: "Gris", c: ["#a8b0c4", "#5a6074"] },
  { id: "violet", name: "Violet", c: ["#b07cff", "#5c34b0"] },
  { id: "rose", name: "Rose", c: ["#ff8ac0", "#c0407a"] },
  { id: "rouge", name: "Rouge", c: ["#ff4a5a", "#9a1426"], price: { cur: "souls", n: 400 } },
  { id: "or", name: "Or", c: ["#ffd23f", "#b07a10"], price: { cur: "blue", n: 12 } },
  { id: "neon", name: "Néon", c: ["#00f0ff", "#ff2a6d"], price: { cur: "blue", n: 20 } }
];

const find = (list, id) => list.find((c) => c.id === id) || list[0];
const rampOf = (entry, make) => entry.r || entry._r || (entry._r = make(entry.c));

/* ---------- Vues ---------- */

export const W = 96, H = 200;      // vue corps
export const PW = 112, PH = 180;   // vue portrait
const POY = 28;                    // marge au-dessus du portrait (oreilles, chapeaux…)
// Cadre du portrait (bordure blanche) : les cheveux et les accessoires de tête peuvent en dépasser, comme sur le dessin.
export const FRAME = { x0: 18, y0: 44, x1: 94, y1: 178, r: 6 };

const PK = 2.52;   // zoom vertical du portrait
// Le portrait n'est pas un simple zoom : la tête y est un peu plus étroite et les épaules plus larges.
const kxOf = (by) => (by <= 74 ? 2.3 : by >= 82 ? 3.3 : 2.3 + ((by - 74) / 8) * 1.0);
const portraitFwd = (bx, by) => [56.5 + (bx - 48.5) * kxOf(by), 77 + POY + (by - 66) * PK];
const portraitInv = (px, py) => { const by = 66 + (py - 77 - POY) / PK; return [48.5 + (px - 56.5) / kxOf(by), by]; };

function makeView(name) {
  if (name === "portrait") {
    const inv = (x, y) => portraitInv(x, y);
    const V = new View("portrait", PW, PH, portraitFwd, inv, 2.45, {
      eyeL: [42.2, 66], eyeR: [54.8, 66], es: 1.18, mouth: [48.5, 73.4], nose: [48.5, 70.6]
    });
    V.oy = POY;
    return V;
  }
  return new View("body", W, H, (x, y) => [x, y], (x, y) => [x, y], 1, {
    eyeL: [42.5, 66], eyeR: [54.5, 66], es: 1, mouth: [48.5, 72.5], nose: [48.5, 70.5]
  });
}

/* ---------- Fonds ---------- */
// (u, v) : position dans le fond, de 0 à 1 ; s : taille d'un « gros pixel » de motif ; rnd : hasard stable.

const hash = (x, y, s = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const grad = (a, b, v, steps = 8) => mix(a, b, Math.floor(v * steps) / (steps - 1));

export const BACKGROUNDS = {
  aucun: null,
  uni: () => "#2a2840",
  nuit: (u, v, gx, gy) => (hash(gx, gy) > 0.985 ? (hash(gx, gy, 1) > 0.5 ? "#ffffff" : "#bcd0ff") : grad("#0a0a24", "#3a1e5a", v)),
  synthwave: (u, v, gx, gy) => {
    const dx = (u - 0.5) * 1.6, dy = v - 0.32;
    if (v < 0.5) {
      if (dx * dx + dy * dy < 0.045 && (v < 0.28 || Math.floor(v * 90) % 3 !== 0)) return v < 0.24 ? "#ffd23f" : v < 0.31 ? "#ff8a2a" : "#ff2a6d";
      return hash(gx, gy) > 0.99 ? "#ffffff" : grad("#1a0a36", "#a0205a", v * 2, 6);
    }
    const row = (v - 0.5) * 2;
    const lines = [0, 0.04, 0.1, 0.19, 0.31, 0.47, 0.68, 0.95];
    if (lines.some((l) => Math.abs(row - l) < 0.008 + row * 0.006) || Math.abs(((u - 0.5) / (row + 0.15)) * 3 % 1) < 0.06 + row * 0.02) return "#ff2a9a";
    return "#1a0a2a";
  },
  ville: (u, v, gx, gy) => {
    const col = Math.floor(u * 12);
    const top = 0.42 + hash(col, 7) * 0.32;
    if (v > top) {
      const wx = Math.floor(u * 72), wy = Math.floor(v * 110);
      if (wx % 6 > 1 && wy % 4 === 1 && hash(Math.floor(wx / 2), wy) > 0.5) return hash(wx, wy, 2) > 0.3 ? "#fcee0a" : "#00f0ff";
      return Math.floor(u * 72) % 6 === 0 ? "#120e20" : "#1c1830";
    }
    return hash(gx, gy) > 0.99 ? "#ffffff" : grad("#2a1450", "#ff2a6d", v / top, 8);
  },
  matrix: (u, v, gx, gy) => {
    const col = Math.floor(u * 40);
    const head = hash(col, 0, 3) * 1.3 - 0.2;
    const d = head - v;
    if (col % 2 === 0 && d >= 0 && d < 0.3) return d < 0.012 ? "#d0ffe0" : mix("#3dff9a", "#05140a", d / 0.3);
    return "#05140a";
  },
  sakura: (u, v, gx, gy) => {
    if (hash(gx, gy, 4) > 0.975) return hash(gx, gy, 5) > 0.5 ? "#ffffff" : "#ff9fc4";
    return grad("#ffd6e8", "#c87ab8", v, 8);
  },
  donjon: (u, v) => {
    const by = Math.floor(v * 40), off = by % 2 ? 0.5 : 0;
    const bx = Math.floor(u * 8 + off);
    if ((v * 40) % 1 > 0.86 || ((u * 8 + off) % 1) > 0.93) return "#1a1622";
    const torch = (Math.abs(u - 0.08) < 0.035 || Math.abs(u - 0.92) < 0.035) && v > 0.3 && v < 0.4;
    if (torch) return v < 0.35 ? (hash(bx, by) > 0.5 ? "#ffd23f" : "#ff8a2a") : "#5a3a20";
    return hash(bx, by) > 0.5 ? "#3a3448" : "#332e40";
  },
  ciel: (u, v) => {
    const cloud = (cx, cy, r) => (u - cx) ** 2 + ((v - cy) * 2.4) ** 2 < r * r;
    if (cloud(0.2, 0.2, 0.14) || cloud(0.32, 0.18, 0.12) || cloud(0.75, 0.42, 0.12) || cloud(0.86, 0.4, 0.1)) return "#ffffff";
    return grad("#5aa8ff", "#c8e8ff", v, 8);
  },
  arcade: (u, v, gx, gy) => ((Math.floor(gx / 6) + Math.floor(gy / 6)) % 2 ? "#2a1a40" : "#1a1030"),
  abysse: (u, v, gx, gy) => {
    const dx = u - 0.5, dy = (v - 0.45) * 0.55, r = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(r - 0.4 - Math.sin(Math.atan2(dy, dx) * 5) * 0.03) < 0.012) return "#b58cff";
    return hash(gx, gy) > 0.985 ? "#ff2a6d" : mix("#2a0a3a", "#000000", Math.min(1, r / 0.55));
  },
  dore: (u, v, gx, gy) => (hash(gx, gy) > 0.97 ? "#ffffff" : grad("#fff0a0", "#c08a1e", v, 8)),
  // Lieux du simulateur de vie.
  chambre: (u, v, gx, gy) => {
    if (v > 0.78) return Math.floor(u * 10 + (Math.floor(v * 40) % 2) * 0.5) % 2 ? "#7a5038" : "#6a442e";   // parquet
    if (u > 0.08 && u < 0.4 && v > 0.12 && v < 0.4) return v < 0.26 ? grad("#3a2a6a", "#ff8ab0", (v - 0.12) / 0.14, 4) : "#1a1430";   // fenêtre
    if (Math.abs(u - 0.24) < 0.012 && v > 0.12 && v < 0.4) return "#e8e0f0";
    if (u > 0.7 && u < 0.9 && v > 0.2 && v < 0.34) return hash(Math.floor(u * 30), Math.floor(v * 30)) > 0.5 ? "#ffd23f" : "#3aa860";   // poster
    return (gx + gy) % 9 === 0 ? "#d8c8e8" : "#cbb8de";
  },
  lycee: (u, v, gx, gy) => {
    if (v > 0.82) return "#b8a890";
    if (v > 0.18 && v < 0.5 && u > 0.1 && u < 0.9) { if (v < 0.21 || v > 0.47 || u < 0.12 || u > 0.88) return "#8a6a40"; return hash(gx, gy) > 0.985 ? "#e0e8e0" : "#24443a"; }   // tableau
    return v < 0.1 ? "#e8e4d8" : "#f2ecdc";
  },
  cafe: (u, v, gx, gy) => {
    if (v > 0.74) return "#5a3a28";
    if (v > 0.62) return v < 0.65 ? "#2a1a10" : "#8a5a3a";   // comptoir
    if (v < 0.3 && Math.floor(u * 6) % 2 === 0 && v > 0.12) return hash(Math.floor(u * 6), 3) > 0.5 ? "#ffd23f" : "#ff8a5a";   // lampes
    return Math.floor(u * 16) % 2 ? "#3a5a48" : "#345242";
  },
  parc: (u, v, gx, gy) => {
    if (v > 0.66) return hash(gx, gy) > 0.95 ? "#ffe060" : grad("#5cb85c", "#2e7a3a", (v - 0.66) / 0.34, 4);
    const tree = (cx) => (u - cx) ** 2 + ((v - 0.42) * 0.8) ** 2 < 0.02;
    if (tree(0.15) || tree(0.85)) return hash(gx, gy) > 0.7 ? "#3a9a4a" : "#2a7a3a";
    if ((Math.abs(u - 0.15) < 0.025 || Math.abs(u - 0.85) < 0.025) && v > 0.5) return "#6a4428";
    return grad("#8ad0ff", "#e8f6ff", v / 0.66, 6);
  },
  plage: (u, v, gx, gy) => {
    if (v > 0.72) return hash(gx, gy) > 0.96 ? "#fff6d0" : "#f0d8a0";
    if (v > 0.5) return Math.abs(((u * 12 + v * 40) % 2) - 1) < 0.1 ? "#ffffff" : grad("#3aa8d8", "#1a6aa8", (v - 0.5) / 0.22, 4);
    if ((u - 0.78) ** 2 + (v - 0.2) ** 2 < 0.008) return "#fff0a0";
    return grad("#ffb070", "#ffe0b0", v / 0.5, 6);
  },
  centre: (u, v, gx, gy) => {
    if (v > 0.8) return (gx + gy) % 2 ? "#e8e8f0" : "#d8d8e4";
    if (v > 0.2 && v < 0.62 && Math.floor(u * 3) !== 1) return Math.floor(u * 30) % 10 === 0 ? "#9a9aac" : (hash(Math.floor(u * 3), 0) > 0.5 ? "#ffd0e0" : "#d0f0ff");   // vitrines
    return v < 0.2 ? (Math.floor(u * 8) % 2 ? "#ff2a6d" : "#ffffff") : "#f4f0f8";
  },
  gym: (u, v, gx, gy) => {
    if (v > 0.8) return "#3a3a48";
    if (Math.abs(v - 0.5) < 0.01 && u > 0.1 && u < 0.4) return "#9a9aac";
    if ((Math.abs(u - 0.1) < 0.03 || Math.abs(u - 0.4) < 0.03) && Math.abs(v - 0.5) < 0.06) return "#2a2a34";
    return v < 0.3 ? "#5a6a8a" : "#6a7a9a";
  }
};

function paintBackground(V, id, x0, y0, x1, y1, unit) {
  const f = BACKGROUNDS[id];
  if (!f) return;
  const cache = new Map();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const gx = Math.floor((x - x0) / unit), gy = Math.floor((y - y0) / unit);
    const col = f((gx * unit) / (x1 - x0 + 1), (gy * unit) / (y1 - y0 + 1), gx, gy);
    let c = cache.get(col);
    if (!c) cache.set(col, (c = rgb(col)));
    V.set(x, y, c);
  }
}

/* ---------- Assemblage ---------- */

const byId = (slot, id) => (ART[slot] || []).find((it) => it.id === id);

// Les coiffures et accessoires de tête sont dessinés pour une tête plus petite : on les agrandit autour des yeux
// pour qu'ils épousent la tête de la base (plus large, plus haute ; rien ne change sous les yeux).
const HSX = 1.32, HSY = 1.35, HCX = 48.5, HCY = 66;
function headView(V) {
  const H = Object.create(V);
  H.fwd = (x, y) => V.fwd(HCX + (x - HCX) * HSX, y < HCY ? HCY - (HCY - y) * HSY : y);
  H.inv = (px, py) => { const [x, y] = V.inv(px, py); return [HCX + (x - HCX) / HSX, y < HCY ? HCY - (HCY - y) / HSY : y]; };
  H.k = V.k * HSX;
  return H;
}
const HEAD_SLOTS = new Set(["hair", "head"]);

// Couleurs utilisées par les dessins pour un look donné.
function context(look) {
  const skinE = find(SKINS, look.skin), hairE = find(COLORS, look.hairColor), eyeE = find(EYE_COLORS, look.eyeColor);
  const cl = (id) => rampOf(find(COLORS, id), clothRamp);
  const skin = rampOf(skinE, skinRamp), hair = rampOf(hairE, clothRamp), eye = rampOf(eyeE, eyeRamp);
  return {
    look, skin, hair, eye,
    top: cl(look.topColor), bottom: cl(look.bottomColor), shoes: cl(look.shoesColor),
    head: cl(look.headColor), face: cl(look.faceColor), back: cl(look.backColor),
    outfit: cl(look.outfitColor), socks: cl(look.socksColor), acc: cl(look.accColor),
    // Liseré lavande des chaussettes de l'OC → couleur choisie (le reste du calque garde ses couleurs).
    stripe: (ramp) => { const f = remapper(STRIPE_RAMP, ramp); return f && ((col) => (col[2] > col[0] + 40 && col[2] > col[1] + 30 ? f(col) : col)); },
    // Recoloration des pixels de l'OC (null = garder tel quel).
    maps: {
      S: remapper(OC_RAMP.skin, skin), H: remapper(FILE_RAMP.hair, hair), E: remapper(FILE_RAMP.eye, eye)
    },
    clothMap: (ramp) => remapper(OC_RAMP.cloth, ramp),
    oc: OC
  };
}
const clean = (m) => Object.fromEntries(Object.entries(m).filter(([, f]) => f));

/* ---------- Dégradés ---------- */
// Pour chaque emplacement : clé du style de dégradé, clé de la 2e couleur, clé de la 1re couleur dans le look.
export const GRADIENTS = {
  hair: { mode: "hairGrad", color2: "hairColor2", color: "hairColor" },
  eyes: { mode: "eyeGrad", color2: "eyeColor2", color: "eyeColor" },
  top: { mode: "topGrad", color2: "topColor2", color: "topColor" },
  bottom: { mode: "bottomGrad", color2: "bottomColor2", color: "bottomColor" },
  outfit: { mode: "outfitGrad", color2: "outfitColor2", color: "outfitColor" }
};
// Styles de fondu : t (0 = 1re couleur, 1 = 2e couleur) selon la position (u, v) dans l'élément (0..1).
export const GRAD_MODES = {
  aucun: { name: "Aucun" },
  degrade: { name: "Dégradé", t: (u, v) => v },
  ombre: { name: "Ombré (pointes)", t: (u, v) => Math.min(1, Math.max(0, (v - 0.38) / 0.45)) },
  racines: { name: "Racines", t: (u, v) => 1 - Math.min(1, Math.max(0, v / 0.4)) },
  horizontal: { name: "Gauche → droite", t: (u) => u },
  meches: { name: "Mèches", t: (u) => (Math.floor(u * 9) % 3 === 1 ? 1 : 0) },
  hetero: { name: "Hétérochromie", eyesOnly: true, t: null }
};
// Trame 4 × 4 (Bayer) : le fondu se fait par petits pixels, comme en pixel art.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (t, x, y, steps = 4) => { const s = t * steps, f = Math.floor(s); return Math.min(1, (f + (s - f > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)) / steps); };

// Calque vierge de la même taille que la vue (mêmes repères).
function scratch(V) {
  const S = Object.create(V);
  S.buf = new Uint8ClampedArray(V.buf.length);
  return S;
}
// Boîte des pixels dessinés dans un calque vierge.
function bboxOf(S) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.buf[(y * S.w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1, y1];
}

// Dessine le look dans une vue ("body" ou "portrait") et la renvoie (pixels RGBA dans view.buf).
// frame : respiration (0/1) ; blink : clignement des yeux (0/1).
export function render(look, viewName = "body", frame = 0, blink = 0) {
  const V = makeView(viewName);
  const ctx = context(look);
  ctx.frame = frame;
  ctx.blink = blink;
  ctx.maps = clean(ctx.maps);
  ctx.ocv = OC[V.name];
  const portrait = V.name === "portrait";
  const F = FRAME;
  const inFrame = (x, y) => {
    if (x <= F.x0 || x >= F.x1 || y <= F.y0 || y >= F.y1) return false;
    const r = F.r, cx = x < F.x0 + r + 1 ? F.x0 + r + 1 : x > F.x1 - r - 1 ? F.x1 - r - 1 : x, cy = y < F.y0 + r + 1 ? F.y0 + r + 1 : y > F.y1 - r - 1 ? F.y1 - r - 1 : y;
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5;
  };

  // Fond (dans le cadre pour le portrait).
  if (portrait) {
    // Cadre d'origine (bordure blanche + voile gris) ; avec un fond choisi, on garde seulement la bordure.
    const bg = BACKGROUNDS[look.bg];
    if (bg) { V.setClip(inFrame); paintBackground(V, look.bg, F.x0 + 1, F.y0 + 1, F.x1 - 1, F.y1 - 1, 2); V.clip = null; }
    drawFrameBox(V, ctx, !bg);
  } else {
    paintBackground(V, look.bg, 0, 0, W - 1, H - 1, 2);
  }

  // Dégradés actifs : même dessin fait avec la 2e couleur, puis mélangé pixel par pixel.
  const grads = {};
  for (const [slot, g] of Object.entries(GRADIENTS)) {
    const mode = GRAD_MODES[look[g.mode]];
    if (!mode || look[g.mode] === "aucun" || !look[g.color2]) continue;
    if (mode.eyesOnly && slot !== "eyes") continue;
    const c2 = context({ ...look, [g.color]: look[g.color2] });
    Object.assign(c2, { frame, blink, ocv: ctx.ocv, maps: clean(c2.maps) });
    grads[slot] = { mode: look[g.mode], t: mode.t, c2, box: null };
  }
  const withGrad = (slot, fn) => (V, c) => {
    const G = grads[slot];
    const A = scratch(V), Bv = scratch(V);
    fn(A, c);
    fn(Bv, { ...G.c2, crown: c.crown });
    const box = G.box || bboxOf(A);
    if (!box) return;
    const [x0, y0, x1, y1] = box, w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    const cx = V.fwd(48.5, 66)[0];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = (y * V.w + x) * 4, a = A.buf[i + 3];
      if (!a) continue;
      let t = G.mode === "hetero" ? (x >= cx ? 1 : 0) : dither(G.t((x - x0) / w, (y - y0) / h), x, y);
      const col = [0, 1, 2].map((k) => A.buf[i + k] + (Bv.buf[i + k] - A.buf[i + k]) * t);
      V.set(x, y, col, a);
    }
  };

  // Calques par éléments équipés.
  const layers = {};
  const slots = ["back", "hair", "eyes", "mouth", "outfit", "top", "bottom", "socks", "shoes", "acc", "head", "face"];
  const dressed = look.outfit && look.outfit !== "aucun";   // un ensemble remplace le haut et le bas
  for (const slot of slots) {
    if (dressed && (slot === "top" || slot === "bottom")) continue;
    const item = byId(slot, look[slot]);
    if (!item) continue;
    for (const [name, fn0] of Object.entries(item.layers)) {
      const fn = HEAD_SLOTS.has(slot) ? (V, c) => fn0(headView(V), c) : fn0;
      (layers[name] ||= []).push(grads[slot] ? withGrad(slot, fn) : fn);
    }
    // Un seul cadre pour tous les calques d'un élément en dégradé (ex. cheveux devant + derrière).
    if (grads[slot]) {
      const S = scratch(V);
      const c0 = { ...ctx, crown: byId("hair", look.hair)?.crown || [46, 13.5] };
      for (const fn0 of Object.values(item.layers)) (HEAD_SLOTS.has(slot) ? fn0(headView(S), c0) : fn0(S, c0));
      grads[slot].box = bboxOf(S);
    }
  }
  layers.body = [drawBase];
  // Volume de la coiffure : sert à poser chapeaux et oreilles au bon endroit.
  ctx.crown = byId("hair", look.hair)?.crown || [46, 13.5];

  // Dans le portrait, le corps et les vêtements restent dans le cadre ; cheveux et accessoires de tête peuvent dépasser.
  const free = new Set(["hairBack", "hairFront", "head", "face", "eyes", "mouth"]);
  let clipOn = false;
  for (const name of ORDER) {
    if (portrait) {
      const want = !free.has(name);
      if (want !== clipOn) { want ? V.setClip(inFrame) : (V.clip = null); clipOn = want; }
    }
    for (const fn of layers[name] || []) fn(V, ctx);
  }
  V.clip = null;
  return V;
}

function blit(canvas, V, scale) {
  if (canvas.width !== V.w * scale) canvas.width = V.w * scale;
  if (canvas.height !== V.h * scale) canvas.height = V.h * scale;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const tmp = document.createElement("canvas");
  tmp.width = V.w; tmp.height = V.h;
  tmp.getContext("2d").putImageData(new ImageData(V.buf, V.w, V.h), 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
}

// Fichiers dessinés nécessaires pour un look (la base + ceux des éléments portés).
export function filesFor(look) {
  const keys = new Set(BASE_KEYS);
  for (const list of Object.values(ART)) for (const it of list) if (it.files && look[slotOfList(list)] === it.id) it.files.forEach((k) => keys.add(k));
  return [...keys];
}
const slotOfList = (list) => Object.keys(ART).find((k) => ART[k] === list);
export const lookReady = (look) => loaded(filesFor(look));
export const loadLook = (look) => loadLayers(filesFor(look));
export const loadSlot = (slot) => loadLayers((ART[slot] || []).flatMap((it) => it.files || []));

// Petit cache des rendus (l'animation repasse sans arrêt par les mêmes images).
const CACHE = new Map();
function cached(look, view, frame, blink) {
  const key = JSON.stringify(look) + view + frame + blink;
  let V = CACHE.get(key);
  if (!V) {
    V = render(look, view, frame, blink);
    if (!lookReady(look)) return V;   // rendu incomplet (images en cours de chargement) : pas mis en cache
    CACHE.set(key, V);
    if (CACHE.size > 24) CACHE.delete(CACHE.keys().next().value);
  }
  return V;
}

// Dessine le personnage en pied dans un canvas, agrandi `scale` fois (pixels nets).
export function drawAvatar(canvas, look, scale = 4, frame = 0, blink = 0) { blit(canvas, cached(look, "body", frame, blink), scale); }
// Dessine le portrait (buste dans son cadre).
export function drawPortrait(canvas, look, scale = 4, frame = 0, blink = 0) { blit(canvas, cached(look, "portrait", frame, blink), scale); }
export { loadAvatarAssets, assetsReady } from "./perso-assets.js";
import { BASE_KEYS, loaded, loadLayers } from "./perso-assets.js";
