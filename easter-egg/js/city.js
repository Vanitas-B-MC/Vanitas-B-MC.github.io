// js/city.js — logique de « Cité des Âges », le city builder de l'arcade (aucun dessin ici : voir city-art.js).
//
// Une carte de N × N cases vue en isométrique. On part d'un foyer de tribu à la préhistoire et on fait grandir la ville
// à travers 8 ères jusqu'au Cyberpunk. Chaque ère débloque de nouveaux bâtiments et transforme l'apparence des maisons,
// des routes et du centre-ville.
//
// Le temps avance par « mois » (un tick). À chaque mois :
//   1. l'énergie produite est comparée à la demande (à partir de l'ère industrielle) ;
//   2. les bâtiments produisent selon les travailleurs disponibles, leur site (forêt, roche, minerai…) et l'énergie ;
//   3. la population mange, paie l'impôt, et chaque maison grandit ou se vide selon son bonheur ;
//   4. une maison monte de niveau (1 à 3) quand assez de services la couvrent (eau, culte, santé, école…).

import { makePost } from "./city-feed.js";

export const N = 44;                      // taille de la carte
export const SAVE_VERSION = 1;

/* ===================== Terrain ===================== */

export const T = { GRASS: 0, WATER: 1, FOREST: 2, ROCK: 3, ORE: 4, SAND: 5 };
export const TERRAIN_NAMES = ["Prairie", "Eau", "Forêt", "Roche", "Filon de minerai", "Sable"];

/* ===================== Ères ===================== */

export const ERAS = [
  { id: "stone", name: "Préhistoire", short: "Préhistoire", year: -10000, tax: 0.3, cap: 5 },
  { id: "antiq", name: "Antiquité", short: "Antiquité", year: -800, tax: 0.5, cap: 8 },
  { id: "medieval", name: "Moyen Âge", short: "Moyen Âge", year: 900, tax: 0.8, cap: 11 },
  { id: "renais", name: "Renaissance", short: "Renaissance", year: 1500, tax: 1.2, cap: 14 },
  { id: "indus", name: "Ère industrielle", short: "Industrielle", year: 1820, tax: 1.9, cap: 20 },
  { id: "modern", name: "Ère moderne", short: "Moderne", year: 1950, tax: 2.8, cap: 27 },
  { id: "digital", name: "Ère numérique", short: "Numérique", year: 2005, tax: 4, cap: 35 },
  { id: "cyber", name: "Cyberpunk", short: "Cyberpunk", year: 2077, tax: 6, cap: 46 }
];

// Ce qu'il faut pour passer à l'ère suivante (index = ère visée). `pop` est un seuil, le reste est dépensé.
export const ADVANCE = [
  null,
  { pop: 40, cost: { know: 120, wood: 150, stone: 60 } },
  { pop: 150, cost: { know: 1500, stone: 900, gold: 900 } },
  { pop: 400, cost: { know: 5000, stone: 2000, metal: 250, gold: 5000 } },
  { pop: 900, cost: { know: 25000, metal: 3000, gold: 40000 } },
  { pop: 2000, cost: { know: 120000, metal: 9000, gold: 400000 } },
  { pop: 4000, cost: { know: 500000, metal: 35000, gold: 1500000 } },
  { pop: 7000, cost: { know: 2500000, metal: 120000, gold: 6000000 } }
];

/* ===================== Ressources et services ===================== */

export const RES = ["food", "wood", "stone", "metal", "gold", "know"];
export const RES_NAMES = { food: "Nourriture", wood: "Bois", stone: "Pierre", metal: "Métal", gold: "Or", know: "Savoir", energy: "Énergie" };
export const RES_ICONS = { food: "🌾", wood: "🪵", stone: "🪨", metal: "⚙️", gold: "🪙", know: "📜", energy: "⚡" };

export const NEEDS = ["eau", "foi", "sante", "savoir", "loisir", "commerce", "ordre"];
export const NEED_NAMES = { eau: "Eau", foi: "Culte", sante: "Santé", savoir: "Éducation", loisir: "Loisirs", commerce: "Commerce", ordre: "Sécurité", pompiers: "Pompiers" };
export const COVERS = [...NEEDS, "pompiers"];   // « pompiers » protège des incendies mais ne compte pas pour le niveau des maisons

/* ===================== Biomes (type de carte) ===================== */

export const BIOMES = [
  { id: "plaine", name: "Plaines", desc: "Une rivière, un lac, des forêts et des collines : la carte équilibrée." },
  { id: "archipel", name: "Archipel", desc: "Des îles et beaucoup d'eau : idéal pour les ports et les éoliennes en mer, mais la place est rare." },
  { id: "montagnes", name: "Montagnes", desc: "Roches et filons en abondance, peu d'eau : parfait pour l'industrie." },
  { id: "desert", name: "Désert", desc: "Sable à perte de vue et quelques oasis : le bois est rare, chaque arbre compte." }
];
export const BIOME_IDS = BIOMES.map((b) => b.id);

/* ===================== Saisons ===================== */

export const SEASONS = ["Hiver", "Printemps", "Été", "Automne"];
export const seasonOf = (S) => Math.floor(((S.month % 12) + 1) % 12 / 3);   // décembre, janvier, février = hiver
const SEASON_FOOD = [0.75, 1, 1.05, 1.15];

/* ===================== Décrets ===================== */

// Lois qu'on active dans l'onglet « Décrets ». Le nombre de décrets actifs dépend de l'ère.
// Effets : happy (bonheur), prod (multiplicateurs par ressource), all (toute la production), tax (impôts), fire (risque
// d'incendie), growth (croissance), pol (pollution), energy (demande d'énergie), workers (main-d'œuvre),
// gold / goldPop (coût mensuel fixe / par habitant).
export const LAWS = [
  { id: "hunt", era: 0, name: "Rites de chasse", desc: "+20 % de nourriture, mais les habitants s'épuisent.", fx: { prod: { food: 1.2 }, happy: -3 } },
  { id: "elders", era: 0, name: "Conseil des anciens", desc: "+25 % de savoir et un peu plus de bonheur.", fx: { prod: { know: 1.25 }, happy: 2, gold: 1 } },
  { id: "circus", era: 1, name: "Du pain et des jeux", desc: "+8 de bonheur. Coûte de l'or chaque mois selon la population.", fx: { happy: 8, goldPop: 0.02 } },
  { id: "corvee", era: 1, name: "Corvée", desc: "+30 % de bois et de pierre, −6 de bonheur.", fx: { prod: { wood: 1.3, stone: 1.3 }, happy: -6 } },
  { id: "tithe", era: 2, name: "Dîme", desc: "+30 % d'impôts, −4 de bonheur.", fx: { tax: 1.3, happy: -4 } },
  { id: "watch", era: 2, name: "Guet de nuit", desc: "Les incendies sont trois fois plus rares. Coûte de l'or.", fx: { fire: 0.33, goldPop: 0.01 } },
  { id: "patron", era: 3, name: "Mécénat", desc: "+35 % de savoir. Coûte de l'or selon la population.", fx: { prod: { know: 1.35 }, goldPop: 0.05 } },
  { id: "explore", era: 3, name: "Grandes découvertes", desc: "+20 % d'or produit par les bâtiments et des caravanes plus généreuses.", fx: { prod: { gold: 1.2 }, caravan: 2 } },
  { id: "eight", era: 4, name: "Journée de 8 heures", desc: "+7 de bonheur, mais −8 % de production.", fx: { happy: 7, all: 0.92 } },
  { id: "fordism", era: 4, name: "Travail à la chaîne", desc: "+30 % de métal, +30 % de pollution, −3 de bonheur.", fx: { prod: { metal: 1.3 }, pol: 1.3, happy: -3 } },
  { id: "school", era: 5, name: "École obligatoire", desc: "+40 % de savoir. Coûte de l'or selon la population.", fx: { prod: { know: 1.4 }, goldPop: 0.08 } },
  { id: "green", era: 5, name: "Normes écologiques", desc: "−50 % de pollution, −5 % de production.", fx: { pol: 0.5, all: 0.95 } },
  { id: "remote", era: 6, name: "Télétravail", desc: "+5 de bonheur et −15 % de demande d'énergie.", fx: { happy: 5, energy: 0.85 } },
  { id: "ubi", era: 6, name: "Revenu universel", desc: "+12 de bonheur et une croissance plus rapide. Coûte cher.", fx: { happy: 12, growth: 1.3, goldPop: 0.4 } },
  { id: "implants", era: 7, name: "Implants pour tous", desc: "+30 % de main-d'œuvre, −3 de bonheur.", fx: { workers: 1.3, happy: -3 } },
  { id: "corpo", era: 7, name: "Corporatocratie", desc: "+60 % d'impôts et +20 % d'or, mais −10 de bonheur.", fx: { tax: 1.6, prod: { gold: 1.2 }, happy: -10 } }
];
export const LAW_BY_ID = Object.fromEntries(LAWS.map((l) => [l.id, l]));
export const lawSlots = (era) => 1 + Math.floor((era + 1) / 2);   // 1, 2, 2, 3, 3, 4, 4, 5

export function lawMods(S) {
  const m = { happy: 0, prod: {}, all: 1, tax: 1, fire: 1, growth: 1, pol: 1, energy: 1, workers: 1, gold: 0, goldPop: 0, caravan: 1 };
  for (const id of S.laws || []) {
    const fx = LAW_BY_ID[id]?.fx;
    if (!fx) continue;
    for (const [k, v] of Object.entries(fx)) {
      if (k === "prod") for (const [r, x] of Object.entries(v)) m.prod[r] = (m.prod[r] || 1) * x;
      else if (k === "happy" || k === "gold" || k === "goldPop") m[k] += v;
      else m[k] *= v;
    }
  }
  return m;
}
export function lawCost(S, pop) {
  const m = lawMods(S);
  return m.gold + m.goldPop * pop;
}
export function toggleLaw(S, W, id) {
  const law = LAW_BY_ID[id];
  if (!law) return "";
  S.laws = S.laws || [];
  if (S.laws.includes(id)) { S.laws = S.laws.filter((x) => x !== id); W.dirty = true; return `Décret abrogé : ${law.name}.`; }
  if (law.era > S.era) return `Disponible à l'ère « ${ERAS[law.era].name} ».`;
  if (S.laws.length >= lawSlots(S.era)) return `Tu ne peux avoir que ${lawSlots(S.era)} décret${lawSlots(S.era) > 1 ? "s" : ""} actif${lawSlots(S.era) > 1 ? "s" : ""} à cette ère.`;
  S.laws.push(id);
  S.stats.laws = (S.stats.laws || 0) + 1;
  W.dirty = true;
  return `Décret promulgué : ${law.name} !`;
}

/* ===================== Marché (échanges contre de l'or) ===================== */

export const TRADE_RES = ["food", "wood", "stone", "metal", "know"];
const TRADE_BASE = { food: 0.6, wood: 1, stone: 1.5, metal: 6, know: 4 };
const TRADE_ERA = [1, 1.5, 2.5, 4, 8, 15, 30, 60];
export function tradePrices(S, res) {
  const p = TRADE_BASE[res] * TRADE_ERA[S.era];
  return { buy: p * 1.25, sell: p * 0.6 };
}
export const tradeStep = (S) => [10, 20, 50, 100, 250, 500, 1000, 2500][S.era];
export const canTrade = (W) => W.hasCommerce;
// qty > 0 : acheter, qty < 0 : vendre. Renvoie un message.
export function trade(S, W, res, qty) {
  if (!canTrade(W)) return "Il faut un bâtiment de commerce (marché, port, halle…) pour échanger.";
  const { buy, sell } = tradePrices(S, res);
  if (qty > 0) {
    const price = Math.ceil(buy * qty);
    if (S.res.gold < price) return "Pas assez d'or.";
    S.res.gold -= price; S.res[res] += qty;
    S.stats.trades = (S.stats.trades || 0) + 1;
    return `+${qty} ${RES_NAMES[res].toLowerCase()} (−${price} or)`;
  }
  const n = Math.min(-qty, Math.floor(S.res[res]));
  if (n <= 0) return `Pas de ${RES_NAMES[res].toLowerCase()} à vendre.`;
  const gain = Math.floor(sell * n);
  S.res[res] -= n; S.res.gold += gain;
  S.stats.trades = (S.stats.trades || 0) + 1;
  return `−${n} ${RES_NAMES[res].toLowerCase()} (+${gain} or)`;
}

export const CATS = [
  ["house", "Habitat"], ["food", "Nourriture"], ["prod", "Production"], ["service", "Services"],
  ["energy", "Énergie"], ["public", "Réseaux"], ["tourism", "Tourisme"], ["decor", "Décor"], ["wonder", "Merveilles"]
];

// Coût d'une case de route selon l'ère.
export const ROAD_COST = [{ wood: 1 }, { stone: 1 }, { stone: 2 }, { stone: 2 }, { gold: 5 }, { gold: 8 }, { gold: 12 }, { gold: 18 }];
export const ROAD_NAMES = ["Sentier", "Voie pavée", "Chemin empierré", "Rue pavée", "Rue", "Route", "Avenue", "Voie néon"];

/* ===================== Bâtiments =====================
   size : côté en cases · cost : coût · jobs : emplois · prod / use : par mois (avec tous les travailleurs)
   energy : + produit / − consomme · cover : services apportés dans un rayon r · happy : bonus de bonheur local (décor)
   pol : pollution dans un rayon · site : besoin d'un terrain voisin · cap : habitants (maisons) · h : hauteur du dessin */

const B = (o) => ({ size: 1, cost: {}, jobs: 0, prod: {}, use: {}, energy: 0, cover: [], r: 0, happy: 0, hr: 0, pol: 0, pr: 0, h: 60, ...o });

