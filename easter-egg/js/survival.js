// js/survival.js — « Profondeurs » (survie façon Terraria) : monde, joueur, artisanat, ennemis. Aucun accès au DOM.
//
// Le monde est une grille de 360 × 180 tuiles générée à partir d'une graine : surface vallonnée avec des ruines
// et des arbres, terre puis roche, grottes (bruit de valeur), filons de minerai de plus en plus rares en profondeur,
// socle indestructible tout en bas. La sauvegarde ne garde que la graine et la liste des tuiles modifiées.
// Lumière : le ciel éclaire la surface (selon l'heure), torches, forge et minerais brillants éclairent le reste ;
// la lumière se propage case par case en faiblissant. La nuit et dans le noir, les monstres apparaissent.

export const WW = 360;
export const WH = 180;

/* ---------- Tuiles ---------- */

// solid : bloque ; hard : dureté ; power : pioche minimale ; drop : objet obtenu ; light : lumière émise
export const TILES = [
  { id: 0, key: "air", solid: false },
  { id: 1, key: "terre", name: "Terre", solid: true, hard: 1, power: 0, drop: "terre" },
  { id: 2, key: "herbe", name: "Herbe", solid: true, hard: 1, power: 0, drop: "terre" },
  { id: 3, key: "pierre", name: "Pierre", solid: true, hard: 3, power: 0, drop: "pierre" },
  { id: 4, key: "tronc", name: "Tronc", solid: false, hard: 2, power: 0, drop: "bois", tree: true },
  { id: 5, key: "feuilles", name: "Feuillage", solid: false, hard: 0.3, power: 0, drop: null, tree: true },
  { id: 6, key: "cuivre", name: "Minerai de cuivre", solid: true, hard: 4, power: 1, drop: "cuivre" },
  { id: 7, key: "fer", name: "Minerai de fer", solid: true, hard: 5, power: 2, drop: "fer" },
  { id: 8, key: "neonite", name: "Néonite", solid: true, hard: 7, power: 3, drop: "neonite", light: 0.55 },
  { id: 9, key: "cristal", name: "Cristal", solid: true, hard: 6, power: 3, drop: "cristal", light: 0.65 },
  { id: 10, key: "planches", name: "Planches", solid: true, hard: 1.5, power: 0, drop: "bois" },
  { id: 11, key: "brique", name: "Briques", solid: true, hard: 4, power: 1, drop: "brique" },
  { id: 12, key: "torche", name: "Torche", solid: false, hard: 0.1, power: 0, drop: "torche", light: 1 },
  { id: 13, key: "etabli", name: "Établi", solid: false, hard: 1, power: 0, drop: "etabli", station: true },
  { id: 14, key: "forge", name: "Forge", solid: false, hard: 3, power: 0, drop: "forge", station: true, light: 0.8 },
  { id: 15, key: "beton", name: "Béton", solid: true, hard: 4, power: 1, drop: "beton" },
  { id: 16, key: "socle", name: "Socle", solid: true, hard: Infinity, power: 99, drop: null },
  { id: 17, key: "verre", name: "Verre", solid: true, hard: 1, power: 0, drop: "verre" }
];
export const T = Object.fromEntries(TILES.map((t) => [t.key, t.id]));
export const tileDef = (id) => TILES[id] || TILES[0];

/* ---------- Objets ---------- */

// kind : block (place une tuile) · pick (pioche) · sword (épée) · armor · potion · summon · mat (matériau)
export const ITEMS = {
  terre: { name: "Terre", kind: "block", tile: T.terre },
  pierre: { name: "Pierre", kind: "block", tile: T.pierre },
  bois: { name: "Bois", kind: "block", tile: T.planches },
  brique: { name: "Briques", kind: "block", tile: T.brique },
  beton: { name: "Béton", kind: "block", tile: T.beton },
  verre: { name: "Verre", kind: "block", tile: T.verre },
  torche: { name: "Torche", kind: "block", tile: T.torche, wall: true },
  etabli: { name: "Établi", kind: "block", tile: T.etabli, wall: true },
  forge: { name: "Forge", kind: "block", tile: T.forge, wall: true },
  cuivre: { name: "Minerai de cuivre", kind: "mat" },
  fer: { name: "Minerai de fer", kind: "mat" },
  neonite: { name: "Néonite", kind: "mat" },
  cristal: { name: "Cristal", kind: "mat" },
  gel: { name: "Gel toxique", kind: "mat" },
  puce: { name: "Puce de drone", kind: "mat" },
  l_cuivre: { name: "Lingot de cuivre", kind: "mat" },
  l_fer: { name: "Lingot de fer", kind: "mat" },
  l_neon: { name: "Lingot de néonite", kind: "mat" },
  p_bois: { name: "Pioche en bois", kind: "pick", power: 1, speed: 2.5, stack: 1 },
  p_cuivre: { name: "Pioche en cuivre", kind: "pick", power: 2, speed: 3.6, stack: 1 },
  p_fer: { name: "Pioche en fer", kind: "pick", power: 3, speed: 5, stack: 1 },
  p_neon: { name: "Pioche néon", kind: "pick", power: 4, speed: 7.5, stack: 1 },
  e_bois: { name: "Épée en bois", kind: "sword", dmg: 9, stack: 1 },
  e_cuivre: { name: "Épée en cuivre", kind: "sword", dmg: 15, stack: 1 },
  e_fer: { name: "Épée en fer", kind: "sword", dmg: 24, stack: 1 },
  e_neon: { name: "Lame néon", kind: "sword", dmg: 40, stack: 1 },
  a_cuivre: { name: "Armure de cuivre", kind: "armor", def: 6, stack: 1 },
  a_fer: { name: "Armure de fer", kind: "armor", def: 12, stack: 1 },
  a_neon: { name: "Armure néon", kind: "armor", def: 20, stack: 1 },
  soin: { name: "Stim de soin", kind: "potion", heal: 40 },
  balise: { name: "Balise de la ruche", kind: "summon" }
};
export const MAX_STACK = 999;
export const stackOf = (id) => ITEMS[id]?.stack || MAX_STACK;

