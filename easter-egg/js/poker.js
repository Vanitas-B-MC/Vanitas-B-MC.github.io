// js/poker.js — « Main Chromée » : roguelike de poker (façon Balatro), logique pure (aucun accès au DOM).
//
// Principe : on joue des mains de poker pour atteindre un score. Score d'une main = jetons × multi.
//   - chaque type de main (paire, brelan…) a des jetons et un multi de base, que les Patchs font monter de niveau ;
//   - chaque carte comptée ajoute ses jetons (2 à 11) et les effets de son amélioration (néon, chrome, verre…) ;
//   - les implants (5 emplacements) modifient tout : +multi, ×multi, jetons, argent, règles…
// Une partie = 8 mises (antes) de 3 manches : petite, grosse, puis un boss qui change les règles.
// Entre les manches, la boutique vend implants, Patchs et Hacks avec les eurodollars (€$) gagnés.
//
// Toute la partie est un simple objet JSON (sauvegardé tel quel et repris plus tard). Le hasard est reproductible :
// l'état du générateur est stocké dans la partie.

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

/* =====================================================================
   Cartes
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
export const cardName = (c) => `${RANK_NAME[c.r] || c.r} de ${SUITS[c.s].name.toLowerCase()}`;
export const cardChips = (c) => (c.r === 14 ? 11 : c.r >= 11 ? 10 : c.r);
export const isFace = (c) => c.r >= 11 && c.r <= 13;

// Améliorations de cartes (posées par les Hacks).
export const ENH = {
  neon: { name: "Néon", text: "+30 jetons quand elle est comptée" },
  chrome: { name: "Chrome", text: "+4 multi quand elle est comptée" },
  verre: { name: "Verre", text: "×2 multi quand elle est comptée, 1 chance sur 4 de se briser" },
  acier: { name: "Acier", text: "×1,5 multi tant qu'elle reste dans ta main" },
  or: { name: "Or", text: "+3 €$ si elle est dans ta main en fin de manche" }
};

/* =====================================================================
   Mains de poker
===================================================================== */

// c / m : jetons et multi au niveau 1 ; lc / lm : gain par niveau.
export const HANDS = [
  { id: "high", name: "Carte haute", c: 5, m: 1, lc: 10, lm: 1 },
  { id: "pair", name: "Paire", c: 10, m: 2, lc: 15, lm: 1 },
  { id: "two", name: "Double paire", c: 20, m: 2, lc: 20, lm: 1 },
  { id: "three", name: "Brelan", c: 30, m: 3, lc: 20, lm: 2 },
  { id: "straight", name: "Quinte", c: 30, m: 4, lc: 30, lm: 3 },
  { id: "flush", name: "Couleur", c: 35, m: 4, lc: 15, lm: 2 },
  { id: "full", name: "Full", c: 40, m: 4, lc: 25, lm: 2 },
  { id: "four", name: "Carré", c: 60, m: 7, lc: 30, lm: 3 },
  { id: "sflush", name: "Quinte flush", c: 100, m: 8, lc: 40, lm: 4 },
  { id: "five", name: "Quintuple", c: 120, m: 12, lc: 35, lm: 3 }
];
export const HAND_IDS = HANDS.map((x) => x.id);
export const handById = (id) => HANDS.find((x) => x.id === id);
export function handBase(run, id) {
  const def = handById(id);
  const lv = (run.levels[id] || 1) - 1;
  return { chips: def.c + def.lc * lv, mult: def.m + def.lm * lv, level: lv + 1 };
}

const CONTAINS = {
  pair: ["pair", "two", "three", "full", "four", "five"],
  two: ["two", "full"],
  three: ["three", "full", "four", "five"],
  four: ["four", "five"],
  straight: ["straight", "sflush"],
  flush: ["flush", "sflush"]
};
export const contains = (type, what) => CONTAINS[what].includes(type);

function isStraight(cards) {
  const rs = [...new Set(cards.map((c) => c.r))];
  if (rs.length !== cards.length) return false;
  const ok = (arr) => arr.every((v, i) => i === 0 || v === arr[i - 1] + 1);
  if (ok([...rs].sort((a, b) => a - b))) return true;
  return rs.includes(14) && ok(rs.map((r) => (r === 14 ? 1 : r)).sort((a, b) => a - b));
}

// Meilleure main formée par les cartes jouées (1 à 5). four : quintes et couleurs à 4 cartes (implant Raccourci).
// Renvoie { type, scoring } : scoring = les cartes qui comptent.
export function evaluate(cards, { four = false } = {}) {
  if (!cards.length) return { type: "high", scoring: [] };
  const need = four ? 4 : 5;
  let straight = null;
  let flush = null;
  let sflush = null;
  if (cards.length >= need) {
    for (let mask = 1; mask < 1 << cards.length; mask++) {
      const sub = cards.filter((_, i) => mask & (1 << i));
      if (sub.length < need) continue;
      const st = isStraight(sub);
      const fl = sub.every((c) => c.s === sub[0].s);
      if (st && (!straight || sub.length > straight.length)) straight = sub;
      if (fl && (!flush || sub.length > flush.length)) flush = sub;
      if (st && fl && (!sflush || sub.length > sflush.length)) sflush = sub;
    }
  }
  const byRank = new Map();
  for (const c of cards) byRank.set(c.r, [...(byRank.get(c.r) || []), c]);
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const g0 = groups[0].length;
  const g1 = groups[1]?.length || 0;
  const flat = (list) => list.flat();

  if (g0 >= 5) return { type: "five", scoring: groups[0] };
  if (sflush) return { type: "sflush", scoring: sflush };
  if (g0 === 4) return { type: "four", scoring: groups[0] };
  if (g0 === 3 && g1 >= 2) return { type: "full", scoring: flat([groups[0], groups[1]]) };
  if (flush) return { type: "flush", scoring: flush };
  if (straight) return { type: "straight", scoring: straight };
  if (g0 === 3) return { type: "three", scoring: groups[0] };
  if (g0 === 2 && g1 === 2) return { type: "two", scoring: flat([groups[0], groups[1]]) };
  if (g0 === 2) return { type: "pair", scoring: groups[0] };
  const top = [...cards].sort((a, b) => b.r - a.r)[0];
  return { type: "high", scoring: [top] };
}