export const BUILDINGS = [
  // ---------- Préhistoire ----------
  B({ id: "center", era: 0, cat: "special", size: 2, name: "Centre de la cité", desc: "Le cœur de la ville. Son aspect change à chaque ère.", happy: 6, hr: 5, prod: { know: 0.5 }, h: 150, fixed: true }),
  B({ id: "house", era: 0, cat: "house", name: "Habitation", desc: "Accueille des habitants. Monte de niveau quand elle est couverte par assez de services.", cost: { wood: 6 }, cap: 1, h: 230 }),
  B({ id: "hunter", era: 0, cat: "food", name: "Camp de chasseurs", desc: "Chasse dans les forêts proches (rayon 3) : plus il y a d'arbres, plus il rapporte.", cost: { wood: 12 }, jobs: 2, prod: { food: 3.2 }, site: { t: T.FOREST, r: 3, need: 0 }, h: 40 }),
  B({ id: "gather", era: 0, cat: "food", name: "Cueilleurs", desc: "Récoltent baies et racines. Rendement modeste mais sûr.", cost: { wood: 8 }, jobs: 2, prod: { food: 2 }, h: 34 }),
  B({ id: "lumber", era: 0, cat: "prod", name: "Bûcheron", desc: "Coupe du bois. Doit être à 2 cases d'une forêt. Gratuit, pour ne jamais rester bloqué sans bois.", cost: {}, jobs: 2, prod: { wood: 2.6 }, site: { t: T.FOREST, r: 2, need: 1 }, h: 40 }),
  B({ id: "stonecut", era: 0, cat: "prod", name: "Tailleur de pierre", desc: "Extrait de la pierre. Doit être à 2 cases d'une roche.", cost: { wood: 12 }, jobs: 2, prod: { stone: 1.6 }, site: { t: T.ROCK, r: 2, need: 1 }, h: 36 }),
  B({ id: "shaman", era: 0, cat: "service", name: "Hutte du chaman", desc: "Produit du savoir et apporte le culte.", cost: { wood: 18, stone: 6 }, jobs: 1, prod: { know: 0.8 }, cover: ["foi"], r: 5, h: 60 }),
  B({ id: "fire", era: 0, cat: "service", name: "Feu de camp", desc: "Lieu de rassemblement : apporte les loisirs.", cost: { wood: 8 }, cover: ["loisir"], r: 4, h: 34 }),
  B({ id: "healer", era: 0, cat: "service", name: "Guérisseuse", desc: "Plantes et remèdes : apporte la santé.", cost: { wood: 15, stone: 4 }, jobs: 1, cover: ["sante"], r: 5, h: 44 }),
  B({ id: "totem", era: 0, cat: "decor", name: "Totem", desc: "Embellit le voisinage.", cost: { wood: 10 }, happy: 4, hr: 2, h: 56 }),
  B({ id: "w0", era: 0, cat: "wonder", size: 2, name: "Cercle de pierres", desc: "Merveille : +5 de bonheur partout, du savoir, et le culte dans un grand rayon.", cost: { stone: 110, wood: 60 }, prod: { know: 2 }, cover: ["foi"], r: 9, wonder: 5, h: 60 }),

  // ---------- Antiquité ----------
  B({ id: "farm", era: 1, cat: "food", size: 2, name: "Ferme", desc: "Champs cultivés. Rapporte beaucoup de nourriture.", cost: { wood: 25, stone: 10 }, jobs: 4, prod: { food: 10 }, h: 50 }),
  B({ id: "fishery", era: 1, cat: "food", name: "Pêcherie", desc: "Doit toucher l'eau.", cost: { wood: 20 }, jobs: 2, prod: { food: 5.5 }, site: { t: T.WATER, r: 1, need: 1 }, h: 44 }),
  B({ id: "well", era: 1, cat: "service", name: "Puits", desc: "Apporte l'eau.", cost: { stone: 12 }, cover: ["eau"], r: 4, h: 34 }),
  B({ id: "market", era: 1, cat: "service", name: "Marché", desc: "Commerce et un peu d'or.", cost: { wood: 30, stone: 15 }, jobs: 3, prod: { gold: 3 }, cover: ["commerce"], r: 5, h: 44 }),
  B({ id: "temple", era: 1, cat: "service", name: "Temple", desc: "Grand rayon de culte.", cost: { stone: 70, gold: 20 }, jobs: 2, prod: { know: 1 }, cover: ["foi"], r: 7, h: 70 }),
  B({ id: "library", era: 1, cat: "service", name: "Bibliothèque", desc: "Beaucoup de savoir et l'éducation.", cost: { stone: 50, wood: 30, gold: 30 }, jobs: 3, prod: { know: 3.5 }, cover: ["savoir"], r: 5, h: 64 }),
  B({ id: "baths", era: 1, cat: "service", name: "Thermes", desc: "Apportent la santé.", cost: { stone: 80, gold: 40 }, jobs: 2, cover: ["sante"], r: 7, h: 54 }),
  B({ id: "amphi", era: 1, cat: "service", size: 2, name: "Amphithéâtre", desc: "Loisirs dans un grand rayon, un peu d'or.", cost: { stone: 140, gold: 60 }, jobs: 3, prod: { gold: 2 }, cover: ["loisir"], r: 8, h: 60 }),
  B({ id: "garden", era: 1, cat: "decor", name: "Jardin", desc: "Embellit et réduit la pollution.", cost: { wood: 4, gold: 8 }, happy: 5, hr: 2, pol: -1, pr: 2, h: 40 }),
  B({ id: "statue", era: 1, cat: "decor", name: "Statue", desc: "Embellit le voisinage.", cost: { stone: 25 }, happy: 6, hr: 3, h: 70 }),
  B({ id: "w1", era: 1, cat: "wonder", size: 2, name: "Grande Pyramide", desc: "Merveille : +6 de bonheur partout et de l'or chaque mois.", cost: { stone: 480, gold: 280 }, prod: { gold: 8 }, wonder: 6, h: 110 }),

  // ---------- Moyen Âge ----------
  B({ id: "mine", era: 2, cat: "prod", name: "Mine", desc: "Extrait du métal. Doit être à 2 cases d'un filon.", cost: { wood: 40, stone: 30 }, jobs: 4, prod: { metal: 1.8 }, site: { t: T.ORE, r: 2, need: 1 }, h: 50 }),
  B({ id: "forge", era: 2, cat: "prod", name: "Forge", desc: "Transforme bois et métal en or.", cost: { stone: 40, wood: 30 }, jobs: 3, use: { wood: 1, metal: 0.5 }, prod: { gold: 7 }, h: 56 }),
  B({ id: "mill", era: 2, cat: "food", name: "Moulin", desc: "Moulin à vent : nourriture.", cost: { wood: 60, stone: 20 }, jobs: 2, prod: { food: 6 }, h: 90 }),
  B({ id: "guard", era: 2, cat: "service", name: "Tour de garde", desc: "Apporte la sécurité.", cost: { stone: 60 }, jobs: 2, cover: ["ordre"], r: 6, h: 90 }),
  B({ id: "tavern", era: 2, cat: "service", name: "Taverne", desc: "Loisirs et un peu d'or.", cost: { wood: 50, stone: 20 }, jobs: 2, prod: { gold: 3 }, cover: ["loisir"], r: 6, h: 60 }),
  B({ id: "abbey", era: 2, cat: "service", size: 2, name: "Abbaye", desc: "Culte dans un très grand rayon et beaucoup de savoir.", cost: { stone: 260, wood: 80, gold: 100 }, jobs: 4, prod: { know: 6 }, cover: ["foi"], r: 9, h: 140 }),
  B({ id: "w2", era: 2, cat: "wonder", size: 2, name: "Château fort", desc: "Merveille : +6 de bonheur partout et la sécurité dans un immense rayon.", cost: { stone: 1100, metal: 140, gold: 550 }, cover: ["ordre"], r: 14, wonder: 6, h: 150 }),

  // ---------- Renaissance ----------
  B({ id: "workshop", era: 3, cat: "prod", name: "Atelier", desc: "Artisans : transforme le bois en or et en savoir.", cost: { wood: 80, stone: 60, gold: 100 }, jobs: 4, use: { wood: 1.5 }, prod: { gold: 9, know: 1.5 }, h: 64 }),
  B({ id: "bank", era: 3, cat: "service", name: "Banque", desc: "Beaucoup d'or et du commerce.", cost: { stone: 200, metal: 40, gold: 300 }, jobs: 4, prod: { gold: 16 }, cover: ["commerce"], r: 7, h: 80 }),
  B({ id: "theater", era: 3, cat: "service", name: "Théâtre", desc: "Loisirs dans un grand rayon.", cost: { stone: 180, gold: 250 }, jobs: 3, prod: { gold: 4 }, cover: ["loisir"], r: 9, h: 84 }),
  B({ id: "hospice", era: 3, cat: "service", name: "Hôtel-Dieu", desc: "Santé dans un grand rayon.", cost: { stone: 160, gold: 200 }, jobs: 4, cover: ["sante"], r: 9, h: 80 }),
  B({ id: "univ", era: 3, cat: "service", size: 2, name: "Université", desc: "Énormément de savoir et l'éducation.", cost: { stone: 400, metal: 60, gold: 600 }, jobs: 6, prod: { know: 18 }, cover: ["savoir"], r: 10, h: 130 }),
  B({ id: "fountain", era: 3, cat: "decor", name: "Fontaine", desc: "Embellit et apporte l'eau autour.", cost: { stone: 40, gold: 40 }, happy: 6, hr: 3, cover: ["eau"], r: 3, h: 50 }),
  B({ id: "w3", era: 3, cat: "wonder", size: 2, name: "Grand Dôme", desc: "Merveille : +7 de bonheur partout et beaucoup de savoir.", cost: { stone: 1900, metal: 280, gold: 2300 }, prod: { know: 15 }, wonder: 7, h: 170 }),

  // ---------- Ère industrielle ----------
  B({ id: "coal", era: 4, cat: "energy", size: 2, name: "Centrale à charbon", desc: "Beaucoup d'énergie mais pollue énormément. Brûle de la pierre (charbon).", cost: { metal: 200, stone: 300, gold: 800 }, jobs: 6, use: { stone: 2 }, energy: 90, pol: 4, pr: 6, h: 150 }),
  B({ id: "factory", era: 4, cat: "prod", size: 2, name: "Usine", desc: "Produit du métal et de l'or avec du bois. Pollue.", cost: { metal: 250, stone: 200, gold: 900 }, jobs: 12, use: { wood: 2 }, prod: { metal: 5, gold: 22 }, energy: -12, pol: 3, pr: 5, h: 140 }),
  B({ id: "station", era: 4, cat: "service", size: 2, transit: 0.3, tr: 10, name: "Gare", desc: "Commerce dans un grand rayon et de l'or.", cost: { metal: 200, stone: 300, gold: 1000 }, jobs: 6, prod: { gold: 14 }, cover: ["commerce"], r: 10, energy: -5, h: 100 }),
  B({ id: "watertower", era: 4, cat: "service", name: "Château d'eau", desc: "L'eau dans un grand rayon.", cost: { metal: 60, stone: 80, gold: 300 }, cover: ["eau"], r: 9, energy: -2, h: 110 }),
  B({ id: "police", era: 4, cat: "service", name: "Commissariat", desc: "Sécurité dans un grand rayon.", cost: { stone: 150, gold: 400 }, jobs: 4, cover: ["ordre"], r: 9, energy: -2, h: 70 }),
  B({ id: "school", era: 4, cat: "service", name: "École", desc: "Éducation et savoir.", cost: { stone: 150, gold: 350 }, jobs: 4, prod: { know: 8 }, cover: ["savoir"], r: 8, energy: -2, h: 70 }),
  B({ id: "w4", era: 4, cat: "wonder", size: 2, name: "Tour de fer", desc: "Merveille : +8 de bonheur partout et beaucoup d'or.", cost: { metal: 2600, gold: 20000 }, prod: { gold: 50 }, wonder: 8, h: 260 }),

  // ---------- Ère moderne ----------
  B({ id: "wind", era: 5, cat: "energy", name: "Éolienne", desc: "Énergie propre.", cost: { metal: 60, gold: 300 }, energy: 14, h: 130 }),
  B({ id: "nuclear", era: 5, cat: "energy", size: 2, name: "Centrale nucléaire", desc: "Énormément d'énergie, mais coûte cher à entretenir.", cost: { metal: 1200, gold: 9000 }, jobs: 12, use: { gold: 40 }, energy: 450, h: 150 }),
  B({ id: "recycle", era: 5, cat: "public", trashProc: 70, name: "Centre de recyclage", desc: "Récupère du métal et réduit un peu la pollution autour.", cost: { metal: 150, gold: 3000 }, jobs: 6, prod: { metal: 14 }, pol: -1, pr: 3, energy: -15, h: 70 }),
  B({ id: "lab", era: 5, cat: "prod", name: "Laboratoire", desc: "Beaucoup de savoir.", cost: { metal: 200, gold: 2500 }, jobs: 6, prod: { know: 40 }, energy: -12, h: 90 }),
  B({ id: "hospital", era: 5, cat: "service", size: 2, name: "Hôpital", desc: "Santé dans un très grand rayon.", cost: { metal: 400, gold: 4000 }, jobs: 10, cover: ["sante"], r: 13, energy: -20, h: 120 }),
  B({ id: "stadium", era: 5, cat: "service", size: 2, name: "Stade", desc: "Loisirs dans un immense rayon, et de l'or.", cost: { metal: 600, gold: 5000 }, jobs: 8, prod: { gold: 30 }, cover: ["loisir"], r: 14, energy: -20, h: 80 }),
  B({ id: "mall", era: 5, cat: "service", size: 2, name: "Centre commercial", desc: "Commerce et beaucoup d'or.", cost: { metal: 400, gold: 4500 }, jobs: 14, prod: { gold: 60 }, cover: ["commerce"], r: 10, energy: -25, h: 80 }),
  B({ id: "park", era: 5, cat: "decor", name: "Parc urbain", desc: "Embellit beaucoup et absorbe la pollution.", cost: { gold: 500 }, happy: 8, hr: 4, pol: -3, pr: 4, h: 50 }),
  B({ id: "w5", era: 5, cat: "wonder", size: 2, name: "Tour Horizon", desc: "Merveille : gratte-ciel record. +8 de bonheur partout et énormément d'or.", cost: { metal: 8000, gold: 120000 }, prod: { gold: 200 }, wonder: 8, h: 330 }),

  // ---------- Ère numérique ----------
  B({ id: "solar", era: 6, cat: "energy", name: "Ferme solaire", desc: "Énergie propre et fiable.", cost: { metal: 100, gold: 1200 }, energy: 32, h: 40 }),
  B({ id: "vfarm", era: 6, cat: "food", name: "Ferme verticale", desc: "Énormément de nourriture sur une seule case.", cost: { metal: 600, gold: 6000 }, jobs: 8, prod: { food: 70 }, energy: -30, h: 170 }),
  B({ id: "metro", era: 6, cat: "public", transit: 0.5, tr: 12, name: "Station de métro", desc: "Commerce, de l'or, et réduit la pollution autour.", cost: { metal: 500, gold: 5000 }, jobs: 4, prod: { gold: 20 }, cover: ["commerce"], r: 12, pol: -2, pr: 6, energy: -15, h: 60 }),
  B({ id: "datacenter", era: 6, cat: "prod", size: 2, name: "Data center", desc: "Énormément de savoir et de l'or. Très gourmand en énergie.", cost: { metal: 1500, gold: 15000 }, jobs: 10, prod: { know: 120, gold: 80 }, energy: -120, h: 90 }),
  B({ id: "campus", era: 6, cat: "service", size: 2, name: "Campus tech", desc: "Or, savoir et éducation dans un grand rayon.", cost: { metal: 1200, gold: 12000 }, jobs: 20, prod: { gold: 160, know: 40 }, cover: ["savoir"], r: 12, energy: -60, h: 170 }),
  B({ id: "w6", era: 6, cat: "wonder", size: 2, name: "Spatioport", desc: "Merveille : une fusée vers les étoiles. +8 de bonheur partout et énormément de savoir.", cost: { metal: 20000, gold: 400000 }, prod: { know: 300 }, wonder: 8, h: 300 }),

  // ---------- Cyberpunk ----------
  B({ id: "fusion", era: 7, cat: "energy", size: 2, name: "Réacteur à fusion", desc: "Une énergie presque illimitée.", cost: { metal: 6000, gold: 80000 }, jobs: 10, use: { gold: 200 }, energy: 2600, h: 170 }),
  B({ id: "arco", era: 7, cat: "house", size: 2, name: "Arcologie", desc: "Une ville dans une tour : loge huit fois plus d'habitants qu'une habitation.", cost: { metal: 8000, gold: 120000 }, cap: 8, energy: -60, h: 380 }),
  B({ id: "nightmarket", era: 7, cat: "service", name: "Marché de nuit", desc: "Commerce et beaucoup d'or.", cost: { metal: 400, gold: 12000 }, jobs: 8, prod: { gold: 120 }, cover: ["commerce"], r: 10, energy: -20, h: 70 }),
  B({ id: "braindance", era: 7, cat: "service", name: "Club de braindance", desc: "Loisirs et énormément d'or.", cost: { metal: 800, gold: 20000 }, jobs: 6, prod: { gold: 150 }, cover: ["loisir"], r: 12, energy: -40, h: 130 }),
  B({ id: "ripper", era: 7, cat: "service", name: "Charcudoc", desc: "Implants et soins : santé et or.", cost: { metal: 600, gold: 15000 }, jobs: 4, prod: { gold: 80 }, cover: ["sante"], r: 11, energy: -20, h: 70 }),
  B({ id: "drones", era: 7, cat: "service", name: "Hub de drones", desc: "Sécurité dans un immense rayon.", cost: { metal: 1500, gold: 30000 }, jobs: 6, cover: ["ordre"], r: 15, energy: -40, h: 120 }),
  B({ id: "aicore", era: 7, cat: "prod", size: 2, name: "Noyau IA", desc: "Une intelligence artificielle qui produit un savoir colossal.", cost: { metal: 10000, gold: 200000 }, jobs: 12, prod: { know: 1500 }, energy: -400, h: 200 }),
  B({ id: "nanofab", era: 7, cat: "prod", size: 2, name: "Nano-fabrique", desc: "Des essaims de nanomachines assemblent du métal à partir de rien (ou presque).", cost: { metal: 3000, gold: 60000 }, jobs: 10, prod: { metal: 220 }, energy: -150, h: 120 }),
  B({ id: "holo", era: 7, cat: "decor", name: "Hologramme", desc: "Embellit beaucoup le quartier.", cost: { gold: 3000 }, happy: 10, hr: 4, energy: -5, h: 120 }),
  // ===== Bâtiments ajoutés (deuxième vague) =====
  B({ id: "pen", era: 0, cat: "food", name: "Enclos à bétail", desc: "Les premières bêtes domestiquées : de la nourriture régulière.", cost: { wood: 20 }, jobs: 2, prod: { food: 3.6 }, h: 40 }),
  B({ id: "cave", era: 0, cat: "service", name: "Grotte peinte", desc: "Fresques et récits autour du feu : savoir et loisirs. Doit toucher une roche.", cost: { wood: 10, stone: 10 }, jobs: 1, prod: { know: 1.2 }, cover: ["loisir"], r: 4, site: { t: T.ROCK, r: 1, need: 1 }, h: 44 }),
  B({ id: "potter", era: 0, cat: "prod", name: "Potier", desc: "Poteries échangées avec les tribus voisines : les premières richesses.", cost: { wood: 15, stone: 5 }, jobs: 2, prod: { gold: 1.2 }, h: 40 }),
  B({ id: "port", era: 1, cat: "service", name: "Port antique", desc: "Galères et comptoirs : or et commerce. Doit toucher l'eau.", cost: { wood: 60, stone: 40 }, jobs: 4, prod: { gold: 6 }, cover: ["commerce"], r: 6, site: { t: T.WATER, r: 1, need: 1 }, h: 70 }),
  B({ id: "aqueduct", era: 1, cat: "service", name: "Aqueduc", desc: "Amène l'eau dans un très grand rayon.", cost: { stone: 120, gold: 40 }, cover: ["eau"], r: 8, h: 60 }),
  B({ id: "vineyard", era: 1, cat: "food", size: 2, name: "Vignoble", desc: "Raisin et vin : nourriture et or.", cost: { wood: 30, stone: 10 }, jobs: 3, prod: { food: 4, gold: 4 }, h: 40 }),
  B({ id: "scriptorium", era: 2, cat: "service", name: "Scriptorium", desc: "Les moines copient les livres : savoir et éducation.", cost: { stone: 90, wood: 40, gold: 60 }, jobs: 3, prod: { know: 5 }, cover: ["savoir"], r: 6, h: 70 }),
  B({ id: "sheep", era: 2, cat: "food", size: 2, name: "Bergerie", desc: "Moutons et laine : nourriture et un peu d'or.", cost: { wood: 70, stone: 20 }, jobs: 3, prod: { food: 6, gold: 2 }, h: 40 }),
  B({ id: "hall", era: 2, cat: "service", size: 2, name: "Halle marchande", desc: "Grand marché couvert : beaucoup d'or et du commerce.", cost: { wood: 120, stone: 120, gold: 100 }, jobs: 5, prod: { gold: 10 }, cover: ["commerce"], r: 8, h: 70 }),
  B({ id: "observatory", era: 3, cat: "prod", name: "Observatoire", desc: "Les savants scrutent le ciel : beaucoup de savoir.", cost: { stone: 250, metal: 40, gold: 400 }, jobs: 3, prod: { know: 12 }, h: 90 }),
  B({ id: "press", era: 3, cat: "prod", name: "Imprimerie", desc: "Livres et journaux : savoir et or. Consomme du bois (papier).", cost: { stone: 150, wood: 100, gold: 300 }, jobs: 4, use: { wood: 1 }, prod: { know: 6, gold: 8 }, h: 70 }),
  B({ id: "formal", era: 3, cat: "decor", size: 2, name: "Jardin à la française", desc: "Allées, bassins et buis taillés : énorme bonus de bonheur, absorbe la pollution.", cost: { stone: 150, gold: 500 }, happy: 10, hr: 4, pol: -2, pr: 4, h: 40 }),
  B({ id: "sawmill", era: 4, cat: "prod", name: "Scierie", desc: "Une scie à vapeur : énormément de bois. Doit être à 3 cases d'une forêt.", cost: { metal: 80, stone: 100, gold: 500 }, jobs: 6, prod: { wood: 10 }, energy: -4, site: { t: T.FOREST, r: 3, need: 1 }, h: 70 }),
  B({ id: "steel", era: 4, cat: "prod", size: 2, name: "Aciérie", desc: "Hauts-fourneaux : beaucoup de métal, mais une pollution énorme.", cost: { metal: 300, stone: 400, gold: 1500 }, jobs: 14, use: { stone: 2 }, prod: { metal: 14 }, energy: -20, pol: 4, pr: 5, h: 130 }),
  B({ id: "firehouse", era: 4, cat: "service", name: "Caserne de pompiers", desc: "Aucun incendie ne démarre dans son rayon, et les feux voisins sont éteints très vite.", cost: { stone: 150, gold: 500 }, jobs: 4, cover: ["pompiers"], r: 10, energy: -2, h: 70 }),
  B({ id: "cinema", era: 5, cat: "service", name: "Cinéma", desc: "Loisirs dans un grand rayon et de l'or.", cost: { metal: 150, gold: 3000 }, jobs: 4, prod: { gold: 25 }, cover: ["loisir"], r: 10, energy: -8, h: 70 }),
  B({ id: "hydro", era: 5, cat: "energy", name: "Centrale hydraulique", desc: "Énergie propre. Doit toucher l'eau.", cost: { metal: 400, stone: 600, gold: 5000 }, jobs: 4, energy: 130, site: { t: T.WATER, r: 1, need: 1 }, h: 70 }),
  B({ id: "airport", era: 5, cat: "service", size: 2, name: "Aéroport", desc: "Le monde entier vient chez toi : énormément d'or et le commerce dans un immense rayon. Bruyant.", cost: { metal: 1500, gold: 15000 }, jobs: 20, prod: { gold: 120 }, cover: ["commerce"], r: 16, energy: -40, pol: 2, pr: 5, h: 90 }),
  B({ id: "museum", era: 6, cat: "service", size: 2, name: "Musée numérique", desc: "Expositions immersives : loisirs, savoir et un quartier plus beau.", cost: { metal: 1200, gold: 14000 }, jobs: 8, prod: { know: 60 }, cover: ["loisir"], r: 12, happy: 6, hr: 4, energy: -30, h: 90 }),
  B({ id: "offshore", era: 6, cat: "energy", name: "Éolienne en mer", desc: "Se construit SUR l'eau. Beaucoup d'énergie propre.", cost: { metal: 500, gold: 6000 }, energy: 70, onWater: true, h: 150 }),
  B({ id: "robohosp", era: 6, cat: "service", name: "Hôpital robotisé", desc: "Chirurgiens robots : santé dans un immense rayon et de l'or.", cost: { metal: 1000, gold: 12000 }, jobs: 6, prod: { gold: 40 }, cover: ["sante"], r: 14, energy: -40, h: 110 }),
  B({ id: "biomeat", era: 7, cat: "food", name: "Usine de bio-viande", desc: "De la viande cultivée en cuve : une montagne de nourriture.", cost: { metal: 1500, gold: 25000 }, jobs: 8, prod: { food: 200 }, energy: -60, h: 100 }),
  B({ id: "legends", era: 7, cat: "service", name: "Bar des légendes", desc: "Le repaire des mercenaires : loisirs, beaucoup d'or et un quartier plus vivant.", cost: { metal: 600, gold: 18000 }, jobs: 5, prod: { gold: 200 }, cover: ["loisir"], r: 10, happy: 6, hr: 3, energy: -20, h: 70 }),
  B({ id: "maglev", era: 7, cat: "public", size: 2, transit: 0.6, tr: 18, name: "Gare maglev", desc: "Trains à lévitation : commerce dans un rayon gigantesque, or et moins de pollution.", cost: { metal: 5000, gold: 90000 }, jobs: 12, prod: { gold: 300 }, cover: ["commerce"], r: 18, pol: -3, pr: 8, energy: -80, h: 90 }),

  // ===== Troisième vague : zonage, réseaux, tourisme (inspirés de SimCity et Cities: Skylines) =====
  // Bâtiments de zone : ils poussent tout seuls sur les zones commerciales / industrielles (jamais dans la palette).
  B({ id: "shop", era: 1, cat: "zone", zone: 2, name: "Commerce", desc: "Une boutique construite par des marchands sur une zone commerciale. Vend des marchandises aux habitants. Monte de niveau avec la valeur foncière.", jobs: 3, prod: { gold: 2.2 }, cover: ["commerce"], r: 3, h: 190 }),
  B({ id: "industry", era: 2, cat: "zone", zone: 3, name: "Industrie", desc: "Un atelier puis une usine construits sur une zone industrielle : emplois, marchandises pour les commerces et un peu de métal. Monte de niveau avec l'éducation.", jobs: 6, prod: { gold: 1.4, metal: 0.35 }, pol: 1.5, pr: 3, h: 190 }),
  // Déchets
  B({ id: "dump", era: 1, cat: "public", name: "Décharge", desc: "Stocke 1 500 déchets. Sans assez de place pour les déchets, la ville devient sale et malheureuse.", cost: { wood: 20, stone: 20 }, jobs: 1, trashCap: 1500, trashProc: 1, pol: 1, pr: 3, h: 34 }),
  B({ id: "incinerator", era: 4, cat: "public", name: "Incinérateur", desc: "Brûle 45 déchets par mois et produit un peu d'énergie. Pollue.", cost: { metal: 150, stone: 200, gold: 1200 }, jobs: 6, trashProc: 45, energy: 25, pol: 2, pr: 4, h: 120 }),
  B({ id: "wasteplant", era: 6, cat: "public", name: "Centre de valorisation", desc: "Trie et revend 220 déchets par mois : rapporte de l'or.", cost: { metal: 800, gold: 9000 }, jobs: 8, trashProc: 220, prod: { gold: 40 }, energy: -20, h: 90 }),
  B({ id: "disassembler", era: 7, cat: "public", name: "Désassembleur moléculaire", desc: "Réduit 1 200 déchets par mois en atomes… et en récupère du métal.", cost: { metal: 3000, gold: 50000 }, jobs: 6, trashProc: 1200, prod: { metal: 60 }, energy: -80, h: 110 }),
  // Transports en commun : ils réduisent le trafic autour d'eux
  B({ id: "coach", era: 3, cat: "public", name: "Relais de diligences", desc: "Diligences et fiacres : −25 % de trafic autour (rayon 6).", cost: { stone: 150, gold: 300 }, jobs: 3, transit: 0.25, tr: 6, h: 60 }),
  B({ id: "tram", era: 4, cat: "public", name: "Dépôt de tramways", desc: "Des tramways électriques : −35 % de trafic autour (rayon 8).", cost: { metal: 150, gold: 1500 }, jobs: 5, transit: 0.35, tr: 8, energy: -8, h: 70 }),
  B({ id: "bus", era: 5, cat: "public", name: "Terminal de bus", desc: "Un réseau de bus : −40 % de trafic autour (rayon 9).", cost: { metal: 200, gold: 3000 }, jobs: 6, transit: 0.4, tr: 9, pol: 1, pr: 2, h: 60 }),
  B({ id: "dronetaxi", era: 7, cat: "public", name: "Station de drones-taxis", desc: "Des taxis volants : −60 % de trafic autour (rayon 14).", cost: { metal: 800, gold: 20000 }, jobs: 4, transit: 0.6, tr: 14, energy: -30, h: 120 }),
  // Tourisme : attire des visiteurs qui dépensent de l'or
  B({ id: "inn", era: 1, cat: "tourism", name: "Auberge", desc: "Les voyageurs s'arrêtent chez toi : tourisme et un peu d'or.", cost: { wood: 40, stone: 20 }, jobs: 2, tourism: 6, prod: { gold: 1 }, h: 60 }),
  B({ id: "plaza", era: 2, cat: "decor", name: "Place du marché", desc: "Une belle place pavée avec sa fontaine : bonheur et un peu de tourisme.", cost: { stone: 60 }, happy: 7, hr: 3, tourism: 2, h: 40 }),
  B({ id: "hotel", era: 4, cat: "tourism", name: "Grand hôtel", desc: "Palace Belle Époque : beaucoup de touristes.", cost: { stone: 200, metal: 100, gold: 2000 }, jobs: 8, tourism: 30, energy: -6, h: 130 }),
  B({ id: "zoo", era: 4, cat: "tourism", size: 2, name: "Zoo", desc: "Lions, girafes et éléphants : tourisme et loisirs.", cost: { metal: 80, gold: 2500 }, jobs: 6, tourism: 25, cover: ["loisir"], r: 8, h: 60 }),
  B({ id: "wheel", era: 4, cat: "tourism", name: "Grande roue", desc: "Visible de loin : tourisme et un quartier plus joyeux.", cost: { metal: 200, gold: 1500 }, tourism: 15, happy: 6, hr: 3, energy: -4, h: 120 }),
  B({ id: "amusement", era: 5, cat: "tourism", size: 2, name: "Parc d'attractions", desc: "Montagnes russes et manèges : énormément de tourisme, loisirs dans un grand rayon.", cost: { metal: 600, gold: 9000 }, jobs: 12, tourism: 70, prod: { gold: 30 }, cover: ["loisir"], r: 12, energy: -25, h: 110 }),
  B({ id: "beach", era: 5, cat: "tourism", name: "Plage aménagée", desc: "Parasols et transats. Doit toucher l'eau.", cost: { gold: 2000 }, jobs: 2, tourism: 20, cover: ["loisir"], r: 6, site: { t: T.WATER, r: 1, need: 1 }, h: 40 }),
  B({ id: "luxhotel", era: 6, cat: "tourism", name: "Hôtel de luxe", desc: "Une tour de verre cinq étoiles : énormément de touristes.", cost: { metal: 1500, gold: 20000 }, jobs: 10, tourism: 120, energy: -30, h: 200 }),
  B({ id: "casino", era: 7, cat: "tourism", name: "Casino holographique", desc: "Les touristes du monde entier viennent y perdre leurs eddies : tourisme et or.", cost: { metal: 1500, gold: 40000 }, jobs: 10, tourism: 250, prod: { gold: 250 }, energy: -50, h: 140 }),

  B({ id: "w7", era: 7, cat: "wonder", size: 2, name: "Méga-tour Néon", desc: "Merveille ultime : la plus haute tour du monde. La construire termine la partie… et on peut continuer.", cost: { metal: 120000, gold: 5000000, know: 3000000 }, prod: { gold: 2000 }, wonder: 12, h: 520 })
];

