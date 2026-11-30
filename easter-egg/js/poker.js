// js/poker.js — « Main Chromée » : roguelike de poker (façon Balatro + mod Cryptid), logique pure (aucun accès au DOM).
//
// Principe : on joue des mains de poker pour atteindre un score. Score d'une main = jetons × multi.
//   - chaque type de main (paire, brelan…) a des jetons et un multi de base, que les Patchs font monter de niveau ;
//   - chaque carte comptée ajoute ses jetons et les effets de son amélioration, de son édition et de son sceau ;
//   - les implants (les « jokers », définis dans poker-implants.js) modifient tout : +multi, ×multi, ^multi, argent, règles…
// Une partie = 8 mises (antes) de 3 manches : petite, grosse, puis un boss qui change les règles.
// Entre les manches, la boutique vend implants, Patchs (planètes), Hacks (tarots), Codes, cartes et paquets booster.
//
// Toute la partie est un simple objet JSON (sauvegardé tel quel et repris plus tard). Le hasard est reproductible :
// l'état du générateur est stocké dans la partie. L'aperçu d'une main joue la main sur une copie de la partie.

import { buildImplants } from "./poker-implants.js";

/* =====================================================================
   Hasard reproductible
===================================================================== */

export function rand(run) {
  // mulberry32
  let t = (run.seed = (run.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (run, a, b) => a + Math.floor(rand(run) * (b - a + 1));
const pick = (run, list) => list[Math.floor(rand(run) * list.length)];
function shuffle(run, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand(run) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const BIG = 1e300;
export const clamp = (n) => (Number.isNaN(n) ? 0 : Math.max(-BIG, Math.min(BIG, n)));

/* =====================================================================
   Cartes : rangs, couleurs, améliorations, éditions, sceaux
===================================================================== */

export const SUITS = [
  { id: 0, sym: "♠", name: "Pique", color: "#7fb8ff" },
  { id: 1, sym: "♥", name: "Cœur", color: "#ff4f7b" },
  { id: 2, sym: "♦", name: "Carreau", color: "#ffb347" },
  { id: 3, sym: "♣", name: "Trèfle", color: "#5dffb0" }
];
export const RANK_LABEL = { 11: "V", 12: "D", 13: "R", 14: "A" };
export const rankLabel = (r) => RANK_LABEL[r] || String(r);
export const RANK_NAME = { 11: "Valet", 12: "Dame", 13: "Roi", 14: "As" };
export const rankName = (r) => RANK_NAME[r] || String(r);
export const cardName = (c) => (c.e === "pierre" ? "Carte Pierre" : `${RANK_NAME[c.r] || c.r} de ${SUITS[c.s].name.toLowerCase()}`);
export const isStone = (c) => c.e === "pierre";
export const isWild = (c) => c.e === "joker";

// Améliorations (posées par les Hacks, les Spectres, les Codes…). Les 5 premières existaient déjà (Bonus, Multi, Verre, Acier, Or).
export const ENH = {
  neon: { name: "Néon", text: "+30 jetons quand elle est comptée" },
  chrome: { name: "Chrome", text: "+4 multi quand elle est comptée" },
  verre: { name: "Verre", text: "×2 multi quand elle est comptée, 1 chance sur 4 de se briser" },
  acier: { name: "Acier", text: "×1,5 multi tant qu'elle reste dans ta main" },
  or: { name: "Or", text: "+3 €$ si elle est dans ta main en fin de manche" },
  joker: { name: "Polymorphe", text: "Compte comme toutes les couleurs" },
  chance: { name: "Chance", text: "1 chance sur 5 : +20 multi · 1 chance sur 15 : +20 €$" },
  pierre: { name: "Pierre", text: "+50 jetons, sans rang ni couleur, toujours comptée" },
  echo: { name: "Écho", text: "1 chance sur 2 d'être redéclenchée 2 fois" }
};
export const ENH_IDS = Object.keys(ENH);

// Éditions (cartes et implants). Négatif : un implant négatif ne prend pas d'emplacement. Astral vient de Cryptid.
export const EDITIONS = {
  foil: { name: "Brillant", text: "+50 jetons", price: 2 },
  holo: { name: "Holographique", text: "+10 multi", price: 3 },
  poly: { name: "Polychrome", text: "×1,5 multi", price: 5 },
  astral: { name: "Astral", text: "^1,1 multi", price: 8 },
  neg: { name: "Négatif", text: "Implant : ne prend pas d'emplacement", price: 5 }
};
export const SEALS = {
  rouge: { name: "Sceau rouge", text: "Redéclenche la carte une fois" },
  or: { name: "Sceau doré", text: "+3 €$ quand elle est comptée" },
  bleu: { name: "Sceau bleu", text: "Gardée en main en fin de manche : crée le Patch de la dernière main jouée" },
  violet: { name: "Sceau violet", text: "Défaussée : crée un Hack" }
};
export const STICKERS = {
  e: { name: "Éternel", text: "Ne peut être ni vendu ni détruit" },
  p: { name: "Périssable", text: "Désactivé au bout de 5 manches" },
  r: { name: "Location", text: "Achat 1 €$, coûte 3 €$ à chaque fin de manche" },
  b: { name: "Banane", text: "1 chance sur 10 d'être détruit à chaque fin de manche" }
};

/* =====================================================================
   Mains de poker (dont les mains secrètes de Balatro et de Cryptid)
===================================================================== */

// c / m : jetons et multi au niveau 1 ; lc / lm : gain par niveau. secret : cachée tant qu'elle n'a pas été jouée.
export const HANDS = [
  { id: "none", name: "Néant", c: 0, m: 0, lc: 5, lm: 0.5, secret: true },
  { id: "high", name: "Carte haute", c: 5, m: 1, lc: 10, lm: 1 },
  { id: "pair", name: "Paire", c: 10, m: 2, lc: 15, lm: 1 },
  { id: "two", name: "Double paire", c: 20, m: 2, lc: 20, lm: 1 },
  { id: "three", name: "Brelan", c: 30, m: 3, lc: 20, lm: 2 },
  { id: "straight", name: "Quinte", c: 30, m: 4, lc: 30, lm: 3 },
  { id: "flush", name: "Couleur", c: 35, m: 4, lc: 15, lm: 2 },
  { id: "full", name: "Full", c: 40, m: 4, lc: 25, lm: 2 },
  { id: "four", name: "Carré", c: 60, m: 7, lc: 30, lm: 3 },
  { id: "bulwark", name: "Rempart", c: 100, m: 10, lc: 50, lm: 1, secret: true },
  { id: "sflush", name: "Quinte flush", c: 100, m: 8, lc: 40, lm: 4 },
  { id: "five", name: "Quintuple", c: 120, m: 12, lc: 35, lm: 3, secret: true },
  { id: "flushhouse", name: "Full couleur", c: 140, m: 14, lc: 40, lm: 4, secret: true },
  { id: "flushfive", name: "Quintuple couleur", c: 160, m: 16, lc: 50, lm: 3, secret: true },
  { id: "cluster", name: "Chaos total", c: 200, m: 19, lc: 40, lm: 4, secret: true },
  { id: "ultpair", name: "Paire ultime", c: 220, m: 22, lc: 40, lm: 4, secret: true },
  { id: "wholedeck", name: "Le Deck entier", c: 5.25e29, m: 5.25e28, lc: 5.25e28, lm: 5.25e27, secret: true }
];
export const HAND_IDS = HANDS.map((x) => x.id);
export const handById = (id) => HANDS.find((x) => x.id === id) || HANDS[1];
export function handBase(run, id) {
  const def = handById(id);
  const lv = (run.levels[id] || 1) - 1;
  const hx = run.handX?.[id] || { c: 1, m: 1 };
  return { chips: clamp((def.c + def.lc * lv) * hx.c), mult: clamp(Math.max(id === "none" ? 0 : 1, (def.m + def.lm * lv) * hx.m)), level: lv + 1 };
}
export const handVisible = (run, id) => !handById(id).secret || run.played[id] || (run.levels[id] || 1) > 1;

/* ---------- Rangs et couleurs « effectifs » (À donf, Polymorphe, Pierre) ---------- */

// Rang utilisé pour les combinaisons : une Pierre n'en a pas (0). À donf : figures = Rois, cartes numérotées = 10.
export function rk(run, c) {
  if (isStone(c)) return 0;
  if (run?.jokers?.some((j) => j.id === "cr_maximized" && !j.off)) return c.r === 14 ? 14 : c.r >= 11 ? 13 : 10;
  return c.r;
}
export const suitIs = (c, s) => !isStone(c) && (isWild(c) || c.s === s);
export const isFace = (c, run) => !isStone(c) && rk(run, c) >= 11 && rk(run, c) <= 13;
export const cardChips = (run, c) => (isStone(c) ? 50 : (rk(run, c) === 14 ? 11 : rk(run, c) >= 11 ? 10 : rk(run, c))) + (c.pb || 0);

/* ---------- Évaluation d'une main ---------- */

// Cherche une quinte de `need` rangs consécutifs (l'As compte en haut et en bas), en tolérant `gaps` trous comblés par des Pierres.
function findStraight(run, cards, need, gaps = 0, stones = []) {
  const byR = new Map();
  for (const c of cards) {
    const r = rk(run, c);
    if (!r) continue;
    if (!byR.has(r)) byR.set(r, c);
    if (r === 14 && !byR.has(1)) byR.set(1, c);
  }
  for (let start = 14 - need + 1; start >= 1; start--) {
    const got = [];
    let miss = 0;
    for (let r = start; r < start + need; r++) {
      if (byR.has(r)) got.push(byR.get(r)); else miss++;
    }
    if (miss <= gaps && miss <= stones.length) {
      const uniq = [...new Set(got)];
      if (uniq.length + miss >= need) return [...uniq, ...stones.slice(0, miss)];
    }
  }
  return null;
}

// Meilleure main formée par les cartes jouées. Renvoie { type, scoring, has } : scoring = les cartes qui comptent,
// has = les combinaisons contenues (has.pair : « contient une paire »…).
export function evaluate(cards, { four = false, paved = 0, run = null } = {}) {
  const has = {};
  if (!cards.length) return { type: "none", scoring: [], has: { none: true } };
  has.high = true;
  const need = four ? 4 : 5;
  const stones = cards.filter(isStone);
  const ranked = cards.filter((c) => !isStone(c));
  const gaps = Math.min(paved, stones.length);

  const byRank = new Map();
  for (const c of ranked) { const r = rk(run, c); byRank.set(r, [...(byRank.get(r) || []), c]); }
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length || rk(run, b[0]) - rk(run, a[0]));
  const g0 = groups[0]?.length || 0;
  const g1 = groups[1]?.length || 0;

  let flush = null;
  const flushBySuit = [];
  for (let s = 0; s < 4; s++) {
    const fc = ranked.filter((c) => suitIs(c, s));
    flushBySuit[s] = fc;
    if (fc.length + gaps >= need && (!flush || fc.length > flush.length)) flush = [...fc, ...stones.slice(0, Math.max(0, need - fc.length))];
  }
  const straight = ranked.length + gaps >= need ? findStraight(run, ranked, need, gaps, stones) : null;
  let sflush = null;
  for (let s = 0; s < 4 && !sflush; s++) {
    if (flushBySuit[s].length + gaps >= need) sflush = findStraight(run, flushBySuit[s], need, gaps, stones);
  }
  const sameSuit = (list) => [0, 1, 2, 3].some((s) => list.every((c) => suitIs(c, s)));

  // Paire ultime (Cryptid) : deux doubles paires, chacune d'une seule couleur (8 cartes).
  let ult = null;
  if (cards.length >= 8) {
    const suitsWith = [];
    for (let s = 0; s < 4; s++) {
      const pairs = [];
      const m = new Map();
      for (const c of flushBySuit[s]) { const r = rk(run, c); m.set(r, [...(m.get(r) || []), c]); }
      for (const list of m.values()) for (let i = 0; i + 1 < list.length; i += 2) pairs.push([list[i], list[i + 1]]);
      if (pairs.length >= 2) suitsWith.push(pairs.slice(0, 2).flat());
    }
    const used = new Set();
    const picked = [];
    for (const group of suitsWith) {
      if (group.some((c) => used.has(c))) continue;
      group.forEach((c) => used.add(c));
      picked.push(...group);
      if (picked.length >= 8) break;
    }
    if (picked.length >= 8) ult = picked;
  }

  has.pair = g0 >= 2;
  has.two = g0 >= 2 && g1 >= 2;
  has.three = g0 >= 3;
  has.four = g0 >= 4;
  has.five = g0 >= 5;
  has.full = g0 >= 3 && g1 >= 2;
  has.straight = !!straight;
  has.flush = !!flush;
  has.sflush = !!sflush;
  has.bulwark = stones.length >= 5;
  const fullCards = has.full ? [...groups[0], ...groups[1]] : null;
  has.flushhouse = has.full && sameSuit(fullCards);
  has.flushfive = has.five && sameSuit(groups[0]);
  has.cluster = cards.length >= 8 && !has.pair && !has.flush && !has.straight;
  has.ultpair = !!ult;
  const allIds = new Set(ranked.map((c) => `${c.r}-${c.s}`));
  has.wholedeck = cards.length >= 52 && allIds.size >= 52;

  const res = (type, scoring) => {
    const sc = [...new Set([...scoring, ...stones])];       // les Pierres comptent toujours
    return { type, scoring: sc, has };
  };
  if (has.wholedeck) return res("wholedeck", cards);
  if (has.ultpair) return res("ultpair", ult);
  if (has.cluster) return res("cluster", cards);
  if (has.flushfive) return res("flushfive", groups[0]);
  if (has.flushhouse) return res("flushhouse", fullCards);
  if (has.five) return res("five", groups[0]);
  if (sflush) return res("sflush", sflush);
  if (has.bulwark) return res("bulwark", stones);
  if (has.four) return res("four", groups[0]);
  if (has.full) return res("full", fullCards);
  if (flush) return res("flush", flush);
  if (straight) return res("straight", straight);
  if (has.three) return res("three", groups[0]);
  if (has.two) return res("two", [...groups[0], ...groups[1]]);
  if (has.pair) return res("pair", groups[0]);
  const top = [...ranked].sort((a, b) => rk(run, b) - rk(run, a))[0];
  return res("high", top ? [top] : []);
}

// Compatibilité : « la main contient … » à partir d'un type seul (utilisé par l'interface).
const CONTAINS = {
  pair: ["pair", "two", "three", "full", "four", "five", "flushhouse", "flushfive", "ultpair"],
  two: ["two", "full", "flushhouse", "ultpair"],
  three: ["three", "full", "four", "five", "flushhouse", "flushfive"],
  four: ["four", "five", "flushfive"],
  straight: ["straight", "sflush"],
  flush: ["flush", "sflush", "flushhouse", "flushfive"]
};
export const contains = (type, what) => (CONTAINS[what] || [what]).includes(type);

/* =====================================================================
   Moteur partagé avec les implants (poker-implants.js)
===================================================================== */

export const RARITY = {
  1: { name: "Commun", short: "commun" },
  2: { name: "Peu commun", short: "peu commun" },
  3: { name: "Rare", short: "rare" },
  4: { name: "Légendaire", short: "légendaire" },
  5: { name: "Épique", short: "épique" },
  6: { name: "Exotique", short: "exotique" },
  7: { name: "Bonbon", short: "bonbon" },
  8: { name: "Maudit", short: "maudit" }
};

const E = {
  rand, rint, pick, shuffle, clamp, rk, suitIs, isFace, isStone, isWild, cardChips, evaluate,
  SUITS, ENH, EDITIONS, SEALS,
  get IMPLANTS() { return IMPLANTS; },
  d: (j) => implantById(j.id),
  // Paramètre chiffré d'un implant (multiplié par ses « valeurs » : Gemini, Lampe à huile, Smoothie…).
  p: (j, key) => (implantById(j.id)?.p?.[key] ?? 0) * (j.m || 1),
  owned: (run, id) => run.jokers.filter((j) => j.id === id && !j.off),
  has: (run, id) => run.jokers.some((j) => j.id === id && !j.off),
  chance, grow, add: addImplant, kill: killImplant, addCons, levelUp, applyTag, mulValues,
  randomImplant, randomCons, addCard, destroyCards, drawTo, sortHand,
  roomJ: (r) => roomJ(r), roomC: (r) => roomC(r), handSizeOf: (r) => handSizeOf(r), selLimit: (r) => selLimit(r),
  maxJokers: (r) => maxJokers(r), consSlots: (r) => consSlots(r),
  mostPlayed, sellPrice, cardById: (r, id) => cardById(r, id), isJolly: (j) => j.id === "duo",
  fmt: (v) => fmtNum(v), handName: (id) => handById(id).name, rankName: (r) => rankName(r),
  rollRarity: (run) => rollRarity(run), rollTag: (run) => rollTag(run), usedSlots: (run) => usedSlots(run),
  consName: (id) => consById(id)?.name || id, consKind: (id) => consById(id)?.kind,
  isM: (j) => !!implantById(j.id)?.m || j.id === "duo",
  get CONSUMABLES() { return CONSUMABLES; }
};

// Une probabilité « n chances sur d » (Boule de laine ajoute le niveau du Badge Chat ; Non Verisimile s'en nourrit).
function chance(run, n, d) {
  const yarn = run.jokers.some((j) => j.id === "cr_yarnball" && !j.off) ? (run.cat || 0) : 0;
  const ok = rand(run) < (n + yarn) / d;
  if (ok) for (const j of run.jokers) if (j.id === "cr_verisimile" && !j.off) j.v = clamp((j.v || 1) + d / Math.max(1, n));
  return ok;
}

// Un implant « qui augmente » : Double Scale et Scalae accélèrent la croissance.
function grow(run, j, amount, key = "v", base = 0) {
  j.n = (j.n || 0) + 1;
  let inc = amount;
  if (run.jokers.some((o) => o.id === "cr_doublescale" && !o.off) && j.id !== "cr_doublescale") inc *= j.n;
  const sc = run.jokers.find((o) => o.id === "cr_scalae" && !o.off);
  if (sc && j.id !== "cr_scalae") inc *= j.n ** Math.min(6, sc.v || 1);
  j[key] = clamp((j[key] ?? base) + inc);
  return j[key];
}

// Multiplie toutes les valeurs d'un implant (Gemini, Lampe à huile, Smoothie tropical, Casse-dent).
function mulValues(j, f) {
  j.m = clamp((j.m || 1) * f);
  for (const k of ["v", "v2"]) if (typeof j[k] === "number") j[k] = clamp(j[k] * f);
}

/* =====================================================================
   Implants
===================================================================== */

export const IMPLANTS = buildImplants(E);
const IMPLANT_MAP = new Map(IMPLANTS.map((d) => [d.id, d]));
export const IMPLANT_IDS = IMPLANTS.map((x) => x.id);
export const implantById = (id) => IMPLANT_MAP.get(id);

// Texte d'un implant avec ses chiffres ({a}, {b}…) multipliés par ses valeurs.
export function implantText(def, j = null) {
  const m = j?.m || 1;
  return def.text.replace(/\{(\w+)\}/g, (_, k) => {
    const v = (def.p?.[k] ?? 0) * m;
    return fmtNum(v);
  });
}
export function fmtNum(v) {
  if (!Number.isFinite(v)) return "∞";
  const a = Math.abs(v);
  if (a >= 1e6) {
    const e = Math.floor(Math.log10(a));
    return `${(v / 10 ** e).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}e${e}`;
  }
  return (Math.round(v * 100) / 100).toLocaleString("fr-FR");
}

export function sellPrice(j) {
  const def = implantById(j.id);
  if (j.sv0 !== undefined) return Math.max(0, Math.floor(j.sv0 + (j.sv || 0)));
  const ed = j.ed ? EDITIONS[j.ed]?.price || 0 : 0;
  return Math.max(def?.rarity === 8 ? 0 : 1, Math.floor(((def?.price || 2) + ed) / 2) + (j.sv || 0));
}

const passive = (run, key) => run.jokers.reduce((n, j) => {
  if (j.off) return n;
  const v = implantById(j.id)?.[key];
  return n + (typeof v === "function" ? v(j, run) : v || 0);
}, 0) + (run.vouchers || []).reduce((n, id) => n + (voucherById(id)?.[key] || 0), 0);

export const usedSlots = (run) => run.jokers.filter((j) => j.ed !== "neg" && !implantById(j.id)?.free).length;
export const maxJokers = (run) => Math.max(0, 5 + (deckById(run.deckId).slots || 0) + passive(run, "slots") + (run.slotBonus || 0));
export const roomJ = (run) => usedSlots(run) < maxJokers(run);
export const consSlots = (run) => Math.max(0, 2 + passive(run, "cons") + (run.consBonus || 0));
export const usedCons = (run) => run.cons.filter((c) => !c.neg).length;
export const roomC = (run) => usedCons(run) < consSlots(run);
export const selLimit = (run) => Math.max(1, 5 + passive(run, "sel") + (run.selBonus || 0));
export const hasFour = (run) => run.jokers.some((j) => !j.off && implantById(j.id)?.four);
const pavedOf = (run) => (run.jokers.some((j) => j.id === "cr_paved" && !j.off) ? 1 : 0);
export const canPlayNone = (run) => run.jokers.some((j) => !j.off && implantById(j.id)?.none);

// Ajoute un implant. Renvoie l'implant créé, ou null s'il n'y a pas la place (sauf Négatif ou force).
function addImplant(run, id, { ed = "", st = null, force = false, v } = {}) {
  const def = implantById(id);
  if (!def) return null;
  if (!force && ed !== "neg" && !def.free && !roomJ(run)) return null;
  // Formidiulosus détruit les implants maudits dès qu'ils arrivent.
  if (def.rarity === 8 && run.jokers.some((o) => o.id === "cr_formidiulosus" && !o.off)) return null;
  const j = { id };
  if (ed) j.ed = ed;
  if (st) j.st = st;
  if (st?.p) j.pr = 5;
  if (v !== undefined) j.v = v;
  if (def.init) def.init(run, j);
  if (run.rottenEgg) { j.sv0 = 1; }
  run.jokers.push(j);
  for (const o of [...run.jokers]) if (o !== j && !o.off) implantById(o.id)?.obtainOther?.(run, j, o);
  return j;
}

// Détruit un implant (pas s'il est Éternel, sauf force). Citrouille → Citrouille sculptée.
function killImplant(run, j, { force = false } = {}) {
  const i = run.jokers.indexOf(j);
  if (i < 0) return false;
  if (j.st?.e && !force) return false;
  run.jokers.splice(i, 1);
  const def = implantById(j.id);
  if (def?.onDestroy) def.onDestroy(run, j);
  return true;
}

export function randomImplant(run, rarity, { exclude = [], filter = null } = {}) {
  const owned = new Set([...run.jokers.map((j) => j.id), ...exclude]);
  const ok = (x) => !x.hidden && (filter ? filter(x) : x.rarity === rarity);
  let pool = IMPLANTS.filter((x) => ok(x) && !owned.has(x.id));
  if (!pool.length) pool = IMPLANTS.filter(ok);
  return pool.length ? pick(run, pool) : null;
}

function addCons(run, id, { neg = false, force = false } = {}) {
  if (!consById(id)) return false;
  if (!neg && !force && !roomC(run)) return false;
  const c = neg ? { id, neg: true } : { id };
  if (consById(id).kind === "code" && hasV(run, "c_quantum")) c.u = 2;
  run.cons.push(c);
  return true;
}
function randomCons(run, kind) {
  if (kind === "patch") {
    const hand = pick(run, HANDS.filter((h) => handVisible(run, h.id) && h.id !== "none"));
    return `p_${hand.id}`;
  }
  const pool = CONSUMABLES.filter((c) => c.kind === kind && !c.rare);
  return pick(run, pool).id;
}
export function levelUp(run, hand, n = 1) {
  run.levels[hand] = Math.max(1, (run.levels[hand] || 1) + n);
  for (const j of run.jokers) {
    if (j.off) continue;
    if (j.id === "cr_universum") {
      const f = E.p(j, "a");
      run.handX[hand] = run.handX[hand] || { c: 1, m: 1 };
      run.handX[hand].c = clamp(run.handX[hand].c * f ** n);
      run.handX[hand].m = clamp(run.handX[hand].m * f ** n);
    }
  }
}

export const cardById = (run, id) => run.deck.find((c) => c.id === id);
function addCard(run, card, { toHand = false } = {}) {
  const c = { id: run.nextId++, r: card.r, s: card.s, e: card.e || "", ...(card.ed ? { ed: card.ed } : {}), ...(card.sl ? { sl: card.sl } : {}), ...(card.pb ? { pb: card.pb } : {}) };
  run.deck.push(c);
  if (toHand) run.hand.push(c.id);
  for (const j of run.jokers) if (!j.off) implantById(j.id)?.cardAdded?.(run, c, j);
  return c;
}
function destroyCards(run, ids) {
  const gone = new Set(ids);
  if (!gone.size) return 0;
  const cards = run.deck.filter((c) => gone.has(c.id));
  run.deck = run.deck.filter((c) => !gone.has(c.id));
  run.hand = run.hand.filter((id) => !gone.has(id));
  run.draw = run.draw.filter((id) => !gone.has(id));
  run.pile = run.pile.filter((id) => !gone.has(id));
  for (const j of run.jokers) if (!j.off) implantById(j.id)?.cardsDestroyed?.(run, cards, j);
  return cards.length;
}

export function mostPlayed(run) {
  let best = "high";
  let n = -1;
  for (const [k, v] of Object.entries(run.played)) if (v > n) { n = v; best = k; }
  return best;
}

/* =====================================================================
   Consommables : Patchs (planètes), Hacks (tarots), Spectres (spectrales), Codes (Cryptid)
===================================================================== */

export const PATCHES = HANDS.map((x) => ({ id: `p_${x.id}`, kind: "patch", hand: x.id, name: `Patch ${x.name}`, icon: "⬆",
  text: `+1 niveau pour ${x.name} (+${fmtNum(x.lc)} jetons, +${fmtNum(x.lm)} multi)`, price: 3 }));

// sel : nombre de cartes de la main à sélectionner [min, max] (0 = aucune). hand : il faut avoir une main (manche ou paquet).
export const HACKS = [
  { id: "h_fou", name: "Le Fou", icon: "🃏", sel: [0, 0], text: "Recrée le dernier Hack ou Patch utilisé (pas Le Fou)" },
  { id: "h_magicien", name: "Le Magicien", icon: "✧", sel: [1, 2], text: "Rend jusqu'à 2 cartes Chance" },
  { id: "h_pretresse", name: "La Grande Prêtresse", icon: "☾", sel: [0, 0], text: "Crée jusqu'à 2 Patchs au hasard" },
  { id: "h_chrome", name: "L'Impératrice", icon: "⬢", sel: [1, 2], text: "Rend jusqu'à 2 cartes Chrome (+4 multi)" },
  { id: "h_empereur", name: "L'Empereur", icon: "♔", sel: [0, 0], text: "Crée jusqu'à 2 Hacks au hasard" },
  { id: "h_neon", name: "Le Hiérophant", icon: "✦", sel: [1, 2], text: "Rend jusqu'à 2 cartes Néon (+30 jetons)" },
  { id: "h_amoureux", name: "Les Amoureux", icon: "♡", sel: [1, 1], text: "Rend 1 carte Polymorphe (toutes les couleurs)" },
  { id: "h_acier", name: "Le Chariot", icon: "▩", sel: [1, 1], text: "Rend 1 carte en Acier (×1,5 multi gardée en main)" },
  { id: "h_verre", name: "La Justice", icon: "◈", sel: [1, 1], text: "Rend 1 carte en Verre (×2 multi, fragile)" },
  { id: "h_double", name: "L'Ermite", icon: "×2", sel: [0, 0], text: "Double ton argent (+20 €$ au maximum)" },
  { id: "h_roue", name: "La Roue de Fortune", icon: "☸", sel: [0, 0], text: "1 chance sur 4 : édition Brillant, Holo ou Polychrome sur un implant au hasard" },
  { id: "h_up", name: "La Force", icon: "▲", sel: [1, 2], text: "+1 rang à jusqu'à 2 cartes (un As devient un 2)" },
  { id: "h_purge", name: "Le Pendu", icon: "✖", sel: [1, 2], text: "Détruit jusqu'à 2 cartes de ton deck" },
  { id: "h_mutation", name: "La Mort", icon: "⇄", sel: [2, 2], text: "Sélectionne 2 cartes : la première devient une copie de la seconde" },
  { id: "h_temperance", name: "La Tempérance", icon: "⚖", sel: [0, 0], text: "Gagne la valeur de revente de tes implants (50 €$ max)" },
  { id: "h_or", name: "Le Diable", icon: "●", sel: [1, 1], text: "Rend 1 carte en Or (+3 €$ gardée en fin de manche)" },
  { id: "h_tour", name: "La Tour", icon: "▤", sel: [1, 1], text: "Rend 1 carte en Pierre (+50 jetons, toujours comptée)" },
  ...SUITS.map((s, i) => ({ id: `h_s${s.id}`, name: ["L'Étoile", "Le Soleil", "La Lune", "Le Monde"][i] + ` (${s.sym})`, icon: s.sym, sel: [1, 3], suit: s.id, text: `Change jusqu'à 3 cartes en ${s.name.toLowerCase()}` })),
  { id: "h_contrebande", name: "Le Jugement", icon: "⚑", sel: [0, 0], text: "Crée un implant au hasard (s'il reste de la place)" },
  { id: "h_clone", name: "Clonage", icon: "⎗", sel: [1, 1], text: "Ajoute à ta main une copie d'une carte" },
  { id: "h_eclipse", name: "L'Éclipse", icon: "◑", sel: [1, 1], text: "Rend 1 carte Écho (1 chance sur 2 : redéclenchée 2 fois)" }
].map((x) => ({ ...x, kind: "hack", price: 3 }));

export const SPECTRES = [
  { id: "s_familier", name: "Familier", icon: "☥", needHand: true, text: "Détruit 1 carte au hasard de ta main, ajoute 3 figures améliorées" },
  { id: "s_sinistre", name: "Sinistre", icon: "☠", needHand: true, text: "Détruit 1 carte au hasard de ta main, ajoute 2 As améliorés" },
  { id: "s_incantation", name: "Incantation", icon: "✡", needHand: true, text: "Détruit 1 carte au hasard de ta main, ajoute 4 cartes numérotées améliorées" },
  { id: "s_talisman", name: "Talisman", icon: "✪", sel: [1, 1], text: "Ajoute un Sceau doré à 1 carte" },
  { id: "s_aura", name: "Aura", icon: "❂", sel: [1, 1], text: "Ajoute Brillant, Holo ou Polychrome à 1 carte" },
  { id: "s_spectre", name: "Spectre", icon: "👻", text: "Crée un implant rare, ton argent tombe à 0 €$" },
  { id: "s_sigil", name: "Sigil", icon: "⚶", needHand: true, text: "Toutes les cartes de ta main prennent une même couleur au hasard" },
  { id: "s_ouija", name: "Ouija", icon: "☊", needHand: true, text: "Toutes les cartes de ta main prennent un même rang au hasard · -1 carte en main" },
  { id: "s_ecto", name: "Ectoplasme", icon: "◌", text: "Rend Négatif un implant au hasard · -1 carte en main" },
  { id: "s_immolation", name: "Immolation", icon: "🔥", needHand: true, text: "Détruit 5 cartes au hasard de ta main, +20 €$" },
  { id: "s_ankh", name: "Ânkh", icon: "☥", text: "Copie un implant au hasard, détruit les autres" },
  { id: "s_dejavu", name: "Déjà-vu", icon: "↺", sel: [1, 1], text: "Ajoute un Sceau rouge à 1 carte" },
  { id: "s_hex", name: "Maléfice", icon: "⛧", text: "Rend Polychrome un implant au hasard, détruit les autres" },
  { id: "s_transe", name: "Transe", icon: "◎", sel: [1, 1], text: "Ajoute un Sceau bleu à 1 carte" },
  { id: "s_medium", name: "Médium", icon: "☯", sel: [1, 1], text: "Ajoute un Sceau violet à 1 carte" },
  { id: "s_cryptide", name: "Cryptide", icon: "⧉", sel: [1, 1], text: "Ajoute 2 copies d'une carte à ton deck" },
  { id: "s_ame", name: "L'Âme", icon: "✶", rare: true, text: "Crée un implant légendaire" },
  { id: "s_trounoir", name: "Trou noir", icon: "●", rare: true, text: "+1 niveau pour toutes les mains" },
  { id: "s_passerelle", name: "Passerelle", icon: "⛩", rare: true, text: "Crée un implant exotique, détruit les autres implants" }
].map((x) => ({ ...x, kind: "spectre", price: 4, sel: x.sel || [0, 0] }));

export const CODES = [
  { id: "k_reboot", name: "://REBOOT", icon: "⟲", play: true, text: "Rends tes mains et défausses, remélange ta main et repioche" },
  { id: "k_semicolon", name: "://SEMICOLON", icon: ";", play: true, text: "Termine la manche en cours (pas un boss), sans récompense" },
  { id: "k_variable", name: "://VARIABLE", icon: "x=", sel: [2, 3], text: "Les cartes sélectionnées prennent le rang de la dernière" },
  { id: "k_class", name: "://CLASS", icon: "{}", sel: [1, 3], text: "Les cartes sélectionnées prennent une même amélioration au hasard" },
  { id: "k_malware", name: "://MALWARE", icon: "☣", needHand: true, text: "Toutes les cartes de ta main deviennent Brillantes" },
  { id: "k_payload", name: "://PAYLOAD", icon: "⇊", text: "Les intérêts de la prochaine manche gagnée sont triplés" },
  { id: "k_reroll", name: "://REROLL", icon: "⟳", shop: true, text: "Relance gratuitement les implants et les paquets de la boutique" },
  { id: "k_commit", name: "://COMMIT", icon: "⎇", text: "Détruit l'implant le plus à gauche et en crée un de même rareté" },
  { id: "k_ctrlv", name: "://CTRL+V", icon: "⎘", text: "Copie un autre consommable au hasard que tu possèdes" },
  { id: "k_spaghetti", name: "://SPAGHETTI", icon: "🍝", text: "Crée un implant Bonbon (Négatif)" },
  { id: "k_exploit", name: "://EXPLOIT", icon: "⚠", text: "La prochaine main jouée compte comme ta main la plus jouée" },
  { id: "k_instantiate", name: "://INSTANTIATE", icon: "⊕", sel: [2, 2], text: "Ajoute à ta main une carte du rang de la 1re et de la couleur de la 2e" }
].map((x) => ({ ...x, kind: "code", price: 4, sel: x.sel || [0, 0] }));

export const CONSUMABLES = [...PATCHES, ...HACKS, ...SPECTRES, ...CODES];
const CONS_MAP = new Map(CONSUMABLES.map((c) => [c.id, c]));
export const consById = (id) => CONS_MAP.get(id);
export const MAX_CONS = 2;
export const CONS_KIND = { patch: "Patch", hack: "Hack", spectre: "Spectre", code: "Code" };

/* =====================================================================
   Manches, boss et étiquettes (récompense quand on passe une manche)
===================================================================== */

export const ANTE_BASE = [300, 700, 1600, 3500, 7000, 12000, 20000, 32000];
export const FINAL_ANTE = 8;
export const anteBase = (ante) => (ante <= 0 ? 100 : ante <= 8 ? ANTE_BASE[ante - 1] : Math.min(BIG, Math.round(32000 * 1.7 ** (ante - 8) / 1000) * 1000));
export const BLINDS = [
  { id: "small", name: "Petite mise", mult: 1, reward: 3 },
  { id: "big", name: "Grosse mise", mult: 1.5, reward: 4 },
  { id: "boss", name: "Boss", mult: 2, reward: 5 }
];

export const BOSSES = [
  ...SUITS.map((s) => ({ id: `filtre${s.id}`, name: `Le Filtre ${s.sym}`, text: `Les cartes ${s.sym} sont désactivées`, debuff: (c) => suitIs(c, s.id) })),
  { id: "masque", name: "Le Masque", text: "Les figures sont désactivées", debuff: (c, run) => isFace(c, run) },
  { id: "mur", name: "Le Mur", text: "Objectif doublé", target: 2 },
  { id: "faille", name: "La Faille", text: "Une carte de moins en main", handSize: -1 },
  { id: "silence", name: "Le Silence", text: "Aucune défausse", noDiscard: true },
  { id: "aiguille", name: "L'Aiguille", text: "Une seule main (objectif normal, sans ×2)", oneHand: true, target: 0.5 },
  { id: "dette", name: "La Dette", text: "-1 €$ par carte jouée", tax: 1 },
  { id: "psyche", name: "La Psyché", text: "Une main de moins de 5 cartes ne marque rien", needFive: true },
  { id: "brouilleur", name: "Le Brouilleur", text: "Jetons et multi de base de la main divisés par 2", halve: true },
  { id: "oeil", name: "L'Œil", text: "Rejouer un type de main déjà joué dans la manche ne marque rien", noRepeat: true }
];
export const FINAL_BOSSES = [
  { id: "blackwall", name: "La Blackwall", text: "Objectif ×3", target: 3, final: true },
  { id: "noyau", name: "Le Noyau Corpo", text: "À chaque main, un implant au hasard est désactivé", jam: true, final: true }
];
export const bossById = (id) => [...BOSSES, ...FINAL_BOSSES].find((x) => x.id === id);

export const TAGS = [
  { id: "money", name: "Prime", text: "+8 €$" },
  { id: "freeJoker", name: "Coupon", text: "Le premier implant de la prochaine boutique est gratuit" },
  { id: "level", name: "Mise à jour", text: "+1 niveau pour une main au hasard" },
  { id: "hack", name: "Paquet", text: "Un Hack gratuit (ou 3 €$ si tu n'as plus de place)" },
  { id: "reroll", name: "Relance", text: "Relances gratuites dans la prochaine boutique (2)" },
  { id: "rare", name: "Badge rare", text: "Crée un implant rare (s'il reste de la place)" },
  { id: "neg", name: "Badge négatif", text: "Le prochain implant de la boutique devient Négatif" },
  { id: "poly", name: "Badge polychrome", text: "Le prochain implant de la boutique devient Polychrome" },
  { id: "spectral", name: "Badge éthéré", text: "Un Spectre gratuit (ou 4 €$ si tu n'as plus de place)" },
  { id: "invest", name: "Investissement", text: "+15 €$ après le prochain boss" },
  { id: "double", name: "Badge double", text: "Le prochain badge obtenu est copié (plus avec les bons Copies)" },
  { id: "voucher", name: "Badge bon d'achat", text: "Ajoute un bon d'achat à la boutique" },
  { id: "cat", name: "Badge Chat", text: "Miaou. Son niveau monte à chaque Badge Chat obtenu", hidden: true },
  { id: "doublem", name: "Badge Double M", text: "Crée un implant M (s'il reste de la place)", hidden: true }
];
export const tagById = (id) => TAGS.find((x) => x.id === id);

/* =====================================================================
   Bons d'achat (les « vouchers » de Balatro + ceux du mod Cryptid)
   Un bon apparaît dans la boutique ; une fois acheté, son effet dure toute la partie.
   Chaque lignée a 2 ou 3 niveaux : le niveau suivant n'apparaît qu'une fois le précédent acheté.
   Passifs possibles : shopSlots, packs, vslots, cons, hands, discards, handSize, slots, sel.
===================================================================== */

const V = (id, name, icon, req, origin, text, o = {}) => ({ id, name, icon, req, origin, text, price: 10, ...o });
export const VOUCHERS = [
  V("v_overstock", "Surstock", "▤", null, "Balatro", "+1 objet en vente dans la boutique", { shopSlots: 1 }),
  V("v_overstock2", "Surstock+", "▤", "v_overstock", "Balatro", "+1 objet en vente dans la boutique", { shopSlots: 1 }),
  V("c_multistock", "Multistock", "▤", "v_overstock2", "Cryptid", "+1 objet, +1 paquet et +1 bon d'achat dans la boutique", { shopSlots: 1, packs: 1, vslots: 1 }),
  V("v_clearance", "Soldes", "％", null, "Balatro", "Tout coûte 25 % de moins dans la boutique"),
  V("v_liquidation", "Liquidation", "％", "v_clearance", "Balatro", "Tout coûte 50 % de moins dans la boutique"),
  V("c_massprod", "Production de masse", "🏭", "v_liquidation", "Cryptid", "Objets, cartes et paquets de la boutique coûtent 1 €$"),
  V("v_hone", "Affûtage", "✦", null, "Balatro", "Brillant, Holo et Polychrome 2× plus fréquents"),
  V("v_glowup", "Éclat", "✦", "v_hone", "Balatro", "Brillant, Holo et Polychrome 4× plus fréquents"),
  V("c_curate", "Curation", "✦", "v_glowup", "Cryptid", "Tous les implants et cartes de la boutique ont une édition"),
  V("v_reroll1", "Relance+", "⟳", null, "Balatro", "Les relances coûtent 2 €$ de moins"),
  V("v_reroll2", "Relance++", "⟳", "v_reroll1", "Balatro", "Les relances coûtent encore 2 €$ de moins"),
  V("c_rerollx", "Bourse aux relances", "⟳", "v_reroll2", "Cryptid", "Toutes les relances coûtent 2 €$"),
  V("v_crystal", "Boule de cristal", "🔮", null, "Balatro", "+1 emplacement de consommable", { cons: 1 }),
  V("v_omen", "Globe des présages", "🔮", "v_crystal", "Balatro", "Des Spectres peuvent apparaître dans les Paquets Arcane"),
  V("v_telescope", "Télescope", "🔭", null, "Balatro", "Les Paquets Céleste contiennent toujours le Patch de ta main la plus jouée"),
  V("v_observatory", "Observatoire", "🔭", "v_telescope", "Balatro", "Chaque Patch gardé en consommable donne ×1,5 multi quand sa main est jouée"),
  V("c_scope", "Lunette galactique", "🔭", "v_observatory", "Cryptid", "Crée le Patch de la main jouée (s'il reste de la place)"),
  V("v_grabber", "Grappin", "✋", null, "Balatro", "+1 main par manche", { hands: 1 }),
  V("v_nacho", "Pince à nachos", "✋", "v_grabber", "Balatro", "+1 main par manche", { hands: 1 }),
  V("c_dexterity", "Dextérité", "✋", "v_nacho", "Cryptid", "+2 mains par manche", { hands: 2 }),
  V("v_wasteful", "Gaspillage", "♻", null, "Balatro", "+1 défausse par manche", { discards: 1 }),
  V("v_recyclo", "Recyclomancie", "♻", "v_wasteful", "Balatro", "+1 défausse par manche", { discards: 1 }),
  V("c_3rs", "Les 3 R", "♻", "v_recyclo", "Cryptid", "+2 défausses par manche", { discards: 2 }),
  V("v_tarot1", "Marchand de Hacks", "✧", null, "Balatro", "Les Hacks apparaissent 2× plus souvent dans la boutique"),
  V("v_tarot2", "Magnat des Hacks", "✧", "v_tarot1", "Balatro", "Les Hacks apparaissent 4× plus souvent dans la boutique"),
  V("c_tarot3", "Acclimateur de Hacks", "✧", "v_tarot2", "Cryptid", "Les Hacks apparaissent 6× plus souvent dans la boutique"),
  V("v_planet1", "Marchand de Patchs", "⬆", null, "Balatro", "Les Patchs apparaissent 2× plus souvent dans la boutique"),
  V("v_planet2", "Magnat des Patchs", "⬆", "v_planet1", "Balatro", "Les Patchs apparaissent 4× plus souvent dans la boutique"),
  V("c_planet3", "Acclimateur de Patchs", "⬆", "v_planet2", "Cryptid", "Les Patchs apparaissent 6× plus souvent dans la boutique"),
  V("v_seed", "Argent de départ", "🌱", null, "Balatro", "Intérêts maximum : 10 €$ par manche"),
  V("v_tree", "Arbre à fric", "🌳", "v_seed", "Balatro", "Intérêts maximum : 20 €$ par manche"),
  V("c_bean", "Haricot magique", "🫘", "v_tree", "Cryptid", "Intérêts sans plafond (1 €$ par tranche de 5)"),
  V("v_blank", "Bon vierge", "▢", null, "Balatro", "Ne fait rien ?"),
  V("v_antimatter", "Antimatière", "⊖", "v_blank", "Balatro", "+1 emplacement d'implant", { slots: 1 }),
  V("c_fabric", "Tissu universel", "⊖", "v_antimatter", "Cryptid", "+2 emplacements d'implant", { slots: 2 }),
  V("v_magic", "Tour de magie", "🎩", null, "Balatro", "+1 carte à jouer en vente dans la boutique"),
  V("v_illusion", "Illusion", "🎩", "v_magic", "Balatro", "Les cartes de la boutique sont toujours améliorées, souvent avec édition ou sceau"),
  V("v_hiero", "Hiéroglyphe", "𓂀", null, "Balatro", "-1 mise · -1 main par manche", { hands: -1, onRedeem: (run) => { run.ante = Math.max(0, run.ante - 1); } }),
  V("v_petro", "Pétroglyphe", "𓂀", "v_hiero", "Balatro", "-1 mise · -1 défausse par manche", { discards: -1, onRedeem: (run) => { run.ante = Math.max(0, run.ante - 1); } }),
  V("c_astero", "Astéroglyphe", "☄", "v_petro", "Cryptid", "La mise revient à 0", { onRedeem: (run) => { run.ante = 0; } }),
  V("v_director", "Director's Cut", "🎬", null, "Balatro", "Relancer le boss une fois par mise (10 €$)"),
  V("v_retcon", "Retcon", "🎬", "v_director", "Balatro", "Relancer le boss autant de fois que tu veux (10 €$)"),
  V("v_brush", "Pinceau", "🖌", null, "Balatro", "+1 carte en main", { handSize: 1 }),
  V("v_palette", "Palette", "🎨", "v_brush", "Balatro", "+1 carte en main", { handSize: 1 }),
  V("c_canvas", "Toile vierge", "🖼", "v_palette", "Cryptid", "+2 cartes en main", { handSize: 2 }),
  V("c_copies", "Copies", "⎘", null, "Cryptid", "Les Badges doubles deviennent triples et sont 2× plus fréquents"),
  V("c_printer", "Imprimante à badges", "⎘", "c_copies", "Cryptid", "Les Badges doubles deviennent quadruples et sont 3× plus fréquents"),
  V("c_clone", "Machine à cloner", "⎘", "c_printer", "Cryptid", "Les Badges doubles deviennent quintuples et sont 4× plus fréquents"),
  V("c_pairing", "Appariement", "⚇", null, "Cryptid", "Redéclenche les implants M (et les Duo) si la main jouée est une paire"),
  V("c_repair", "Réparateur", "⚇", "c_pairing", "Cryptid", "Redéclenche les implants M si la main contient une paire"),
  V("c_pairamount", "Pairamount Plus", "⚇", "c_repair", "Cryptid", "Redéclenche les implants M une fois par paire contenue dans la main"),
  V("c_sticky", "Main collante", "🖐", null, "Cryptid", "+1 carte sélectionnable", { sel: 1 }),
  V("c_grapple", "Grappin d'abordage", "🪝", "c_sticky", "Cryptid", "+2 cartes sélectionnables", { sel: 2 }),
  V("c_tether", "Attache hyperspatiale", "🌀", "c_grapple", "Cryptid", "+2 cartes sélectionnables", { sel: 2 }),
  V("c_cmd", "Invite de commande", "</>", null, "Cryptid", "Les Codes apparaissent 3× plus souvent dans la boutique"),
  V("c_uplink", "Liaison satellite", "📡", "c_cmd", "Cryptid", "Des Codes peuvent apparaître dans les Paquets Céleste"),
  V("c_quantum", "Informatique quantique", "⚛", "c_uplink", "Cryptid", "Les Codes obtenus désormais s'utilisent 2 fois")
];
const VOUCHER_MAP = new Map(VOUCHERS.map((v) => [v.id, v]));
export const voucherById = (id) => VOUCHER_MAP.get(id);
export const hasV = (run, id) => !!run.vouchers?.includes(id);
// Niveau d'une lignée : combien de bons de la liste on possède.
const vTier = (run, ...ids) => ids.filter((id) => hasV(run, id)).length;

// Bons qu'on peut tirer : pas déjà achetés, pas déjà en boutique, et le niveau précédent possédé.
function voucherPool(run) {
  const stock = new Set((run.vStock || []).map((v) => v.id));
  return VOUCHERS.filter((v) => !hasV(run, v.id) && !stock.has(v.id) && (!v.req || hasV(run, v.req)));
}
function rollVoucher(run) {
  const pool = voucherPool(run);
  return pool.length ? { id: pick(run, pool).id } : null;
}
// Nouvelle mise : les bons de la boutique sont renouvelés.
function restockVouchers(run) {
  run.vStock = [];
  const n = 1 + passive(run, "vslots");
  for (let i = 0; i < n; i++) { const v = rollVoucher(run); if (v) run.vStock.push(v); }
}
export function buyVoucher(run, i) {
  if (run.phase !== "shop") return "La boutique est fermée.";
  const v = run.vStock?.[i];
  if (!v) return "Déjà acheté.";
  const def = voucherById(v.id);
  const price = shopCost(run, def.price, "voucher");
  if (!canAfford(run, price)) return "Pas assez d'€$.";
  spend(run, price);
  run.vStock.splice(i, 1);
  run.vouchers.push(def.id);
  if (def.onRedeem) def.onRedeem(run);
  // effets immédiats sur la boutique ouverte
  if (["v_overstock", "v_overstock2", "c_multistock", "v_magic"].includes(def.id)) {
    const taken = run.shop.items.map((it) => it.id);
    const n = Math.min(8, 3 + passive(run, "shopSlots"));
    while (run.shop.items.length < n) run.shop.items.push(rollItem(run, taken));
    while (run.shop.cards.length < shopCardCount(run)) run.shop.cards.push(rollShopCard(run));
    if (def.id === "c_multistock") { run.shop.packs.push(rollPack(run)); const nv = rollVoucher(run); if (nv) run.vStock.push(nv); }
  }
  hook(run, "bought", { kind: "voucher", id: def.id });
  return null;
}

// Director's Cut / Retcon : relancer le boss de la mise (10 €$).
export const canRerollBoss = (run) => run.phase === "select" && (hasV(run, "v_retcon") || (hasV(run, "v_director") && !run.bossRerolled));
export function rerollBoss(run) {
  if (!canRerollBoss(run) || !canAfford(run, 10)) return false;
  spend(run, 10);
  run.bossRerolled = true;
  const old = run.boss;
  for (let i = 0; i < 20 && run.boss === old; i++) run.boss = rollBoss(run);
  return true;
}

// Prix dans la boutique (Soldes, Liquidation, Production de masse).
export function shopCost(run, base, kind = "item") {
  if (base <= 0) return 0;
  if (hasV(run, "c_massprod") && kind !== "voucher") return 1;
  const disc = hasV(run, "v_liquidation") ? 0.5 : hasV(run, "v_clearance") ? 0.25 : 0;
  return Math.max(1, Math.floor(base * (1 - disc)));
}
export const interestCap = (run) => (hasV(run, "c_bean") ? BIG : hasV(run, "v_tree") ? 20 : hasV(run, "v_seed") ? 10 : 5);

/* =====================================================================
   Decks de départ (débloqués avec des pièces bleues de l'arcade)
===================================================================== */

export const DECKS = [
  { id: "neon", name: "Deck Néon", text: "Le deck classique de 52 cartes.", unlock: 0 },
  { id: "rouge", name: "Deck Rouge", text: "+1 défausse par manche.", unlock: 3, discards: 1 },
  { id: "bleu", name: "Deck Bleu", text: "+1 main par manche.", unlock: 3, hands: 1 },
  { id: "dore", name: "Deck Doré", text: "Commence avec 14 €$ au lieu de 4.", unlock: 5, money: 10 },
  { id: "chrome", name: "Deck Chrome", text: "Toutes les figures sont chromées (+4 multi).", unlock: 8 },
  { id: "abysse", name: "Deck Abysse", text: "Sans les 2, 3, 4 et 5 (36 cartes) : plus de brelans et de carrés.", unlock: 8 },
  { id: "fantome", name: "Deck Fantôme", text: "+2 emplacements d'implant, mais une main de moins.", unlock: 12, slots: 2, hands: -1 },
  { id: "spectral", name: "Deck Spectral", text: "Commence avec un Spectre Ectoplasme et un Spectre Ânkh.", unlock: 10, cons: ["s_ecto", "s_ankh"] },
  { id: "crypte", name: "Deck Cryptide", text: "Commence avec l'implant Joker Code et 2 Codes au hasard.", unlock: 10, implant: "cr_codejoker", codes: 2 }
];
export const DECK_IDS = DECKS.map((x) => x.id);
export const deckById = (id) => DECKS.find((x) => x.id === id) || DECKS[0];

/* =====================================================================
   Sauvegarde (wallet.data.poker)
===================================================================== */

export function freshPokerSave() {
  return { decks: ["neon"], run: null, stats: { runs: 0, wins: 0, bestAnte: 0, bestHand: 0, bosses: 0 }, seen: [] };
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function sanitizePokerSave(raw) {
  const s = freshPokerSave();
  if (!raw || typeof raw !== "object") return s;
  if (Array.isArray(raw.decks)) for (const id of raw.decks) if (DECK_IDS.includes(id) && !s.decks.includes(id)) s.decks.push(id);
  for (const k of Object.keys(s.stats)) s.stats[k] = Math.max(0, Math.min(BIG, num(raw.stats?.[k])));
  s.stats.runs = Math.floor(s.stats.runs);
  if (Array.isArray(raw.seen)) s.seen = raw.seen.filter((id) => IMPLANT_MAP.has(id));
  s.run = sanitizeRun(raw.run);
  return s;
}

// Une partie sauvegardée qui semble abîmée est abandonnée (on ne plante pas l'arcade pour ça).
function sanitizeRun(r) {
  if (!r || typeof r !== "object") return null;
  try {
    if (!Array.isArray(r.deck) || !r.deck.length || !["select", "play", "cash", "shop", "pack", "won", "over"].includes(r.phase)) return null;
    const ids = new Set(r.deck.map((c) => c.id));
    for (const c of r.deck) {
      if (!(c.r >= 2 && c.r <= 14 && c.s >= 0 && c.s <= 3) || (c.e && !ENH[c.e])) return null;
      if (c.ed && !EDITIONS[c.ed]) delete c.ed;
      if (c.sl && !SEALS[c.sl]) delete c.sl;
    }
    for (const key of ["draw", "hand", "pile"]) if (!Array.isArray(r[key]) || r[key].some((id) => !ids.has(id))) return null;
    r.jokers = (Array.isArray(r.jokers) ? r.jokers : []).filter((j) => j && IMPLANT_MAP.has(j.id));
    for (const j of r.jokers) if (j.ed && !EDITIONS[j.ed]) delete j.ed;
    // anciennes sauvegardes : les consommables étaient de simples identifiants
    r.cons = (Array.isArray(r.cons) ? r.cons : []).map((c) => (typeof c === "string" ? { id: c } : c)).filter((c) => c && consById(c.id));
    r.levels = r.levels && typeof r.levels === "object" ? r.levels : {};
    r.played = r.played && typeof r.played === "object" ? r.played : {};
    r.handX = r.handX && typeof r.handX === "object" ? r.handX : {};
    r.money = Math.floor(num(r.money));
    r.seed = num(r.seed, 1) >>> 0;
    r.soldLog = Array.isArray(r.soldLog) ? r.soldLog.filter((id) => IMPLANT_MAP.has(id)) : [];
    if (!bossById(r.boss)) r.boss = BOSSES[0].id;
    if (r.phase === "pack" && !r.pack) r.phase = "shop";
    if (r.shop && !Array.isArray(r.shop.packs)) r.shop.packs = [];
    if (r.shop && !Array.isArray(r.shop.cards)) r.shop.cards = r.shop.card ? [r.shop.card] : [];
    if (r.shop) delete r.shop.card;
    r.vouchers = Array.isArray(r.vouchers) ? r.vouchers.filter((id) => VOUCHER_MAP.has(id)) : [];
    r.vStock = Array.isArray(r.vStock) ? r.vStock.filter((v) => v && VOUCHER_MAP.has(v.id)) : null;
    if (!r.vStock) { r.vStock = []; restockVouchers(r); }
    return r;
  } catch {
    return null;
  }
}

/* =====================================================================
   Partie
===================================================================== */

export const currentBoss = (run) => bossById(run.boss);
// Le boss est-il actif ? (Chicot, Citrouille sculptée et Bonbon stick le neutralisent.)
export const bossActive = (run) => run.blind === 2 && !run.bossOff && !(run.bossDelay > 0);
const activeBoss = (run) => (bossActive(run) ? currentBoss(run) : null);

export const handSizeOf = (run) => Math.max(1, 8 + passive(run, "handSize") + (run.handBonus || 0) + (run.roundHand || 0) + (activeBoss(run)?.handSize || 0));
export const targetOf = (run, blind = run.blind) => {
  const boss = blind === 2 ? currentBoss(run) : null;
  let t = anteBase(run.ante) * BLINDS[blind].mult * (boss?.target ?? 1);
  if (blind === 2) for (const j of run.jokers) if (j.id === "cr_fleshpanopticon" && !j.off) t *= E.p(j, "a");
  return Math.floor(clamp(t));
};

function rollBoss(run) {
  if (run.ante % FINAL_ANTE === 0) return pick(run, FINAL_BOSSES).id;
  const pool = BOSSES.filter((b) => !run.seenBosses.includes(b.id));
  const b = pick(run, pool.length ? pool : BOSSES);
  run.seenBosses.push(b.id);
  return b.id;
}
// Copies / Imprimante / Machine à cloner : les Badges doubles sont plus fréquents (×2, ×3, ×4).
const rollTag = (run) => {
  const pool = TAGS.filter((t) => !t.hidden);
  const w = (t) => (t.id === "double" ? 1 + vTier(run, "c_copies", "c_printer", "c_clone") : 1);
  let r = rand(run) * pool.reduce((a, t) => a + w(t), 0);
  for (const t of pool) { r -= w(t); if (r < 0) return t.id; }
  return pool[0].id;
};

export function newRun(deckId = "neon", seed = (Math.random() * 2 ** 32) >>> 0) {
  const deckDef = deckById(deckId);
  const run = {
    v: 2, seed: seed >>> 0, deckId: deckDef.id, ante: 1, blind: 0, phase: "select",
    money: 4 + (deckDef.money || 0), deck: [], draw: [], hand: [], pile: [], nextId: 1,
    jokers: [], cons: [], levels: {}, played: {}, roundTypes: [], handX: {},
    hands: 0, discards: 0, score: 0, target: 0, boss: "", seenBosses: [], tags: [], coupon: false, freeRerolls: 0,
    shop: null, pack: null, cash: null, endless: false, last: null, soldLog: [], skips: 0, handsTotal: 0,
    stats: { hands: 0, bestHand: 0, bestType: "", bosses: 0, broken: 0 }
  };
  for (let s = 0; s < 4; s++) {
    for (let r = 2; r <= 14; r++) {
      if (deckDef.id === "abysse" && r <= 5) continue;
      run.deck.push({ id: run.nextId++, r, s, e: deckDef.id === "chrome" && r >= 11 && r <= 13 ? "chrome" : "" });
    }
  }
  if (deckDef.cons) for (const id of deckDef.cons) addCons(run, id, { force: true });
  if (deckDef.implant) addImplant(run, deckDef.implant);
  for (let i = 0; i < (deckDef.codes || 0); i++) addCons(run, randomCons(run, "code"), { force: true });
  run.boss = rollBoss(run);
  run.tags = [rollTag(run), rollTag(run)];
  run.vouchers = [];
  restockVouchers(run);
  return run;
}

function sortHand(run) {
  const by = run.sortBy === "suit"
    ? (a, b) => (isStone(a) - isStone(b)) || a.s - b.s || b.r - a.r
    : (a, b) => (isStone(a) - isStone(b)) || b.r - a.r || a.s - b.s;
  run.hand.sort((x, y) => by(cardById(run, x), cardById(run, y)));
}
export function setSort(run, mode) { run.sortBy = mode === "suit" ? "suit" : "rank"; sortHand(run); }

function drawTo(run, n) {
  while (run.hand.length < n && run.draw.length) run.hand.push(run.draw.pop());
  sortHand(run);
}

// Appelle un crochet sur tous les implants actifs (dans l'ordre, sur une copie : un implant peut en détruire un autre).
function hook(run, name, ...args) {
  let total = 0;
  for (const j of [...run.jokers]) {
    if (j.off || !run.jokers.includes(j)) continue;
    const def = implantById(j.id);
    if (def?.[name]) total += Number(def[name](run, ...args, j)) || 0;
  }
  return total;
}

// Lance la manche choisie (petite, grosse ou boss).
export function startBlind(run) {
  if (run.phase !== "select") return false;
  const deckDef = deckById(run.deckId);
  run.bossOff = false;
  run.bossDelay = 0;
  if (run.blind === 2) {
    if (E.has(run, "v_chicot")) run.bossOff = true;
    else if (run.carved > 0) { run.carved -= 1; run.bossOff = true; }
    const sticks = run.jokers.find((j) => j.id === "cr_candy_sticks" && !j.off);
    if (sticks && !run.bossOff) { run.bossDelay = Math.max(1, Math.round(E.p(sticks, "a"))); killImplant(run, sticks, { force: true }); }
  }
  const boss = run.blind === 2 && !run.bossOff ? currentBoss(run) : null;
  run.hands = boss?.oneHand ? 1 : Math.max(1, 4 + passive(run, "hands") + (deckDef.hands || 0));
  run.discards = boss?.noDiscard ? 0 : Math.max(0, 3 + passive(run, "discards") + (deckDef.discards || 0));
  run.startHands = run.hands;
  run.startDiscards = run.discards;
  run.score = 0;
  run.target = targetOf(run);
  run.roundTypes = [];
  run.roundHand = 0;
  run.discardsUsed = 0;
  run.roundSold = 0;
  run.draw = shuffle(run, run.deck.map((c) => c.id));
  run.hand = [];
  run.pile = [];
  run.last = null;
  run.phase = "play";
  hook(run, "blind");
  drawTo(run, run.effarcire ? run.deck.length : handSizeOf(run));
  run.effarcire = false;
  return true;
}

// Passe la petite ou la grosse mise : on gagne l'étiquette affichée, sans les €$ de la manche.
export function skipBlind(run) {
  if (run.phase !== "select" || run.blind === 2) return null;
  let tag = run.tags[run.blind];
  if (E.has(run, "cr_kittyprinter")) tag = "cat";
  run.skips = (run.skips || 0) + 1;
  hook(run, "skip");
  const result = applyTag(run, tag);
  run.blind += 1;
  return result;
}

// Applique un badge (Energia en crée des copies).
function applyTag(run, tag, copy = false) {
  if (tag === "double" && !copy) {
    const n = 1 + vTier(run, "c_copies", "c_printer", "c_clone");
    run.doubleTag = (run.doubleTag || 0) + n;
    return `Le prochain badge sera copié ${n} fois`;
  }
  let msg = applyTagOnce(run, tag);
  if (!copy && run.doubleTag > 0) {
    const n = Math.min(40, run.doubleTag);
    run.doubleTag = 0;
    for (let i = 0; i < n; i++) applyTagOnce(run, tag);
    msg += ` (×${n + 1})`;
  }
  if (!copy) {
    hook(run, "tagGained", tag);
    for (const j of run.jokers) {
      if (j.id !== "cr_energia" || j.off) continue;
      const n = Math.min(40, Math.round(j.v || E.p(j, "a")));
      for (let i = 0; i < n; i++) applyTagOnce(run, tag);
      j.v = (j.v || E.p(j, "a")) + E.p(j, "b");
    }
  }
  return msg;
}
function applyTagOnce(run, tag) {
  if (tag === "money") { run.money += 8; return "+8 €$"; }
  if (tag === "freeJoker") { run.coupon = true; return "Coupon : premier implant gratuit à la prochaine boutique"; }
  if (tag === "reroll") { run.freeRerolls += 2; return "2 relances gratuites à la prochaine boutique"; }
  if (tag === "level") {
    const hand = pick(run, HANDS.filter((x) => !x.secret));
    levelUp(run, hand.id);
    return `${hand.name} passe au niveau ${run.levels[hand.id]}`;
  }
  if (tag === "rare") { const d = randomImplant(run, 3); return d && addImplant(run, d.id) ? `Implant rare : ${d.name}` : "Plus de place pour l'implant rare"; }
  if (tag === "neg") { run.nextEd = "neg"; return "Le prochain implant de la boutique sera Négatif"; }
  if (tag === "poly") { run.nextEd = "poly"; return "Le prochain implant de la boutique sera Polychrome"; }
  if (tag === "invest") { run.invest = (run.invest || 0) + 15; return "+15 €$ après le prochain boss"; }
  if (tag === "voucher") { const v = rollVoucher(run); if (v) { run.vStock.push(v); return `Bon d'achat en boutique : ${voucherById(v.id).name}`; } run.money += 5; return "+5 €$ (plus aucun bon disponible)"; }
  if (tag === "double") { run.doubleTag = (run.doubleTag || 0) + 1; return "Le prochain badge sera copié"; }
  if (tag === "cat") { run.cat = (run.cat || 0) + 1; return `Badge Chat niveau ${run.cat} : miaou`; }
  if (tag === "doublem") { const d = randomImplant(run, 0, { filter: (x) => x.m }); return d && addImplant(run, d.id) ? `Implant M : ${d.name}` : "Plus de place pour l'implant M"; }
  if (tag === "spectral") {
    if (roomC(run)) { const id = randomCons(run, "spectre"); addCons(run, id); return `Spectre gratuit : ${consById(id).name}`; }
    run.money += 4; return "+4 €$ (plus de place pour un Spectre)";
  }
  if (roomC(run)) { const hk = pick(run, HACKS); addCons(run, hk.id); return `Hack gratuit : ${hk.name}`; }
  run.money += 3;
  return "+3 €$ (plus de place pour un Hack)";
}

/* ---------- Score d'une main ---------- */

// Joue la main sur la partie (la modifie : états des implants, argent, cartes…). L'aperçu l'appelle sur une copie.
// run.hands est déjà décrémenté. Renvoie { type, scoring (ids), chips, mult, total, events, broken, destroyed, money… }.
function score(run, ids) {
  const boss = activeBoss(run);
  const played = ids.map((id) => cardById(run, id)).filter(Boolean);
  let { type, scoring, has } = evaluate(played, { four: hasFour(run), paved: pavedOf(run), run });
  if (run.exploit && played.length) {
    type = run.exploit;
    scoring = played;
    has = { ...has, [type]: true };
    run.exploit = "";
  }
  if (E.has(run, "v_splash")) scoring = [...played];
  run.played[type] = (run.played[type] || 0) + 1;
  run.handsTotal = (run.handsTotal || 0) + 1;
  const base = handBase(run, type);
  const events = [];
  let chips = boss?.halve ? Math.floor(base.chips / 2) : base.chips;
  let mult = boss?.halve ? Math.max(1, Math.floor(base.mult / 2)) : base.mult;
  let money = 0;
  let where = null;
  const ev = (e) => { if (events.length < 600) events.push({ ...where, ...e, chips, mult }); };
  const heldCards = run.hand.filter((id) => !ids.includes(id)).map((id) => cardById(run, id)).filter(Boolean);
  const hx = handById(type);
  const x = {
    run, E, type, has, played, scoring, held: heldCards, boss,
    last: run.hands === 0 || E.has(run, "cr_panopticon"),
    first: run.roundTypes.length === 0 || E.has(run, "cr_maze"),
    destroy: new Set(), kill: [], cardTrig: 0, jTrig: 0, up: false, jk: -1,
    get chips() { return chips; }, set chips(v) { chips = clamp(v); },
    get mult() { return mult; }, set mult(v) { mult = clamp(v); },
    addChips(n) { if (!n) return; if (x.up) { x.up = false; x.xChips(n); x.up = true; return; } chips = clamp(chips + n); ev({ text: `${n >= 0 ? "+" : ""}${fmtNum(n)}`, kind: "chips" }); },
    addMult(n) { if (!n) return; mult = clamp(mult + n); ev({ text: `${n >= 0 ? "+" : ""}${fmtNum(n)} multi`, kind: "mult" }); },
    xMult(n) {
      if (n === 1) return;
      mult = clamp(mult * n); ev({ text: `×${fmtNum(n)} multi`, kind: "xmult" });
      for (const j of run.jokers) if (j.id === "cr_exponentia" && !j.off) grow(run, j, E.p(j, "b"), "v", 1);
    },
    xChips(n) { if (n === 1) return; if (x.up) return x.eChips(n); chips = clamp(chips * n); ev({ text: `×${fmtNum(n)} jetons`, kind: "xchips" }); },
    eMult(n) { if (n === 1) return; mult = clamp(Math.sign(mult) * Math.abs(mult) ** n); ev({ text: `^${fmtNum(n)} multi`, kind: "emult" }); },
    eChips(n) { if (n === 1) return; chips = clamp(Math.sign(chips) * Math.abs(chips) ** n); ev({ text: `^${fmtNum(n)} jetons`, kind: "emult" }); },
    addMoney(n) { if (!n) return; money += n; ev({ text: `${n >= 0 ? "+" : ""}${n} €$`, kind: "money" }); },
    info(text) { ev({ text, kind: "info" }); }
  };
  events.push({ kind: "base", chips, mult, text: `${hx.name} niv. ${base.level}` });

  // Cartes désactivées (boss, Masque, Exposé…).
  const dead = new Set();
  const isDead = (c) => (boss?.debuff && boss.debuff(c, run)) || run.jokers.some((j) => !j.off && implantById(j.id)?.debuff?.(run, c, j));
  for (const c of [...played, ...heldCards]) if (isDead(c)) dead.add(c.id);

  // Implant désactivé par le Noyau Corpo (tiré au hasard à chaque main).
  const jammed = boss?.jam && run.jokers.length ? (run.jam ?? -1) : -1;
  // Effet d'un implant : les copieurs (Miroir, Remue-méninges, Vieux modèle) prennent celui d'un autre.
  const effOf = (k, depth = 0) => {
    if (k === jammed || k < 0 || k >= run.jokers.length || depth > 6) return null;
    const j = run.jokers[k];
    if (j.off) return null;
    const def = implantById(j.id);
    if (def.copy) {
      const t = def.copy(run, k);
      if (t === k || t < 0) return null;
      return effOf(t, depth + 1);
    }
    return { def, j, k };
  };
  const effs = (k) => {
    const e = effOf(k);
    if (!e) return [];
    const list = [e];
    const j = run.jokers[k];
    if (j.abs) for (const id of j.abs) { const d = implantById(id); if (d && !d.copy) list.push({ def: d, j, k }); }
    return list;
  };
  const caer = (k) => [k - 1, k + 1].some((i) => run.jokers[i]?.id === "cr_caeruleum" && !run.jokers[i].off && i !== jammed);

  const fail = (boss?.needFive && played.length < 5) || (boss?.noRepeat && run.roundTypes.includes(type));
  const broken = [];
  if (!fail) {
    // 0) avant le score (implants qui grandissent selon la main, cartes transformées…)
    for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.before) { where = { joker: k }; x.jk = k; e.def.before(x, e.j); }
    x.jk = -1;
    // 1) cartes comptées, de gauche à droite
    const cardOnce = (c) => {
      x.addChips(cardChips(run, c));
      if (c.e === "neon") x.addChips(30);
      if (c.e === "chrome") x.addMult(4);
      if (c.e === "verre") x.xMult(2);
      if (c.e === "chance" || (c.e === "echo" && E.has(run, "cr_cat_owl"))) {
        let hit = false;
        if (chance(run, 1, 5)) { x.addMult(20); hit = true; }
        if (chance(run, 1, 15)) { x.addMoney(20); hit = true; }
        if (hit) for (const j of run.jokers) if (!j.off) implantById(j.id)?.lucky?.(x, c, j);
      }
      if (c.ed === "foil") x.addChips(50);
      if (c.ed === "holo") x.addMult(10);
      if (c.ed === "poly") x.xMult(1.5);
      if (c.ed === "astral") x.eMult(1.1);
      if (c.sl === "or") x.addMoney(3);
      for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.card) { where = { card: c.id, joker: k }; x.jk = k; x.up = caer(k); e.def.card(x, c, e.j); x.up = false; }
      x.jk = -1;
      x.cardTrig += 1;
    };
    for (const c of [...scoring]) {
      if (dead.has(c.id)) { where = { card: c.id }; ev({ text: "désactivée", kind: "dead" }); continue; }
      let triggers = 1;
      if (c.sl === "rouge") triggers += 1;
      if ((c.e === "echo" || (c.e === "chance" && E.has(run, "cr_cat_owl"))) && chance(run, 1, 2)) triggers += 2;
      for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.retrig) triggers += Number(e.def.retrig(x, c, e.j)) || 0;
      triggers = Math.min(41, triggers);
      for (let t = 0; t < triggers; t++) {
        where = { card: c.id };
        if (t > 0) { ev({ text: "Encore !", kind: "info" }); for (const j of run.jokers) if (!j.off) implantById(j.id)?.retriggered?.(x, c, j); }
        cardOnce(c);
      }
      if (c.e === "verre" && chance(run, 1, 4)) broken.push(c.id);
    }
    // 2) cartes gardées en main
    for (const c of heldCards) {
      if (dead.has(c.id)) continue;
      let triggers = 1 + (c.sl === "rouge" ? 1 : 0);
      for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.heldRetrig) triggers += Number(e.def.heldRetrig(x, c, e.j)) || 0;
      triggers = Math.min(41, triggers);
      for (let t = 0; t < triggers; t++) {
        where = { held: c.id };
        if (c.e === "acier") x.xMult(1.5 + (run.steelBonus || 0));
        for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.held) { where = { held: c.id, joker: k }; x.jk = k; e.def.held(x, c, e.j); }
        x.jk = -1;
      }
    }
    // 3) implants, de gauche à droite (éditions, effet principal, effets « sur chaque implant »)
    const jTrig = run.jokers.map(() => 1);
    for (let k = 0; k < run.jokers.length; k++) {
      const jj = run.jokers[k];
      if (jj.off || k === jammed) continue;
      const def = implantById(jj.id);
      if (def.jRetrig) for (let t = 0; t < run.jokers.length; t++) jTrig[t] += Number(def.jRetrig(run, t, k, jj, x)) || 0;
    }
    // Appariement / Réparateur / Pairamount Plus : redéclenchent les implants M (et les Duo)
    let mRet = 0;
    if (hasV(run, "c_pairamount")) {
      const byR = {};
      for (const c of played) { const r0 = rk(run, c); if (r0) byR[r0] = (byR[r0] || 0) + 1; }
      mRet = Object.values(byR).reduce((a, n) => a + Math.floor(n / 2), 0);
    } else if (hasV(run, "c_repair")) mRet = has.pair ? 1 : 0;
    else if (hasV(run, "c_pairing")) mRet = type === "pair" ? 1 : 0;
    if (mRet) run.jokers.forEach((jj, t) => { if (E.isM(jj)) jTrig[t] += mRet; });
    for (let k = 0; k < run.jokers.length; k++) {
      const jj = run.jokers[k];
      if (!jj || jj.off || k === jammed) continue;
      const def = implantById(jj.id);
      const n = Math.min(41, Math.max(1, jTrig[k] || 1));
      for (let t = 0; t < n; t++) {
        where = { joker: k };
        x.jk = k;
        if (t > 0) ev({ text: "Encore !", kind: "info" });
        if (jj.ed === "foil") x.addChips(50);
        if (jj.ed === "holo") x.addMult(10);
        x.up = caer(k);
        for (const e of effs(k)) if (e.def.main) { where = { joker: k }; e.def.main(x, e.j); }
        x.up = false;
        for (let o = 0; o < run.jokers.length; o++) {
          const oj = run.jokers[o];
          if (o === k || oj.off || o === jammed) continue;
          const od = implantById(oj.id);
          if (od.other) { where = { joker: o }; od.other(x, jj, oj, def); }
        }
        if (jj.ed === "poly") x.xMult(1.5);
        if (jj.ed === "astral") x.eMult(1.1);
        x.jTrig += 1;
      }
    }
    x.jk = -1;
    // Observatoire : chaque Patch de cette main gardé en consommable donne ×1,5 multi
    if (hasV(run, "v_observatory")) for (const c of run.cons) if (c.id === `p_${type}`) { where = null; x.xMult(1.5); }
    // 4) après le score : implants qui grandissent, cartes détruites…
    for (let k = 0; k < run.jokers.length; k++) for (const e of effs(k)) if (e.def.after) { where = { joker: k }; x.jk = k; e.def.after(x, e.j); }
    x.jk = -1;
  } else {
    where = null;
    ev({ text: boss.needFive ? "Il faut jouer 5 cartes !" : "Main déjà jouée !", kind: "dead" });
  }
  for (const j of x.kill) killImplant(run, j, { force: true });
  const total = fail ? 0 : Math.max(0, Math.floor(clamp(chips * mult)));
  const destroyed = [...new Set([...broken, ...x.destroy])];
  return { type, scoring: scoring.map((c) => c.id), chips, mult, total, events, broken, destroyed, money, dead: [...dead], jammed, failed: !!fail };
}

