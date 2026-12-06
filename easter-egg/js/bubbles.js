// js/bubbles.js — moteur de « Bulles Néon » (tower defense à bulles en couches, façon BTD6). Aucun accès à la page.
//
// - Les bulles avancent le long du chemin. Un coup qui fait plus de dégâts que la couche passe le surplus aux bulles
//   qui en sortent (une bleue touchée pour 3 éclate en entier, rouge comprise).
// - Résistances (comme dans BTD6) : le plomb résiste aux tirs tranchants et au froid, les noires aux explosions,
//   les blanches au froid, les zébrées aux deux ; une bulle gelée résiste aux tirs tranchants. Une bulle fragilisée
//   (Cryo-tour) perd toutes ses résistances. Les dirigeables ont beaucoup de PV et lâchent 4 bulles en éclatant.
// - Modificateurs : camouflée (seules les tours qui « repèrent » la voient), régénérante, renforcée (PV doublés).
// - Une couche éclatée rapporte 1 crédit (moins après la manche 50, comme dans BTD6) ; une manche finie, 100 + son numéro.
// - 20 tours (voir bubbles-data.js) : chaque tour a une ou plusieurs attaques, des bonus qu'elle donne aux autres
//   (village, alchimiste…), et parfois une capacité à déclencher.

import { W, H, PATH_HALF, BUBBLES, CHAIN, rbe, MAPS, DIFFS, TOWERS, TOWER_ORDER, TOWER_BY_KEY, CATS, ABILITIES, summonSpec, roundGroups, roundCash, BEASTS, BEAST_POWER, MODES, HERO_ORDER } from "./bubbles-data.js";
import { roundXP, xpFor, PARAGONS, paragonDegree, paragonPowerFor, SHOP_ITEMS } from "./bubbles-heroes.js";
export { HERO_ORDER, PARAGONS, SHOP_ITEMS, paragonPowerFor, paragonDegree };

export { W, H, PATH_HALF, BUBBLES, MAPS, DIFFS, TOWERS, TOWER_ORDER, TOWER_BY_KEY, CATS, ABILITIES, BEASTS, BEAST_POWER, MODES, rbe };
export const TOWER_R = 15;
export const SPEEDS = [0.5, 1, 2, 3, 5, 10];
export const SELL = 0.7;
export const TARGETS = {
  first: "Premier", last: "Dernier", strong: "Fort", close: "Proche",
  mouse: "Normal (souris)", locked: "Verrouillé", indep: "Indépendant",                       // mitrailleur
  submerge: "Plongée", normal: "Normal", far: "Loin", smart: "Intelligent",
  follow: "Suivre la souris", lock: "Rester en place", patrol: "Patrouille", pursuit: "Poursuite", // hélico
  circle: "Cercle", infinite: "Infini", eight: "Huit", centered: "Centré",                    // as du ciel
};
const BASE_SPEED = 90;
const TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Options de ciblage (comme dans BTD6). Le mitrailleur, l'hélico et l'as du ciel ont les leurs ;
// certaines n'apparaissent qu'avec une amélioration (Poursuite, Centré, Indépendant).
export function targetModes(type, t = null) {
  const T = TOWERS[type];
  const s = t?.s || {};
  if (type === "dartling") return ["mouse", "locked", ...(s.indep ? ["indep"] : [])];
  if (type === "heli") return ["follow", "lock", "patrol", ...(s.pursuit ? ["pursuit"] : [])];
  if (type === "ace") return ["circle", "infinite", "eight", ...(s.centered ? ["centered"] : [])];
  if (type === "beast") return ["first", "last", "strong", "close"];
  if (type === "spike") return ["normal", "close", "far", ...(s.atk?.main?.smart ? ["smart"] : [])];
  if (type === "sub") return ["first", "last", "strong", "close", ...(s.submerge ? ["submerge"] : [])];
  if (!T || T.aims || !T.atk.main || T.atk.main.shot === "pile") return [];
  const base = ["first", "last", "strong", "close"];
  if (T.mouse) return ["mouse", ...base];
  if (T.atk.main.shot === "pulse" || T.atk.main.shot === "burst" || T.atk.main.shot === "ring") return [];
  return base;
}

/* ---------- Chemin ---------- */

export function buildPath(points) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    segs.push({ x0, y0, x1, y1, len, start: total, ang: Math.atan2(y1 - y0, x1 - x0) });
    total += len;
  }
  const path = { segs, total, points, pts: [] };
  for (let d = 0; d <= total; d += 8) { const p = posAt(path, d); if (p.x > 4 && p.y > 4 && p.x < W - 4 && p.y < H - 4) path.pts.push({ d, x: p.x, y: p.y }); }
  return path;
}

export function posAt(path, d) {
  const segs = path.segs;
  let lo = 0, hi = segs.length - 1;
  d = Math.max(0, Math.min(path.total, d));
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].start <= d) lo = mid; else hi = mid - 1; }
  const s = segs[lo];
  const k = s.len ? (d - s.start) / s.len : 0;
  return { x: s.x0 + (s.x1 - s.x0) * k, y: s.y0 + (s.y1 - s.y0) * k, ang: s.ang };
}

export function distToPath(path, x, y) {
  let best = Infinity;
  for (const s of path.segs) {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0;
    const t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (y - s.y0) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (s.x0 + dx * t), y - (s.y0 + dy * t)));
  }
  return best;
}

/* ---------- Partie ---------- */

export function newGame(mapId = "circuit", diff = "normal", sandbox = false, mode = "standard") {
  const map = MAPS.find((m) => m.id === mapId) || MAPS[0];
  const D = DIFFS[diff] || DIFFS.normal;
  if (sandbox || !MODES[mode]) mode = "standard";
  const M = MODES[mode];
  const lives = M.lives ?? D.lives;
  return {
    map, mapId: map.id, diff: diff in DIFFS ? diff : "normal", D, mode, M, last: M.last ?? D.last,
    path: buildPath(M.reverse ? [...map.path].reverse() : map.path),
    round: M.startRound || 0, cash: M.startCash ?? D.cash, lives, startLives: lives, bubbles: [], towers: [], projs: [], lobs: [], ground: [], fx: [], events: [],
    queue: [], roundT: 0, inRound: false, auto: false, autoT: 0, nextId: 1, mouse: null,
    won: false, lost: false, perfect: true, pops: 0, t: 0, dirty: true, debt: 0, sabotage: null, blitzCD: 0, sandbox, sendQ: [],
    ...(sandbox ? { cash: 1e9, lives: 1e6, startLives: 1e6 } : {}),
  };
}

const roundTo5 = (n) => Math.max(5, Math.round(n / 5) * 5);
export const towerCost = (g, type) => roundTo5(TOWERS[type].cost * g.D.cost * (g.M?.costMul || 1));
export const towerAllowed = (g, type) => (TOWERS[type]?.hero || !g.M?.only || TOWERS[type]?.cat === g.M.only) && !(type === "farm" && g.M?.noIncome);
// Crédits gagnés par couche éclatée (moins après la manche 50, comme dans BTD6 ; selon le mode de jeu).
const popGain = (g) => (g.M?.noPopCash ? 0 : popScale(g.round) * (g.M?.cashMul || 1));
// Multiplicateur des revenus (fermes, capacités qui rapportent) : 0 en CHIMPS et en déflation.
const incomeMul = (g) => (g.M?.noIncome ? 0 : g.M?.cashMul || 1);
export const popScale = (n) => (n <= 50 ? 1 : n <= 60 ? 0.5 : n <= 85 ? 0.2 : n <= 100 ? 0.1 : 0.05);

/* ---------- Statistiques d'une tour ---------- */

const TOWER_KEYS = new Set(["rangeMul", "camo", "income", "lifeIncome", "bank", "sellRate", "mobile", "orbit", "slowAura", "decamoAura", "deregrowAura", "moabShove", "vengeance", "wrath", "sentryLv", "blitz", "intel", "energizer", "lone", "streak", "scrap", "pursuit", "centered", "swivel", "indep", "submerge", "iceWater", "eliteDef", "deck", "chinook", "ezCollect", "opolis", "robo", "sacrifice", "skim", "bankHack", "dronesLv", "shopStock", "forest", "isabmLives", "shadow", "graveCap", "roundBonus", "selfUltra", "crates", "crateValue", "cdAura"]);
const clone = (o) => JSON.parse(JSON.stringify(o));

function mergeAtk(a, spec) {
  for (const [k, v] of Object.entries(spec)) {
    if (k[0] === "=") a[k.slice(1)] = v;
    else if (k.endsWith("Mul")) a[k] = (a[k] ?? 1) * v;
    else if (typeof v === "number") a[k] = (a[k] || 0) + v;
    else if (v && typeof v === "object" && !Array.isArray(v)) a[k] = { ...(a[k] || {}), ...v };
    else a[k] = v;
  }
}

function applyFx(st, fx) {
  for (const [k, v] of Object.entries(fx)) {
    if (k === "atk") {
      for (const [name, spec] of Object.entries(v)) {
        if (st.atk[name]) mergeAtk(st.atk[name], spec);
        else { st.atk[name] = {}; mergeAtk(st.atk[name], spec); }
      }
    } else if (k === "ability") { if (v === null) st.abilities = []; else st.abilities.push(v); }
    else if (k === "buff") st.buffs.push(v);
    else if (k === "discount") st.discounts.push(v);
    else if (TOWER_KEYS.has(k)) {
      if (k.endsWith("Mul")) st[k] = (st[k] ?? 1) * v;
      else if (typeof v === "number") st[k] = (st[k] || 0) + v;
      else st[k] = v;
    } else if (st.atk.main) mergeAtk(st.atk.main, { [k]: v });
  }
}

function buildStats(t) {
  let st;
  if (t.temp) {
    const sp = t.spec;
    st = { range: sp.range, camo: !!sp.camo, mobile: sp.mobile || 0, orbit: sp.orbit || 0, atk: clone(sp.atk), abilities: [], buffs: [], discounts: [], rangeMul: 1, color: sp.color };
  } else {
    const T = TOWERS[t.type], P = t.paragon && PARAGONS[t.type];
    if (P) { // parangon : ses propres attaques, mises à l'échelle du degré
      st = { range: P.range, camo: !!P.camo, income: P.income || 0, mobile: 0, orbit: P.orbit || 0, slowAura: P.slowAura || 0, atk: clone(P.atk), abilities: [...(P.abilities || [])], buffs: [], discounts: [], rangeMul: 1 };
      scaleParagon(st, t.paragon.degree);
      if (P.keys) applyFx(st, clone(P.keys));
      if (P.keys?.submerge && t.target === "submerge") { st.buffs.push({ global: true, only: ["sub"], dmg: 2, pierce: 2 }); st.cdAura = true; }   // Noyau de siège en plongée
      if (t.primal && st.atk.main) { st.atk.main.dmg *= 3; st.atk.main.moab = (st.atk.main.moab || 0) * 3; st.atk.main.spread = (st.atk.main.spread || 0.2) * 0.4; st.rangeMul *= 1.35; }   // Colère primordiale
    } else {
      st = { range: T.range, camo: !!T.camo, income: T.income || 0, mobile: T.mobile || 0, orbit: T.orbit || 0, atk: clone(T.atk), abilities: [], buffs: [], discounts: [], rangeMul: 1 };
      if (T.base) applyFx(st, T.base);
      if (T.hero) for (let i = 0; i < (t.level || 1) - 1; i++) applyFx(st, T.levels[i][0]);
      else T.paths.forEach(([, ups], p) => { for (let i = 0; i < t.up[p]; i++) applyFx(st, ups[i][2]); });
    }
    if (t.sac) applyFx(st, sacrificeFx(t.sac));
    if (st.opolis) st.income = (st.income || 0) + opolisIncome(t);
  }
  if (t.type === "beast" && t.up.some((n) => n > 0)) { delete st.atk.main; st.range = 125; }
  if (t.type === "beast" && t.mergedInto?.[1] != null) st.abilities = st.abilities.filter((id) => !id.startsWith("stomp"));
  if (st.range < 5000) st.range *= st.rangeMul;
  for (const [name, a] of Object.entries(st.atk)) {
    a.name = name;
    a.multi ||= 1;
    if (a.multi > 1 && a.spread == null && a.shot !== "burst" && a.shot !== "lob") a.spread = 0.18;
    if (a.freeze && !a.freezeHit) a.freezeHit = a.freeze;
    a.speed = (a.speed || 500) * (a.speedMul || 1);
    a.inacc = Math.max(0, a.inacc || 0);
    a.spreadR = Math.max(0, a.spreadR || 0);
  }
  if (st.orbit) st.orbit = Math.max(60, st.orbit);
  // Robot (BTD6) : un deuxième bras, avec son propre ciblage
  if (st.robo && st.atk.main) st.atk.arm2 = { ...clone(st.atk.main), name: "arm2", arm2: true };
  return st;
}

/* ---------- Parangons (comme dans BTD6) ---------- */

// Bonus selon le degré D : dégâts ×(1 + 1 %/degré) + 1 par 10 degrés ; perçage ×(1 + 1 %/degré) + 0,1/degré ;
// temps entre deux tirs ÷ (1 + 0,01 × √(50D − 50)).
function scaleParagon(st, D) {
  const k = 1 + 0.01 * (D - 1), flat = Math.floor((D - 1) / 10), spd = 1 + 0.01 * Math.sqrt(50 * D - 50);
  for (const a of Object.values(st.atk)) {
    if (a.dmg > 0) a.dmg = Math.round(a.dmg * k) + flat;
    if (a.moab) a.moab = Math.round(a.moab * k);
    if (a.ceram) a.ceram = Math.round(a.ceram * k);
    if (a.pierce && a.pierce < 900) a.pierce = Math.round(a.pierce * k + 0.1 * (D - 1));
    if (a.rate) a.rate *= spd;
    if (a.mine) a.mine = { ...a.mine, dmg: Math.round(a.mine.dmg * k) };
    for (const sub of ["frags", "cluster"]) if (a[sub]) a[sub] = { ...a[sub], dmg: Math.round(a[sub].dmg * k) + flat, moab: a[sub].moab ? Math.round(a[sub].moab * k) : a[sub].moab };
    if (a.shot === "pile") a.longLife = true;
  }
}
export const paragonOf = (type) => PARAGONS[type] || null;
// Le parangon est possible quand les trois paliers 5 de ce type sont sur la carte (et pas déjà un parangon).
export function paragonCheck(g, t) {
  const P = PARAGONS[t.type];
  if (!P || t.paragon || !t.up.includes(5)) return null;
  const same = g.towers.filter((o) => !o.temp && o.type === t.type);
  const have = [0, 1, 2].map((p) => same.some((o) => o.up[p] === 5));
  if (same.some((o) => o.paragon)) return { P, block: "Tu as déjà ce parangon" };
  if (!have.every(Boolean)) return { P, block: `Il faut les trois paliers 5 sur la carte (${have.filter(Boolean).length}/3)` };
  return { P, block: null, cost: paragonCost(g, t.type) };
}
export const paragonCost = (g, type) => roundTo5(PARAGONS[type].cost * g.D.cost * (g.M?.costMul || 1));
const sliderRate = (g) => 1.05 * g.D.cost * (g.M?.costMul || 1);
// Curseur : la puissance « crédits investis » est plafonnée à 60 000, tours absorbées comprises.
export function paragonSlider(g, t) {
  const base = paragonPower(g, t, 0, true);
  return { max: Math.max(0, 60000 - base), rate: sliderRate(g) };
}
export const sliderCost = (g, power) => Math.ceil(Math.max(0, power) * sliderRate(g));
// Puissance (BTD6) : crédits investis (1/crédit, 60 000 max, sans les 3 paliers 5 obligatoires), paliers 5 en plus
// (6 000 chacun, 50 000 max), améliorations (100 par palier hors palier 5, 10 000 max), bulles éclatées
// et revenus (1 par 180 dégâts, 1 par 45 crédits, 90 000 max), totems (2 000 chacun), crédits ajoutés (curseur).
export function paragonPower(g, t, extra = 0, cashOnly = false) {
  const same = g.towers.filter((o) => !o.temp && o.type === t.type);
  const req = new Set([t]);
  for (const p of [0, 1, 2]) { if (t.up[p] === 5) continue; const o = same.find((o) => o.up[p] === 5 && !req.has(o)); if (o) req.add(o); }
  let cash = extra, t5 = 0, ups = 0, pops = 0;
  for (const o of same) {
    pops += o.pops;
    if (req.has(o)) continue;
    cash += o.invested;
    if (o.up.includes(5)) t5++;
    else ups += o.up[0] + o.up[1] + o.up[2];
  }
  if (cashOnly) return Math.min(60000, cash);
  const totems = (g.totems || []).length;
  return Math.min(60000, cash) + Math.min(50000, t5 * 6000) + Math.min(10000, ups * 100) + Math.min(90000, Math.floor(pops / 180)) + totems * 2000;
}
export function buyParagon(g, t, extra = 0) {
  const c = paragonCheck(g, t);
  if (!c || c.block) return false;
  extra = Math.max(0, Math.min(paragonSlider(g, t).max, Math.floor(extra)));
  const cost = c.cost + sliderCost(g, extra);
  if (g.cash < cost) return false;
  const power = paragonPower(g, t, extra);
  g.cash -= cost;
  const absorbed = g.towers.filter((o) => !o.temp && o !== t && o.type === t.type);
  for (const o of absorbed) { t.pops += o.pops; removeTower(g, o); }
  g.totems = [];
  t.invested += c.cost;   // le curseur ne compte pas dans la revente (comme BTD6)
  t.paragon = { power, degree: paragonDegree(power) };
  t.target = targetModes(t.type)[0] || "first";
  t.acd = {};
  if (PARAGONS[t.type].startCD) for (const id of PARAGONS[t.type].abilities || []) t.acd[ABILITIES[id].slot || id] = ABILITIES[id].cd;
  g.fx.push({ kind: "ring", x: t.x, y: t.y, r: 140, t: 1, color: "#fcee0a" });
  g.fx.push({ kind: "flash", color: "#fcee0a", t: 0.5 });
  g.dirty = true;
  g.events.push("ultimate");
  return true;
}

/* ---------- Héros (comme dans BTD6) ---------- */

export const isHero = (t) => !!TOWERS[t?.type]?.hero;
export const heroOf = (g) => g.towers.find((t) => !t.temp && isHero(t)) || null;
// XP totale pour atteindre un niveau
export function heroXpTo(type, level) { let n = 0; for (let l = 2; l <= level; l++) n += xpFor(TOWERS[type].curve, l); return n; }
export function heroNext(g, t) {
  if (t.level >= 20) return null;
  const need = heroXpTo(t.type, t.level + 1);
  return { level: t.level + 1, need, have: t.xp, cost: Math.max(1, Math.ceil(need - t.xp)) };
}
function heroGain(g, t, xp) {
  t.xp += xp;
  let up = false;
  while (t.level < 20 && t.xp >= heroXpTo(t.type, t.level + 1)) { t.level++; up = true; }
  if (up && t.type === "h_bazar") shopSync(g, t);
  if (up) { g.dirty = true; g.events.push("upgrade"); g.fx.push({ kind: "text", x: t.x, y: t.y - 26, text: `Niveau ${t.level}`, color: "#fcee0a", t: 1.4 }); }
}
// Acheter le niveau suivant : 1 crédit par XP manquant.
export function buyLevel(g, t) {
  const n = heroNext(g, t);
  if (!n || g.cash < n.cost) return false;
  g.cash -= n.cost; t.invested += n.cost;
  heroGain(g, t, n.need - t.xp);
  return true;
}

/* ---------- Boutique du marchand (comme celle de Geraldo dans BTD6) ----------
   Chaque objet a un stock (max), un stock de départ au déblocage, et +1 toutes les N manches. */

