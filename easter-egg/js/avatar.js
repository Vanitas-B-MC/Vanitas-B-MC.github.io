// js/avatar.js — catalogue du Personnage : emplacements, prix, raretés, déblocages par succès et sauvegarde.
// Les dessins sont dans avatar-art.js. Ici on décide seulement ce qui coûte quoi et ce qui est équipé.

import { ART, BACKGROUNDS, SKINS, COLORS, EYE_COLORS } from "./avatar-art.js";

// Monnaies acceptées par la boutique (les âmes sont celles du Donjon).
export const CURRENCIES = {
  credits: { name: "crédits", icon: "¤" },
  blue: { name: "pièces bleues", icon: "●" },
  trophies: { name: "trophées", icon: "✦" },
  souls: { name: "âmes", icon: "☽" }
};

export const RARITIES = {
  commun: { name: "Commun", rank: 0 },
  rare: { name: "Rare", rank: 1 },
  epique: { name: "Épique", rank: 2 },
  legendaire: { name: "Légendaire", rank: 3 },
  mythique: { name: "Mythique", rank: 4 }
};

// Emplacements affichés dans l'onglet, dans cet ordre. color : clé de la couleur associée dans le look.
export const SLOTS = [
  { id: "hair", name: "Coiffure", color: "hairColor", palette: "colors" },
  { id: "eyes", name: "Yeux", color: "eyeColor", palette: "eyes" },
  { id: "mouth", name: "Bouche" },
  { id: "skin", name: "Peau", palette: "skins", paletteOnly: true },
  { id: "top", name: "Haut", color: "topColor", palette: "colors" },
  { id: "bottom", name: "Bas", color: "bottomColor", palette: "colors" },
  { id: "shoes", name: "Chaussures", color: "shoesColor", palette: "colors" },
  { id: "head", name: "Tête", color: "headColor", palette: "colors" },
  { id: "face", name: "Visage", color: "faceColor", palette: "colors" },
  { id: "back", name: "Dos", color: "backColor", palette: "colors" },
  { id: "bg", name: "Fond" }
];

// Conditions de déblocage par succès : lues dans la sauvegarde de l'arcade (wallet.data).
const REQS = {
  donjon50: { text: "Atteindre l'étage 50 du Donjon", test: (d) => d.bestDungeon >= 50, progress: (d) => `${d.bestDungeon} / 50` },
  donjon20: { text: "Atteindre l'étage 20 du Donjon", test: (d) => d.bestDungeon >= 20, progress: (d) => `${d.bestDungeon} / 20` },
  champion: { text: "Devenir Champion dans Chasse aux Titans", test: (d) => !!d.hunt?.champion, progress: (d) => `${d.hunt?.badges || 0} / 8 badges` },
  vague50: { text: "Repousser 50 vagues au Pare-feu", test: (d) => d.bestWave >= 50, progress: (d) => `${d.bestWave} / 50` },
  survie15: { text: "Survivre 15 minutes dans Survivor Arena", test: (d) => d.bestSurvivor >= 900, progress: (d) => `${Math.floor(d.bestSurvivor / 60)} / 15 min` },
  formatage: { text: "Formater une fois le Mineur de données", test: (d) => (d.ck?.runs || 0) >= 1, progress: (d) => `${d.ck?.runs || 0} / 1` },
  demineur: { text: "Finir le Démineur en difficile", test: (d) => (d.mines?.hard || 0) > 0, progress: () => "pas encore" },
  snake100: { text: "Faire 100 points au Data Snake", test: (d) => d.bestSnake >= 100, progress: (d) => `${d.bestSnake} / 100` }
};

