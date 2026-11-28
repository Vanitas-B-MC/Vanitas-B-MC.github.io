// js/garden.js — « Potager Néon » : défense de couloirs façon Plants vs. Zombies 2 (logique pure, aucun accès au DOM).
//
// Le terrain fait 5 lignes × 9 colonnes. Les plantes se posent sur les cases et coûtent des photons (l'énergie qui
// tombe du ciel ou que produisent les Héliofleurs). Les rôdeurs arrivent par la droite, vague après vague ; s'ils
// atteignent la maison, la faucheuse de la ligne les balaie une fois, puis c'est perdu.
// Le Nitro (équivalent du « plant food ») se ramasse sur les rôdeurs lumineux et déclenche le pouvoir d'une plante.
//
// Unités : x en cases (0 = bord gauche du terrain, 9 = bord droit), temps en secondes.

export const ROWS = 5;
export const COLS = 9;
export const SPAWN_X = 9.4;

/* =========================================================
   PLANTES
   kind : sun · shooter · wall · mine · bomb · chomp · melee · lobber · zap · torch · spikes · laser · fume · heal
========================================================= */

export const PLANTS = {
  heliofleur: { name: "Héliofleur", cost: 50, cd: 7.5, hp: 300, kind: "sun", rate: 24, amount: 25, first: 7, color: "#fcee0a",
    desc: "Produit 25 photons toutes les 24 s.", boost: "Libère 150 photons d'un coup." },
  pistil: { name: "Pistil laser", cost: 100, cd: 7.5, hp: 300, kind: "shooter", rate: 1.4, dmg: 20, proj: "pea", color: "#3ddc84",
    desc: "Tire droit devant lui (20 dégâts).", boost: "Rafale de 60 tirs." },
  noix: { name: "Noix blindée", cost: 50, cd: 20, hp: 4000, kind: "wall", color: "#c48a4a", startCd: true,
    desc: "Un mur très solide qui retient les rôdeurs.", boost: "Se couvre d'une plaque de 4000 PV." },
  mine: { name: "Tubercule-mine", cost: 25, cd: 20, hp: 300, kind: "mine", arm: 14, dmg: 1800, color: "#d9a05a", startCd: true,
    desc: "S'arme en 14 s, puis explose au contact (1800 dégâts).", boost: "S'arme immédiatement." },
  cerise: { name: "Grenade-cerise", cost: 150, cd: 35, hp: 300, kind: "bomb", dmg: 1800, color: "#ff2a6d", startCd: true,
    desc: "Explose aussitôt posée : 1800 dégâts sur 3 × 3 cases (drones compris).", boost: "—" },
  cryo: { name: "Pistil cryo", cost: 175, cd: 7.5, hp: 300, kind: "shooter", rate: 1.4, dmg: 20, proj: "ice", slow: 8, color: "#8ff0ff",
    desc: "Ses tirs ralentissent de moitié pendant 8 s.", boost: "Gèle tous les ennemis de sa ligne (10 s)." },
  double: { name: "Double pistil", cost: 200, cd: 7.5, hp: 300, kind: "shooter", rate: 1.4, dmg: 20, shots: 2, proj: "pea", color: "#2fb86a",
    desc: "Tire deux fois plus.", boost: "Rafale de 100 tirs." },
  machoire: { name: "Mâchoire-piège", cost: 150, cd: 7.5, hp: 300, kind: "chomp", range: 1.4, chew: 26, color: "#b06bff",
    desc: "Avale d'un coup le rôdeur juste devant, puis mâche 26 s. Les colosses et les boss ne prennent que 400 dégâts.", boost: "Avale jusqu'à 3 rôdeurs proches, sans mâcher." },
  poingchou: { name: "Poing-chou", cost: 150, cd: 7.5, hp: 300, kind: "melee", rate: 0.45, dmg: 30, color: "#9be36a",
    desc: "Frappe très vite au corps à corps, devant ET derrière lui.", boost: "Tornade de coups : 1500 dégâts autour." },
  catapulte: { name: "Catapulte à maïs", cost: 100, cd: 7.5, hp: 300, kind: "lobber", rate: 2.8, dmg: 20, proj: "kernel", stun: 0.25, color: "#f7d046",
    desc: "Tire en cloche (passe les boucliers, touche les drones). 1 fois sur 4 : gelée ambrée qui immobilise 4 s.", boost: "Immobilise tous les ennemis du terrain (6 s)." },
  tesla: { name: "Roseau tesla", cost: 50, cd: 7.5, hp: 300, kind: "zap", rate: 1.9, dmg: 20, chain: 3, color: "#6ab8ff",
    desc: "Un arc électrique qui touche 3 ennemis de sa ligne (drones compris).", boost: "10 éclairs de 200 sur tout le terrain." },
  souche: { name: "Souche plasma", cost: 175, cd: 7.5, hp: 400, kind: "torch", color: "#ff6a3d",
    desc: "Les tirs qui la traversent deviennent du plasma : ×2 dégâts et éclaboussures.", boost: "Lance 8 boules de plasma géantes." },
  ronces: { name: "Ronces d'acier", cost: 100, cd: 7.5, hp: 300, kind: "spikes", rate: 1, dmg: 20, color: "#8a8a9a",
    desc: "Les rôdeurs marchent dessus sans pouvoir la manger : 20 dégâts / s. Les colosses l'écrasent.", boost: "400 dégâts à toute la ligne." },
  heliodouble: { name: "Héliofleur jumelle", cost: 125, cd: 7.5, hp: 300, kind: "sun", rate: 24, amount: 50, first: 7, color: "#ffb03a",
    desc: "Produit 50 photons toutes les 24 s.", boost: "Libère 250 photons d'un coup." },
  prisme: { name: "Haricot-prisme", cost: 200, cd: 7.5, hp: 300, kind: "laser", rate: 2, dmg: 40, color: "#ff7ab8",
    desc: "Un laser qui traverse toute la ligne (40 dégâts à chacun, boucliers compris).", boost: "Laser géant : 900 dégâts à toute la ligne." },
  melon: { name: "Melon-mortier", cost: 300, cd: 7.5, hp: 300, kind: "lobber", rate: 2.8, dmg: 80, splash: true, proj: "melon", color: "#4ccf6a",
    desc: "Lance un melon (80) qui éclabousse les ennemis autour.", boost: "Pluie de 15 melons sur tout le terrain." },
  givremelon: { name: "Melon givré", cost: 450, cd: 7.5, hp: 300, kind: "lobber", rate: 2.8, dmg: 80, splash: true, slow: 10, proj: "frostmelon", color: "#8ad8ff",
    desc: "Comme le Melon-mortier, mais ralentit tout ce qu'il touche.", boost: "Pluie de 15 melons givrés sur tout le terrain." },
  champi: { name: "Champi-tempête", cost: 125, cd: 7.5, hp: 300, kind: "fume", rate: 1.5, dmg: 25, color: "#c47aff", premium: 8,
    desc: "Souffle des spores sur 4 cases (traverse les boucliers). Plante premium.", boost: "Nuage toxique : 600 dégâts sur 4 cases." },
  aloe: { name: "Aloé soigneur", cost: 75, cd: 10, hp: 300, kind: "heal", rate: 6, heal: 150, color: "#5fe0b0", premium: 6,
    desc: "Soigne la plante la plus abîmée autour de lui. Plante premium.", boost: "Soigne entièrement les plantes sur 3 × 3 cases." }
};
export const PLANT_IDS = Object.keys(PLANTS);
export const STARTER_PLANTS = ["heliofleur", "pistil"];

