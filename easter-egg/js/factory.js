// js/factory.js — logique d'« Usine Néon » (jeu d'automatisation façon Factorio).
// Aucun accès à la page : ui-factory.js dessine la carte et envoie les actions du joueur.
//
// Principe : des foreuses extraient le minerai, des tapis roulants le transportent, des bras le prennent et
// le posent dans des fours (minerai → plaques) puis dans des assembleurs (plaques → engrenages, circuits…).
// Tout ce qui arrive au QG rejoint ton stock. Avec les « données » (packs de recherche) on débloque de nouvelles
// machines, jusqu'à l'objectif : livrer 100 implants neuraux au QG.
//
// La simulation avance par pas fixes de 1/20 s. Les bâtiments sont rangés dans une grille (une case = un index)
// pour retrouver en un coup « qu'y a-t-il devant ce bras ? ».

export const MW = 96;           // largeur de la carte (cases)
export const MH = 64;
export const STEP = 1 / 20;
export const GOAL = 100;        // implants à livrer pour gagner

export const DX = [1, 0, -1, 0];  // directions : 0 droite, 1 bas, 2 gauche, 3 haut
export const DY = [0, 1, 0, -1];

/* ---------- Objets ---------- */

export const ITEMS = {
  ore_fe: { name: "Minerai de fer", color: "#8aa0c8" },
  ore_cu: { name: "Minerai de cuivre", color: "#e0884a" },
  ore_si: { name: "Sable de silicium", color: "#d8cfa0" },
  plate_fe: { name: "Plaque de fer", color: "#b8c4d8" },
  plate_cu: { name: "Plaque de cuivre", color: "#ff9a52" },
  wafer: { name: "Galette de silicium", color: "#3a5aa8" },
  gear: { name: "Engrenage", color: "#9aa4b4" },
  wire: { name: "Fil de cuivre", color: "#ffb070" },
  circuit: { name: "Circuit", color: "#3ccf6e" },
  chip: { name: "Puce", color: "#20242e" },
  cpu: { name: "Processeur", color: "#2a6dff" },
  sci_a: { name: "Données A", color: "#ff2a6d" },
  sci_b: { name: "Données B", color: "#5dffb0" },
  implant: { name: "Implant neural", color: "#ff5cc8" },
  // bâtiments (ils se rangent aussi dans le stock)
  belt: { name: "Tapis roulant", color: "#fcee0a", building: true },
  belt2: { name: "Tapis rapide", color: "#ff7a3d", building: true },
  inserter: { name: "Bras", color: "#fcee0a", building: true },
  inserter2: { name: "Bras rapide", color: "#00f0ff", building: true },
  drill: { name: "Foreuse", color: "#c0a060", building: true },
  drill2: { name: "Foreuse rapide", color: "#ff7a3d", building: true },
  furnace: { name: "Four", color: "#ff7a3d", building: true },
  assembler: { name: "Assembleur", color: "#00f0ff", building: true },
  chest: { name: "Coffre", color: "#a07850", building: true },
  // --- extension Krastorio 2 ---
  ore_rm: { name: "Métaux rares", color: "#b06aff" },
  ore_im: { name: "Imersite brute", color: "#ff3ad8" },
  steel: { name: "Acier", color: "#7a8aa0" },
  plate_rm: { name: "Plaque de métaux rares", color: "#c89aff" },
  imersite: { name: "Cristal d'imersite", color: "#ff6ae8" },
  adv: { name: "Électronique avancée", color: "#d02aff" },
  sci_c: { name: "Données C", color: "#2a8cff" },
  furnace2: { name: "Fonderie", color: "#b06aff", building: true },
  assembler2: { name: "Assembleur avancé", color: "#d02aff", building: true },
  belt3: { name: "Tapis express", color: "#00f0ff", building: true },
  // --- extension Space Exploration ---
  fuel: { name: "Carburant de fusée", color: "#ff9a3c" },
  rocket_part: { name: "Pièce de fusée", color: "#d8dce8" },
  satellite: { name: "Satellite", color: "#00f0ff" },
  capsule: { name: "Capsule cargo", color: "#fcee0a" },
  sci_s: { name: "Données spatiales", color: "#ffffff" },
  vulcanite: { name: "Vulcanite", color: "#ff4a2a" },
  cryonite: { name: "Cryonite", color: "#7af0ff" },
  iridium: { name: "Iridium", color: "#e0e8ff" },
  naquium: { name: "Naquium", color: "#5a2aff" },
  hull: { name: "Coque en iridium", color: "#a8b4d0" },
  thruster: { name: "Propulseur thermique", color: "#ff7a3d" },
  core: { name: "Noyau de naquium", color: "#7a4aff" },
  ship: { name: "Vaisseau à distorsion", color: "#ff2a6d" },
  silo: { name: "Silo à fusée", color: "#e0e8ff", building: true },
};