function shopSync(g, t) {
  g.shop ||= {};
  for (const it of SHOP_ITEMS) if (t.level >= it.lv && !g.shop[it.id]) g.shop[it.id] = { n: it.start, c: 0 };
  if (t.level >= 20 && !g.shopFull) { g.shopFull = true; for (const it of SHOP_ITEMS) g.shop[it.id].n = it.max; }   // niveau 20 : tout le stock, une fois
}
function shopRestock(g) {
  for (const it of SHOP_ITEMS) { const st = g.shop?.[it.id]; if (!st) continue; if (++st.c >= it.every) { st.c = 0; st.n = Math.min(it.max, st.n + 1); } }
}
export function shopItems(g, t) {
  shopSync(g, t);
  return SHOP_ITEMS.map((it) => {
    const banned = it.id === "figure" && g.M?.noIncome;
    return { ...it, cost: roundTo5(it.cost * g.D.cost * (g.M?.costMul || 1)), locked: t.level < it.lv, banned, left: g.shop[it.id]?.n || 0, wait: g.shop[it.id] ? it.every - g.shop[it.id].c : 0 };
  });
}
export function buyItem(g, t, id, opts = {}) {
  const it = shopItems(g, t).find((x) => x.id === id);
  if (!it || it.locked || it.banned || it.left <= 0 || g.cash < it.cost) return false;
  const q = opts.point, o = opts.target && !opts.target.temp ? opts.target : null, L = t.level;
  const attacks = (x) => Object.values(towerStats(g, x).atk).some((a) => a.shot && a.shot !== "summon");
  const dPath = q ? distToPath(g.path, q.x, q.y) : Infinity;
  const pathPt = () => { let best = null, bd = Infinity; for (const p of g.path.pts) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; best = p; } } return best; };
  const land = () => q && !inWater(g.map, q.x, q.y) && canPlace(g, "dart", q.x, q.y);
  const onPath = () => dPath <= PATH_HALF + 10;
  const pile = (a, r = 12) => { const p = pathPt(); g.ground.push({ kind: "pile", x: p.x, y: p.y, r, pierce: a.pierce, a: { longLife: true, ...a }, tw: t, life: Infinity, hit: new Set(), fill: 0 }); };
  switch (id) {
    case "turret": if (!land()) return false; summon(g, t, L >= 13 ? "h_turret2" : "h_turret", 9999, { x: q.x, y: q.y }, { persist: true }); break;
    case "nails": if (!onPath()) return false; pile(L >= 16 ? { dmg: 6, pierce: 10, kind: "sharp", lead: true, mine: { dmg: 20, splash: 35 } } : { dmg: L >= 13 ? 6 : 1, pierce: 10, kind: "sharp" }); break;
    case "idol": if (!q || dPath > 70 || onPath()) return false; g.ground.push({ kind: "idol", x: q.x, y: q.y, r: 60, rounds: 2, seen: new Set(), count: 0, stun: L >= 12, tw: t, life: Infinity, a: {} }); break;
    case "pickles": if (!o || !attacks(o)) return false; o.boosts.push({ rounds: 5, dmg: L >= 16 ? 2 : 1, rate: 0.75 }); break;
    case "figure": if (!land()) return false; (g.figures ||= []).push({ x: q.x, y: q.y, value: it.cost }); break;
    case "potion": if (!o || !attacks(o)) return false; o.potion = L >= 14 ? 10 : 5; o.potionRange = L >= 14; g.dirty = true; break;
    case "glue": if (!onPath()) return false; { const p = pathPt(); g.ground.push({ kind: "zone", glueTube: true, x: p.x, y: p.y, r: 20, a: { dmg: 0, every: 0.2, pierce: 100, kind: "normal", glue: { slow: 0.5, t: 24, moab: L >= 17 } }, tw: t, life: Infinity, rounds: 4, uses: 0, acc: 0 }); } break;
    case "stone": if (!o || !Object.values(towerStats(g, o).atk).some((a) => a.kind === "sharp")) return false; o.boosts.push({ rounds: 10, pierceAdd: L >= 15 ? 2 : 1 }); break;
    case "cape":
      if (!o || o.type !== "dart" || Math.max(...o.up) > 2 || !towerAllowed(g, "super")) return false;
      o.type = "super"; o.up = [0, 0, 0]; o.capeCap = 3; o.target = "first"; o.acd = {}; o.abilityCD = 0; g.dirty = true;
      g.fx.push({ kind: "ring", x: o.x, y: o.y, r: 40, t: 0.6, color: "#ff2a3d" });
      break;
    case "blades": if (!onPath()) return false; pile({ bladeTrap: true, dmg: L >= 15 ? 2 : 1, pierce: 1, kind: "sharp", lead: L >= 15, dur: L >= 15 ? 3 : 2 }, 14); break;
    case "fire": if (!o) return false; summon(g, o, "h_firespirit", 9999, null, { center: o, rounds: L >= 16 ? 10 : 5 }); break;
    case "fert": if (!o || o.type !== "farm") return false; o.fert = 4; break;
    case "rabbit": {
      if (!q || Math.hypot(q.x - t.x, q.y - t.y) > towerStats(g, t).range || !land()) return false;
      (g.rabbits ||= []).push({ x: q.x, y: q.y });
      if (g.rabbits.length >= 4) { // les quatre lapins fusionnent en lapin tueur
        const cx = g.rabbits.reduce((n, r) => n + r.x, 0) / g.rabbits.length, cy = g.rabbits.reduce((n, r) => n + r.y, 0) / g.rabbits.length;
        g.rabbits = []; summon(g, t, "h_rabbit", 9999, { x: cx, y: cy }, { persist: true });
        g.fx.push({ kind: "ring", x: cx, y: cy, r: 50, t: 0.6, color: "#ff2a3d" });
      }
      break;
    }
    case "rejuv": for (const x of g.towers) if (!x.temp && !x.paragon) { x.abilityCD = 0; for (const k in x.acd || {}) if (k !== "shop") x.acd[k] = 0; } g.lives += 50; g.fx.push({ kind: "flash", color: "#5dffb0", t: 0.4 }); break;
    case "genie": if (!q) return false; summon(g, t, L >= 18 ? "h_genie2" : "h_genie", 9999, null, { center: { x: q.x, y: q.y }, rounds: 2 }); break;
    case "totem": if (!land()) return false; (g.totems ||= []).push({ x: q.x, y: q.y }); break;
    default: return false;
  }
  g.cash -= it.cost;
  g.shop[id].n--;
  g.events.push("place");
  return true;
}
// Revendre une figurine (95 % de sa valeur).
export function sellFigure(g, x, y) {
  const i = (g.figures || []).findIndex((f) => Math.hypot(f.x - x, f.y - y) <= 12);
  if (i < 0) return 0;
  const v = Math.floor(g.figures[i].value * 0.95);
  g.cash += v; g.figures.splice(i, 1);
  g.fx.push({ kind: "text", x, y: y - 14, text: `+${v}`, color: "#ffd54a", t: 1 });
  return v;
}

/* ---------- Temple solaire : sacrifices (comme dans BTD6) ---------- */

export const SAC_STEPS = [301, 1001, 2001, 4001, 7501, 10001, 15001, 25001, 50000];
export const SAC_CATS = { primary: "primaires", military: "militaires", magic: "magie", support: "soutien" };
// Trois familles au plus comptent : si les quatre sont là, celle où l'on a le moins dépensé est ignorée.
export function sacrificeLevels(sac) {
  const list = Object.entries(sac || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const out = {};
  for (const [cat, v] of list) out[cat] = SAC_STEPS.filter((x) => v >= x).length;
  return out;
}
function sacrificeFx(sac) {
  const L = sacrificeLevels(sac), fx = { atk: {} }, P = L.primary || 0, Mi = L.military || 0, Ma = L.magic || 0, S = L.support || 0;
  if (P) {
    fx.dmg = Math.floor(P / 2); fx.pierce = 3 * P; fx.rateMul = 1 + 0.08 * P;
    if (P >= 4) fx.atk.blades = { shot: "burst", multi: 8, rate: 1, dmg: 3 + P, pierce: 10, kind: "sharp", lead: true, speed: 600 };
    if (P >= 7) fx.atk.glaives = { shot: "dart", bounce: true, seek: true, rate: 1.5, dmg: 10 + P, pierce: 40, kind: "sharp", lead: true, black: true, speed: 520, r: 4 };
  }
  if (Mi) {
    fx.pierce = (fx.pierce || 0) + 2 * Mi; fx.speedMul = 1 + 0.1 * Mi;
    if (Mi >= 4) fx.atk.gmissile = { shot: "bomb", seek: true, rate: 1, dmg: 20, moab: 40, pierce: 50, splash: 40, kind: "explosive", black: true, speed: 600, near: 2000 };
    if (Mi >= 7) fx.atk.gspectre = { shot: "dart", seek: true, rate: 4 * (Mi >= 9 ? 2 : 1), dmg: 10, moab: 10, pierce: 5, kind: "normal", speed: 700, near: 2000 };
  }
  if (Ma) {
    fx.seek = true;
    if (Ma >= 3) fx.atk.gpulse = { shot: "ring", radius: 90, rate: 0.5, dmg: 5, knock: 60, pierce: 40, kind: "magic" };
    if (Ma >= 7) fx.atk.minisun = { shot: "beam", rate: 4, dmg: 10, pierce: 20, beamW: 2, kind: "energy", multi: Ma >= 9 ? 3 : 1 };
  }
  if (S) {
    fx.rangeMul = 1 + 0.04 * S;
    fx.buff = { rateMul: 0.02 * S, pierce: Math.floor(S / 3) };
    fx.discount = { v: Math.min(0.18, 0.02 * S) };
    fx.income = 200 * S;
  }
  return fx;
}
export function sacrificeVictims(g, t) {
  const R = towerStats(g, t).range;
  return g.towers.filter((o) => !o.temp && o !== t && dist(o, t) <= R);
}
function doSacrifice(g, t) {
  const victims = sacrificeVictims(g, t);
  t.sac ||= {};
  for (const o of victims) {
    const cat = TOWERS[o.type]?.cat;
    if (cat) t.sac[cat] = Math.min(50000, (t.sac[cat] || 0) + o.invested + Math.floor(o.bank || 0));
    removeTower(g, o);
  }
  if (victims.length) g.fx.push({ kind: "ring", x: t.x, y: t.y, r: towerStats(g, t).range, t: 0.8, color: "#fcee0a" });
}

/* ---------- Mégapole : absorbe les fermes (comme Monkeyopolis dans BTD6) ---------- */

export const opolisFarms = (g, t) => g.towers.filter((o) => !o.temp && o.type === "farm" && !o.up.includes(5) && dist(o, t) <= towerStats(g, t).range);
const opolisIncome = (t) => Math.max(300, Math.round((t.opolis || 0) * 0.1));

const matchOnly = (only, t) => !only || (typeof only === "string" ? TOWERS[t.type]?.cat === only : only.includes(t.type));

function recalc(g) {
  for (const t of g.towers) t.s = buildStats(t);
  const providers = g.towers.filter((p) => !p.temp && p.s.buffs.length);
  for (const t of g.towers) {
    if (t.temp) continue;
    const s = t.s;
    const byType = {};
    t.buffSrc = {};
    for (const p of providers) {
      if (p === t) continue;
      for (const b of p.s.buffs) {
        if (!b.global && dist(p, t) > p.s.range) continue;
        if (!matchOnly(b.only, t)) continue;
        const acc = (byType[p.type] ||= {});
        t.buffSrc[p.type] = acc;
        for (const [k, v] of Object.entries(b)) {
          if (k === "global" || k === "only") continue;
          if (typeof v === "number") acc[k] = Math.max(acc[k] || 0, v);
          else if (v) acc[k] = true;
        }
      }
    }
    const B = {};
    for (const acc of Object.values(byType)) for (const [k, v] of Object.entries(acc)) B[k] = typeof v === "number" ? (B[k] || 0) + v : v;
    if (B.rangeMul && s.range < 5000) s.range *= 1 + B.rangeMul;
    if (B.camo || t.potion > 0 || (g.camoAllT || 0) > g.t) s.camo = true;
    if (t.potion > 0 && t.potionRange && s.range < 5000) s.range *= 1.2;
    s.popCash = B.popCash || 0;
    for (const a of Object.values(s.atk)) {
      if (a.shot === "summon" || a.shot === "vine") continue;
      if (B.pierce && a.pierce < 900) a.pierce += B.pierce;
      if (B.dmg && a.dmg > 0) a.dmg += B.dmg;
      if (B.moab) a.moab = (a.moab || 0) + B.moab;
      if (B.ceram) a.ceram = (a.ceram || 0) + B.ceram;
      if (B.lead) a.lead = true;
      if (B.black) a.black = true;
      if (B.white) a.white = true;
      a.rateB = Math.min(1, B.rateMul || 0);
    }
  }
  g.skim = g.towers.reduce((n, t) => n + (!t.temp && t.s.skim || 0), 0);
  g.shadow = g.towers.some((t) => !t.temp && t.s.shadow);
  g.bankHack = g.towers.reduce((n, t) => Math.max(n, !t.temp && t.s.bankHack || 0), 0);
  g.dirty = false;
}

export function towerStats(g, t) { if (g.dirty || !t.s) recalc(g); return t.s; }

/* ---------- Pose, améliorations, vente ---------- */

export const inWater = (map, x, y) => (map.water || []).some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);

// Pont du vaisseau amiral (BTD6) : deux plateformes pour des tours terrestres de taille moyenne.
export const DECK_OK = ["dart", "boomerang", "tack", "ice", "glue", "bomb", "sniper", "dartling", "wizard", "ninja", "alch", "druid", "engineer", "desperado", "sky"];
export const deckSlots = (ship) => [{ x: ship.x - 25, y: ship.y + 3 }, { x: ship.x + 25, y: ship.y + 3 }];
export function deckSlotAt(g, type, x, y, self = null) {
  if (!DECK_OK.includes(type)) return null;
  for (const ship of g.towers) {
    if (ship.temp || ship.type !== "buccaneer" || !towerStats(g, ship).deck) continue;
    const slots = deckSlots(ship);
    for (let i = 0; i < 2; i++) {
      if (Math.hypot(slots[i].x - x, slots[i].y - y) > 16) continue;
      if (g.towers.some((o) => o !== self && o.deck?.ship === ship.id && o.deck.i === i)) continue;
      return { ship, i, x: slots[i].x, y: slots[i].y };
    }
  }
  return null;
}
// Vent arctique (BTD6) : l'eau à portée gèle, on peut y poser des tours terrestres.
export const frozenAt = (g, x, y) => g.towers.some((t) => !t.temp && t.type === "ice" && towerStats(g, t).iceWater && Math.hypot(t.x - x, t.y - y) <= t.s.range);

export function canPlace(g, type, x, y, self = null) {
  const r = TOWER_R;
  if (x < r || y < r + 26 || x > W - r || y > H - r) return false;
  const T = TOWERS[type], wet = inWater(g.map, x, y);
  const deck = wet && !T.water && !T.amphibious ? deckSlotAt(g, type, x, y, self) : null;
  if (deck) { x = deck.x; y = deck.y; }
  else if (T.water ? !wet : !T.amphibious && wet && !frozenAt(g, x, y)) return false;
  if (distToPath(g.path, x, y) < PATH_HALF + r - 2) return false;
  return !g.towers.some((t) => !t.temp && t !== self && (!deck || t !== deck.ship) && Math.hypot(t.x - x, t.y - y) < r + t.r);
}

function newTower(g, type, x, y) {
  const t = { id: g.nextId++, type, x, y, r: TOWER_R, up: [0, 0, 0], cds: {}, acd: {}, target: targetModes(type)[0] || "first", pops: 0, invested: 0, ang: -Math.PI / 2, shots: 0, abilityCD: 0, boosts: [], storm: 0, stormT: 0, wrath: 0, ultra: 0, bank: 0, oa: Math.random() * TAU };
  const T = TOWERS[type];
  if (T.mobile || T.orbit) { t.mx = x; t.my = y; }
  if (T.aims) { let best = null, bd = Infinity; for (const p of g.path.pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } t.aim = best ? { x: best.x, y: best.y } : { x: W / 2, y: H / 2 }; }
  return t;
}

export function place(g, type, x, y) {
  const cost = towerCost(g, type);
  if (g.cash < cost || !towerAllowed(g, type) || !canPlace(g, type, x, y)) return null;
  if (TOWERS[type].hero && heroOf(g)) return null;   // un seul héros par partie
  g.cash -= cost;
  const T = TOWERS[type];
  const deck = inWater(g.map, x, y) && !T.water && !T.amphibious ? deckSlotAt(g, type, x, y) : null;
  if (deck) { x = deck.x; y = deck.y; }
  const t = newTower(g, type, x, y);
  if (deck) t.deck = { ship: deck.ship.id, i: deck.i };
  if (TOWERS[type].hero) { t.level = 1; t.xp = 0; if (type === "h_bazar") shopSync(g, t); }
  t.invested = cost;
  g.towers.push(t);
  g.dirty = true;
  g.events.push("place");
  return t;
}

// Règle des chemins : deux chemins au plus, et un seul au-delà du palier 2.
export function canUpgradePath(t, p) {
  const tier = t.up[p];
  if (tier >= 5) return false;
  const others = [0, 1, 2].filter((i) => i !== p);
  if (tier === 0 && others.every((i) => t.up[i] > 0)) return false;
  if (tier + 1 > 2 && others.some((i) => t.up[i] > 2)) return false;
  return true;
}

// Raison pour laquelle un chemin ne peut pas être amélioré (null si c'est possible).
export function upgradeBlock(g, t, p) {
  if (!TOWERS[t.type].paths[p]) return "—";
  if (t.paragon) return "Parangon";
  if (t.capeCap && t.up[p] >= t.capeCap) return "Cape : palier 3 au plus";
  if (!canUpgradePath(t, p)) return t.up[p] >= 5 ? "Maximum" : "Chemin fermé";
  // comme dans BTD6 : un seul palier 5 par chemin et par type de tour (sauf bac à sable)
  if (t.up[p] === 4 && !g.sandbox && g.towers.some((o) => o !== t && !o.temp && o.type === t.type && o.up[p] === 5)) return "Tu as déjà ce palier 5";
  if (TOWERS[t.type].paths[p][1][t.up[p]]?.[2]?.opolis && g.M?.noIncome) return "Interdit dans ce mode";
  if (t.type !== "beast") return null;
  if (t.mergedInto?.[p] != null) return "Bête fusionnée avec un autre dresseur";
  const R = 125;
  if (p === 0 && t.up[0] === 0 && !waterNear(g, t, R)) return "Il faut de l'eau à portée";
  if (p === 2 && t.up[2] === 0 && !g.path.pts.some((q) => Math.hypot(q.x - t.x, q.y - t.y) <= R)) return "Il faut le chemin à portée";
  if (t.up[p] === 4 && beastPower(g, t, p) < 64) return "Fusionne 3 autres dresseurs de palier 4 (puissance 64)";
  return null;
}

// Bonus qui s'appliquent à une tour, en texte : auras (village, alchimiste…), réductions, capacités en cours.
const BUFF_TXT = {
  rateMul: (v) => `+${Math.round(v * 100)} % de cadence`, rangeMul: (v) => `+${Math.round(v * 100)} % de portée`,
  pierce: (v) => `+${v} perçage`, dmg: (v) => `+${v} dégât${v > 1 ? "s" : ""}`, moab: (v) => `+${v} aux dirigeables`, ceram: (v) => `+${v} aux céramiques`,
  popCash: (v) => `+${Math.round(v * 100)} % de crédits par bulle`, camo: () => "repère les camouflées", lead: () => "éclate le plomb", black: () => "éclate les noires", white: () => "éclate les blanches",
};
export function towerBuffs(g, t) {
  towerStats(g, t);
  const out = [];
  for (const [type, acc] of Object.entries(t.buffSrc || {})) {
    const parts = Object.entries(acc).map(([k, v]) => BUFF_TXT[k]?.(v)).filter(Boolean);
    if (parts.length) out.push({ from: TOWERS[type]?.name || type, text: parts.join(", ") });
  }
  let disc = 0; const from = new Set();
  for (const r of g.towers) {
    if (r === t || r.temp || !r.s?.discounts.length || dist(r, t) > r.s.range) continue;
    for (const d of r.s.discounts) if (matchOnly(d.only, t)) { disc += d.v; from.add(TOWERS[r.type].name); }
  }
  if (disc) out.push({ from: [...from].join(", "), text: `améliorations −${Math.round(Math.min(0.35, disc) * 100)} %` });
  for (const b of t.boosts) {
    const parts = [b.rate && b.rate !== 1 && `cadence ×${+b.rate.toFixed(2)}`, b.dmg && `+${b.dmg} dégâts`, b.pierce && b.pierce !== 1 && `perçage ×${b.pierce}`, b.lead && "éclate tout"].filter(Boolean);
    out.push({ from: "Capacité", text: `${parts.join(", ")} (${Math.ceil(b.t)} s)` });
  }
  if (t.ultra) out.push({ from: "Surboost", text: `+${t.ultra * 5} % de cadence (permanent)` });
  if (g.towers.some((o) => !o.temp && o.s?.energizer) && towerAbility(g, t)) out.push({ from: "Énergiseur", text: "capacité rechargée 50 % plus vite" });
  return out;
}

