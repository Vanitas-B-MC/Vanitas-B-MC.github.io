// js/gwent.js — « Duel Néon » : règles du jeu de cartes (façon Gwent) et IA. Aucun accès au DOM.
//
// Deux joueurs (0 = toi, 1 = l'IA), 3 manches au plus, 2 vies chacun. Chacun pioche 10 cartes au début du match
// (et peut en changer 2), puis pose une carte par tour ou passe. Quand les deux ont passé, la plus grosse force
// totale gagne la manche ; le perdant perd une vie (les deux en cas d'égalité). Pas de pioche entre les manches :
// économiser ses cartes compte autant que gagner.

import { CARDS, cardById, STARTER, POOL, OPPONENTS, UNLOCKS, CARD_IDS } from "./gwent-data.js";

export { CARDS, cardById, STARTER, POOL, OPPONENTS, UNLOCKS };
export { ROWS } from "./gwent-data.js";

export const DECK_MIN = 22;
export const DECK_MAX = 40;
export const SPECIAL_MAX = 10;
export const PACK_PRICE = 2;        // pièces bleues
export const PACK_SIZE = 3;

/* ---------- Hasard ---------- */

export function makeRng(seed = (Math.random() * 2 ** 32) >>> 0) {
  let s = seed >>> 0;
  return () => {
    let t = (s = (s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/* ---------- Match ---------- */

const side0 = (deck, rng) => ({ deck: shuffle([...deck], rng), hand: [], rows: [[], [], []], horns: [false, false, false], discard: [] });

export function newMatch(playerDeck, oppDeck, seed) {
  const rng = makeRng(seed);
  const st = {
    p: [side0(playerDeck, rng), side0(oppDeck, rng)], round: 1, turn: rng() < 0.5 ? 0 : 1, passed: [false, false],
    lives: [2, 2], weather: [false, false, false], over: false, winner: null, log: [], uid: 1, scores: [], mulligans: 2,
    phase: "mulligan", seed: (seed ?? 1) >>> 0
  };
  draw(st, 0, 10);
  draw(st, 1, 10);
  st.handStart = [10, 10];
  return st;
}

function draw(st, side, n) {
  const pl = st.p[side];
  for (let i = 0; i < n && pl.deck.length; i++) pl.hand.push(pl.deck.pop());
}
const rngOf = (st) => { const r = makeRng(st.seed); st.seed = (st.seed * 1664525 + 1013904223) >>> 0; return r; };

// Échange une carte de la main contre la première du deck (2 fois au plus, avant la première manche).
export function mulligan(st, idx) {
  if (st.phase !== "mulligan" || st.mulligans <= 0) return false;
  const pl = st.p[0];
  if (!pl.hand[idx] || !pl.deck.length) return false;
  const id = pl.hand.splice(idx, 1)[0];
  pl.deck.unshift(id);
  pl.hand.push(pl.deck.pop());
  st.mulligans--;
  return true;
}
export function endMulligan(st) {
  if (st.phase !== "mulligan") return;
  st.phase = "play";
  st.log.unshift(st.turn === 0 ? "Manche 1 : tu commences." : "Manche 1 : l'adversaire commence.");
}

/* ---------- Force ---------- */

export function power(st, side, r, inst) {
  const def = cardById(inst.id);
  if (inst.decoy) return 0;
  if (def.hero) return def.str;
  let s = inst.str ?? def.str;
  if (st.weather[r] && s > 0) s = 1;
  const row = st.p[side].rows[r];
  if (def.ab === "bond") s *= row.filter((x) => x.id === inst.id && !x.decoy).length;
  s += row.filter((x) => x !== inst && !x.decoy && cardById(x.id).ab === "morale").length;
  const horned = st.p[side].horns[r] || row.some((x) => x !== inst && !x.decoy && cardById(x.id).ab === "horn");
  if (horned) s *= 2;
  return s;
}
export const rowScore = (st, side, r) => st.p[side].rows[r].reduce((a, x) => a + power(st, side, r, x), 0);
export const total = (st, side) => [0, 1, 2].reduce((a, r) => a + rowScore(st, side, r), 0);

/* ---------- Jouer une carte ---------- */

// Ce qu'il faut choisir pour jouer la carte : null, "row" (agile ou Overclock), "medic", "decoy".
export function needs(st, side, id) {
  const def = cardById(id);
  if (def.kind === "unit" && def.row === "agile") return "row";
  if (def.special === "horn") return "row";
  if (def.ab === "medic" && medicTargets(st, side).length) return "medic";
  if (def.special === "decoy") return decoyTargets(st, side).length ? "decoy" : null;
  return null;
}
export const medicTargets = (st, side) => st.p[side].discard.map((id, i) => ({ id, i })).filter(({ id }) => { const d = cardById(id); return d.kind === "unit" && !d.hero; });
export const decoyTargets = (st, side) => {
  const out = [];
  st.p[side].rows.forEach((row, r) => row.forEach((x) => { if (!x.decoy && !cardById(x.id).hero) out.push({ r, uid: x.uid }); }));
  return out;
};

function place(st, side, id, row, rng, { revived = false } = {}) {
  const def = cardById(id);
  const r = def.row === "agile" ? (row === 1 ? 1 : 0) : def.row;
  const target = def.ab === "spy" ? 1 - side : side;
  const inst = { uid: st.uid++, id };
  if (def.ab === "gamble") inst.str = Math.floor(rng() * 13);
  st.p[target].rows[r].push(inst);
  if (def.ab === "spy") draw(st, side, 2);
  if (def.ab === "draw") draw(st, side, 1);
  if (def.ab === "muster" && !revived) {
    const pl = st.p[side];
    const same = pl.deck.filter((x) => cardById(x).group === def.group);
    pl.deck = pl.deck.filter((x) => cardById(x).group !== def.group);
    for (const x of same) st.p[side].rows[r].push({ uid: st.uid++, id: x });
  }
  return inst;
}

// opts : { row, target } (target = index dans la défausse pour medic, { r, uid } pour decoy).
// Renvoie un texte pour le journal, ou null si le coup est impossible.
export function play(st, side, handIdx, opts = {}) {
  if (st.over || st.phase !== "play" || st.turn !== side || st.passed[side]) return null;
  const pl = st.p[side];
  const id = pl.hand[handIdx];
  if (!id) return null;
  const def = cardById(id);
  const rng = rngOf(st);
  let text = `${side === 0 ? "Tu joues" : "L'adversaire joue"} ${def.name}`;
  pl.hand.splice(handIdx, 1);

  if (def.kind === "unit") {
    const inst = place(st, side, id, opts.row ?? 0, rng);
    if (def.ab === "gamble") text += ` (force ${inst.str})`;
    if (def.ab === "medic") {
      const cands = medicTargets(st, side);
      let pickI = opts.target;
      if (pickI === undefined || !cands.some((c) => c.i === pickI)) {
        const best = cands.sort((a, b) => cardById(b.id).str - cardById(a.id).str)[0];
        pickI = best?.i;
      }
      if (pickI !== undefined) {
        const rid = pl.discard.splice(pickI, 1)[0];
        place(st, side, rid, 0, rng, { revived: true });
        text += ` et ramène ${cardById(rid).name}`;
      }
    }
  } else {
    if (def.special === "weather") st.weather[def.wrow] = true;
    else if (def.special === "clear") st.weather = [false, false, false];
    else if (def.special === "horn") {
      const r = [0, 1, 2].includes(opts.row) && !pl.horns[opts.row] ? opts.row : pl.horns.findIndex((x) => !x);
      if (r >= 0) { pl.horns[r] = true; text += ` sur la rangée ${["Mêlée", "Distance", "Hack"][r]}`; }
    } else if (def.special === "scorch") {
      let max = 0;
      for (const s of [0, 1]) st.p[s].rows.forEach((row, r) => row.forEach((x) => { if (!x.decoy && !cardById(x.id).hero) max = Math.max(max, power(st, s, r, x)); }));
      const dead = [];
      if (max > 0) {
        for (const s of [0, 1]) st.p[s].rows.forEach((row, r) => {
          const keep = [];
          for (const x of row) {
            if (!x.decoy && !cardById(x.id).hero && power(st, s, r, x) === max) { st.p[s].discard.push(x.id); dead.push(cardById(x.id).name); } else keep.push(x);
          }
          st.p[s].rows[r] = keep;
        });
      }
      text += dead.length ? ` : ${dead.join(", ")} détruit${dead.length > 1 ? "s" : ""}` : " : aucune cible";
    } else if (def.special === "decoy") {
      const t = opts.target;
      const row = t ? pl.rows[t.r] : null;
      const k = row ? row.findIndex((x) => x.uid === t.uid && !x.decoy && !cardById(x.id).hero) : -1;
      if (k >= 0) {
        const back = row.splice(k, 1, { uid: st.uid++, id, decoy: true })[0];
        pl.hand.push(back.id);
        text += ` et reprend ${cardById(back.id).name}`;
      } else {
        pl.discard.push(id);
      }
    }
    if (def.special !== "decoy") pl.discard.push(id);
  }
  st.log.unshift(text);
  st.log.length = Math.min(st.log.length, 30);
  nextTurn(st, side);
  return text;
}

export function pass(st, side) {
  if (st.over || st.phase !== "play" || st.turn !== side || st.passed[side]) return false;
  st.passed[side] = true;
  st.log.unshift(side === 0 ? "Tu passes." : "L'adversaire passe.");
  if (st.passed[0] && st.passed[1]) endRound(st);
  else nextTurn(st, side);
  return true;
}

function nextTurn(st, side) {
  if (st.over) return;
  const other = 1 - side;
  st.turn = st.passed[other] ? side : other;
  // main vide : on passe automatiquement
  if (!st.p[st.turn].hand.length && !st.passed[st.turn]) {
    const who = st.turn;
    st.passed[who] = true;
    st.log.unshift(who === 0 ? "Plus de cartes : tu passes." : "Plus de cartes : l'adversaire passe.");
    if (st.passed[0] && st.passed[1]) endRound(st);
    else st.turn = 1 - who;
  }
}

function endRound(st) {
  const a = total(st, 0);
  const b = total(st, 1);
  st.scores.push([a, b]);
  let msg;
  let loser;
  if (a > b) { st.lives[1]--; msg = `Manche ${st.round} gagnée (${a} à ${b}) !`; loser = 1; }
  else if (b > a) { st.lives[0]--; msg = `Manche ${st.round} perdue (${a} à ${b}).`; loser = 0; }
  else { st.lives[0]--; st.lives[1]--; msg = `Égalité (${a} partout) : chacun perd une vie.`; loser = st.round % 2; }
  for (const s of [0, 1]) {
    const pl = st.p[s];
    for (const row of pl.rows) for (const x of row) pl.discard.push(x.id);
    pl.rows = [[], [], []];
    pl.horns = [false, false, false];
  }
  st.weather = [false, false, false];
  st.passed = [false, false];
  st.log.unshift(msg);
  st.lastRound = msg;
  if (st.lives[0] <= 0 || st.lives[1] <= 0) {
    st.over = true;
    st.winner = st.lives[0] > st.lives[1] ? 0 : st.lives[1] > st.lives[0] ? 1 : -1;
    return;
  }
  st.round++;
  st.turn = loser;
  st.handStart = [st.p[0].hand.length, st.p[1].hand.length];
  for (const s of [st.turn, 1 - st.turn]) {
    if (!st.p[s].hand.length) st.passed[s] = true;
  }
  if (st.passed[0] && st.passed[1]) endRound(st);
  else if (st.passed[st.turn]) st.turn = 1 - st.turn;
}

/* ---------- IA ---------- */

const clone = (st) => JSON.parse(JSON.stringify(st));

// Liste des coups possibles (avec leurs choix) pour la main du joueur `side`.
function options(st, side) {
  const out = [];
  st.p[side].hand.forEach((id, idx) => {
    const def = cardById(id);
    if (def.kind === "unit" && def.row === "agile") { out.push({ idx, opts: { row: 0 } }, { idx, opts: { row: 1 } }); return; }
    if (def.special === "horn") { [0, 1, 2].forEach((r) => { if (!st.p[side].horns[r]) out.push({ idx, opts: { row: r } }); }); return; }
    if (def.special === "decoy") {
      // l'IA reprend surtout les espions posés chez elle, pour les rejouer
      st.p[side].rows.forEach((row, r) => row.forEach((x) => { if (!x.decoy && cardById(x.id).ab === "spy") out.push({ idx, opts: { target: { r, uid: x.uid } } }); }));
      return;
    }
    out.push({ idx, opts: {} });
  });
  return out;
}

function value(st, side, o) {
  const before = total(st, side) - total(st, 1 - side);
  const handBefore = st.p[side].hand.length;
  const s2 = clone(st);
  s2.turn = side; s2.passed = [false, false];
  play(s2, side, o.idx, o.opts);
  const after = s2.over ? before : total(s2, side) - total(s2, 1 - side);
  const cardsGained = s2.p[side].hand.length - (handBefore - 1);
  const def = cardById(st.p[side].hand[o.idx]);
  const reserve = st.round < 3 && def.hero ? def.str * 0.5 : 0;
  return after - before + cardsGained * 5 - reserve;
}

// Renvoie { type: "play", idx, opts } ou { type: "pass" }.
export function aiMove(st, side = 1) {
  const me = total(st, side);
  const op = total(st, 1 - side);
  const myHand = st.p[side].hand.length;
  const opHand = st.p[1 - side].hand.length;
  if (!myHand) return { type: "pass" };
  const opts = options(st, side).map((o) => ({ ...o, v: value(st, side, o) }));
  if (!opts.length) return { type: "pass" };
  opts.sort((a, b) => b.v - a.v);
  const mustWin = st.lives[side] === 1;

  if (st.passed[1 - side]) {
    if (me > op) return { type: "pass" };
    // la plus petite carte qui suffit à passer devant
    const enough = opts.filter((o) => me + o.v > op).sort((a, b) => a.v - b.v);
    if (enough.length) return { type: "play", ...enough[0] };
    if (mustWin || st.round === 3) return { type: "play", ...opts[0] };
    const spentNow = (st.handStart?.[side] ?? myHand) - myHand;
    if (spentNow >= 4 || myHand < opHand) return { type: "pass" };
    const potential = opts.slice(0, 3).reduce((a, o) => a + Math.max(0, o.v), 0);
    return potential > op - me ? { type: "play", ...opts[0] } : { type: "pass" };
  }
  // ne pas vider sa main avant la dernière manche : au-delà de 4 cartes posées en manche 1 (3 si on a déjà gagné une manche), on passe
  const spent = (st.handStart?.[side] ?? myHand) - myHand;
  const limit = st.lives[1 - side] === 1 ? 3 : 4;
  if (!mustWin && st.round < 3 && spent >= limit) return { type: "pass" };
  // espions d'abord (avantage de cartes)
  const spy = opts.find((o) => cardById(st.p[side].hand[o.idx]).ab === "spy");
  if (spy && st.round < 3) return { type: "play", ...spy };
  if (!mustWin && st.round < 3 && me - op >= 12 && myHand >= opHand - 1) return { type: "pass" };
  if (st.round === 1 && op - me >= 22 && myHand <= opHand && !mustWin) return { type: "pass" };
  // en début de manche, on préfère une carte moyenne pour garder les meilleures
  if (st.round < 3 && !mustWin && opts.length > 2) {
    const ok = opts.filter((o) => o.v > 0);
    if (ok.length > 2) return { type: "play", ...ok[Math.floor(ok.length / 2)] };
  }
  return { type: "play", ...opts[0] };
}

/* ---------- Collection et sauvegarde ---------- */

export function freshGwent() {
  const coll = {};
  for (const id of STARTER) coll[id] = (coll[id] || 0) + 1;
  return { coll, deck: [...STARTER], beaten: [], wins: 0, losses: 0, claimed: [], match: null };
}

export function sanitizeGwent(raw) {
  const s = freshGwent();
  if (!raw || typeof raw !== "object") return s;
  if (raw.coll && typeof raw.coll === "object") {
    s.coll = {};
    for (const [id, n] of Object.entries(raw.coll)) if (CARD_IDS.includes(id)) s.coll[id] = Math.max(0, Math.min(9, Math.floor(Number(n)) || 0));
    for (const id of STARTER) if (!s.coll[id]) s.coll[id] = 1;
  }
  if (Array.isArray(raw.deck)) {
    const left = { ...s.coll };
    s.deck = raw.deck.filter((id) => { if (!left[id]) return false; left[id]--; return true; });
    if (s.deck.length < DECK_MIN) s.deck = [...STARTER];
  }
  for (const k of ["beaten", "claimed"]) if (Array.isArray(raw[k])) s[k] = raw[k].filter((x) => typeof x === "string").slice(0, 60);
  s.wins = Math.max(0, Math.floor(Number(raw.wins)) || 0);
  s.losses = Math.max(0, Math.floor(Number(raw.losses)) || 0);
  if (raw.match && typeof raw.match === "object" && raw.match.p && OPPONENTS.some((o) => o.id === raw.match.opp)) s.match = raw.match;
  return s;
}

export const deckErrors = (deck) => {
  const specials = deck.filter((id) => cardById(id).kind === "special").length;
  const errs = [];
  if (deck.length < DECK_MIN) errs.push(`au moins ${DECK_MIN} cartes (${deck.length})`);
  if (deck.length > DECK_MAX) errs.push(`au plus ${DECK_MAX} cartes`);
  if (specials > SPECIAL_MAX) errs.push(`au plus ${SPECIAL_MAX} spéciales (${specials})`);
  return errs;
};

export const opponentOpen = (save, i) => i === 0 || save.beaten.includes(OPPONENTS[i - 1].id);

// Récompense d'une victoire contre l'adversaire n° i (crédits, pièces bleues la première fois, une carte de son deck).
export function winReward(save, i, rng = Math.random) {
  const opp = OPPONENTS[i];
  const first = !save.beaten.includes(opp.id);
  const pool = opp.deck.filter((id) => cardById(id).rarity < 3);
  const card = pool[Math.floor(rng() * pool.length)];
  return { credits: 120 * (i + 1) * (first ? 2 : 1), pct: 0.003 * (i + 1), blue: first ? (i === OPPONENTS.length - 1 ? 3 : 1) : 0, card, first };
}

export function openPack(rng = Math.random) {
  return Array.from({ length: PACK_SIZE }, () => {
    const rare = rng() < 0.25;
    const pool = POOL.filter((id) => (cardById(id).rarity === 2) === rare);
    return pool[Math.floor(rng() * pool.length)];
  });
}