// fours : ce que donne chaque minerai
export const SMELT = { ore_fe: "plate_fe", ore_cu: "plate_cu", ore_si: "wafer", plate_fe: "steel", ore_rm: "plate_rm", ore_im: "imersite" };
export const SMELT_N = { plate_fe: 5 };                // 5 plaques de fer → 1 acier
const SMELT_TECH = { plate_fe: "k2_metal", ore_rm: "k2_metal", ore_im: "k2_metal" };
const SMELT_SLOW = { plate_fe: 2, ore_rm: 1.5, ore_im: 1.5 };
const SMELT_TIME = 1.6;
export const canSmelt = (f, item) => !!SMELT[item] && (!SMELT_TECH[item] || f.techs.has(SMELT_TECH[item]));
export const smeltTime = (item) => SMELT_TIME * (SMELT_SLOW[item] || 1);

export const RECIPES = {
  gear:      { in: { plate_fe: 2 }, out: { gear: 1 }, time: 0.5 },
  wire:      { in: { plate_cu: 1 }, out: { wire: 2 }, time: 0.5 },
  circuit:   { in: { plate_fe: 1, wire: 3 }, out: { circuit: 1 }, time: 0.5 },
  sci_a:     { in: { gear: 1, plate_cu: 1 }, out: { sci_a: 1 }, time: 5 },
  chip:      { in: { wafer: 1, wire: 2 }, out: { chip: 1 }, time: 1, tech: "electro" },
  sci_b:     { in: { circuit: 1, gear: 1 }, out: { sci_b: 1 }, time: 6, tech: "electro" },
  cpu:       { in: { circuit: 2, chip: 1 }, out: { cpu: 1 }, time: 5, tech: "electro" },
  implant:   { in: { cpu: 2, gear: 4, plate_cu: 2 }, out: { implant: 1 }, time: 10, tech: "neuro" },
  // bâtiments
  belt:      { in: { gear: 1, plate_fe: 1 }, out: { belt: 2 }, time: 0.5 },
  inserter:  { in: { circuit: 1, gear: 1, plate_fe: 1 }, out: { inserter: 1 }, time: 0.5 },
  drill:     { in: { gear: 3, circuit: 2, plate_fe: 6 }, out: { drill: 1 }, time: 2 },
  furnace:   { in: { plate_fe: 8 }, out: { furnace: 1 }, time: 0.5 },
  chest:     { in: { plate_fe: 4 }, out: { chest: 1 }, time: 0.5 },
  assembler: { in: { gear: 5, circuit: 3, plate_fe: 9 }, out: { assembler: 1 }, time: 0.5, tech: "auto" },
  belt2:     { in: { belt: 1, gear: 3 }, out: { belt2: 1 }, time: 0.5, tech: "logi" },
  inserter2: { in: { inserter: 1, circuit: 2 }, out: { inserter2: 1 }, time: 0.5, tech: "logi" },
  drill2:    { in: { drill: 1, circuit: 5, gear: 5 }, out: { drill2: 1 }, time: 2, tech: "mines" },
  // Krastorio 2
  adv:       { in: { cpu: 1, plate_rm: 2, imersite: 1 }, out: { adv: 1 }, time: 4, tech: "k2_elec" },
  sci_c:     { in: { adv: 1, steel: 1 }, out: { sci_c: 1 }, time: 8, tech: "k2_elec" },
  furnace2:  { in: { furnace: 1, steel: 6, plate_rm: 4 }, out: { furnace2: 1 }, time: 1, tech: "k2_metal" },
  belt3:     { in: { belt2: 1, steel: 1, plate_rm: 1 }, out: { belt3: 1 }, time: 0.5, tech: "k2_metal" },
  assembler2:{ in: { assembler: 1, adv: 3, steel: 6 }, out: { assembler2: 1 }, time: 1, tech: "k2_elec" },
  // Space Exploration
  fuel:      { in: { imersite: 1, plate_rm: 1 }, out: { fuel: 2 }, time: 2, tech: "se_rocket" },
  rocket_part:{ in: { steel: 2, adv: 1, fuel: 2 }, out: { rocket_part: 1 }, time: 3, tech: "se_rocket" },
  satellite: { in: { steel: 10, adv: 5, cpu: 5 }, out: { satellite: 1 }, time: 10, tech: "se_rocket" },
  silo:      { in: { steel: 100, adv: 40, cpu: 20 }, out: { silo: 1 }, time: 5, tech: "se_rocket" },
  capsule:   { in: { steel: 6, adv: 2, plate_rm: 4 }, out: { capsule: 1 }, time: 5, tech: "se_astro" },
  hull:      { in: { iridium: 2, steel: 4 }, out: { hull: 1 }, time: 4, tech: "se_astro" },
  thruster:  { in: { vulcanite: 3, cryonite: 3, adv: 2 }, out: { thruster: 1 }, time: 6, tech: "se_astro" },
  core:      { in: { naquium: 5, cpu: 4, imersite: 4 }, out: { core: 1 }, time: 10, tech: "se_deep" },
  ship:      { in: { hull: 20, thruster: 10, core: 5 }, out: { ship: 1 }, time: 30, tech: "se_deep" },
};
export const MACHINE_RECIPES = ["gear", "wire", "circuit", "sci_a", "chip", "sci_b", "cpu", "implant",
  "adv", "sci_c", "fuel", "rocket_part", "satellite", "capsule", "hull", "thruster", "core", "ship"];