/* =========================================================
   ROGNES (ennemis)
   pts : coût dans le budget d'une vague
========================================================= */

export const ENEMIES = {
  rodeur:    { name: "Rôdeur", hp: 190, speed: 0.2, eat: 50, pts: 1, desc: "Le rôdeur de base. Lent, mais il ne s'arrête jamais." },
  meneur:    { name: "Meneur", hp: 190, speed: 0.3, eat: 50, pts: 1, desc: "Il brandit le drapeau des grosses vagues." },
  cone:      { name: "Rôdeur à cône", hp: 190, armor: 370, speed: 0.2, eat: 50, pts: 2, desc: "Un cône de chantier sur la tête : deux fois plus solide." },
  coureur:   { name: "Coureur", hp: 320, speed: 0.48, eat: 50, pts: 2, desc: "Il fonce. Très vite." },
  bidon:     { name: "Rôdeur à bidon", hp: 190, armor: 1100, speed: 0.2, eat: 50, pts: 4, desc: "Un bidon d'acier en guise de casque. Très résistant." },
  sauteur:   { name: "Sauteur", hp: 340, speed: 0.5, eat: 50, pts: 2, jump: true, desc: "Des jambes à ressorts : il saute par-dessus la première plante." },
  bouclier:  { name: "Porte-bouclier", hp: 190, shield: 1100, speed: 0.22, eat: 50, pts: 4, desc: "Son bouclier anti-émeute arrête les tirs droits. Les tirs en cloche passent au-dessus." },
  fouisseur: { name: "Fouisseur", hp: 300, armor: 100, speed: 0.5, eat: 50, pts: 3, dig: true, desc: "Creuse sous le terrain, ressort derrière tes plantes et les attaque par l'arrière." },
  colosse:   { name: "Colosse", hp: 3000, speed: 0.15, eat: 0, pts: 10, smash: true, big: true, desc: "Écrase une plante d'un coup de poteau. À mi-vie, il lance un diablotin loin devant." },
  diablotin: { name: "Diablotin", hp: 190, speed: 0.42, eat: 50, pts: 1, desc: "Petit, rapide, lancé par les colosses." },
  soigneur:  { name: "Soigneur", hp: 400, speed: 0.2, eat: 50, pts: 3, healer: true, desc: "Répare les rôdeurs autour de lui." },
  kamikaze:  { name: "Bombe-sur-pattes", hp: 300, speed: 0.3, eat: 0, pts: 3, kamikaze: true, desc: "Explose sur la première plante qu'il touche." },
  hacker:    { name: "Hacker", hp: 300, armor: 200, speed: 0.22, eat: 50, pts: 3, hack: true, desc: "Désactive la plante qu'il attaque pendant 8 s." },
  drone:     { name: "Drone", hp: 300, speed: 0.3, eat: 40, pts: 3, fly: true, desc: "Vole : seuls les tirs en cloche, le tesla et les explosions l'atteignent." },
  boss:      { name: "Méga-Rôdeur", hp: 4000, speed: 0.25, eat: 0, pts: 0, boss: true, big: true, desc: "Le patron de chaque monde. Change de ligne, invoque des renforts et tire des missiles." }
};
export const ENEMY_IDS = Object.keys(ENEMIES);

/* =========================================================
   MONDES ET NIVEAUX
========================================================= */

export const WORLDS = [
  {
    id: "toit", name: "Toit-terrasse", gimmick: null, color: "#3ddc84",
    desc: "Le potager sur les toits de Néo-Bourg. Là où tout commence.",
    pool: [["rodeur", 0], ["cone", 1], ["coureur", 3], ["bidon", 4], ["sauteur", 5]],
    types: ["normal", "normal", "normal", "normal", "normal", "last", "normal", "boss"],
    unlock: ["noix", "mine", "cerise", "cryo", "machoire", "double", null, "poingchou"]
  },
  {
    id: "desert", name: "Désert de silice", gimmick: "tombs", color: "#f0c070",
    desc: "Des bornes de pierre bloquent les tirs droits. Les tempêtes de sable font surgir les rôdeurs au milieu du terrain.",
    pool: [["bouclier", 0], ["fouisseur", 2], ["colosse", 5]],
    types: ["normal", "normal", "normal", "normal", "normal", "last", "normal", "boss"],
    unlock: ["catapulte", "ronces", "souche", "tesla", "heliodouble", null, null, "prisme"]
  },
  {
    id: "usine", name: "Usine Volt", gimmick: "belt", color: "#fcee0a",
    desc: "Certains niveaux se jouent au tapis roulant : les plantes arrivent toutes seules, sans photons.",
    pool: [["soigneur", 0], ["kamikaze", 2], ["hacker", 4]],
    types: ["normal", "normal", "belt", "normal", "normal", "belt", "normal", "boss"],
    unlock: [null, null, "melon", null, null, null, null, "givremelon"]
  },
  {
    id: "data", name: "Datacentre", gimmick: "tiles", color: "#8a6cff",
    desc: "Des dalles d'énergie : un Nitro donné à une plante sur une dalle profite à toutes les plantes sur les dalles du même symbole. Et des drones…",
    pool: [["drone", 0]],
    types: ["normal", "normal", "normal", "normal", "belt", "last", "normal", "boss"],
    unlock: [null, null, null, null, null, null, null, null]
  }
];
export const LEVELS_PER_WORLD = 8;
export const levelKey = (w, i) => `${w}-${i}`;

// Petit générateur pseudo-aléatoire reproductible (mêmes vagues à chaque essai d'un niveau).
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rôdeurs disponibles dans le niveau i du monde w (ceux des mondes précédents compris).
export function poolFor(w, i) {
  const out = [["rodeur", 6]];
  for (let k = 0; k <= w; k++) {
    for (const [id, at] of WORLDS[k].pool) {
      if (id === "rodeur") continue;
      if (k === w && i < at) continue;
      out.push([id, k === w && i - at < 2 ? 3 : 2]);
    }
  }
  return out;
}

function buildWave(rand, pool, budget, allowBig) {
  const list = [];
  let left = budget;
  const usable = pool.filter(([id]) => allowBig || !ENEMIES[id].big);
  let guard = 60;
  while (left >= 1 && guard--) {
    const choices = usable.filter(([id]) => ENEMIES[id].pts <= left);
    if (!choices.length) break;
    const total = choices.reduce((s, [, wgt]) => s + wgt, 0);
    let r = rand() * total;
    let pick = choices[0][0];
    for (const [id, wgt] of choices) { r -= wgt; if (r < 0) { pick = id; break; } }
    list.push(pick);
    left -= ENEMIES[pick].pts;
  }
  return list;
}

