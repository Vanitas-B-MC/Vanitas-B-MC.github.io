// js/bar.js — « Le Dernier Verre » : logique pure du jeu de barman (aucun accès au DOM).
//
// Une nuit = des répliques d'ouverture (Jun, la patronne), puis des visites : le client parle, commande,
// on prépare le cocktail au mixeur, il réagit. À la fin : la caisse, puis la nuit suivante.
// Les 8 premières nuits suivent l'histoire (bar-data.js), ensuite c'est le service libre (clients tirés au hasard).
// Toute la progression est dans wallet.data.bar.

import {
  INGREDIENTS, ING_IDS, MAX_UNITS, DRINKS, drinkById, CHARACTERS, REGULARS, STORY, FREE_LINES, PASSERS,
  UPGRADES, UPGRADE_IDS, FLAVORS, TYPES
} from "./bar-data.js";

export { INGREDIENTS, ING_IDS, MAX_UNITS, DRINKS, drinkById, CHARACTERS, REGULARS, STORY, UPGRADES, FLAVORS, TYPES };
export const STORY_NIGHTS = STORY.length;
export const STEPS = ["open", "intro", "order", "react", "close", "summary"];

/* ---------- Sauvegarde ---------- */

const freshTonight = () => ({ served: 0, ok: 0, earned: 0, tips: 0, rewarded: false });

export function freshBarSave() {
  return {
    night: 1, step: "open", line: 0, visit: 0, shift: false,
    money: 0, upgrades: [], aff: {}, favs: {}, free: [], result: null, storyDone: false,
    tonight: freshTonight(), stats: { nights: 0, served: 0, ok: 0, bestNight: 0, perfect: 0 }
  };
}

const int = (v, d = 0) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : d; };

export function sanitizeBarSave(raw) {
  const s = freshBarSave();
  if (!raw || typeof raw !== "object") return s;
  s.night = Math.max(1, int(raw.night, 1));
  s.step = STEPS.includes(raw.step) ? raw.step : "open";
  s.line = Math.max(0, int(raw.line));
  s.visit = Math.max(0, int(raw.visit));
  s.shift = !!raw.shift;
  s.money = Math.max(0, int(raw.money));
  s.storyDone = !!raw.storyDone;
  if (Array.isArray(raw.upgrades)) for (const id of raw.upgrades) if (UPGRADE_IDS.includes(id) && !s.upgrades.includes(id)) s.upgrades.push(id);
  for (const id of REGULARS) { s.aff[id] = Math.max(0, int(raw.aff?.[id])); s.favs[id] = !!raw.favs?.[id]; }
  if (Array.isArray(raw.free)) s.free = raw.free.filter((v) => v && typeof v === "object" && v.order && typeof v.order === "object").slice(0, 8);
  if (raw.result && typeof raw.result === "object") s.result = raw.result;
  for (const k of Object.keys(s.tonight)) s.tonight[k] = typeof s.tonight[k] === "boolean" ? !!raw.tonight?.[k] : Math.max(0, int(raw.tonight?.[k]));
  for (const k of Object.keys(s.stats)) s.stats[k] = Math.max(0, int(raw.stats?.[k]));
  // une nuit de service libre sans clients (sauvegarde abîmée) est régénérée
  if (!isStory(s) && !s.free.length) s.free = genFreeNight(s);
  if (s.visit >= nightVisits(s).length && !["close", "summary"].includes(s.step)) { s.step = "close"; s.line = 0; }
  return s;
}

/* ---------- Mixeur ---------- */

export const emptyMix = () => ({ neo: 0, fer: 0, del: 0, flu: 0, vol: 0, ice: false, aged: false, shake: false });
export const mixTotal = (mix) => ING_IDS.reduce((n, k) => n + (mix[k] || 0), 0);

// Quel cocktail donne ce mélange ? → { drink, big, alc } ou { drink: null } (raté).
export function identify(mix) {
  if (mixTotal(mix) === 0 || mixTotal(mix) > MAX_UNITS) return { drink: null };
  for (const d of DRINKS) {
    if (d.ice !== mix.ice || d.aged !== mix.aged || d.shake !== mix.shake) continue;
    for (const size of [1, 2]) {
      const ok = ING_IDS.every((k) => (k === "vol" && d.opt) || mix[k] === d.recipe[k] * size);
      if (ok) return { drink: d.id, big: size === 2, alc: mix.vol };
    }
  }
  return { drink: null };
}

// Recette affichée dans le carnet (et utilisée pour le bouton « préparer d'après la recette »).
export function recipeMix(d, { big = false, vol = null } = {}) {
  const size = big ? 2 : 1;
  const mix = emptyMix();
  for (const k of ING_IDS) mix[k] = d.recipe[k] * size;
  if (d.opt) mix.vol = vol ?? 0;
  mix.ice = d.ice; mix.aged = d.aged; mix.shake = d.shake;
  return mix;
}

/* ---------- Commandes ---------- */

const PRICIEST = Math.max(...DRINKS.map((d) => d.price));

