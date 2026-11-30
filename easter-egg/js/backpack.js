// js/backpack.js — « Sac de Contrebande » : autobattler d'inventaire façon Backpack Battles (logique pure, sans DOM).
//
// Une partie : on achète des objets à la boutique, on les range dans ses sacs (grille 9×7), puis le combat se joue
// tout seul contre un autre mercenaire. 10 victoires pour gagner, 5 défaites et c'est fini.
//   - un objet ne peut être posé que sur les cases de tes sacs, sans chevaucher un autre objet ;
//   - les objets qui se touchent se donnent des bonus (pierre à aiguiser + arme…) et peuvent fusionner (recettes) ;
//   - le combat est simulé à l'avance (pas de 0,1 s) puis rejoué à l'écran.
// La partie est un objet JSON sauvegardé dans wallet.data.backpack.run. Le hasard est reproductible (graine).

import { ITEMS, itemById, RECIPES, CLASSES, classById, RIVALS, RARITY } from "./backpack-data.js";

export { ITEMS, itemById, RECIPES, CLASSES, classById, RARITY };

export const BOARD_W = 9;
export const BOARD_H = 7;
export const WINS_NEEDED = 10;
export const LIVES = 5;
export const SHOP_SIZE = 5;
const DT = 0.1;
const MAX_TIME = 120;

/* ---------- Hasard ---------- */

export function rand(o) {
  let t = (o.seed = (o.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (o, a, b) => a + Math.floor(rand(o) * (b - a + 1));
const pick = (o, list) => list[Math.floor(rand(o) * list.length)];

/* ---------- Formes ---------- */

const SHAPE_CACHE = new Map();
// Cases occupées par un objet (décalages [x, y]) pour une rotation 0-3 (quart de tour horaire).
export function cellsOf(id, rot = 0) {
  const key = `${id}:${rot & 3}`;
  if (SHAPE_CACHE.has(key)) return SHAPE_CACHE.get(key);
  const def = itemById(id);
  let cells = [];
  def.shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "X") cells.push([x, y]); }));
  for (let r = 0; r < (rot & 3); r++) cells = cells.map(([x, y]) => [-y, x]);
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  cells = cells.map(([x, y]) => [x - mx, y - my]);
  SHAPE_CACHE.set(key, cells);
  return cells;
}
export const sizeOf = (id, rot = 0) => {
  const c = cellsOf(id, rot);
  return { w: Math.max(...c.map((p) => p[0])) + 1, h: Math.max(...c.map((p) => p[1])) + 1 };
};
const absCells = (o) => cellsOf(o.id, o.rot).map(([dx, dy]) => [o.x + dx, o.y + dy]);
const key = (x, y) => `${x},${y}`;

/* ---------- Placement ---------- */

// Carte des cases de sac : "x,y" → uid du sac.
export function bagMap(b, exclude = null) {
  const m = new Map();
  for (const bag of b.bags) if (bag.uid !== exclude) for (const [x, y] of absCells(bag)) m.set(key(x, y), bag.uid);
  return m;
}
export function itemMap(b, exclude = null) {
  const m = new Map();
  for (const it of b.items) if (it.uid !== exclude) for (const [x, y] of absCells(it)) m.set(key(x, y), it.uid);
  return m;
}
const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;

export function canPlace(b, id, x, y, rot, exclude = null) {
  const def = itemById(id);
  const cells = cellsOf(id, rot).map(([dx, dy]) => [x + dx, y + dy]);
  if (!cells.every(([cx, cy]) => inBoard(cx, cy))) return false;
  if (def.bag) {
    const bm = bagMap(b, exclude);
    return cells.every(([cx, cy]) => !bm.has(key(cx, cy)));
  }
  const bm = bagMap(b);
  const im = itemMap(b, exclude);
  return cells.every(([cx, cy]) => bm.has(key(cx, cy)) && !im.has(key(cx, cy)));
}

// Objets entièrement rangés dans un sac donné.
function itemsInBag(b, bag) {
  const cells = new Set(absCells(bag).map(([x, y]) => key(x, y)));
  return b.items.filter((it) => absCells(it).every(([x, y]) => cells.has(key(x, y))));
}