// Prix et raretés des éléments. Absent de la liste = gratuit (commun).
//   [rareté, monnaie, montant]  ou  [rareté, "req", idDeCondition]
const PRICES = {
  "eyes:clin": ["commun", "credits", 2500],
  "eyes:spirale": ["rare", "credits", 1e9],
  "eyes:etoile": ["rare", "blue", 8],
  "eyes:chat": ["rare", "blue", 12],
  "eyes:coeur": ["epique", "trophies", 1500],
  "eyes:cyber": ["epique", "blue", 30],

  "mouth:chat": ["commun", "credits", 2500],
  "mouth:langue": ["commun", "credits", 5000],
  "mouth:crocs": ["rare", "souls", 300],

  "hair:couettes": ["commun", "credits", 10000],
  "hair:chignon": ["commun", "credits", 10000],
  "hair:hime": ["commun", "credits", 50000],
  "hair:piques": ["rare", "blue", 15],
  "hair:afro": ["rare", "blue", 15],
  "hair:undercut": ["epique", "trophies", 2000],

  "top:mariniere": ["commun", "credits", 25000],
  "top:sweat": ["commun", "credits", 50000],
  "top:uniforme": ["rare", "credits", 250000],
  "top:robe": ["rare", "credits", 1e6],
  "top:kimono": ["rare", "blue", 25],
  "top:trench": ["rare", "blue", 30],
  "top:techwear": ["epique", "blue", 50],
  "top:armure": ["epique", "trophies", 6000],
  "top:netrunner": ["legendaire", "req", "formatage"],

  "bottom:plissee": ["commun", "credits", 20000],
  "bottom:cargo": ["commun", "credits", 40000],
  "bottom:jupe-neon": ["rare", "blue", 20],

  "shoes:mocassins": ["commun", "credits", 5000],
  "shoes:geta": ["commun", "credits", 30000],
  "shoes:bottes": ["commun", "credits", 80000],
  "shoes:neon": ["rare", "blue", 20],

  "head:noeud": ["commun", "credits", 5000],
  "head:fleur": ["commun", "credits", 8000],
  "head:casquette": ["commun", "credits", 15000],
  "head:bonnet": ["commun", "credits", 25000],
  "head:chat": ["rare", "blue", 20],
  "head:lapin": ["rare", "blue", 20],
  "head:casque": ["rare", "blue", 35],
  "head:antennes": ["epique", "trophies", 1200],
  "head:sorciere": ["epique", "trophies", 3000],
  "head:cornes": ["epique", "souls", 500],
  "head:aureole": ["legendaire", "souls", 1500],
  "head:couronne": ["mythique", "req", "donjon50"],

  "face:pansement": ["commun", "credits", 3000],
  "face:lunettes": ["commun", "credits", 5000],
  "face:peinture": ["commun", "credits", 12000],
  "face:masque": ["commun", "credits", 20000],
  "face:soleil": ["rare", "blue", 15],
  "face:bandeau": ["rare", "souls", 250],
  "face:visiere": ["epique", "blue", 40],

  "back:cape": ["rare", "credits", 500000],
  "back:queue": ["rare", "blue", 25],
  "back:ange": ["legendaire", "souls", 1000],
  "back:demon": ["legendaire", "souls", 1000],
  "back:katana": ["legendaire", "trophies", 8000],
  "back:meca": ["mythique", "req", "vague50"],
  "back:flammes": ["mythique", "req", "survie15"],

  "bg:arcade": ["commun", "credits", 10000],
  "bg:ciel": ["commun", "credits", 20000],
  "bg:nuit": ["commun", "credits", 50000],
  "bg:sakura": ["rare", "blue", 10],
  "bg:ville": ["rare", "blue", 20],
  "bg:synthwave": ["epique", "blue", 30],
  "bg:matrix": ["epique", "req", "snake100"],
  "bg:donjon": ["rare", "souls", 400],
  "bg:dore": ["legendaire", "credits", 1e15],
  "bg:abysse": ["mythique", "req", "champion"]
};

const BG_NAMES = {
  aucun: "Aucun", uni: "Uni", nuit: "Nuit étoilée", synthwave: "Synthwave", ville: "Night City", matrix: "Code vert",
  sakura: "Sakura", donjon: "Donjon", ciel: "Ciel bleu", arcade: "Damier arcade", abysse: "Abysse", dore: "Pluie d'or"
};