export const TECHS = [
  { id: "auto", name: "Automatisation", cost: { sci_a: 10 }, req: [], text: "Débloque l'assembleur." },
  { id: "logi", name: "Logistique", cost: { sci_a: 25 }, req: ["auto"], text: "Tapis rapides (×2) et bras rapides (×2)." },
  { id: "electro", name: "Électronique", cost: { sci_a: 40 }, req: ["auto"], text: "Puces de silicium, processeurs et données B." },
  { id: "mines", name: "Forage avancé", cost: { sci_a: 40, sci_b: 25 }, req: ["electro"], text: "Foreuse rapide (×2.5)." },
  { id: "neuro", name: "Neurotechnologie", cost: { sci_a: 80, sci_b: 80 }, req: ["electro"], text: "Implant neural : l'objectif final." },
  // extension Krastorio 2
  { id: "k2_metal", name: "Métallurgie avancée (K2)", cost: { sci_a: 120, sci_b: 80 }, req: ["neuro"], mod: "K2",
    text: "Acier (5 plaques de fer au four), métaux rares et imersite des filons lointains, fonderie (×2) et tapis express." },
  { id: "k2_elec", name: "Électronique avancée (K2)", cost: { sci_a: 100, sci_b: 120 }, req: ["k2_metal"], mod: "K2",
    text: "Électronique avancée, données C et assembleur avancé (×2)." },
  // extension Space Exploration
  { id: "se_rocket", name: "Fuséologie (SE)", cost: { sci_b: 150, sci_c: 60 }, req: ["k2_elec"], mod: "SE",
    text: "Silo à fusée, pièces de fusée, carburant et satellite. Un satellite en orbite renvoie des données spatiales." },
  { id: "se_astro", name: "Astronomie (SE)", cost: { sci_c: 100, sci_s: 60 }, req: ["se_rocket"], mod: "SE",
    text: "Capsules cargo vers Vulcanis, Frigus et la ceinture d'astéroïdes : vulcanite, cryonite, iridium. Coques et propulseurs." },
  { id: "se_deep", name: "Espace profond (SE)", cost: { sci_c: 150, sci_s: 150 }, req: ["se_astro"], mod: "SE",
    text: "Expéditions vers le nuage de naquium, noyaux de naquium et vaisseau à distorsion : l'objectif ultime." },
];

// Destinations du silo (Space Exploration) : chaque lancement emporte une charge utile et rapporte un butin.
export const ROCKET_PARTS = 10;
export const LAUNCH_TIME = 6;
export const DESTS = [
  { id: "orbit", name: "Orbite basse", payload: "satellite", loot: { sci_s: 60 }, tech: "se_rocket", text: "Le satellite renvoie 60 données spatiales." },
  { id: "vulcan", name: "Vulcanis (planète volcanique)", payload: "capsule", loot: { vulcanite: 60 }, tech: "se_astro", text: "La capsule revient chargée de 60 vulcanite." },
  { id: "cryo", name: "Frigus (lune glacée)", payload: "capsule", loot: { cryonite: 60 }, tech: "se_astro", text: "60 cryonite." },
  { id: "belt", name: "Ceinture d'astéroïdes", payload: "capsule", loot: { iridium: 50, sci_s: 20 }, tech: "se_astro", text: "50 iridium et 20 données spatiales." },
  { id: "naq", name: "Nuage de naquium", payload: "capsule", loot: { naquium: 25 }, tech: "se_deep", text: "25 naquium, le métal de l'espace profond." },
  { id: "star", name: "Étoile lointaine", payload: "ship", loot: {}, tech: "se_deep", final: true, text: "Le vaisseau à distorsion part pour de bon : fin de l'extension." },
];
export const destById = (id) => DESTS.find((d) => d.id === id) || DESTS[0];
export const destOpen = (f, d) => f.techs.has(d.tech);

/* ---------- Bâtiments ---------- */

export const BUILD = {
  belt:      { kind: "belt", size: 1, speed: 1.9 },
  belt2:     { kind: "belt", size: 1, speed: 3.8 },
  inserter:  { kind: "inserter", size: 1, period: 0.9 },
  inserter2: { kind: "inserter", size: 1, period: 0.4 },
  drill:     { kind: "drill", size: 2, period: 2.0 },
  drill2:    { kind: "drill", size: 2, period: 0.8 },
  furnace:   { kind: "furnace", size: 2, speed: 1 },
  furnace2:  { kind: "furnace", size: 2, speed: 2 },
  assembler: { kind: "assembler", size: 3, speed: 1 },
  assembler2:{ kind: "assembler", size: 3, speed: 2 },
  belt3:     { kind: "belt", size: 1, speed: 5.7 },
  silo:      { kind: "silo", size: 4 },
  chest:     { kind: "chest", size: 1 },
  hq:        { kind: "hq", size: 4 },
};
export const PLACEABLE = ["belt", "belt2", "inserter", "inserter2", "drill", "drill2", "furnace", "assembler", "chest", "belt3", "furnace2", "assembler2", "silo"];
const BELT_GAP = 0.26;          // écart minimal entre deux objets sur un tapis
const BELT_MAX = 4;
const MACHINE_OUT_MAX = 50;
const CHEST_MAX = 400;