// Recettes : station null (à la main), "etabli" ou "forge" (à moins de 5 cases).
export const RECIPES = [
  { out: "etabli", n: 1, need: { bois: 10 }, at: null },
  { out: "torche", n: 3, need: { bois: 2 }, at: null },
  { out: "torche", n: 6, need: { bois: 1, gel: 1 }, at: null },
  { out: "p_bois", n: 1, need: { bois: 8 }, at: "etabli" },
  { out: "e_bois", n: 1, need: { bois: 7 }, at: "etabli" },
  { out: "verre", n: 2, need: { terre: 4 }, at: "etabli" },
  { out: "soin", n: 1, need: { gel: 3, bois: 1 }, at: "etabli" },
  { out: "forge", n: 1, need: { pierre: 20, bois: 4, torche: 3 }, at: "etabli" },
  { out: "brique", n: 4, need: { pierre: 4 }, at: "forge" },
  { out: "l_cuivre", n: 1, need: { cuivre: 3 }, at: "forge" },
  { out: "l_fer", n: 1, need: { fer: 3 }, at: "forge" },
  { out: "l_neon", n: 1, need: { neonite: 4 }, at: "forge" },
  { out: "p_cuivre", n: 1, need: { l_cuivre: 10, bois: 3 }, at: "etabli" },
  { out: "e_cuivre", n: 1, need: { l_cuivre: 8 }, at: "etabli" },
  { out: "a_cuivre", n: 1, need: { l_cuivre: 15 }, at: "etabli" },
  { out: "p_fer", n: 1, need: { l_fer: 12, bois: 3 }, at: "etabli" },
  { out: "e_fer", n: 1, need: { l_fer: 10 }, at: "etabli" },
  { out: "a_fer", n: 1, need: { l_fer: 18 }, at: "etabli" },
  { out: "p_neon", n: 1, need: { l_neon: 12, cristal: 2 }, at: "forge" },
  { out: "e_neon", n: 1, need: { l_neon: 10, cristal: 3 }, at: "forge" },
  { out: "a_neon", n: 1, need: { l_neon: 16, cristal: 4 }, at: "forge" },
  { out: "soin", n: 3, need: { gel: 2, cristal: 1 }, at: "forge" },
  { out: "balise", n: 1, need: { l_neon: 6, cristal: 3, puce: 5 }, at: "forge" }
];