/* =====================================================================
   Partie
===================================================================== */

export function freshBackpack() {
  return { run: null, stats: { runs: 0, victories: 0, bestWins: 0, fights: 0, won: 0, perfect: 0, byClass: {} } };
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export function sanitizeBackpack(raw) {
  const s = freshBackpack();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["runs", "victories", "bestWins", "fights", "won", "perfect"]) s.stats[k] = Math.max(0, Math.floor(num(raw.stats?.[k])));
  if (raw.stats?.byClass && typeof raw.stats.byClass === "object") for (const c of CLASSES) s.stats.byClass[c.id] = Math.max(0, Math.floor(num(raw.stats.byClass[c.id])));
  s.run = sanitizeRun(raw.run);
  return s;
}
function sanitizeRun(r) {
  if (!r || typeof r !== "object") return null;
  try {
    if (!["shop", "over", "won"].includes(r.phase) || !CLASSES.some((c) => c.id === r.cls)) return null;
    const okObj = (o) => o && itemById(o.id) && Number.isInteger(o.uid);
    r.bags = (r.bags || []).filter((o) => okObj(o) && itemById(o.id).bag);
    r.items = (r.items || []).filter((o) => okObj(o) && !itemById(o.id).bag);
    r.stash = (r.stash || []).filter(okObj);
    // tout ce qui est mal placé repart dans la réserve
    for (const it of [...r.items]) {
      const others = { bags: r.bags, items: r.items.filter((o) => o !== it) };
      if (!canPlace(others, it.id, it.x, it.y, it.rot || 0)) { r.items.splice(r.items.indexOf(it), 1); r.stash.push({ uid: it.uid, id: it.id, rot: it.rot || 0 }); }
    }
    r.gold = Math.max(0, Math.floor(num(r.gold)));
    r.seed = num(r.seed, 1) >>> 0;
    if (!r.shop || !Array.isArray(r.shop.slots)) r.shop = { slots: [], rerolls: 0 };
    r.shop.slots = r.shop.slots.filter((s) => s && itemById(s.id));
    return r;
  } catch {
    return null;
  }
}

export function newRun(cls, seed = (Math.random() * 2 ** 32) >>> 0) {
  const c = classById(cls);
  const run = {
    v: 1, seed: seed >>> 0, cls: c.id, round: 1, wins: 0, lives: LIVES, gold: 12, phase: "shop",
    bags: [], items: [], stash: [], nextUid: 1, shop: null, log: [], streak: 0,
    stats: { dmg: 0, taken: 0, crafted: 0 }
  };
  run.bags.push({ uid: run.nextUid++, id: "b_sacoche", x: 3, y: 2, rot: 0 });
  run.items.push({ uid: run.nextUid++, id: c.start, x: 3, y: 2, rot: 0 });
  if (!canPlace({ bags: run.bags, items: [] }, c.start, 3, 2, 0)) { run.items.pop(); run.stash.push({ uid: run.nextUid++, id: c.start, rot: 0 }); }
  rollShop(run, true);
  return run;
}

/* ---------- Boutique ---------- */

// Probabilités des raretés selon la manche.
function rarityWeights(round) {
  return [
    Math.max(15, 80 - 7 * round),
    Math.min(40, 20 + 3 * round),
    Math.min(30, Math.max(0, (round - 2) * 5)),
    Math.min(15, Math.max(0, (round - 5) * 3)),
    Math.min(6, Math.max(0, round - 8))
  ];
}
function rollRarity(o, round) {
  const w = rarityWeights(round);
  let r = rand(o) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i + 1; }
  return 1;
}
const shopPool = (cls) => ITEMS.filter((it) => !it.noShop && (!it.cls || it.cls === cls));
function rollItemId(o, cls, round, { bag = null } = {}) {
  const pool = shopPool(cls);
  for (let tries = 0; tries < 20; tries++) {
    const r = rollRarity(o, round);
    const list = pool.filter((it) => it.rarity === r && (bag === null || !!it.bag === bag));
    if (list.length) return pick(o, list).id;
  }
  return pick(o, pool.filter((it) => bag === null || !!it.bag === bag)).id;
}