/* ---------- Carte ---------- */

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const ORES = [null, "ore_fe", "ore_cu", "ore_si", "ore_rm", "ore_im"];

function genOres(seed) {
  const r = rng(seed);
  const ore = new Uint8Array(MW * MH);
  const cx = MW / 2, cy = MH / 2;
  const blob = (type, x, y, rad) => {
    const bumps = Array.from({ length: 6 }, () => [r() * Math.PI * 2, 0.25 + r() * 0.35]);
    for (let yy = Math.floor(y - rad * 1.5); yy <= y + rad * 1.5; yy++) for (let xx = Math.floor(x - rad * 1.5); xx <= x + rad * 1.5; xx++) {
      if (xx < 1 || yy < 1 || xx >= MW - 1 || yy >= MH - 1) continue;
      const a = Math.atan2(yy - y, xx - x);
      let rr = rad;
      for (const [ph, amp] of bumps) rr += Math.sin(a * 3 + ph) * amp * rad * 0.3;
      if (Math.hypot(xx - x, yy - y) < rr) ore[yy * MW + xx] = type;
    }
  };
  blob(1, cx - 13, cy - 5, 5.5);
  blob(2, cx + 12, cy - 7, 4.8);
  blob(3, cx + 5, cy + 13, 4.2);
  blob(1, cx - 30 + r() * 6, cy + 16, 6);
  blob(2, cx - 24, cy - 22 + r() * 4, 5.5);
  blob(3, cx + 32, cy + 10, 5);
  blob(1, cx + 30, cy - 20, 5);
  // le QG est au centre, sans minerai dessous
  for (let y = cy - 4; y < cy + 4; y++) for (let x = cx - 4; x < cx + 4; x++) ore[y * MW + x] = 0;
  // filons lointains de l'extension Krastorio 2 (générés à part : les anciennes cartes ne changent pas,
  // ils ne recouvrent que des cases vides)
  const r2 = rng(seed ^ 0x6b32);
  const extra = new Uint8Array(MW * MH);
  const blob2 = (type, x, y, rad) => {
    for (let yy = Math.floor(y - rad * 1.4); yy <= y + rad * 1.4; yy++) for (let xx = Math.floor(x - rad * 1.4); xx <= x + rad * 1.4; xx++) {
      if (xx < 1 || yy < 1 || xx >= MW - 1 || yy >= MH - 1) continue;
      const a = Math.atan2(yy - y, xx - x);
      if (Math.hypot(xx - x, yy - y) < rad * (1 + Math.sin(a * 3 + r2() * 0.2 + type) * 0.18)) extra[yy * MW + xx] = type;
    }
  };
  blob2(4, 8, 30 + r2() * 4, 4.5);
  blob2(4, 62, 57, 4);
  blob2(5, 88, 30 + r2() * 4, 4.2);
  blob2(5, 36, 57, 3.8);
  for (let i = 0; i < MW * MH; i++) if (extra[i] && !ore[i]) ore[i] = extra[i];
  return ore;
}

/* ---------- Partie ---------- */

export function newFactory(seed = Math.floor(Math.random() * 1e9)) {
  const f = {
    seed, ore: genOres(seed), grid: new Int32Array(MW * MH).fill(-1), ents: new Map(), nextId: 1,
    inv: { plate_fe: 60, plate_cu: 30, gear: 10, circuit: 10, belt: 40, inserter: 10, drill: 4, furnace: 4, chest: 2 },
    techs: new Set(), queue: [], delivered: 0, t: 0, stats: { made: {}, mined: 0 }, won: false, events: [],
    launches: {}, spaceWon: false,
  };
  place(f, "hq", MW / 2 - 2, MH / 2 - 2, 0, true);
  return f;
}

export const unlocked = (f, type) => {
  const R = RECIPES[type];
  return !R || !R.tech || f.techs.has(R.tech);
};

const at = (f, x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? null : f.ents.get(f.grid[y * MW + x]) || null);
export const entityAt = at;

function footprintFree(f, x, y, s) {
  if (x < 0 || y < 0 || x + s > MW || y + s > MH) return false;
  for (let yy = y; yy < y + s; yy++) for (let xx = x; xx < x + s; xx++) if (f.grid[yy * MW + xx] !== -1) return false;
  return true;
}