// Description complète d'un niveau (vagues, défi de la 3e étoile, particularités).
export function levelDef(w, i) {
  const world = WORLDS[w];
  const type = world.types[i];
  const rand = rng(w * 1000 + i * 37 + 11);
  const pool = poolFor(w, i);
  const count = type === "boss" ? 0 : 6 + Math.floor(i / 2) + w;
  const waves = [];
  for (let k = 0; k < count; k++) {
    const flag = (k + 1) % 5 === 0 || k === count - 1;
    const base = (1 + w * 1.25 + i * 0.35) * (0.7 + k * 0.2);
    const list = buildWave(rand, pool, Math.max(1, Math.round(base * (flag ? 1.9 : 1))), k >= 3 && w >= 1);
    if (flag) list.unshift("meneur");
    waves.push({ list, flag, storm: world.gimmick === "tombs" && k >= 2 && k % 3 === 2 });
  }
  const def = {
    w, i, key: levelKey(w, i), world: world.id, name: `${world.name} — ${i + 1}`, type, waves, pool: pool.map(([id]) => id),
    sky: type !== "last" && type !== "belt", startSun: type === "last" ? 1500 + w * 500 : 50,
    tombs: [], tiles: {}, firstWave: type === "last" ? Infinity : w === 0 && i < 2 ? 26 : 22,
    belt: null, boss: type === "boss" ? { hp: [3000, 5000, 7500, 10000][w] } : null,
    // les deux premiers niveaux n'ouvrent qu'une partie du terrain (comme un tutoriel)
    lanes: w === 0 && i === 0 ? [2] : w === 0 && i === 1 ? [1, 2, 3] : [0, 1, 2, 3, 4]
  };
  if (w === 0 && i === 0) def.waves = def.waves.map((wv) => ({ ...wv, list: wv.list.map((id) => (id === "meneur" ? id : "rodeur")) }));
  if (world.gimmick === "tombs") {
    const n = 3 + Math.floor(i / 2);
    const used = new Set();
    for (let k = 0; k < n; k++) {
      const r = Math.floor(rand() * ROWS);
      const c = 4 + Math.floor(rand() * 5);
      if (used.has(`${r},${c}`)) continue;
      used.add(`${r},${c}`);
      def.tombs.push([r, c]);
    }
  }
  if (world.gimmick === "tiles") {
    const spots = [[[0, 2], [2, 4], [4, 2]], [[1, 1], [3, 1], [2, 6]], [[0, 5], [4, 5], [2, 1]]];
    const a = spots[i % 3];
    const b = spots[(i + 1) % 3];
    a.forEach(([r, c]) => { def.tiles[`${r},${c}`] = "a"; });
    b.forEach(([r, c]) => { if (!def.tiles[`${r},${c}`]) def.tiles[`${r},${c}`] = "b"; });
  }
  if (type === "belt" || (w === 2 && type === "boss")) {
    def.sky = false;
    def.belt = w === 2
      ? ["pistil", "pistil", "double", "noix", "cerise", "cryo", "machoire", "souche", "catapulte", "melon"]
      : ["tesla", "tesla", "catapulte", "noix", "cerise", "double", "melon", "prisme", "givremelon"];
  }
  // 3e étoile : un défi, différent selon le niveau
  const kinds = ["spend", "noloss", "maxPlants"];
  let kind = kinds[(w + i) % 3];
  if (def.belt && kind === "spend") kind = "noloss";
  if (type === "boss") kind = "lostMax";
  def.challenge = kind === "spend" ? { kind, n: 1200 + w * 600 + i * 150 } : kind === "maxPlants" ? { kind, n: 14 + w * 2 } : kind === "lostMax" ? { kind, n: 4 } : { kind: "noloss" };
  return def;
}

export function challengeText(c) {
  if (c.kind === "spend") return `Dépenser au plus ${c.n} photons`;
  if (c.kind === "maxPlants") return `Jamais plus de ${c.n} plantes en même temps`;
  if (c.kind === "lostMax") return `Perdre au plus ${c.n} plantes`;
  return "Ne perdre aucune plante";
}

// Mode sans fin : vagues de plus en plus grosses, tous les rôdeurs.
export function endlessDef() {
  return {
    w: 0, i: -1, key: "endless", world: "toit", name: "Zone sans fin", type: "endless", waves: [], pool: ENEMY_IDS.filter((id) => !["boss", "diablotin", "meneur"].includes(id)),
    sky: true, startSun: 150, tombs: [], tiles: {}, firstWave: 20, belt: null, boss: null, challenge: null, lanes: [0, 1, 2, 3, 4]
  };
}

function endlessWave(n, rand) {
  const pool = ENEMY_IDS.filter((id) => !["boss", "diablotin", "meneur"].includes(id)).map((id) => [id, id === "rodeur" ? 5 : 2]);
  const flag = n % 5 === 4;
  const list = buildWave(rand, pool, Math.round((3 + n * 1.9) * (flag ? 1.8 : 1)), n >= 6);
  if (flag) list.unshift("meneur");
  return { list, flag, storm: false };
}

/* =========================================================
   SAUVEGARDE
========================================================= */

export const SLOT_COSTS = [40, 120];          // 7e et 8e emplacement
export const SUN_UP_MAX = 4;
export const NITRO_UP_MAX = 2;
export const MAGNET_COST = 150;
export const LEVEL_MAX = 5;
export const levelCost = (lvl) => [0, 15, 35, 70, 120][lvl] ?? Infinity;   // passer du niveau lvl à lvl + 1
export const sunUpCost = (rank) => 30 * (rank + 1);
export const nitroUpCost = (rank) => [60, 150][rank] ?? Infinity;

export function freshGarden() {
  return {
    unlocked: STARTER_PLANTS.slice(), stars: {}, seeds: 0, lvl: {}, slots: 6, sunUp: 0, nitroUp: 0, magnet: false,
    best: 0, seen: ["rodeur"], last: [], stats: { wins: 0, losses: 0, kills: 0, planted: 0, nitro: 0 }
  };
}

export function sanitizeGarden(raw) {
  const g = freshGarden();
  if (!raw || typeof raw !== "object") return g;
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
  if (Array.isArray(raw.unlocked)) for (const id of raw.unlocked) if (PLANTS[id] && !g.unlocked.includes(id)) g.unlocked.push(id);
  if (raw.stars && typeof raw.stars === "object") {
    for (let w = 0; w < WORLDS.length; w++) for (let i = 0; i < LEVELS_PER_WORLD; i++) {
      const k = levelKey(w, i);
      if (raw.stars[k]) g.stars[k] = int(raw.stars[k], 0, 3);
    }
  }
  g.seeds = int(raw.seeds, 0, 1e9);
  if (raw.lvl && typeof raw.lvl === "object") for (const id of PLANT_IDS) if (raw.lvl[id]) g.lvl[id] = int(raw.lvl[id], 1, LEVEL_MAX);
  g.slots = int(raw.slots || 6, 6, 8);
  g.sunUp = int(raw.sunUp, 0, SUN_UP_MAX);
  g.nitroUp = int(raw.nitroUp, 0, NITRO_UP_MAX);
  g.magnet = !!raw.magnet;
  g.best = int(raw.best, 0, 1e6);
  if (Array.isArray(raw.seen)) for (const id of raw.seen) if (ENEMIES[id] && !g.seen.includes(id)) g.seen.push(id);
  if (Array.isArray(raw.last)) g.last = raw.last.filter((id) => PLANTS[id]).slice(0, 8);
  if (raw.stats && typeof raw.stats === "object") for (const k of Object.keys(g.stats)) g.stats[k] = int(raw.stats[k], 0, 1e12);
  return g;
}

export const plantLevel = (save, id) => save?.lvl?.[id] || 1;
export const levelMult = (lvl) => 1 + 0.15 * (lvl - 1);

// Un niveau est jouable si le précédent est gagné (et le monde précédent fini pour le 1er niveau d'un monde).
export function levelOpen(save, w, i) {
  if (w === 0 && i === 0) return true;
  if (i > 0) return (save.stars[levelKey(w, i - 1)] || 0) > 0;
  return (save.stars[levelKey(w - 1, LEVELS_PER_WORLD - 1)] || 0) > 0;
}
export const endlessOpen = (save) => (save.stars[levelKey(0, LEVELS_PER_WORLD - 1)] || 0) > 0;
export const totalStars = (save) => Object.values(save.stars).reduce((s, n) => s + n, 0);

/* =========================================================
   PARTIE
========================================================= */

let uid = 0;