export function rollShop(run, fresh = false) {
  const keep = (run.shop?.slots || []).filter((s) => s.locked && !s.sold);
  const slots = [...keep];
  while (slots.length < SHOP_SIZE) {
    const wantBag = slots.length === 0 && !keep.length && rand(run) < 0.4;
    const id = rollItemId(run, run.cls, run.round, wantBag ? { bag: true } : {});
    const def = itemById(id);
    const sale = rand(run) < 0.1;
    slots.push({ id, price: sale ? Math.max(1, Math.ceil(def.price / 2)) : def.price, sale, locked: false, sold: false });
  }
  run.shop = { slots, rerolls: fresh ? 0 : run.shop?.rerolls || 0 };
}
export const rerollCost = (run) => 1 + Math.floor((run.shop?.rerolls || 0) / 4);

export function reroll(run) {
  if (run.phase !== "shop") return "Boutique fermée.";
  const cost = rerollCost(run);
  if (run.gold < cost) return "Pas assez d'€$.";
  run.gold -= cost;
  run.shop.rerolls += 1;
  rollShop(run);
  return null;
}
export function toggleLock(run, i) {
  const s = run.shop.slots[i];
  if (s && !s.sold) s.locked = !s.locked;
}

export function buy(run, i) {
  const s = run.shop?.slots[i];
  if (!s || s.sold) return "Déjà vendu.";
  if (run.gold < s.price) return "Pas assez d'€$.";
  run.gold -= s.price;
  s.sold = true;
  s.locked = false;
  const obj = { uid: run.nextUid++, id: s.id, rot: 0 };
  // essai de rangement automatique ; sinon, dans la réserve
  if (!autoPlace(run, obj)) run.stash.push(obj);
  return null;
}

export const sellPrice = (id) => Math.max(1, Math.floor(itemById(id).price / 2));

// Trouve un objet (posé, sac ou réserve).
export function findObj(run, uid) {
  for (const list of ["items", "bags", "stash"]) {
    const o = run[list].find((x) => x.uid === uid);
    if (o) return { o, list };
  }
  return null;
}

export function sell(run, uid) {
  const f = findObj(run, uid);
  if (!f) return "Introuvable.";
  if (f.list === "bags" && itemsInBag(run, f.o).length) return "Vide ce sac avant de le vendre.";
  run[f.list].splice(run[f.list].indexOf(f.o), 1);
  run.gold += sellPrice(f.o.id);
  return null;
}

// Pose un objet (ou un sac, avec son contenu) en (x, y) avec la rotation rot.
export function place(run, uid, x, y, rot) {
  const f = findObj(run, uid);
  if (!f) return "Introuvable.";
  const def = itemById(f.o.id);
  if (def.bag) {
    const moving = f.list === "bags";
    if (!canPlace(run, f.o.id, x, y, rot, moving ? uid : null)) return "Ce sac ne rentre pas ici.";
    const carried = moving ? itemsInBag(run, f.o) : [];
    const dx = x - (f.o.x ?? 0);
    const dy = y - (f.o.y ?? 0);
    if (moving && rot !== (f.o.rot || 0) && carried.length) return "Vide ce sac avant de le tourner.";
    const target = { uid, id: f.o.id, x, y, rot };
    run[f.list].splice(run[f.list].indexOf(f.o), 1);
    run.bags.push(target);
    for (const it of carried) { it.x += dx; it.y += dy; }
    // les objets qui ne tiennent plus (coupés par le déplacement) retournent dans la réserve
    for (const it of [...run.items]) {
      const ok = canPlace({ bags: run.bags, items: run.items.filter((o) => o !== it) }, it.id, it.x, it.y, it.rot);
      if (!ok) { run.items.splice(run.items.indexOf(it), 1); run.stash.push({ uid: it.uid, id: it.id, rot: it.rot }); }
    }
    return null;
  }
  if (!canPlace(run, f.o.id, x, y, rot, f.list === "items" ? uid : null)) return "Ça ne rentre pas ici.";
  run[f.list].splice(run[f.list].indexOf(f.o), 1);
  run.items.push({ uid, id: f.o.id, x, y, rot });
  return null;
}

