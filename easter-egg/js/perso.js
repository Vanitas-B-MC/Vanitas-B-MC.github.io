// js/perso.js — catalogue du personnage de la page secrète : emplacements, prix, raretés, déblocages par succès et sauvegarde.
// Les dessins sont dans perso-art.js. Ici on décide seulement ce qui coûte quoi et ce qui est équipé.

import { ART, BACKGROUNDS, SKINS, COLORS, EYE_COLORS, GRAD_MODES } from "./perso-art.js";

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
  { id: "body", name: "Corps" },
  { id: "hair", name: "Coiffure", color: "hairColor", palette: "colors" },
  { id: "eyes", name: "Yeux", color: "eyeColor", palette: "eyes" },
  { id: "mouth", name: "Bouche" },
  { id: "skin", name: "Peau", palette: "skins", paletteOnly: true },
  { id: "outfit", name: "Ensemble", color: "outfitColor", palette: "colors" },
  { id: "top", name: "Haut", color: "topColor", palette: "colors" },
  { id: "bottom", name: "Bas", color: "bottomColor", palette: "colors" },
  { id: "socks", name: "Chaussettes", color: "socksColor", palette: "colors" },
  { id: "shoes", name: "Chaussures", color: "shoesColor", palette: "colors" },
  { id: "acc", name: "Accessoires", color: "accColor", palette: "colors" },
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

  "hair:antenne": ["commun", "credits", 8000], "hair:petit-ebouriffe": ["commun", "credits", 8000], "hair:ondules": ["rare", "blue", 10],
  "hair:ondules-mi": ["rare", "blue", 14], "hair:meche": ["commun", "credits", 12000], "eyes:las-mi": ["commun", "credits", 3000],
  "top:hoodie-chat": ["rare", "blue", 20], "top:pull-oversize": ["commun", "credits", 45000], "top:flanelle": ["commun", "credits", 35000],
  "top:teddy": ["rare", "credits", 220000], "top:epaules-nues": ["commun", "credits", 30000], "top:chemisier": ["commun", "credits", 40000],
  "top:veste-militaire": ["rare", "souls", 250], "top:haori": ["epique", "trophies", 1600], "top:gilet-doudoune": ["commun", "credits", 50000],
  "bottom:flare": ["rare", "credits", 120000], "bottom:crayon": ["commun", "credits", 35000], "bottom:cycliste": ["commun", "credits", 15000],
  "bottom:asymetrique": ["rare", "blue", 12], "bottom:sarouel": ["commun", "credits", 30000], "bottom:short-volants": ["commun", "credits", 25000],
  "outfit:kigurumi": ["epique", "blue", 45], "outfit:robe-pull": ["rare", "credits", 200000], "outfit:gakuran": ["rare", "blue", 30],
  "outfit:princesse": ["legendaire", "trophies", 6000], "outfit:motard": ["epique", "souls", 800],
  "socks:froufrous": ["commun", "credits", 6000], "socks:chaussettes-chat": ["rare", "blue", 8],
  "shoes:tongs": ["commun", "credits", 5000], "shoes:cuissardes": ["epique", "blue", 40], "shoes:plateformes": ["rare", "credits", 180000],
  "shoes:babies-noeud": ["commun", "credits", 30000], "acc:banane": ["commun", "credits", 20000], "acc:foulard": ["commun", "credits", 15000],
  "acc:ceinture-cloutee": ["rare", "souls", 150], "acc:parapluie": ["rare", "credits", 90000],
  "hair:couettes": ["commun", "credits", 10000],
  "hair:chignon": ["commun", "credits", 10000],
  "hair:hime": ["commun", "credits", 50000],
  "hair:piques": ["rare", "blue", 15],
  "hair:afro": ["rare", "blue", 15],
  "hair:undercut": ["epique", "trophies", 2000],

  "top:mariniere": ["commun", "credits", 25000],
  "top:sweat": ["commun", "credits", 50000],
  "top:uniforme": ["rare", "credits", 250000],
  "outfit:robe": ["rare", "credits", 1e6],
  "outfit:kimono": ["rare", "blue", 25],
  "top:trench": ["rare", "blue", 30],
  "top:techwear": ["epique", "blue", 50],
  "top:armure": ["epique", "trophies", 6000],
  "outfit:netrunner": ["legendaire", "req", "formatage"],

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

  // Garde-robe (perso-wardrobe.js)
  "top:chemise": ["commun", "credits", 30000], "top:col-roule": ["commun", "credits", 40000], "top:crop": ["commun", "credits", 25000],
  "top:cardigan": ["commun", "credits", 60000], "top:veste-jean": ["rare", "credits", 200000], "top:perfecto": ["rare", "blue", 25],
  "top:maillot": ["commun", "credits", 50000], "top:hawai": ["rare", "credits", 150000], "top:corset": ["epique", "blue", 40],
  "top:volants": ["rare", "credits", 120000], "top:polo": ["commun", "credits", 35000], "top:blazer": ["rare", "credits", 400000],
  "top:doudoune": ["rare", "blue", 20], "top:noel": ["epique", "trophies", 1500], "top:resille": ["epique", "souls", 400],
  "bottom:jean": ["commun", "credits", 30000], "bottom:jean-troue": ["commun", "credits", 60000], "bottom:jogging": ["commun", "credits", 25000],
  "bottom:legging": ["commun", "credits", 20000], "bottom:mini-cuir": ["rare", "blue", 15], "bottom:jupe-longue": ["rare", "credits", 150000],
  "bottom:short-jean": ["commun", "credits", 40000], "bottom:bermuda": ["commun", "credits", 30000], "bottom:large": ["rare", "credits", 180000],
  "bottom:tutu": ["epique", "trophies", 1200], "bottom:kilt": ["epique", "souls", 350],
  "outfit:salopette": ["commun", "credits", 80000], "outfit:combi": ["rare", "credits", 300000], "outfit:robe-ete": ["commun", "credits", 100000],
  "outfit:robe-soiree": ["legendaire", "credits", 1e12], "outfit:lolita": ["epique", "blue", 60], "outfit:soubrette": ["epique", "trophies", 3000],
  "outfit:pyjama": ["commun", "credits", 50000], "outfit:mage": ["legendaire", "souls", 1500], "outfit:costume": ["rare", "credits", 2e6],
  "outfit:scolaire": ["rare", "blue", 30], "outfit:spatiale": ["mythique", "req", "donjon20"], "outfit:bleu-travail": ["commun", "credits", 70000],
  "outfit:ninja": ["legendaire", "trophies", 7000], "outfit:qipao": ["epique", "blue", 70],
  "socks:courtes": ["commun", "credits", 2000], "socks:mi-bas": ["commun", "credits", 4000], "socks:hautes": ["commun", "credits", 8000],
  "socks:collants": ["commun", "credits", 10000], "socks:resille": ["rare", "blue", 10], "socks:arc-en-ciel": ["rare", "credits", 250000],
  "socks:depareillees": ["commun", "credits", 15000], "socks:jambieres": ["rare", "blue", 12], "socks:coeurs": ["epique", "trophies", 800],
  "socks:rayees": ["commun", "credits", 12000],
  "shoes:sandales": ["commun", "credits", 8000], "shoes:talons": ["rare", "blue", 15], "shoes:rangers": ["rare", "credits", 300000],
  "shoes:pluie": ["commun", "credits", 20000], "shoes:lapins": ["epique", "trophies", 1000], "shoes:rollers": ["epique", "blue", 45],
  "shoes:montantes": ["commun", "credits", 60000], "shoes:bottines": ["rare", "credits", 150000], "shoes:sabots": ["commun", "credits", 25000],
  "shoes:pointues": ["legendaire", "souls", 900],
  "acc:echarpe": ["commun", "credits", 10000], "acc:cravate": ["commun", "credits", 12000], "acc:papillon": ["commun", "credits", 15000],
  "acc:choker": ["rare", "blue", 8], "acc:grelot": ["rare", "blue", 12], "acc:medaillon": ["epique", "souls", 300],
  "acc:sac": ["commun", "credits", 40000], "acc:gants": ["commun", "credits", 20000], "acc:mitaines": ["commun", "credits", 25000],
  "acc:bracelets": ["rare", "credits", 200000], "acc:montre": ["epique", "blue", 35], "acc:bretelles": ["commun", "credits", 18000],
  "acc:bouee": ["legendaire", "trophies", 5000], "acc:peluche": ["epique", "req", "snake100"],
  "head:couronne-fleurs": ["rare", "credits", 120000], "head:tiare": ["epique", "blue", 40], "head:haut-de-forme": ["rare", "credits", 500000],
  "head:beret": ["commun", "credits", 30000], "head:renard": ["rare", "blue", 22], "head:licorne": ["legendaire", "trophies", 6000],
  "head:viking": ["epique", "souls", 700], "head:bandana": ["commun", "credits", 20000], "head:paille": ["commun", "credits", 45000],
  "head:cowboy": ["rare", "credits", 250000], "head:nuage": ["mythique", "req", "survie15"],
  "face:masque-renard": ["epique", "blue", 35], "face:cicatrice": ["rare", "souls", 200], "face:rousseur": ["commun", "credits", 5000],
  "face:monocle": ["rare", "credits", 300000], "face:etoiles": ["rare", "blue", 12], "face:ninja": ["rare", "trophies", 900],
  "face:moustache": ["commun", "credits", 15000], "face:coeurs": ["commun", "credits", 8000],
  "back:fee": ["epique", "blue", 50], "back:papillon": ["epique", "trophies", 2500], "back:queue-renard": ["rare", "blue", 25],
  "back:queue-dragon": ["legendaire", "souls", 1200], "back:sac-a-dos": ["commun", "credits", 50000], "back:guitare": ["rare", "credits", 1e6],
  "back:ballons": ["rare", "credits", 400000], "back:etoiles": ["mythique", "credits", 1e18], "back:bouclier": ["epique", "souls", 600],
  "back:carquois": ["rare", "trophies", 1800],

  // Tenues données par un employeur du simulateur de vie (["rareté", "job", idDuBoulot]).
  "outfit:serveur": ["rare", "job", "cafe"], "outfit:livreur": ["rare", "job", "livreur"], "outfit:sport": ["rare", "job", "gym"],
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
  chambre: "Ma chambre", lycee: "Salle de classe", cafe: "Café Kawa", parc: "Parc", plage: "Plage", centre: "Centre commercial", gym: "Salle de sport",
  sakura: "Sakura", donjon: "Donjon", ciel: "Ciel bleu", arcade: "Damier arcade", abysse: "Abysse", dore: "Pluie d'or"
};