/* ---------- Hasard et bruit ---------- */

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function valueNoise2(seed) {
  const r = makeRng(seed);
  const N = 256;
  const tab = Array.from({ length: N * N }, () => r());
  const at = (x, y) => tab[((y & (N - 1)) * N) + (x & (N - 1))];
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = sm(x - x0);
    const fy = sm(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
}

/* ---------- Génération ---------- */

export function generate(seed) {
  const r = makeRng(seed);
  const tiles = new Uint8Array(WW * WH);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < WW && y < WH) tiles[y * WW + x] = t; };
  const get = (x, y) => (x >= 0 && y >= 0 && x < WW && y < WH ? tiles[y * WW + x] : T.socle);
  const ph = [r() * 6, r() * 6, r() * 6];
  const surface = new Int16Array(WW);
  for (let x = 0; x < WW; x++) surface[x] = Math.round(52 + Math.sin(x / 23 + ph[0]) * 5 + Math.sin(x / 9 + ph[1]) * 2 + Math.sin(x / 61 + ph[2]) * 7);
  const n1 = valueNoise2(seed + 1);
  const n2 = valueNoise2(seed + 2);
  for (let x = 0; x < WW; x++) {
    const s = surface[x];
    const dirt = 8 + Math.round(n1(x / 8, 3) * 6);
    for (let y = s; y < WH; y++) set(x, y, y === s ? T.herbe : y < s + dirt ? T.terre : T.pierre);
  }
  // grottes : bruit fractal, plus fréquentes en profondeur
  for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
    const s = surface[x];
    if (y < s + 6) continue;
    const depth = (y - s) / (WH - s);
    const v = n1(x / 14, y / 9) * 0.6 + n2(x / 6, y / 6) * 0.4;
    if (v > 0.74 - depth * 0.1) set(x, y, T.air);
  }
  // tunnels « vers »
  for (let k = 0; k < 14; k++) {
    let x = Math.floor(r() * WW);
    let y = surface[x] + 4 + Math.floor(r() * 80);
    let a = r() * Math.PI * 2;
    for (let i = 0; i < 90; i++) {
      a += (r() - 0.5) * 0.6;
      x += Math.round(Math.cos(a) * 1.5);
      y += Math.round(Math.sin(a) * 1.0);
      const rad = 1 + Math.floor(r() * 2);
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (y + dy > surface[Math.max(0, Math.min(WW - 1, x + dx))] + 2) set(x + dx, y + dy, T.air);
    }
  }
  // filons
  const vein = (tile, count, minD, maxD, size) => {
    for (let k = 0; k < count; k++) {
      let x = Math.floor(r() * WW);
      let y = surface[x] + minD + Math.floor(r() * (maxD - minD));
      for (let i = 0; i < size; i++) {
        if (get(x, y) === T.pierre || get(x, y) === T.terre) set(x, y, tile);
        x += Math.floor(r() * 3) - 1;
        y += Math.floor(r() * 3) - 1;
      }
    }
  };
  vein(T.cuivre, 90, 4, 70, 9);
  vein(T.fer, 70, 25, 110, 8);
  vein(T.neonite, 45, 65, 125, 7);
  vein(T.cristal, 30, 90, 128, 5);
  // socle
  for (let x = 0; x < WW; x++) for (let y = WH - 3; y < WH; y++) set(x, y, T.socle);
  // arbres et ruines en surface
  for (let x = 4; x < WW - 4; x++) {
    const s = surface[x];
    if (get(x, s) !== T.herbe) continue;
    if (r() < 0.12 && Math.abs(x - WW / 2) > 4) {
      const hgt = 5 + Math.floor(r() * 5);
      for (let y = s - 1; y >= s - hgt; y--) set(x, y, T.tronc);
      for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4 && get(x + dx, s - hgt + dy) === T.air) set(x + dx, s - hgt + dy, T.feuilles);
      x += 3;
    } else if (r() < 0.025 && Math.abs(x - WW / 2) > 10) {
      // petite ruine en béton
      const w = 6 + Math.floor(r() * 6);
      const hh = 4 + Math.floor(r() * 4);
      for (let dx = 0; dx < w; dx++) {
        for (let dy = 1; dy <= hh; dy++) {
          const edge = dx === 0 || dx === w - 1 || dy === hh;
          if (edge && r() < 0.8) set(x + dx, s - dy + 1 - 1, T.beton);
        }
        set(x + dx, s, T.beton);
      }
      x += w + 2;
    }
  }
  return { tiles, surface };
}

/* ---------- Monde et partie ---------- */

export function newWorld(seed, save = null) {
  const gen = generate(seed);
  const w = {
    seed, tiles: gen.tiles, surface: gen.surface, edits: new Map(), time: 0.3, day: 1,
    player: null, mobs: [], drops: [], shots: [], msgs: [], light: new Float32Array(WW * WH), events: [],
    boss: null, bossDown: false, mining: null, spawnT: 2, stats: { mined: 0, placed: 0, kills: 0, crafted: 0 }
  };
  const sx = Math.floor(WW / 2);
  w.spawn = { x: sx + 0.5, y: gen.surface[sx] - 2 };
  w.player = { x: w.spawn.x, y: w.spawn.y, vx: 0, vy: 0, w: 0.75, h: 1.4, onGround: false, facing: 1, hp: 100, maxHp: 100, inv: [], sel: 0, armor: null, hurtT: 0, regenT: 0, swingT: 0, fallStart: null, useT: 0 };
  const p = w.player;
  p.inv = Array.from({ length: 36 }, () => null);
  if (save) loadSave(w, save);
  else {
    p.inv[0] = { id: "p_bois", n: 1 };
    p.inv[1] = { id: "e_bois", n: 1 };
    p.inv[2] = { id: "torche", n: 8 };
    msg(w, "Bienvenue dans les Profondeurs ! Coupe des arbres, fabrique un établi (inventaire, E) et creuse.", 7);
  }
  return w;
}

export const idx = (x, y) => y * WW + x;
export function tileAt(w, x, y) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || x >= WW || y >= WH) return T.socle;
  if (y < 0) return T.air;
  return w.tiles[idx(x, y)];
}
export function setTile(w, x, y, t) {
  if (x < 0 || y < 0 || x >= WW || y >= WH) return;
  w.tiles[idx(x, y)] = t;
  w.edits.set(idx(x, y), t);
}
const solidAt = (w, x, y) => tileDef(tileAt(w, x, y)).solid;