// Remet un objet dans la réserve (un sac emporte son contenu avec lui).
export function toStash(run, uid) {
  const f = findObj(run, uid);
  if (!f || f.list === "stash") return;
  if (f.list === "bags") for (const it of itemsInBag(run, f.o)) { run.items.splice(run.items.indexOf(it), 1); run.stash.push({ uid: it.uid, id: it.id, rot: it.rot }); }
  run[f.list].splice(run[f.list].indexOf(f.o), 1);
  run.stash.push({ uid, id: f.o.id, rot: f.o.rot || 0 });
}

// Cherche une place libre (toutes rotations). Pour un sac : collé aux autres sacs si possible.
function autoPlace(b, obj) {
  const def = itemById(obj.id);
  const spots = [];
  for (let rot = 0; rot < 4; rot++) for (let y = 0; y < BOARD_H; y++) for (let x = 0; x < BOARD_W; x++) {
    if (!canPlace(b, obj.id, x, y, rot)) continue;
    if (def.bag) {
      const bm = bagMap(b);
      const touch = cellsOf(obj.id, rot).some(([dx, dy]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => bm.has(key(x + dx + ax, y + dy + ay))));
      spots.push({ x, y, rot, score: (touch ? 0 : 100) + Math.abs(x - 3) + Math.abs(y - 2) });
    } else {
      return place2(b, obj, x, y, rot);
    }
  }
  if (!spots.length) return false;
  spots.sort((a, b2) => a.score - b2.score);
  return place2(b, obj, spots[0].x, spots[0].y, spots[0].rot);
}
function place2(b, obj, x, y, rot) {
  const def = itemById(obj.id);
  (def.bag ? b.bags : b.items).push({ uid: obj.uid, id: obj.id, x, y, rot });
  return true;
}

/* ---------- Recettes ---------- */

const adjacent = (a, b) => {
  const cb = new Set(absCells(b).map(([x, y]) => key(x, y)));
  return absCells(a).some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cb.has(key(x + dx, y + dy))));
};

// Fusionne les paires d'objets qui se touchent. Renvoie la liste des créations.
export function craft(run) {
  const made = [];
  let again = true;
  while (again) {
    again = false;
    for (const rc of RECIPES) {
      const as = run.items.filter((it) => it.id === rc.a);
      for (const a of as) {
        const b = run.items.find((it) => it.id === rc.b && it !== a && adjacent(a, it));
        if (!b) continue;
        run.items.splice(run.items.indexOf(a), 1);
        run.items.splice(run.items.indexOf(b), 1);
        const obj = { uid: run.nextUid++, id: rc.out, rot: a.rot };
        if (canPlace(run, rc.out, a.x, a.y, a.rot)) run.items.push({ ...obj, x: a.x, y: a.y });
        else if (!autoPlace(run, obj)) run.stash.push(obj);
        made.push(rc.out);
        run.stats.crafted += 1;
        again = true;
        break;
      }
      if (again) break;
    }
  }
  return made;
}

/* =====================================================================
   Combat
===================================================================== */

const STATUS = ["block", "toxine", "brulure", "regen", "overclock", "gel", "chance", "epines", "ram", "armure"];
export const STATUS_INFO = {
  block: { icon: "🛡", name: "Blocage", color: "#9be7ff" }, toxine: { icon: "☠", name: "Toxine", color: "#5dffb0" },
  brulure: { icon: "🔥", name: "Brûlure", color: "#ff7a3d" }, regen: { icon: "✚", name: "Régénération", color: "#7dff7d" },
  overclock: { icon: "⏩", name: "Overclock", color: "#ffd34d" }, gel: { icon: "❄", name: "Gel", color: "#8ad8ff" },
  chance: { icon: "🍀", name: "Chance", color: "#a6ff6b" }, epines: { icon: "🦔", name: "Épines", color: "#ffb0d0" },
  ram: { icon: "⌁", name: "RAM", color: "#3fe0ff" }, armure: { icon: "⛨", name: "Armure", color: "#cfd3e6" }
};