export function canPlace(f, type, x, y) {
  const B = BUILD[type];
  if (!B || !footprintFree(f, x, y, B.size)) return false;
  if (B.kind === "drill") {
    let n = 0;
    for (let yy = y; yy < y + B.size; yy++) for (let xx = x; xx < x + B.size; xx++) if (f.ore[yy * MW + xx]) n++;
    if (!n) return false;
  }
  return true;
}

function newEntity(f, type, x, y, dir) {
  const B = BUILD[type];
  const e = { id: f.nextId++, type, kind: B.kind, x, y, size: B.size, dir, t: 0 };
  if (B.kind === "belt") e.items = [];
  if (B.kind === "inserter") { e.hold = null; e.anim = 0; }
  if (B.kind === "drill") { e.buf = null; e.oreType = drillOre(f, x, y, B.size); }
  if (B.kind === "furnace") { e.inItem = null; e.inN = 0; e.outItem = null; e.outN = 0; e.prog = 0; }
  if (B.kind === "assembler") { e.recipe = null; e.inv = {}; e.outN = 0; e.prog = 0; }
  if (B.kind === "chest") e.inv = {};
  if (B.kind === "silo") { e.parts = 0; e.payload = null; e.dest = "orbit"; e.launchT = 0; }
  return e;
}

function drillOre(f, x, y, s) {
  const count = {};
  for (let yy = y; yy < y + s; yy++) for (let xx = x; xx < x + s; xx++) { const o = f.ore[yy * MW + xx]; if (o) count[o] = (count[o] || 0) + 1; }
  let best = 0, type = null;
  for (const [k, v] of Object.entries(count)) if (v > best) { best = v; type = ORES[k]; }
  return type;
}

export function place(f, type, x, y, dir, free = false) {
  if (!free) {
    if (!(f.inv[type] > 0) || !canPlace(f, type, x, y)) return null;
    f.inv[type]--;
  }
  const e = newEntity(f, type, x, y, dir);
  f.ents.set(e.id, e);
  for (let yy = y; yy < y + e.size; yy++) for (let xx = x; xx < x + e.size; xx++) f.grid[yy * MW + xx] = e.id;
  return e;
}

const give = (f, item, n = 1) => { if (n > 0) f.inv[item] = (f.inv[item] || 0) + n; };

// rend au stock le bâtiment et tout ce qu'il contient
export function removeAt(f, x, y) {
  const e = at(f, x, y);
  if (!e || e.kind === "hq") return false;
  collect(f, e);
  if (e.kind === "belt") for (const it of e.items) give(f, it.item);
  if (e.kind === "inserter" && e.hold) give(f, e.hold);
  if (e.kind === "furnace" && e.inItem) give(f, e.inItem, e.inN);
  if (e.kind === "assembler") for (const [k, v] of Object.entries(e.inv)) give(f, k, v);
  if (e.kind === "silo") { give(f, "rocket_part", e.parts); if (e.payload) give(f, e.payload); }
  give(f, e.type);
  for (let yy = e.y; yy < e.y + e.size; yy++) for (let xx = e.x; xx < e.x + e.size; xx++) f.grid[yy * MW + xx] = -1;
  f.ents.delete(e.id);
  return true;
}

export function rotateAt(f, x, y) {
  const e = at(f, x, y);
  if (!e || e.kind === "hq" || e.kind === "chest" || e.kind === "silo") return false;
  e.dir = (e.dir + 1) % 4;
  return true;
}

// ramasser ce qu'une machine a produit
export function collect(f, e) {
  if (e.kind === "furnace" && e.outN) { give(f, e.outItem, e.outN); e.outN = 0; e.outItem = null; }
  if (e.kind === "assembler" && e.outN) { give(f, Object.keys(RECIPES[e.recipe].out)[0], e.outN); e.outN = 0; }
  if (e.kind === "chest") { for (const [k, v] of Object.entries(e.inv)) give(f, k, v); e.inv = {}; }
  if (e.kind === "drill" && e.buf) { give(f, e.buf); e.buf = null; }
}

export function setRecipe(f, e, id) {
  if (e.kind !== "assembler" || (id && (!RECIPES[id] || !MACHINE_RECIPES.includes(id) || !unlocked(f, id)))) return false;
  collect(f, e);
  for (const [k, v] of Object.entries(e.inv)) give(f, k, v);
  e.inv = {}; e.recipe = id; e.prog = 0;
  return true;
}

/* ---------- Silo à fusée (Space Exploration) ---------- */

export function setDest(f, e, id) {
  const d = DESTS.find((x) => x.id === id);
  if (e.kind !== "silo" || !d || !destOpen(f, d) || e.launchT > 0) return false;
  if (e.payload && e.payload !== d.payload) { give(f, e.payload); e.payload = null; }
  e.dest = id;
  return true;
}

// charger le silo à la main depuis le stock
export function loadSilo(f, e) {
  if (e.kind !== "silo" || e.launchT > 0) return 0;
  let n = 0;
  const need = ROCKET_PARTS - e.parts;
  const take = Math.min(need, f.inv.rocket_part || 0);
  if (take > 0) { f.inv.rocket_part -= take; e.parts += take; n += take; }
  const pl = destById(e.dest).payload;
  if (!e.payload && f.inv[pl] > 0) { f.inv[pl]--; e.payload = pl; n++; }
  return n;
}