export function msg(w, text, t = 3) {
  w.msgs.unshift({ text, t });
  w.msgs.length = Math.min(w.msgs.length, 5);
}

/* ---------- Inventaire ---------- */

export function countItem(w, id) { return w.player.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); }
export function addItem(w, id, n = 1) {
  const inv = w.player.inv;
  const max = stackOf(id);
  for (const s of inv) if (s && s.id === id && s.n < max && n > 0) { const k = Math.min(n, max - s.n); s.n += k; n -= k; }
  for (let i = 0; i < inv.length && n > 0; i++) if (!inv[i]) { const k = Math.min(n, max); inv[i] = { id, n: k }; n -= k; }
  return n;   // reste (inventaire plein)
}
export function removeItem(w, id, n = 1) {
  const inv = w.player.inv;
  for (let i = inv.length - 1; i >= 0 && n > 0; i--) {
    const s = inv[i];
    if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv[i] = null; }
  }
}

export function nearStation(w, st) {
  if (!st) return true;
  const p = w.player;
  const id = T[st];
  for (let y = Math.floor(p.y) - 4; y <= Math.floor(p.y) + 5; y++) for (let x = Math.floor(p.x) - 5; x <= Math.floor(p.x) + 5; x++) if (tileAt(w, x, y) === id) return true;
  return false;
}
export const canCraft = (w, rc) => nearStation(w, rc.at) && Object.entries(rc.need).every(([id, n]) => countItem(w, id) >= n);
export function craft(w, i) {
  const rc = RECIPES[i];
  if (!rc || !canCraft(w, rc)) return false;
  for (const [id, n] of Object.entries(rc.need)) removeItem(w, id, n);
  const rest = addItem(w, rc.out, rc.n);
  if (rest) dropItem(w, rc.out, rest, w.player.x, w.player.y);
  w.stats.crafted++;
  w.events.push("craft");
  msg(w, `Fabriqué : ${ITEMS[rc.out].name}${rc.n > 1 ? ` ×${rc.n}` : ""}`);
  return true;
}

export function equip(w, i) {
  const p = w.player;
  const s = p.inv[i];
  if (!s || ITEMS[s.id].kind !== "armor") return false;
  const old = p.armor;
  p.armor = s.id;
  p.inv[i] = old ? { id: old, n: 1 } : null;
  msg(w, `Équipé : ${ITEMS[s.id].name}`);
  return true;
}
export const defense = (w) => (w.player.armor ? ITEMS[w.player.armor].def : 0);

function dropItem(w, id, n, x, y) {
  w.drops.push({ id, n, x, y, vx: (Math.random() - 0.5) * 3, vy: -4, t: 0 });
}

/* ---------- Physique ---------- */

function collide(w, e, dx, dy) {
  // déplacement en X puis en Y, avec petite marche automatique d'une tuile
  const tryMove = (nx, ny) => {
    for (let y = Math.floor(ny); y <= Math.floor(ny + e.h - 0.001); y++) for (let x = Math.floor(nx); x <= Math.floor(nx + e.w - 0.001); x++) if (solidAt(w, x, y)) return false;
    return true;
  };
  if (dx) {
    if (tryMove(e.x + dx, e.y)) e.x += dx;
    else if (e.onGround && e.canStep && tryMove(e.x + dx, e.y - 1.01)) { e.y -= 1.01; e.x += dx; }
    else { e.vx = 0; e.blocked = true; }
  }
  e.onGround = false;
  if (dy) {
    if (tryMove(e.x, e.y + dy)) e.y += dy;
    else {
      if (dy > 0) { e.y = Math.floor(e.y + e.h + dy) - e.h - 0.0001; e.onGround = true; }
      else e.y = Math.floor(e.y) + 0.0001;
      e.vy = 0;
    }
  }
  if (!e.onGround && e.vy === 0 && !tryMove(e.x, e.y + 0.05)) e.onGround = true;
}

/* ---------- Lumière ---------- */

export const daylight = (w) => {
  const t = w.time;  // 0..1 : 0,25 = midi, 0,75 = minuit
  const v = Math.cos((t - 0.25) * Math.PI * 2);
  return Math.max(0.12, Math.min(1, 0.55 + v * 0.6));
};
export const isNight = (w) => daylight(w) < 0.35;