const maxHpFor = (round) => 30 + 12 * (round - 1);

// Statistiques réelles de chaque objet posé (bonus des voisins et des sacs compris). Sert au combat et aux bulles d'info.
export function computeInsts(b) {
  const insts = b.items.map((it) => {
    const def = itemById(it.id);
    return {
      uid: it.uid, id: it.id, def, speed: 1, life: def.w?.life || 0, hits: def.hit ? [def.hit] : [],
      w: def.w ? { ...def.w, dmg: [...def.w.dmg] } : null, cd: def.w?.cd ?? def.every?.cd ?? 0, timer: 0, used: false
    };
  });
  const matches = (inst, cat) => {
    if (cat === "any") return true;
    return inst.def.tags.includes(cat);
  };
  const apply = (inst, mod) => {
    if (mod.speed) inst.speed += mod.speed;
    if (inst.w) {
      if (mod.dmg) { inst.w.dmg[0] += mod.dmg; inst.w.dmg[1] += mod.dmg; }
      if (mod.acc) inst.w.acc = Math.min(1, inst.w.acc + mod.acc);
      if (mod.st) inst.w.st = Math.max(0, inst.w.st + mod.st);
      if (mod.life) inst.life += mod.life;
      if (mod.hit) inst.hits.push(mod.hit);
    }
  };
  // voisins
  for (let i = 0; i < b.items.length; i++) {
    const src = itemById(b.items[i].id);
    if (!src.adj) continue;
    for (let j = 0; j < b.items.length; j++) {
      if (i === j || !adjacent(b.items[i], b.items[j])) continue;
      for (const [cat, mod] of Object.entries(src.adj)) if (matches(insts[j], cat)) apply(insts[j], mod);
    }
  }
  // sacs
  for (const bag of b.bags) {
    const bd = itemById(bag.id);
    if (!bd.inside) continue;
    const inside = new Set(itemsInBag(b, bag).map((it) => it.uid));
    for (const inst of insts) if (inside.has(inst.uid)) for (const [cat, mod] of Object.entries(bd.inside)) if (matches(inst, cat)) apply(inst, mod);
  }
  // nourriture variée : 10 % plus rapide par plat différent
  const foods = new Set(insts.filter((x) => x.def.tags.includes("nourriture")).map((x) => x.id));
  for (const inst of insts) if (inst.def.tags.includes("nourriture")) inst.speed += 0.1 * Math.max(0, foods.size - 1);
  return insts;
}

function makeFighter(b, name, round) {
  const insts = computeInsts(b);
  const F = { name, round, hp: 0, maxHp: maxHpFor(round), st: 5, stmax: 5, crit: 0, acc: 0, dmgMul: 1, peste: 0, insts, toxT: 0, regT: 0, burnT: 0 };
  for (const k of STATUS) F[k] = 0;
  for (const inst of insts) {
    const s = inst.def.start;
    if (!s) continue;
    if (s.hp) F.maxHp += s.hp;
    if (s.stmax) { F.stmax += s.stmax; }
    if (s.crit) F.crit += s.crit;
    if (s.acc) F.acc += s.acc;
    if (s.peste) F.peste = 1;
  }
  F.hp = F.maxHp;
  F.st = F.stmax;
  return F;
}