export function createGame(def, save, chosen, { random = Math.random } = {}) {
  const g = {
    def, save, rand: random, t: 0, over: false, result: null,
    sun: def.startSun + (def.type === "last" ? 0 : (save.sunUp || 0) * 25),
    plants: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    tombs: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    enemies: [], projs: [], suns: [], drops: [], fx: [], ev: [], mowers: Array(ROWS).fill(true), sweeps: [],
    cards: def.belt ? [] : chosen.map((id) => ({ id, cd: PLANTS[id].startCd ? PLANTS[id].cd * 0.6 : 0 })),
    belt: def.belt ? [] : null, beltT: 2,
    nitro: Math.min(3, save.nitroUp || 0), nitroMax: 3,
    wave: -1, nextWave: def.firstWave, waveHp: 0, waveStart: 0, queue: [], skyT: 5, ready: def.type !== "last",
    boss: null, bossSpawned: false, minionT: 0,
    stats: { spent: 0, lost: 0, maxPlants: 0, kills: 0, mowerUsed: false, planted: 0 },
    endlessRand: rng(Date.now() & 0xffff)
  };
  for (const [r, c] of def.tombs) g.tombs[r][c] = { hp: 500, max: 500 };
  return g;
}

export const totalWaves = (g) => (g.def.type === "endless" ? Infinity : g.def.type === "boss" ? 1 : g.def.waves.length);
export const tileAt = (g, r, c) => g.def.tiles[`${r},${c}`] || null;
export const plantCount = (g) => g.plants.reduce((s, row) => s + row.filter(Boolean).length, 0);

/* ---------- Actions du joueur ---------- */

// Renvoie une raison (texte) si impossible, sinon null.
export function canPlant(g, id, r, c, fromBelt = false) {
  if (g.over) return "Partie terminée.";
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return "Hors du terrain.";
  if (!g.def.lanes.includes(r)) return "Ligne fermée dans ce niveau.";
  if (g.plants[r][c]) return "Case occupée.";
  if (g.tombs[r][c]) return "Une borne bloque la case.";
  if (fromBelt) return null;
  const card = g.cards.find((k) => k.id === id);
  if (!card) return "Plante non choisie.";
  if (card.cd > 0) return "Recharge en cours.";
  if (g.sun < PLANTS[id].cost) return "Pas assez de photons.";
  return null;
}

export function plant(g, id, r, c, beltIndex = -1) {
  const fromBelt = beltIndex >= 0;
  if (canPlant(g, id, r, c, fromBelt)) return false;
  const P = PLANTS[id];
  const lvl = plantLevel(g.save, id);
  const m = levelMult(lvl);
  const p = {
    uid: ++uid, id, r, c, hp: Math.round(P.hp * m), max: Math.round(P.hp * m), armor: 0, lvl, m,
    t: P.kind === "sun" ? P.first : P.kind === "shooter" ? 0.5 : (P.rate || 1) * 0.5,
    arm: P.arm || 0, chew: 0, fuse: P.kind === "bomb" ? 0.7 : 0, boost: 0, burst: 0, off: 0, hacked: false, born: g.t
  };
  g.plants[r][c] = p;
  if (fromBelt) g.belt.splice(beltIndex, 1);
  else {
    g.sun -= P.cost;
    g.stats.spent += P.cost;
    g.cards.find((k) => k.id === id).cd = P.cd;
  }
  g.stats.planted += 1;
  g.stats.maxPlants = Math.max(g.stats.maxPlants, plantCount(g));
  g.ev.push({ k: "plant", r, c });
  return true;
}

export function shovel(g, r, c) {
  const p = g.plants[r]?.[c];
  if (!p) return false;
  g.plants[r][c] = null;
  g.ev.push({ k: "shovel", r, c });
  return true;
}

export function collectSun(g, s) {
  if (!g.suns.includes(s) || s.taken) return false;
  s.taken = true;
  g.sun += s.v;
  g.ev.push({ k: "sun", v: s.v });
  return true;
}

export function collectDrop(g, d) {
  if (!g.drops.includes(d) || d.taken) return false;
  d.taken = true;
  if (g.nitro < g.nitroMax) g.nitro += 1;
  else g.sun += 50;
  g.ev.push({ k: "nitro" });
  return true;
}

export function startLastStand(g) { if (!g.ready) { g.ready = true; g.nextWave = g.t + 3; } }

/* ---------- Nitro ---------- */

export function useNitro(g, r, c) {
  const p = g.plants[r]?.[c];
  if (!p || g.nitro <= 0 || g.over) return false;
  g.nitro -= 1;
  g.save.stats.nitro = (g.save.stats.nitro || 0) + 1;
  const targets = [p];
  const tile = tileAt(g, r, c);
  if (tile) {
    for (let rr = 0; rr < ROWS; rr++) for (let cc = 0; cc < COLS; cc++) {
      const q = g.plants[rr][cc];
      if (q && q !== p && tileAt(g, rr, cc) === tile) targets.push(q);
    }
  }
  for (const q of targets) boostPlant(g, q);
  return true;
}

function boostPlant(g, p) {
  const P = PLANTS[p.id];
  g.fx.push({ k: "boost", r: p.r, c: p.c, t: g.t, d: 1 });
  p.off = 0;
  switch (P.kind) {
    case "sun": for (let i = 0; i < (P.amount >= 50 ? 5 : 3); i++) dropSun(g, p.c + 0.2 + i * 0.2, p.r, 50, 0.3); break;
    case "shooter":
      if (P.proj === "ice") { for (const e of g.enemies) if (e.r === p.r && !e.under) { e.stun = Math.max(e.stun, 10); e.slow = Math.max(e.slow, 18); } g.fx.push({ k: "freeze", r: p.r, t: g.t, d: 1.2 }); }
      else p.boost = 3;
      break;
    case "wall": p.armor = Math.round(4000 * p.m); break;
    case "mine": p.arm = 0; break;
    case "chomp": {
      p.chew = 0;
      const prey = g.enemies.filter((e) => e.r === p.r && !e.under && !e.fly && e.x > p.c - 0.5 && e.x < p.c + 3.5).sort((a, b) => a.x - b.x).slice(0, 3);
      for (const e of prey) { if (E(e).big) hurt(g, e, 800, { through: true }); else kill(g, e); }
      break;
    }
    case "melee": for (const e of g.enemies) if (Math.abs(e.r - p.r) <= 1 && !e.under && Math.abs(e.x - p.c) < 2) hurt(g, e, 1500 * p.m / Math.max(1, g.enemies.length > 6 ? 2 : 1), { through: true }); g.fx.push({ k: "boom", r: p.r, x: p.c + 0.5, rad: 1.6, t: g.t, d: 0.6, col: "#9be36a" }); break;
    case "lobber":
      if (P.proj === "kernel") for (const e of g.enemies) { if (!e.under) e.stun = Math.max(e.stun, 6); e.butter = 6; }
      else for (let i = 0; i < 15; i++) { const e = pickRandom(g, g.enemies.filter((x) => !x.under)); if (e) lob(g, p, e, { dmg: P.dmg * 3 * p.m, splash: true, slow: P.slow, proj: P.proj, delay: i * 0.08 }); }
      break;
    case "zap": for (let i = 0; i < 10; i++) { const e = pickRandom(g, g.enemies.filter((x) => !x.under)); if (e) { hurt(g, e, 200 * p.m, { through: true }); g.fx.push({ k: "zap", pts: [[p.c + 0.5, p.r], [e.x + 0.3, e.r]], t: g.t + i * 0.05, d: 0.25 }); } } break;
    case "torch": for (let i = 0; i < 8; i++) g.projs.push({ r: p.r, x: p.c + 0.6 - i * 0.25, dmg: 150 * p.m, kind: "plasma", big: true }); break;
    case "spikes": for (const e of g.enemies) if (e.r === p.r && !e.fly && !e.under) hurt(g, e, 400 * p.m, { through: true }); g.fx.push({ k: "spikes", r: p.r, t: g.t, d: 0.6 }); break;
    case "laser": for (const e of g.enemies) if (e.r === p.r && !e.under && e.x > p.c) hurt(g, e, 900 * p.m, { through: true }); g.fx.push({ k: "laser", r: p.r, x: p.c + 0.7, t: g.t, d: 1, big: true }); break;
    case "fume": for (const e of g.enemies) if (e.r === p.r && !e.under && !e.fly && e.x > p.c && e.x < p.c + 4.5) hurt(g, e, 600 * p.m, { through: true }); g.fx.push({ k: "fume", r: p.r, x: p.c + 0.7, t: g.t, d: 1, big: true }); break;
    case "heal": for (let rr = p.r - 1; rr <= p.r + 1; rr++) for (let cc = p.c - 1; cc <= p.c + 1; cc++) { const q = g.plants[rr]?.[cc]; if (q) q.hp = q.max; } break;
    default: break;
  }
}