// Le cocktail servi convient-il ? (result vient de identify)
export function fits(order, result) {
  const d = result.drink ? drinkById(result.drink) : null;
  if (!d) return false;
  if (order.drink && d.id !== order.drink) return false;
  if (order.flavor && d.flavor !== order.flavor) return false;
  if (order.type && !d.types.includes(order.type)) return false;
  if (order.noAlc && result.alc > 0) return false;
  if (order.strong && result.alc < 5) return false;
  if (order.big && !result.big) return false;
  if (order.priciest && d.price < PRICIEST) return false;
  return true;
}

// Liste des cocktails qui conviennent (le carnet de l'habitué les surligne).
export function matching(order) {
  return DRINKS.filter((d) => {
    if (order.drink && d.id !== order.drink) return false;
    if (order.flavor && d.flavor !== order.flavor) return false;
    if (order.type && !d.types.includes(order.type)) return false;
    if (order.noAlc && !(d.noAlc || d.opt)) return false;
    if (order.strong && !d.opt) return false;
    if (order.priciest && d.price < PRICIEST) return false;
    return true;
  }).map((d) => d.id);
}

// Phrase de commande (service libre). Les commandes de l'histoire sont dites dans les répliques.
export function orderText(order) {
  const parts = [];
  if (order.drink) parts.push(`Un ${drinkById(order.drink).name}`);
  else if (order.priciest) parts.push("Ce que vous avez de plus cher");
  else if (order.any) parts.push("Surprends-moi");
  else {
    const what = [];
    if (order.type) what.push({ doux: "doux", classique: "classique", fort: "fort", raffiné: "raffiné", branché: "branché", rugueux: "qui arrache" }[order.type]);
    if (order.flavor) what.push(order.flavor);
    parts.push(`Quelque chose de ${what.join(" et ") || "bon"}`);
  }
  if (order.noAlc) parts.push("sans alcool");
  if (order.strong) parts.push("avec beaucoup de Volt (5 doses ou plus)");
  if (order.big) parts.push("en grand format");
  return `${parts.join(", ")}, s'il te plaît.`;
}

/* ---------- Nuits ---------- */

export const isStory = (s) => s.night <= STORY_NIGHTS;
export const nightDef = (s) => (isStory(s) ? STORY[s.night - 1] : null);
export const nightVisits = (s) => (isStory(s) ? STORY[s.night - 1].visits : s.free);
export const currentVisit = (s) => nightVisits(s)[s.visit] || null;

export function openLines(s) {
  if (isStory(s)) return STORY[s.night - 1].open;
  return [`Nuit ${s.night}. Service libre : les habitués passent quand ça leur chante.`, "Il pleut, comme d'habitude. Au travail."];
}
export function closeLines(s) {
  if (isStory(s)) return STORY[s.night - 1].close;
  const t = s.tonight;
  return [t.ok === t.served && t.served ? "Service parfait ce soir. Je t'augmenterais si j'avais de quoi." : "Fin du service. On ferme.", "Repose-toi."];
}

// Service libre : 4 à 6 visites, habitués surtout, avec des commandes tirées de leurs goûts.
export function genFreeNight(s, rng = Math.random) {
  const pickR = (list) => list[Math.floor(rng() * list.length)];
  const n = 4 + Math.floor(rng() * 3);
  const out = [];
  for (let i = 0; i < n; i++) {
    const passer = rng() < 0.3;
    const who = passer ? null : pickR(REGULARS);
    const ch = who ? CHARACTERS[who] : null;
    const roll = rng();
    let order;
    if (ch && roll < 0.25) order = { drink: ch.fav };
    else if (ch && roll < 0.5) order = { ...ch.likes };
    else if (roll < 0.62) order = { drink: pickR(DRINKS).id };
    else if (roll < 0.74) order = { flavor: pickR(FLAVORS) };
    else if (roll < 0.86) order = { type: pickR(TYPES) };
    else if (roll < 0.93) order = { any: true };
    else order = { priciest: true };
    if (!order.noAlc && !order.priciest && rng() < 0.15) order.big = true;
    if (order.drink && drinkById(order.drink).opt) {
      const r2 = rng();
      if (r2 < 0.3) order.noAlc = true; else if (r2 < 0.5) order.strong = true;
    }
    if (who === "k7") { order.noAlc = true; delete order.strong; if (order.priciest) order = { any: true, noAlc: true }; }
    if (order.noAlc && !matching(order).length) order = { noAlc: true };
    const pass = passer ? pickR(PASSERS) : null;
    out.push({ who, passer: pass ? pass.name : null, look: passer ? Math.floor(rng() * 1e6) : null,
      intro: [pickR(who ? FREE_LINES[who] : pass.lines), orderText(order)], order });
  }
  return out;
}