// Aperçu d'une main : on la joue sur une copie de la partie (rien n'est modifié).
export function scoreHand(run, ids) {
  const copy = structuredClone(run);
  copy.hands = Math.max(0, copy.hands - 1);
  return score(copy, ids);
}

// Joue les cartes sélectionnées. Renvoie le résultat (et run.phase passe à "cash" ou "over" si la manche se termine).
export function playHand(run, ids) {
  if (run.phase !== "play" || run.hands <= 0) return null;
  ids = ids.filter((id) => run.hand.includes(id)).slice(0, selLimit(run));
  if (!ids.length && !canPlayNone(run)) return null;
  const boss = activeBoss(run);
  if (boss?.jam && run.jokers.length) run.jam = Math.floor(rand(run) * run.jokers.length); else run.jam = -1;
  if (boss?.tax) run.money -= boss.tax * ids.length;
  run.hands -= 1;
  const res = score(run, ids);
  if (run.bossDelay > 0) run.bossDelay -= 1;
  run.score = clamp(run.score + res.total);
  run.money += res.money;
  run.roundTypes.push(res.type);
  run.stats.hands += 1;
  if (res.total > run.stats.bestHand) { run.stats.bestHand = res.total; run.stats.bestType = res.type; }

  // cartes jouées → défausse ; cartes détruites (verre brisé, Pyromane…) → retirées du deck
  run.hand = run.hand.filter((id) => !ids.includes(id));
  if (res.broken.length) {
    run.stats.broken += res.broken.length;
    for (const j of run.jokers) if (j.id === "cristal") j.v = (j.v || 0) + res.broken.length;
  }
  const gone = new Set(res.destroyed);
  run.pile.push(...ids.filter((id) => !gone.has(id)));
  if (gone.size) destroyCards(run, [...gone]);
  run.last = { type: res.type, total: res.total };
  if (hasV(run, "c_scope") && res.type !== "none") addCons(run, `p_${res.type}`);
  checkEnd(run, res);
  return res;
}