export function upgradeCost(g, t, p) {
  if (t.up[p] >= 5 || !TOWERS[t.type].paths[p]) return Infinity;
  let disc = 0;
  for (const r of g.towers) {
    if (r === t || r.temp || !r.s?.discounts.length || dist(r, t) > r.s.range) continue;
    for (const d of r.s.discounts) if (matchOnly(d.only, t)) disc += d.v;
  }
  const up = TOWERS[t.type].paths[p][1][t.up[p]];
  const extra = up[2].opolis ? 5000 * opolisFarms(g, t).length : 0;   // Mégapole : +5 000 par ferme absorbée
  return roundTo5(up[1] * g.D.cost * (g.M?.costMul || 1) * (1 - Math.min(0.35, disc)) + extra);
}

export function upgrade(g, t, p) {
  if (upgradeBlock(g, t, p)) return false;
  const cost = upgradeCost(g, t, p);
  if (g.cash < cost) return false;
  g.cash -= cost;
  t.invested += cost;
  t.up[p]++;
  const fx = TOWERS[t.type].paths[p][1][t.up[p] - 1][2];
  if (fx.ability) t.abilityCD = 0;
  if (fx.sacrifice) { t.up[p]--; doSacrifice(g, t); t.up[p]++; }   // portée d'avant l'amélioration
  if (fx.opolis) { const farms = opolisFarms(g, t); t.opolis = farms.reduce((n, o) => n + o.invested, 0); for (const o of farms) removeTower(g, o); }
  g.dirty = true;
  g.events.push(t.up[p] === 5 ? "ultimate" : "upgrade");
  return true;
}

export const sellValue = (g, t) => Math.floor(t.invested * (towerStats(g, t).sellRate || SELL)) + Math.floor(t.bank || 0);

function removeTower(g, t) {
  g.towers = g.towers.filter((o) => o !== t && o.temp?.owner !== t.id);
  g.ground = g.ground.filter((o) => o.tw !== t);
  g.crystals = (g.crystals || []).filter((c) => c.tw !== t);
  for (const o of g.towers) if (o.deck?.ship === t.id) removeTower(g, o);   // les tours du pont partent avec le navire
  g.dirty = true;
}

export function sell(g, t) {
  if (g.M?.noSell) return false;
  g.cash += sellValue(g, t);
  for (const o of g.towers) if (o.deck?.ship === t.id) g.cash += sellValue(g, o);
  removeTower(g, t);
  g.events.push("sell");
}

// Chinook (hélico, Ravitailleur) : déplace une tour terrestre ailleurs sur la carte.
export const CHINOOK_CD = 30;
export function canCarry(g, heli, o) {
  return !!(heli && o && towerStats(g, heli).chinook && o !== heli && !o.temp && !o.deck && !TOWERS[o.type].water && !["heli", "ace", "beast"].includes(o.type));
}
export function moveTower(g, heli, o, x, y) {
  if (!canCarry(g, heli, o) || (heli.carryCD || 0) > 0 || !canPlace(g, o.type, x, y, o)) return false;
  const deck = inWater(g.map, x, y) && !TOWERS[o.type].amphibious ? deckSlotAt(g, o.type, x, y, o) : null;
  if (deck) { x = deck.x; y = deck.y; o.deck = { ship: deck.ship.id, i: deck.i }; }
  const dx = x - o.x, dy = y - o.y;
  o.x = x; o.y = y;
  if (o.mx != null) { o.mx += dx; o.my += dy; }
  for (const k of ["wallPt", "necroPt"]) if (o[k] && Math.hypot(o[k].x - x, o[k].y - y) > towerStats(g, o).range) o[k] = null;
  heli.carryCD = CHINOOK_CD;
  g.fx.push({ kind: "tracer", x0: x - dx, y0: y - dy, x1: x, y1: y, t: 0.5, color: "#5dffb0" });
  g.dirty = true;
  g.events.push("place");
  return true;
}

export function withdraw(g, t) { if (!t.bank) return 0; const v = Math.floor(t.bank); g.cash += v; t.bank = 0; return v; }

/* ---------- Manches ---------- */

export function startRound(g) {
  if (g.inRound || g.lost) return false;
  g.round++;
  g.queue = [];
  for (const gr of roundGroups(g.round, !!g.M?.alt)) for (let i = 0; i < gr.count; i++) g.queue.push({ t: gr.delay + i * gr.gap, type: gr.type, camo: gr.camo, regrow: gr.regrow, fort: gr.fort });
  g.queue.sort((a, b) => a.t - b.t);
  g.roundT = 0;
  g.inRound = true;
  for (const t of g.towers) {
    if (t.temp) continue;
    t.abUsed = {}; t.hooks = 0; t.isabmCut = 0;
    const s = towerStats(g, t);
    if (s.selfUltra) t.ultra = Math.min(10, (t.ultra || 0) + 1);
    if (s.crates) { t.crystQ = s.crates; t.crystV = s.crateValue * incomeMul(g); t.crystT = 1; t.crystGap = 2.5; }   // Araignée : caisses à ramasser
  }
  // fermes (BTD6) : la production de la manche tombe en cristaux à ramasser
  const im = incomeMul(g);
  for (const t of g.towers) {
    if (!crystalFarm(g, t) || g.primal) continue;
    const inc = (towerStats(g, t).income || 0) * im * (t.fert > 0 ? 1.2 : 1);
    if (inc <= 0) continue;
    const n = Math.min(16, Math.max(4, Math.round(inc / 40)));
    t.crystQ = n; t.crystV = inc / n; t.crystT = 0.5; t.crystGap = 12 / n;
  }
  g.events.push("round");
  return true;
}

// Ferme dont la production est à ramasser (pas la banque, pas le marché qui ramasse tout seul).
const crystalFarm = (g, t) => !t.temp && t.type === "farm" && !towerStats(g, t).bank && t.up[2] < 3;
function dropCrystal(g, t) {
  const a = Math.random() * TAU, r = 18 + Math.random() * 26;
  const life = t.s?.ezCollect ? 25 : 15;
  (g.crystals ||= []).push({ x: Math.max(12, Math.min(W - 12, t.x + Math.cos(a) * r)), y: Math.max(36, Math.min(H - 12, t.y + Math.sin(a) * r)), v: t.crystV, life, life0: life, tw: t, ez: !!t.s?.ezCollect });
  t.crystQ--;
}
// Ramasse les cristaux sous la souris ; renvoie les crédits gagnés.
export function collect(g, x, y) {
  let got = 0;
  for (const c of g.crystals || []) {
    if (c.done || Math.hypot(c.x - x, c.y - y) > (c.ez ? 55 : 28)) continue;
    c.done = true; got += c.v;
    g.fx.push({ kind: "text", x: c.x, y: c.y - 10, text: `+${Math.round(c.v)}`, color: "#5dffb0", t: 0.7 });
  }
  if (!got) return 0;
  g.crystals = g.crystals.filter((c) => !c.done);
  if (g.debt > 0) { const pay = Math.min(g.debt, got / 2); g.debt -= pay; got -= pay; }
  g.cash += got;
  return got;
}

function endRound(g) {
  g.inRound = false;
  for (const t of g.towers) {
    while (t.crystQ > 0) dropCrystal(g, t);
    if (t.grave) t.grave = [0, t.grave[0]];   // cimetière du nécromancien : gardé 2 manches
    if (t.boosts.some((b) => b.rounds)) t.boosts = t.boosts.filter((b) => !b.rounds || --b.rounds > 0);
    if (t.potion > 0) { t.potion--; g.dirty = true; }
    if (!t.temp && isHero(t)) heroGain(g, t, roundXP(g.round));
  }
  if (g.shop) shopRestock(g);
  for (const f of g.figures || []) f.value = Math.min(1e7, f.value * (g.round <= 30 ? 1.1 : g.round <= 81 ? 1.05 : 1.02));
  for (const o of g.ground) if (o.rounds && --o.rounds <= 0) o.life = 0;
  for (const t of g.towers) {
    if (t.temp?.rounds && --t.temp.rounds <= 0) t.temp.life = 0;
    if (t.fert > 0) t.fert--;
  }
  let bonus = g.M?.noRoundCash ? 0 : Math.round(roundCash(g.round) * (g.M?.cashMul || 1));
  let lives = 0, income = 0;
  const im = incomeMul(g);
  for (const t of g.towers) {
    if (t.temp) continue;
    const s = towerStats(g, t);
    if (im) lives += s.lifeIncome || 0;
    if (s.scrap) { bonus += Math.floor((t.pops - (t.popsRound || 0)) * 0.5 * s.scrap * im); }
    t.popsRound = t.pops;
    const fert = t.fert > 0 ? 1.2 : 1;
    if (g.primal) continue;   // Colère primordiale : plus de revenus des tours
    if (s.roundBonus) income += s.roundBonus * im;
    if (s.bank) t.bank = Math.min(s.bank, t.bank * (1.15 + (g.bankHack || 0)) + (s.income || 0) * im * fert);
    else if (!crystalFarm(g, t)) income += (s.income || 0) * im * fert;
  }
  if (g.debt > 0) { const pay = Math.min(g.debt, Math.floor((bonus + income) / 2)); g.debt -= pay; income -= pay; }
  bonus += income;
  g.cash += bonus;
  g.lives += lives;
  g.lastBonus = bonus;
  g.ground = g.ground.filter((o) => o.kind !== "pile" || o.a.longLife);
  g.events.push("roundEnd");
  if (!g.won && !g.sandbox && g.round >= g.last) { g.won = true; g.events.push("win"); }
  if (g.auto) g.autoT = 0.6;
}

function spawn(g, type, dist0, mods = {}) {
  const def = BUBBLES[type];
  const b = {
    id: g.nextId++, type, dist: dist0, camo: (!!mods.camo && !def.moab) || !!def.camo, regrow: !!mods.regrow && CHAIN.includes(type), regrowTop: mods.regrowTop || type,
    fort: !!mods.fort && !!def.fortHp, frozen: 0, stun: 0, slowT: 0, slowMul: 1, regrowT: 0, x: 0, y: 0, ang: 0, gold: !!mods.gold, dots: null, glue: mods.glue || null, brittle: 0, brittleDmg: 0,
  };
  b.hp = b.fort ? def.fortHp : def.hp || 1;
  if (def.moab && g.M?.moabHp) b.hp *= g.M.moabHp;
  if (def.moab && ((g.sabotage?.moab && g.sabotage.t > 0) || (g.shadow && !def.bad))) b.hp = Math.ceil(b.hp * 0.75);
  b.maxHp = b.hp;
  const p = posAt(g.path, dist0);
  b.x = p.x; b.y = p.y; b.ang = p.ang;
  g.bubbles.push(b);
  return b;
}

// Bac à sable : envoie des bulles à la demande, ou change le numéro de la prochaine manche.
export function sendBubbles(g, type, count, mods = {}, gap = 0.25) {
  if (!BUBBLES[type]) return;
  for (let i = 0; i < Math.min(500, count); i++) g.sendQ.push({ t: g.t + i * gap, type, ...mods });
  g.sendQ.sort((a, b) => a.t - b.t);
}
export function setNextRound(g, n) { if (!g.inRound) g.round = Math.max(0, Math.min(999, Math.floor(n) - 1)); }
export function clearBubbles(g) { g.bubbles = []; g.sendQ = []; g.queue = []; g.projs = []; g.lobs = []; }

/* ---------- Dégâts ---------- */

function canDamage(b, a) {
  const k = a.kind, t = b.type;
  if (t === "purple" && (k === "fire" || k === "energy" || k === "magic")) return false;   // violette : ni feu, ni énergie, ni magie
  if (b.brittle > 0) return true;
  if ((t === "lead" || t === "ddt") && !a.lead && (k === "sharp" || k === "cold" || a.noLead)) return false;
  if ((t === "black" || t === "zebra" || t === "ddt") && !a.black && k === "explosive") return false;
  if ((t === "white" || t === "zebra") && !a.white && k === "cold") return false;
  if (b.frozen > 0 && k === "sharp" && !a.lead && !BUBBLES[t].moab) return false;
  return true;
}

const freezable = (x, a) => !BUBBLES[x.type].moab && (x.type !== "lead" || a.lead) && ((x.type !== "white" && x.type !== "zebra") || a.white);

function applyStatus(g, x, a, tw, fromParent) {
  if (x.dead) return;
  const def = BUBBLES[x.type];
  if (def.bad) { // Colosse : seulement les effets qui ne le ralentissent pas
    if (a.dot) x.dots = [...(x.dots || []).filter((d) => d.kind !== a.dot.kind), { ...a.dot, left: a.dot.t, acc: 0, tw }];
    if (a.brittle) { x.brittle = 3; x.brittleDmg = Math.max(x.brittleDmg, a.brittle); }
    if (a.sticky && !x.sticky) x.sticky = { dmg: a.sticky.dmg, t: a.sticky.t, tw };
    if (a.unstable) x.unstable = a.unstable;
    return;
  }
  if (a.glue && (!fromParent || a.glue.soak) && (!def.moab || a.glue.moab)) x.glue = { ...a.glue, left: a.glue.t, acc: 0, tw };
  if (a.dot) x.dots = [...(x.dots || []).filter((d) => d.kind !== a.dot.kind), { ...a.dot, left: a.dot.t, acc: 0, tw }];
  if (a.stun && (!def.moab || a.stunMoab)) x.stun = Math.max(x.stun, a.stun);
  if (a.knock && !fromParent) knock(x, a.knock, a.moabKnock);
  if (a.decamo && x.type !== "ddt") x.camo = false;
  if (a.shatter) { // Obus fracassants (BTD6)
    if (x.fort && !["zomg", "ddt", "bad"].includes(x.type)) { x.fort = false; const k = (def.hp || 1) / (def.fortHp || 1); x.hp = Math.max(1, Math.ceil(x.hp * k)); x.maxHp = Math.max(1, Math.ceil(x.maxHp * k)); }
    if (x.type !== "ddt") x.camo = false;
    x.regrow = false;
  }
  if (a.deregrow) x.regrow = false;
  if (a.brittle) { x.brittle = 3; x.brittleDmg = Math.max(x.brittleDmg, a.brittle); }
  if (a.goldHit) x.gold = true;
  if (a.freezeHit && freezable(x, a)) { x.frozen = Math.max(x.frozen, a.freezeHit); x.thawSlow = a.slowAfter || 0; }
  if (a.freezeMoab && def.moab) x.frozen = Math.max(x.frozen, a.freezeMoab);
  if (a.moabSlow && def.moab) { x.slowT = 2; x.slowMul = Math.min(x.slowMul, 1 - a.moabSlow); }
  if (a.sticky && def.moab && !x.sticky) x.sticky = { dmg: a.sticky.dmg, t: a.sticky.t, tw };
  if (a.unstable && def.moab) x.unstable = a.unstable;
  if (a.shrink && !def.moab && !fromParent && rbe(x.type) <= rbe("ceramic") && x.type !== "red") { x.type = "red"; x.hp = x.maxHp = 1; x.regrow = false; }
}

function knock(x, amount, moabToo) {
  const moab = BUBBLES[x.type].moab;
  if (BUBBLES[x.type].bad) return;
  if (moab && !moabToo) return;
  x.dist = Math.max(0, x.dist - (moab ? amount * 0.35 : amount));
}

// Renvoie "block" (résiste : le projectile s'arrête), "skip" (ignoré) ou "hit".
function hitBubble(g, b, a, tw, dmg = a.dmg, quiet = false) {
  if (b.dead) return "skip";
  const def = BUBBLES[b.type];
  if (a.moabOnly && !def.moab) return "skip";
  if (!canDamage(b, a)) { if (!quiet) g.fx.push({ kind: "block", x: b.x, y: b.y, t: 0.25 }); return "block"; }
  let d = dmg;
  if (d > 0) {
    if (def.moab) d += a.moab || 0;
    if (b.type === "ceramic") d += a.ceram || 0;
    if (b.fort) d += a.fort || 0;
    if (b.brittle > 0) d += b.brittleDmg;
    if (a.slowBonus && (b.slowT > 0 || b.stun > 0 || b.frozen > 0 || b.glue)) d += a.slowBonus;
  }
  const kids = d > 0 ? damage(g, b, d, tw, a) : null;
  for (const x of b.dead ? kids || [] : [b]) applyStatus(g, x, a, tw, b.dead);
  return "hit";
}

// Les éclatements d'une invocation (tourelle, phénix, avion…) comptent aussi pour la tour qui l'a créée, comme dans BTD6.
function addPops(g, tw, n) {
  g.pops += n;
  if (!tw) return;
  tw.pops += n;
  if (tw.ownerRef && tw.ownerRef !== tw) tw.ownerRef.pops += n;
}
function damage(g, b, dmg, tw, a) {
  if (b.dead) return null;
  // Compteur d'éclatements (BTD6) : chaque point de dégât compte, y compris sur les céramiques et les dirigeables.
  if (b.hp > dmg) { b.hp -= dmg; b.hitT = 0.08; if (dmg >= 1) addPops(g, tw, Math.floor(dmg)); return null; }
  const overflow = dmg - b.hp;
  if (b.hp > 1) addPops(g, tw, Math.floor(b.hp) - 1);
  b.dead = true;
  if (b.type === "bad") for (const t of g.towers) if (!t.temp && t.s?.roundBonus) g.cash += 10000 * incomeMul(g);
  const def = BUBBLES[b.type];
  let cash = popGain(g) * (1 + (tw?.s?.popCash || 0)) + (b.gold ? incomeMul(g) : 0);
  if (a?.gold && b.type === "lead") cash += a.gold * incomeMul(g);
  g.cash += cash;
  addPops(g, tw, 1);
  g.fx.push({ kind: "pop", x: b.x, y: b.y, r: def.r, color: def.color, t: def.moab ? 0.6 : 0.25 });
  if (def.moab) g.events.push("moabPop");
  else if (Math.random() < 0.3) g.events.push("pop");
  if (a?.popFrags && b.frozen > 0) frags(g, b.x, b.y, a.popFrags, tw);
  // nécromancien : chaque bulle éclatée à sa portée remplit son cimetière (un seul cimetière par bulle)
  if (g.necros?.length) for (const n of g.necros) { if (Math.hypot(n.x - b.x, n.y - b.y) > n.s.range) continue; const gr = (n.grave ||= [0, 0]); if (gr[0] + gr[1] < (n.s.graveCap || 500)) { gr[0]++; break; } }
  // Glu implacable : une flaque de glu reste sur le chemin
  if (b.glue?.splat && !def.moab) g.ground.push({ kind: "zone", glueBlob: true, x: b.x, y: b.y, r: 13, a: { dmg: 0, every: 0.2, pierce: 30, kind: "normal", glue: { ...b.glue, splat: false, moab: false } }, tw: b.glue.tw, life: 5, acc: 0 });
  if (b.unstable && def.moab) explode(g, b.x, b.y, { dmg: b.unstable, splash: 60, pierce: 40, kind: "explosive", black: true }, tw);
  const kids = [];
  def.children.forEach((c, i) => {
    const child = spawn(g, c, Math.max(0, b.dist - i * 7 + (def.children.length > 1 ? 3 : 0)), { camo: b.camo, regrow: b.regrow, regrowTop: b.regrowTop, gold: b.gold, glue: b.glue?.soak ? { ...b.glue } : null });
    child.x = b.x; child.y = b.y;
    kids.push(child);
    if (overflow > 0) damage(g, child, overflow, tw, a);
  });
  return kids;
}

/* ---------- Tirs ---------- */

const visible = (b, s) => !b.dead && (!b.camo || s.camo);

function pickTarget(g, t, s, o, range, mode, filter) {
  let best = null, score = -Infinity;
  for (const b of g.bubbles) {
    if (!visible(b, s) || (filter && !filter(b))) continue;
    const d = Math.hypot(b.x - o.x, b.y - o.y);
    if (d > range + BUBBLES[b.type].r) continue;
    const v = mode === "last" ? -b.dist : mode === "close" ? -d : mode === "strong" ? rbe(b.type, b.fort) * 1000 + b.dist : b.dist;
    if (v > score) { score = v; best = b; }
  }
  return best;
}

const originOf = (t) => (t.mx != null ? { x: t.mx, y: t.my } : { x: t.x, y: t.y });

function boostOf(t) {
  let rate = 1, dmg = 0, pierce = 1, lead = false, padd = 0, dmul = 1;
  for (const b of t.boosts) { rate *= b.rate || 1; dmg += b.dmg || 0; pierce *= b.pierce || 1; lead ||= !!b.lead; padd += b.pierceAdd || 0; dmul *= b.dmgMul || 1; }
  return { rate, dmg, pierce, lead, padd, dmul };
}