// Les bâtiments des ères avancées coûtent plus cher (l'économie y est bien plus grosse). Les merveilles ont déjà leur prix.
const COST_MULT = [1, 1, 1, 1, 1.5, 2, 3, 4];
for (const b of BUILDINGS) {
  if (b.wonder) continue;
  for (const k of ["gold", "metal"]) if (b.cost[k]) b.cost[k] = Math.round(b.cost[k] * COST_MULT[b.era]);
}

export const BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
export const BUILDING_IDS = BUILDINGS.map((b) => b.id);
export const ROAD_FREE = new Set(["decor", "wonder", "special"]);   // pas besoin de route
export const needsRoad = (def) => !ROAD_FREE.has(def.cat) && !def.onWater;
const isHouse = (def) => def.cat === "house";
export const isZoneB = (def) => def.cat === "zone";
// Les bâtiments de zone grandissent : leurs emplois et leur production sont multipliés par leur niveau.
export const jobsOf = (def, b) => def.jobs * (def.cat === "zone" ? b.l : 1);

/* ===================== Zonage (façon SimCity) ===================== */

export const ZONES = [
  { id: 0, key: "none", name: "Dézoner", short: "—", era: 0, color: "#ffffff" },
  { id: 1, key: "res", name: "Résidentielle", short: "R", era: 0, color: "#39ff88" },
  { id: 2, key: "com", name: "Commerciale", short: "C", era: 1, color: "#3aa8ff" },
  { id: 3, key: "ind", name: "Industrielle", short: "I", era: 2, color: "#fcee0a" }
];
const ZONE_BUILDING = { 1: "house", 2: "shop", 3: "industry" };