// Rareté déduite du prix pour les couleurs (définies dans avatar-art.js).
const colorRarity = (p) => (!p ? "commun" : p.cur === "credits" ? "commun" : p.cur === "blue" ? "rare" : p.cur === "trophies" ? "epique" : "legendaire");

/* ---------- Catalogue complet ---------- */

// Clé d'un élément : "slot:id" (ex. "hair:afro"). Couleurs : "skin:miel", "color:or", "eye:neon".
export const CATALOG = new Map();
function put(key, slot, id, name, entry) {
  const [rarity = "commun", cur = null, amount = 0] = entry || [];
  CATALOG.set(key, {
    key, slot, id, name, rarity,
    price: cur && cur !== "req" ? { cur, n: amount } : null,
    req: cur === "req" ? amount : null
  });
}
for (const [slot, list] of Object.entries(ART)) for (const it of list) put(`${slot}:${it.id}`, slot, it.id, it.name, PRICES[`${slot}:${it.id}`]);
for (const id of Object.keys(BACKGROUNDS)) put(`bg:${id}`, "bg", id, BG_NAMES[id] || id, PRICES[`bg:${id}`]);
for (const c of SKINS) put(`skin:${c.id}`, "skin", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);
for (const c of COLORS) put(`color:${c.id}`, "color", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);
for (const c of EYE_COLORS) put(`eye:${c.id}`, "eye", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);

export const itemsOf = (slot) => [...CATALOG.values()].filter((it) => it.slot === slot);
export const reqOf = (it) => (it.req ? REQS[it.req] : null);
export const isFree = (it) => !it.price && !it.req;

// L'élément est-il disponible ? (gratuit, acheté, ou condition remplie)
export function owns(avatar, data, key) {
  const it = CATALOG.get(key);
  if (!it) return false;
  if (isFree(it) || avatar.owned.includes(key)) return true;
  return !!(it.req && REQS[it.req]?.test(data));
}

/* ---------- Apparence ---------- */

export const LOOK_KEYS = ["skin", "eyes", "eyeColor", "mouth", "hair", "hairColor", "top", "topColor", "bottom", "bottomColor",
  "shoes", "shoesColor", "head", "headColor", "face", "faceColor", "back", "backColor", "bg"];

// Clé du catalogue correspondant à une valeur du look (pour vérifier qu'elle est possédée).
export function lookKey(k, value) {
  if (k === "skin") return `skin:${value}`;
  if (k === "eyeColor") return `eye:${value}`;
  if (k.endsWith("Color")) return `color:${value}`;
  return `${k}:${value}`;
}

export const DEFAULT_LOOK = {
  skin: "peche", eyes: "rond", eyeColor: "turquoise", mouth: "sourire",
  hair: "court", hairColor: "brun", top: "tshirt", topColor: "cyan", bottom: "short", bottomColor: "marine",
  shoes: "baskets", shoesColor: "rouge", head: "aucun", headColor: "rouge", face: "aucun", faceColor: "noir",
  back: "aucun", backColor: "rouge", bg: "uni"
};

export const freshAvatar = () => ({ owned: [], look: { ...DEFAULT_LOOK } });

// Reprend la partie « avatar » d'une sauvegarde. Les éléments inconnus (venus d'une version plus récente) sont gardés
// tels quels dans `owned` pour ne jamais perdre un achat ; le look n'utilise que ce que ce code sait dessiner.
export function sanitizeAvatar(raw) {
  const av = freshAvatar();
  if (!raw || typeof raw !== "object") return av;
  if (Array.isArray(raw.owned)) {
    for (const key of raw.owned.slice(0, 500)) {
      if (typeof key === "string" && /^[a-z]+:[a-z0-9-]{1,30}$/.test(key) && !av.owned.includes(key)) av.owned.push(key);
    }
  }
  if (raw.look && typeof raw.look === "object") {
    for (const k of LOOK_KEYS) {
      const v = raw.look[k];
      if (typeof v === "string" && CATALOG.has(lookKey(k, v))) av.look[k] = v;
    }
  }
  return av;
}