// Calcule la lumière dans le rectangle [x0, x1] × [y0, y1] (zone visible + marge).
export function computeLight(w, x0, y0, x1, y1) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(WW - 1, x1); y1 = Math.min(WH - 1, y1);
  const L = w.light;
  const sun = daylight(w);
  const q = [];
  for (let x = x0; x <= x1; x++) {
    let lit = sun;
    for (let y = 0; y <= y1; y++) {
      const t = w.tiles[idx(x, y)];
      const def = TILES[t];
      if (y >= y0) {
        let v = lit;
        if (def.light) v = Math.max(v, def.light);
        L[idx(x, y)] = v;
        if (v > 0.05) q.push(idx(x, y));
      }
      if (def.solid) lit *= 0.68;
      else if (t === T.feuilles) lit *= 0.85;
      else if (y > w.surface[x] + 2) lit *= 0.8;
    }
  }
  // le joueur éclaire un peu autour de lui
  const p = w.player;
  const pi = idx(Math.floor(p.x), Math.max(0, Math.floor(p.y)));
  if (L[pi] < 0.45) { L[pi] = 0.45; q.push(pi); }
  for (let i = 0; i < q.length; i++) {
    const k = q[i];
    const x = k % WW;
    const y = (k / WW) | 0;
    const v = L[k];
    const drop = TILES[w.tiles[k]].solid ? 0.16 : 0.08;
    const nv = v - drop;
    if (nv <= 0.03) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
      const nk = idx(nx, ny);
      if (L[nk] < nv) { L[nk] = nv; q.push(nk); }
    }
  }
}
export const lightAt = (w, x, y) => (x < 0 || y < 0 || x >= WW || y >= WH ? 1 : w.light[idx(Math.floor(x), Math.floor(y))]);

/* ---------- Ennemis ---------- */

export const MOBS = {
  rodeur: { name: "Rôdeur", hp: 45, dmg: 14, speed: 3.2, w: 0.8, h: 1.5, walker: true, drop: [["puce", 0.4]] },
  gelee: { name: "Gelée toxique", hp: 22, dmg: 9, speed: 2.5, w: 0.9, h: 0.7, hopper: true, drop: [["gel", 1]] },
  drone: { name: "Drone de grotte", hp: 32, dmg: 11, speed: 4, w: 0.8, h: 0.6, flyer: true, drop: [["puce", 0.7], ["cuivre", 0.3]] },
  mere: { name: "Drone-mère", hp: 1400, dmg: 26, speed: 7, w: 3, h: 2, flyer: true, boss: true, drop: [] }
};

function spawnMobs(w, dt) {
  w.spawnT -= dt;
  if (w.spawnT > 0) return;
  w.spawnT = 1.5;
  const p = w.player;
  const night = isNight(w);
  const deep = p.y > w.surface[Math.floor(p.x)] + 12;
  const max = deep ? 6 : night ? 7 : 3;
  if (w.mobs.filter((m) => !m.boss).length >= max) return;
  for (let tries = 0; tries < 12; tries++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = Math.floor(p.x + side * (14 + Math.random() * 14));
    if (x < 2 || x > WW - 3) continue;
    let type;
    let y;
    if (deep) {
      y = Math.floor(p.y + (Math.random() - 0.5) * 20);
      if (y < 2 || y > WH - 5) continue;
      if (tileAt(w, x, y) !== T.air || tileAt(w, x, y - 1) !== T.air || lightAt(w, x, y) > 0.5) continue;
      type = y > w.surface[x] + 40 && Math.random() < 0.6 ? "drone" : Math.random() < 0.5 ? "gelee" : "drone";
    } else {
      y = w.surface[x] - 1;
      while (y > 0 && tileAt(w, x, y) !== T.air) y--;
      while (y < WH - 2 && tileAt(w, x, y + 1) === T.air) y++;
      if (tileAt(w, x, y - 1) !== T.air) continue;
      type = night ? (Math.random() < 0.65 ? "rodeur" : "gelee") : "gelee";
      if (!night && Math.random() < 0.6) return;
    }
    const d = MOBS[type];
    w.mobs.push({ type, x: x + 0.1, y: y + 1 - d.h, vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, hurtT: 0, hopT: Math.random(), atkT: 0, onGround: false, canStep: d.walker, facing: -side });
    return;
  }
}

export function summonBoss(w) {
  if (w.boss) { msg(w, "La Drone-mère est déjà là !"); return false; }
  if (!isNight(w)) { msg(w, "La balise ne fonctionne que la nuit."); return false; }
  const p = w.player;
  const d = MOBS.mere;
  w.boss = { type: "mere", x: p.x - 12, y: p.y - 10, vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, hurtT: 0, phase: 0, t: 0, atkT: 2, boss: true, onGround: false };
  w.mobs.push(w.boss);
  msg(w, "La Drone-mère s'éveille !", 4);
  w.events.push("boss");
  return true;
}

function hurtPlayer(w, dmg) {
  const p = w.player;
  if (p.hurtT > 0 || p.dead) return;
  const real = Math.max(1, Math.round(dmg - defense(w) / 2));
  p.hp -= real;
  p.hurtT = 0.7;
  p.regenT = 6;
  w.events.push("hurt");
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = 3;
    msg(w, "Tu t'es effondré… tu te réveilles au point de départ.", 4);
    w.events.push("die");
  }
}