export function zoneError(S, W, x, y, z) {
  if (!inside(x, y)) return "Hors de la carte.";
  if (ZONES[z].era > S.era) return `Zone ${ZONES[z].name.toLowerCase()} : disponible à l'ère « ${ERAS[ZONES[z].era].name} ».`;
  const k = idx(x, y), t = W.terr[k];
  if (z && (t === T.WATER || t === T.ROCK || t === T.ORE)) return "Impossible de zoner ici.";
  if (z && W.road[k]) return "Il y a une route.";
  return "";
}
// Zone (ou dézone) un rectangle de cases. Le zonage est gratuit : ce sont les habitants qui construisent.
export function setZone(S, W, cells, z) {
  const zone = S.zone.split("");
  let n = 0;
  for (const [x, y] of cells) {
    if (zoneError(S, W, x, y, z)) continue;
    const k = idx(x, y);
    if (zone[k] === String(z)) continue;
    zone[k] = String(z); W.zone[k] = z; n++;
  }
  if (n) S.zone = zone.join("");
  return n;
}

/* ===================== Arbres ===================== */

export const treeCost = (S) => (S.era === 0 ? { wood: 1 } : { gold: Math.round(2 * (1 + S.era) ** 1.7) });
export function plantTrees(S, W, cells) {
  const terr = S.terr.split("");
  let n = 0;
  for (const [x, y] of cells) {
    if (!inside(x, y)) continue;
    const k = idx(x, y);
    if (W.occ[k] >= 0 || W.road[k] || (W.terr[k] !== T.GRASS && W.terr[k] !== T.SAND)) continue;
    if (!canAfford(S, treeCost(S))) break;
    pay(S, treeCost(S));
    terr[k] = String(T.FOREST); W.terr[k] = T.FOREST; n++;
  }
  if (n) { S.terr = terr.join(""); S.stats.trees = (S.stats.trees || 0) + n; rebuild(S, W); }
  return n;
}

/* ===================== Budget et emprunts ===================== */

// Budget des services (50 à 150 %) : agrandit ou réduit le rayon des services, et leur entretien.
export const budgetRadius = (S) => 0.8 + 0.2 * ((S.budget ?? 100) / 100);
const LOAN_BASE = [200, 1200, 5000, 20000, 100000, 700000, 2500000, 10000000];
export function loanOffers(S) {
  const b = LOAN_BASE[S.era];
  return [
    { id: "small", name: "Petit emprunt", amount: b, months: 60, rate: 0.06 },
    { id: "big", name: "Gros emprunt", amount: b * 4, months: 120, rate: 0.15 }
  ];
}
export function takeLoan(S, id) {
  S.loans = S.loans || [];
  if (S.loans.length >= 2) return "Tu as déjà deux emprunts en cours.";
  const o = loanOffers(S).find((x) => x.id === id);
  if (!o) return "";
  const total = o.amount * (1 + o.rate);
  S.loans.push({ id, left: total, pay: total / o.months, amount: o.amount });
  S.res.gold += o.amount;
  return `${o.name} : +${Math.round(o.amount)} or. Remboursement : ${Math.round(total / o.months)} or par mois pendant ${o.months} mois.`;
}
export function repayLoan(S, i) {
  const l = S.loans?.[i];
  if (!l) return "";
  if (S.res.gold < l.left) return `Il faut ${Math.ceil(l.left)} or pour tout rembourser.`;
  S.res.gold -= l.left;
  S.loans.splice(i, 1);
  S.stats.repaid = (S.stats.repaid || 0) + 1;
  return "Emprunt entièrement remboursé !";
}

/* ===================== Défis urbains (dans le désordre, chacun une seule fois) ===================== */

const cnt = (S, id) => S.b.reduce((n, b) => n + (b.t === id ? 1 : 0), 0);
export const CHALLENGES = [
  { id: "lotis", name: "Premier lotissement", text: "15 habitations sur des zones résidentielles", check: (S) => [S.b.filter((b) => b.t === "house" && b.z).length, 15], reward: { wood: 200, food: 200 }, blue: 1 },
  { id: "shops", name: "Rue commerçante", text: "15 commerces sur des zones commerciales", check: (S) => [cnt(S, "shop"), 15], reward: { gold: 1500 }, blue: 2 },
  { id: "inds", name: "Zone industrielle", text: "15 industries sur des zones industrielles", check: (S) => [cnt(S, "industry"), 15], reward: { metal: 500 }, blue: 2 },
  { id: "shop3", name: "Galeries marchandes", text: "5 commerces de niveau 3", check: (S) => [S.b.filter((b) => b.t === "shop" && b.l >= 3).length, 5], reward: { gold: 8000 }, blue: 3 },
  { id: "fluid", name: "Ça roule !", text: "1 500 habitants et moins de 10 % d'embouteillages", check: (S, W) => [W.pop >= 1500 && W.jam < 0.1 ? 1 : 0, 1], reward: { gold: 15000 }, blue: 3 },
  { id: "clean", name: "Ville propre", text: "2 000 habitants et des déchets à moins de 50 % de la capacité", check: (S, W) => [W.pop >= 2000 && S.trash < W.trashCap * 0.5 ? 1 : 0, 1], reward: { gold: 20000 }, blue: 3 },
  { id: "tour500", name: "Ville touristique", text: "500 touristes par mois", check: (S, W) => [Math.round(W.tourists), 500], reward: { gold: 30000 }, blue: 3 },
  { id: "tour5000", name: "Capitale du tourisme", text: "5 000 touristes par mois", check: (S, W) => [Math.round(W.tourists), 5000], reward: { gold: 1000000 }, blue: 5 },
  { id: "bridge", name: "Pont-Neuf", text: "Construire un pont (une route sur l'eau)", check: (S, W) => [W.bridges, 1], reward: { stone: 300 }, blue: 1 },
  { id: "boulevard", name: "Grands boulevards", text: "30 cases d'avenue", check: (S) => [(S.road.match(/2/g) || []).length, 30], reward: { gold: 10000 }, blue: 2 },
  { id: "green", name: "Ville verte", text: "Planter 50 arbres", check: (S) => [S.stats.trees || 0, 50], reward: { food: 2000 }, blue: 2 },
  { id: "repaid", name: "Bon payeur", text: "Rembourser un emprunt en entier", check: (S) => [S.stats.repaid || 0, 1], reward: { gold: 500 }, blue: 1 },
  { id: "safe", name: "Ville sûre", text: "3 000 habitants et moins de 5 % de criminalité", check: (S, W) => [W.pop >= 3000 && W.crime < 0.05 ? 1 : 0, 1], reward: { gold: 50000 }, blue: 3 },
  { id: "land", name: "Quartiers chics", text: "Valeur foncière moyenne de 70 avec 40 habitations", check: (S, W) => [W.houses >= 40 ? Math.round(W.landAvg) : 0, 70], reward: { gold: 40000 }, blue: 3 },
  { id: "fulljob", name: "Plein emploi", text: "1 000 travailleurs et moins de 3 % de chômage", check: (S, W) => [W.workers >= 1000 && W.unemp < 0.03 ? 1 : 0, 1], reward: { gold: 20000 }, blue: 2 },
  { id: "vertical", name: "Ville verticale", text: "25 habitations de niveau 3 à l'ère numérique", check: (S) => [S.era >= 6 ? S.b.filter((b) => b.t === "house" && b.l >= 3).length : 0, 25], reward: { metal: 20000 }, blue: 4 },
  { id: "transit", name: "Réseau de transports", text: "Avoir 4 bâtiments de transport en commun", check: (S) => [S.b.filter((b) => BY_ID[b.t].transit).length, 4], reward: { gold: 25000 }, blue: 2 },
  { id: "rci", name: "Équilibre parfait", text: "Les trois demandes (R, C, I) entre −20 et +20 avec 2 000 habitants", check: (S, W) => [W.pop >= 2000 && Math.max(Math.abs(W.demand.r), Math.abs(W.demand.c), Math.abs(W.demand.i)) <= 20 ? 1 : 0, 1], reward: { gold: 60000 }, blue: 4 }
];
export const CHALLENGE_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

export function houseCap(era, level, def = BY_ID.house) { return Math.round(ERAS[era].cap * level * (def.cap || 1)); }

/* ===================== Succès (pièces bleues de l'arcade) ===================== */

export const ACHIEVEMENTS = [
  { id: "era1", name: "Âge du bronze", text: "Atteindre l'Antiquité", blue: 2 },
  { id: "era2", name: "Bâtisseurs de cathédrales", text: "Atteindre le Moyen Âge", blue: 3 },
  { id: "era3", name: "Humanisme", text: "Atteindre la Renaissance", blue: 4 },
  { id: "era4", name: "Vapeur et charbon", text: "Atteindre l'ère industrielle", blue: 5 },
  { id: "era5", name: "Les Trente Glorieuses", text: "Atteindre l'ère moderne", blue: 6 },
  { id: "era6", name: "Connecté", text: "Atteindre l'ère numérique", blue: 8 },
  { id: "era7", name: "Wake up, samurai", text: "Atteindre l'ère Cyberpunk", blue: 12 },
  { id: "pop100", name: "Village", text: "100 habitants", blue: 1 },
  { id: "pop1000", name: "Ville", text: "1 000 habitants", blue: 3 },
  { id: "pop5000", name: "Métropole", text: "5 000 habitants", blue: 6 },
  { id: "pop10000", name: "Mégalopole", text: "10 000 habitants", blue: 10 },
  { id: "house3", name: "Beaux quartiers", text: "Une habitation au niveau 3", blue: 1 },
  { id: "wonder3", name: "Collectionneur", text: "Construire 3 merveilles", blue: 4 },
  { id: "wonder8", name: "Les huit merveilles", text: "Construire les 8 merveilles", blue: 15 },
  { id: "happy90", name: "Utopie", text: "Bonheur moyen à 90 avec 500 habitants", blue: 5 },
  { id: "victory", name: "Night City", text: "Construire la Méga-tour Néon", blue: 25 },
  { id: "law1", name: "Législateur", text: "Promulguer un premier décret", blue: 1 },
  { id: "trader", name: "Négociant", text: "Faire 25 échanges au marché", blue: 2 },
  { id: "quest10", name: "Bâtisseur appliqué", text: "Accomplir 10 objectifs", blue: 3 },
  { id: "questall", name: "Maître urbaniste", text: "Accomplir tous les objectifs", blue: 12 },
  { id: "types30", name: "Ville variée", text: "Avoir 30 types de bâtiments différents en même temps", blue: 5 },
  { id: "firefree", name: "Soldats du feu", text: "Construire une caserne de pompiers", blue: 1 },
  { id: "sea", name: "Vent du large", text: "Construire une éolienne en mer", blue: 2 },
  { id: "winter10", name: "Hivers rigoureux", text: "Survivre à 10 hivers", blue: 2 }
];