const pickRandom = (g, list) => (list.length ? list[Math.floor(g.rand() * list.length)] : null);

/* ---------- Rôdeurs ---------- */

const E = (e) => ENEMIES[e.id];

function spawn(g, id, r, x = SPAWN_X + g.rand() * 0.6) {
  const d = ENEMIES[id];
  const hpScale = g.def.type === "endless" ? 1 + Math.max(0, g.wave - 10) * 0.06 : 1;
  const e = {
    uid: ++uid, id, r, x, hp: Math.round(d.hp * hpScale), max: Math.round(d.hp * hpScale), armor: d.armor || 0, armorMax: d.armor || 0,
    shield: d.shield || 0, shieldMax: d.shield || 0, slow: 0, stun: 0, butter: 0, eatT: 0, jumped: false, under: !!d.dig, dir: -1,
    fly: !!d.fly, boss: !!d.boss, smashT: 0, thrown: false, glow: false, born: g.t, hackDone: new Set(), walk: g.rand() * 10
  };
  g.enemies.push(e);
  if (!g.save.seen.includes(id)) g.save.seen.push(id);
  return e;
}

export function hurt(g, e, dmg, { through = false, straight = false } = {}) {
  if (e.hp <= 0) return;
  let left = dmg;
  if (straight && !through && e.shield > 0 && e.dir < 0) {
    e.shield -= left;
    if (e.shield <= 0) { left = -e.shield; e.shield = 0; g.ev.push({ k: "shieldbreak" }); } else return;
  }
  if (e.armor > 0) {
    e.armor -= left;
    if (e.armor <= 0) { left = -e.armor; e.armor = 0; } else { e.hitT = g.t; return; }
  }
  e.hp -= left;
  e.hitT = g.t;
  if (e.hp <= 0) kill(g, e);
}

function kill(g, e) {
  if (e.dead) return;
  e.hp = 0;
  e.dead = true;
  g.stats.kills += 1;
  if (e.glow) g.drops.push({ x: e.x + 0.3, r: e.r, t: g.t, uid: ++uid });
  g.fx.push({ k: "die", id: e.id, x: e.x, r: e.r, t: g.t, d: 0.7, big: E(e).big });
  if (e === g.boss) {
    g.ev.push({ k: "bossdown" });
    for (const o of g.enemies) if (o !== e && !o.dead) { o.dead = true; o.hp = 0; g.fx.push({ k: "die", id: o.id, x: o.x, r: o.r, t: g.t, d: 0.7 }); }
  }
}

function dropSun(g, x, r, v, delay = 0) {
  g.suns.push({ uid: ++uid, x: Math.max(0.2, Math.min(8.6, x)), r, y: r - 0.6, ty: r, v, t: g.t + delay, born: g.t + delay, sky: false });
}

function lob(g, p, target, { dmg, splash = false, slow = 0, stun = 0, proj = "kernel", delay = 0 }) {
  g.projs.push({ lob: true, r: target.r, x0: p.c + 0.5, r0: p.r, target, tx: target.x + 0.3, dmg, splash, slow, stun, kind: proj, t0: g.t + delay, dur: 0.85 });
}

/* =========================================================
   UNE ÉTAPE DE SIMULATION
========================================================= */

export function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  const t = g.t;

  // cartes et tapis roulant
  for (const k of g.cards) if (k.cd > 0) k.cd = Math.max(0, k.cd - dt);
  if (g.belt) {
    g.beltT -= dt;
    if (g.beltT <= 0 && g.belt.length < 8) {
      g.beltT = 4.2 + g.rand() * 2.2;
      g.belt.push(g.def.belt[Math.floor(g.rand() * g.def.belt.length)]);
    }
  }

  // photons du ciel
  if (g.def.sky) {
    g.skyT -= dt;
    if (g.skyT <= 0) {
      g.skyT = 7 + g.rand() * 3.5;
      const r = g.def.lanes[Math.floor(g.rand() * g.def.lanes.length)];
      g.suns.push({ uid: ++uid, x: 0.3 + g.rand() * 8.2, r, y: -0.8, ty: r + 0.1, v: 25, t, born: t, sky: true });
    }
  }
  for (const s of g.suns) {
    if (s.t > t) continue;
    if (s.y < s.ty) s.y = Math.min(s.ty, s.y + dt * (s.sky ? 0.9 : 2.5));
    if (g.save.magnet && !s.taken && t - s.born > 1.2) collectSun(g, s);
  }
  g.suns = g.suns.filter((s) => !s.taken && t - s.born < 14);
  for (const d of g.drops) if (g.save.magnet && !d.taken && t - d.t > 1.2) collectDrop(g, d);
  g.drops = g.drops.filter((d) => !d.taken && t - d.t < 12);

  updateWaves(g, dt);
  updatePlants(g, dt);
  updateProjs(g, dt);
  updateEnemies(g, dt);

  for (const sw of g.sweeps) {
    sw.x += dt * 5;
    for (const e of g.enemies) if (e.r === sw.r && !e.dead && !e.boss && e.x < sw.x + 0.3 && e.x > sw.x - 1) kill(g, e);
  }
  g.sweeps = g.sweeps.filter((sw) => sw.x < 10.5);
  g.enemies = g.enemies.filter((e) => !e.dead);
  g.fx = g.fx.filter((f) => t - f.t < (f.d || 0.5) + 0.2);

  // fin de partie
  if (g.def.boss) {
    if (g.bossSpawned && g.boss?.dead) win(g);
  } else if (g.def.type !== "endless" && g.wave >= g.def.waves.length - 1 && !g.queue.length && !g.enemies.length) win(g);
}

function win(g) {
  g.over = true;
  g.result = "win";
  g.ev.push({ k: "win" });
}

function lose(g, e) {
  g.over = true;
  g.result = "lose";
  g.loser = e;
  g.ev.push({ k: "lose" });
}

/* ---------- Vagues ---------- */

function aliveHp(g) { return g.enemies.reduce((s, e) => s + e.hp + e.armor + e.shield, 0) + g.queue.length * 200; }