function effRate(g, t, a) {
  const s = t.s;
  let r = a.rate * (a.rateMul || 1) * (1 + (a.rateB || 0)) * boostOf(t).rate * (1 + 0.05 * t.ultra);
  if (s.vengeance) r *= 1 + 1.5 * Math.max(0, Math.min(1, (g.startLives - g.lives) / g.startLives));
  if (s.wrath) r *= 1 + 0.025 * t.wrath;
  else if (s.streak) r *= 1 + 0.02 * t.wrath;
  if (s.eliteDef) { // Défenseur d'élite (BTD6) : +1 % par % du chemin parcouru par la bulle la plus avancée ; ×4 après une fuite
    let f = 0; for (const b of g.bubbles) if (!b.dead) f = Math.max(f, b.dist / g.path.total);
    r *= 1 + Math.min(1, f);
    if ((t.eliteT || 0) > g.t) r *= 4;
  }
  if (a.shot === "walker") r *= 1 + Math.min(0.5, 0.1 * Math.floor(graveOf(t) / 100));
  if (s.lone && g.towers.filter((o) => !o.temp && o !== t && dist(o, t) <= s.range).length <= 2) r *= 1 + s.lone;
  return r;
}

function shotAtk(t, a) {
  const bo = boostOf(t);
  if (!bo.dmg && bo.pierce === 1 && !bo.lead && !bo.padd && bo.dmul === 1) return a;
  return { ...a, dmg: a.dmg > 0 ? (a.dmg + bo.dmg) * bo.dmul : a.dmg, moab: a.moab ? a.moab * bo.dmul : a.moab, frags: a.frags && bo.dmul !== 1 ? { ...a.frags, dmg: a.frags.dmg * bo.dmul, stunBad: true } : a.frags, pierce: a.pierce < 900 ? Math.ceil(a.pierce * bo.pierce) + bo.padd : a.pierce, lead: a.lead || bo.lead, black: a.black || bo.lead };
}

function projectile(g, o, ang, a, tw, extra = {}) {
  const range = a.range || (tw.s.range < 5000 ? tw.s.range : 900);
  g.projs.push({
    x: o.x + Math.cos(ang) * 10, y: o.y + Math.sin(ang) * 10, vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed,
    r: (a.shot === "bomb" ? 6 : a.ball ? 7 : 4) + (a.r || 0), pierce: a.pierce, dmg: a.dmg, a, tw, hit: new Set(),
    life: Math.min(1.8, (range * (a.lifeK || 1.2)) / a.speed + 0.1), mode: a.seek ? "seek" : "straight", bomb: a.shot === "bomb", ...extra,
  });
}

function frags(g, x, y, f, tw) {
  const fa = { shot: "dart", kind: "sharp", speed: 380, ...f, multi: 1 };
  for (let i = 0; i < f.n; i++) {
    const ang = (i / f.n) * TAU + Math.random() * 0.3;
    g.projs.push({ x, y, vx: Math.cos(ang) * 380, vy: Math.sin(ang) * 380, r: 3, pierce: f.pierce || 1, dmg: f.dmg || 1, a: fa, tw, hit: new Set(), life: 0.3, mode: "straight", frag: true });
  }
}

function explode(g, x, y, a, tw) {
  const R = a.splash || 30;
  let n = 0;
  for (const b of g.bubbles.slice()) {
    if (n >= a.pierce) break;
    if (b.dead || Math.hypot(b.x - x, b.y - y) > R + BUBBLES[b.type].r) continue;
    if (hitBubble(g, b, a, tw, a.dmg, true) !== "skip") n++;
  }
  g.fx.push({ kind: "boom", x, y, r: R, t: 0.3, color: a.kind === "cold" ? "rgba(159,243,255,.35)" : a.kind === "normal" ? "rgba(61,220,104,.3)" : "rgba(255,154,61,.35)" });
  if (a.frags) frags(g, x, y, a.frags, tw);
  if (a.cluster) {
    const c = a.cluster;
    const ca = { shot: "bomb", kind: "explosive", speed: 300, dmg: c.dmg, pierce: c.pierce, splash: c.splash, black: a.black, moab: a.moab, cluster: c.recur ? { ...c, recur: false, n: 4 } : null, multi: 1 };
    for (let i = 0; i < c.n; i++) {
      const ang = (i / c.n) * TAU;
      g.projs.push({ x, y, vx: Math.cos(ang) * 300, vy: Math.sin(ang) * 300, r: 4, pierce: 1, dmg: c.dmg, a: ca, tw, hit: new Set(), life: 0.22, mode: "straight", bomb: true });
    }
  }
}

function ring(g, o, radius, a, tw, s) {
  let n = 0;
  for (const b of g.bubbles.slice()) {
    if (n >= a.pierce) break;
    if (b.dead || (a.shot === "pulse" && !visible(b, s))) continue;
    if (radius !== Infinity && Math.hypot(b.x - o.x, b.y - o.y) > radius + BUBBLES[b.type].r) continue;
    if (a.shot === "pulse" && !canDamage(b, a) && !(BUBBLES[b.type].moab)) continue;
    if (hitBubble(g, b, a, tw, a.dmg, true) !== "skip") n++;
  }
  return n;
}

function beam(g, o, ang, a, tw, Lover = null) {
  const L = Lover ?? (tw.s.range < 5000 ? tw.s.range : 1150);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const w = (a.beamW || 1) * 3;
  const list = [];
  for (const b of g.bubbles) {
    if (b.dead) continue;
    const px = b.x - o.x, py = b.y - o.y;
    const along = px * dx + py * dy;
    if (along < 0 || along > L) continue;
    if (Math.abs(px * dy - py * dx) > w + BUBBLES[b.type].r) continue;
    list.push([along, b]);
  }
  list.sort((p, q) => p[0] - q[0]);
  let n = 0;
  for (const [, b] of list) { if (n >= a.pierce) break; const r = hitBubble(g, b, a, tw, a.dmg, true); if (r === "hit") n++; }
  // point de focalisation (Accélérateur à plasma) : gros dégâts au bout du rayon
  if (a.focus) {
    const fx = o.x + dx * L, fy = o.y + dy * L, fa = { ...a, dmg: a.focus.dmg, moab: (a.moab || 0) + a.focus.moab };
    for (const b of g.bubbles.slice()) if (!b.dead && Math.hypot(b.x - fx, b.y - fy) <= a.focus.r + BUBBLES[b.type].r) hitBubble(g, b, fa, tw, fa.dmg, true);
  }
  if (tw.type === "dartling") { tw.laser = { until: g.t + Math.max(0.12, 1.3 / Math.max(1, a.rate || 1)), w: Math.max(2, w), L, focus: !!a.focus }; return; }
  g.fx.push({ kind: "beam", x0: o.x, y0: o.y, x1: o.x + dx * L, y1: o.y + dy * L, w: Math.max(2, w), t: 0.1, color: tw.s.color || TOWERS[tw.type]?.color || "#fff" });
}

function placePile(g, t, a, pts, cap = true) {
  const p = pts[Math.floor(Math.random() * pts.length)];
  if (!p) return;
  g.ground.push({ kind: "pile", x: p.x + (Math.random() - 0.5) * 10, y: p.y + (Math.random() - 0.5) * 10, r: a.trap ? 14 : 10, pierce: a.pierce, a, tw: t, life: a.life || 30, hit: new Set(), fill: 0 });
  if (!cap) return;
  const mine = g.ground.filter((o) => o.tw === t && o.kind === "pile");
  if (mine.length > (a.trap ? 3 : 40)) g.ground.splice(g.ground.indexOf(mine[0]), 1);
}

// Point visé par le mitrailleur (souris, point verrouillé ou bulle en mode Indépendant).
function dartlingWant(g, t, s, o) {
  if (t.target === "locked") return t.lockPt || { x: o.x, y: o.y - 100 };
  if (t.target === "indep") return pickTarget(g, t, s, o, 9999, "first");
  return g.mouseLast || null;
}

function fire(g, t, a) {
  const s = t.s;
  if (t.disabledUntil > g.t) return false;
  if (a.needMorph && !((t.morphT || 0) > g.t)) return false;
  if (t.type === "sub" && !!a.sub !== (t.target === "submerge")) return false;   // en plongée : seulement sonar et réacteur
  const o = originOf(t);
  const range = a.global ? 9999 : (a.near ?? s.range) * (a.rangeK || 1);
  const mode = a.strong ? "strong" : a.arm2 ? t.target2 || "first" : t.target;
  const A = shotAtk(t, a);
  const anyNear = (R) => g.bubbles.some((b) => !b.dead && Math.hypot(b.x - o.x, b.y - o.y) <= R + BUBBLES[b.type].r && (visible(b, s) || a.shot === "ring"));
  const aimAt = () => {
    if (t.type === "dartling" && t.target !== "indep") return g.bubbles.length ? { x: o.x + Math.cos(t.ang) * 300, y: o.y + Math.sin(t.ang) * 300 } : null;
    if (s.intel && !a.global) {
      const others = g.towers.filter((o) => !o.temp && o !== t && o.s);
      const f0 = (b) => others.some((o) => Math.hypot(b.x - o.x, b.y - o.y) <= o.s.range) || Math.hypot(b.x - o.x, b.y - o.y) <= range;
      return pickTarget(g, t, s, o, 9999, ["first", "last", "strong", "close"].includes(mode) ? mode : "first", f0);
    }
    const filter = a.moabOnly ? (b) => BUBBLES[b.type].moab && !b.sticky : a.glue ? (b) => !b.glue && (a.glue.moab || !BUBBLES[b.type].moab) : null;
    return pickTarget(g, t, s, o, range, ["first", "last", "strong", "close"].includes(mode) ? mode : "first", filter);
  };
  switch (a.shot) {
    case "dart": case "bomb": case "rang": case "hitscan": case "beam": case "chain": {
      if (a.targets && (a.shot === "dart" || a.shot === "bomb")) { // plusieurs cibles à la fois (premier, dernier, proche…)
        let any = false;
        for (const m of a.targets) {
          const tg = pickTarget(g, t, s, o, range, m);
          if (!tg) continue;
          any = true;
          projectile(g, o, Math.atan2(tg.y - o.y, tg.x - o.x), A, t);
        }
        if (any) g.events.push(a.shot === "bomb" ? "bomb" : "dart");
        return any;
      }
      const tg0 = aimAt(), tg = tg0;
      if (!tg) return false;
      let ang = Math.atan2(tg.y - o.y, tg.x - o.x);
      if (a.name === "main" && t.type !== "dartling") t.ang = ang;
      if (a.arm2) t.ang2 = ang;
      t.shots++;
      let dmg = A.dmg;
      if (A.crit && t.shots % A.crit[0] === 0) { dmg *= A.crit[1]; g.fx.push({ kind: "text", x: o.x, y: o.y - 22, text: "CRITIQUE", color: "#fcee0a", t: 0.6 }); }
      const AA = dmg !== A.dmg ? { ...A, dmg } : A;
      if (a.shot === "hitscan") for (let shot = 0; shot < AA.multi; shot++) {
        const tg = shot === 0 ? tg0 : aimAt() || tg0;
        const hits = [tg];
        if (AA.pierce > 1) hits.push(...g.bubbles.filter((b) => b !== tg && !b.dead && Math.hypot(b.x - tg.x, b.y - tg.y) < 70).sort((p, q) => Math.hypot(p.x - tg.x, p.y - tg.y) - Math.hypot(q.x - tg.x, q.y - tg.y)).slice(0, AA.pierce - 1));
        g.fx.push({ kind: "tracer", x0: o.x, y0: o.y, x1: tg.x, y1: tg.y, t: 0.12, color: "#fcee0a" });
        const at = { x: tg.x, y: tg.y };
        for (const b of hits) if (hitBubble(g, b, AA, t) === "block") break;
        if (AA.frags) frags(g, at.x, at.y, AA.frags, t);
        g.events.push("snipe");
      }
      else if (a.shot === "chain") {
        const pts = [[o.x, o.y]];
        const done = new Set();
        let cur = tg;
        for (let i = 0; i < (AA.chain || 4) && cur; i++) {
          done.add(cur.id); pts.push([cur.x, cur.y]);
          hitBubble(g, cur, AA, t, AA.dmg, true);
          let next = null, nd = 90;
          for (const b of g.bubbles) { if (done.has(b.id) || b.dead) continue; const d = Math.hypot(b.x - cur.x, b.y - cur.y); if (d < nd) { nd = d; next = b; } }
          cur = next;
        }
        g.fx.push({ kind: "zap", pts, t: 0.14, color: "#b58cff" });
        g.events.push("zap");
      } else {
        const n = AA.multi;
        for (let i = 0; i < n; i++) {
          const straight = a.shot === "beam" && t.type === "dartling";
          const da = straight ? 0 : (i - (n - 1) / 2) * (AA.spread || 0) + (Math.random() - 0.5) * AA.inacc;
          if (a.shot === "beam") {
            let L = null;
            if (t.type === "dartling" && !AA.infinite) { const w = dartlingWant(g, t, s, o); if (w) L = Math.max(30, Math.hypot(w.x - o.x, w.y - o.y)); }
            beam(g, o, ang + da, AA, t, L);
          }
          else if (a.shot === "rang") {
            const d = Math.max(50, Math.min(range < 5000 ? range : 300, Math.hypot(tg.x - o.x, tg.y - o.y) + 20));
            g.projs.push({ x: o.x, y: o.y, ox: o.x, oy: o.y, ang: ang + da, d, th: 0, r: 6, pierce: AA.pierce, dmg: AA.dmg, a: AA, tw: t, hit: new Set(), life: 9, mode: "rang", side: i % 2 ? -1 : 1 });
          } else {
            // le tir vit au moins le temps d'atteindre sa cible (Renseignement : cibles hors de portée du sous-marin)
            const base = Math.min(1.8, ((AA.range || (s.range < 5000 ? s.range : 900)) * (AA.lifeK || 1.2)) / AA.speed + 0.1);
            const need = (Math.hypot(tg.x - o.x, tg.y - o.y) + 30) / AA.speed + 0.1;
            projectile(g, o, ang + da, AA, t, need > base ? { life: need } : {});
          }
        }
        if (a.name === "main") g.events.push(a.shot === "bomb" ? "bomb" : a.shot === "beam" ? "zap" : "dart");
      }
      return true;
    }
    case "burst": {
      if (!anyNear(range)) return false;
      const n = A.multi;
      const off = g.t * (A.spin || 0.7);
      for (let i = 0; i < n; i++) projectile(g, o, off + (i / n) * TAU, A, t, { life: (Math.min(range, 400) * (A.lifeK || 1)) / A.speed + 0.05 });
      g.events.push("dart");
      return true;
    }
    case "ring": case "pulse": {
      const R = a.global ? Infinity : a.radius || s.range;
      if (R !== Infinity && !anyNear(R)) return false;
      if (R === Infinity && !g.bubbles.length) return false;
      const n = ring(g, o, R, A, t, s);
      if (R !== Infinity) g.fx.push({ kind: a.shot === "pulse" ? "pulse" : "ring", x: o.x, y: o.y, r: R, t: 0.3, color: a.kind === "fire" ? "#ff7a2a" : TOWERS[t.type]?.color || "#fff" });
      if (n && a.shot === "pulse") g.events.push("freeze");
      return n > 0 || a.shot === "ring";
    }
    case "lob": {
      let tx, ty;
      if (a.targeted) { const tg = aimAt(); if (!tg) return false; tx = tg.x; ty = tg.y; }
      else { if (!g.bubbles.some((b) => !b.dead)) return false; tx = t.aim.x; ty = t.aim.y; }
      for (let i = 0; i < A.multi; i++) {
        const r = Math.random() * A.spreadR, an = Math.random() * TAU;
        g.lobs.push({ x0: o.x, y0: o.y, x: tx + Math.cos(an) * r, y: ty + Math.sin(an) * r, t: 0, T: (A.flight || 0.6) * (0.9 + Math.random() * 0.2) + i * 0.08, a: A, tw: t });
      }
      if (a.name === "main") t.ang = Math.atan2(ty - o.y, tx - o.x);
      g.events.push("bomb");
      return true;
    }
    case "zone": {
      let x, y;
      if (a.wall) {
        // Mur de feu (BTD6) : sur la partie du chemin la plus proche ; avec Magie guidée, selon le ciblage ;
        // ou au point choisi par le joueur (option en plus de BTD6).
        if (!g.bubbles.some((b) => !b.dead)) return false;
        if (t.wallPt && Math.hypot(t.wallPt.x - t.x, t.wallPt.y - t.y) <= s.range) { x = t.wallPt.x; y = t.wallPt.y; }
        else if (s.atk.main?.seek) { const tg = aimAt(); if (!tg) return false; x = tg.x; y = tg.y; }
        else {
          let best = null, bd = Infinity;
          for (const q of g.path.pts) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < bd && d <= s.range) { bd = d; best = q; } }
          if (!best) return false;
          x = best.x; y = best.y;
        }
      } else if (a.onPath) { const pts = g.path.pts.filter((p) => Math.hypot(p.x - t.x, p.y - t.y) <= s.range); if (!pts.length || !g.inRound) return false; const p = pts[Math.floor(Math.random() * pts.length)]; x = p.x; y = p.y; }
      else { const tg = aimAt(); if (!tg) return false; x = tg.x; y = tg.y; }
      g.ground.push({ kind: "zone", x, y, r: a.radius || 26, a: A, tw: t, life: a.life || 5, acc: 0 });
      return true;
    }
    case "pile": {
      if (!g.inRound) return false;
      let pts = g.path.pts.filter((p) => Math.hypot(p.x - t.x, p.y - t.y) <= s.range);
      if (!pts.length) return false;
      // ciblage de l'usine (comme dans BTD6) : normal (au hasard), proche, loin, intelligent (devant les bulles)
      const quarter = (list) => list.slice(0, Math.max(1, Math.ceil(list.length / 4)));
      const dTo = (p) => Math.hypot(p.x - t.x, p.y - t.y);
      if (t.target === "close") pts = quarter(pts.slice().sort((p, q) => dTo(p) - dTo(q)));
      else if (t.target === "far") pts = quarter(pts.slice().sort((p, q) => dTo(q) - dTo(p)));
      else if (t.target === "smart") {
        const lo = pts[0].d, hi = pts[pts.length - 1].d;
        const ahead = g.bubbles.filter((b) => !b.dead && b.dist >= lo - 40 && b.dist <= hi).reduce((m, b) => Math.max(m, b.dist), -1);
        if (ahead >= 0) { const near = pts.filter((p) => p.d >= ahead + 10 && p.d <= ahead + 70); if (near.length) pts = near; }
      }
      placePile(g, t, A, pts);
      return true;
    }
    case "walker": {
      // Nécromancien (BTD6) : relève les bulles de son cimetière ; elles remontent le chemin.
      if (!g.inRound || !g.bubbles.length) return false;
      const grave = graveOf(t);
      if (grave <= 0) return false;
      let p = null;
      if (t.necroPt && Math.hypot(t.necroPt.x - t.x, t.necroPt.y - t.y) <= s.range) p = t.necroPt;
      else { const pts = g.path.pts.filter((q) => Math.hypot(q.x - t.x, q.y - t.y) <= s.range); p = pts[pts.length - 1]; }
      if (!p) return false;
      t.undead = (t.undead || 0) + 1;
      const big = a.bigEvery && t.undead % a.bigEvery === 0 && grave >= 50;
      const pierce = big ? 60 : Math.min(grave + 1, 2 + Math.floor(Math.random() * 10));
      useGrave(t, big ? 50 : pierce - 1);
      const dmg = A.dmg + Math.min(2, Math.floor(grave / 200));
      const WA = big ? { ...A, dmg: dmg * 4, moab: 20, lead: true, black: true } : { ...A, dmg };
      g.projs.push({ x: p.x, y: p.y, dist: p.d, r: big ? 16 : 8, big, pierce, dmg: WA.dmg, a: WA, tw: t, hit: new Set(), life: a.life || 10, mode: "walker", speed: (a.speed || 80) * (big ? 0.6 : 1) });
      return true;
    }
    case "vine": {
      if (a.perRound && (t.hooks || 0) >= a.perRound) return false;
      const tg = pickTarget(g, t, s, o, range, "strong", (b) => (a.moabs || !BUBBLES[b.type].moab) && rbe(b.type, b.fort) <= (a.maxRbe || 60));
      if (!tg) return false;
      const n = rbe(tg.type, tg.fort);
      tg.dead = true;
      if (a.perRound) t.hooks = (t.hooks || 0) + 1;
      if (!a.noCash) g.cash += n * popGain(g);
      g.pops += n; t.pops += n;
      t.beastTgt = { x: tg.x, y: tg.y, t: g.t, k: a.name };
      g.fx.push({ kind: "vine", x0: o.x, y0: o.y, x1: tg.x, y1: tg.y, t: 0.4 });
      g.fx.push({ kind: "pop", x: tg.x, y: tg.y, r: 12, color: "#3ddc68", t: 0.3 });
      return true;
    }
    case "carry": {
      const tg = pickTarget(g, t, s, o, range, "first", (b) => (a.moabs || !BUBBLES[b.type].moab) && rbe(b.type, b.fort) <= (a.maxRbe || 5));
      if (!tg) return false;
      g.fx.push({ kind: "vine", x0: o.x, y0: o.y, x1: tg.x, y1: tg.y, t: 0.3, color: "#c98a5a" });
      t.beastTgt = { x: tg.x, y: tg.y, t: g.t, k: a.name };
      hitBubble(g, tg, A, t, A.dmg, true);
      if (!tg.dead) tg.dist = Math.max(0, tg.dist - (a.carry || 120) * (BUBBLES[tg.type].moab ? 1.5 : 1));
      return true;
    }
    case "vacuum": {
      const held = g.bubbles.filter((b) => b.held?.tw === t).length;
      const free = (a.cap || 3) - held;
      if (free <= 0) return false;
      const tg = aimAt();
      if (!tg) return false;
      const ang = Math.atan2(tg.y - o.y, tg.x - o.x);
      t.ang = ang;
      const list = g.bubbles.filter((b) => {
        if (b.dead || b.held || !visible(b, s)) return false;
        const def = BUBBLES[b.type];
        if ((def.moab && !a.moabs) || rbe(b.type, b.fort) > (a.maxRbe || 11) || (b.type === "lead" && !A.lead)) return false;
        const d = Math.hypot(b.x - o.x, b.y - o.y);
        if (d > range + def.r) return false;
        let da = Math.atan2(b.y - o.y, b.x - o.x) - ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        return d < 28 || Math.abs(da) <= (a.cone || 0.8) / 2;
      }).sort((p, q) => Math.hypot(p.x - o.x, p.y - o.y) - Math.hypot(q.x - o.x, q.y - o.y)).slice(0, Math.min(free, A.pierce));
      if (!list.length) return false;
      for (const b of list) b.held = { tw: t, a: A, t: a.hold || 1 };
      return true;
    }
    case "drop": {
      if (!anyNear((a.splash || 40) + 30)) return false;
      explode(g, o.x, o.y, A, t);
      g.events.push("bomb");
      return true;
    }
    case "summon": {
      if (a.summon === "megasentry") { // Maître bâtisseur : rouge, verte, bleue à tour de rôle ; elles explosent en s'éteignant
        const k = ["p_sentryR", "p_sentryG", "p_sentryB"][(t.megaI = ((t.megaI ?? -1) + 1) % 3)];
        if (g.towers.some((x) => x.temp?.owner === t.id && x.temp.kind === k)) return false;
        summon(g, t, k, a.life || 40, null, { boom: true });
        return true;
      }
      const alive = g.towers.filter((x) => x.temp?.owner === t.id && x.temp.kind === a.summon).length;
      if (alive >= (a.n || 1)) return false;
      summon(g, t, a.summon, a.life || 20);
      return true;
    }
  }
  return false;
}