/* ===================== Objectifs (une suite de missions guidées) ===================== */

const countB = (S, ...ids) => S.b.reduce((n, b) => n + (ids.includes(b.t) ? 1 : 0), 0);
const lvl = (S, l) => S.b.reduce((n, b) => n + (b.t === "house" && b.l >= l ? 1 : 0), 0);
const Q = (text, check, reward, blue = 0) => ({ text, check, reward, blue });
export const QUESTS = [
  Q("Construire 5 habitations", (S) => [countB(S, "house"), 5], { wood: 40 }),
  Q("Construire un bûcheron", (S) => [countB(S, "lumber"), 1], { wood: 30, food: 20 }),
  Q("Atteindre 20 habitants", (S, W) => [W.pop, 20], { food: 50 }),
  Q("Avoir 2 bâtiments de nourriture", (S) => [S.b.filter((b) => BY_ID[b.t].cat === "food").length, 2], { stone: 30 }),
  Q("Construire la hutte du chaman", (S) => [countB(S, "shaman"), 1], { know: 20 }),
  Q("Promulguer un décret", (S) => [(S.laws || []).length, 1], { food: 60, wood: 40 }),
  Q("Entrer dans l'Antiquité", (S) => [S.era, 1], { gold: 100 }, 1),
  Q("Avoir 3 habitations de niveau 2", (S) => [lvl(S, 2), 3], { gold: 80 }),
  Q("Construire une ferme", (S) => [countB(S, "farm"), 1], { food: 150 }),
  Q("Construire un marché ou un port", (S) => [countB(S, "market", "port"), 1], { gold: 150 }),
  Q("Atteindre 120 habitants", (S, W) => [W.pop, 120], { stone: 200 }, 1),
  Q("Construire une merveille", (S) => [S.b.filter((b) => BY_ID[b.t].wonder).length, 1], { gold: 300 }),
  Q("Entrer au Moyen Âge", (S) => [S.era, 2], { stone: 300 }, 2),
  Q("Construire une mine", (S) => [countB(S, "mine"), 1], { metal: 50 }),
  Q("Avoir une habitation de niveau 3", (S) => [lvl(S, 3), 1], { gold: 500 }),
  Q("Atteindre 400 habitants", (S, W) => [W.pop, 400], { stone: 800, gold: 800 }),
  Q("Entrer dans la Renaissance", (S) => [S.era, 3], { metal: 150 }, 2),
  Q("Construire une université", (S) => [countB(S, "univ"), 1], { know: 2000 }),
  Q("Avoir 10 habitations de niveau 3", (S) => [lvl(S, 3), 10], { gold: 3000 }),
  Q("Entrer dans l'ère industrielle", (S) => [S.era, 4], { metal: 500 }, 3),
  Q("Produire 200 d'énergie", (S, W) => [Math.round(W.energy.prod), 200], { metal: 1000 }),
  Q("Construire une caserne de pompiers", (S) => [countB(S, "firehouse"), 1], { gold: 5000 }),
  Q("Atteindre 1 500 habitants", (S, W) => [W.pop, 1500], { gold: 20000 }),
  Q("Entrer dans l'ère moderne", (S) => [S.era, 5], { metal: 3000 }, 3),
  Q("Construire un aéroport", (S) => [countB(S, "airport"), 1], { gold: 100000 }),
  Q("Avoir 3 décrets actifs", (S) => [(S.laws || []).length, 3], { know: 50000 }),
  Q("Entrer dans l'ère numérique", (S) => [S.era, 6], { metal: 10000 }, 4),
  Q("Atteindre 4 000 habitants", (S, W) => [W.pop, 4000], { metal: 30000 }),
  Q("Construire un data center", (S) => [countB(S, "datacenter"), 1], { know: 200000 }),
  Q("Entrer dans l'ère Cyberpunk", (S) => [S.era, 7], { gold: 1000000 }, 5),
  Q("Construire une arcologie", (S) => [countB(S, "arco"), 1], { metal: 50000 }),
  Q("Atteindre 8 000 habitants", (S, W) => [W.pop, 8000], { gold: 2000000 }),
  Q("Construire la Méga-tour Néon", (S) => [countB(S, "w7"), 1], { gold: 5000000 }, 10)
];
export function questInfo(S, W) {
  const q = QUESTS[S.q || 0];
  if (!q) return null;
  const [have, need] = q.check(S, W);
  return { index: S.q || 0, text: q.text, have, need, ok: have >= need, reward: q.reward, blue: q.blue };
}

/* ===================== Hasard reproductible ===================== */

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueNoise(seed, scale) {
  const r = rng(seed);
  const G = Math.ceil(N / scale) + 2;
  const grid = Array.from({ length: G * G }, () => r());
  const at = (gx, gy) => grid[gy * G + gx];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / scale, fy = y / scale;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = smooth(fx - x0), ty = smooth(fy - y0);
    const a = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
    const b = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
    return a * (1 - ty) + b * ty;
  };
}

/* ===================== Carte de départ ===================== */

export const CENTER = { x: Math.floor(N / 2) - 1, y: Math.floor(N / 2) - 1 };

export function generateTerrain(seed, biome = "plaine") {
  const r = rng(seed ^ 0x9e3779b9);
  const n1 = valueNoise(seed + 1, 9), n2 = valueNoise(seed + 2, 4);
  const f1 = valueNoise(seed + 3, 6), f2 = valueNoise(seed + 4, 3);
  const k1 = valueNoise(seed + 5, 5);
  const t = new Array(N * N).fill(T.GRASS);

  const archi = biome === "archipel", mount = biome === "montagnes", desert = biome === "desert";
  // une rivière qui serpente d'un bord à l'autre
  const horizontal = r() < 0.5;
  let pos = Math.floor(N * (0.15 + r() * 0.2)) * (r() < 0.5 ? 1 : -1);
  if (pos < 0) pos += N;
  const width = mount ? 0.8 : 1.3 + r() * 0.8;
  for (let i = 0; i < N && !archi; i++) {
    pos += (r() - 0.5) * 1.4;
    pos = Math.max(3, Math.min(N - 4, pos));
    for (let d = -3; d <= 3; d++) {
      const j = Math.round(pos + d);
      if (j < 0 || j >= N) continue;
      if (Math.abs(d) <= width) t[horizontal ? j * N + i : i * N + j] = T.WATER;
    }
  }
  // un lac
  const lx = r() < 0.5 ? 6 + r() * 6 : N - 12 + r() * 5, ly = r() < 0.5 ? 6 + r() * 6 : N - 12 + r() * 5, lr = mount ? 0 : desert ? 1.8 + r() : 2.5 + r() * 2.5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - lx, y - ly) + (n2(x, y) - 0.5) * 3;
    if (d < lr) t[y * N + x] = T.WATER;
  }
  // archipel : la mer entoure des îles
  if (archi) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const land = n1(x, y) * 0.6 + n2(x, y) * 0.4 - Math.max(0, Math.hypot(x - N / 2, y - N / 2) - 10) * 0.012;
    if (land < 0.47) t[y * N + x] = T.WATER;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (t[i] === T.WATER) continue;
    const forest = f1(x, y) * 0.7 + f2(x, y) * 0.3;
    const rock = k1(x, y) * 0.75 + n2(x, y) * 0.25;
    const rockAt = mount ? 0.6 : 0.73, oreAt = mount ? 0.72 : 0.8;
    if (rock > rockAt) t[i] = rock > oreAt && n1(x, y) > (mount ? 0.45 : 0.55) ? T.ORE : T.ROCK;
    else if (forest > (desert ? 0.7 : 0.58)) t[i] = T.FOREST;
    else if (desert && forest < 0.5) t[i] = T.SAND;
  }
  // sable au bord de l'eau
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (t[i] !== T.GRASS) continue;
    let w = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N && t[yy * N + xx] === T.WATER) w++;
    }
    if (w && r() < 0.55) t[i] = T.SAND;
  }
  // une clairière autour du centre, avec forêt, roche et filon pas trop loin (sinon la partie est bloquée)
  const cx = CENTER.x + 1, cy = CENTER.y + 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= 3) t[y * N + x] = T.GRASS;
  }
  const ensure = (type, min, max, count, blob) => {
    let found = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (d >= min && d <= max && t[y * N + x] === type) found++;
    }
    if (found >= count) return;
    const a = r() * Math.PI * 2, d = min + 1 + r() * (max - min - 2);
    const bx = Math.round(cx + Math.cos(a) * d), by = Math.round(cy + Math.sin(a) * d);
    for (let y = by - blob; y <= by + blob; y++) for (let x = bx - blob; x <= bx + blob; x++) {
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      if (Math.hypot(x - bx, y - by) <= blob + 0.3 && t[y * N + x] !== T.WATER) t[y * N + x] = type;
    }
  };
  ensure(T.FOREST, 4, 9, desert ? 8 : 14, 2);
  ensure(T.ROCK, 5, 11, 6, 1);
  ensure(T.ORE, 7, 14, 2, 1);
  return t;
}

export function freshCity(seed = Math.floor(Math.random() * 1e9), biome = "plaine") {
  if (!BIOME_IDS.includes(biome)) biome = "plaine";
  const terr = generateTerrain(seed, biome);
  const road = new Array(N * N).fill(0);
  // une petite croix de sentiers autour du centre
  const { x: cx, y: cy } = CENTER;
  for (let i = -3; i <= 4; i++) {
    road[(cy + 2) * N + cx + i] = 1;
  }
  for (let i = -2; i <= 2; i++) road[(cy + i) * N + cx - 1] = 1;
  return {
    v: SAVE_VERSION,
    seed,
    biome,
    era: 0,
    month: 0,
    em: 0,
    terr: terr.join(""),
    road: road.join(""),
    b: [{ t: "center", x: cx, y: cy, p: 0, l: 1, v: 1 }],
    res: { food: 40, wood: 70, stone: 20, metal: 0, gold: 40, know: 0 },
    tax: 8,
    ach: [],
    best: 0,
    stats: { built: 0, fires: 0, laws: 0, trades: 0, winters: 0 },
    festival: 0,
    laws: [],       // décrets actifs
    zone: "0".repeat(N * N),   // zonage : 0 rien, 1 résidentiel, 2 commercial, 3 industriel
    budget: 100,    // budget des services (%)
    loans: [],      // emprunts en cours
    trash: 0,       // déchets stockés
    ch: [],         // défis accomplis
    feed: [],       // messages du réseau social « Piaf »
    gold: [],       // trésor chaque année (graphique)
    q: 0,           // objectifs accomplis
    hist: [],       // population chaque année (graphique)
    boom: 0,        // mois d'âge d'or restants
    blackout: 0,    // mois de panne de courant restants
    cam: null,
    won: false
  };
}

const num = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const int = (v, min, max, d) => Math.floor(num(v, min, max, d));

// Reprend une sauvegarde en vérifiant tout. Une ville abîmée repart de zéro plutôt que de planter.
export function sanitizeCity(raw) {
  if (!raw || typeof raw !== "object" || raw.v !== SAVE_VERSION) return freshCity();
  const c = freshCity(int(raw.seed, 0, 2 ** 31, 1234), BIOME_IDS.includes(raw.biome) ? raw.biome : "plaine");
  if (typeof raw.terr === "string" && raw.terr.length === N * N && /^[0-5]+$/.test(raw.terr)) c.terr = raw.terr;
  if (typeof raw.road === "string" && raw.road.length === N * N && /^[012]+$/.test(raw.road)) c.road = raw.road;
  c.era = int(raw.era, 0, ERAS.length - 1, 0);
  c.month = int(raw.month, 0, 1e9, 0);
  c.em = int(raw.em, 0, c.month, 0);
  c.tax = int(raw.tax, 0, 20, 8);
  c.best = int(raw.best, 0, 1e9, 0);
  c.festival = int(raw.festival, 0, 100, 0);
  c.won = !!raw.won;
  c.q = int(raw.q, 0, QUESTS.length, 0);
  c.boom = int(raw.boom, 0, 100, 0);
  c.blackout = int(raw.blackout, 0, 100, 0);
  if (Array.isArray(raw.laws)) c.laws = [...new Set(raw.laws.filter((id) => LAW_BY_ID[id] && LAW_BY_ID[id].era <= c.era))].slice(0, lawSlots(c.era));
  if (typeof raw.zone === "string" && raw.zone.length === N * N && /^[0-3]+$/.test(raw.zone)) c.zone = raw.zone;
  c.budget = int(raw.budget, 50, 150, 100);
  c.trash = num(raw.trash, 0, 1e12, 0);
  if (Array.isArray(raw.loans)) c.loans = raw.loans.slice(0, 2).filter((l) => l && typeof l === "object").map((l) => ({ id: l.id === "big" ? "big" : "small", left: num(l.left, 0, 1e15, 0), pay: num(l.pay, 0, 1e14, 0), amount: num(l.amount, 0, 1e15, 0) })).filter((l) => l.left > 0 && l.pay > 0);
  if (Array.isArray(raw.ch)) c.ch = raw.ch.filter((id) => CHALLENGE_BY_ID[id]);
  if (Array.isArray(raw.feed)) c.feed = raw.feed.slice(0, 40).filter((f) => f && typeof f.t === "string" && typeof f.w === "string").map((f) => ({ w: f.w.slice(0, 40), t: f.t.slice(0, 220), m: int(f.m, 0, 1e9, 0), e: int(f.e, 0, 7, 0), y: int(f.y, -20000, 1e6, 0), k: typeof f.k === "string" ? f.k.slice(0, 12) : "" }));
  if (Array.isArray(raw.gold)) c.gold = raw.gold.slice(-160).map((v) => num(v, 0, 1e15, 0));
  if (Array.isArray(raw.hist)) c.hist = raw.hist.slice(-160).map((v) => int(v, 0, 1e9, 0));
  for (const k of RES) c.res[k] = num(raw.res?.[k], 0, 1e15, c.res[k]);
  if (Array.isArray(raw.ach)) c.ach = raw.ach.filter((id) => ACHIEVEMENTS.some((a) => a.id === id));
  if (raw.stats && typeof raw.stats === "object") for (const k of Object.keys(c.stats)) c.stats[k] = int(raw.stats[k], 0, 1e9, 0);
  if (raw.cam && typeof raw.cam === "object") c.cam = { x: num(raw.cam.x, -1e4, 1e4, 0), y: num(raw.cam.y, -1e4, 1e4, 0), z: num(raw.cam.z, 0.4, 3, 1) };
  if (Array.isArray(raw.b)) {
    const occ = new Int16Array(N * N).fill(-1);
    const list = [];
    let hasCenter = false;
    for (const b of raw.b.slice(0, N * N)) {
      const def = BY_ID[b?.t];
      if (!def) continue;
      const x = int(b.x, 0, N - def.size, -1), y = int(b.y, 0, N - def.size, -1);
      if (x < 0 || y < 0) continue;
      if (def.id === "center") { if (hasCenter) continue; hasCenter = true; }
      let free = true;
      for (let j = 0; j < def.size && free; j++) for (let i = 0; i < def.size; i++) if (occ[(y + j) * N + x + i] >= 0) { free = false; break; }
      if (!free) continue;
      for (let j = 0; j < def.size; j++) for (let i = 0; i < def.size; i++) occ[(y + j) * N + x + i] = list.length;
      list.push({ t: def.id, x, y, p: int(b.p, 0, 1e6, 0), l: int(b.l, 1, 3, 1), v: int(b.v, 0, 999, 0), ...(b.f ? { f: int(b.f, 0, 60, 0) } : {}), ...(b.z ? { z: 1 } : {}) });
    }
    if (!hasCenter) list.unshift(c.b[0]);
    c.b = list;
    // une route sous un bâtiment (sauvegarde bricolée) : on retire la route
    const road = c.road.split("");
    for (let i = 0; i < N * N; i++) if (occ[i] >= 0 && road[i] !== "0") road[i] = "0";
    c.road = road.join("");
  }
  return c;
}