// Fin de main : manche gagnée, perdue (Bouée, Citrouille) ou on repioche.
function checkEnd(run, res = {}) {
  if (run.score >= run.target) {
    winRound(run);
  } else if (run.hands <= 0) {
    const buoy = run.jokers.findIndex((j) => j.id === "bouee" && !j.off);
    const pumpkin = run.jokers.find((j) => j.id === "cr_pumpkin" && !j.off);
    if (buoy >= 0 && run.score >= run.target * 0.25) {
      run.jokers.splice(buoy, 1);
      res.saved = true;
      winRound(run, true);
    } else if (pumpkin && run.score >= run.target * 0.5) {
      killImplant(run, pumpkin, { force: true });
      res.saved = true;
      winRound(run, true);
    } else {
      run.phase = "over";
    }
  } else {
    drawTo(run, handSizeOf(run));
  }
}

export function discard(run, ids) {
  if (run.phase !== "play" || run.discards <= 0) return false;
  ids = ids.filter((id) => run.hand.includes(id)).slice(0, selLimit(run));
  if (!ids.length) return false;
  run.discards -= 1;
  run.discardsUsed = (run.discardsUsed || 0) + 1;
  const cards = ids.map((id) => cardById(run, id));
  run.hand = run.hand.filter((id) => !ids.includes(id));
  run.pile.push(...ids);
  for (const c of cards) if (c.sl === "violet") addCons(run, pick(run, HACKS).id);
  for (const j of run.jokers) if (j.id === "ferrailleur" && !j.off) j.v = (j.v || 0) + 3 * ids.length;
  hook(run, "discard", cards);
  drawTo(run, handSizeOf(run));
  return true;
}