function hitMob(w, m, dmg, kx) {
  if (m.hurtT > 0) return;
  m.hp -= dmg;
  m.hurtT = 0.25;
  if (!m.boss) { m.vx = kx * 7; m.vy = -5; }
  w.events.push("hit");
  if (m.hp <= 0) {
    m.dead = true;
    w.stats.kills++;
    for (const [id, chance] of MOBS[m.type].drop) if (Math.random() < chance) dropItem(w, id, id === "gel" ? 1 + Math.floor(Math.random() * 3) : 1, m.x + m.w / 2, m.y);
    if (m.boss) {
      w.boss = null;
      w.bossDown = true;
      dropItem(w, "cristal", 10, m.x + 1, m.y);
      dropItem(w, "l_neon", 8, m.x + 1.5, m.y);
      msg(w, "La Drone-mère est détruite !", 5);
      w.events.push("bossdown");
    } else w.events.push("kill");
  }
}

function updateMob(w, m, dt) {
  const def = MOBS[m.type];
  const p = w.player;
  const dx = p.x + p.w / 2 - (m.x + m.w / 2);
  const dy = p.y + p.h / 2 - (m.y + m.h / 2);
  m.hurtT = Math.max(0, m.hurtT - dt);
  m.atkT = Math.max(0, (m.atkT || 0) - dt);
  m.facing = Math.sign(dx) || 1;
  if (m.boss) {
    // la Drone-mère tourne autour du joueur, fonce sur lui, puis tire des salves
    m.t += dt;
    const ang = m.t * 0.9;
    const tx = p.x + Math.cos(ang) * 9 - m.w / 2;
    const ty = p.y - 6 + Math.sin(ang * 1.3) * 3;
    if (m.dash > 0) { m.dash -= dt; }
    else { m.vx += (tx - m.x) * dt * 2.2; m.vy += (ty - m.y) * dt * 2.2; m.vx *= 0.96; m.vy *= 0.96; }
    if (m.atkT <= 0) {
      if (m.hp < MOBS.mere.hp / 2 && Math.random() < 0.5) {
        const l = Math.hypot(dx, dy) || 1;
        m.vx = (dx / l) * 18; m.vy = (dy / l) * 18; m.dash = 0.55; m.atkT = 2.2;
        w.events.push("dash");
      } else {
        for (let i = -2; i <= 2; i++) {
          const a = Math.atan2(dy, dx) + i * 0.18;
          w.shots.push({ x: m.x + m.w / 2, y: m.y + m.h / 2, vx: Math.cos(a) * 10, vy: Math.sin(a) * 10, dmg: 16, life: 3 });
        }
        m.atkT = m.hp < MOBS.mere.hp / 2 ? 1.3 : 1.8;
        w.events.push("bossshot");
      }
    }
    m.x += m.vx * dt; m.y += m.vy * dt;
  } else if (def.flyer) {
    const l = Math.hypot(dx, dy) || 1;
    const sp = Math.hypot(dx, dy) < 22 ? def.speed : def.speed * 0.3;
    m.vx += ((dx / l) * sp - m.vx) * dt * 3 + Math.sin(performance.now() / 300 + m.x) * dt;
    m.vy += ((dy / l) * sp - m.vy) * dt * 3;
    collide(w, m, m.vx * dt, m.vy * dt);
  } else {
    m.vy = Math.min(30, m.vy + 50 * dt);
    if (def.hopper) {
      m.hopT -= dt;
      if (m.onGround) { m.vx *= 0.8; if (m.hopT <= 0 && Math.abs(dx) < 25) { m.vy = -11 - Math.random() * 4; m.vx = Math.sign(dx) * def.speed * 1.4; m.hopT = 1 + Math.random(); } }
    } else {
      const target = Math.abs(dx) < 30 ? Math.sign(dx) * def.speed : 0;
      m.vx += (target - m.vx) * dt * 6;
      if (m.blocked && m.onGround) m.vy = -13;
    }
    m.blocked = false;
    collide(w, m, m.vx * dt, m.vy * dt);
  }
  // contact
  const pb = { x: p.x, y: p.y, w: p.w, h: p.h };
  if (!p.dead && pb.x < m.x + m.w && pb.x + pb.w > m.x && pb.y < m.y + m.h && pb.y + pb.h > m.y) hurtPlayer(w, def.dmg);
  if (!m.boss && (Math.abs(dx) > 60 || m.y > WH)) m.dead = true;
}

/* ---------- Mise à jour ---------- */