// Avance d'une réplique. Renvoie l'étape atteinte.
export function advance(s) {
  if (s.step === "open") {
    s.shift = true;
    if (s.line + 1 < openLines(s).length) s.line++;
    else { s.step = "intro"; s.line = 0; s.visit = 0; }
  } else if (s.step === "intro") {
    const v = currentVisit(s);
    if (s.line + 1 < v.intro.length) s.line++;
    else { s.step = "order"; s.line = 0; }
  } else if (s.step === "react") {
    const v = currentVisit(s);
    const lines = reactLines(s, v);
    if (s.line + 1 < lines.length) s.line++;
    else {
      s.visit++;
      s.line = 0;
      s.result = null;
      s.step = s.visit < nightVisits(s).length ? "intro" : "close";
    }
  } else if (s.step === "close") {
    if (s.line + 1 < closeLines(s).length) s.line++;
    else { s.step = "summary"; s.line = 0; }
  }
  return s.step;
}

export function reactLines(s, v) {
  const r = s.result;
  if (!r) return ["…"];
  if (v.ok) return r.ok ? v.ok : v.bad;
  const name = v.who ? CHARACTERS[v.who].name : v.passer;
  if (!r.drink) return ["*Le client regarde le verre, puis toi.* C'est… quoi, exactement ?", "*Il repart sans payer.*"];
  return r.ok
    ? [pickLine(["Parfait. Merci.", "Exactement ce qu'il me fallait.", "Tu as la main, toi."], s), `*${name} laisse un pourboire.*`]
    : [pickLine(["Ce n'est pas ce que j'ai demandé…", "Hm. Pas tout à fait.", "Bon. Ça ira."], s)];
}
const pickLine = (list, s) => list[(s.night * 7 + s.visit * 3) % list.length];

export const tipRate = (s) => 0.2 + UPGRADES.reduce((n, u) => n + (s.upgrades.includes(u.id) ? u.tips : 0), 0);
export const priceRate = (s) => 1 + UPGRADES.reduce((n, u) => n + (s.upgrades.includes(u.id) ? u.priceBonus || 0 : 0), 0);

// Sert le mélange au client de la visite en cours. Renvoie le résultat (aussi gardé dans s.result).
export function serve(s, mix) {
  if (s.step !== "order") return null;
  const v = currentVisit(s);
  const id = identify(mix);
  const d = id.drink ? drinkById(id.drink) : null;
  const ok = fits(v.order, id);
  const ch = v.who ? CHARACTERS[v.who] : null;
  const fav = !!(ok && ch?.fav && d?.id === ch.fav);
  let paid = 0;
  let tip = 0;
  if (d) {
    const base = Math.round(d.price * (id.big ? 2 : 1) * priceRate(s));
    paid = ok ? base : Math.round(base / 2);
    if (ok) tip = Math.round(base * (tipRate(s) + (fav ? 0.25 : 0)));
  }
  if (ok && v.who && REGULARS.includes(v.who)) {
    s.aff[v.who] = (s.aff[v.who] || 0) + 1 + (fav ? 1 : 0);
    if (fav) s.favs[v.who] = true;
  }
  s.money += paid + tip;
  const t = s.tonight;
  t.served++; if (ok) t.ok++; t.earned += paid + tip; t.tips += tip;
  s.stats.served++; if (ok) s.stats.ok++;
  s.result = { drink: id.drink, big: !!id.big, ok, paid, tip, fav };
  s.step = "react";
  s.line = 0;
  return s.result;
}

// Récompenses pour l'arcade à la fin d'une nuit : crédits (base + % de la fortune), pièces bleues.
export function nightRewards(s) {
  const t = s.tonight;
  const perfect = t.served >= 3 && t.ok === t.served;
  const finale = s.night === STORY_NIGHTS && !s.storyDone;
  return {
    credits: 40 * t.ok + Math.floor(t.earned / 4),
    pct: Math.min(0.03, 0.004 * t.ok),
    blue: (perfect ? 1 : 0) + (finale ? 5 : 0),
    perfect, finale
  };
}

// Clôt la nuit (stats, fin d'histoire) et prépare la suivante.
export function nextNight(s, rng = Math.random) {
  if (s.step !== "summary") return false;
  const t = s.tonight;
  s.stats.nights++;
  s.stats.bestNight = Math.max(s.stats.bestNight, t.earned);
  if (t.served >= 3 && t.ok === t.served) s.stats.perfect++;
  if (s.night === STORY_NIGHTS) s.storyDone = true;
  s.night++;
  s.step = "open"; s.line = 0; s.visit = 0; s.result = null; s.shift = false;
  s.tonight = freshTonight();
  s.free = isStory(s) ? [] : genFreeNight(s, rng);
  return true;
}

// Rejoue l'histoire depuis la nuit 1 (l'argent, les améliorations et les statistiques sont gardés).
export function replayStory(s) {
  s.night = 1; s.step = "open"; s.line = 0; s.visit = 0; s.result = null; s.shift = false;
  s.tonight = freshTonight(); s.free = [];
  for (const id of REGULARS) s.aff[id] = 0;
}

export function buyUpgrade(s, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || s.upgrades.includes(id) || s.money < u.price) return false;
  s.money -= u.price;
  s.upgrades.push(id);
  return true;
}

// Lien avec un habitué : 0 à 3 cœurs (affichage) ; bon épilogue à partir de 4 points.
export const affHearts = (n) => Math.min(3, Math.floor(n / 2));
export const goodEnding = (s, id) => (s.aff[id] || 0) >= 4;