// Manche gagnée : calcul des gains (encaissés par collect()).
function winRound(run, saved = false) {
  const lines = [];
  const blind = BLINDS[run.blind];
  lines.push({ label: `${blind.name} battue`, n: blind.reward });
  if (run.hands > 0) lines.push({ label: `Mains restantes (${run.hands})`, n: run.hands });
  const cap = interestCap(run);
  let interest = clamp(Math.min(cap, Math.floor(Math.max(0, run.money) / 5)));
  if (run.payload) { interest *= 3; run.payload = false; }
  if (interest) lines.push({ label: `Intérêts (1 €$ par tranche de 5${cap < BIG ? `, ${cap} max` : ""})`, n: interest });
  const heldCards = run.hand.map((id) => cardById(run, id)).filter(Boolean);
  const gold = heldCards.filter((c) => c.e === "or").length;
  if (gold) lines.push({ label: `Cartes en or en main (${gold})`, n: 3 * gold });
  for (const c of heldCards) if (c.sl === "bleu" && run.last) addCons(run, `p_${run.last.type}`);
  const lost = [];
  const names = new Map(run.jokers.map((j) => [j, implantById(j.id).name]));
  for (const j of [...run.jokers]) {
    if (!run.jokers.includes(j)) continue;
    const def = implantById(j.id);
    // autocollants
    if (j.st?.r) { lines.push({ label: `Location : ${def.name}`, n: -3 }); for (const o of run.jokers) if (o.id === "cr_poor_joker" && !o.off) grow(run, o, E.p(o, "a")); }
    if (j.st?.p && !j.off) {
      j.pr = (j.pr ?? 5) - 1;
      if (j.pr <= 0) { j.off = true; for (const o of run.jokers) if (o.id === "cr_fading_joker" && !o.off) grow(run, o, E.p(o, "a"), "v", 1); }
    }
    if (j.st?.b && chance(run, 1, 10)) { killImplant(run, j, { force: true }); continue; }
    if (j.off) continue;
    if (def.endRound) {
      const n = def.endRound(run, j);
      if (n) lines.push({ label: def.name, n: Math.round(n) });
    }
  }
  for (const [j, name] of names) if (!run.jokers.includes(j)) lost.push(name);
  if (run.blind === 2) {
    run.stats.bosses += 1;
    for (const j of run.jokers) if (j.id === "veteran" && !j.off) j.v = (j.v || 0) + 1;
    if (run.invest) { lines.push({ label: "Investissement", n: run.invest }); run.invest = 0; }
    hook(run, "bossBeaten");
    for (const [j, name] of names) if (!run.jokers.includes(j) && !lost.includes(name)) lost.push(name);
  }
  run.roundHand = 0;
  run.cash = { lines, total: lines.reduce((a, l) => a + l.n, 0), lost, saved };
  run.phase = "cash";
}