function updateWaves(g, dt) {
  const t = g.t;
  // file d'apparition (les rôdeurs d'une vague arrivent étalés sur quelques secondes)
  while (g.queue.length && g.queue[0].at <= t) {
    const q = g.queue.shift();
    const e = spawn(g, q.id, q.r, q.x);
    if (q.glow) e.glow = true;
  }
  if (!g.ready) return;

  if (g.def.boss) {
    if (!g.bossSpawned && t >= 65) {
      g.bossSpawned = true;
      const b = spawn(g, "boss", 2, 9.6);
      b.hp = b.max = g.def.boss.hp;
      b.nextAct = t + 16;
      b.moveT = t + 14;
      g.boss = b;
      g.ev.push({ k: "boss" });
    }
    g.minionT -= dt;
    if (t >= Math.max(g.nextWave, 35) && (!g.bossSpawned || g.minionT <= 0)) {
      g.wave += 1;
      g.nextWave = t + 30;
      g.minionT = 30;
      const pool = poolFor(g.def.w, 6).filter(([id]) => !ENEMIES[id].big);
      queueWave(g, { list: buildWave(g.rand, pool, Math.round(2 + g.def.w * 2.2 + Math.min(g.wave, 6) * 0.9), false), flag: false });
    }
    return;
  }

  const last = g.def.type === "endless" ? Infinity : g.def.waves.length - 1;
  if (g.wave >= last) return;
  const weak = g.wave >= 0 && t - g.waveStart > 8 && aliveHp(g) < g.waveHp * 0.3;
  if (t >= g.nextWave || weak) {
    g.wave += 1;
    const wave = g.def.type === "endless" ? endlessWave(g.wave, g.endlessRand) : g.def.waves[g.wave];
    queueWave(g, wave);
    g.waveStart = t;
    g.nextWave = t + (wave.flag ? 36 : 30);
    g.waveHp = wave.list.reduce((s, id) => s + ENEMIES[id].hp + (ENEMIES[id].armor || 0) + (ENEMIES[id].shield || 0), 0);
    if (wave.flag) g.ev.push({ k: "flag", last: g.wave === last });
    if (wave.storm) g.ev.push({ k: "storm" });
  }
}

function queueWave(g, wave) {
  const t = g.t;
  const glowAt = g.rand() < (wave.flag ? 1 : 0.45) ? Math.floor(g.rand() * wave.list.length) : -1;
  wave.list.forEach((id, i) => {
    const storm = wave.storm && i % 2 === 1 && !ENEMIES[id].big;
    g.queue.push({ id, r: g.def.lanes[Math.floor(g.rand() * g.def.lanes.length)], at: t + (wave.flag ? i * 0.35 : i * 0.9 + g.rand() * 1.5), glow: i === glowAt, x: storm ? 5 + g.rand() * 2 : undefined });
  });
  g.queue.sort((a, b) => a.at - b.at);
}

export function waveProgress(g) {
  if (g.def.boss) return g.boss ? 1 - Math.max(0, g.boss.hp) / g.boss.max : 0;
  if (g.def.type === "endless") return 0;
  return Math.max(0, g.wave + 1) / g.def.waves.length;
}

/* ---------- Plantes ---------- */

function firstInRow(g, r, fromX, { air = false, maxX = 9.3 } = {}) {
  let best = null;
  for (const e of g.enemies) {
    if (e.dead || e.r !== r || e.under || (e.fly && !air)) continue;
    if (e.x + 0.6 < fromX || e.x > maxX) continue;
    if (!best || e.x < best.x) best = e;
  }
  return best;
}

function updatePlants(g, dt) {
  const t = g.t;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const p = g.plants[r][c];
    if (!p) continue;
    const P = PLANTS[p.id];
    if (p.boost > 0) p.boost -= dt;
    if (p.off > 0) { p.off -= dt; continue; }
    p.t -= dt;
    switch (P.kind) {
      case "sun":
        if (p.t <= 0) { p.t = P.rate / (1 + 0.08 * (p.lvl - 1)); dropSun(g, c + 0.5, r, P.amount); g.fx.push({ k: "glow", r, c, t, d: 0.6 }); }
        break;
      case "shooter": {
        if (p.burst > 0) { p.burst -= dt; if (p.burst <= 0) shoot(g, p, P); }
        const target = firstInRow(g, r, c + 0.3);
        if (p.boost > 0) { if (p.t <= 0) { p.t = P.shots === 2 ? 0.035 : 0.05; shoot(g, p, P); } break; }
        if (target && p.t <= 0) {
          p.t = P.rate;
          shoot(g, p, P);
          if (P.shots === 2) p.burst = 0.18;
        }
        break;
      }
      case "mine":
        if (p.arm > 0) { p.arm -= dt; break; }
        if (g.enemies.some((e) => e.r === r && !e.under && !e.fly && e.x < c + 0.95 && e.x + 0.5 > c)) {
          for (const e of g.enemies) if (e.r === r && !e.under && !e.fly && e.x < c + 1.3 && e.x + 0.6 > c - 0.3) hurt(g, e, P.dmg * p.m, { through: true });
          g.fx.push({ k: "boom", r, x: c + 0.5, rad: 0.9, t, d: 0.7, col: "#ffb03a" });
          g.ev.push({ k: "boom" });
          g.plants[r][c] = null;
        }
        break;
      case "bomb":
        p.fuse -= dt;
        if (p.fuse <= 0) {
          for (const e of g.enemies) if (Math.abs(e.r - r) <= 1 && !e.under && e.x < c + 2 && e.x + 0.6 > c - 1) hurt(g, e, P.dmg * p.m, { through: true });
          g.fx.push({ k: "boom", r, x: c + 0.5, rad: 1.6, t, d: 0.9, col: "#ff2a6d" });
          g.ev.push({ k: "boom", big: true });
          g.plants[r][c] = null;
        }
        break;
      case "chomp": {
        if (p.chew > 0) { p.chew -= dt; break; }
        const e = g.enemies.find((x) => x.r === r && !x.under && !x.fly && !x.dead && x.x > c + 0.2 && x.x < c + P.range);
        if (e && p.t <= 0) {
          p.t = 0.6;
          if (E(e).big) { hurt(g, e, 400 * p.m, { through: true }); p.chew = 3; }
          else { kill(g, e); p.chew = P.chew / (1 + 0.1 * (p.lvl - 1)); }
          g.fx.push({ k: "chomp", r, c, t, d: 0.4 });
        }
        break;
      }
      case "melee": {
        if (p.t > 0) break;
        const e = g.enemies.filter((x) => x.r === r && !x.fly && !x.dead && !x.under && x.x > c - 1 && x.x < c + 1.4).sort((a, b) => Math.abs(a.x - c) - Math.abs(b.x - c))[0];
        if (e) { p.t = P.rate; hurt(g, e, P.dmg * p.m, { through: true }); p.punch = t; p.punchDir = e.x + 0.3 >= c + 0.5 ? 1 : -1; }
        break;
      }
      case "lobber": {
        if (p.t > 0) break;
        const e = firstInRow(g, r, c + 0.3, { air: true });
        if (e) {
          p.t = P.rate;
          const butter = P.stun && g.rand() < P.stun;
          lob(g, p, e, { dmg: (butter ? 40 : P.dmg) * p.m, splash: !!P.splash, slow: P.slow || 0, stun: butter ? 4 : 0, proj: butter ? "butter" : P.proj });
          p.throwT = t;
        }
        break;
      }
      case "zap": {
        if (p.t > 0) break;
        const first = firstInRow(g, r, c + 0.3, { air: true });
        if (!first) break;
        p.t = P.rate;
        const hits = g.enemies.filter((e) => e.r === r && !e.under && !e.dead && e.x + 0.6 > c + 0.3).sort((a, b) => a.x - b.x).slice(0, P.chain);
        const pts = [[c + 0.6, r]];
        for (const e of hits) { hurt(g, e, P.dmg * p.m, { through: true }); pts.push([e.x + 0.3, r]); }
        g.fx.push({ k: "zap", pts, t, d: 0.2 });
        break;
      }
      case "spikes":
        if (p.t > 0) break;
        p.t = P.rate;
        for (const e of g.enemies) if (e.r === r && !e.under && !e.fly && e.x < c + 0.9 && e.x + 0.5 > c + 0.1) hurt(g, e, P.dmg * p.m, { through: true });
        break;
      case "laser": {
        if (p.t > 0) break;
        if (!firstInRow(g, r, c + 0.3)) break;
        p.t = P.rate;
        for (const e of g.enemies) if (e.r === r && !e.under && !e.fly && e.x + 0.6 > c + 0.3) hurt(g, e, P.dmg * p.m, { through: true });
        g.fx.push({ k: "laser", r, x: c + 0.7, t, d: 0.35 });
        break;
      }
      case "fume": {
        if (p.t > 0) break;
        if (!firstInRow(g, r, c + 0.3, { maxX: c + 4.5 })) break;
        p.t = P.rate;
        for (const e of g.enemies) if (e.r === r && !e.under && !e.fly && e.x + 0.6 > c + 0.3 && e.x < c + 4.5) hurt(g, e, P.dmg * p.m, { through: true });
        g.fx.push({ k: "fume", r, x: c + 0.7, t, d: 0.5 });
        break;
      }
      case "heal": {
        if (p.t > 0) break;
        let worst = null;
        for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) {
          const q = g.plants[rr]?.[cc];
          if (q && q.hp < q.max && (!worst || q.hp / q.max < worst.hp / worst.max)) worst = q;
        }
        if (worst) { p.t = P.rate; worst.hp = Math.min(worst.max, worst.hp + P.heal * p.m); g.fx.push({ k: "heal", r: worst.r, c: worst.c, t, d: 0.6 }); }
        break;
      }
      default: break;
    }
  }
}