/* =====================================================================
   Implants (les « jokers »)
   Crochets : card(ctx, c, j) pour chaque carte comptée · held(ctx, c, j) pour chaque carte gardée en main ·
   main(ctx, j) après les cartes · endRound(run, j) → €$ gagnés · passifs : hands, discards, handSize, slots, four.
===================================================================== */

const J = (id, name, icon, rarity, price, text, hooks = {}) => ({ id, name, icon, rarity, price, text, ...hooks });

export const IMPLANTS = [
  J("chip", "Puce de base", "◆", 1, 2, "+4 multi", { main: (x) => x.addMult(4) }),
  ...SUITS.map((s) => J(`s${s.id}`, ["Lame de pique", "Cœur artificiel", "Diamant de synthèse", "Trèfle électrique"][s.id], s.sym, 1, 5,
    `Chaque ${s.sym} compté : +3 multi`, { card: (x, c) => { if (c.s === s.id) x.addMult(3); } })),
  J("duo", "Duo", "⚇", 1, 4, "+8 multi si la main contient une paire", { main: (x) => { if (contains(x.type, "pair")) x.addMult(8); } }),
  J("trio", "Trio", "⚈", 1, 5, "+12 multi si la main contient un brelan", { main: (x) => { if (contains(x.type, "three")) x.addMult(12); } }),
  J("famille", "Famille", "⌘", 2, 7, "×3 multi si la main contient un carré", { main: (x) => { if (contains(x.type, "four")) x.xMult(3); } }),
  J("ordre", "Ordonnanceur", "⇶", 1, 5, "+12 multi si la main contient une quinte", { main: (x) => { if (contains(x.type, "straight")) x.addMult(12); } }),
  J("mono", "Monochrome", "▣", 1, 5, "+10 multi si la main contient une couleur", { main: (x) => { if (contains(x.type, "flush")) x.addMult(10); } }),
  J("tribal", "Néon tribal", "✺", 3, 8, "×2 multi si la main contient une couleur", { main: (x) => { if (contains(x.type, "flush")) x.xMult(2); } }),
  J("fanchips", "Compteur de jetons", "⛁", 1, 4, "+50 jetons si la main contient une paire", { main: (x) => { if (contains(x.type, "pair")) x.addChips(50); } }),
  J("visage", "Reconnaissance faciale", "☺", 1, 5, "Chaque figure comptée : +30 jetons", { card: (x, c) => { if (isFace(c)) x.addChips(30); } }),
  J("pair", "Parité", "②", 1, 5, "Chaque 10, 8, 6, 4 ou 2 compté : +4 multi", { card: (x, c) => { if (c.r <= 10 && c.r % 2 === 0) x.addMult(4); } }),
  J("impair", "Imparité", "③", 1, 5, "Chaque As, 9, 7, 5 ou 3 compté : +31 jetons", { card: (x, c) => { if (c.r === 14 || (c.r <= 9 && c.r % 2 === 1)) x.addChips(31); } }),
  J("as", "As dans la manche", "Ⓐ", 1, 5, "Chaque As compté : +20 jetons et +4 multi", { card: (x, c) => { if (c.r === 14) { x.addChips(20); x.addMult(4); } } }),
  J("overclock", "Overclock", "⚡", 2, 7, "×1,5 multi", { main: (x) => x.xMult(1.5) }),
  J("demi", "Demi-mesure", "◐", 1, 5, "+20 multi si tu joues 3 cartes ou moins", { main: (x) => { if (x.played.length <= 3) x.addMult(20); } }),
  J("derniere", "Dernière chance", "⌛", 2, 6, "×3 multi sur la dernière main de la manche", { main: (x) => { if (x.run.hands === 0) x.xMult(3); } }),
  J("glitch", "Glitch", "▒", 1, 4, "+0 à +23 multi (au hasard)", { main: (x) => x.addMult(rint(x.run, 0, 23)) }),
  J("ventilo", "Ventilateur", "✣", 1, 5, "+30 jetons par défausse restante", { main: (x) => { if (x.run.discards) x.addChips(30 * x.run.discards); } }),
  J("carto", "Cartographe", "⌖", 1, 5, "+2 jetons par carte restant dans la pioche", { main: (x) => { if (x.run.draw.length) x.addChips(2 * x.run.draw.length); } }),
  J("fragile", "Cœur fragile", "♡", 1, 5, "+15 multi · fin de manche : 1 chance sur 6 de griller", {
    main: (x) => x.addMult(15),
    endRound: (run, j) => { if (rand(run) < 1 / 6) j.dead = true; return 0; }
  }),
  J("portefeuille", "Portefeuille", "€", 2, 7, "+2 multi par tranche de 5 €$ que tu possèdes", { main: (x) => { const n = Math.floor(Math.max(0, x.run.money) / 5); if (n) x.addMult(2 * n); } }),
  J("dame", "Dame en réserve", "♛", 2, 6, "Chaque Dame gardée en main : +13 multi", { held: (x, c) => { if (c.r === 12) x.addMult(13); } }),
  J("echo", "Écho", "↻", 1, 5, "La première carte comptée est déclenchée une fois de plus"),
  J("ferrailleur", "Ferrailleur", "⚙", 1, 5, "Gagne +3 jetons pour chaque carte défaussée (définitif)", {
    main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${j.v || 0} jetons`
  }),
  J("compilateur", "Compilateur", "⎘", 1, 6, "Gagne +2 multi à chaque double paire jouée (définitif)", {
    main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${j.v || 0} multi`
  }),
  J("veteran", "Vétéran", "✠", 2, 7, "Gagne ×0,25 multi à chaque boss vaincu", {
    main: (x, j) => { if (j.v) x.xMult(1 + 0.25 * j.v); }, value: (j) => `×${(1 + 0.25 * (j.v || 0)).toLocaleString("fr-FR")} multi`
  }),
  J("rubik", "Constellation", "✶", 2, 7, "Gagne ×0,1 multi à chaque Patch utilisé", {
    main: (x, j) => { if (j.v) x.xMult(1 + 0.1 * j.v); }, value: (j) => `×${(1 + 0.1 * (j.v || 0)).toLocaleString("fr-FR")} multi`
  }),
  J("cristal", "Cristallier", "◇", 2, 7, "Gagne ×0,75 multi à chaque carte de verre brisée", {
    main: (x, j) => { if (j.v) x.xMult(1 + 0.75 * j.v); }, value: (j) => `×${(1 + 0.75 * (j.v || 0)).toLocaleString("fr-FR")} multi`
  }),
  J("forge", "Forge", "⚒", 2, 7, "×0,25 multi par carte en acier dans ton deck", {
    main: (x) => { const n = x.run.deck.filter((c) => c.e === "acier").length; if (n) x.xMult(1 + 0.25 * n); }
  }),
  J("revendeur", "Revendeur", "¤", 1, 5, "Chaque figure comptée : +1 €$", { card: (x, c) => { if (isFace(c)) x.addMoney(1); } }),
  J("golden", "Ticket doré", "✪", 1, 5, "Chaque carte en or comptée : +3 €$", { card: (x, c) => { if (c.e === "or") x.addMoney(3); } }),
  J("ponzi", "Schéma de Ponzi", "₿", 1, 6, "+4 €$ en fin de manche", { endRound: () => 4 }),
  J("bras", "Bras mécanique", "✋", 2, 6, "+1 main par manche", { hands: 1 }),
  J("poubelle", "Broyeur", "♻", 1, 5, "+1 défausse par manche", { discards: 1 }),
  J("memoire", "Mémoire étendue", "▦", 2, 7, "+1 carte en main", { handSize: 1 }),
  J("raccourci", "Raccourci", "⤳", 2, 7, "Quintes et couleurs possibles avec 4 cartes", { four: true }),
  J("bouee", "Bouée de secours", "⊕", 2, 5, "Si tu perds avec au moins 25 % de l'objectif, tu survis (l'implant grille)"),
  J("miroir", "Miroir", "⧉", 3, 10, "Copie l'effet de score de l'implant placé à sa droite"),
  J("extension", "Extension", "⊞", 3, 10, "+1 emplacement d'implant", { slots: 1 })
];
export const IMPLANT_IDS = IMPLANTS.map((x) => x.id);
export const implantById = (id) => IMPLANTS.find((x) => x.id === id);
export const sellPrice = (j) => Math.max(1, Math.floor((implantById(j.id)?.price || 2) / 2));