// Encaisse les gains, puis boutique (ou victoire finale après le boss de la mise 8).
export function collect(run) {
  if (run.phase !== "cash") return false;
  run.money += run.cash.total;
  const wasBoss = run.blind === 2;
  const finalWin = wasBoss && run.ante === FINAL_ANTE && !run.endless;
  run.cash = null;
  run.hand = [];
  if (wasBoss) {
    run.ante += 1;
    run.blind = 0;
    run.boss = rollBoss(run);
    run.tags = [rollTag(run), rollTag(run)];
    run.bossRerolled = false;
    restockVouchers(run);
    hook(run, "anteUp");
  } else {
    run.blind += 1;
  }
  if (finalWin) { run.phase = "won"; run.wonOnce = true; return true; }
  openShop(run);
  return true;
}

export function continueEndless(run) {
  if (run.phase !== "won") return false;
  run.endless = true;
  openShop(run);
  return true;
}

/* ---------- Boutique ---------- */

// Carte de crédit : on peut s'endetter jusqu'à -20 €$.
export const debtLimit = (run) => (E.has(run, "v_credit") ? 20 : 0);
export const canAfford = (run, n) => run.money + debtLimit(run) >= n;

function rollRarity(run) {
  const roll = rand(run);
  if (roll < 0.03) return 7;                 // bonbons (Cryptid)
  if (roll < 0.62) return 1;
  if (roll < 0.87) return 2;
  if (roll < 0.975) return 3;
  return 5;                                  // épiques (Cryptid)
}
// Affûtage / Éclat : Brillant, Holo et Polychrome 2× / 4× plus fréquents. Curation : toujours une édition.
function rollEdition(run, { shop = false } = {}) {
  const f = hasV(run, "v_glowup") ? 4 : hasV(run, "v_hone") ? 2 : 1;
  const r = rand(run);
  let ed = "";
  if (r < 0.006) ed = "neg";
  else if (r < 0.006 + 0.012 * f) ed = "poly";
  else if (r < 0.006 + 0.042 * f) ed = "holo";
  else if (r < 0.006 + 0.082 * f) ed = "foil";
  if (!ed && shop && hasV(run, "c_curate")) ed = pick(run, ["foil", "foil", "holo", "poly"]);
  return ed;
}
function rollStickers(run, def) {
  if (run.ante < 4 || def.rarity >= 7 || rand(run) > 0.15) return null;
  const r = rand(run);
  return r < 0.3 ? { e: 1 } : r < 0.6 ? { p: 1 } : { r: 1 };
}
export function implantPrice(def, ed, st) {
  if (st?.r) return 1;
  return Math.max(0, def.price + (ed ? EDITIONS[ed].price : 0));
}