function shoot(g, p, P) {
  g.projs.push({ r: p.r, x: p.c + 0.75, dmg: P.dmg * p.m, kind: P.proj, slow: P.slow || 0 });
  p.shotT = g.t;
}

/* ---------- Projectiles ---------- */

function updateProjs(g, dt) {
  const t = g.t;
  for (const pr of g.projs) {
    if (pr.done) continue;
    if (pr.lob) {
      if (t < pr.t0) continue;
      if (pr.target && !pr.target.dead) { pr.tx = pr.target.x + 0.3; pr.r = pr.target.r; }
      if (t - pr.t0 >= pr.dur) {
        pr.done = true;
        const victims = g.enemies.filter((e) => !e.dead && !e.under && e.r === pr.r && Math.abs(e.x + 0.3 - pr.tx) < 0.55);
        const main = pr.target && !pr.target.dead ? pr.target : victims[0];
        if (main) {
          hurt(g, main, pr.dmg, { through: true });
          if (pr.slow) main.slow = Math.max(main.slow, pr.slow);
          if (pr.stun) { main.stun = Math.max(main.stun, pr.stun); main.butter = pr.stun; }
        }
        if (pr.splash) {
          for (const e of g.enemies) {
            if (e === main || e.dead || e.under || Math.abs(e.r - pr.r) > 1 || Math.abs(e.x + 0.3 - pr.tx) > 1.1) continue;
            hurt(g, e, pr.dmg / 3, { through: true });
            if (pr.slow) e.slow = Math.max(e.slow, pr.slow);
          }
          g.fx.push({ k: "splat", r: pr.r, x: pr.tx, t, d: 0.45, col: pr.kind === "frostmelon" ? "#8ad8ff" : "#4ccf6a" });
        }
      }
      continue;
    }
    // tir droit
    const oldX = pr.x;
    pr.x += dt * 6.5;
    // souche plasma traversée
    const cell = Math.floor(pr.x);
    if (cell !== Math.floor(oldX) || pr.lastCell === undefined) {
      const torch = g.plants[pr.r]?.[cell];
      if (torch && PLANTS[torch.id].kind === "torch" && pr.kind !== "plasma") {
        if (pr.kind === "ice") { pr.kind = "pea"; pr.slow = 0; } else { pr.kind = "plasma"; pr.dmg *= 2; }
      }
      pr.lastCell = cell;
    }
    // borne
    const tomb = g.tombs[pr.r]?.[cell];
    if (tomb && pr.x - cell > 0.35) {
      tomb.hp -= pr.dmg;
      pr.done = true;
      if (tomb.hp <= 0) { g.tombs[pr.r][cell] = null; g.fx.push({ k: "boom", r: pr.r, x: cell + 0.5, rad: 0.5, t, d: 0.4, col: "#c4a070" }); }
      continue;
    }
    let hit = null;
    for (const e of g.enemies) {
      if (e.dead || e.r !== pr.r || e.under || e.fly) continue;
      if (pr.x >= e.x + 0.05 && pr.x <= e.x + (E(e).big ? 1.1 : 0.7) && (!hit || e.x < hit.x)) hit = e;
    }
    if (hit) {
      pr.done = true;
      hurt(g, hit, pr.dmg, { straight: true });
      if (pr.slow && !(hit.shield > 0)) hit.slow = Math.max(hit.slow, pr.slow);
      if (pr.kind === "plasma") {
        hit.slow = 0;
        for (const e of g.enemies) if (e !== hit && !e.dead && e.r === pr.r && Math.abs(e.x - hit.x) < 0.8) hurt(g, e, pr.dmg / 3, { through: true });
      }
      g.fx.push({ k: "hit", r: pr.r, x: pr.x, t, d: 0.2, kind: pr.kind });
    } else if (pr.x > 9.8) pr.done = true;
  }
  g.projs = g.projs.filter((p) => !p.done);
}

/* ---------- Rôdeurs ---------- */

function plantTouched(g, e) {
  if (e.dir < 0) {
    const c = Math.floor(e.x);
    if (e.x - c > 0.8) return null;
    const p = g.plants[e.r]?.[c];
    return p && PLANTS[p.id].kind !== "spikes" ? p : null;
  }
  const front = e.x + 0.6;
  const c = Math.floor(front);
  if (front - c < 0.2) return null;
  const p = g.plants[e.r]?.[c];
  return p && PLANTS[p.id].kind !== "spikes" ? p : null;
}

function destroyPlant(g, p, cause = "eat") {
  if (g.plants[p.r][p.c] !== p) return;
  g.plants[p.r][p.c] = null;
  g.stats.lost += 1;
  g.fx.push({ k: "plantdie", r: p.r, c: p.c, t: g.t, d: 0.5, cause });
  g.ev.push({ k: "plantlost" });
}