// piocher du minerai à la main
export function mineHand(f, x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return null;
  const o = ORES[f.ore[y * MW + x]];
  if (!o || f.grid[y * MW + x] !== -1) return null;
  give(f, o);
  f.stats.mined++;
  return o;
}

/* ---------- Fabrication à la main (file d'attente) ---------- */

export function canCraft(f, id, n = 1) {
  const R = RECIPES[id];
  if (!R || !unlocked(f, id)) return false;
  return Object.entries(R.in).every(([k, v]) => (f.inv[k] || 0) >= v * n);
}

export function craft(f, id, n = 1) {
  let done = 0;
  for (let i = 0; i < n; i++) {
    if (!canCraft(f, id)) break;
    for (const [k, v] of Object.entries(RECIPES[id].in)) f.inv[k] -= v;
    f.queue.push({ id, left: RECIPES[id].time });
    done++;
  }
  return done;
}

export function cancelQueue(f) {
  for (const q of f.queue) for (const [k, v] of Object.entries(RECIPES[q.id].in)) give(f, k, v);
  f.queue = [];
}

/* ---------- Recherche ---------- */

export function canResearch(f, id) {
  const T = TECHS.find((t) => t.id === id);
  if (!T || f.techs.has(id) || !T.req.every((r) => f.techs.has(r))) return false;
  return Object.entries(T.cost).every(([k, v]) => (f.inv[k] || 0) >= v);
}
export function research(f, id) {
  if (!canResearch(f, id)) return false;
  const T = TECHS.find((t) => t.id === id);
  for (const [k, v] of Object.entries(T.cost)) f.inv[k] -= v;
  f.techs.add(id);
  f.events.push({ type: "tech", id });
  return true;
}

/* ---------- Échanges d'objets entre bâtiments ---------- */

function accepts(f, e, item) {
  switch (e.kind) {
    case "belt": return e.items.length < BELT_MAX && (!e.items.length || e.items[e.items.length - 1].pos >= BELT_GAP + 0.25);
    case "furnace": return canSmelt(f, item) && (!e.inItem || e.inItem === item) && e.inN < 20 + (SMELT_N[item] || 1);
    case "silo":
      if (e.launchT > 0) return false;
      if (item === "rocket_part") return e.parts < ROCKET_PARTS;
      return !e.payload && item === destById(e.dest).payload;
    case "assembler": {
      if (!e.recipe) return false;
      const need = RECIPES[e.recipe].in[item];
      return !!need && (e.inv[item] || 0) < need * 3;
    }
    case "chest": return Object.values(e.inv).reduce((a, b) => a + b, 0) < CHEST_MAX;
    case "hq": return true;
    default: return false;
  }
}

function insert(f, e, item) {
  switch (e.kind) {
    case "belt": e.items.push({ item, pos: 0.25 }); break;
    case "furnace": e.inItem = item; e.inN++; break;
    case "assembler": e.inv[item] = (e.inv[item] || 0) + 1; break;
    case "chest": e.inv[item] = (e.inv[item] || 0) + 1; break;
    case "silo": if (item === "rocket_part") e.parts++; else e.payload = item; break;
    case "hq":
      give(f, item);
      if (item === "implant") {
        f.delivered++;
        if (f.delivered >= GOAL && !f.won) { f.won = true; f.events.push({ type: "win" }); }
      }
      f.events.push({ type: "deliver", item });
      break;
  }
}

// ce qu'une source peut donner (et qui intéresse la cible)
function takeFrom(f, src, target) {
  switch (src.kind) {
    case "belt": {
      for (let i = 0; i < src.items.length; i++) if (accepts(f, target, src.items[i].item)) return src.items.splice(i, 1)[0].item;
      return null;
    }
    case "furnace":
      if (src.outN > 0 && accepts(f, target, src.outItem)) { src.outN--; const it = src.outItem; if (!src.outN) src.outItem = null; return it; }
      return null;
    case "assembler": {
      if (src.outN > 0) { const it = Object.keys(RECIPES[src.recipe].out)[0]; if (accepts(f, target, it)) { src.outN--; return it; } }
      return null;
    }
    case "chest":
      for (const [k, v] of Object.entries(src.inv)) if (v > 0 && accepts(f, target, k)) { src.inv[k]--; if (!src.inv[k]) delete src.inv[k]; return k; }
      return null;
    default: return null;
  }
}

// case de sortie d'une foreuse : devant elle, côté gauche quand on regarde dans sa direction
export function drillOut(e) {
  const s = e.size;
  return [[e.x + s, e.y], [e.x + s - 1, e.y + s], [e.x - 1, e.y + s - 1], [e.x, e.y - 1]][e.dir];
}

/* ---------- Mise à jour ---------- */