function rollItem(run, taken) {
  // poids : implants 55, Patchs 20, Hacks 20, Codes 5 (×2/×4/×6 avec les Marchands, Magnats, Acclimateurs ; Codes ×3)
  const f = (a, b, c) => (hasV(run, c) ? 6 : hasV(run, b) ? 4 : hasV(run, a) ? 2 : 1);
  const wI = 55;
  const wP = 20 * f("v_planet1", "v_planet2", "c_planet3");
  const wH = 20 * f("v_tarot1", "v_tarot2", "c_tarot3");
  const wC = 5 * (hasV(run, "c_cmd") ? 3 : 1);
  const tot = wI + wP + wH + wC;
  const roll = rand(run);
  if (roll < wI / tot) {
    const imp = randomImplant(run, rollRarity(run), { exclude: taken });
    if (imp) {
      taken.push(imp.id);
      let ed = rollEdition(run, { shop: true });
      if (run.nextEd) { ed = run.nextEd; run.nextEd = ""; }
      const st = rollStickers(run, imp);
      return { kind: "implant", id: imp.id, ed, st, price: implantPrice(imp, ed, st) };
    }
  }
  if (roll < (wI + wP) / tot || roll < wI / tot) {
    // Patchs : on favorise un peu les mains les plus jouées
    const favs = Object.entries(run.played).filter(([k]) => k !== "none").sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const hand = favs.length && rand(run) < 0.4 ? favs[0] : randomCons(run, "patch").slice(2);
    return { kind: "patch", id: `p_${hand}`, price: 3 };
  }
  if (roll < (wI + wP + wH) / tot) return { kind: "hack", id: randomCons(run, "hack"), price: 3 };
  return { kind: "code", id: randomCons(run, "code"), price: 4 };
}