/* =====================================================================
   Consommables : Patchs (font monter une main de niveau) et Hacks (modifient les cartes)
===================================================================== */

export const PATCHES = HANDS.map((x) => ({ id: `p_${x.id}`, kind: "patch", hand: x.id, name: `Patch ${x.name}`, icon: "⬆",
  text: `+1 niveau pour ${x.name} (+${x.lc} jetons, +${x.lm} multi)`, price: 3 }));

// sel : nombre de cartes de la main à sélectionner [min, max] (0 = aucune).
export const HACKS = [
  { id: "h_neon", name: "Hack Néon", icon: "✦", sel: [1, 2], text: "Rend jusqu'à 2 cartes Néon (+30 jetons)" },
  { id: "h_chrome", name: "Hack Chrome", icon: "⬢", sel: [1, 2], text: "Rend jusqu'à 2 cartes Chrome (+4 multi)" },
  { id: "h_verre", name: "Hack Verre", icon: "◈", sel: [1, 1], text: "Rend 1 carte en Verre (×2 multi, fragile)" },
  { id: "h_acier", name: "Hack Acier", icon: "▩", sel: [1, 1], text: "Rend 1 carte en Acier (×1,5 multi gardée en main)" },
  { id: "h_or", name: "Hack Or", icon: "●", sel: [1, 1], text: "Rend 1 carte en Or (+3 €$ gardée en fin de manche)" },
  ...SUITS.map((s) => ({ id: `h_s${s.id}`, name: `Recodage ${s.sym}`, icon: s.sym, sel: [1, 3], suit: s.id, text: `Change jusqu'à 3 cartes en ${s.name.toLowerCase()}` })),
  { id: "h_up", name: "Surcadençage", icon: "▲", sel: [1, 2], text: "+1 rang à jusqu'à 2 cartes (un As devient un 2)" },
  { id: "h_purge", name: "Purge", icon: "✖", sel: [1, 2], text: "Détruit jusqu'à 2 cartes de ton deck" },
  { id: "h_clone", name: "Clonage", icon: "⎗", sel: [1, 1], text: "Ajoute à ta main une copie d'une carte" },
  { id: "h_mutation", name: "Mutation", icon: "⇄", sel: [2, 2], text: "Sélectionne 2 cartes : la première devient une copie de la seconde" },
  { id: "h_double", name: "Ermite", icon: "×2", sel: [0, 0], text: "Double ton argent (+20 €$ au maximum)" },
  { id: "h_contrebande", name: "Contrebande", icon: "⚑", sel: [0, 0], text: "Crée un implant commun au hasard (s'il reste de la place)" }
].map((x) => ({ ...x, kind: "hack", price: 3 }));