// Simule le combat. Renvoie { winner: "a" | "b" | "draw", frames, events, duration }.
export function simulate(bA, bB, round, seed, names = ["Toi", "Rival"]) {
  const rng = { seed: seed >>> 0 };
  const A = makeFighter(bA, names[0], round);
  const B = makeFighter(bB, names[1], round);
  const events = [];
  const frames = [];
  let t = 0;
  const side = (F) => (F === A ? "a" : "b");
  const other = (F) => (F === A ? B : A);
  const ev = (F, uid, kind, text) => { if (events.length < 4000) events.push({ t: Math.round(t * 10) / 10, s: side(F), uid, kind, text }); };
  const add = (F, obj, uid) => {
    for (const [k, v] of Object.entries(obj || {})) {
      if (!STATUS.includes(k) || !v) continue;
      F[k] = Math.max(0, F[k] + v);
      ev(F, uid, k, `${v > 0 ? "+" : ""}${v} ${STATUS_INFO[k].icon}`);
    }
  };
  const heal = (F, n, uid) => {
    if (n <= 0) return;
    const before = F.hp;
    F.hp = Math.min(F.maxHp, F.hp + n);
    if (F.hp > before) ev(F, uid, "heal", `+${Math.round(F.hp - before)} PV`);
  };
  // Dégâts sur F (renvoie les PV perdus). pierce : ignore le Blocage. raw : ignore aussi l'Armure.
  const hurt = (F, dmg, { pierce = false, raw = false, uid = null, src = null } = {}) => {
    dmg = Math.max(0, Math.round(dmg));
    if (!raw && F.armure) dmg = Math.max(dmg ? 1 : 0, dmg - F.armure);
    if (!pierce && !raw && F.block > 0) {
      const absorbed = Math.min(F.block, dmg);
      F.block -= absorbed;
      dmg -= absorbed;
      if (absorbed) ev(F, null, "blocked", `-${absorbed} 🛡`);
    }
    F.hp -= dmg;
    if (src === A) A.dealt = (A.dealt || 0) + dmg;
    if (dmg) ev(F, uid, "dmg", `-${dmg}`);
    checkLow(F);
    return dmg;
  };
  const checkLow = (F) => {
    for (const inst of F.insts) {
      const lo = inst.def.low;
      if (!lo || inst.used || F.hp <= 0 || F.hp >= lo.pct * F.maxHp) continue;
      inst.used = true;
      ev(F, inst.uid, "trigger", inst.def.name);
      if (lo.heal) heal(F, lo.heal, inst.uid);
      if (lo.cleanse) { F.toxine = 0; F.brulure = 0; F.gel = 0; }
      if (lo.dmgMul) F.dmgMul *= lo.dmgMul;
      add(F, lo.self, inst.uid);
    }
  };
  const speedOf = (F) => Math.max(0.25, Math.min(4, 1 + 0.03 * F.overclock - 0.03 * F.gel));

  // début du combat
  for (const F of [A, B]) {
    for (const inst of F.insts) {
      const s = inst.def.start;
      if (s) add(F, s, inst.uid);
      if (inst.def.estart) add(other(F), inst.def.estart, inst.uid);
    }
  }

  const attack = (F, inst) => {
    const E = other(F);
    const w = inst.w;
    F.st -= w.st;
    const acc = Math.min(1, w.acc + F.acc + 0.02 * F.chance);
    if (rand(rng) > acc) { ev(F, inst.uid, "miss", "Raté"); return; }
    let dmg = rint(rng, w.dmg[0], w.dmg[1]);
    if (w.rage) dmg += Math.floor((1 - F.hp / F.maxHp) * 5);
    if (w.toxScale) dmg += Math.floor(E.toxine / 3);
    let crit = false;
    if (rand(rng) < (w.crit || 0) + F.crit + 0.01 * F.chance) { dmg *= 2; crit = true; }
    dmg *= F.dmgMul;
    if (crit) ev(F, inst.uid, "crit", "Critique !");
    const lost = hurt(E, dmg, { pierce: !!w.pierce, uid: inst.uid, src: F });
    if (inst.life && lost) heal(F, lost * inst.life, inst.uid);
    for (const fx of inst.hits) {
      if (fx.chance && rand(rng) > fx.chance) continue;
      add(F, fx.self, inst.uid);
      add(E, fx.enemy, inst.uid);
    }
    const melee = inst.def.tags.includes("melee");
    if (melee && E.epines) hurt(F, E.epines, { uid: null, src: E });
    // réactions de l'ennemi (« coup reçu »)
    for (const r of E.insts) {
      const h = r.def.hurt;
      if (!h || (h.once && r.used) || (h.melee && !melee)) continue;
      if (h.chance && rand(rng) > h.chance) continue;
      if (h.ram) { if (E.ram < h.ram) continue; E.ram -= h.ram; }
      if (h.once) r.used = true;
      add(E, h.self, r.uid);
      add(F, h.enemy, r.uid);
      if (h.dmg) hurt(F, h.dmg, { uid: r.uid, src: E });
    }
  };

  const periodic = (F, inst) => {
    const E = other(F);
    const e = inst.def.every;
    if (e.ram) { if (F.ram < e.ram) return false; F.ram -= e.ram; }
    ev(F, inst.uid, "trigger", inst.def.name);
    if (e.heal) heal(F, e.heal, inst.uid);
    if (e.st) F.st = Math.min(F.stmax, F.st + e.st);
    add(F, e.self, inst.uid);
    add(E, e.enemy, inst.uid);
    if (e.dmg) hurt(E, e.dmg * F.dmgMul, { pierce: !!e.pierce, uid: inst.uid, src: F });
    if (e.risk && rand(rng) < e.risk.chance) add(F, e.risk.self, inst.uid);
    return true;
  };

  let fatigue = 0;
  let fatigueT = 30;
  let winner = null;
  const snap = () => frames.push([A, B].map((F) => [Math.max(0, Math.round(F.hp)), F.maxHp, Math.round(F.st * 10) / 10, F.stmax, ...STATUS.map((k) => Math.round(F[k]))]));
  snap();
  while (t < MAX_TIME) {
    t += DT;
    for (const F of [A, B]) {
      const sp = speedOf(F);
      F.st = Math.min(F.stmax, F.st + DT);
      for (const inst of F.insts) {
        if (!inst.cd) continue;
        inst.timer += DT * sp * inst.speed;
        if (inst.timer < inst.cd) continue;
        if (inst.w) {
          if (F.st < inst.w.st) { inst.timer = inst.cd; continue; }        // attend d'avoir assez d'endurance
          inst.timer -= inst.cd;
          attack(F, inst);
        } else if (inst.def.every) {
          if (periodic(F, inst)) inst.timer -= inst.cd; else inst.timer = inst.cd;
        }
        if (A.hp <= 0 || B.hp <= 0) break;
      }
      // antidote
      for (const inst of F.insts) {
        const c = inst.def.cure;
        if (c && !inst.used && F.toxine >= c.toxine) { inst.used = true; F.toxine = 0; add(F, { block: c.block }, inst.uid); ev(F, inst.uid, "trigger", inst.def.name); }
      }
      // statuts
      const E = other(F);
      F.toxT += DT; F.regT += DT; F.burnT += DT;
      const toxEvery = E.peste ? 1 : 2;
      if (F.toxT >= toxEvery) { F.toxT -= toxEvery; if (F.toxine) hurt(F, F.toxine, { raw: true, src: E }); }
      if (F.regT >= 2) { F.regT -= 2; if (F.regen) heal(F, F.regen, null); }
      if (F.burnT >= 1) { F.burnT -= 1; if (F.brulure) { hurt(F, F.brulure, { pierce: true, src: E }); F.brulure -= 1; } }
    }
    // fatigue : au bout de 30 s, dégâts croissants des deux côtés
    if (t >= fatigueT) {
      fatigueT += 1;
      fatigue += 1;
      for (const F of [A, B]) { hurt(F, fatigue, { raw: true }); }
      if (fatigue === 1) events.push({ t: Math.round(t * 10) / 10, s: "both", kind: "info", text: "Fatigue !" });
    }
    snap();
    if (A.hp <= 0 || B.hp <= 0) {
      winner = A.hp <= 0 && B.hp <= 0 ? "draw" : A.hp <= 0 ? "b" : "a";
      break;
    }
  }
  if (!winner) winner = A.hp / A.maxHp > B.hp / B.maxHp ? "a" : A.hp / A.maxHp < B.hp / B.maxHp ? "b" : "draw";
  return { winner, frames, events, duration: Math.round(t * 10) / 10, dealt: A.dealt || 0 };
}