export const PACKS = {
  hack: { name: "Paquet Arcane", text: "Choisis {p} Hack parmi {n}", icon: "✧" },
  celeste: { name: "Paquet Céleste", text: "Choisis {p} Patch parmi {n}", icon: "⬆" },
  standard: { name: "Paquet Standard", text: "Ajoute {p} carte parmi {n} à ton deck", icon: "▦" },
  fixer: { name: "Paquet Fixer", text: "Choisis {p} implant parmi {n}", icon: "◆" },
  spectre: { name: "Paquet Spectral", text: "Choisis {p} Spectre parmi {n}", icon: "👻" },
  code: { name: "Paquet Code", text: "Choisis {p} Code parmi {n}", icon: "</>" }
};
export const packText = (p) => PACKS[p.kind].text.replace("{p}", p.picks).replace("{n}", p.size);
function rollPack(run) {
  const r = rand(run) * 100;
  const kind = r < 30 ? "hack" : r < 60 ? "celeste" : r < 80 ? "standard" : r < 90 ? "fixer" : r < 96 ? "spectre" : "code";
  const mega = rand(run) < 0.2;
  const small = kind === "fixer" || kind === "spectre" || kind === "code";
  const size = mega ? 5 : small ? 2 : 3;
  return { kind, size, picks: mega ? 2 : 1, price: (mega ? 8 : 4) + (kind === "fixer" ? 1 : 0), mega };
}

function openShop(run) {
  run.phase = "shop";
  run.shop = { items: [], packs: [], reroll: 5 };
  fillShop(run);
  const nPacks = 2 + passive(run, "packs");
  run.shop.packs = Array.from({ length: Math.min(6, nPacks) }, () => rollPack(run));
  if (run.coupon) {
    const first = run.shop.items.find((it) => it.kind === "implant");
    if (first) { first.price = 0; run.coupon = false; }
  }
  if (run.stored?.length) { run.shop.items.push(...run.stored.map((it) => ({ ...it, sold: false }))); run.stored = []; }
}

function fillShop(run) {
  const taken = [];
  const n = Math.min(8, 3 + passive(run, "shopSlots"));
  run.shop.items = Array.from({ length: n }, () => rollItem(run, taken));
  run.shop.cards = Array.from({ length: shopCardCount(run) }, () => rollShopCard(run));
}
// Tour de magie : +1 carte en vente. Illusion : cartes toujours améliorées, souvent avec édition ou sceau.
const shopCardCount = (run) => 1 + (hasV(run, "v_magic") ? 1 : 0);
function rollShopCard(run) {
  const ill = hasV(run, "v_illusion");
  const c = randomPlayingCard(run, ill ? { enh: 1, ed: 0.3, sl: 0.3 } : { enh: 0.75, ed: 0.12, sl: 0.12 });
  if (!c.ed && hasV(run, "c_curate")) c.ed = pick(run, ["foil", "holo", "poly"]);
  c.price = 2 + (c.e ? (c.e === "verre" || c.e === "acier" ? 3 : 2) : 0) + (c.ed ? 2 : 0) + (c.sl ? 2 : 0);
  c.sold = false;
  return c;
}

function randomPlayingCard(run, { enh = 0.4, ed = 0.1, sl = 0.15 } = {}) {
  const c = { r: rint(run, 2, 14), s: rint(run, 0, 3), e: "" };
  if (rand(run) < enh) c.e = pick(run, ENH_IDS);
  if (rand(run) < ed) c.ed = pick(run, ["foil", "foil", "holo", "holo", "poly"]);
  if (rand(run) < sl) c.sl = pick(run, Object.keys(SEALS));
  return c;
}

export function rerollCost(run) {
  if (E.has(run, "cr_crustulum")) return 0;
  if (run.candyRerolls > 0) return 1;
  if (hasV(run, "c_rerollx")) return 2;
  return Math.max(0, run.shop.reroll - 2 * vTier(run, "v_reroll1", "v_reroll2"));
}
export function reroll(run) {
  if (run.phase !== "shop") return false;
  if (run.freeRerolls > 0) run.freeRerolls -= 1;
  else {
    const cost = rerollCost(run);
    if (!canAfford(run, cost)) return false;
    spend(run, cost);
    if (cost === 1 && run.candyRerolls > 0) run.candyRerolls -= 1;
    else if (!hasV(run, "c_rerollx")) run.shop.reroll += 1;
  }
  const stored = run.shop.items.filter((it) => it.keep);
  fillShop(run);
  run.shop.items.push(...stored);
  hook(run, "reroll");
  return true;
}

// Dépenser de l'argent (Redeo compte ce qui est dépensé).
function spend(run, n) {
  run.money -= n;
  if (n > 0) { run.spent = (run.spent || 0) + n; hook(run, "spent", n); }
}

// Achète l'objet n° index de la boutique ("card" pour la carte, "pack:i" pour un paquet). Renvoie un message d'erreur ou null.
export function buy(run, index) {
  if (run.phase !== "shop") return "La boutique est fermée.";
  if (index === "card") index = "card:0";
  if (typeof index === "string" && index.startsWith("card:")) {
    const c = run.shop.cards[Number(index.slice(5))];
    if (!c || c.sold) return "Déjà vendue.";
    const price = shopCost(run, c.price);
    if (!canAfford(run, price)) return "Pas assez d'€$.";
    spend(run, price);
    c.sold = true;
    if (monopolyEats(run)) return "Le Billet de Monopoly a détruit ton achat !";
    addCard(run, c);
    hook(run, "bought", { kind: "card" });
    return null;
  }
  if (typeof index === "string" && index.startsWith("pack:")) return buyPack(run, Number(index.slice(5)));
  const it = run.shop.items[index];
  if (!it || it.sold) return "Déjà vendu.";
  const price = shopCost(run, it.price);
  if (!canAfford(run, price)) return "Pas assez d'€$.";
  if (it.kind === "implant") {
    const def = implantById(it.id);
    if (it.ed !== "neg" && !def.free && !roomJ(run)) return "Plus d'emplacement d'implant (revends-en un).";
  } else if (!roomC(run)) return "Plus de place pour un consommable (utilise-en un).";
  spend(run, price);
  it.sold = true;
  if (monopolyEats(run)) return "Le Billet de Monopoly a détruit ton achat !";
  if (it.kind === "implant") addImplant(run, it.id, { ed: it.ed, st: it.st });
  else addCons(run, it.id);
  hook(run, "bought", it);
  return null;
}
function monopolyEats(run) {
  const mm = run.jokers.find((j) => j.id === "cr_monopoly_money" && !j.off);
  return !!mm && chance(run, 1, 4);
}

// Buttercup (Potimarron) : garde un objet de la boutique pour la prochaine.
export function storeItem(run, index) {
  const bc = run.jokers.find((j) => j.id === "cr_buttercup" && !j.off);
  const it = run.shop?.items[index];
  if (!bc || !it || it.sold || (bc.store || []).length >= 1) return false;
  bc.store = [{ ...it }];
  it.sold = true;
  return true;
}

function buyPack(run, i) {
  const p = run.shop.packs[i];
  if (!p || p.sold) return "Déjà acheté.";
  const price = shopCost(run, p.price);
  if (!canAfford(run, price)) return "Pas assez d'€$.";
  spend(run, price);
  p.sold = true;
  openPack(run, p);
  return null;
}

function openPack(run, p) {
  const opts = [];
  const taken = [];
  for (let i = 0; i < p.size; i++) {
    if (p.kind === "celeste") {
      if (i === 0 && hasV(run, "v_telescope") && Object.keys(run.played).length) opts.push({ kind: "patch", id: `p_${mostPlayed(run)}` });
      else if (hasV(run, "c_uplink") && rand(run) < 0.2) opts.push({ kind: "code", id: randomCons(run, "code") });
      else opts.push({ kind: "patch", id: randomCons(run, "patch") });
    } else if (p.kind === "hack") {
      if (rand(run) < 0.003) opts.push({ kind: "spectre", id: "s_ame" });
      else if (hasV(run, "v_omen") && rand(run) < 0.2) opts.push({ kind: "spectre", id: randomCons(run, "spectre") });
      else opts.push({ kind: "hack", id: randomCons(run, "hack") });
    }
    else if (p.kind === "spectre") {
      const r = rand(run);
      opts.push({ kind: "spectre", id: r < 0.006 ? "s_ame" : r < 0.012 ? "s_trounoir" : r < 0.016 ? "s_passerelle" : randomCons(run, "spectre") });
    } else if (p.kind === "code") opts.push({ kind: "code", id: randomCons(run, "code") });
    else if (p.kind === "standard") opts.push({ kind: "card", card: randomPlayingCard(run) });
    else {
      const imp = randomImplant(run, rollRarity(run), { exclude: taken });
      if (imp) { taken.push(imp.id); opts.push({ kind: "implant", id: imp.id, ed: rollEdition(run) }); }
    }
  }
  run.pack = { kind: p.kind, opts, picks: p.picks, size: p.size };
  run.phase = "pack";
  run.hand = [];
  if (p.kind === "hack" || p.kind === "spectre" || p.kind === "code") {
    run.draw = shuffle(run, run.deck.map((c) => c.id));
    drawTo(run, handSizeOf(run));
  }
  hook(run, "packOpened", p);
}

// Choisit l'option i du paquet ouvert (selected : cartes sélectionnées pour un Hack ou un Spectre). Renvoie un message.
export function choosePack(run, i, selected = []) {
  if (run.phase !== "pack") return { err: "Aucun paquet ouvert." };
  const o = run.pack.opts[i];
  if (!o || o.taken) return { err: "Déjà pris." };
  let msg = "";
  if (o.kind === "implant") {
    if (!addImplant(run, o.id, { ed: o.ed })) return { err: "Plus d'emplacement d'implant." };
    msg = `${implantById(o.id).name} obtenu`;
  } else if (o.kind === "card") {
    addCard(run, o.card);
    msg = `${cardName(o.card)} ajoutée au deck`;
  } else {
    if (!canUse(run, o.id, selected)) return { err: needText(consById(o.id)) || "Impossible pour l'instant." };
    msg = useDef(run, o.id, selected);
  }
  o.taken = true;
  run.pack.picks -= 1;
  if (run.pack.picks <= 0 || run.pack.opts.every((x) => x.taken)) closePack(run);
  return { msg };
}
export function skipPack(run) {
  if (run.phase !== "pack") return false;
  hook(run, "packSkipped");
  closePack(run);
  return true;
}
function closePack(run) {
  run.pack = null;
  run.hand = [];
  run.draw = [];
  run.phase = "shop";
}

// Vend un implant (Éternel : impossible). Renvoie l'argent gagné (ou -1).
export function sellImplant(run, k) {
  const j = run.jokers[k];
  if (!j || run.phase === "over" || run.phase === "won") return -1;
  if (j.st?.e) return -1;
  const def = implantById(j.id);
  const n = sellPrice(j);
  run.jokers.splice(k, 1);
  run.money += n;
  run.soldLog.push(j.id);
  run.roundSold = (run.roundSold || 0) + 1;
  if (!j.off && def.sell) def.sell(run, j, k);
  for (const o of [...run.jokers]) if (!o.off && run.jokers.includes(o)) implantById(o.id)?.sold?.(run, j, o, n);
  if (run.phase === "play" && run.score >= run.target) winRound(run);
  return n;
}