/* ===================== Monde dérivé (recalculé quand la carte change) ===================== */

export const idx = (x, y) => y * N + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

export function makeWorld(S) {
  const W = {
    terr: Uint8Array.from(S.terr, (ch) => ch.charCodeAt(0) - 48),
    road: Uint8Array.from(S.road, (ch) => ch.charCodeAt(0) - 48),
    zone: Uint8Array.from(S.zone || "0".repeat(N * N), (ch) => ch.charCodeAt(0) - 48),
    land: new Float32Array(N * N),     // valeur foncière (0–100)
    transit: new Float32Array(N * N),  // réduction du trafic par les transports en commun
    traffic: new Float32Array(N * N),  // charge de trafic par case de route
    demand: { r: 0, c: 0, i: 0 },
    jam: 0, crime: 0, tourists: 0, trashProd: 0, trashProc: 0, trashCap: 0, landAvg: 0, unemp: 0, bridges: 0, goodsEff: 1,
    occ: new Int16Array(N * N).fill(-1),
    cover: Object.fromEntries(COVERS.map((n) => [n, new Uint8Array(N * N)])),
    decor: new Float32Array(N * N),
    pol: new Float32Array(N * N),
    site: [],        // facteur de site par bâtiment
    access: [],      // a une route à côté
    rates: { food: 0, wood: 0, stone: 0, metal: 0, gold: 0, know: 0 },
    energy: { prod: 0, need: 0, ratio: 1 },
    jobs: 0, workers: 0, emp: 1, pop: 0, happy: 50, houses: 0,
    breakdown: {},
    dirty: true,
    version: 0       // augmente à chaque changement de carte (pour les dessins)
  };
  rebuild(S, W);
  return W;
}

// Termine les tableaux du monde : occupation, couverture des services, pollution, décor, accès aux routes.
export function rebuild(S, W) {
  W.occ.fill(-1);
  S.b.forEach((b, i) => {
    const s = BY_ID[b.t].size;
    for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) W.occ[idx(b.x + k, b.y + j)] = i;
  });
  for (const n of COVERS) W.cover[n].fill(0);
  const polMul = lawMods(S).pol;
  const rMul = budgetRadius(S);
  W.hasCommerce = false;
  W.transit.fill(0);
  W.decor.fill(0);
  W.pol.fill(0);
  W.site = [];
  W.access = [];
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    const s = def.size;
    const cx = b.x + s / 2, cy = b.y + s / 2;
    W.access[i] = !needsRoad(def) || touchesRoad(W, b.x, b.y, s);
    W.site[i] = siteFactor(W, def, b.x, b.y);
    const working = W.access[i] && !b.f;
    const zoneB = def.cat === "zone";
    const radius = zoneB ? def.r + b.l : def.r * (def.cat === "service" || def.cat === "public" ? rMul : 1);
    if (def.cover.length && def.r && working) area(cx, cy, radius, (j) => { for (const n of def.cover) W.cover[n][j] = Math.min(255, W.cover[n][j] + 1); });
    if (def.transit && working) area(cx, cy, def.tr * rMul, (j) => { W.transit[j] = Math.max(W.transit[j], def.transit); });
    if (def.happy && def.hr) area(cx, cy, def.hr + 0.5, (j, d) => { W.decor[j] += def.happy * (1 - d / (def.hr + 1.5)); });
    const pol = def.pol * (zoneB ? b.l * (S.era >= 6 ? 0.35 : S.era >= 5 ? 0.7 : 1) : 1);
    if (pol && def.pr && working) area(cx, cy, def.pr + 0.5, (j, d) => { W.pol[j] += pol * (pol > 0 ? polMul : 1) * (1 - d / (def.pr + 1.5)); });
    if (def.cover.includes("commerce") && working) W.hasCommerce = true;
  });
  // les arbres absorbent un peu la pollution et embellissent
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (W.terr[idx(x, y)] !== T.FOREST || W.occ[idx(x, y)] >= 0) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!inside(x + dx, y + dy)) continue;
      const j = idx(x + dx, y + dy);
      W.pol[j] -= 0.25; W.decor[j] += 0.6;
    }
  }
  for (let i = 0; i < N * N; i++) W.pol[i] = Math.max(0, W.pol[i]);
  // valeur foncière : services, beauté, eau et forêts proches, moins la pollution
  let bridges = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = idx(x, y);
    if (W.road[k] && W.terr[k] === T.WATER) bridges++;
    let services = 0;
    for (const n of NEEDS) if (W.cover[n][k]) services++;
    let water = 0, forest = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!inside(x + dx, y + dy)) continue;
      const t = W.terr[idx(x + dx, y + dy)];
      if (t === T.WATER) water = 1; else if (t === T.FOREST) forest++;
    }
    W.land[k] = Math.max(0, Math.min(100, 12 + services * 8 + Math.min(18, W.decor[k] * 1.5) + water * 8 + Math.min(8, forest) - W.pol[k] * 9));
  }
  W.bridges = bridges;
  W.dirty = false;
  W.version++;
}

function area(cx, cy, r, fn) {
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(N - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(N - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d <= r) fn(idx(x, y), d);
  }
}

export function touchesRoad(W, x, y, s) {
  for (let i = 0; i < s; i++) {
    for (const [xx, yy] of [[x + i, y - 1], [x + i, y + s], [x - 1, y + i], [x + s, y + i]]) {
      if (inside(xx, yy) && W.road[idx(xx, yy)]) return true;
    }
  }
  return false;
}

export function countNear(W, type, x, y, s, r) {
  let n = 0;
  for (let yy = y - r; yy < y + s + r; yy++) for (let xx = x - r; xx < x + s + r; xx++) {
    if (inside(xx, yy) && W.terr[idx(xx, yy)] === type && W.occ[idx(xx, yy)] < 0) n++;
  }
  return n;
}

export function siteFactor(W, def, x, y) {
  if (!def.site) return 1;
  const n = countNear(W, def.site.t, x, y, def.size, def.site.r);
  if (n < def.site.need) return 0;
  if (def.site.t === T.WATER) return 1;
  if (def.site.t === T.ORE) return Math.min(1.5, 0.7 + n * 0.25);
  return Math.min(1.5, 0.45 + n / 7);
}

/* ===================== Construction ===================== */

export const techMult = (S, def) => 1 + 0.3 * Math.max(0, S.era - def.era);

export function canAfford(S, cost, times = 1) {
  return Object.entries(cost).every(([k, v]) => (S.res[k] ?? 0) + 1e-9 >= v * times);
}
function pay(S, cost) { for (const [k, v] of Object.entries(cost)) S.res[k] = Math.max(0, S.res[k] - v); }

// Peut-on poser ce bâtiment ici ? Renvoie "" si oui, sinon la raison.
export function placeError(S, W, id, x, y) {
  const def = BY_ID[id];
  if (!def || def.fixed) return "Bâtiment inconnu.";
  if (def.era > S.era) return `Disponible à l'ère « ${ERAS[def.era].name} ».`;
  const s = def.size;
  if (!inside(x, y) || !inside(x + s - 1, y + s - 1)) return "Hors de la carte.";
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const k = idx(x + i, y + j);
    if (W.occ[k] >= 0) return "La place est déjà prise.";
    if (W.road[k]) return "Il y a une route.";
    const t = W.terr[k];
    if (def.onWater) { if (t !== T.WATER) return "Se construit uniquement sur l'eau."; continue; }
    if (t === T.WATER) return "On ne construit pas sur l'eau.";
    if (t === T.ROCK || t === T.ORE) return "Terrain rocheux : démolis-le d'abord (sauf les filons).";
  }
  if (def.wonder && S.b.some((b) => b.t === id)) return "Merveille déjà construite.";
  if (def.site && siteFactor(W, def, x, y) <= 0) {
    return { [T.FOREST]: "Il faut une forêt à 2 cases.", [T.ROCK]: "Il faut une roche à 2 cases.", [T.ORE]: "Il faut un filon de minerai à 2 cases.", [T.WATER]: "Doit toucher l'eau." }[def.site.t];
  }
  if (!canAfford(S, def.cost)) return "Pas assez de ressources.";
  return "";
}

export function place(S, W, id, x, y) {
  const err = placeError(S, W, id, x, y);
  if (err) return err;
  const def = BY_ID[id];
  pay(S, def.cost);
  const t = S.terr.split("");
  let wood = 0;
  for (let j = 0; j < def.size; j++) for (let i = 0; i < def.size; i++) {
    const k = idx(x + i, y + j);
    if (t[k] === String(T.FOREST)) { t[k] = String(T.GRASS); wood += 2; }
  }
  S.terr = t.join("");
  W.terr = Uint8Array.from(S.terr, (ch) => ch.charCodeAt(0) - 48);
  S.res.wood += wood;
  S.b.push({ t: id, x, y, p: 0, l: 1, v: Math.floor(Math.random() * 1000) });
  S.stats.built++;
  rebuild(S, W);
  return "";
}

// Coût d'une case : ×4 pour un pont (sur l'eau), ×3 pour une avenue.
export function roadCost(S, W, x, y, kind = 1) {
  const base = ROAD_COST[S.era];
  const water = inside(x, y) && W.terr[idx(x, y)] === T.WATER;
  const m = (water ? 4 : 1) * (kind === 2 ? 3 : 1) * (kind === 2 && W.road[idx(x, y)] === 1 ? 2 / 3 : 1);
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Math.ceil(v * m)]));
}
export const AVENUE_ERA = 4;
export function roadError(S, W, x, y, kind = 1) {
  if (!inside(x, y)) return "Hors de la carte.";
  const k = idx(x, y);
  if (kind === 2 && S.era < AVENUE_ERA) return `Avenues : disponibles à l'ère « ${ERAS[AVENUE_ERA].name} ».`;
  if (W.road[k] >= kind) return kind === 2 ? "Déjà une avenue." : "Déjà une route.";
  if (W.occ[k] >= 0) return "La place est prise.";
  const t = W.terr[k];
  if (t === T.WATER && S.era < 1) return "Les ponts arrivent à l'Antiquité.";
  if (t === T.ROCK || t === T.ORE) return "Terrain rocheux.";
  if (!canAfford(S, roadCost(S, W, x, y, kind))) return "Pas assez de ressources.";
  return "";
}

// Pose une ligne de routes (glisser). Renvoie le nombre de cases posées.
export function placeRoads(S, W, cells, kind = 1) {
  let n = 0;
  const road = S.road.split("");
  const terr = S.terr.split("");
  for (const [x, y] of cells) {
    if (roadError(S, W, x, y, kind)) continue;
    pay(S, roadCost(S, W, x, y, kind));
    const k = idx(x, y);
    road[k] = String(kind);
    W.road[k] = kind;
    if (terr[k] === String(T.FOREST)) { terr[k] = String(T.GRASS); W.terr[k] = T.GRASS; S.res.wood += 1; }
    n++;
  }
  if (n) {
    S.road = road.join(""); S.terr = terr.join("");
    // une route posée sur une zone la « dézone »
    const zone = S.zone.split(""); for (const [x, y] of cells) if (inside(x, y) && W.road[idx(x, y)]) { zone[idx(x, y)] = "0"; W.zone[idx(x, y)] = 0; }
    S.zone = zone.join("");
    rebuild(S, W);
  }
  return n;
}

// Démolit ce qui se trouve sur une case. Renvoie un petit message (ou "").
export function bulldoze(S, W, x, y) {
  if (!inside(x, y)) return "";
  const k = idx(x, y);
  const bi = W.occ[k];
  if (bi >= 0) {
    const b = S.b[bi];
    const def = BY_ID[b.t];
    if (def.fixed) return "Le centre ne peut pas être démoli.";
    for (const [r, v] of Object.entries(def.cost)) if (r !== "know") S.res[r] += Math.floor(v * 0.25);
    S.b.splice(bi, 1);
    rebuild(S, W);
    return `${def.name} démoli (25 % remboursés).`;
  }
  if (W.road[k]) {
    const road = S.road.split("");
    // une avenue redevient une simple route ; une route disparaît
    road[k] = W.road[k] === 2 ? "1" : "0"; S.road = road.join(""); W.road[k] = Number(road[k]);
    rebuild(S, W);
    return "route";
  }
  const t = W.terr[k];
  if (t === T.FOREST || t === T.ROCK) {
    const terr = S.terr.split(""); terr[k] = String(T.GRASS); S.terr = terr.join(""); W.terr[k] = T.GRASS;
    if (t === T.FOREST) S.res.wood += 3; else S.res.stone += 3;
    rebuild(S, W);
    return t === T.FOREST ? "+3 bois" : "+3 pierre";
  }
  return "";
}