// Rareté déduite du prix pour les couleurs (définies dans perso-art.js).
const colorRarity = (p) => (!p ? "commun" : p.cur === "credits" ? "commun" : p.cur === "blue" ? "rare" : p.cur === "trophies" ? "epique" : "legendaire");

/* ---------- Catalogue complet ---------- */

// Clé d'un élément : "slot:id" (ex. "hair:afro"). Couleurs : "skin:miel", "color:or", "eye:neon".
export const CATALOG = new Map();
function put(key, slot, id, name, entry) {
  const [rarity = "commun", cur = null, amount = 0] = entry || [];
  CATALOG.set(key, {
    key, slot, id, name, rarity,
    price: cur && cur !== "req" && cur !== "job" ? { cur, n: amount } : null,
    req: cur === "req" ? amount : null,
    job: cur === "job" ? amount : null
  });
}
for (const [slot, list] of Object.entries(ART)) for (const it of list) put(`${slot}:${it.id}`, slot, it.id, it.name, PRICES[`${slot}:${it.id}`]);
for (const id of Object.keys(BACKGROUNDS)) put(`bg:${id}`, "bg", id, BG_NAMES[id] || id, PRICES[`bg:${id}`]);
for (const c of SKINS) put(`skin:${c.id}`, "skin", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);
for (const c of COLORS) put(`color:${c.id}`, "color", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);
for (const [id, m] of Object.entries(GRAD_MODES)) put(`grad:${id}`, "grad", id, m.name, null);
for (const c of EYE_COLORS) put(`eye:${c.id}`, "eye", c.id, c.name, c.price && [colorRarity(c.price), c.price.cur, c.price.n]);