export function moveImplant(run, k, dir) {
  const to = k + dir;
  if (to < 0 || to >= run.jokers.length) return false;
  [run.jokers[k], run.jokers[to]] = [run.jokers[to], run.jokers[k]];
  return true;
}

export const consSellPrice = (c) => Math.max(1, Math.floor((consById(c.id)?.price || 2) / 2) * (c.sm || 1));
export function sellCons(run, k) {
  const c = run.cons[k];
  if (!c) return 0;
  const n = consSellPrice(c);
  run.cons.splice(k, 1);
  run.money += n;
  for (const o of [...run.jokers]) if (!o.off) implantById(o.id)?.consSold?.(run, c, o, n);
  return n;
}

export function leaveShop(run) {
  if (run.phase !== "shop") return false;
  hook(run, "shopEnd");
  run.shop = null;
  run.phase = "select";
  return true;
}

/* ---------- Consommables ---------- */

export function needText(def) {
  if (!def || def.kind === "patch") return "";
  if (def.sel && def.sel[0] > 0) return `Sélectionne ${def.sel[0] === def.sel[1] ? def.sel[0] : `${def.sel[0]} à ${def.sel[1]}`} carte${def.sel[1] > 1 ? "s" : ""} de ta main`;
  if (def.needHand) return "S'utilise avec une main (manche ou paquet)";
  if (def.play) return "S'utilise pendant une manche";
  if (def.shop) return "S'utilise dans la boutique";
  return "";
}

export function canUse(run, consId, selected = []) {
  const def = consById(consId);
  if (!def) return false;
  if (def.kind === "patch") return true;
  const handPhase = (run.phase === "play" || run.phase === "pack") && run.hand.length > 0;
  if (def.sel && def.sel[0] > 0) return handPhase && selected.length >= def.sel[0] && selected.length <= def.sel[1];
  if (def.needHand) return handPhase;
  if (def.play) return run.phase === "play" && !(def.id === "k_semicolon" && run.blind === 2);
  if (def.shop) return run.phase === "shop";
  if (def.id === "h_contrebande" || def.id === "s_spectre" || def.id === "s_ame") return roomJ(run);
  if (def.id === "h_fou") return !!run.lastCons && run.lastCons !== "h_fou";
  if (def.id === "k_commit") return run.jokers.some((j) => !j.st?.e);
  if (def.id === "k_ctrlv") return run.cons.length > 1 || run.phase === "pack";
  if (def.id === "s_ecto" || def.id === "s_hex") return run.jokers.some((j) => !j.ed);
  if (def.id === "s_ankh") return run.jokers.length > 0;
  return true;
}

export function useCons(run, k, selected = []) {
  const c = run.cons[k];
  if (!c || !canUse(run, c.id, selected)) return null;
  if (c.u > 1) c.u -= 1;             // Code à plusieurs utilisations : il reste
  else run.cons.splice(k, 1);
  return useDef(run, c.id, selected);
}

const ENHANCED_FACE = () => ["neon", "chrome", "verre", "acier", "or", "joker", "chance", "echo"];
function useDef(run, id, selected = []) {
  const def = consById(id);
  const cards = selected.map((cid) => cardById(run, cid)).filter(Boolean);
  let msg = def.name;
  const say = (m) => { msg = m; };
  const randomHand = (n) => shuffle(run, [...run.hand]).slice(0, n);
  switch (id) {
    case "h_fou": { const last = run.lastCons; if (addCons(run, last, { force: true })) say(`Copie : ${consById(last).name}`); break; }
    case "h_magicien": case "h_chrome": case "h_neon": case "h_amoureux": case "h_acier": case "h_verre": case "h_or": case "h_tour": case "h_eclipse": {
      const e = { h_magicien: "chance", h_chrome: "chrome", h_neon: "neon", h_amoureux: "joker", h_acier: "acier", h_verre: "verre", h_or: "or", h_tour: "pierre", h_eclipse: "echo" }[id];
      for (const c of cards) c.e = e;
      say(`${cards.length} carte${cards.length > 1 ? "s" : ""} en ${ENH[e].name}`);
      break;
    }
    case "h_pretresse": { let n = 0; for (let i = 0; i < 2; i++) if (addCons(run, randomCons(run, "patch"))) n++; say(`${n} Patch${n > 1 ? "s" : ""} créé${n > 1 ? "s" : ""}`); break; }
    case "h_empereur": { let n = 0; for (let i = 0; i < 2; i++) if (addCons(run, randomCons(run, "hack"))) n++; say(`${n} Hack${n > 1 ? "s" : ""} créé${n > 1 ? "s" : ""}`); break; }
    case "h_double": { const gain = Math.min(20, Math.max(0, run.money)); run.money += gain; say(`+${gain} €$`); break; }
    case "h_roue": {
      const pool = run.jokers.filter((j) => !j.ed);
      if (pool.length && chance(run, 1, 4)) { const j = pick(run, pool); j.ed = pick(run, ["foil", "holo", "poly"]); say(`${implantById(j.id).name} devient ${EDITIONS[j.ed].name}`); }
      else { say("Raté !"); for (const j of run.jokers) if (j.id === "cr_wheelhope" && !j.off) grow(run, j, E.p(j, "a"), "v", 1); }
      break;
    }
    case "h_up": for (const c of cards) c.r = c.r === 14 ? 2 : c.r + 1; break;
    case "h_purge": say(`${destroyCards(run, cards.map((c) => c.id))} carte(s) détruite(s)`); break;
    case "h_mutation": { const [a, b] = cards; a.r = b.r; a.s = b.s; a.e = b.e; a.ed = b.ed; a.sl = b.sl; say(`Mutation : ${cardName(a)}`); break; }
    case "h_temperance": { const n = Math.min(50, run.jokers.reduce((s, j) => s + sellPrice(j), 0)); run.money += n; say(`+${n} €$`); break; }
    case "h_contrebande": { const rr = rollRarity(run); const d = randomImplant(run, rr === 7 ? 1 : rr); if (d && addImplant(run, d.id)) say(`Implant obtenu : ${d.name}`); else say("Aucune place"); break; }
    case "h_clone": { const c = cards[0]; addCard(run, c, { toHand: true }); say(`Copie : ${cardName(c)}`); break; }
    case "s_familier": case "s_sinistre": case "s_incantation": {
      destroyCards(run, randomHand(1));
      const n = { s_familier: 3, s_sinistre: 2, s_incantation: 4 }[id];
      for (let i = 0; i < n; i++) {
        const r = id === "s_familier" ? rint(run, 11, 13) : id === "s_sinistre" ? 14 : rint(run, 2, 10);
        addCard(run, { r, s: rint(run, 0, 3), e: pick(run, ENHANCED_FACE()) }, { toHand: true });
      }
      say(`${n} cartes améliorées ajoutées`);
      break;
    }
    case "s_talisman": cards[0].sl = "or"; break;
    case "s_dejavu": cards[0].sl = "rouge"; break;
    case "s_transe": cards[0].sl = "bleu"; break;
    case "s_medium": cards[0].sl = "violet"; break;
    case "s_aura": cards[0].ed = pick(run, ["foil", "holo", "poly"]); say(`${cardName(cards[0])} : ${EDITIONS[cards[0].ed].name}`); break;
    case "s_spectre": { const d = randomImplant(run, 3); if (d) addImplant(run, d.id); run.money = Math.min(run.money, 0); say(`Implant rare : ${d?.name}`); break; }
    case "s_sigil": { const s = rint(run, 0, 3); for (const cid of run.hand) cardById(run, cid).s = s; say(`Main en ${SUITS[s].name.toLowerCase()}`); break; }
    case "s_ouija": { const r = rint(run, 2, 14); for (const cid of run.hand) cardById(run, cid).r = r; run.handBonus = (run.handBonus || 0) - 1; say(`Main en ${rankName(r)}`); break; }
    case "s_ecto": { const pool = run.jokers.filter((j) => !j.ed); if (pool.length) { const j = pick(run, pool); j.ed = "neg"; say(`${implantById(j.id).name} devient Négatif`); } run.handBonus = (run.handBonus || 0) - 1; break; }
    case "s_immolation": { const n = destroyCards(run, randomHand(5)); run.money += 20; say(`${n} cartes détruites, +20 €$`); break; }
    case "s_ankh": {
      const j = pick(run, run.jokers);
      for (const o of [...run.jokers]) if (o !== j) killImplant(run, o);
      const copy = structuredClone(j); if (copy.ed === "neg") delete copy.ed;
      run.jokers.push(copy);
      say(`${implantById(j.id).name} copié`);
      break;
    }
    case "s_hex": { const pool = run.jokers.filter((j) => !j.ed); const j = pick(run, pool); j.ed = "poly"; for (const o of [...run.jokers]) if (o !== j) killImplant(run, o); say(`${implantById(j.id).name} devient Polychrome`); break; }
    case "s_cryptide": { for (let i = 0; i < 2; i++) addCard(run, cards[0], { toHand: run.phase === "play" }); say("2 copies ajoutées"); break; }
    case "s_ame": { const d = randomImplant(run, 4); if (d && addImplant(run, d.id, { force: true })) say(`Légendaire : ${d.name}`); break; }
    case "s_trounoir": for (const h of HANDS) levelUp(run, h.id); say("Toutes les mains +1 niveau"); break;
    case "s_passerelle": {
      for (const o of [...run.jokers]) killImplant(run, o);
      const d = randomImplant(run, 6); if (d) addImplant(run, d.id, { force: true }); say(`Exotique : ${d?.name}`);
      break;
    }
    case "k_reboot": {
      run.hands = Math.max(run.hands, run.startHands || run.hands);
      run.discards = Math.max(run.discards, run.startDiscards || run.discards);
      run.draw = shuffle(run, [...run.draw, ...run.hand]);
      run.hand = [];
      drawTo(run, handSizeOf(run));
      say("Redémarrage !");
      break;
    }
    case "k_semicolon": {
      run.cash = { lines: [{ label: "://SEMICOLON — manche terminée", n: 0 }], total: 0, lost: [], saved: false };
      run.phase = "cash";
      say("Manche terminée");
      break;
    }
    case "k_variable": { const last = cards[cards.length - 1]; for (const c of cards) c.r = last.r; say(`Cartes en ${rankName(last.r)}`); break; }
    case "k_class": { const e = pick(run, ENH_IDS); for (const c of cards) c.e = e; say(`Cartes en ${ENH[e].name}`); break; }
    case "k_malware": for (const cid of run.hand) cardById(run, cid).ed = "foil"; say("Main Brillante"); break;
    case "k_payload": run.payload = true; say("Intérêts triplés à la prochaine victoire"); break;
    case "k_reroll": { const stored = run.shop.items.filter((it) => it.keep); fillShop(run); run.shop.items.push(...stored); run.shop.packs = run.shop.packs.map(() => rollPack(run)); say("Boutique relancée"); break; }
    case "k_commit": {
      const j = run.jokers.find((o) => !o.st?.e);
      const r = implantById(j.id).rarity;
      killImplant(run, j);
      const d = randomImplant(run, r);
      if (d) addImplant(run, d.id, { force: true });
      say(`${implantById(j.id).name} → ${d?.name}`);
      break;
    }
    case "k_ctrlv": { const pool = run.cons.filter((c) => c.id !== "k_ctrlv"); if (pool.length) { const c = pick(run, pool); addCons(run, c.id, { force: true }); say(`Copie : ${consById(c.id).name}`); } break; }
    case "k_spaghetti": { const d = randomImplant(run, 7); if (d) addImplant(run, d.id, { ed: "neg" }); say(`Bonbon : ${d?.name}`); break; }
    case "k_exploit": run.exploit = mostPlayed(run); say(`Prochaine main : ${handById(run.exploit).name}`); break;
    case "k_instantiate": { const [a, b] = cards; addCard(run, { r: a.r, s: b.s }, { toHand: true }); say("Carte instanciée"); break; }
    default:
      if (def.kind === "patch") { levelUp(run, def.hand); for (const j of run.jokers) if (j.id === "rubik" && !j.off) j.v = (j.v || 0) + 1; say(`${handById(def.hand).name} passe au niveau ${run.levels[def.hand]}`); }
      else if (def.suit !== undefined) { for (const c of cards) c.s = def.suit; say(`${cards.length} carte${cards.length > 1 ? "s" : ""} en ${SUITS[def.suit].name.toLowerCase()}`); }
  }
  if (id !== "h_fou" && (def.kind === "hack" || def.kind === "patch")) run.lastCons = id;
  hook(run, "used", def);
  if (run.phase === "play") sortHand(run);
  return msg;
}

/* ---------- Divers (interface) ---------- */

// Cookie cliqué : chaque clic sur une carte lui fait perdre des jetons.
export function cookieClick(run) {
  for (const j of run.jokers) if (j.id === "cr_clicked_cookie" && !j.off) j.v = Math.max(0, (j.v ?? E.p(j, "a")) - E.p(j, "b"));
}

/* ---------- Fin de partie : récompenses pour l'arcade ---------- */

// Crédits : base selon la mise atteinte + un pourcentage de la fortune (0,5 % par mise, 5 % max) ; pièces bleues si victoire.
export function runRewards(run) {
  const ante = Math.max(1, run.phase === "won" ? run.ante - 1 : run.ante);     // mise atteinte
  const won = run.ante > FINAL_ANTE || !!run.wonOnce;                         // boss de la mise 8 battu
  return {
    ante,
    won,
    credits: 40 * ante * ante,
    pct: Math.min(0.05, 0.005 * ante),
    blue: won ? 5 + Math.max(0, ante - FINAL_ANTE) : ante >= 6 ? 1 : 0
  };
}

// Résumé d'une partie (pour l'écran de fin et les statistiques).
export const deckSize = (run) => run.deck.length;
export function deckCounts(run) {
  const bySuit = [0, 0, 0, 0];
  const enh = {};
  for (const c of run.deck) { bySuit[c.s]++; if (c.e) enh[c.e] = (enh[c.e] || 0) + 1; }
  return { bySuit, enh };
}