/* ===================== Simulation d'un mois ===================== */

export function wonderBonus(S) {
  return S.b.reduce((a, b) => a + (BY_ID[b.t].wonder || 0), 0);
}

// Bonheur d'une maison (0–100), avec le détail pour l'inspecteur.
export function houseHappiness(S, W, b) {
  const def = BY_ID[b.t];
  const cx = b.x, cy = b.y, s = def.size;
  const covered = [];
  for (const n of NEEDS) {
    let ok = false;
    for (let j = 0; j < s && !ok; j++) for (let i = 0; i < s; i++) if (W.cover[n][idx(cx + i, cy + j)]) { ok = true; break; }
    if (ok) covered.push(n);
  }
  let decor = 0, pol = 0;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { decor = Math.max(decor, W.decor[idx(cx + i, cy + j)]); pol = Math.max(pol, W.pol[idx(cx + i, cy + j)]); }
  const parts = {
    base: 42,
    services: covered.length * 7,
    decor: Math.min(15, decor),
    wonders: Math.min(30, wonderBonus(S)),
    pollution: -Math.min(30, pol * 5),
    tax: S.tax > 8 ? -(S.tax - 8) * 2.5 : (8 - S.tax) * 1,
    food: S.res.food <= 0 ? -25 : 0,
    energy: S.era >= 4 ? -Math.round(18 * (1 - W.energy.ratio)) : 0,
    jobs: -Math.round(18 * Math.max(0, 1 - (W.workers ? W.jobs / W.workers : 1)) * (W.workers > 20 ? 1 : 0)),
    festival: S.festival > 0 ? 10 : 0,
    laws: lawMods(S).happy,
    boom: S.boom > 0 ? 5 : 0,
    traffic: -Math.round(14 * (W.jam || 0)),
    trash: -Math.round(Math.min(15, (W.trashOver || 0) * 30)),
    crime: W.cover.ordre[idx(cx, cy)] || S.era < 2 ? 0 : -6,
    land: Math.round(((W.land[idx(cx, cy)] || 0) - 40) / 8)
  };
  const total = Math.max(0, Math.min(100, Object.values(parts).reduce((a, v) => a + v, 0)));
  return { total, parts, covered, pol };
}

export function houseLevelFor(covered, happy, pol) {
  if (covered.length >= 5 && happy >= 55 && pol < 3) return 3;
  if (covered.length >= 2 && happy >= 40) return 2;
  return 1;
}

const EVENT_TEXT = {
  caravan: "Une caravane marchande fait halte : +{n} or.",
  harvest: "Récolte exceptionnelle : +{n} nourriture.",
  festival: "Grande fête en ville : +10 de bonheur pendant 12 mois !",
  plague: "Une épidémie frappe la ville : −{n} habitants.",
  fire: "Incendie : {b} brûle ! Clique dessus pour l'éteindre (l'eau et les pompiers aident).",
  hack: "Cyberattaque ! Des données volées : −{n} savoir.",
  meteor: "Pluie d'étoiles filantes : les savants prennent des notes (+{n} savoir)."
};

// Trafic : chaque bâtiment envoie des trajets sur les routes qui le touchent, puis le trafic se diffuse le long
// des routes. Une case est embouteillée quand sa charge dépasse sa capacité (une avenue en porte 2,5 fois plus).
export const roadCapacity = (S, kind) => 30 * (1 + S.era * 0.6) * (kind === 2 ? 2.5 : 1);
export function computeTraffic(S, W) {
  const tr = W.traffic;
  tr.fill(0);
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (!W.access[i] || def.cat === "decor" || def.cat === "wonder" || def.onWater) return;
    let trips = (isHouse(def) ? b.p * 0.3 : 0) + jobsOf(def, b) * 0.6 + (def.id === "shop" ? 4 * b.l : 0) + (def.tourism || 0) * 0.25;
    if (!trips) return;
    trips *= 1 - W.transit[idx(b.x, b.y)];
    const s = def.size, cells = [];
    for (let k = 0; k < s; k++) for (const [xx, yy] of [[b.x + k, b.y - 1], [b.x + k, b.y + s], [b.x - 1, b.y + k], [b.x + s, b.y + k]]) if (inside(xx, yy) && W.road[idx(xx, yy)]) cells.push(idx(xx, yy));
    for (const c of cells) tr[c] += trips / cells.length;
  });
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(tr);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = idx(x, y);
      if (!W.road[k]) continue;
      let sum = tr[k], n = 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (inside(xx, yy) && W.road[idx(xx, yy)]) { sum += tr[idx(xx, yy)]; n++; } }
      next[k] = sum / n * (n > 1 ? 1.15 : 1);
    }
    tr.set(next);
  }
  let total = 0, over = 0;
  for (let k = 0; k < N * N; k++) {
    if (!W.road[k] || !tr[k]) continue;
    const c = tr[k] / roadCapacity(S, W.road[k]);
    total += tr[k];
    if (c > 1) over += (c - 1) * tr[k];
  }
  W.jam = total ? Math.min(1, (over / total) * 1.5) : 0;
}