const graveOf = (t) => (t.grave ? t.grave[0] + t.grave[1] : 0);
function useGrave(t, n) { const gr = t.grave; if (!gr) return; const a = Math.min(gr[1], n); gr[1] -= a; gr[0] = Math.max(0, gr[0] - (n - a)); }
// Point d'apparition choisi pour les morts-vivants : le point du chemin le plus proche, à portée.
export function setNecroPt(g, t, x, y) {
  let best = null, bd = 40;
  for (const q of g.path.pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd && Math.hypot(q.x - t.x, q.y - t.y) <= towerStats(g, t).range) { bd = d; best = q; } }
  if (!best) return false;
  t.necroPt = { x: best.x, y: best.y, d: best.d };
  return true;
}

function summon(g, owner, kind, life, at = null, extra = null) {
  const spec = summonSpec(kind, owner.s?.sentryLv || owner.s?.dronesLv || 0, owner.up);
  if (!spec) return;
  let x = at ? at.x : owner.x, y = at ? at.y : owner.y;
  if (!at && (kind === "sentry" || kind === "commando" || kind === "h_totem" || kind.startsWith("p_sentry") || kind === "p_shadow")) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * TAU, r = 25 + Math.random() * (owner.s.range * 0.8);
      const nx = owner.x + Math.cos(a) * r, ny = owner.y + Math.sin(a) * r;
      if (nx > 12 && ny > 34 && nx < W - 12 && ny < H - 12 && distToPath(g.path, nx, ny) > PATH_HALF + 8) { x = nx; y = ny; break; }
    }
  }
  const t = { id: g.nextId++, type: "_" + kind, x, y, r: spec.r || 9, up: [0, 0, 0], cds: {}, target: ["first", "last", "strong", "close"].includes(owner.target) ? owner.target : "first", pops: 0, invested: 0, ang: 0, shots: 0, abilityCD: 0, boosts: [], storm: 0, stormT: 0, wrath: 0, ultra: 0, bank: 0, oa: Math.random() * TAU, temp: { owner: owner.id, kind, life }, spec };
  if (extra) Object.assign(t.temp, extra);
  t.ownerRef = owner;
  if (spec.mobile || spec.orbit) { t.mx = (extra?.center || owner).x; t.my = (extra?.center || owner).y; }
  if (spec.orbit) { t.x = (extra?.center || owner).x; t.y = (extra?.center || owner).y; }
  t.s = buildStats(t);
  g.towers.push(t);
  g.dirty = true;
}

/* ---------- Bêtes du dresseur ---------- */

const lerp = (v, f) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * f : v);

function waterSpots(g, t, R) {
  const out = [];
  for (const [cx, cy, rx, ry] of g.map.water || []) for (let y = cy - ry; y <= cy + ry; y += 8) for (let x = cx - rx; x <= cx + rx; x += 8) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 0.8) continue;
    if (Math.hypot(x - t.x, y - t.y) <= R) out.push({ x, y });
  }
  return out;
}
const waterNear = (g, t, R) => waterSpots(g, t, R).length > 0;

// Dresseurs qui ont fusionné leur bête (chemin p) dans celle de t, directement ou non.
const contributors = (g, t, p) => g.towers.filter((c) => c.mergedInto?.[p] === t.id);

export function beastPower(g, t, p, depth = 0) {
  const tier = t.up[p];
  if (!tier || depth > 30) return 0;
  const [base, max] = BEAST_POWER[tier - 1];
  let pw = base;
  for (const c of contributors(g, t, p)) pw += beastPower(g, c, p, depth + 1);
  return Math.min(max, pw);
}
export function beastFactor(g, t, p) {
  const tier = t.up[p];
  if (!tier) return 0;
  const [base, max] = BEAST_POWER[tier - 1];
  return max > base ? (beastPower(g, t, p) - base) / (max - base) : 1;
}

// Zone où l'on peut placer une bête : la portée du dresseur et celle des dresseurs fusionnés avec lui.
export function handlerGroup(g, t, p, depth = 0) {
  if (depth > 30) return [t];
  return [t, ...contributors(g, t, p).flatMap((c) => handlerGroup(g, c, p, depth + 1))];
}
function inHandlerRange(g, t, p, x, y) {
  return handlerGroup(g, t, p).some((h) => Math.hypot(x - h.x, y - h.y) <= towerStats(g, h).range);
}

function beastState(g, t, p) {
  t.beasts ||= [null, null, null];
  if (t.beasts[p]) return t.beasts[p];
  const R = 125;
  let pos = { x: t.x, y: t.y };
  if (p === 0) {
    const spots = waterSpots(g, t, R).sort((a, b) => distToPath(g.path, a.x, a.y) - distToPath(g.path, b.x, b.y));
    if (spots[0]) pos = spots[0];
  } else {
    const near = g.path.pts.filter((q) => Math.hypot(q.x - t.x, q.y - t.y) <= R).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    if (near && p === 1) { const d = Math.hypot(near.x - t.x, near.y - t.y) || 1; pos = { x: near.x + ((t.x - near.x) / d) * 26, y: near.y + ((t.y - near.y) / d) * 26 }; }
    if (p === 2) {
      pos = { x: t.x, y: t.y - 20 };
      if (!t.drop) { const first = g.path.pts.filter((q) => Math.hypot(q.x - t.x, q.y - t.y) <= R).sort((a, b) => a.d - b.d)[0]; if (first) t.drop = { x: first.x, y: first.y, d: first.d }; }
    }
  }
  return (t.beasts[p] = { x: pos.x, y: pos.y, hx: pos.x, hy: pos.y, cd: 0.5, anim: 0, carry: null, tx: 0, ty: 0 });
}