/* ---------- Adversaire généré ---------- */

// Budget cumulé d'un joueur à la manche r (environ).
const incomeFor = (round) => 9 + Math.min(10, round);
function budgetFor(round) {
  let b = 12;
  for (let r = 1; r < round; r++) b += incomeFor(r);
  return Math.round(b * (1 + 0.05 * round));
}

export function makeRival(round, seed) {
  const o = { seed: seed >>> 0 };
  const cls = pick(o, CLASSES);
  const b = { bags: [], items: [], nextUid: 1 };
  b.bags.push({ uid: b.nextUid++, id: "b_sacoche", x: 3, y: 2, rot: 0 });
  autoPlace(b, { uid: b.nextUid++, id: cls.start });
  let budget = budgetFor(round);
  let weapons = b.items.filter((it) => itemById(it.id).w).length;
  for (let guard = 0; guard < 80 && budget > 1; guard++) {
    // au moins 2 armes, puis un mélange
    const wantWeapon = weapons < 2 || rand(o) < 0.35;
    let id = rollItemId(o, cls.id, round);
    if (wantWeapon && !itemById(id).w) {
      const pool = shopPool(cls.id).filter((it) => it.w && it.price <= budget && it.rarity <= Math.max(1, Math.ceil(round / 3)));
      if (pool.length) id = pick(o, pool).id;
    }
    const def = itemById(id);
    if (def.price > budget) continue;
    const obj = { uid: b.nextUid++, id };
    if (!def.bag && autoPlace(b, obj)) { budget -= def.price; if (def.w) weapons++; continue; }
    // plus de place : on achète un sac
    const bagId = rollItemId(o, cls.id, round, { bag: true });
    const bd = itemById(bagId);
    if (bd.price <= budget && autoPlace(b, { uid: b.nextUid++, id: bagId })) budget -= bd.price;
    else if (def.bag) continue;
    else break;
  }
  craft({ ...b, stash: [], stats: { crafted: 0 } });
  return { name: pick(o, RIVALS), cls: cls.id, bags: b.bags, items: b.items };
}