export const CONSUMABLES = [...PATCHES, ...HACKS];
export const consById = (id) => CONSUMABLES.find((x) => x.id === id);
export const MAX_CONS = 2;

/* =====================================================================
   Manches, boss et étiquettes (récompense quand on passe une manche)
===================================================================== */

export const ANTE_BASE = [300, 700, 1600, 3500, 7000, 12000, 20000, 32000];   // un peu plus doux que Balatro (pas de paquets ni de bons ici)
export const FINAL_ANTE = 8;
export const anteBase = (ante) => (ante <= 8 ? ANTE_BASE[ante - 1] : Math.round(32000 * 1.7 ** (ante - 8) / 1000) * 1000);
export const BLINDS = [
  { id: "small", name: "Petite mise", mult: 1, reward: 3 },
  { id: "big", name: "Grosse mise", mult: 1.5, reward: 4 },
  { id: "boss", name: "Boss", mult: 2, reward: 5 }
];

export const BOSSES = [
  ...SUITS.map((s) => ({ id: `filtre${s.id}`, name: `Le Filtre ${s.sym}`, text: `Les cartes ${s.sym} sont désactivées`, debuff: (c) => c.s === s.id })),
  { id: "masque", name: "Le Masque", text: "Les figures sont désactivées", debuff: (c) => isFace(c) },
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
  { id: "reroll", name: "Relance", text: "Relances gratuites dans la prochaine boutique (2)" }
];
export const tagById = (id) => TAGS.find((x) => x.id === id);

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
  { id: "fantome", name: "Deck Fantôme", text: "+2 emplacements d'implant, mais une main de moins.", unlock: 12, slots: 2, hands: -1 }
];
export const DECK_IDS = DECKS.map((x) => x.id);
export const deckById = (id) => DECKS.find((x) => x.id === id) || DECKS[0];

/* =====================================================================
   Sauvegarde (wallet.data.poker)
===================================================================== */