export const itemsOf = (slot) => [...CATALOG.values()].filter((it) => it.slot === slot);
export const reqOf = (it) => (it.req ? REQS[it.req] : null);
export const isFree = (it) => !it.price && !it.req && !it.job;

// L'élément est-il disponible ? (gratuit, acheté, ou condition remplie)
export function owns(avatar, data, key) {
  const it = CATALOG.get(key);
  if (!it) return false;
  if (isFree(it) || avatar.owned.includes(key)) return true;
  return !!(it.req && REQS[it.req]?.test(data));
}

/* ---------- Apparence ---------- */

export const LOOK_KEYS = ["hairColor2", "hairGrad", "eyeColor2", "eyeGrad", "topColor2", "topGrad", "bottomColor2", "bottomGrad",
  "outfitColor2", "outfitGrad", "body", "skin", "eyes", "eyeColor", "mouth", "hair", "hairColor", "outfit", "outfitColor", "top", "topColor",
  "bottom", "bottomColor", "socks", "socksColor", "shoes", "shoesColor", "acc", "accColor", "head", "headColor", "face", "faceColor", "back", "backColor", "bg"];

// Clé du catalogue correspondant à une valeur du look (pour vérifier qu'elle est possédée).
export function lookKey(k, value) {
  if (k === "skin") return `skin:${value}`;
  if (k.endsWith("Grad")) return `grad:${value}`;
  if (k === "eyeColor" || k === "eyeColor2") return `eye:${value}`;
  if (k.endsWith("Color") || k.endsWith("Color2")) return `color:${value}`;
  return `${k}:${value}`;
}