/* ---------- Déroulement ---------- */

// Lance le combat de la manche. Renvoie { battle, rival, result, gold, crafted } et met la partie à jour.
export function fight(run) {
  if (run.phase !== "shop") return null;
  const rival = makeRival(run.round, run.seed ^ (run.round * 7919));
  const battle = simulate(run, rival, run.round, run.seed ^ 0x9e3779b9 ^ run.round, ["Toi", rival.name]);
  rand(run);
  const result = battle.winner === "a" ? "win" : battle.winner === "b" ? "loss" : "draw";
  if (result === "win") { run.wins += 1; run.streak = Math.max(1, (run.streak || 0) + 1); }
  else if (result === "loss") { run.lives -= 1; run.streak = 0; }
  run.stats.dmg += battle.dealt;
  run.log.push({ round: run.round, rival: rival.name, cls: rival.cls, result });
  if (run.log.length > 30) run.log.shift();
  let gold = 0;
  let crafted = [];
  if (run.wins >= WINS_NEEDED) run.phase = "won";
  else if (run.lives <= 0) run.phase = "over";
  else {
    run.round += 1;
    gold = incomeFor(run.round) + (result === "win" ? 1 : 0);
    for (const it of run.items) gold += itemById(it.id).gold || 0;
    run.gold += gold;
    crafted = craft(run);
    rollShop(run, true);
  }
  return { battle, rival, result, gold, crafted };
}

// Récompenses pour l'arcade.
export function runRewards(run) {
  const won = run.phase === "won";
  return {
    wins: run.wins,
    won,
    perfect: won && run.lives === LIVES,
    credits: 40 * run.wins * run.wins + 30 * run.round,
    pct: Math.min(0.04, 0.004 * run.wins),
    blue: won ? 3 + (run.lives === LIVES ? 2 : 0) : run.wins >= 7 ? 1 : 0
  };
}