export function freshPokerSave() {
  return { decks: ["neon"], run: null, stats: { runs: 0, wins: 0, bestAnte: 0, bestHand: 0, bosses: 0 } };
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function sanitizePokerSave(raw) {
  const s = freshPokerSave();
  if (!raw || typeof raw !== "object") return s;
  if (Array.isArray(raw.decks)) for (const id of raw.decks) if (DECK_IDS.includes(id) && !s.decks.includes(id)) s.decks.push(id);
  for (const k of Object.keys(s.stats)) s.stats[k] = Math.max(0, Math.floor(num(raw.stats?.[k])));
  s.run = sanitizeRun(raw.run);
  return s;
}

// Une partie sauvegardée qui semble abîmée est abandonnée (on ne plante pas l'arcade pour ça).
function sanitizeRun(r) {
  if (!r || typeof r !== "object") return null;
  try {
    if (!Array.isArray(r.deck) || !r.deck.length || !["select", "play", "cash", "shop", "won", "over"].includes(r.phase)) return null;
    const ids = new Set(r.deck.map((c) => c.id));
    for (const c of r.deck) if (!(c.r >= 2 && c.r <= 14 && c.s >= 0 && c.s <= 3) || (c.e && !ENH[c.e])) return null;
    for (const key of ["draw", "hand", "pile"]) if (!Array.isArray(r[key]) || r[key].some((id) => !ids.has(id))) return null;
    r.jokers = (Array.isArray(r.jokers) ? r.jokers : []).filter((j) => j && IMPLANT_IDS.includes(j.id));
    r.cons = (Array.isArray(r.cons) ? r.cons : []).filter((id) => consById(id)).slice(0, MAX_CONS);
    r.levels = r.levels && typeof r.levels === "object" ? r.levels : {};
    r.played = r.played && typeof r.played === "object" ? r.played : {};
    r.money = Math.floor(num(r.money));
    r.seed = num(r.seed, 1) >>> 0;
    if (!bossById(r.boss)) r.boss = BOSSES[0].id;
    return r;
  } catch {
    return null;
  }
}

/* =====================================================================
   Partie
===================================================================== */

const passive = (run, key) => run.jokers.reduce((n, j) => n + (implantById(j.id)?.[key] || 0), 0);
export const maxJokers = (run) => 5 + (deckById(run.deckId).slots || 0) + passive(run, "slots");
export const handSizeOf = (run) => Math.max(1, 8 + passive(run, "handSize") + (run.blind === 2 ? bossById(run.boss).handSize || 0 : 0));
export const hasFour = (run) => run.jokers.some((j) => implantById(j.id)?.four);
export const currentBoss = (run) => bossById(run.boss);
export const targetOf = (run, blind = run.blind) => {
  const boss = blind === 2 ? currentBoss(run) : null;
  return Math.floor(anteBase(run.ante) * BLINDS[blind].mult * (boss?.target ?? 1));
};
export const cardById = (run, id) => run.deck.find((c) => c.id === id);

function rollBoss(run) {
  if (run.ante % FINAL_ANTE === 0) return pick(run, FINAL_BOSSES).id;
  const pool = BOSSES.filter((b) => !run.seenBosses.includes(b.id));
  const b = pick(run, pool.length ? pool : BOSSES);
  run.seenBosses.push(b.id);
  return b.id;
}
const rollTag = (run) => pick(run, TAGS).id;

export function newRun(deckId = "neon", seed = (Math.random() * 2 ** 32) >>> 0) {
  const deckDef = deckById(deckId);
  const run = {
    v: 1, seed: seed >>> 0, deckId: deckDef.id, ante: 1, blind: 0, phase: "select",
    money: 4 + (deckDef.money || 0), deck: [], draw: [], hand: [], pile: [], nextId: 1,
    jokers: [], cons: [], levels: {}, played: {}, roundTypes: [],
    hands: 0, discards: 0, score: 0, target: 0, boss: "", seenBosses: [], tags: [], coupon: false, freeRerolls: 0,
    shop: null, cash: null, endless: false, last: null,
    stats: { hands: 0, bestHand: 0, bestType: "", bosses: 0, broken: 0 }
  };
  for (let s = 0; s < 4; s++) {
    for (let r = 2; r <= 14; r++) {
      if (deckDef.id === "abysse" && r <= 5) continue;
      run.deck.push({ id: run.nextId++, r, s, e: deckDef.id === "chrome" && r >= 11 && r <= 13 ? "chrome" : "" });
    }
  }
  run.boss = rollBoss(run);
  run.tags = [rollTag(run), rollTag(run)];
  return run;
}

function sortHand(run) {
  const by = run.sortBy === "suit"
    ? (a, b) => a.s - b.s || b.r - a.r
    : (a, b) => b.r - a.r || a.s - b.s;
  run.hand.sort((x, y) => by(cardById(run, x), cardById(run, y)));
}
export function setSort(run, mode) { run.sortBy = mode === "suit" ? "suit" : "rank"; sortHand(run); }

function drawTo(run, n) {
  while (run.hand.length < n && run.draw.length) run.hand.push(run.draw.pop());
  sortHand(run);
}

// Lance la manche choisie (petite, grosse ou boss).
export function startBlind(run) {
  if (run.phase !== "select") return false;
  const deckDef = deckById(run.deckId);
  const boss = run.blind === 2 ? currentBoss(run) : null;
  run.hands = boss?.oneHand ? 1 : Math.max(1, 4 + passive(run, "hands") + (deckDef.hands || 0));
  run.discards = boss?.noDiscard ? 0 : Math.max(0, 3 + passive(run, "discards") + (deckDef.discards || 0));
  run.score = 0;
  run.target = targetOf(run);
  run.roundTypes = [];
  run.draw = shuffle(run, run.deck.map((c) => c.id));
  run.hand = [];
  run.pile = [];
  run.last = null;
  run.phase = "play";
  drawTo(run, handSizeOf(run));
  return true;
}

// Passe la petite ou la grosse mise : on gagne l'étiquette affichée, sans les €$ de la manche.
export function skipBlind(run) {
  if (run.phase !== "select" || run.blind === 2) return null;
  const tag = run.tags[run.blind];
  const result = applyTag(run, tag);
  run.blind += 1;
  return result;
}

function applyTag(run, tag) {
  if (tag === "money") { run.money += 8; return "+8 €$"; }
  if (tag === "freeJoker") { run.coupon = true; return "Coupon : premier implant gratuit à la prochaine boutique"; }
  if (tag === "reroll") { run.freeRerolls += 2; return "2 relances gratuites à la prochaine boutique"; }
  if (tag === "level") {
    const hand = pick(run, HANDS.filter((x) => x.id !== "five"));
    run.levels[hand.id] = (run.levels[hand.id] || 1) + 1;
    return `${hand.name} passe au niveau ${run.levels[hand.id]}`;
  }
  if (run.cons.length < MAX_CONS) { const hk = pick(run, HACKS); run.cons.push(hk.id); return `Hack gratuit : ${hk.name}`; }
  run.money += 3;
  return "+3 €$ (plus de place pour un Hack)";
}

/* ---------- Score d'une main ---------- */

// Calcule le score d'une main sans rien modifier (aperçu) ou en l'appliquant (apply = true).
// Renvoie { type, scoring (ids), chips, mult, total, events, broken (ids), money }.
export function scoreHand(run, ids, { apply = false } = {}) {
  const boss = run.blind === 2 ? currentBoss(run) : null;
  const played = ids.map((id) => cardById(run, id)).filter(Boolean);
  const { type, scoring } = evaluate(played, { four: hasFour(run) });
  const base = handBase(run, type);
  const events = [];
  const saveSeed = run.seed;
  let chips = boss?.halve ? Math.floor(base.chips / 2) : base.chips;
  let mult = boss?.halve ? Math.max(1, Math.floor(base.mult / 2)) : base.mult;
  let money = 0;
  let where = null;
  const ev = (e) => events.push({ ...where, ...e, chips, mult });
  const x = {
    run, type, played, scoring,
    addChips(n) { chips += n; ev({ text: `+${n}`, kind: "chips" }); },
    addMult(n) { mult += n; ev({ text: `+${n} multi`, kind: "mult" }); },
    xMult(n) { mult *= n; ev({ text: `×${(Math.round(n * 100) / 100).toLocaleString("fr-FR")} multi`, kind: "xmult" }); },
    addMoney(n) { money += n; ev({ text: `+${n} €$`, kind: "money" }); }
  };
  events.push({ kind: "base", chips, mult, text: `${handById(type).name} niv. ${base.level}` });

  const dead = new Set();
  if (boss?.debuff) for (const c of played) if (boss.debuff(c)) dead.add(c.id);
  const heldCards = run.hand.filter((id) => !ids.includes(id)).map((id) => cardById(run, id));
  if (boss?.debuff) for (const c of heldCards) if (boss.debuff(c)) dead.add(c.id);

  // Implant désactivé par le Noyau Corpo (tiré au hasard à chaque main).
  const jammed = boss?.jam && run.jokers.length ? (run.jam ?? -1) : -1;
  const effOf = (k) => {
    if (k === jammed) return null;
    const j = run.jokers[k];
    if (j.id !== "miroir") return { def: implantById(j.id), j };
    const right = run.jokers[k + 1];
    if (!right || right.id === "miroir" || k + 1 === jammed) return null;
    return { def: implantById(right.id), j: right };
  };

  const fail = (boss?.needFive && played.length < 5) || (boss?.noRepeat && run.roundTypes.includes(type));
  const broken = [];
  if (!fail) {
    // 1) cartes comptées, de gauche à droite
    scoring.forEach((c, index) => {
      if (dead.has(c.id)) { where = { card: c.id }; ev({ text: "désactivée", kind: "dead" }); return; }
      const triggers = 1 + (index === 0 ? run.jokers.filter((j, k) => k !== jammed && (j.id === "echo" || (j.id === "miroir" && run.jokers[k + 1]?.id === "echo"))).length : 0);
      for (let t = 0; t < triggers; t++) {
        where = { card: c.id };
        x.addChips(cardChips(c));
        if (c.e === "neon") x.addChips(30);
        if (c.e === "chrome") x.addMult(4);
        if (c.e === "verre") x.xMult(2);
        for (let k = 0; k < run.jokers.length; k++) {
          const eff = effOf(k);
          if (eff?.def.card) { where = { card: c.id, joker: k }; eff.def.card(x, c, eff.j); }
        }
        if (t > 0) { where = { card: c.id }; ev({ text: "Écho !", kind: "info" }); }
      }
      if (c.e === "verre" && rand(run) < 0.25) broken.push(c.id);
    });
    // 2) cartes gardées en main
    for (const c of heldCards) {
      if (dead.has(c.id)) continue;
      where = { held: c.id };
      if (c.e === "acier") x.xMult(1.5);
      for (let k = 0; k < run.jokers.length; k++) {
        const eff = effOf(k);
        if (eff?.def.held) { where = { held: c.id, joker: k }; eff.def.held(x, c, eff.j); }
      }
    }
    // 3) implants, de gauche à droite (les crochets lisent run.hands : on simule la main déjà jouée)
    const handsBefore = run.hands;
    run.hands = Math.max(0, handsBefore - 1);
    for (let k = 0; k < run.jokers.length; k++) {
      const eff = effOf(k);
      if (eff?.def.main) { where = { joker: k }; eff.def.main(x, eff.j); }
    }
    run.hands = handsBefore;
  } else {
    where = null;
    ev({ text: boss.needFive ? "Il faut jouer 5 cartes !" : "Main déjà jouée !", kind: "dead" });
  }
  const total = fail ? 0 : Math.floor(chips * mult);
  if (!apply) run.seed = saveSeed;     // l'aperçu ne doit pas consommer le hasard
  return { type, scoring: scoring.map((c) => c.id), chips, mult, total, events, broken, money, dead: [...dead], jammed, failed: !!fail };
}

// Joue les cartes sélectionnées (1 à 5). Renvoie le résultat (et run.phase passe à "cash" ou "over" si la manche se termine).
export function playHand(run, ids) {
  if (run.phase !== "play" || run.hands <= 0) return null;
  ids = ids.filter((id) => run.hand.includes(id)).slice(0, 5);
  if (!ids.length) return null;
  const boss = run.blind === 2 ? currentBoss(run) : null;
  if (boss?.jam && run.jokers.length) run.jam = Math.floor(rand(run) * run.jokers.length); else run.jam = -1;
  if (boss?.tax) run.money -= boss.tax * ids.length;
  const res = scoreHand(run, ids, { apply: true });
  run.hands -= 1;
  run.score += res.total;
  run.money += res.money;
  run.roundTypes.push(res.type);
  run.played[res.type] = (run.played[res.type] || 0) + 1;
  run.stats.hands += 1;
  if (res.total > run.stats.bestHand) { run.stats.bestHand = res.total; run.stats.bestType = res.type; }
  if (contains(res.type, "two")) for (const j of run.jokers) if (j.id === "compilateur") j.v = (j.v || 0) + 2;

  // cartes jouées → défausse ; verre brisé → détruit
  run.hand = run.hand.filter((id) => !ids.includes(id));
  if (res.broken.length) {
    run.deck = run.deck.filter((c) => !res.broken.includes(c.id));
    run.stats.broken += res.broken.length;
    for (const j of run.jokers) if (j.id === "cristal") j.v = (j.v || 0) + res.broken.length;
  }
  run.pile.push(...ids.filter((id) => !res.broken.includes(id)));
  run.last = { type: res.type, total: res.total };

  if (run.score >= run.target) {
    winRound(run);
  } else if (run.hands <= 0) {
    const buoy = run.jokers.findIndex((j) => j.id === "bouee");
    if (buoy >= 0 && run.score >= run.target * 0.25) {
      run.jokers.splice(buoy, 1);
      res.saved = true;
      winRound(run, true);
    } else {
      run.phase = "over";
    }
  } else {
    drawTo(run, handSizeOf(run));
  }
  return res;
}

export function discard(run, ids) {
  if (run.phase !== "play" || run.discards <= 0) return false;
  ids = ids.filter((id) => run.hand.includes(id)).slice(0, 5);
  if (!ids.length) return false;
  run.discards -= 1;
  run.hand = run.hand.filter((id) => !ids.includes(id));
  run.pile.push(...ids);
  for (const j of run.jokers) if (j.id === "ferrailleur") j.v = (j.v || 0) + 3 * ids.length;
  drawTo(run, handSizeOf(run));
  return true;
}

// Manche gagnée : calcul des gains (encaissés par collect()).
function winRound(run, saved = false) {
  const lines = [];
  const blind = BLINDS[run.blind];
  lines.push({ label: `${blind.name} battue`, n: blind.reward });
  if (run.hands > 0) lines.push({ label: `Mains restantes (${run.hands})`, n: run.hands });
  const interest = Math.min(5, Math.floor(Math.max(0, run.money) / 5));
  if (interest) lines.push({ label: "Intérêts (1 €$ par tranche de 5, 5 max)", n: interest });
  const gold = run.hand.map((id) => cardById(run, id)).filter((c) => c?.e === "or").length;
  if (gold) lines.push({ label: `Cartes en or en main (${gold})`, n: 3 * gold });
  const lost = [];
  for (const j of run.jokers) {
    const def = implantById(j.id);
    if (def.endRound) {
      const n = def.endRound(run, j);
      if (n) lines.push({ label: def.name, n });
      if (j.dead) lost.push(def.name);
    }
  }
  run.jokers = run.jokers.filter((j) => !j.dead);
  if (run.blind === 2) {
    run.stats.bosses += 1;
    for (const j of run.jokers) if (j.id === "veteran") j.v = (j.v || 0) + 1;
  }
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
  } else {
    run.blind += 1;
  }
  if (finalWin) { run.phase = "won"; return true; }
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

function rollImplant(run, exclude) {
  const roll = rand(run);
  const rarity = roll < 0.7 ? 1 : roll < 0.95 ? 2 : 3;
  const owned = new Set([...run.jokers.map((j) => j.id), ...exclude]);
  let pool = IMPLANTS.filter((x) => x.rarity === rarity && !owned.has(x.id));
  if (!pool.length) pool = IMPLANTS.filter((x) => !owned.has(x.id));
  return pool.length ? pick(run, pool) : null;
}

function rollItem(run, taken) {
  const roll = rand(run);
  if (roll < 0.6) {
    const imp = rollImplant(run, taken);
    if (imp) { taken.push(imp.id); return { kind: "implant", id: imp.id, price: imp.price }; }
  }
  if (roll < 0.85) {
    // Patchs : on favorise un peu les mains les plus jouées
    const favs = Object.entries(run.played).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const hand = favs.length && rand(run) < 0.4 ? favs[0] : pick(run, HAND_IDS.filter((h) => h !== "five" || run.played.five)).toString();
    return { kind: "patch", id: `p_${hand}`, price: 3 };
  }
  return { kind: "hack", id: pick(run, HACKS).id, price: 3 };
}

function openShop(run) {
  run.phase = "shop";
  run.shop = { items: [], reroll: 5 };
  fillShop(run);
  if (run.coupon) {
    const first = run.shop.items.find((it) => it.kind === "implant");
    if (first) { first.price = 0; run.coupon = false; }
  }
}

function fillShop(run) {
  const taken = [];
  run.shop.items = [0, 1, 2].map(() => rollItem(run, taken));
  // une carte améliorée à vendre (on l'ajoute au deck)
  const enh = pick(run, Object.keys(ENH));
  run.shop.card = { r: rint(run, 2, 14), s: rint(run, 0, 3), e: enh, price: 3 + (enh === "verre" || enh === "acier" ? 2 : 1), sold: false };
}

export function reroll(run) {
  if (run.phase !== "shop") return false;
  if (run.freeRerolls > 0) run.freeRerolls -= 1;
  else {
    if (run.money < run.shop.reroll) return false;
    run.money -= run.shop.reroll;
    run.shop.reroll += 1;
  }
  fillShop(run);
  return true;
}

// Achète l'objet n° index de la boutique ("card" pour la carte). Renvoie un message d'erreur ou null.
export function buy(run, index) {
  if (run.phase !== "shop") return "La boutique est fermée.";
  if (index === "card") {
    const c = run.shop.card;
    if (!c || c.sold) return "Déjà vendue.";
    if (run.money < c.price) return "Pas assez d'€$.";
    run.money -= c.price;
    run.deck.push({ id: run.nextId++, r: c.r, s: c.s, e: c.e });
    c.sold = true;
    return null;
  }
  const it = run.shop.items[index];
  if (!it || it.sold) return "Déjà vendu.";
  if (run.money < it.price) return "Pas assez d'€$.";
  if (it.kind === "implant") {
    if (run.jokers.length >= maxJokers(run)) return "Plus d'emplacement d'implant (revends-en un).";
    run.jokers.push({ id: it.id });
  } else {
    if (run.cons.length >= MAX_CONS) return "Plus de place pour un consommable (utilise-en un).";
    run.cons.push(it.id);
  }
  run.money -= it.price;
  it.sold = true;
  return null;
}

export function sellImplant(run, k) {
  const j = run.jokers[k];
  if (!j || run.phase === "over") return 0;
  const n = sellPrice(j);
  run.jokers.splice(k, 1);
  run.money += n;
  return n;
}

export function moveImplant(run, k, dir) {
  const to = k + dir;
  if (to < 0 || to >= run.jokers.length) return false;
  [run.jokers[k], run.jokers[to]] = [run.jokers[to], run.jokers[k]];
  return true;
}

export function sellCons(run, k) {
  if (!run.cons[k]) return 0;
  run.cons.splice(k, 1);
  run.money += 1;
  return 1;
}

export function leaveShop(run) {
  if (run.phase !== "shop") return false;
  run.shop = null;
  run.phase = "select";
  return true;
}

/* ---------- Consommables ---------- */

// Les Hacks qui ciblent des cartes ne s'utilisent que pendant une manche (il faut une main).
export function canUse(run, consId, selected = []) {
  const def = consById(consId);
  if (!def) return false;
  if (def.kind === "patch") return true;
  const [lo, hi] = def.sel;
  if (lo === 0) return def.id !== "h_contrebande" || run.jokers.length < maxJokers(run);
  return run.phase === "play" && selected.length >= lo && selected.length <= hi;
}

export function useCons(run, k, selected = []) {
  const id = run.cons[k];
  const def = consById(id);
  if (!def || !canUse(run, id, selected)) return null;
  run.cons.splice(k, 1);
  const cards = selected.map((cid) => cardById(run, cid)).filter(Boolean);
  let msg = def.name;
  if (def.kind === "patch") {
    run.levels[def.hand] = (run.levels[def.hand] || 1) + 1;
    for (const j of run.jokers) if (j.id === "rubik") j.v = (j.v || 0) + 1;
    msg = `${handById(def.hand).name} passe au niveau ${run.levels[def.hand]}`;
  } else if (["h_neon", "h_chrome", "h_verre", "h_acier", "h_or"].includes(id)) {
    const e = id.slice(2);
    for (const c of cards) c.e = e;
    msg = `${cards.length} carte${cards.length > 1 ? "s" : ""} en ${ENH[e].name}`;
  } else if (def.suit !== undefined) {
    for (const c of cards) c.s = def.suit;
    msg = `${cards.length} carte${cards.length > 1 ? "s" : ""} en ${SUITS[def.suit].name.toLowerCase()}`;
  } else if (id === "h_up") {
    for (const c of cards) c.r = c.r === 14 ? 2 : c.r + 1;
  } else if (id === "h_purge") {
    const gone = new Set(cards.map((c) => c.id));
    run.deck = run.deck.filter((c) => !gone.has(c.id));
    run.hand = run.hand.filter((cid) => !gone.has(cid));
    msg = `${gone.size} carte${gone.size > 1 ? "s" : ""} détruite${gone.size > 1 ? "s" : ""}`;
  } else if (id === "h_clone") {
    const c = cards[0];
    const copy = { id: run.nextId++, r: c.r, s: c.s, e: c.e };
    run.deck.push(copy);
    run.hand.push(copy.id);
    msg = `Copie : ${cardName(c)}`;
  } else if (id === "h_mutation") {
    const [a, b] = cards;
    a.r = b.r; a.s = b.s; a.e = b.e;
    msg = `Mutation : ${cardName(a)}`;
  } else if (id === "h_double") {
    const gain = Math.min(20, Math.max(0, run.money));
    run.money += gain;
    msg = `+${gain} €$`;
  } else if (id === "h_contrebande") {
    const pool = IMPLANTS.filter((x) => x.rarity === 1 && !run.jokers.some((j) => j.id === x.id));
    const imp = pool.length ? pick(run, pool) : null;
    if (imp) { run.jokers.push({ id: imp.id }); msg = `Implant obtenu : ${imp.name}`; } else msg = "Aucun implant disponible";
  }
  if (run.phase === "play") sortHand(run);
  return msg;
}

/* ---------- Fin de partie : récompenses pour l'arcade ---------- */

// Crédits : base selon la mise atteinte + un pourcentage de la fortune (0,5 % par mise, 5 % max) ; pièces bleues si victoire.
export function runRewards(run) {
  const ante = run.phase === "won" ? run.ante - 1 : run.ante;     // mise atteinte
  const won = run.ante > FINAL_ANTE;                                  // boss de la mise 8 battu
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