// Fait avancer la ville d'un mois. Renvoie une liste d'évènements { type, text, tone, x, y }.
export function tick(S, W, random = Math.random) {
  if (W.dirty) rebuild(S, W);
  const events = [];
  const era = S.era;
  S.month++;
  if (S.festival > 0) S.festival--;
  if (S.boom > 0) S.boom--;
  if (S.blackout > 0) S.blackout--;
  const mods = lawMods(S);
  const season = seasonOf(S);
  if (S.month % 12 === 2) { S.stats.winters = (S.stats.winters || 0) + 1; }
  // --- population et emplois
  let pop = 0;
  for (const b of S.b) if (isHouse(BY_ID[b.t])) pop += b.p;
  let jobs = 0;
  S.b.forEach((b, i) => { if (W.access[i] && !b.f) jobs += jobsOf(BY_ID[b.t], b); });
  const workers = Math.floor(pop * 0.6 * mods.workers);
  const emp = jobs ? Math.min(1, workers / jobs) : 1;

  // --- énergie
  let eProd = 0, eNeed = 0;
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (!W.access[i] || b.f) return;
    if (def.energy > 0) {
      const fuelOk = Object.entries(def.use).every(([k, v]) => S.res[k] >= v);
      eProd += def.energy * (def.jobs ? emp : 1) * (fuelOk ? 1 : 0.2);
    } else if (def.energy < 0) eNeed -= def.energy;
    if (isHouse(def) && era >= 4) eNeed += b.p * 0.035;
    if (isZoneB(def) && era >= 4) eNeed += 2 * b.l;
  });
  eNeed *= mods.energy;
  let eRatio = eNeed ? Math.min(1, eProd / eNeed) : 1;
  if (S.blackout > 0) eRatio = Math.min(eRatio, 0.3);
  W.energy = { prod: eProd, need: eNeed, ratio: eRatio };

  // --- zones : marchandises (les industries fournissent les commerces)
  let shopL = 0, indL = 0;
  for (const b of S.b) { if (b.t === "shop") shopL += b.l; else if (b.t === "industry") indL += b.l; }
  const goodsNeed = shopL * 2, goods = indL * 3 * emp;
  W.goodsEff = era >= 2 && goodsNeed ? Math.min(1, 0.45 + 0.55 * goods / goodsNeed) : 1;
  computeTraffic(S, W);

  // --- production
  const delta = { food: 0, wood: 0, stone: 0, metal: 0, gold: 0, know: 0 };
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (!W.access[i] || b.f || isHouse(def)) return;
    let eff = (def.jobs ? emp : 1) * W.site[i] * techMult(S, def);
    if (def.energy < 0) eff *= eRatio;
    if (isZoneB(def)) {
      eff *= b.l * (era >= 4 ? 0.5 + 0.5 * eRatio : 1);
      if (def.id === "shop") eff *= W.goodsEff * (1 - 0.3 * W.jam);
    }
    if (eff <= 0) return;
    // matières premières : la production baisse si le stock manque
    for (const [k, v] of Object.entries(def.use)) {
      const need = v * (def.jobs ? emp : 1);
      if (need <= 0) continue;
      const ok = Math.min(1, (S.res[k] + delta[k]) / need);
      if (def.energy <= 0) eff *= Math.max(0, ok);
      delta[k] -= need * Math.max(0, Math.min(1, ok));
    }
    const all = mods.all * (S.boom > 0 ? 1.25 : 1);
    for (const [k, v] of Object.entries(def.prod)) {
      let m = all * (mods.prod[k] || 1);
      if (k === "food" && era < 5) m *= SEASON_FOOD[season];
      delta[k] += v * eff * m;
    }
  });
  // impôt, savoir de la population, nourriture mangée, entretien
  delta.gold += pop * (S.tax / 100) * ERAS[era].tax * mods.tax;
  const lawGold = mods.gold + mods.goldPop * pop;
  delta.gold -= lawGold;
  W.lawGold = lawGold;
  delta.know += pop * 0.004 * (1 + era * 0.5);
  delta.food -= pop * 0.12;
  const upkeep = S.b.reduce((a, b) => {
    const def = BY_ID[b.t];
    if (isHouse(def) || def.fixed) return a;
    return a + ((def.cost.gold || 0) * 0.0015 + (def.cost.stone || 0) * 0.0006 + (def.cost.wood || 0) * 0.0004);
  }, 0);
  delta.gold -= upkeep * ((S.budget ?? 100) / 100);
  // déchets
  W.trashProd = era >= 1 ? pop * 0.025 + shopL * 0.15 + indL * 0.4 : 0;
  let trashProc = 0, trashCap = 200;
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (!W.access[i] || b.f) return;
    if (def.trashProc) trashProc += def.trashProc * (def.jobs ? emp : 1) * (def.energy < 0 ? eRatio : 1);
    if (def.trashCap) trashCap += def.trashCap;
  });
  S.trash = Math.max(0, Math.min(trashCap * 2 + 2000, (S.trash || 0) + W.trashProd - trashProc));
  W.trashProc = trashProc; W.trashCap = trashCap;
  W.trashOver = S.trash > trashCap ? (S.trash - trashCap) / Math.max(200, trashCap) : 0;
  // tourisme : merveilles, hôtels, parcs… les visiteurs dépensent de l'or
  let tour = 0;
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (b.f || (!W.access[i] && !ROAD_FREE.has(def.cat))) return;
    tour += (def.tourism || 0) + (def.wonder || 0) * 15 + (def.cat === "decor" ? 0.5 : 0);
  });
  W.tourists = tour * Math.max(0.3, Math.min(1.3, W.happy / 70)) * (1 + era * 0.25) * (1 - 0.4 * W.jam);
  W.tourGold = W.tourists * (0.4 + era * 0.35);
  delta.gold += W.tourGold;
  // criminalité : les habitants sans sécurité (à partir du Moyen Âge)
  let unsafe = 0;
  if (era >= 2) for (const b of S.b) if (isHouse(BY_ID[b.t]) && !W.cover.ordre[idx(b.x, b.y)]) unsafe += b.p;
  W.crime = pop ? unsafe / pop * 0.6 : 0;
  const theft = W.crime * Math.max(0, delta.gold) * 0.25;
  delta.gold -= theft;
  W.theft = theft;
  // emprunts
  let loanPay = 0;
  for (const l of S.loans || []) { const pay = Math.min(l.pay, l.left); l.left -= pay; loanPay += pay; }
  if ((S.loans || []).some((l) => l.left <= 0.01)) {
    const done = S.loans.filter((l) => l.left <= 0.01).length;
    S.loans = S.loans.filter((l) => l.left > 0.01);
    S.stats.repaid = (S.stats.repaid || 0) + done;
    events.push({ type: "loan", text: "Un emprunt est entièrement remboursé.", tone: "win" });
  }
  delta.gold -= loanPay;
  W.loanPay = loanPay;
  for (const k of RES) S.res[k] = Math.max(0, Math.min(1e15, S.res[k] + delta[k]));
  W.rates = delta;
  W.upkeep = upkeep;

  // --- maisons : bonheur, niveau et habitants
  W.jobs = jobs; W.workers = workers; W.emp = emp;
  let happySum = 0, houses = 0, newPop = 0, top = 0;
  S.b.forEach((b, i) => {
    const def = BY_ID[b.t];
    if (!isHouse(def)) return;
    houses++;
    const hh = houseHappiness(S, W, b);
    const target = W.access[i] ? houseLevelFor(hh.covered, hh.total, hh.pol) : 1;
    // le niveau monte doucement, descend tout de suite
    if (target > b.l && random() < 0.25) b.l++;
    else if (target < b.l) b.l = target;
    const cap = houseCap(era, b.l, def);
    if (!W.access[i]) b.p = Math.max(0, b.p - Math.ceil(b.p * 0.1));
    else if (S.res.food <= 0 || hh.total < 28) b.p = Math.max(0, b.p - Math.max(1, Math.ceil(b.p * 0.05)));
    else if (hh.total >= 38 && b.p < cap) b.p = Math.min(cap, b.p + Math.max(1, Math.ceil(cap * 0.07 * (hh.total / 70) * mods.growth)));
    if (b.p > cap) b.p = cap;
    happySum += hh.total * Math.max(1, b.p);
    newPop += b.p;
    top = Math.max(top, b.l);
  });
  const weight = S.b.reduce((a, b) => a + (isHouse(BY_ID[b.t]) ? Math.max(1, b.p) : 0), 0);
  W.happy = weight ? happySum / weight : 50;
  W.pop = newPop;
  W.houses = houses;
  if (newPop > S.best) S.best = newPop;
  if (S.month % 12 === 0) { S.hist = (S.hist || []).concat(newPop).slice(-160); S.gold = (S.gold || []).concat(Math.round(S.res.gold)).slice(-160); }
  W.unemp = workers ? Math.max(0, workers - jobs) / workers : 0;
  let landSum = 0, landN = 0;
  for (const b of S.b) if (b.t === "house") { landSum += W.land[idx(b.x, b.y)]; landN++; }
  W.landAvg = landN ? landSum / landN : 0;

  // --- zones : demande (façon SimCity) et niveau des commerces / industries
  let capTotal = 0, capC = 0;
  for (const b of S.b) { const def = BY_ID[b.t]; if (isHouse(def)) capTotal += houseCap(era, b.l, def); else if (b.t === "shop") capC += 25 * b.l; }
  const vacancy = capTotal ? Math.max(0, capTotal - newPop) / capTotal : 0;
  const clampD = (v) => Math.round(Math.max(-100, Math.min(100, v)));
  W.demand = {
    r: clampD(40 + 50 * (jobs - workers) / Math.max(30, workers) + (W.happy - 55) * 0.5 - vacancy * 80),
    c: era >= 1 ? clampD(20 + 100 * (newPop * 0.9 - capC) / Math.max(60, newPop)) : -100,
    i: era >= 2 ? clampD(15 + 90 * (workers - jobs) / Math.max(30, workers) + 60 * (goodsNeed - goods) / Math.max(10, goodsNeed)) : -100
  };
  S.b.forEach((b, i) => {
    if (b.t !== "shop" && b.t !== "industry") return;
    const k = idx(b.x, b.y);
    let target = 1;
    if (b.t === "shop") target = W.land[k] >= 60 ? 3 : W.land[k] >= 32 ? 2 : 1;
    else if (W.cover.savoir[k]) target = W.emp > 0.9 && (era < 4 || eRatio > 0.9) ? 3 : 2;
    if (!W.access[i]) target = 1;
    if (target > b.l && random() < 0.12) b.l++;
    else if (target < b.l && random() < 0.1) b.l--;
  });
  // abandon : une boutique sans clients ou une usine sans ouvriers finit par fermer
  for (let i = S.b.length - 1; i >= 0; i--) {
    const b = S.b[i];
    const d = b.t === "shop" ? W.demand.c : b.t === "industry" ? W.demand.i : 0;
    if (d < -70 && random() < 0.01) {
      events.push({ type: "closed", text: b.t === "shop" ? "Un commerce a fermé faute de clients." : "Une usine a fermé faute d'ouvriers.", tone: "" });
      S.b.splice(i, 1); W.dirty = true;
    }
  }

  // --- incendies en cours
  S.b.forEach((b, i) => {
    if (!b.f) return;
    const def = BY_ID[b.t];
    const wet = W.cover.eau[idx(b.x, b.y)] > 0;
    const firemen = W.cover.pompiers[idx(b.x, b.y)] > 0;
    b.f -= firemen ? 8 : wet ? 3 : 1;
    if (b.f <= 0) {
      delete b.f;
      if (!wet && !firemen && random() < 0.5) {
        events.push({ type: "burned", text: `${def.name} a brûlé…`, tone: "bad", x: b.x, y: b.y, remove: i });
      } else events.push({ type: "out", text: `L'incendie (${def.name}) est éteint.`, tone: "", x: b.x, y: b.y });
    }
  });
  const burned = events.filter((e) => e.remove !== undefined).map((e) => e.remove).sort((a, b) => b - a);
  for (const i of burned) S.b.splice(i, 1);
  if (burned.length) W.dirty = true;

  // --- évènements aléatoires (environ tous les 3 ans)
  if (S.month > 24 && random() < 1 / 36) {
    const scale = Math.max(20, newPop * (1 + era));
    const houseList = S.b.filter((b) => isHouse(BY_ID[b.t]));
    const pool = [
      ["caravan", 22], ["harvest", 18], ["festival", 12], ["plague", newPop > 60 ? 12 : 0], ["fire", era >= 1 ? 18 * mods.fire : 0],
      ["meteor", 6], ["flood", 8], ["storm", 8], ["boom", 7], ["immigrants", 9],
      ["blackout", era >= 4 ? 10 : 0], ["hack", era >= 6 ? 8 : 0], ["gang", era >= 7 ? 9 : 0], ["quake", era >= 2 ? 5 : 0]
    ];
    let roll = random() * pool.reduce((a, [, w]) => a + w, 0);
    let type = pool[0][0];
    for (const [t, w] of pool) { if ((roll -= w) < 0) { type = t; break; } }
    const say = (text, tone, extra = {}) => events.push({ type, text, tone, ...extra });
    if (type === "caravan") { const n = Math.round(scale * 0.8 * mods.caravan); S.res.gold += n; say(EVENT_TEXT.caravan.replace("{n}", n), "win"); }
    else if (type === "harvest") { const n = Math.round(scale * 0.6); S.res.food += n; say(EVENT_TEXT.harvest.replace("{n}", n), "win"); }
    else if (type === "festival") { S.festival = 12; say(EVENT_TEXT.festival, "win"); }
    else if (type === "plague") {
      let health = 0, total = 0;
      for (const b of houseList) { total++; if (W.cover.sante[idx(b.x, b.y)]) health++; }
      const lost = Math.round(newPop * 0.12 * (1 - (total ? health / total : 0)));
      if (lost > 0) {
        let left = lost;
        for (const b of houseList) if (left > 0 && !W.cover.sante[idx(b.x, b.y)]) { const d = Math.min(b.p, Math.ceil(lost / Math.max(1, total - health))); b.p -= d; left -= d; }
        say(EVENT_TEXT.plague.replace("{n}", lost), "bad");
      } else say("Une épidémie a été évitée grâce à tes services de santé !", "win");
    } else if (type === "fire") {
      const cand = S.b.filter((b) => !BY_ID[b.t].fixed && !BY_ID[b.t].wonder && !b.f && !W.cover.pompiers[idx(b.x, b.y)] && !(W.cover.ordre[idx(b.x, b.y)] && random() < 0.6));
      if (cand.length) {
        const b = cand[Math.floor(random() * cand.length)];
        b.f = 14;
        S.stats.fires++;
        say(EVENT_TEXT.fire.replace("{b}", BY_ID[b.t].name), "bad", { x: b.x, y: b.y });
      }
    } else if (type === "hack") {
      const safe = W.cover.ordre[idx(CENTER.x, CENTER.y)] > 0;
      const n = Math.round(S.res.know * (safe ? 0.02 : 0.08));
      S.res.know -= n;
      say(EVENT_TEXT.hack.replace("{n}", n), "bad");
    } else if (type === "meteor") { const n = Math.round(scale * 0.3); S.res.know += n; say(EVENT_TEXT.meteor.replace("{n}", n), "win"); }
    else if (type === "flood") {
      // les maisons au bord de l'eau perdent des habitants (sauf si l'eau est « maîtrisée » : aqueduc, château d'eau…)
      let lost = 0;
      for (const b of houseList) {
        if (countNear(W, T.WATER, b.x, b.y, BY_ID[b.t].size, 1) && !(era >= 1 && W.cover.eau[idx(b.x, b.y)] > 1)) { const d = Math.floor(b.p * 0.4); b.p -= d; lost += d; }
      }
      say(lost ? `Crue ! Les quartiers au bord de l'eau sont inondés : −${lost} habitants.` : "La rivière est sortie de son lit, mais aucun quartier n'a été touché.", lost ? "bad" : "");
    } else if (type === "storm") {
      const n = Math.round(S.res.food * 0.15);
      S.res.food -= n;
      say(`Violente tempête : les récoltes sont abîmées (−${n} nourriture).`, "bad", { storm: true });
    } else if (type === "boom") { S.boom = 12; say("Âge d'or ! Toute la production augmente de 25 % pendant un an.", "win"); }
    else if (type === "immigrants") {
      let n = 0;
      for (const b of houseList) { const cap = houseCap(era, b.l, BY_ID[b.t]); const add = Math.min(cap - b.p, Math.ceil(cap * 0.3)); if (add > 0) { b.p += add; n += add; } }
      say(n ? `Une vague de nouveaux arrivants s'installe : +${n} habitants !` : "Des voyageurs voulaient s'installer, mais il n'y avait plus de place.", n ? "win" : "");
    } else if (type === "blackout") {
      if (W.energy.prod >= W.energy.need * 1.2) say("Une surtension a été absorbée grâce à ta réserve d'énergie.", "win");
      else { S.blackout = 6; say("Panne de courant géante ! L'énergie est très réduite pendant 6 mois (garde 20 % de marge pour l'éviter).", "bad", { blackout: true }); }
    } else if (type === "gang") {
      const safe = W.cover.ordre[idx(CENTER.x, CENTER.y)] > 0;
      const n = Math.round(S.res.gold * (safe ? 0.02 : 0.1));
      S.res.gold -= n;
      say(safe ? `Un gang a tenté un braquage, les drones l'ont arrêté (−${n} or).` : `Un gang cyber braque la banque centrale : −${n} or ! (La sécurité au centre-ville limite les dégâts.)`, "bad");
    } else if (type === "quake") {
      const cand = S.b.filter((b) => !BY_ID[b.t].fixed && !BY_ID[b.t].wonder && !isHouse(BY_ID[b.t]));
      if (cand.length && random() < 0.5) {
        const b = cand[Math.floor(random() * cand.length)];
        const i = S.b.indexOf(b);
        say(`Tremblement de terre ! ${BY_ID[b.t].name} s'est effondré.`, "bad", { x: b.x, y: b.y, quake: true });
        S.b.splice(i, 1); W.dirty = true;
      } else say("La terre a tremblé, mais la ville a tenu bon.", "", { quake: true });
    }
  }

  // --- objectifs
  const qi = questInfo(S, W);
  if (qi?.ok) {
    for (const [k, v] of Object.entries(qi.reward)) S.res[k] += v;
    S.q = (S.q || 0) + 1;
    events.push({ type: "quest", text: `Objectif accompli : ${qi.text} !`, reward: qi.reward, blue: qi.blue, tone: "win" });
  }

  // --- succès
  const wonders = S.b.filter((b) => BY_ID[b.t].wonder).length;
  const checks = {
    pop100: newPop >= 100, pop1000: newPop >= 1000, pop5000: newPop >= 5000, pop10000: newPop >= 10000,
    house3: top >= 3, wonder3: wonders >= 3, wonder8: wonders >= 8, happy90: newPop >= 500 && W.happy >= 90,
    victory: S.b.some((b) => b.t === "w7"),
    law1: (S.laws || []).length > 0,
    trader: (S.stats.trades || 0) >= 25,
    quest10: (S.q || 0) >= 10,
    questall: (S.q || 0) >= QUESTS.length,
    types30: new Set(S.b.map((b) => b.t)).size >= 30,
    firefree: S.b.some((b) => b.t === "firehouse"),
    sea: S.b.some((b) => b.t === "offshore"),
    winter10: (S.stats.winters || 0) >= 10
  };
  for (const [id, ok] of Object.entries(checks)) if (ok && !S.ach.includes(id)) { S.ach.push(id); events.push({ type: "ach", id }); }

  // --- défis urbains
  for (const c of CHALLENGES) {
    if (S.ch.includes(c.id)) continue;
    const [have, need] = c.check(S, W);
    if (have >= need) {
      S.ch.push(c.id);
      for (const [k, v] of Object.entries(c.reward)) S.res[k] += v;
      events.push({ type: "challenge", text: `Défi réussi : ${c.name} !`, reward: c.reward, blue: c.blue, tone: "win" });
    }
  }

  // --- Piaf : les habitants donnent leur avis (environ tous les 5 mois)
  if (newPop > 0 && random() < 0.2) {
    const post = makePost(S, W, random);
    if (post) { S.feed = [{ ...post, m: S.month, e: era, y: yearOf(S) }, ...(S.feed || [])].slice(0, 40); events.push({ type: "feed", post }); }
  }

  // --- zones : les habitants et les entreprises construisent sur les zones
  const spots = { 1: [], 2: [], 3: [] };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = idx(x, y), z = W.zone[k];
    if (!z || W.occ[k] >= 0 || W.road[k]) continue;
    const t = W.terr[k];
    if (t !== T.GRASS && t !== T.SAND && t !== T.FOREST) continue;
    if (touchesRoad(W, x, y, 1)) spots[z].push(k);
  }
  const used = new Set();
  const dem = { 1: W.demand.r, 2: W.demand.c, 3: W.demand.i };
  for (const z of [1, 2, 3]) {
    const d = dem[z];
    if (d <= 0 || !spots[z].length || ZONES[z].era > era) continue;
    const tries = d > 70 ? 3 : d > 35 ? 2 : 1;
    for (let n = 0; n < tries; n++) {
      if (random() > d / 100 + 0.1) continue;
      const k = spots[z][Math.floor(random() * spots[z].length)];
      if (used.has(k)) continue;
      used.add(k);
      const x = k % N, y = Math.floor(k / N);
      if (W.terr[k] === T.FOREST) { const terr = S.terr.split(""); terr[k] = String(T.GRASS); S.terr = terr.join(""); W.terr[k] = T.GRASS; }
      S.b.push({ t: ZONE_BUILDING[z], x, y, p: 0, l: 1, v: Math.floor(random() * 1000), z: 1 });
      W.dirty = true;
    }
  }
  if (checks.victory && !S.won) { S.won = true; events.push({ type: "victory" }); }
  return events;
}

export function extinguish(S, b) {
  const price = Math.max(10, Math.round(25 * (1 + S.era) ** 1.6));
  if (!b?.f) return "";
  if (S.res.gold < price) return `Il faut ${price} or pour éteindre le feu.`;
  S.res.gold -= price;
  delete b.f;
  return `Feu éteint (−${price} or).`;
}
export const extinguishPrice = (S) => Math.max(10, Math.round(25 * (1 + S.era) ** 1.6));

/* ===================== Ères ===================== */

export function advanceInfo(S, W) {
  const next = ADVANCE[S.era + 1];
  if (!next) return null;
  const pop = W.pop;
  const rows = [{ key: "pop", label: "Habitants", have: pop, need: next.pop, ok: pop >= next.pop }];
  for (const [k, v] of Object.entries(next.cost)) rows.push({ key: k, label: RES_NAMES[k], have: S.res[k], need: v, ok: S.res[k] >= v });
  return { era: S.era + 1, rows, ok: rows.every((r) => r.ok) };
}

export function advance(S, W) {
  const info = advanceInfo(S, W);
  if (!info || !info.ok) return false;
  for (const [k, v] of Object.entries(ADVANCE[info.era].cost)) S.res[k] -= v;
  S.era = info.era;
  S.em = S.month;
  const id = `era${S.era}`;
  if (!S.ach.includes(id)) S.ach.push(id);
  W.dirty = true;
  return true;
}

export function yearOf(S) {
  // le temps file plus vite aux époques anciennes
  const speed = [60, 12, 4, 2, 1.5, 1, 0.6, 0.4][S.era];
  return ERAS[S.era].year + Math.floor(((S.month - (S.em || 0)) / 12) * speed);
}