// input : { left, right, jump, use (maintenu), aim: { x, y } (en tuiles, monde), hot (index 0-8 ou null) }
export function update(w, input, dt) {
  w.events = [];
  for (const m of w.msgs) m.t -= dt;
  w.msgs = w.msgs.filter((m) => m.t > 0);
  w.time = (w.time + dt / 480) % 1;          // une journée complète = 8 minutes
  if (w.time < dt / 480) { w.day++; }
  const p = w.player;
  if (input.hot !== null && input.hot !== undefined) p.sel = input.hot;

  if (p.dead) {
    p.dead -= dt;
    if (p.dead <= 0) { p.dead = 0; p.hp = p.maxHp; p.x = w.spawn.x; p.y = w.spawn.y; p.vx = 0; p.vy = 0; p.fallStart = null; }
    return w.events;
  }
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.regenT = Math.max(0, p.regenT - dt);
  if (!p.regenT && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 2);

  // déplacement
  const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (move) p.facing = move;
  p.vx += (move * 7 - p.vx) * Math.min(1, dt * (p.onGround ? 14 : 6));
  p.vy = Math.min(32, p.vy + 52 * dt);
  if (input.jump && p.onGround) { p.vy = -19.5; w.events.push("jump"); }
  if (!input.jump && p.vy < -6) p.vy += 60 * dt;     // saut plus court si on relâche
  p.canStep = true;
  const wasGround = p.onGround;
  collide(w, p, p.vx * dt, p.vy * dt);
  // dégâts de chute
  if (!p.onGround && p.fallStart === null && p.vy > 0) p.fallStart = p.y;
  if (p.onGround && !wasGround && p.fallStart !== null) {
    const fall = p.y - p.fallStart;
    if (fall > 12) hurtPlayer(w, Math.round((fall - 12) * 6));
    p.fallStart = null;
  }
  if (p.onGround) p.fallStart = null;
  if (p.y > WH) { p.y = w.spawn.y; p.x = w.spawn.x; }

  // utiliser l'objet en main
  p.swingT = Math.max(0, p.swingT - dt);
  p.useT = Math.max(0, p.useT - dt);
  const slot = p.inv[p.sel];
  const item = slot ? ITEMS[slot.id] : null;
  const ax = Math.floor(input.aim?.x ?? p.x);
  const ay = Math.floor(input.aim?.y ?? p.y);
  const reach = Math.hypot(ax + 0.5 - (p.x + p.w / 2), ay + 0.5 - (p.y + p.h / 2)) <= 5.5;
  if (input.aim) p.facing = input.aim.x < p.x + p.w / 2 ? -1 : 1;
  if (input.use && item) {
    if (item.kind === "pick") mine(w, ax, ay, item, dt, reach);
    else if (item.kind === "sword" && p.swingT <= 0) swing(w, item);
    else if (item.kind === "block" && p.useT <= 0 && reach) place(w, ax, ay, slot);
    else if (item.kind === "potion" && p.useT <= 0 && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + item.heal); removeItem(w, slot.id, 1); p.useT = 1; w.events.push("heal"); }
    else if (item.kind === "summon" && p.useT <= 0) { p.useT = 1; if (summonBoss(w)) removeItem(w, slot.id, 1); }
  } else if (!input.use) w.mining = null;

  // objets au sol : attirés par le joueur
  for (const d of w.drops) {
    d.t += dt;
    const dx = p.x + p.w / 2 - d.x;
    const dy = p.y + p.h / 2 - d.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3 && d.t > 0.4) { d.vx = (dx / dist) * 12; d.vy = (dy / dist) * 12; }
    else { d.vy = Math.min(15, d.vy + 30 * dt); d.vx *= 0.95; }
    const nx = d.x + d.vx * dt;
    const ny = d.y + d.vy * dt;
    if (solidAt(w, nx, ny) && dist >= 3) { d.vx = 0; d.vy = 0; } else { d.x = nx; d.y = ny; }
    if (dist < 0.8 && d.t > 0.4) { const rest = addItem(w, d.id, d.n); if (rest < d.n) w.events.push("pickup"); d.n = rest; if (!rest) d.gone = true; }
  }
  w.drops = w.drops.filter((d) => !d.gone);

  // ennemis et tirs
  spawnMobs(w, dt);
  for (const m of w.mobs) updateMob(w, m, dt);
  w.mobs = w.mobs.filter((m) => !m.dead);
  if (w.boss && !isNight(w) && w.boss.hp > 0) { msg(w, "Le jour se lève : la Drone-mère s'enfuit."); w.mobs = w.mobs.filter((m) => m !== w.boss); w.boss = null; }
  for (const s of w.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (solidAt(w, s.x, s.y)) s.life = 0;
    if (s.x > p.x && s.x < p.x + p.w && s.y > p.y && s.y < p.y + p.h) { hurtPlayer(w, s.dmg); s.life = 0; }
  }
  w.shots = w.shots.filter((s) => s.life > 0);
  return w.events;
}