export function update(f, dt = STEP) {
  f.t += dt;

  // fabrication à la main
  if (f.queue.length) {
    const q = f.queue[0];
    q.left -= dt;
    if (q.left <= 0) {
      f.queue.shift();
      for (const [k, v] of Object.entries(RECIPES[q.id].out)) give(f, k, v);
      f.events.push({ type: "crafted", id: q.id });
    }
  }

  for (const e of f.ents.values()) {
    switch (e.kind) {
      case "drill": {
        if (!e.oreType) break;
        if (!e.buf) {
          e.t += dt;
          if (e.t >= BUILD[e.type].period) { e.t = 0; e.buf = e.oreType; f.stats.mined++; }
        }
        if (e.buf) {
          const [ox, oy] = drillOut(e);
          const tgt = at(f, ox, oy);
          if (tgt && tgt !== e && accepts(f, tgt, e.buf)) { insert(f, tgt, e.buf); e.buf = null; }
        }
        break;
      }
      case "furnace": {
        const need = SMELT_N[e.inItem] || 1;
        if (e.inN >= need && canSmelt(f, e.inItem) && (!e.outItem || e.outItem === SMELT[e.inItem]) && e.outN < MACHINE_OUT_MAX) {
          e.prog += (dt * BUILD[e.type].speed) / smeltTime(e.inItem);
          e.on = true;
          if (e.prog >= 1) {
            e.prog = 0; e.inN -= need; e.outItem = SMELT[e.inItem]; e.outN++;
            f.stats.made[e.outItem] = (f.stats.made[e.outItem] || 0) + 1;
            if (!e.inN) e.inItem = null;
          }
        } else e.on = false;
        break;
      }
      case "assembler": {
        const R = e.recipe && RECIPES[e.recipe];
        if (R && e.outN < MACHINE_OUT_MAX && Object.entries(R.in).every(([k, v]) => (e.inv[k] || 0) >= v)) {
          e.prog += (dt * BUILD[e.type].speed) / R.time;
          e.on = true;
          if (e.prog >= 1) {
            e.prog = 0;
            for (const [k, v] of Object.entries(R.in)) e.inv[k] -= v;
            const [outItem, outN] = Object.entries(R.out)[0];
            e.outN += outN;
            f.stats.made[outItem] = (f.stats.made[outItem] || 0) + outN;
          }
        } else e.on = false;
        break;
      }
      case "silo": {
        if (e.launchT > 0) {
          e.launchT -= dt;
          if (e.launchT <= 0) {
            e.launchT = 0;
            const d = destById(e.dest);
            e.parts = 0; e.payload = null;
            for (const [k, v] of Object.entries(d.loot)) give(f, k, v);
            f.launches[d.id] = (f.launches[d.id] || 0) + 1;
            if (d.final && !f.spaceWon) { f.spaceWon = true; f.events.push({ type: "spacewin" }); }
            f.events.push({ type: "launch", dest: d.id });
          }
        } else if (e.parts >= ROCKET_PARTS && e.payload && e.payload === destById(e.dest).payload && destOpen(f, destById(e.dest))) {
          e.launchT = LAUNCH_TIME;
          f.events.push({ type: "liftoff", dest: e.dest });
        }
        break;
      }
      case "inserter": {
        e.anim = Math.max(0, e.anim - dt / BUILD[e.type].period);
        e.t += dt;
        if (e.t < BUILD[e.type].period) break;
        const src = at(f, e.x - DX[e.dir], e.y - DY[e.dir]);
        const dst = at(f, e.x + DX[e.dir], e.y + DY[e.dir]);
        if (!dst) break;
        if (!e.hold && src && src !== dst) e.hold = takeFrom(f, src, dst);
        if (e.hold && accepts(f, dst, e.hold)) { insert(f, dst, e.hold); e.hold = null; e.t = 0; e.anim = 1; }
        break;
      }
    }
  }

  // tapis : on avance chaque objet, le premier passe au bâtiment suivant
  for (const e of f.ents.values()) {
    if (e.kind !== "belt" || !e.items.length) continue;
    const v = BUILD[e.type].speed * dt;
    e.items.sort((a, b) => b.pos - a.pos);
    for (let i = 0; i < e.items.length; i++) {
      const it = e.items[i];
      const limit = i === 0 ? 1 : e.items[i - 1].pos - BELT_GAP;
      it.pos = Math.min(limit, it.pos + v);
    }
    const head = e.items[0];
    if (head && head.pos >= 1) {
      const nx = at(f, e.x + DX[e.dir], e.y + DY[e.dir]);
      if (nx && nx.kind === "belt") {
        if (nx.items.length < BELT_MAX && (!nx.items.length || Math.min(...nx.items.map((o) => o.pos)) >= BELT_GAP)) {
          e.items.shift();
          nx.items.push({ item: head.item, pos: 0 });
        }
      } else if (nx && (nx.kind === "hq" || nx.kind === "chest") && accepts(f, nx, head.item)) {
        e.items.shift();
        insert(f, nx, head.item);
      }
    }
  }
  const ev = f.events;
  f.events = [];
  return ev;
}