// Déplace une bête (mer : dans l'eau ; terre : n'importe où à portée) ou le point de dépôt (ciel : sur le chemin).
export function moveBeast(g, t, p, x, y) {
  if (!t.up[p] || !inHandlerRange(g, t, p, x, y)) return false;
  if (p === 0 && !inWater(g.map, x, y)) return false;
  if (p === 2) {
    let best = null, bd = 30;
    for (const q of g.path.pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
    if (!best) return false;
    t.drop = { x: best.x, y: best.y, d: best.d };
    return true;
  }
  const st = beastState(g, t, p);
  st.x = st.hx = x; st.y = st.hy = y;
  return true;
}

// Fusion : la bête de `from` rejoint celle de `to` (même chemin, palier égal ou supérieur, dresseurs assez proches).
export function canMerge(g, from, to, p) {
  if (!from || !to || from === to || from.type !== "beast" || to.type !== "beast") return false;
  if (!from.up[p] || to.up[p] < from.up[p] || from.mergedInto?.[p] != null || to.mergedInto?.[p] != null) return false;
  return Math.hypot(from.x - to.x, from.y - to.y) <= towerStats(g, from).range + towerStats(g, to).range;
}
export function mergeBeast(g, from, to, p) {
  if (!canMerge(g, from, to, p)) return false;
  (from.mergedInto ||= {})[p] = to.id;
  if (from.beasts) from.beasts[p] = null;
  for (const b of g.bubbles) if (b.carried?.tw === from) b.carried = null;
  g.events.push("upgrade");
  g.dirty = true;
  return true;
}

function beastHit(g, b, a, t) { return hitBubble(g, b, a, t, a.dmg, true); }

function updateBeasts(g, t, dt) {
  const s = t.s;
  for (let p = 0; p < 3; p++) {
    const tier = t.up[p];
    if (!tier) continue;
    if (t.mergedInto?.[p] != null) {
      if (!g.towers.some((o) => o.id === t.mergedInto[p])) delete t.mergedInto[p]; else continue;
    }
    const st = beastState(g, t, p);
    const spec = BEASTS[p][tier - 1];
    const f = beastFactor(g, t, p);
    if (st.anim > 0) st.anim -= dt;
    const mode = t.target;
    if (p === 0) {
      if ((st.cd -= dt) > 0) continue;
      const reach = spec.reach;
      const grab = spec.grab ? lerp(spec.grab, f) : 0;
      const tg = pickTarget(g, t, s, st, reach, mode, grab ? (b) => !b.carried && rbe(b.type, b.fort) <= grab : (b) => !b.carried);
      if (!tg) { st.cd = 0.1; continue; }
      st.tx = tg.x; st.ty = tg.y; st.anim = 0.5;
      if (grab) {
        for (let k = 0; k < (spec.multi || 1); k++) {
          const v = k === 0 ? tg : pickTarget(g, t, s, st, reach, "strong", (b) => !b.dead && !b.carried && rbe(b.type, b.fort) <= grab);
          if (!v || v.dead) break;
          const n = rbe(v.type, v.fort);
          v.dead = true;
          g.cash += n * popGain(g); g.pops += n; t.pops += n;
          g.fx.push({ kind: "pop", x: v.x, y: v.y, r: 20, color: "#2f8bff", t: 0.5 });
          if (BUBBLES[v.type].moab) g.events.push("moabPop");
        }
        explode(g, tg.x, tg.y, { dmg: lerp(spec.splash, f), splash: 45, pierce: 30, kind: "normal", lead: true, black: true, multi: 1 }, t);
      } else {
        const a = { dmg: lerp(spec.dmg, f), pierce: 1, kind: "sharp", knock: spec.knock || 0 };
        let n = 0;
        for (const b of g.bubbles.slice()) { if (n >= Math.round(lerp(spec.pierce, f))) break; if (b.dead || Math.hypot(b.x - tg.x, b.y - tg.y) > 24) continue; if (beastHit(g, b, a, t) === "hit") n++; }
      }
      st.cd = 1 / lerp(spec.rate, f);
      g.events.push("pop");
    } else if (p === 1) {
      if ((st.cd -= dt) > 0) continue;
      const tg = pickTarget(g, t, s, st, spec.radius, mode);
      if (!tg) { st.cd = 0.1; continue; }
      st.tx = tg.x; st.ty = tg.y; st.anim = 0.3;
      const base = { dmg: lerp(spec.dmg, f), pierce: 1, kind: "sharp", lead: !!spec.lead, moab: spec.moab ? lerp(spec.moab, f) : 0 };
      const pierce = Math.round(lerp(spec.pierce, f));
      const list = g.bubbles.filter((b) => !b.dead && !b.carried && visible(b, s) && Math.hypot(b.x - st.x, b.y - st.y) <= spec.radius + BUBBLES[b.type].r).sort((a, b) => Math.hypot(a.x - tg.x, a.y - tg.y) - Math.hypot(b.x - tg.x, b.y - tg.y)).slice(0, pierce);
      for (const b of list) beastHit(g, b, b.stun > 0 && spec.stunBonus ? { ...base, dmg: base.dmg + lerp(spec.stunBonus, f) } : base, t);
      st.cd = 1 / lerp(spec.rate, f);
    } else {
      const speed = lerp(spec.speed, f);
      const fly = (x, y) => { const dx = x - st.x, dy = y - st.y, d = Math.hypot(dx, dy); if (d > 1) { const v = Math.min(d, speed * dt); st.x += (dx / d) * v; st.y += (dy / d) * v; st.heading = Math.atan2(dy, dx); } return d; };
      if (st.carry) {
        st.carry = st.carry.filter((b) => !b.dead && g.bubbles.includes(b));
        const drop = t.drop || { x: t.x, y: t.y, d: 0 };
        const d = fly(drop.x, drop.y);
        for (const b of st.carry) { b.x = st.x + (Math.random() - 0.5) * 6; b.y = st.y + 8; }
        if (d < 6 || !st.carry.length) {
          for (const b of st.carry) {
            b.carried = null;
            if (spec.destroy) { const n = rbe(b.type, b.fort); b.dead = true; g.cash += n * popGain(g); g.pops += n; t.pops += n; g.fx.push({ kind: "pop", x: b.x, y: b.y, r: 16, color: "#fcee0a", t: 0.4 }); continue; }
            b.dist = drop.d;
            const q = posAt(g.path, b.dist); b.x = q.x; b.y = q.y;
            beastHit(g, b, { dmg: lerp(spec.dmg, f), pierce: 1, kind: "sharp", lead: tier >= 3 }, t);
          }
          st.carry = null;
          st.cd = 1 / lerp(spec.rate, f);
        }
        continue;
      }
      if (st.cd > 0) { st.cd -= dt; fly(t.x + Math.cos(g.t * 1.5 + t.id) * 30, t.y + Math.sin(g.t * 1.5 + t.id) * 22); continue; }
      const grab = lerp(spec.grab, f);
      const eye = { ...s, camo: s.camo || !!spec.camo };
      const ok = (b) => !b.carried && !b.held && rbe(b.type, b.fort) <= grab && (!b.camo || eye.camo);
      const tg = pickTarget(g, t, eye, t, s.range, mode, ok);
      if (!tg) { fly(t.x, t.y - 20); continue; }
      const d = fly(tg.x, tg.y);
      if (d > 14) continue;
      const drop = t.drop;
      if (drop && tg.dist > drop.d + 10) {
        const n = Math.round(lerp(spec.carry, f));
        st.carry = [tg, ...g.bubbles.filter((b) => b !== tg && !b.dead && ok(b) && b.dist > drop.d + 10 && Math.hypot(b.x - tg.x, b.y - tg.y) < 34).slice(0, n - 1)];
        for (const b of st.carry) b.carried = { tw: t };
      } else {
        beastHit(g, tg, { dmg: lerp(spec.dmg, f), pierce: 1, kind: "sharp" }, t);
        st.cd = 1 / lerp(spec.rate, f);
      }
    }
  }
}

/* ---------- Déplacements et visée (hélico, as du ciel, mitrailleur) ---------- */

const pad = (t) => ({ x: t.x, y: t.y });
function goTo(t, dest, speed, dt) {
  const dx = dest.x - t.mx, dy = dest.y - t.my, d = Math.hypot(dx, dy);
  const x0 = t.mx, y0 = t.my;
  if (d > 0.5) { const v = Math.min(d, speed * dt); t.mx += (dx / d) * v; t.my += (dy / d) * v; }
  t.mx = Math.max(10, Math.min(W - 10, t.mx)); t.my = Math.max(34, Math.min(H - 10, t.my));
  // l'engin regarde dans le sens où il avance vraiment (orientation lissée)
  const mx = t.mx - x0, my = t.my - y0;
  if (Math.hypot(mx, my) > 0.15) {
    const want = Math.atan2(my, mx);
    if (t.heading == null) t.heading = want;
    let da = want - t.heading; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    t.heading += da * Math.min(1, dt * 12);
    t.moving = 0.25;
  } else if (t.moving > 0) t.moving -= dt;
  return d;
}
const frontOfFirst = (g, s, t) => {
  let best = null;
  for (const b of g.bubbles) if (visible(b, s) && (!best || b.dist > best.dist)) best = b;
  return best ? posAt(g.path, Math.min(g.path.total, best.dist + 45)) : null;
};

// Hélico : suit la souris, reste en place, patrouille entre deux points, ou poursuit les bulles (avec Poursuite).
// Les mini-hélicos invoqués volent en escorte autour de leur hélico.
function moveHeli(g, t, s, dt) {
  let dest = pad(t);
  if (t.temp) {
    const owner = g.towers.find((o) => o.id === t.temp.owner);
    const c = owner?.mx != null ? { x: owner.mx, y: owner.my } : owner || dest;
    const a = g.t * 1.3 + t.id;
    dest = { x: c.x + Math.cos(a) * 45, y: c.y + Math.sin(a) * 30 };
  } else if (t.type !== "heli") dest = pickTarget(g, t, s, { x: t.mx, y: t.my }, 9999, t.target) || dest;   // broyeur tout-terrain
  else if (t.target === "follow") dest = g.mouseLast || dest;
  else if (t.target === "lock") dest = t.lockPt || dest;
  else if (t.target === "patrol") {
    const pts = t.patrol || [{ x: t.x - 90, y: t.y }, { x: t.x + 90, y: t.y }];
    t.patrolI ||= 0;
    dest = pts[t.patrolI % 2];
    if (Math.hypot(dest.x - t.mx, dest.y - t.my) < 8) { t.patrolI++; dest = pts[t.patrolI % 2]; }
  } else if (t.target === "pursuit") dest = frontOfFirst(g, s, t) || dest;
  goTo(t, dest, s.mobile, dt);
}

// Schémas de vol de l'as du ciel, centrés sur sa piste (ou sur le point choisi en mode Centré).
export function flightPoint(g, t, th, mode = t.target) {
  const owner = t.temp ? g.towers.find((o) => o.id === t.temp.owner) || t : t;
  const R = towerStats(g, t).orbit || 150;
  const c = t.temp?.center || (mode === "centered" ? t.center || { x: W / 2, y: H / 2 + 13 } : owner);
  const den = 1 + Math.sin(th) ** 2;
  if (mode === "infinite") return { x: c.x + (R * 1.7 * Math.cos(th)) / den, y: c.y + (R * 1.7 * Math.sin(th) * Math.cos(th)) / den };
  if (mode === "eight") return { x: c.x + (R * 1.4 * Math.sin(th) * Math.cos(th)) / den, y: c.y + (R * 1.2 * Math.cos(th)) / den };
  if (mode === "centered") return { x: c.x + Math.cos(th) * R * 1.5, y: c.y + Math.sin(th) * R * 1.1 };
  return { x: c.x + Math.cos(th) * R, y: c.y + Math.sin(th) * R * 0.65 };
}
function moveFlyer(g, t, s, dt) {
  if (t.temp?.kind === "plane") {
    // avions du porte-avions : ils tournent autour des bulles (chacun la sienne parmi les plus avancées),
    // et font de grandes boucles au-dessus de la carte quand il n'y en a pas.
    const list = g.bubbles.filter((b) => !b.dead && (!b.camo || s.camo)).sort((a, b) => b.dist - a.dist);
    const tg = list.length ? list[t.id % Math.min(3, list.length)] : null;
    t.oa += dt * (tg ? 3.2 : 230 / (W * 0.36));
    let dest;
    if (tg) dest = { x: tg.x + Math.cos(t.oa) * 60, y: tg.y + Math.sin(t.oa) * 45 };
    else { const k = 0.82 + 0.18 * Math.sin(t.id * 1.7); dest = { x: W / 2 + Math.cos(t.oa) * W * 0.42 * k, y: H / 2 + 13 + Math.sin(t.oa * (t.id % 2 ? 2 : 1)) * H * 0.38 * k }; }
    goTo(t, dest, 340, dt);
    return;
  }
  t.oa += (dt * 220) / s.orbit;
  const p = flightPoint(g, t, t.oa, t.temp ? t.spec.flight || "circle" : t.target);
  if (t.temp) { t.mx = Math.max(10, Math.min(W - 10, p.x)); t.my = Math.max(34, Math.min(H - 10, p.y)); t.heading = t.oa + Math.PI / 2; return; }
  goTo(t, p, 420, dt);
}

// Tourelle du mitrailleur : pivote (180°/s, 360°/s avec Pivot rapide) vers la souris, un point fixe ou une bulle.
function turnTurret(g, t, s, dt) {
  const o = originOf(t);
  let want = null;
  if (t.target === "locked") want = t.lockPt || { x: o.x, y: o.y - 100 };
  else if (t.target === "indep") want = pickTarget(g, t, s, o, 9999, "first");
  else want = g.mouseLast;
  if (!want) return;
  const goal = Math.atan2(want.y - o.y, want.x - o.x);
  let da = goal - t.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  const step = Math.PI * (1 + (s.swivel || 0)) * dt;
  t.ang += Math.max(-step, Math.min(step, da));
}

/* ---------- Capacités ---------- */

// Capacités d'une tour : la dernière obtenue ; pour un héros ou un parangon, une par emplacement (comme BTD6).
export function abilityKeys(g, t) {
  const s = towerStats(g, t);
  if (!s.abilities.length) return [];
  if (!isHero(t) && !t.paragon) return [{ key: "main", id: s.abilities[s.abilities.length - 1] }];
  const bySlot = new Map();
  for (const id of s.abilities) bySlot.set(ABILITIES[id]?.slot || id, id);
  return [...bySlot].map(([key, id]) => ({ key, id }));
}
const getCD = (t, k) => (k === "main" ? t.abilityCD : t.acd?.[k] || 0);
const setCD = (t, k, v) => { if (k === "main") t.abilityCD = v; else (t.acd ||= {})[k] = v; };
export function towerAbilities(g, t) {
  return abilityKeys(g, t).map(({ key, id }) => {
    const A = ABILITIES[id], spent = A.perRound && (t.abUsed?.[key] || 0) >= A.perRound;
    return { key, id, ...A, ready: getCD(t, key) <= 0 && !spent && !(t.disabledUntil > g.t), cd: getCD(t, key), spent };
  });
}

export function useAbility(g, t, opts = {}) {
  const s = towerStats(g, t);
  const keys = abilityKeys(g, t);
  const ent = (opts.key && keys.find((k) => k.key === opts.key)) || keys[0];
  if (!ent) return false;
  const id = ent.id, key = ent.key;
  if (getCD(t, key) > 0 || ABILITIES[id]?.shop) return false;
  if (ABILITIES[id]?.perRound && (t.abUsed?.[key] || 0) >= ABILITIES[id].perRound) return false;
  if (t.disabledUntil > g.t) return false;
  if (ABILITIES[id]?.do) { // capacités des héros et des parangons
    if (!runFx(g, t, ABILITIES[id].do, opts)) return false;
    if (!t.cdOverride) setCD(t, key, ABILITIES[id].cd); else { setCD(t, key, t.cdOverride); t.cdOverride = 0; }
    (t.abUsed ||= {})[key] = (t.abUsed[key] || 0) + 1;
    g.events.push("ability"); g.dirty = true;
    return true;
  }
  if (id === "darkshift") { // Chevalier noir (BTD6) : se téléporte sur la terre, à sa portée
    const q = opts.point;
    if (!q || Math.hypot(q.x - t.x, q.y - t.y) > s.range || inWater(g.map, q.x, q.y) || !canPlace(g, t.type, q.x, q.y, t)) return false;
    g.fx.push({ kind: "pop", x: t.x, y: t.y, r: 20, color: "#5a2a8a", t: 0.4 });
    t.x = q.x; t.y = q.y;
    for (const o of g.towers) if (o.deck?.ship === t.id) o.deck = null;
    g.fx.push({ kind: "pop", x: t.x, y: t.y, r: 20, color: "#5a2a8a", t: 0.4 });
    setCD(t, key, ABILITIES[id].cd); g.events.push("ability"); g.dirty = true;
    return true;
  }
  setCD(t, key, ABILITIES[id].cd);
  g.events.push("ability");
  const live = () => g.bubbles.filter((b) => !b.dead);
  const others = (R) => g.towers.filter((o) => !o.temp && o !== t && (R === Infinity || dist(o, t) <= R));
  const flash = (color) => g.fx.push({ kind: "flash", color, t: 0.45 });
  const text = (txt, color = "#5dffb0") => g.fx.push({ kind: "text", x: t.x, y: t.y - 24, text: txt, color, t: 1.2 });
  switch (id) {
    case "fanclub": case "fanclub2": {
      const fans = [t, ...others(200).filter((o) => o.type === "dart").sort((p, q) => dist(p, t) - dist(q, t)).slice(0, 9)];
      for (const f of fans) f.boosts.push(id === "fanclub" ? { t: 15, rate: 3 } : { t: 15, rate: 5, dmg: 2, lead: true });
      flash("#00f0ff"); break;
    }
    case "turbo": t.boosts.push({ t: 10, rate: 5 }); break;
    case "maelstrom": t.storm = 4; t.stormP = 6; break;
    case "maelstrom2": t.storm = 9; t.stormP = 30; break;
    case "moabstrike": case "moabstrike2": {
      const m = live().filter((b) => BUBBLES[b.type].moab).sort((p, q) => q.hp + rbe(q.type) - (p.hp + rbe(p.type)))[0];
      if (m) { g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: m.x, y1: m.y, t: 0.3, color: "#ff9a3d" }); g.fx.push({ kind: "boom", x: m.x, y: m.y, r: 50, t: 0.4 }); damage(g, m, id === "moabstrike" ? 750 : 4500, t); }
      break;
    }
    case "snowstorm": case "abszero": {
      const T = id === "snowstorm" ? 4 : 10;
      for (const b of live()) {
        if (BUBBLES[b.type].moab) { b.slowT = T; b.slowMul = id === "snowstorm" ? 0.6 : 0.3; }
        else { b.frozen = Math.max(b.frozen, T); b.camo = id === "abszero" ? false : b.camo; }
      }
      for (const b of live()) if (!BUBBLES[b.type].moab) damage(g, b, 1, t);
      flash("#9ff3ff"); break;
    }
    case "gluestrike": case "gluestorm": {
      for (const b of live()) {
        if (BUBBLES[b.type].moab && id === "gluestrike") continue;
        b.glue = { slow: 0.6, t: 11, left: 11, acc: 0, dot: 1, every: 1, tw: t, moab: true };
        b.brittle = 11; b.brittleDmg = Math.max(b.brittleDmg, id === "gluestrike" ? 1 : 2);
      }
      flash("#b6ff3d"); break;
    }
    case "supply": { const v = Math.round((1200 + Math.floor(Math.random() * 400)) * incomeMul(g)); g.cash += v; text(`+${v}`); break; }
    case "chinook": { const v = Math.round(1200 * incomeMul(g)); g.cash += v; if (incomeMul(g)) g.lives += 25; text(`+${v} · +25 ♥`); break; }
    case "specops": summon(g, t, "commando", 30); break;
    case "popawe": {
      for (const b of live()) { b.stun = Math.max(b.stun, BUBBLES[b.type].moab ? 1 : 4); }
      for (const b of live()) damage(g, b, 10, t);
      flash("#ffffff"); break;
    }
    case "rocketstorm": case "mad": {
      const tg = live().sort((p, q) => q.dist - p.dist);
      const n = id === "mad" ? 20 : 30;
      const ra = id === "mad" ? { shot: "bomb", seek: true, dmg: 20, moab: 400, pierce: 10, splash: 30, kind: "explosive", speed: 520, multi: 1, near: 900 } : { shot: "bomb", seek: true, dmg: 2, moab: s.atk.main?.moab || 0, pierce: 10, splash: 24, kind: "explosive", speed: 520, multi: 1, near: 900 };
      for (let i = 0; i < n && tg.length; i++) { const b = tg[i % tg.length]; projectile(g, t, Math.atan2(b.y - t.y, b.x - t.x) + (Math.random() - 0.5) * 0.6, ra, t, { life: 2.5 }); }
      break;
    }
    case "groundzero": case "tsar": {
      for (const b of live()) damage(g, b, id === "groundzero" ? 700 : 3000, t);
      flash("#ffffff"); break;
    }
    case "phoenix": summon(g, t, "phoenix", 20); break;
    case "phoenix2": summon(g, t, "phoenix2", 20); break;
    case "annihilate": {
      for (const b of live()) if (Math.hypot(b.x - t.x, b.y - t.y) <= s.range * 2) damage(g, b, 1000, t);
      g.fx.push({ kind: "ring", x: t.x, y: t.y, r: s.range * 2, t: 0.5, color: "#ff4fd8" }); break;
    }
    case "antibloon": for (const b of live()) damage(g, b, 4000, t); flash("#ff4fd8"); break;
    case "blackhole": for (const b of live()) damage(g, b, 20000, t); flash("#000000"); break;
    case "sabotage": g.sabotage = { t: 15, moab: false }; break;
    case "sabotage2": g.sabotage = { t: 30, moab: true }; for (const b of live()) if (BUBBLES[b.type].moab) b.hp = Math.ceil(b.hp * 0.75); break;
    case "tonic": t.boosts.push({ t: 20, rate: 3, dmg: 5, lead: true }); break;
    case "tonic2": {
      t.boosts.push({ t: 20, rate: 3, dmg: 8, lead: true });
      for (const o of others(250).filter((o) => o.type !== "farm" && o.type !== "village").sort((p, q) => dist(p, t) - dist(q, t)).slice(0, 5)) o.boosts.push({ t: 20, rate: 2, dmg: 3, lead: true });
      break;
    }
    case "bounty": { const v = Math.round(1500 * incomeMul(g)); g.cash += v; if (incomeMul(g)) g.lives += 10; text(`+${v} · +10 ♥`); break; }
    case "imf": { const v = Math.round(10000 * incomeMul(g)); g.cash += v; g.debt += v; text(`+${v} (prêt)`, "#fcee0a"); break; }
    case "nomics": { const v = Math.round(10000 * incomeMul(g)); g.cash += v; text(`+${v}`); break; }
    case "spikestorm": case "carpet": {
      const a = { ...s.atk.main, life: 20 };
      const n = id === "spikestorm" ? 60 : 160;
      for (let i = 0; i < n; i++) placePile(g, t, a, g.path.pts, false);
      break;
    }
    case "calltoarms": for (const o of [t, ...others(s.range)]) o.boosts.push({ t: 12, rate: 1.5, pierce: 1.5 }); flash("#ff4fd8"); break;
    case "homeland": for (const o of g.towers) if (!o.temp) o.boosts.push({ t: 20, rate: 2 }); flash("#ff4fd8"); break;
    case "firststrike": case "firststrike2": {
      const m = live().filter((b) => BUBBLES[b.type].moab).sort((p, q) => rbe(q.type, q.fort) - rbe(p.type, p.fort))[0];
      if (!m) { setCD(t, key, 0); break; }
      g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: m.x, y1: m.y, t: 0.4, color: "#2fd6c8" });
      explode(g, m.x, m.y, { dmg: 50, splash: 70, pierce: 80, kind: "explosive", black: true, multi: 1 }, t);
      damage(g, m, id === "firststrike" ? 10000 : 20000, t);
      break;
    }
    case "scraplaunch": case "scraplaunch2": {
      const big = id === "scraplaunch2";
      for (const b of live()) if (Math.hypot(b.x - t.x, b.y - t.y) <= s.range * 2.5) damage(g, b, big ? 1500 : 300, t);
      g.fx.push({ kind: "ring", x: t.x, y: t.y, r: s.range * 2.5, t: 0.5, color: "#ffb347" });
      if (big) for (const p of g.path.pts.filter((p) => Math.hypot(p.x - t.x, p.y - t.y) <= s.range * 2.5).filter((_, i) => i % 6 === 0)) g.ground.push({ kind: "zone", x: p.x, y: p.y, r: 26, a: { dmg: 20, moab: 200, every: 0.5, pierce: 20, kind: "fire", lead: true, black: true }, tw: t, life: 8, acc: 0 });
      break;
    }
    case "stomp": case "stomp2": {
      const st = beastState(g, t, 1), f = beastFactor(g, t, 1);
      const R = id === "stomp" ? 260 : Infinity;
      for (const b of live()) {
        if (R !== Infinity && Math.hypot(b.x - st.x, b.y - st.y) > R) continue;
        b.stun = Math.max(b.stun, (id === "stomp" ? 2.5 : 5) * (BUBBLES[b.type].moab ? 0.6 : 1));
      }
      for (const b of live()) if (R === Infinity || Math.hypot(b.x - st.x, b.y - st.y) <= R) damage(g, b, (id === "stomp" ? 50 : 400) * (1 + f), t);
      g.fx.push(R === Infinity ? { kind: "flash", color: "#8fe37a", t: 0.5 } : { kind: "ring", x: st.x, y: st.y, r: R, t: 0.5, color: "#8fe37a" });
      break;
    }
    case "hook": case "hook2": {
      const ok = id === "hook" ? ["moab"] : ["moab", "bfb"];
      const list = live().filter((b) => ok.includes(b.type)).sort((p, q) => q.dist - p.dist).slice(0, id === "hook" ? 1 : 3);
      if (!list.length) { setCD(t, key, 0); break; }
      for (const m of list) {
        const n = rbe(m.type, m.fort);
        m.dead = true; g.cash += n * popGain(g); g.pops += n; t.pops += n;
        g.fx.push({ kind: "vine", x0: t.x, y0: t.y, x1: m.x, y1: m.y, t: 0.5, color: "#d6a35c" });
        g.fx.push({ kind: "pop", x: m.x, y: m.y, r: 30, color: "#d6a35c", t: 0.6 });
      }
      break;
    }
    case "overclock": case "ultraboost": {
      const ok = (o) => o && !o.temp && o !== t && dist(o, t) <= s.range;
      const tg = ok(opts.target) ? opts.target : others(s.range).filter((o) => o.type !== "farm" && o.type !== "village").sort((p, q) => q.invested - p.invested)[0];
      if (tg) { tg.boosts.push({ t: 45, rate: 1.6 }); if (id === "ultraboost") tg.ultra = Math.min(10, tg.ultra + 1); g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: tg.x, y1: tg.y, t: 0.4, color: "#ffb347" }); }
      else setCD(t, key, 0);
      break;
    }
  }
  g.dirty = true;
  return true;
}

export const towerAbility = (g, t) => towerAbilities(g, t)[0] || null;
export const abilityList = (g) => g.towers.filter((t) => !t.temp).flatMap((t) => towerAbilities(g, t).map((ab) => ({ t, ab })));