// Par défaut : l'OC (corps, visage, coiffure, pull et chaussures d'origine).
export const DEFAULT_LOOK = {
  hairColor2: "blanc", hairGrad: "aucun", eyeColor2: "turquoise", eyeGrad: "aucun", topColor2: "blanc", topGrad: "aucun",
  bottomColor2: "blanc", bottomGrad: "aucun", outfitColor2: "rose", outfitGrad: "aucun",
  body: "femme", skin: "petale", eyes: "oc", eyeColor: "amethyste", mouth: "oc",
  hair: "oc", hairColor: "corail", outfit: "oc", outfitColor: "layette", top: "tshirt", topColor: "cyan",
  bottom: "short", bottomColor: "marine", socks: "oc", socksColor: "lavande", shoes: "oc", shoesColor: "rouge",
  acc: "aucun", accColor: "rouge", head: "aucun", headColor: "rouge", face: "aucun", faceColor: "noir",
  back: "aucun", backColor: "rouge", bg: "uni"
};

export const freshAvatar = () => ({ owned: [], look: { ...DEFAULT_LOOK } });

// Reprend la partie « avatar » d'une sauvegarde. Les éléments inconnus (venus d'une version plus récente) sont gardés
// tels quels dans `owned` pour ne jamais perdre un achat ; le look n'utilise que ce que ce code sait dessiner.
// Anciennes sauvegardes : robe, kimono, combinaison et pull de l'OC sont passés dans « Ensemble » ;
// les chaussettes de l'OC sont séparées de ses chaussures.
const MOVED_TO_OUTFIT = new Set(["oc", "robe", "kimono", "netrunner"]);
function migrate(raw) {
  if (raw.look && !("outfit" in raw.look)) {
    const L = raw.look;
    if (MOVED_TO_OUTFIT.has(L.top)) { L.outfit = L.top; L.outfitColor = L.topColor; L.top = "tshirt"; }
    else L.outfit = "aucun";
    if (L.shoes === "oc") L.socks = "oc";
    else L.socks = "aucun";
  }
  if (Array.isArray(raw.owned)) raw.owned = raw.owned.map((k) => {
    const [slot, id] = String(k).split(":");
    return slot === "top" && MOVED_TO_OUTFIT.has(id) ? `outfit:${id}` : k;
  });
}

export function sanitizeAvatar(raw) {
  const av = freshAvatar();
  if (!raw || typeof raw !== "object") return av;
  migrate(raw);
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