/* ---------- Sauvegarde ---------- */

export function serialize(f) {
  const ents = [];
  for (const e of f.ents.values()) {
    if (e.kind === "hq") continue;
    let extra = null;
    if (e.kind === "belt" && e.items.length) extra = e.items.map((i) => i.item);
    else if (e.kind === "furnace") extra = [e.inItem, e.inN, e.outItem, e.outN];
    else if (e.kind === "assembler") extra = [e.recipe, e.inv, e.outN];
    else if (e.kind === "chest" && Object.keys(e.inv).length) extra = e.inv;
    else if (e.kind === "silo") extra = [e.parts, e.payload, e.dest];
    ents.push(extra ? [e.type, e.x, e.y, e.dir, extra] : [e.type, e.x, e.y, e.dir]);
  }
  return { seed: f.seed, ents, inv: f.inv, techs: [...f.techs], delivered: f.delivered, t: Math.round(f.t), stats: f.stats, won: f.won, queue: f.queue.map((q) => q.id), launches: f.launches, spaceWon: f.spaceWon };
}

const cleanInv = (o) => {
  const out = {};
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) if (ITEMS[k] && Number(v) > 0) out[k] = Math.floor(Number(v));
  return out;
};

export function loadFactory(s) {
  const f = newFactory(Number(s.seed) >>> 0);
  f.inv = cleanInv(s.inv);
  for (const t of s.techs || []) if (TECHS.some((x) => x.id === t)) f.techs.add(t);
  f.delivered = Math.max(0, Math.floor(Number(s.delivered) || 0));
  f.t = Math.max(0, Number(s.t) || 0);
  f.won = !!s.won;
  f.spaceWon = !!s.spaceWon;
  if (s.launches && typeof s.launches === "object") for (const d of DESTS) if (Number(s.launches[d.id]) > 0) f.launches[d.id] = Math.floor(Number(s.launches[d.id]));
  if (s.stats && typeof s.stats === "object") { f.stats.mined = Math.max(0, Math.floor(s.stats.mined) || 0); f.stats.made = cleanInv(s.stats.made); }
  for (const id of s.queue || []) if (RECIPES[id]) f.queue.push({ id, left: RECIPES[id].time });
  for (const row of s.ents || []) {
    if (!Array.isArray(row)) continue;
    const [type, x, y, dir, extra] = row;
    if (!PLACEABLE.includes(type) || !canPlace(f, type, x | 0, y | 0)) continue;
    const e = place(f, type, x | 0, y | 0, ((dir | 0) % 4 + 4) % 4, true);
    if (!extra) continue;
    if (e.kind === "belt" && Array.isArray(extra)) extra.slice(0, BELT_MAX).forEach((it, i) => { if (ITEMS[it]) e.items.push({ item: it, pos: 1 - i * BELT_GAP }); });
    if (e.kind === "furnace" && Array.isArray(extra)) {
      if (SMELT[extra[0]]) { e.inItem = extra[0]; e.inN = Math.min(20, Math.max(0, extra[1] | 0)); }
      if (ITEMS[extra[2]]) { e.outItem = extra[2]; e.outN = Math.min(MACHINE_OUT_MAX, Math.max(0, extra[3] | 0)); }
    }
    if (e.kind === "assembler" && Array.isArray(extra)) {
      if (MACHINE_RECIPES.includes(extra[0])) { e.recipe = extra[0]; e.inv = cleanInv(extra[1]); e.outN = Math.min(MACHINE_OUT_MAX, Math.max(0, extra[2] | 0)); }
    }
    if (e.kind === "chest") e.inv = cleanInv(extra);
    if (e.kind === "silo" && Array.isArray(extra)) {
      if (DESTS.some((d) => d.id === extra[2])) e.dest = extra[2];
      e.parts = Math.min(ROCKET_PARTS, Math.max(0, extra[0] | 0));
      if (extra[1] === destById(e.dest).payload) e.payload = extra[1];
    }
  }
  return f;
}

export function freshFactory() { return { save: null, wins: 0, best: 0, techsDone: 0, rewarded: [], sfx: true, spaceWins: 0, launches: 0 }; }
export function sanitizeFactory(raw) {
  const s = freshFactory();
  if (!raw || typeof raw !== "object") return s;
  s.wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
  s.best = Math.max(0, Math.floor(Number(raw.best) || 0));
  s.techsDone = Math.max(0, Math.floor(Number(raw.techsDone) || 0));
  s.rewarded = Array.isArray(raw.rewarded) ? raw.rewarded.filter((x) => TECHS.some((t) => t.id === x)) : [];
  s.sfx = raw.sfx !== false;
  s.spaceWins = Math.max(0, Math.floor(Number(raw.spaceWins) || 0));
  s.launches = Math.max(0, Math.floor(Number(raw.launches) || 0));
  if (raw.save && typeof raw.save === "object" && Array.isArray(raw.save.ents)) s.save = raw.save;
  return s;
}