// Effets génériques des capacités de héros et de parangons. Renvoie false si rien n'a pu se faire (pas de recharge).
function runFx(g, t, fx, opts) {
  const s = towerStats(g, t);
  const live = () => g.bubbles.filter((b) => !b.dead);
  const strongest = (filter) => live().filter(filter || (() => true)).sort((p, q) => rbe(q.type, q.fort) * 1000 + q.dist - (rbe(p.type, p.fort) * 1000 + p.dist))[0];
  const aimed = () => { const q = opts.point; if (!q) return strongest(); return live().filter((b) => Math.hypot(b.x - q.x, b.y - q.y) <= 70).sort((p, r) => Math.hypot(p.x - q.x, p.y - q.y) - Math.hypot(r.x - q.x, r.y - q.y))[0] || strongest(); };
  const pick = (at) => at === "aim" ? aimed() : at === "first" ? live().filter((b) => Math.hypot(b.x - t.x, b.y - t.y) <= s.range * 3).sort((p, q) => q.dist - p.dist)[0]
    : at === "strongMoab" ? strongest((b) => BUBBLES[b.type].moab) : strongest();
  const hit = (b, spec, base) => { if (b.dead) return; if (spec.dot) (b.dots ||= []).push({ ...spec.dot, left: spec.dot.t, acc: 0, tw: t }); if (spec.stun) b.stun = Math.max(b.stun, BUBBLES[b.type].moab ? spec.stunMoab || 0 : spec.stun); damage(g, b, base + (BUBBLES[b.type].moab ? spec.moab || 0 : 0), t); };
  let did = false;
  if (fx.lives) { if (g.lives + fx.lives < 1) return false; g.lives += fx.lives; }
  if (fx.teleport) {
    const q = opts.point;
    if (!q || inWater(g.map, q.x, q.y) !== !!TOWERS[t.type].water || !canPlace(g, t.type, q.x, q.y, t)) return false;
    g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: q.x, y1: q.y, t: 0.4, color: TOWERS[t.type].color });
    t.x = q.x; t.y = q.y; did = true;
  }
  if (fx.sacrificeTower) {
    const o = opts.target;
    if (!o || o.temp || o === t || dist(o, t) > s.range) return false;
    const xp = o.invested; removeTower(g, o); heroGain(g, t, xp);
    t.boosts.push({ t: 20, rate: 1.5 });
    g.fx.push({ kind: "ring", x: o.x, y: o.y, r: 30, t: 0.6, color: "#fcee0a" });
    did = true;
  }
  if (fx.self) { t.boosts.push({ ...fx.self }); did = true; }
  if (fx.ringZone) { const z = fx.ringZone; g.ground.push({ kind: "zone", x: t.x, y: t.y, r: z.radius, a: { dmg: z.dmg, moab: z.moab, every: z.every, pierce: z.pierce, kind: z.kind, lead: true, black: true }, tw: t, life: z.life, acc: 0 }); did = true; }
  if (fx.charge) { // le Héraut cesse de tirer, charge, puis frappe
    t.disabledUntil = g.t + fx.charge;
    const rest = { ...fx, charge: 0 };
    (g.timers ||= []).push({ at: g.t + fx.charge, run: () => runFx(g, t, rest, opts) });
    g.fx.push({ kind: "ring", x: t.x, y: t.y, r: 60, t: fx.charge, color: "#9ff3ff" });
    return true;
  }
  if (fx.carpet) { // trois petits vaisseaux, 8 explosifs chacun, le long de la ligne tracée
    const a = opts.point, b = opts.point2;
    if (!a || !b) return false;
    const n = fx.carpet.n, sp = fx.carpet;
    for (let i = 0; i < n; i++) {
      const k = (i % 8) / 7, lane = Math.floor(i / 8) - 1, nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
      const x = a.x + (b.x - a.x) * k + (nx / nl) * lane * 22, y = a.y + (b.y - a.y) * k + (ny / nl) * lane * 22;
      g.lobs.push({ x, y, x0: t.mx ?? t.x, y0: t.my ?? t.y, t: -0.1 * (i % 8), T: 0.5, a: { dmg: sp.dmg, moab: sp.moab, splash: sp.splash, pierce: 60, kind: "explosive", black: true, stun: sp.stun, stunMoab: 0.5, multi: 1 }, tw: t });
    }
    did = true;
  }
  if (fx.finalStrike) { // Frappe finale : coupé 15 s, puis trois missiles nucléaires et des flaques radioactives
    const f = fx.finalStrike;
    t.disabledUntil = g.t + f.delay;
    (g.timers ||= []).push({ at: g.t + f.delay, run: () => {
      const targets = live().sort((p, q) => rbe(q.type, q.fort) - rbe(p.type, p.fort)).slice(0, f.n);
      while (targets.length < f.n) targets.push(posAt(g.path, Math.random() * g.path.total));
      for (const b of targets) {
        g.fx.push({ kind: "boom", x: b.x, y: b.y, r: f.radius, t: 0.8 }); g.fx.push({ kind: "flash", color: "#b6ff3d", t: 0.5 });
        for (const o of live()) if (Math.hypot(o.x - b.x, o.y - b.y) <= f.radius) damage(g, o, f.dmg, t);
        g.ground.push({ kind: "zone", x: b.x, y: b.y, r: f.radius * 0.6, a: { dmg: 200, moab: 600, every: 0.25, pierce: 100, kind: "explosive", lead: true, black: true }, tw: t, life: 12, acc: 0 });
      }
    } });
    did = true;
  }
  if (fx.manaPhoenix || fx.manaMorph) { // Mage parfait : vide toute la mana ; une seule capacité active à la fois
    if ((t.morphT || 0) > g.t || (t.phoenixT || 0) > g.t) return false;
    const mana = (t.grave?.[0] || 0) + (t.grave?.[1] || 0);
    t.grave = [0, 0];
    if (fx.manaPhoenix) {
      t.phoenixT = g.t + 30;
      g.ground.push({ kind: "zone", x: t.x, y: t.y, r: s.range * 0.9, a: { dmg: 40 + mana / 200, moab: 120 + mana / 60, every: 0.25, pierce: 300, kind: "fire", lead: true, black: true }, tw: t, life: 30, acc: 0 });
      const n = Math.floor(mana / 9000);
      for (let i = 0; i < n; i++) { const p = posAt(g.path, g.path.total - 20 - i * 40); g.projs.push({ x: p.x, y: p.y, dist: p.d, r: 22, big: true, pierce: 400, dmg: 400, a: { dmg: 400, moab: 2000, kind: "magic", lead: true, black: true }, tw: t, hit: new Set(), life: 20, mode: "walker", speed: 50 }); }
      g.fx.push({ kind: "flash", color: "#ff7a2a", t: 0.5 });
    } else {
      t.morphT = g.t + 15 + Math.min(45, mana / 2000);
      t.boosts.push({ t: t.morphT - g.t, rate: 1.5, dmg: Math.round(mana / 500) });
      g.fx.push({ kind: "ring", x: t.x, y: t.y, r: 50, t: 0.6, color: "#ff7a2a" });
    }
    did = true;
  }
  if (fx.wrathToggle) { t.primal = !t.primal; g.dirty = true; g.fx.push({ kind: "ring", x: t.x, y: t.y, r: 40, t: 0.5, color: t.primal ? "#ff2a3d" : "#3ddc68" }); did = true; }
  if (fx.spikegeddon) { // Pointes partout : pose des mines le long du chemin ; relancée, elle les fait toutes sauter
    const mines = g.ground.filter((o) => o.tw === t && o.sg);
    if (mines.length) {
      for (const o of mines) { explode(g, o.x, o.y, { dmg: o.a.mine.dmg, splash: o.a.mine.splash, pierce: 100, kind: "explosive", black: true, multi: 1 }, t); o.life = 0; }
    } else {
      const sp = fx.spikegeddon, D = towerStats(g, t);
      for (let d = 30; d < g.path.total; d += sp.every) { const p = posAt(g.path, d); g.ground.push({ kind: "pile", sg: true, x: p.x, y: p.y, r: 10, pierce: sp.pierce, a: { ...sp, mine: { ...sp.mine, dmg: Math.round(sp.mine.dmg * (D.atk.main?.dmg || 25) / 25) }, longLife: true }, tw: t, life: Infinity, hit: new Set(), fill: 0 }); }
      t.cdOverride = 3;   // on peut relancer vite pour tout faire sauter
    }
    did = true;
  }
  if (fx.near) {
    const list = g.towers.filter((o) => !o.temp && o !== t && dist(o, t) <= s.range).sort((p, q) => dist(p, t) - dist(q, t)).slice(0, fx.near.n || 999);
    for (const o of list) o.boosts.push({ ...fx.near.boost });
    did = true;
  }
  if (fx.all) { for (const o of g.towers) if (!o.temp && (fx.all.only.includes(o.type))) o.boosts.push({ ...fx.all.boost }); did = true; }
  if (fx.resetAb) { for (const o of g.towers) if (!o.temp && fx.resetAb.only.includes(o.type)) { o.abilityCD = 0; o.acd = {}; } did = true; }
  if (fx.strike) {
    const b = pick(fx.strike.at); if (!b) return false;
    const sp = fx.strike, R = sp.radius || 40;
    g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: b.x, y1: b.y, t: 0.3, color: TOWERS[t.type]?.color || "#fff" });
    g.fx.push({ kind: "boom", x: b.x, y: b.y, r: R, t: 0.4 });
    for (const o of live()) if (Math.hypot(o.x - b.x, o.y - b.y) <= R + BUBBLES[o.type].r && canDamage(o, { kind: sp.kind })) hit(o, sp, sp.dmg);
    did = true;
  }
  if (fx.storm) {
    const b = pick(fx.storm.at); if (!b) return false;
    const sp = fx.storm;
    g.ground.push({ kind: "zone", x: b.x, y: b.y, r: sp.radius, a: { dmg: sp.dmg, moab: sp.moab || 0, every: sp.every, pierce: sp.pierce, kind: sp.kind, lead: true, black: true, dot: sp.dot }, tw: t, life: sp.life, acc: 0 });
    did = true;
  }
  if (fx.global) {
    const sp = fx.global, list = live();
    if (!list.length) return false;
    for (const b of list) {
      if (sp.kind && !canDamage(b, { kind: sp.kind, lead: true, black: true })) continue;
      if (sp.deregrow) b.regrow = false;
      if (sp.freeze && (!BUBBLES[b.type].moab || sp.freezeBad)) b.frozen = Math.max(b.frozen, b.type === "bad" ? sp.freezeBad || 0 : sp.freeze);
      if (sp.permafrost && BUBBLES[b.type].moab) b.thawSlow = Math.max(b.thawSlow || 0, 0.5);
      if (sp.slowMoab && BUBBLES[b.type].moab) { b.slowT = 6; b.slowMul = sp.slowMoab; }
      if (sp.knockMoab && BUBBLES[b.type].moab) b.dist = Math.max(0, b.dist - sp.knockMoab);
      hit(b, sp, sp.dmg || 0);
    }
    g.fx.push({ kind: "flash", color: TOWERS[t.type]?.color || "#fff", t: 0.45 });
    did = true;
  }
  if (fx.moabs) {
    const list = live().filter((b) => BUBBLES[b.type].moab);
    if (!list.length) return false;
    for (const b of list) { for (let i = 0; i < fx.moabs.hits && !b.dead; i++) damage(g, b, fx.moabs.dmg / fx.moabs.hits, t); g.fx.push({ kind: "boom", x: b.x, y: b.y, r: 40, t: 0.4 }); }
    did = true;
  }
  if (fx.kill) {
    const b = strongest((b) => fx.kill.types.includes(b.type));
    if (!b) return false;
    const n = rbe(b.type, b.fort);
    b.dead = true; g.cash += n * popGain(g); g.pops += n; t.pops += n;
    g.fx.push({ kind: "pop", x: b.x, y: b.y, r: 40, color: TOWERS[t.type]?.color || "#fff", t: 0.6 });
    did = true;
  }
  if (fx.hex) {
    const b = strongest((b) => BUBBLES[b.type].moab); if (!b) return false;
    (b.dots ||= []).push({ dmg: (b.maxHp * fx.hex.pct) / (fx.hex.t * 2), every: 0.5, left: fx.hex.t, acc: 0, tw: t, kind: "magic" });
    g.fx.push({ kind: "ring", x: b.x, y: b.y, r: 40, t: 0.6, color: "#b58cff" });
    did = true;
  }
  if (fx.syphon) {
    const list = live().filter((b) => !BUBBLES[b.type].moab);
    let n = 0;
    for (const b of list) { damage(g, b, 1, t); n++; }
    g.cash += n * fx.syphon.cash * incomeMul(g);
    g.fx.push({ kind: "flash", color: "#5dffb0", t: 0.45 });
    did = true;
  }
  if (fx.sweep) {
    let best = null, bd = Infinity;
    for (const q of g.path.pts) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < bd) { bd = d; best = q; } }
    const d0 = best ? best.d : 0;
    for (const b of live()) if (b.dist <= d0 + 60 && b.dist >= d0 - fx.sweep.len) hit(b, { moab: fx.sweep.moab }, fx.sweep.dmg);
    for (let d = d0; d >= Math.max(0, d0 - fx.sweep.len); d -= 40) { const p = posAt(g.path, d); g.fx.push({ kind: "pop", x: p.x, y: p.y, r: 16, color: "#e8fbff", t: 0.4 }); }
    did = true;
  }
  if (fx.piles || fx.tree || fx.pathPiles) {
    const inR = g.path.pts.filter((p) => Math.hypot(p.x - t.x, p.y - t.y) <= s.range);
    if (fx.piles) { if (!inR.length) return false; for (let i = 0; i < fx.piles.n; i++) { const p = inR[Math.floor(Math.random() * inR.length)]; g.ground.push({ kind: "pile", x: p.x, y: p.y, r: 13, pierce: fx.piles.pierce, a: { ...fx.piles, longLife: true }, tw: t, life: fx.piles.life, hit: new Set(), fill: 0 }); } }
    if (fx.tree) { // Mur d'arbres : sur le chemin, à portée, devant les bulles ; avale les bulles jusqu'à sa capacité
      if (!inR.length) return false;
      const lead = live().reduce((m, b) => Math.max(m, b.dist), 0);
      const p = inR.find((q) => q.d > lead + 30) || inR[inR.length - 1];
      g.ground.push({ kind: "pile", tree: true, x: p.x, y: p.y, r: 20, pierce: 1, a: { trap: true, cap: fx.tree.cap }, tw: t, life: fx.tree.life, hit: new Set(), fill: 0 });
    }
    if (fx.pathPiles) for (let d = 30; d < g.path.total; d += fx.pathPiles.every) { const p = posAt(g.path, d); g.ground.push({ kind: "pile", x: p.x, y: p.y, r: 12, pierce: fx.pathPiles.pierce, a: { ...fx.pathPiles, longLife: true }, tw: t, life: fx.pathPiles.life, hit: new Set(), fill: 0 }); }
    did = true;
  }
  if (fx.summon) { for (let i = 0; i < (fx.summon.n || 1); i++) summon(g, t, fx.summon.kind, fx.summon.life); did = true; }
  if (fx.camoAll) { g.camoAllT = g.t + fx.camoAll; g.dirty = true; }
  if (fx.megaSentry) { // Maître bâtisseur : rouge, verte puis bleue ; une de chaque au plus
    const kinds = ["p_sentryR", "p_sentryG", "p_sentryB"];
    const k = kinds[(t.megaI = ((t.megaI ?? -1) + 1) % 3)];
    g.towers = g.towers.filter((o) => !(o.temp?.owner === t.id && o.temp.kind === k));
    summon(g, t, k, 9999); did = true;
  }
  if (fx.glove) { // Gant de puissance : énorme surcadençage d'une tour (même un parangon), plus un petit sur les autres
    const o = opts.target && !opts.target.temp && opts.target !== t ? opts.target : g.towers.filter((x) => !x.temp && x !== t).sort((p, q) => q.invested - p.invested)[0];
    if (!o) return false;
    o.boosts.push({ t: 45, rate: 2.5 });
    for (const x of g.towers) if (!x.temp && x !== t && x !== o && !x.paragon && dist(x, t) <= s.range) x.boosts.push({ t: 15, rate: 1.4 });
    g.fx.push({ kind: "tracer", x0: t.x, y0: t.y, x1: o.x, y1: o.y, t: 0.4, color: "#ffb347" });
    did = true;
  }
  return did;
}

/* ---------- Mise à jour ---------- */

export function update(g, dt) {
  g.events = [];
  if (g.lost) return g.events;
  if (g.dirty) recalc(g);
  g.t += dt;
  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter((f) => f.t > 0);
  if (g.fx.length > 400) g.fx.splice(0, g.fx.length - 400);
  if (g.sabotage && (g.sabotage.t -= dt) <= 0) g.sabotage = null;
  if (g.blitzCD > 0) g.blitzCD -= dt;

  if (!g.inRound && g.auto && g.autoT > 0) { g.autoT -= dt; if (g.autoT <= 0) startRound(g); }

  if (g.inRound) {
    g.roundT += dt;
    while (g.queue.length && g.queue[0].t <= g.roundT) { const q = g.queue.shift(); spawn(g, q.type, 0, q); if (g.skim) g.cash += g.skim * incomeMul(g); }
  }
  if (g.M?.apop && g.inRound && !g.queue.length && !g.lost) { endRound(g); startRound(g); }   // apopalypse : pas de pause
  while (g.sendQ.length && g.sendQ[0].t <= g.t) { const q = g.sendQ.shift(); spawn(g, q.type, 0, q); }
  if (g.sandbox) { g.cash = 1e9; g.lives = 1e6; }

  const real = g.towers.filter((t) => !t.temp);
  const slowAuras = real.filter((t) => t.s.slowAura);
  const decamo = real.filter((t) => t.s.decamoAura || t.s.deregrowAura);
  const shoves = real.filter((t) => t.s.moabShove);
  const blitz = real.find((t) => t.s.blitz);
  g.necros = real.filter((t) => t.s.atk.necro?.shot === "walker");
  // Colère primordiale : vide 1 % des crédits par seconde (1 000 à 10 000), et s'arrête faute de crédits
  g.primal = false;
  for (const t of real) if (t.primal) { const drain = Math.max(1000, Math.min(10000, g.cash * 0.01)) * dt; if (g.cash < drain) { t.primal = false; g.dirty = true; } else { g.cash -= drain; g.primal = true; } }
  for (const t of real) {
    if (!t.s.forest) continue;
    // un cercle invisible grandit autour du druide ; le chemin qu'il couvre se couvre de lianes (pour toujours)
    t.vineR = Math.min(2000, (t.vineR || 0) + dt * (g.inRound ? 30 : 15));
    t.vineSet ||= new Set();
    for (let d = 0, i = 0; d < g.path.total; d += 22, i++) {
      if (t.vineSet.has(i)) continue;
      const p = posAt(g.path, d);
      if (Math.hypot(p.x - t.x, p.y - t.y) > t.vineR) continue;
      t.vineSet.add(i);
      g.ground.push({ kind: "zone", vine: true, x: p.x, y: p.y, ang: p.ang, r: 13, a: { dmg: 2, ceram: 8, moab: 4, every: 0.5, pierce: 8, kind: "sharp" }, tw: t, life: Infinity, acc: Math.random() * 0.5 });
    }
  }
  if (g.camoAllT && g.t > g.camoAllT) { g.camoAllT = 0; g.dirty = true; }
  // cristaux des fermes : tombent pendant la manche, disparaissent s'ils ne sont pas ramassés
  for (const t of real) { if (t.carryCD > 0) t.carryCD -= dt; if (t.crystQ > 0 && (t.crystT -= dt) <= 0) { dropCrystal(g, t); t.crystT = t.crystGap; } }
  if (g.crystals?.length) g.crystals = g.crystals.filter((c) => (c.life -= dt) > 0);
  const ramp = 1 + Math.max(0, g.round - 80) * 0.02;

  for (const b of g.bubbles) {
    if (b.dead) continue;
    const def = BUBBLES[b.type];
    if (b.hitT) b.hitT -= dt;
    if (b.brittle > 0) b.brittle -= dt;
    // dégâts dans la durée : glu corrosive, acide, brûlure, bombe collante
    if (b.glue) {
      b.glue.left -= dt;
      if (b.glue.dot) { b.glue.acc += dt; while (b.glue.acc >= b.glue.every && !b.dead) { b.glue.acc -= b.glue.every; damage(g, b, b.glue.dot, b.glue.tw); } }
      if (b.glue && b.glue.left <= 0) b.glue = null;
      if (b.dead) continue;
    }
    if (b.dots) {
      for (const d of b.dots) { d.left -= dt; d.acc += dt; while (d.acc >= d.every && !b.dead) { d.acc -= d.every; damage(g, b, d.dmg + (def.moab ? d.moab || 0 : 0), d.tw); } }
      if (b.dead) continue;
      b.dots = b.dots.filter((d) => d.left > 0);
      if (!b.dots.length) b.dots = null;
    }
    if (b.sticky && (b.sticky.t -= dt) <= 0) { g.fx.push({ kind: "boom", x: b.x, y: b.y, r: 40, t: 0.4 }); const st = b.sticky; b.sticky = null; damage(g, b, st.dmg, st.tw); if (b.dead) continue; }
    let mul = 1;
    if (b.carried) { if (!g.towers.includes(b.carried.tw)) b.carried = null; else continue; }
    if (b.held) {
      if (!g.towers.includes(b.held.tw)) b.held = null;
      else if ((b.held.t -= dt) <= 0) { const hd = b.held; b.held = null; hitBubble(g, b, hd.a, hd.tw, hd.a.dmg, true); if (b.dead) continue; }
      else mul = 0;
    }
    if (!mul) { /* aspirée : ne bouge pas */ }
    else if (b.frozen > 0) { b.frozen -= dt; mul = 0; if (b.frozen <= 0 && b.thawSlow) { b.slowT = 2; b.slowMul = 1 - b.thawSlow; } }
    else if (b.stun > 0) { b.stun -= dt; mul = 0; }
    if (mul) {
      if (b.slowT > 0) { b.slowT -= dt; mul *= b.slowMul; if (b.slowT <= 0) b.slowMul = 1; }
      if (b.glue && (!def.moab || b.glue.moab)) mul *= b.glue.stop ? 0 : 1 - b.glue.slow;
      if (!def.moab) for (const a of slowAuras) if (Math.hypot(a.x - b.x, a.y - b.y) <= a.s.range) { mul *= 1 - a.s.slowAura; break; }
      if (def.moab) for (const h of shoves) if (Math.hypot(h.mx - b.x, h.my - b.y) <= 70) { mul *= 1 - h.s.moabShove; break; }
      if ((g.sabotage || g.shadow) && !def.bad) mul *= 0.5;
      b.dist += BASE_SPEED * def.speed * g.D.speed * ramp * mul * dt;
    }
    for (const a of decamo) if (Math.hypot(a.x - b.x, a.y - b.y) <= a.s.range) { if (a.s.decamoAura) b.camo = false; if (a.s.deregrowAura) b.regrow = false; }
    if (b.regrow) {
      const top = CHAIN.indexOf(b.regrowTop), cur = CHAIN.indexOf(b.type);
      if (cur >= 0 && cur < top) { b.regrowT += dt; if (b.regrowT >= 2.5) { b.regrowT = 0; b.type = CHAIN[cur + 1]; b.hp = 1; } }
    }
    const p = posAt(g.path, b.dist);
    b.x = p.x; b.y = p.y; b.ang = p.ang;
    if (b.dist >= g.path.total) {
      b.dead = true;
      const leak = Math.max(1, Math.round(rbe(b.type, b.fort) - ((def.hp || 1) - b.hp)));
      if (!g.sandbox) g.lives -= leak;
      g.perfect = false;
      g.events.push("leak");
      for (const t of real) if (t.s.eliteDef && (t.eliteCD || 0) <= g.t) { t.eliteT = g.t + 7; t.eliteCD = g.t + 10; }
      for (const t of real) if (t.s.isabmLives && (t.acd?.a || 0) > 0 && (t.isabmCut || 0) < 10) { t.acd.a -= 2; t.isabmCut = (t.isabmCut || 0) + 2; }
      if (blitz && g.blitzCD <= 0) { g.blitzCD = 2; for (const o of g.bubbles) if (!o.dead && !BUBBLES[o.type].moab) damage(g, o, 5, blitz); g.fx.push({ kind: "flash", color: "#ff9a3d", t: 0.3 }); }
      if (g.lives <= 0) { g.lives = 0; g.lost = true; g.events.push("lose"); }
    }
  }

  // tours (et invocations)
  let removed = false;
  const cdRate = (real.some((t) => t.s.energizer) ? 1.5 : 1) * (real.some((t) => t.s.cdAura) ? 1.25 : 1);
  if (g.timers?.length) { const due = g.timers.filter((x) => x.at <= g.t); g.timers = g.timers.filter((x) => x.at > g.t); for (const x of due) x.run(); }
  for (const t of g.towers) {
    if (t.temp) {
      if (t.temp.life < 9000) t.temp.life -= dt;
      if (t.temp.life <= 0 || !g.towers.some((o) => o.id === t.temp.owner)) {
        if (t.temp.boom && t.temp.life <= 0) { explode(g, t.x, t.y, { dmg: 2000, moab: 6000, splash: 90, pierce: 300, kind: "explosive", black: true, multi: 1 }, t.ownerRef || t); g.fx.push({ kind: "boom", x: t.x, y: t.y, r: 90, t: 0.6 }); }
        t.gone = true; removed = true; continue;
      }
    }
    const s = t.s;
    if (t.abilityCD > 0) t.abilityCD -= dt * cdRate;
    if (t.acd) for (const k in t.acd) if (t.acd[k] > 0) t.acd[k] -= dt * cdRate;
    if (t.boosts.length) t.boosts = t.boosts.filter((b) => b.rounds || (b.t -= dt) > 0);
    // déplacements : hélicos (vont vers les bulles), avions et phénix (tournent autour de leur piste)
    if (t.type === "beast") updateBeasts(g, t, dt);
    if (s.mobile && t.mx == null) { t.mx = t.x; t.my = t.y; }
    if (s.mobile) moveHeli(g, t, s, dt);
    else if (s.orbit) moveFlyer(g, t, s, dt);
    if (t.type === "dartling") turnTurret(g, t, s, dt);
    if (s.wrath || s.streak) t.wrath = g.bubbles.some((b) => !b.dead && Math.hypot(b.x - t.x, b.y - t.y) <= s.range) ? Math.min(40, t.wrath + dt * 4) : Math.max(0, t.wrath - dt * 10);
    if (t.storm > 0) {
      t.storm -= dt; t.stormT -= dt;
      if (t.stormT <= 0) {
        t.stormT = 0.06;
        const sa = { ...s.atk.main, shot: "dart", dmg: (s.atk.main.dmg || 1) + 1, pierce: t.stormP, lead: true, multi: 1 };
        for (let i = 0; i < 4; i++) projectile(g, t, g.t * 7 + (i * Math.PI) / 2, sa, t, { life: 0.45 });
      }
    }
    for (const a of Object.values(s.atk)) {
      if (!a.rate) continue;
      const k = a.name;
      t.cds[k] = (t.cds[k] ?? 0.15) - dt;
      if (t.cds[k] > 0) continue;
      if (fire(g, t, a)) { t.cds[k] = 1 / effRate(g, t, a); (t.fired ||= {})[k] = g.t; }
      else t.cds[k] = 0.05;
    }
  }
  if (removed) { g.towers = g.towers.filter((t) => !t.gone); g.dirty = true; }

  // projectiles
  for (const p of g.projs) {
    p.life -= dt;
    if (p.mode === "rang") {
      p.th += (p.a.speed * dt) / (p.d * 1.35);
      if (p.th >= TAU) { p.life = 0; continue; }
      const lx = (p.d / 2) * (1 - Math.cos(p.th)), ly = p.a.straight ? 0 : (p.d / 3) * Math.sin(p.th) * p.side;
      const c = Math.cos(p.ang), s2 = Math.sin(p.ang);
      p.x = p.ox + lx * c - ly * s2; p.y = p.oy + lx * s2 + ly * c;
      collide(g, p);
      continue;
    }
    if (p.mode === "walker") {
      p.dist -= p.speed * dt;
      if (p.dist <= 0) { p.life = 0; continue; }
      const q = posAt(g.path, p.dist); p.x = q.x; p.y = q.y;
      collide(g, p);
      continue;
    }
    if (p.mode === "seek") {
      let best = null, bd = p.a.near || 300;
      for (const b of g.bubbles) { if (b.dead || p.hit.has(b.id) || (p.a.moabOnly && !BUBBLES[b.type].moab)) continue; const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < bd) { bd = d; best = b; } }
      if (best) {
        const sp = Math.hypot(p.vx, p.vy);
        const want = Math.atan2(best.y - p.y, best.x - p.x), cur = Math.atan2(p.vy, p.vx);
        let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const na = cur + Math.max(-9 * dt, Math.min(9 * dt, da));
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
    }
    const steps = Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 6) || 1;
    for (let k = 0; k < steps && p.pierce > 0 && p.life > 0; k++) {
      p.x += (p.vx * dt) / steps; p.y += (p.vy * dt) / steps;
      collide(g, p);
    }
    if (p.bomb && p.life <= 0 && p.pierce > 0) explode(g, p.x, p.y, p.a, p.tw);
    if (p.a.edgeBounce) { // boules de plasma : rebondissent sur les bords de la carte (et peuvent re-toucher)
      if ((p.x < 6 && p.vx < 0) || (p.x > W - 6 && p.vx > 0)) { p.vx = -p.vx; p.hit.clear(); }
      if ((p.y < 32 && p.vy < 0) || (p.y > H - 6 && p.vy > 0)) { p.vy = -p.vy; p.hit.clear(); }
    }
    if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) p.life = 0;
  }
  g.projs = g.projs.filter((p) => p.life > 0 && p.pierce > 0);

  // obus en cloche
  for (const l of g.lobs) {
    l.t += dt;
    if (l.t < l.T) continue;
    explode(g, l.x, l.y, l.a, l.tw); l.done = true;
    const bz = l.a.blaze;
    if (bz) { // Incinération (BTD6) : un brasier à l'impact ; Plus grosse explosion et Briseur de bulles le renforcent
      const up = l.tw.up || [0, 0, 0];
      g.ground.push({ kind: "zone", blaze: true, x: l.x, y: l.y, r: (l.a.splash || 38) * 0.75, a: { dmg: bz.dmg + (up[0] >= 2 ? 1 : 0), every: bz.every, pierce: bz.pierce + (up[0] >= 1 ? 5 : 0), kind: "fire", lead: true, black: true }, tw: l.tw, life: bz.life, acc: 0 });
    }
  }
  g.lobs = g.lobs.filter((l) => !l.done);

  // sol : tas de pointes, pièges, flammes, acide, mousse
  for (const o of g.ground) {
    o.life -= dt;
    if (o.kind === "idol") { // Idole sinistre : une bulle sur 4 qui entre dans son rayon recule
      for (const b of g.bubbles) {
        if (b.dead || o.seen.has(b.id) || Math.hypot(b.x - o.x, b.y - o.y) > o.r) continue;
        o.seen.add(b.id);
        if (++o.count % 4) continue;
        if (BUBBLES[b.type].moab) { if (o.stun && Math.random() < 0.15) b.stun = Math.max(b.stun, 1); }
        else { b.dist = Math.max(0, b.dist - 70); g.fx.push({ kind: "pop", x: b.x, y: b.y, r: 10, color: "#8a5cff", t: 0.3 }); }
      }
      continue;
    }
    if (o.storm > 0) { // piège à lames déclenché : maelström
      o.storm -= dt; o.acc = (o.acc || 0) + dt;
      while (o.acc >= 0.08) { o.acc -= 0.08; o.th = (o.th || 0) + 0.5; for (let i = 0; i < 4; i++) projectile(g, o, o.th + (i * Math.PI) / 2, { shot: "dart", dmg: o.a.dmg, pierce: 3, kind: "sharp", lead: o.a.lead, speed: 420, multi: 1 }, o.tw, { life: 0.5 }); }
      if (o.storm <= 0) o.life = 0;
      continue;
    }
    if (o.kind === "zone" && o.glueTube) { // super-colle : 100 bulles au plus
      o.acc += dt;
      if (o.acc < 0.2) continue;
      o.acc = 0;
      for (const b of g.bubbles) {
        if (b.dead || b.glue || Math.hypot(b.x - o.x, b.y - o.y) > o.r + BUBBLES[b.type].r) continue;
        if (BUBBLES[b.type].moab && !o.a.glue.moab) continue;
        b.glue = { slow: 0.5, t: 24, left: 24, acc: 0, tw: o.tw, moab: o.a.glue.moab };
        if (++o.uses >= 100) { o.life = 0; break; }
      }
      continue;
    }
    if (o.kind === "zone") {
      o.acc += dt;
      if (o.acc >= (o.a.every || 0.3)) {
        o.acc = 0;
        let n = 0;
        if (o.a.kind === "fire" && g.bubbles.some((b) => b.type === "purple" && !b.dead && Math.hypot(b.x - o.x, b.y - o.y) <= o.r + BUBBLES.purple.r)) { o.life = 0; continue; }
        for (const b of g.bubbles.slice()) { if (n >= (o.a.pierce || 20)) break; if (b.dead || Math.hypot(b.x - o.x, b.y - o.y) > o.r + BUBBLES[b.type].r) continue; if (hitBubble(g, b, o.a, o.tw, o.a.dmg, true) === "hit") n++; }
      }
      continue;
    }
    for (const b of g.bubbles) {
      if (o.life <= 0) break;
      if (b.dead || o.hit.has(b.id) || Math.hypot(b.x - o.x, b.y - o.y) > o.r + BUBBLES[b.type].r) continue;
      const def = BUBBLES[b.type];
      if (o.a.bladeTrap) { if (!b.camo) { o.storm = o.a.dur; o.life = Infinity; } break; }
      if (o.a.trap) {
        if (def.moab && !o.a.trapMoab) continue;
        const n = rbe(b.type, b.fort);
        if (o.fill + n > o.a.cap) continue;
        o.fill += n; b.dead = true;
        g.cash += n * popGain(g); g.pops += n; if (o.tw) o.tw.pops += n;
        g.fx.push({ kind: "pop", x: b.x, y: b.y, r: 10, color: "#ffb347", t: 0.3 });
        if (o.fill >= o.a.cap * 0.97) o.life = 0;
        continue;
      }
      o.hit.add(b.id);
      if (hitBubble(g, b, o.a, o.tw, o.a.dmg, true) !== "hit") continue;
      if (--o.pierce <= 0) {
        if (o.a.mine) explode(g, o.x, o.y, { dmg: o.a.mine.dmg, splash: o.a.mine.splash, pierce: 80, kind: "explosive", black: true, multi: 1 }, o.tw);
        o.life = 0;
      }
    }
  }
  g.ground = g.ground.filter((o) => o.life > 0);
  if (g.bubbles.some((b) => b.dead)) g.bubbles = g.bubbles.filter((b) => !b.dead);

  if (g.inRound && !g.queue.length && !g.bubbles.length && !g.lost) endRound(g);
  return g.events;
}