function mine(w, x, y, pick, dt, reach) {
  const t = tileAt(w, x, y);
  const def = tileDef(t);
  if (!reach || t === T.air) { w.mining = null; return; }
  if (def.power > pick.power) { if (!w.mining || w.mining.x !== x || w.mining.y !== y) msg(w, `Il faut une meilleure pioche pour : ${def.name}`, 1.5); w.mining = { x, y, p: 0, blocked: true }; return; }
  if (!w.mining || w.mining.x !== x || w.mining.y !== y) w.mining = { x, y, p: 0 };
  w.mining.p += (pick.speed * dt) / def.hard;
  if (Math.random() < dt * 8) w.events.push("dig");
  if (w.mining.p >= 1) {
    setTile(w, x, y, T.air);
    if (def.drop) dropItem(w, def.drop, 1, x + 0.5, y + 0.5);
    // un arbre coupé à la base tombe en entier
    if (t === T.tronc) for (let yy = y - 1; yy > y - 14; yy--) {
      const a = tileAt(w, x, yy);
      if (a !== T.tronc && a !== T.feuilles) break;
      if (a === T.tronc) dropItem(w, "bois", 1, x + 0.5, yy + 0.5);
      setTile(w, x, yy, T.air);
      for (const dx of [-2, -1, 1, 2]) if (tileAt(w, x + dx, yy) === T.feuilles) setTile(w, x + dx, yy, T.air);
    }
    w.mining = null;
    w.stats.mined++;
    w.events.push("break");
  }
}

function swing(w, sword) {
  const p = w.player;
  p.swingT = 0.35;
  w.events.push("swing");
  const cx = p.x + p.w / 2 + p.facing * 1.2;
  const cy = p.y + p.h / 2;
  for (const m of w.mobs) {
    const mx = m.x + m.w / 2;
    const my = m.y + m.h / 2;
    if (Math.abs(mx - cx) < 1.4 + m.w / 2 && Math.abs(my - cy) < 1.4 + m.h / 2) hitMob(w, m, sword.dmg, p.facing);
  }
}

function place(w, x, y, slot) {
  const item = ITEMS[slot.id];
  if (tileAt(w, x, y) !== T.air) return;
  const def = tileDef(item.tile);
  const p = w.player;
  if (def.solid && x + 1 > p.x && x < p.x + p.w && y + 1 > p.y && y < p.y + p.h) return;
  // il faut un appui : un bloc voisin (les torches et meubles peuvent se poser contre un mur)
  const neighbor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileDef(tileAt(w, x + dx, y + dy)).solid);
  if (!neighbor) return;
  setTile(w, x, y, item.tile);
  removeItem(w, slot.id, 1);
  p.useT = 0.12;
  w.stats.placed++;
  w.events.push("place");
}

/* ---------- Sauvegarde ---------- */

export function serialize(w) {
  const p = w.player;
  let edits = "";
  for (const [k, t] of w.edits) edits += `${k.toString(36)}.${t.toString(36)};`;
  return {
    seed: w.seed, edits, time: w.time, day: w.day, bossDown: w.bossDown, stats: w.stats,
    p: { x: p.x, y: p.y, hp: p.hp, sel: p.sel, armor: p.armor, inv: p.inv.map((s) => (s ? [s.id, s.n] : 0)) }
  };
}

function loadSave(w, s) {
  if (typeof s.edits === "string") for (const part of s.edits.split(";")) {
    if (!part) continue;
    const [k, t] = part.split(".");
    const kk = parseInt(k, 36);
    const tt = parseInt(t, 36);
    if (kk >= 0 && kk < WW * WH && TILES[tt]) { w.tiles[kk] = tt; w.edits.set(kk, tt); }
  }
  w.time = Number(s.time) % 1 || 0.3;
  w.day = Math.max(1, Math.floor(s.day) || 1);
  w.bossDown = !!s.bossDown;
  if (s.stats) for (const k of Object.keys(w.stats)) w.stats[k] = Math.max(0, Math.floor(s.stats[k]) || 0);
  const p = w.player;
  if (s.p) {
    p.x = Number(s.p.x) || p.x; p.y = Number(s.p.y) || p.y;
    p.hp = Math.min(p.maxHp, Math.max(1, Number(s.p.hp) || p.maxHp));
    p.sel = Math.min(8, Math.max(0, Math.floor(s.p.sel) || 0));
    p.armor = ITEMS[s.p.armor]?.kind === "armor" ? s.p.armor : null;
    if (Array.isArray(s.p.inv)) p.inv = Array.from({ length: 36 }, (_, i) => {
      const v = s.p.inv[i];
      return Array.isArray(v) && ITEMS[v[0]] && v[1] > 0 ? { id: v[0], n: Math.min(stackOf(v[0]), Math.floor(v[1])) } : null;
    });
  }
  // si le joueur est coincé dans un bloc, on le remet au départ
  if (solidAt(w, p.x + 0.3, p.y + 0.5)) { p.x = w.spawn.x; p.y = w.spawn.y; }
  msg(w, `Jour ${w.day}. Bon retour dans les Profondeurs !`, 4);
}

export function freshSurvival() { return { world: null, worlds: 0, bossKills: 0, bestDepth: 0, rewardedDepth: 0 }; }
export function sanitizeSurvival(raw) {
  const s = freshSurvival();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["worlds", "bossKills", "bestDepth", "rewardedDepth"]) s[k] = Math.max(0, Math.floor(Number(raw[k])) || 0);
  if (raw.world && typeof raw.world === "object" && Number.isFinite(Number(raw.world.seed))) s.world = raw.world;
  return s;
}