function updateEnemies(g, dt) {
  const t = g.t;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const d = E(e);
    if (e.slow > 0) e.slow -= dt;
    if (e.stun > 0) { e.stun -= dt; if (e.butter > 0) e.butter -= dt; continue; }
    const speed = d.speed * (e.slow > 0 ? 0.5 : 1);
    e.walk += dt * speed * 6;

    if (e.boss) { updateBoss(g, e, dt); continue; }

    if (d.healer && (e.healT = (e.healT || 0) - dt) <= 0) {
      e.healT = 1;
      for (const o of g.enemies) if (o !== e && !o.dead && Math.abs(o.r - e.r) <= 1 && Math.abs(o.x - e.x) < 1.5 && o.hp < o.max) { o.hp = Math.min(o.max, o.hp + 25); g.fx.push({ k: "eheal", r: o.r, x: o.x, t, d: 0.5 }); }
    }

    if (e.under) {
      e.x -= speed * dt;
      if (e.x <= 0.15) { e.under = false; e.dir = 1; e.x = 0.15; g.fx.push({ k: "dirt", r: e.r, x: e.x + 0.3, t, d: 0.6 }); }
      continue;
    }

    // colosse : coup de poteau
    if (d.smash) {
      if (!e.thrown && e.hp < e.max / 2 && e.x > 4) {
        e.thrown = true;
        const imp = spawn(g, "diablotin", e.r, Math.max(1, e.x - 5));
        imp.stun = 0.6;
        g.fx.push({ k: "throw", r: e.r, x0: e.x, x1: imp.x, t, d: 0.6 });
      }
      const target = plantTouched(g, e) || (() => { const c = Math.floor(e.x); const p = g.plants[e.r]?.[c]; return p && PLANTS[p.id].kind === "spikes" && e.x - c < 0.6 ? p : null; })();
      if (target) {
        e.smashT += dt;
        if (e.smashT >= 1.3) { e.smashT = 0; destroyPlant(g, target, "smash"); g.fx.push({ k: "smash", r: e.r, c: target.c, t, d: 0.5 }); g.ev.push({ k: "smash" }); }
        continue;
      }
      e.smashT = 0;
    } else {
      const target = plantTouched(g, e);
      if (target) {
        if (d.jump && !e.jumped) { e.jumped = true; e.x -= 1.05; e.jumpT = t; continue; }
        if (d.kamikaze) {
          destroyPlant(g, target, "boom");
          g.fx.push({ k: "boom", r: e.r, x: e.x + 0.3, rad: 0.8, t, d: 0.6, col: "#ff6a3d" });
          g.ev.push({ k: "boom" });
          kill(g, e);
          continue;
        }
        if (d.hack && !e.hackDone.has(target.uid)) { e.hackDone.add(target.uid); target.off = 8; target.hacked = true; g.fx.push({ k: "hack", r: target.r, c: target.c, t, d: 0.8 }); }
        e.eating = target;
        const dmg = d.eat * dt * (e.slow > 0 ? 0.5 : 1);
        if (target.armor > 0) target.armor = Math.max(0, target.armor - dmg);
        else target.hp -= dmg;
        if (target.hp <= 0) destroyPlant(g, target);
        continue;
      }
    }
    e.eating = null;
    if (d.jump && e.jumped && !e.slowedJump) { e.slowedJump = true; }
    const sp = d.jump && e.jumped ? 0.22 * (e.slow > 0 ? 0.5 : 1) : speed;
    e.x += e.dir * sp * dt;

    if (e.dir > 0 && e.x > 9.8) { e.dead = true; continue; }
    if (e.x < -0.4) {
      if (g.mowers[e.r]) {
        g.mowers[e.r] = false;
        g.stats.mowerUsed = true;
        g.sweeps.push({ r: e.r, x: -0.6 });
        g.ev.push({ k: "mower" });
        kill(g, e);
      } else { lose(g, e); return; }
    }
  }
}

function updateBoss(g, b, dt) {
  const t = g.t;
  const enraged = b.hp < b.max / 2;
  if (b.x > 7.2) { b.x -= dt * 0.6; return; }
  if (t >= b.moveT) {
    b.moveT = t + (enraged ? 6 : 9);
    let r = b.r;
    while (r === b.r) r = Math.floor(g.rand() * ROWS);
    g.fx.push({ k: "teleport", r: b.r, x: b.x, t, d: 0.5 });
    b.r = r;
    g.fx.push({ k: "teleport", r, x: b.x, t, d: 0.5 });
  }
  if (t >= b.nextAct) {
    b.nextAct = t + (enraged ? 7 : 10);
    if (g.rand() < 0.5) {
      const n = 1 + (enraged ? 1 : 0) + Math.floor(g.def.w / 2);
      const pool = poolFor(g.def.w, 6).filter(([id]) => !ENEMIES[id].big && !ENEMIES[id].dig);
      for (let i = 0; i < n; i++) spawn(g, pool[Math.floor(g.rand() * pool.length)][0], Math.floor(g.rand() * ROWS), 7.6 + g.rand());
      g.fx.push({ k: "summon", r: b.r, x: b.x, t, d: 0.8 });
    } else {
      const cells = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.plants[r][c]) cells.push([r, c]);
      const n = enraged ? 2 : 1;
      for (let i = 0; i < n && cells.length; i++) {
        const [r, c] = cells.splice(Math.floor(g.rand() * cells.length), 1)[0];
        g.fx.push({ k: "missile", r, c, t, d: 1.6 });
        g.pending = g.pending || [];
        g.pending.push({ at: t + 1.5, r, c });
      }
    }
  }
  if (g.pending?.length) {
    for (const m of g.pending) if (m.at <= t && !m.done) {
      m.done = true;
      const p = g.plants[m.r][m.c];
      if (p && PLANTS[p.id].kind !== "wall") destroyPlant(g, p, "boom");
      else if (p) p.hp -= 1500;
      if (p && p.hp <= 0) destroyPlant(g, p, "boom");
      g.fx.push({ k: "boom", r: m.r, x: m.c + 0.5, rad: 0.7, t, d: 0.6, col: "#ff6a3d" });
      g.ev.push({ k: "boom" });
    }
    g.pending = g.pending.filter((m) => !m.done);
  }
}

/* =========================================================
   FIN DE NIVEAU : étoiles et récompenses
========================================================= */

export function starsEarned(g) {
  if (g.result !== "win") return { n: 0, list: [false, false, false] };
  const c = g.def.challenge;
  let third = false;
  if (c) {
    if (c.kind === "spend") third = g.stats.spent <= c.n;
    else if (c.kind === "maxPlants") third = g.stats.maxPlants <= c.n;
    else if (c.kind === "lostMax") third = g.stats.lost <= c.n;
    else third = g.stats.lost === 0;
  }
  const list = [true, !g.stats.mowerUsed, third];
  return { n: list.filter(Boolean).length, list };
}

// Applique la fin de partie à la sauvegarde. Renvoie ce qu'il faut afficher (le jeu ne donne pas les crédits lui-même).
export function finishLevel(save, g) {
  save.stats.kills += g.stats.kills;
  save.stats.planted += g.stats.planted;
  if (g.def.type === "endless") {
    const waves = Math.max(0, g.wave);
    const record = waves > save.best;
    save.best = Math.max(save.best, waves);
    const seeds = Math.floor(waves / 2);
    save.seeds += seeds;
    return { endless: true, waves, record, seeds, creditPct: Math.min(0.05, waves * 0.002), creditBase: waves * 40 };
  }
  const key = g.def.key;
  const before = save.stars[key] || 0;
  if (g.result !== "win") { save.stats.losses += 1; return { win: false, before }; }
  save.stats.wins += 1;
  const { n, list } = starsEarned(g);
  const first = before === 0;
  const gained = Math.max(0, n - before);
  save.stars[key] = Math.max(before, n);
  const unlock = first ? WORLDS[g.def.w].unlock[g.def.i] : null;
  if (unlock && !save.unlocked.includes(unlock)) save.unlocked.push(unlock);
  const seeds = (first ? 15 + 5 * g.def.w : 4) + gained * 5;
  save.seeds += seeds;
  return { win: true, first, stars: n, starList: list, gained, unlock, seeds, creditPct: first ? 0.003 : 0.001, creditBase: (first ? 200 : 60) * (g.def.w + 1) };
}