function collide(g, p) {
  for (const b of g.bubbles) {
    if (b.dead || p.hit.has(b.id)) continue;
    if (Math.hypot(b.x - p.x, b.y - p.y) > p.r + BUBBLES[b.type].r) continue;
    if (p.a.moabOnly && !BUBBLES[b.type].moab) continue;
    if (p.bomb) { explode(g, p.x, p.y, p.a, p.tw); p.pierce = 0; return; }
    p.hit.add(b.id);
    const r = hitBubble(g, b, p.dmg !== p.a.dmg ? { ...p.a, dmg: p.dmg } : p.a, p.tw);
    if (r === "skip") continue;
    if (r === "block") { p.pierce = 0; return; }
    if (--p.pierce <= 0) {
      if (p.a.frags && p.a.ball) frags(g, p.x, p.y, p.a.frags, p.tw);
      return;
    }
    if (p.a.bounce) {
      if (p.mode === "rang") { p.mode = "straight"; p.vx = Math.cos(p.ang) * p.a.speed; p.vy = Math.sin(p.ang) * p.a.speed; p.life = 1.5; }
      let best = null, bd = 140;
      for (const o of g.bubbles) { if (o.dead || p.hit.has(o.id)) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
      if (best) { const sp = Math.hypot(p.vx, p.vy); const a = Math.atan2(best.y - p.y, best.x - p.x); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.life = Math.max(p.life, 0.4); }
      return;
    }
  }
}

/* ---------- Reprise d'une partie (sauvegardée entre deux manches) ---------- */

export function snapshot(g) {
  return { map: g.mapId, diff: g.diff, mode: g.mode, round: g.round, cash: Math.floor(g.cash), lives: g.lives, won: g.won, perfect: g.perfect, pops: g.pops, debt: g.debt, totems: (g.totems || []).map((q) => ({ x: q.x, y: q.y })),
    shop: g.shop || null, shopFull: !!g.shopFull, figures: (g.figures || []).map((f) => ({ x: f.x, y: f.y, value: Math.floor(f.value) })), rabbits: g.rabbits || [],
    bought: g.towers.filter((o) => o.temp?.persist || o.temp?.rounds).map((o) => ({ kind: o.temp.kind, x: o.x, y: o.y, owner: g.towers.filter((x) => !x.temp).findIndex((x) => x.id === o.temp.owner), rounds: o.temp.rounds || 0, center: o.temp.center ? { x: o.temp.center.x, y: o.temp.center.y } : null })),
    towers: (() => {
      const real = g.towers.filter((t) => !t.temp);
      return real.map((t) => ({ type: t.type, x: t.x, y: t.y, up: [...t.up], target: t.target, pops: t.pops, invested: t.invested, aim: t.aim || null, bank: Math.floor(t.bank || 0), ultra: t.ultra || 0,
        lockPt: t.lockPt || null, patrol: t.patrol || null, center: t.center || null, wallPt: t.wallPt || null, necroPt: t.necroPt || null, target2: t.target2 || null,
        sac: t.sac || null, opolis: t.opolis || 0, level: t.level || 0, xp: Math.floor(t.xp || 0), paragon: t.paragon || null, potion: t.potion || 0, potionRange: !!t.potionRange, capeCap: t.capeCap || 0, fert: t.fert || 0, vineR: Math.floor(t.vineR || 0), grave: t.grave || null, deck: t.deck ? { ship: real.findIndex((o) => o.id === t.deck.ship), i: t.deck.i } : null,
        ...(t.type === "beast" ? { drop: t.drop || null, beastPos: (t.beasts || []).map((b) => (b ? [Math.round(b.hx), Math.round(b.hy)] : null)), merge: [0, 1, 2].map((p) => (t.mergedInto?.[p] != null ? real.findIndex((o) => o.id === t.mergedInto[p]) : -1)) } : {}) }));
    })() };
}

export function restore(snap) {
  const g = newGame(snap.map, snap.diff, false, snap.mode);
  Object.assign(g, { round: snap.round, cash: snap.cash, lives: snap.lives, won: !!snap.won, perfect: !!snap.perfect, pops: snap.pops || 0, debt: Math.max(0, snap.debt || 0) });
  g.totems = (Array.isArray(snap.totems) ? snap.totems : []).filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.y)).slice(0, 50).map((q) => ({ x: q.x, y: q.y }));
  if (snap.shop && typeof snap.shop === "object") { g.shop = {}; for (const it of SHOP_ITEMS) { const v = snap.shop[it.id]; if (v && Number.isFinite(v.n)) g.shop[it.id] = { n: Math.max(0, Math.min(it.max, v.n | 0)), c: Math.max(0, v.c | 0) }; } }
  g.shopFull = !!snap.shopFull;
  g.figures = (Array.isArray(snap.figures) ? snap.figures : []).filter((f) => Number.isFinite(f?.x) && Number.isFinite(f?.value)).slice(0, 20).map((f) => ({ x: f.x, y: f.y, value: Math.min(1e7, Math.max(0, f.value)) }));
  g.rabbits = (Array.isArray(snap.rabbits) ? snap.rabbits : []).filter((r) => Number.isFinite(r?.x)).slice(0, 3).map((r) => ({ x: r.x, y: r.y }));
  for (const s of snap.towers || []) {
    if (!TOWERS[s.type]) continue;
    const t = newTower(g, s.type, s.x, s.y);
    t.up = s.up.map((n) => Math.max(0, Math.min(5, n | 0)));
    t.target = TARGETS[s.target] && targetModes(s.type, t).includes(s.target) ? s.target : t.target;
    if (s.lockPt && Number.isFinite(s.lockPt.x)) t.lockPt = { x: s.lockPt.x, y: s.lockPt.y };
    if (Array.isArray(s.patrol) && s.patrol.length === 2) t.patrol = s.patrol.map((q) => ({ x: +q.x || 0, y: +q.y || 0 }));
    if (s.center && Number.isFinite(s.center.x)) t.center = { x: s.center.x, y: s.center.y };
    if (s.wallPt && Number.isFinite(s.wallPt.x)) t.wallPt = { x: s.wallPt.x, y: s.wallPt.y };
    if (s.necroPt && Number.isFinite(s.necroPt.d)) t.necroPt = { x: +s.necroPt.x, y: +s.necroPt.y, d: +s.necroPt.d };
    if (["first", "last", "strong", "close"].includes(s.target2)) t.target2 = s.target2;
    if (s.sac && typeof s.sac === "object") { t.sac = {}; for (const k of Object.keys(SAC_CATS)) if (Number.isFinite(s.sac[k])) t.sac[k] = Math.max(0, Math.min(50000, s.sac[k])); }
    if (Number.isFinite(s.opolis)) t.opolis = Math.max(0, s.opolis);
    if (Array.isArray(s.grave)) t.grave = [Math.max(0, s.grave[0] | 0), Math.max(0, s.grave[1] | 0)];
    if (TOWERS[s.type].hero) { t.level = Math.max(1, Math.min(20, s.level | 0 || 1)); t.xp = Math.max(heroXpTo(s.type, t.level), +s.xp || 0); }
    if (s.paragon && PARAGONS[s.type] && Number.isFinite(s.paragon.power)) { const pw = Math.max(0, Math.min(400000, s.paragon.power)); t.paragon = { power: pw, degree: paragonDegree(pw) }; }
    if (s.potion > 0) { t.potion = Math.min(10, s.potion | 0); t.potionRange = !!s.potionRange; }
    if (s.capeCap) t.capeCap = 3;
    if (s.fert > 0) t.fert = Math.min(4, s.fert | 0);
    if (s.vineR > 0) t.vineR = Math.min(2000, +s.vineR);
    if (s.deck && s.deck.ship >= 0) t.savedDeck = s.deck;
    t.pops = s.pops || 0; t.invested = s.invested || 0; t.bank = s.bank || 0; t.ultra = Math.min(10, s.ultra || 0);
    if (s.aim && Number.isFinite(s.aim.x)) t.aim = { x: s.aim.x, y: s.aim.y };
    if (s.drop && Number.isFinite(s.drop.d)) t.drop = { x: s.drop.x, y: s.drop.y, d: s.drop.d };
    if (Array.isArray(s.beastPos)) t.savedPos = s.beastPos;
    t.savedMerge = s.merge;
    g.towers.push(t);
  }
  g.towers.forEach((t) => {
    if (Array.isArray(t.savedMerge)) t.savedMerge.forEach((i, p) => { const to = g.towers[i]; if (i >= 0 && to) (t.mergedInto ||= {})[p] = to.id; });
    if (Array.isArray(t.savedPos)) { t.beasts = [null, null, null]; t.savedPos.forEach((xy, p) => { if (xy && t.up[p]) t.beasts[p] = { x: xy[0], y: xy[1], hx: xy[0], hy: xy[1], cd: 0.5, anim: 0, carry: null, tx: 0, ty: 0 }; }); }
    if (t.savedDeck) { const ship = g.towers[t.savedDeck.ship]; if (ship) t.deck = { ship: ship.id, i: t.savedDeck.i ? 1 : 0 }; }
    delete t.savedMerge; delete t.savedPos; delete t.savedDeck;
  });
  // objets achetés au marchand (tourelles, lapin tueur, esprits de feu, génies)
  const real = g.towers.slice();
  for (const b of Array.isArray(snap.bought) ? snap.bought.slice(0, 40) : []) {
    const owner = real[b?.owner];
    if (!owner || !["h_turret", "h_turret2", "h_rabbit", "h_firespirit", "h_genie", "h_genie2"].includes(b.kind)) continue;
    const c = b.center && Number.isFinite(b.center.x) ? (b.kind === "h_firespirit" ? owner : { x: b.center.x, y: b.center.y }) : null;
    summon(g, owner, b.kind, 9999, c ? null : { x: +b.x || 0, y: +b.y || 0 }, c ? { center: c, rounds: Math.max(1, b.rounds | 0) } : { persist: true });
  }
  g.dirty = true;
  return g;
}

/* ---------- Sauvegarde ---------- */

export function freshBubbles() {
  return { best: {}, wins: {}, perfect: {}, games: 0, pops: 0, resume: null, map: "circuit", diff: "normal", sfx: true, speed: 1, auto: false, mode: "classic", rule: "standard" };
}

const validSnap = (s) => s && typeof s === "object" && MAPS.some((m) => m.id === s.map) && s.diff in DIFFS && Number.isFinite(s.round) && Number.isFinite(s.cash) && Array.isArray(s.towers);

export function sanitizeBubbles(raw) {
  const s = freshBubbles();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["best", "wins", "perfect"]) if (raw[k] && typeof raw[k] === "object") for (const [key, v] of Object.entries(raw[k])) if (/^[a-z]+:[a-z]+(:[a-z]+)?$/.test(key)) s[k][key] = k === "best" ? Math.max(0, Math.floor(Number(v) || 0)) : !!v;
  s.games = Math.max(0, Math.floor(Number(raw.games) || 0));
  s.pops = Math.max(0, Math.floor(Number(raw.pops) || 0));
  if (MAPS.some((m) => m.id === raw.map)) s.map = raw.map;
  if (raw.diff in DIFFS) s.diff = raw.diff;
  s.sfx = raw.sfx !== false;
  s.auto = raw.auto === true;
  s.speed = SPEEDS.includes(raw.speed) ? raw.speed : 1;
  s.mode = raw.mode === "sandbox" ? "sandbox" : "classic";
  s.rule = raw.rule in MODES ? raw.rule : "standard";
  if (validSnap(raw.resume)) s.resume = { ...raw.resume, towers: raw.resume.towers.filter((t) => TOWERS[t?.type] && Number.isFinite(t.x) && Number.isFinite(t.y) && Array.isArray(t.up)).slice(0, 200) };
  return s;
}
