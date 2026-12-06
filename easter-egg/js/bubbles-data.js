import { HEROES, HERO_ABILITIES, heroSummonSpec } from "./bubbles-heroes.js";
// js/bubbles-data.js — données de « Bulles Néon » (tower defense à bulles en couches, façon BTD6).
// Noms, tours et améliorations originaux. Le moteur est dans bubbles.js, l'interface dans ui-bubbles.js.

export const W = 960;
export const H = 540;
export const PATH_HALF = 17;      // demi-largeur du chemin (px)

/* ---------- Bulles ----------
   layer : couleur de la couche. children : ce qui sort quand elle éclate. hp : points de vie avant d'éclater (1 par défaut).
   speed : multiplicateur de vitesse. r : rayon d'affichage.
   Immunités : noir = explosions, blanc = froid, plomb = projectiles tranchants, zébré = explosions et froid.
   Les dirigeables (moab) ne peuvent pas être gelés, seulement ralentis, et prennent des dégâts bonus « anti-dirigeable ». */
export const BUBBLES = {
  red:     { name: "Rouge",       color: "#ff2a3d", speed: 1.0, r: 9,  children: [] },
  blue:    { name: "Bleue",       color: "#2f8bff", speed: 1.4, r: 9.5, children: ["red"] },
  green:   { name: "Verte",       color: "#3ddc68", speed: 1.8, r: 10, children: ["blue"] },
  yellow:  { name: "Jaune",       color: "#fcee0a", speed: 3.2, r: 10.5, children: ["green"] },
  pink:    { name: "Rose",        color: "#ff6ec7", speed: 3.5, r: 11, children: ["yellow"] },
  black:   { name: "Noire",       color: "#16161f", speed: 1.8, r: 7.5, children: ["pink", "pink"], immune: ["explosive"] },
  white:   { name: "Blanche",     color: "#f2f4ff", speed: 2.0, r: 7.5, children: ["pink", "pink"], immune: ["cold"] },
  lead:    { name: "Plomb",       color: "#8a93a6", speed: 1.0, r: 11, children: ["black", "black"], immune: ["sharp"], fortHp: 4 },
  zebra:   { name: "Zébrée",      color: "#f2f4ff", speed: 1.8, r: 11, children: ["black", "white"], immune: ["explosive", "cold"] },
  rainbow: { name: "Arc-en-ciel", color: "#ff9a3d", speed: 2.2, r: 11.5, children: ["zebra", "zebra"] },
  ceramic: { name: "Céramique",   color: "#c07a3a", speed: 2.5, r: 12, children: ["rainbow", "rainbow"], hp: 10, fortHp: 20 },
  moab:    { name: "Dirigeable",  color: "#2f6bff", speed: 1.0, r: 26, children: ["ceramic", "ceramic", "ceramic", "ceramic"], hp: 200, fortHp: 400, moab: true, cash: 80 },
  bfb:     { name: "Bombardier",  color: "#ff2a3d", speed: 0.25, r: 34, children: ["moab", "moab", "moab", "moab"], hp: 700, fortHp: 1400, moab: true, cash: 300 },
  purple:  { name: "Violette",    color: "#9b3dff", speed: 3.0, r: 10.5, children: ["pink", "pink"], immune: ["fire", "energy", "magic"] },
  ddt:     { name: "Furtif",      color: "#2b2f3d", speed: 2.64, r: 22, children: ["ceramic", "ceramic", "ceramic", "ceramic"], hp: 400, fortHp: 800, moab: true, camo: true, immune: ["sharp", "cold", "explosive"] },
  zomg:    { name: "Forteresse",  color: "#3ddc68", speed: 0.18, r: 42, children: ["bfb", "bfb", "bfb", "bfb"], hp: 4000, fortHp: 8000, moab: true, cash: 1200 },
  bad:     { name: "Colosse",     color: "#9b3dff", speed: 0.18, r: 52, children: ["zomg", "zomg", "ddt", "ddt", "ddt"], hp: 20000, fortHp: 40000, moab: true, bad: true },
};
// Violette : résiste au feu, à l'énergie et à la magie. Furtif (DDT) : camouflé, rapide, propriétés du plomb et de la noire.
// Colosse (BAD) : insensible au recul, au gel, à l'étourdissement, à la glu et aux ralentissements.
// Chaîne simple (une bulle qui perd une couche devient la suivante) : sert aussi à la régénération.
export const CHAIN = ["red", "blue", "green", "yellow", "pink"];

// RBE : nombre de couches « rouges » qu'il faut éclater pour détruire une bulle (et vies perdues si elle passe).
const RBE_CACHE = {};
export function rbe(type, fort = false) {
  const key = type + (fort ? "!" : "");
  if (RBE_CACHE[key]) return RBE_CACHE[key];
  const b = BUBBLES[type];
  const own = fort && b.fortHp ? b.fortHp : b.hp || 1;
  return (RBE_CACHE[key] = own + b.children.reduce((s, c) => s + rbe(c, fort && BUBBLES[c].moab), 0));
}

/* ---------- Cartes ---------- */
export const MAPS = [
  { id: "circuit", name: "Circuit", desc: "Long chemin en zigzag : idéal pour débuter.",
    path: [[-30, 90], [780, 90], [780, 250], [180, 250], [180, 410], [860, 410], [860, 580]], bg: "#0b0a18", line: "#00f0ff", water: [[90, 330, 42, 95]] },
  { id: "serpent", name: "Serpent", desc: "Beaucoup de virages serrés, des zones où tout se croise.",
    path: [[-30, 470], [160, 470], [160, 70], [330, 70], [330, 470], [500, 470], [500, 70], [670, 70], [670, 470], [840, 470], [840, 70], [990, 70]], bg: "#0a1414", line: "#5dffb0", water: [[912, 300, 30, 120]] },
  { id: "spirale", name: "Spirale", desc: "Le chemin s'enroule jusqu'au cœur de la carte : plus court qu'il n'y paraît.",
    path: [[-30, 270], [110, 270], [110, 60], [850, 60], [850, 480], [230, 480], [230, 170], [730, 170], [730, 370], [350, 370], [350, 270], [560, 270]], bg: "#140a14", line: "#ff4fd8", water: [[55, 420, 34, 75]] },
  { id: "port", name: "Port", desc: "Un chemin court qui longe les docks : beaucoup d'eau pour les navires.",
    path: [[-30, 110], [560, 110], [560, 300], [300, 300], [300, 470], [990, 470]], bg: "#08101c", line: "#7fb5ff", water: [[790, 260, 110, 110], [190, 320, 55, 90]] },
];

/* ---------- Difficultés ---------- */
export const DIFFS = {
  easy: { name: "Facile", lives: 200, cash: 650, cost: 0.85, speed: 1, last: 40, reward: 1 },
  normal: { name: "Normal", lives: 150, cash: 650, cost: 1, speed: 1, last: 60, reward: 2 },
  hard: { name: "Difficile", lives: 100, cash: 650, cost: 1.08, speed: 1.1, last: 80, reward: 4 },
};

/* ---------- Tours ----------
   La liste suit celle de Bloons TD 6 (mêmes rôles, prix et équilibrage approchés), avec des noms originaux.
   Chaque tour : cat (primary, military, magic, support), key (raccourci clavier), cost, range (px), et ses attaques
   dans atk (main = l'attaque de base). Une attaque : shot (forme du tir), rate (tirs par seconde), dmg, pierce,
   kind (sharp, explosive, cold, fire, energy, magic, normal) et ses effets.
   Chaque tour a 3 chemins de 5 améliorations : [nom, prix, effets, description].
   Règle des chemins (comme dans BTD6) : deux chemins au plus, et un seul au-delà du palier 2.

   Effets d'une amélioration : les clés d'attaque (pierce, dmg, rateMul, multi, glue…) modifient l'attaque principale ;
   atk: { nom: {…} } crée ou modifie une autre attaque ; les autres clés concernent la tour (rangeMul, camo, income,
   buff, discount, ability…). Les nombres s'ajoutent, les clés en …Mul se multiplient, « =clé » remplace la valeur.
   ability: null retire la capacité (comme la Charge perpétuelle de BTD6 qui remplace le Turbo).

   Formes de tir : dart (projectile droit), rang (aller-retour en courbe), burst (en étoile autour de la tour),
   bomb (projectile qui explose), lob (obus en cloche sur un point), hitscan (balle instantanée), beam (rayon),
   chain (éclair), ring (onde autour de la tour), pulse (gel), pile (pointes posées sur le chemin), zone (sol qui brûle),
   walker (bulles mortes-vivantes qui remontent le chemin), vine (lianes), drop (bombes lâchées par un avion),
   summon (invocations : tourelles, mini-hélicos, phénix). */
export const CATS = { primary: "Primaires", military: "Militaires", magic: "Magie", support: "Soutien" };

export const TOWERS = {
  /* ===== Primaires ===== */
  dart: {
    name: "Lance-fléchettes", cat: "primary", key: "q", cost: 200, range: 102, color: "#00f0ff",
    desc: "Pas cher et efficace en début de partie. Des fléchettes qui percent quelques bulles.",
    atk: { main: { shot: "dart", rate: 1.05, dmg: 1, pierce: 2, kind: "sharp", speed: 620 } },
    paths: [
      ["Pointes", [
        ["Pointes affûtées", 140, { pierce: 1 }, "Chaque fléchette perce une bulle de plus."],
        ["Pointes rasoir", 220, { pierce: 2 }, "Encore +2 bulles percées."],
        ["Catapulte à piques", 300, { "=ball": true, pierce: 17, rateMul: 0.83, speedMul: 0.7, r: 4 }, "Lance une grosse boule hérissée qui roule à travers les rangs."],
        ["Rouleau compresseur", 1800, { pierce: 30, dmg: 1, lead: true, ceram: 4, r: 3 }, "Une boule énorme qui écrase même le plomb, et surtout les céramiques."],
        ["Rouleau titanesque", 15000, { pierce: 100, dmg: 3, ceram: 6, frags: { n: 6, dmg: 2, pierce: 50, kind: "sharp", lead: true } }, "Une boule géante qui se brise en 6 autres en fin de course."],
      ]],
      ["Cadence", [
        ["Tir vif", 100, { rateMul: 1.18 }, "Tire 18 % plus vite."],
        ["Tir très vif", 190, { rateMul: 1.33 }, "Tire 33 % plus vite."],
        ["Triple tir", 400, { multi: 3, spread: 0.2 }, "Trois fléchettes en éventail à chaque tir."],
        ["Club des fans", 8000, { rateMul: 1.25, ability: "fanclub" }, "Capacité : cette tour et jusqu'à 9 lance-fléchettes proches tirent 3 fois plus vite pendant 15 s."],
        ["Club des fans plasma", 45000, { rateMul: 1.5, dmg: 1, ability: "fanclub2" }, "Capacité : tirs plasma (+2 dégâts, plomb) et cadence ×5 pendant 15 s."],
      ]],
      ["Précision", [
        ["Longue portée", 90, { rangeMul: 1.25 }, "+25 % de portée."],
        ["Vue perçante", 200, { rangeMul: 1.1, camo: true }, "Repère les bulles camouflées."],
        ["Arbalète", 575, { dmg: 2, pierce: 1, rangeMul: 1.05, speedMul: 1.4 }, "Carreaux plus rapides : 3 dégâts."],
        ["Tireur d'élite", 2050, { dmg: 3, rateMul: 1.3, crit: [10, 4] }, "6 dégâts ; un tir sur 10 est critique (×4)."],
        ["Maître arbalétrier", 21500, { dmg: 4, pierce: 5, rateMul: 2.5, lead: true, crit: [5, 4] }, "Cadence ×2,5, perce le plomb, critique un tir sur 5."],
      ]],
    ],
  },
  boomerang: {
    name: "Lanceur de lames", cat: "primary", key: "w", cost: 315, range: 120, color: "#ffd27a",
    desc: "Lance des lames courbes qui partent et reviennent, touchant les bulles à l'aller et au retour.",
    atk: { main: { shot: "rang", rate: 0.83, dmg: 1, pierce: 4, kind: "sharp", speed: 430 } },
    paths: [
      ["Glaives", [
        ["Lames affûtées", 200, { pierce: 4 }, "Chaque lame perce 4 bulles de plus."],
        ["Glaives", 280, { pierce: 5 }, "Des glaives encore plus tranchants."],
        ["Ricochet", 1300, { bounce: true, pierce: 40 }, "Le glaive rebondit de bulle en bulle."],
        ["Pluie de glaives", 3000, { pierce: 30, dmg: 1, rateMul: 1.25 }, "Plus de glaives, plus de dégâts."],
        ["Seigneur des glaives", 32400, { dmg: 3, moab: 3, atk: { orbit: { shot: "ring", radius: 60, rate: 6, dmg: 4, pierce: 999, kind: "sharp", lead: true, moab: 6 } } }, "Des glaives tournent en permanence autour de la tour et broient tout ce qui passe."],
      ]],
      ["Vitesse", [
        ["Lancer rapide", 250, { rateMul: 1.33 }, "Lance 33 % plus vite."],
        ["Lames rapides", 280, { speedMul: 1.5, rateMul: 1.1 }, "Les lames volent plus vite."],
        ["Bras bionique", 1600, { rateMul: 2.3 }, "Cadence ×2,3."],
        ["Turbo", 4000, { dmg: 1, ability: "turbo" }, "Capacité : cadence ×5 pendant 10 s."],
        ["Charge perpétuelle", 35000, { rateMul: 2, dmg: 3, ability: null }, "Le turbo devient permanent : cadence ×2, +3 dégâts (plus de capacité)."],
      ]],
      ["Portée", [
        ["Longue portée", 100, { rangeMul: 1.18 }, "+18 % de portée."],
        ["Lames ardentes", 300, { lead: true, dmg: 1, "=kind": "fire" }, "Lames brûlantes : +1 dégât, éclatent le plomb."],
        ["Lame plate", 1300, { "=straight": true, pierce: 4, rangeMul: 1.2 }, "Lancer en ligne droite, très loin."],
        ["Presse anti-dirigeable", 2200, { moab: 4, knock: 30, moabKnock: true }, "Repousse les dirigeables en arrière, +4 dégâts contre eux."],
        ["Domination aérienne", 60000, { moab: 30, dmg: 4, knock: 30 }, "Écrase et repousse les dirigeables."],
      ]],
    ],
  },
  bomb: {
    name: "Canon à bombes", cat: "primary", key: "e", cost: 525, range: 125, color: "#ff9a3d",
    desc: "Des bombes qui éclatent tout un groupe, plomb compris. Les noires et zébrées ne craignent pas les explosions.",
    atk: { main: { shot: "bomb", rate: 0.67, dmg: 1, pierce: 14, splash: 30, kind: "explosive", speed: 430 } },
    paths: [
      ["Explosion", [
        ["Grosses bombes", 350, { splash: 10, pierce: 8 }, "Explosions plus larges."],
        ["Bombes lourdes", 650, { dmg: 1, pierce: 10 }, "+1 dégât, touche plus de bulles."],
        ["Bombes énormes", 1100, { splash: 14, dmg: 2, pierce: 10 }, "Des explosions géantes."],
        ["Impact", 2800, { stun: 1, dmg: 2 }, "Les bulles touchées sont étourdies 1 s."],
        ["Écrasement", 35000, { dmg: 10, splash: 20, stun: 1, moab: 15, ceram: 5 }, "Une déflagration qui fige tout sur place."],
      ]],
      ["Anti-dirigeable", [
        ["Recharge rapide", 250, { rateMul: 1.33 }, "Tire 33 % plus vite."],
        ["Lance-missiles", 400, { speedMul: 1.5, rangeMul: 1.1, rateMul: 1.1 }, "Missiles rapides, plus de portée."],
        ["Broyeur de dirigeables", 900, { moab: 15 }, "+15 dégâts contre les dirigeables."],
        ["Chasseur de dirigeables", 3200, { ability: "moabstrike" }, "Capacité : un missile de 750 dégâts sur le plus gros dirigeable."],
        ["Exterminateur", 25000, { moab: 84, ability: "moabstrike2" }, "+99 dégâts aux dirigeables ; capacité : 4 500 dégâts, rechargée bien plus vite."],
      ]],
      ["Fragments", [
        ["Portée accrue", 200, { rangeMul: 1.15 }, "+15 % de portée."],
        ["Bombes à fragments", 300, { frags: { n: 8, dmg: 1, pierce: 1, kind: "sharp" } }, "Chaque explosion projette 8 éclats."],
        ["Bombes en grappe", 800, { "=frags": null, cluster: { n: 8, dmg: 1, pierce: 10, splash: 22 } }, "Chaque explosion lâche 8 petites bombes."],
        ["Grappes récursives", 2800, { cluster: { n: 8, dmg: 2, pierce: 12, splash: 26, recur: true } }, "Les petites bombes se divisent à leur tour."],
        ["Pluie de bombes", 35000, { dmg: 3, cluster: { n: 12, dmg: 4, pierce: 14, splash: 30, recur: true }, blitz: true }, "Grappes énormes ; chaque bulle qui passe déclenche un bombardement de toute la carte."],
      ]],
    ],
  },
  tack: {
    name: "Lance-clous", cat: "primary", key: "r", cost: 280, range: 76, color: "#ff6e9a",
    desc: "Projette 8 clous tout autour d'elle. Parfaite dans les virages.",
    atk: { main: { shot: "burst", multi: 8, rate: 0.71, dmg: 1, pierce: 1, kind: "sharp", speed: 520 } },
    paths: [
      ["Feu", [
        ["Tir plus rapide", 150, { rateMul: 1.33 }, "Tire 33 % plus vite."],
        ["Encore plus rapide", 300, { rateMul: 1.4 }, "Encore 40 % plus vite."],
        ["Clous brûlants", 600, { dmg: 1, lead: true, "=kind": "fire" }, "Clous chauffés à blanc : +1 dégât, éclatent le plomb."],
        ["Anneau de feu", 2500, { "=shot": "ring", pierce: 70, dmg: 1, rateMul: 1.5 }, "Remplace les clous par un anneau de flammes qui brûle tout autour."],
        ["Anneau infernal", 45000, { dmg: 6, rateMul: 1.5, atk: { meteor: { shot: "lob", targeted: true, strong: true, rate: 0.6, dmg: 150, pierce: 30, splash: 40, kind: "fire", black: true, flight: 0.5, rangeK: 1.6 } } }, "Anneau bien plus chaud ; fait aussi tomber des météores sur les bulles les plus fortes."],
      ]],
      ["Lames", [
        ["Longue portée", 100, { rangeMul: 1.15 }, "+15 % de portée."],
        ["Très longue portée", 225, { rangeMul: 1.15 }, "Encore +15 %."],
        ["Lames", 550, { pierce: 2 }, "Des lames à la place des clous : percent 3 bulles."],
        ["Maelström", 2700, { ability: "maelstrom" }, "Capacité : 4 s de lames qui tournoient en continu."],
        ["Super maelström", 15000, { pierce: 6, ability: "maelstrom2" }, "Lames bien plus perçantes ; capacité plus longue et plus forte."],
      ]],
      ["Clous", [
        ["Plus de clous", 100, { multi: 2 }, "10 clous."],
        ["Encore plus de clous", 300, { multi: 2 }, "12 clous."],
        ["Arroseur", 600, { multi: 4, rateMul: 1.33 }, "16 clous, plus vite."],
        ["Surrégime", 3500, { rateMul: 3 }, "Cadence ×3."],
        ["Zone de clous", 24000, { multi: 16, pierce: 6, rangeMul: 1.2, rateMul: 1.1 }, "32 clous qui percent 7 bulles."],
      ]],
    ],
  },
  ice: {
    name: "Cryo-tour", cat: "primary", key: "t", cost: 500, range: 66, color: "#9ff3ff",
    desc: "Gèle les bulles proches et leur retire une couche. Les blanches, zébrées et le plomb ne gèlent pas ; les bulles gelées résistent aux tirs tranchants.",
    atk: { main: { shot: "pulse", rate: 0.42, dmg: 1, pierce: 40, kind: "cold", freeze: 1.5 } },
    paths: [
      ["Fragilité", [
        ["Permagel", 100, { slowAfter: 0.5 }, "Après le dégel, les bulles restent ralenties."],
        ["Froid mordant", 350, { white: true, lead: true, camo: true }, "Gèle aussi les blanches, les zébrées, le plomb et les camouflées."],
        ["Éclats de glace", 1500, { popFrags: { n: 3, dmg: 1, pierce: 3, kind: "sharp", lead: true } }, "Les bulles gelées qui éclatent projettent des éclats."],
        ["Fragilisation", 2200, { brittle: 1 }, "Les bulles touchées deviennent fragiles : +1 dégât de toutes les tours, et tout peut les éclater."],
        ["Hyper-fragilité", 30000, { brittle: 4, dmg: 3, rateMul: 1.5 }, "Fragilité extrême : +5 dégâts de toutes les tours, dirigeables compris."],
      ]],
      ["Blizzard", [
        ["Gel renforcé", 225, { rateMul: 1.33, freeze: 0.4 }, "Gèle plus souvent et plus longtemps."],
        ["Gel profond", 350, { dmg: 1, freeze: 0.5 }, "Le gel retire 2 couches."],
        ["Vent arctique", 2900, { slowAura: 0.4, rangeMul: 1.4, iceWater: true }, "Les bulles à portée avancent 40 % moins vite, et l'eau à portée gèle : tu peux y poser des tours terrestres."],
        ["Tempête de neige", 3000, { ability: "snowstorm" }, "Capacité : gèle toutes les bulles de la carte."],
        ["Zéro absolu", 26000, { rateMul: 1.5, dmg: 1, ability: "abszero" }, "Capacité : gel total de 10 s, dirigeables ralentis."],
      ]],
      ["Glace", [
        ["Rayon élargi", 100, { rangeMul: 1.15 }, "+15 % de portée."],
        ["Re-gel", 200, { freeze: 0.3, pierce: 20 }, "Gèle plus de bulles à la fois."],
        ["Canon cryogénique", 1750, { "=shot": "bomb", splash: 30, speed: 420, rangeMul: 1.6, rateMul: 1.3 }, "Tire des boules de glace qui gèlent à distance."],
        ["Stalactites", 2000, { dmg: 1, freeze: 0.5, pierce: 10 }, "Les bulles gelées se couvrent de pointes de glace."],
        ["Empalement glacé", 30000, { atk: { impale: { shot: "dart", rate: 0.5, dmg: 30, moab: 120, pierce: 1, kind: "cold", lead: true, freezeMoab: 3, speed: 700, r: 6 } } }, "Lance de grosses stalactites qui transpercent et figent les dirigeables."],
      ]],
    ],
  },
  glue: {
    name: "Pistolet à glu", cat: "primary", key: "y", cost: 275, range: 140, color: "#b6ff3d",
    desc: "N'éclate rien au départ : englue les bulles pour les ralentir de moitié. Sans effet sur les dirigeables.",
    atk: { main: { shot: "dart", rate: 1, dmg: 0, pierce: 1, kind: "normal", speed: 500, r: 3, glue: { slow: 0.5, t: 11 } } },
    paths: [
      ["Corrosion", [
        ["Glu imbibée", 200, { glue: { soak: true } }, "La glu reste sur toutes les couches."],
        ["Glu corrosive", 300, { glue: { dot: 1, every: 2.3 } }, "La glu ronge une couche toutes les 2,3 s."],
        ["Dissolvant", 2500, { glue: { dot: 2, every: 0.6 } }, "Ronge bien plus vite."],
        ["Liquéfiant", 5000, { glue: { dot: 2, every: 0.12 } }, "La glu fait fondre les bulles."],
        ["Solvant ultime", 22000, { glue: { dot: 6, every: 0.1, moab: true }, splash: 25, pierce: 6, "=shot": "bomb" }, "Éclabousse et dissout même les dirigeables."],
      ]],
      ["Arrosage", [
        ["Gros globes", 100, { pierce: 1 }, "Englue 2 bulles par tir."],
        ["Éclaboussure", 1800, { pierce: 4, splash: 30, "=shot": "bomb" }, "La glu éclabousse les bulles autour."],
        ["Lance à glu", 3250, { rateMul: 3 }, "Cadence ×3."],
        ["Frappe collante", 3500, { ability: "gluestrike" }, "Capacité : englue toutes les bulles de la carte."],
        ["Tempête collante", 15000, { rateMul: 1.5, ability: "gluestorm" }, "Capacité : englue tout, dirigeables compris, et les fragilise."],
      ]],
      ["Adhérence", [
        ["Glu tenace", 120, { glue: { t: 24 } }, "La glu dure 24 s."],
        ["Glu forte", 400, { glue: { slow: 0.7 } }, "Ralentit de 70 %."],
        ["Glu à dirigeables", 3400, { glue: { moab: true } }, "Englue aussi les dirigeables."],
        ["Glu implacable", 3000, { glue: { soak: true, splat: true } }, "Quand une bulle engluée éclate, elle laisse une flaque de glu sur le chemin (5 s) qui englue les bulles qui passent (pas les dirigeables)."],
        ["Super glu", 35000, { glue: { stop: true, moab: true, t: 4 }, rateMul: 1.5 }, "Immobilise complètement les bulles, dirigeables compris."],
      ]],
    ],
  },

  desperado: {
    name: "Pistolero", cat: "primary", key: "u", cost: 300, range: 115, color: "#e8b46a",
    desc: "Un revolver : deux tirs directs coup sur coup (pas de projectile), touche instantanément. Ses améliorations ajoutent des balles explosives et des éclats. Pas de camouflées ni de plomb au départ.",
    atk: { main: { shot: "hitscan", multi: 2, rate: 1, dmg: 1, pierce: 1, kind: "sharp" } },
    paths: [
      ["Dégaine", [
        ["Dégaine rapide", 200, { rateMul: 1.3 }, "Tire 30 % plus vite."],
        ["Duel", 400, { dmg: 1, rangeMul: 1.1 }, "+1 dégât, plus de portée."],
        ["Gros calibre", 1200, { dmg: 2, lead: true, "=kind": "normal" }, "Balles lourdes qui éclatent le plomb."],
        ["Six-coups jumeaux", 4800, { multi: 4, rateMul: 1.5 }, "Six balles par salve."],
        ["Soleil de plomb", 38000, { dmg: 10, rateMul: 1.5, atk: { sun: { shot: "bomb", rate: 1, dmg: 20, pierce: 30, splash: 45, kind: "fire", lead: true, black: true, speed: 650, frags: { n: 6, dmg: 4, pierce: 4, kind: "fire", lead: true, black: true } } } }, "Tire aussi des balles incendiaires qui explosent en éclats brûlants."],
      ]],
      ["Visée", [
        ["Lunette", 150, { rangeMul: 1.2 }, "+20 % de portée."],
        ["Dans le mille", 350, { crit: [6, 3], camo: true }, "Repère les camouflées ; un tir sur 6 est critique (×3)."],
        ["Œil de faucon", 3000, { brittle: 2 }, "Marque les bulles touchées : +2 dégâts de toutes les tours."],
        ["Chasseur de primes", 6500, { dmg: 6, goldHit: true }, "+6 dégâts ; les bulles touchées rapportent plus."],
        ["Légende de l'Ouest", 40000, { dmg: 20, moab: 40, crit: [3, 4] }, "Un tir sur 3 critique, énormes dégâts aux dirigeables."],
      ]],
      ["Errance", [
        ["Vagabond", 220, { lone: 0.5 }, "Tire 50 % plus vite s'il a peu de tours autour de lui."],
        ["Nomade", 500, { pierce: 2, rateMul: 1.15 }, "Chaque balle traverse 3 bulles."],
        ["Mitraille", 1700, { frags: { n: 4, dmg: 1, pierce: 2, kind: "sharp" } }, "Les balles projettent des éclats."],
        ["Harmonique", 7000, { dot: { dmg: 3, every: 0.5, t: 2, kind: "fire" }, dmg: 2 }, "Les bulles touchées brûlent."],
        ["Fantôme du désert", 31000, { ceram: 10, dmg: 6, lone: 1, rateMul: 1.5 }, "+10 contre les céramiques ; encore plus fort quand il est seul."],
      ]],
    ],
  },

  /* ===== Militaires ===== */
  sniper: {
    name: "Sniper", cat: "military", key: "z", cost: 350, range: 9999, color: "#fcee0a",
    desc: "Portée infinie : vise la bulle de son choix n'importe où. Ne perce pas le plomb ni ne voit les camouflées sans amélioration.",
    atk: { main: { shot: "hitscan", rate: 0.63, dmg: 2, pierce: 1, kind: "sharp" } },
    paths: [
      ["Puissance", [
        ["Balles blindées", 350, { dmg: 2, lead: true, "=kind": "normal" }, "4 dégâts, perce le plomb."],
        ["Gros calibre", 1300, { dmg: 3 }, "7 dégâts."],
        ["Précision mortelle", 2500, { dmg: 13, ceram: 15 }, "20 dégâts, +15 contre les céramiques."],
        ["Mutilation", 5000, { dmg: 10, stun: 3, stunMoab: true }, "Étourdit les dirigeables 3 s."],
        ["Paralysie", 34000, { dmg: 50, stun: 1, moab: 30, brittle: 4 }, "Tir dévastateur qui fragilise les dirigeables."],
      ]],
      ["Soutien", [
        ["Vision nocturne", 300, { camo: true }, "Repère les camouflées."],
        ["Shrapnel", 450, { frags: { n: 5, dmg: 1, pierce: 2, kind: "sharp" } }, "La balle projette 5 éclats à l'impact."],
        ["Balle rebondissante", 3200, { pierce: 3 }, "La balle rebondit sur 3 bulles proches."],
        ["Largage", 7500, { ability: "supply" }, "Capacité : un colis de crédits."],
        ["Défenseur d'élite", 14000, { rateMul: 1.5, eliteDef: true }, "Tire plus vite à mesure que les bulles avancent (jusqu'à ×2), et ×4 pendant 7 s quand tu perds une vie."],
      ]],
      ["Cadence", [
        ["Tir rapide", 450, { rateMul: 1.43 }, "+43 % de cadence."],
        ["Tir encore plus rapide", 450, { rateMul: 1.66 }, "+66 % de cadence."],
        ["Semi-automatique", 3500, { rateMul: 3 }, "Cadence ×3."],
        ["Automatique", 4750, { rateMul: 2, dmg: 1 }, "Cadence ×2."],
        ["Sniper d'élite", 14000, { rateMul: 1.5, dmg: 2, buff: { global: true, only: ["sniper"], rateMul: 0.25 } }, "Tous tes snipers tirent 25 % plus vite."],
      ]],
    ],
  },
  sub: {
    name: "Sous-marin", cat: "military", key: "x", cost: 325, range: 125, color: "#2fd6c8", water: true,
    desc: "Se pose uniquement sur l'eau. Tire des fléchettes à tête chercheuse.",
    atk: { main: { shot: "dart", seek: true, rate: 1.33, dmg: 1, pierce: 2, kind: "sharp", speed: 520 } },
    paths: [
      ["Sonar", [
        ["Longue portée", 130, { rangeMul: 1.3 }, "+30 % de portée."],
        ["Renseignement", 500, { intel: true }, "Vise n'importe quelle bulle à portée de tes autres tours."],
        ["Plongée", 650, { submerge: true, atk: { ping: { shot: "ring", sub: true, rate: 1, dmg: 0, pierce: 60, decamo: true, deregrow: true, kind: "normal" } } }, "Nouveau ciblage « Plongée » : le sous-marin plonge, ne tire plus, mais enlève camouflage et régénération des bulles autour de lui."],
        ["Réacteur", 2500, { atk: { reactor: { shot: "ring", sub: true, radius: 70, rate: 4, dmg: 1, pierce: 60, kind: "energy" } } }, "En plongée, un réacteur radioactif ronge les bulles autour."],
        ["Énergiseur", 30000, { energizer: true, atk: { reactor: { dmg: 3 } } }, "Toutes tes capacités se rechargent 50 % plus vite."],
      ]],
      ["Missiles", [
        ["Fléchettes barbelées", 450, { pierce: 3 }, "Percent 5 bulles."],
        ["Pointes chauffées", 450, { lead: true, dmg: 1 }, "Éclatent le plomb, +1 dégât."],
        ["Missile balistique", 1300, { atk: { missile: { shot: "bomb", seek: true, rate: 0.5, dmg: 6, pierce: 10, splash: 28, moab: 8, kind: "explosive", speed: 420, near: 9999 } } }, "Un missile qui frappe partout sur la carte."],
        ["Première frappe", 13000, { ability: "firststrike" }, "Capacité : 10 000 dégâts sur le plus gros dirigeable."],
        ["Frappe préventive", 29000, { ability: "firststrike2", atk: { missile: { rateMul: 2, moab: 40 } } }, "Capacité plus forte, missiles bien plus fréquents."],
      ]],
      ["Torpilles", [
        ["Double canon", 450, { rateMul: 1.5 }, "+50 % de cadence."],
        ["Fléchettes à fragmentation", 1000, { frags: { n: 3, dmg: 1, pierce: 2, kind: "sharp" } }, "Les fléchettes se divisent à l'impact."],
        ["Triple canon", 1100, { multi: 3, spread: 0.2 }, "Trois fléchettes."],
        ["Perforantes", 3000, { moab: 3, dmg: 1 }, "+3 dégâts aux dirigeables."],
        ["Commandant", 25000, { dmg: 3, buff: { only: ["sub"], dmg: 2, pierce: 2, rateMul: 0.2 } }, "Tous les sous-marins à portée sont renforcés."],
      ]],
    ],
  },
  buccaneer: {
    name: "Flibustier", cat: "military", key: "c", cost: 500, range: 120, color: "#d6a35c", water: true,
    desc: "Un navire : se pose uniquement sur l'eau. Deux canons à fléchettes.",
    atk: { main: { shot: "dart", multi: 2, spread: 0.18, rate: 1.0, dmg: 1, pierce: 4, kind: "sharp", speed: 600 } },
    paths: [
      ["Flotte", [
        ["Tir rapide", 275, { rateMul: 1.33 }, "+33 % de cadence."],
        ["Longs canons", 425, { rangeMul: 1.15, speedMul: 1.3 }, "Plus de portée."],
        ["Destroyer", 3050, { rateMul: 3 }, "Cadence ×3."],
        ["Porte-avions", 7200, { atk: { planes: { shot: "summon", summon: "plane", n: 3, life: 9999, rate: 0.5 } } }, "Lance 3 avions qui tournent autour du navire."],
        ["Vaisseau amiral", 22000, { atk: { planes: { n: 3 } }, deck: true, rateMul: 1.18, buff: { global: true, only: ["sub", "buccaneer", "ace"], rateMul: 0.18 } }, "6 avions ; tous tes navires, sous-marins et as du ciel tirent 18 % plus vite. Deux plateformes sur le pont : on peut y poser des tours terrestres de taille moyenne."],
      ]],
      ["Abordage", [
        ["Mitraille", 550, { atk: { grape: { shot: "burst", multi: 5, rate: 0.8, dmg: 1, pierce: 1, kind: "sharp", speed: 400 } } }, "Tire aussi des volées de plombs."],
        ["Boulets chauffés", 500, { lead: true, atk: { grape: { lead: true, "=kind": "fire" } } }, "Éclate le plomb."],
        ["Navire canonnier", 900, { atk: { cannon: { shot: "bomb", rate: 0.6, dmg: 2, pierce: 20, splash: 32, kind: "explosive", speed: 450 } } }, "Un canon à bombes."],
        ["Pirates", 4500, { ability: "hook", atk: { cannon: { moab: 6 } } }, "Capacité : harponne un dirigeable et le détruit."],
        ["Seigneur pirate", 21000, { ability: "hook2", atk: { cannon: { dmg: 4, moab: 15, multi: 2 } } }, "Capacité : 3 harpons, même les bombardiers."],
      ]],
      ["Commerce", [
        ["Longue portée", 180, { rangeMul: 1.2 }, "+20 % de portée."],
        ["Nid de pie", 400, { camo: true }, "Repère les camouflées."],
        ["Navire marchand", 2300, { income: 200 }, "+200 crédits par manche."],
        ["Commerce privilégié", 5500, { income: 300, sellRate: 0.8, buff: { only: ["buccaneer"], dmg: 1 } }, "+300 par manche, revente à 80 %."],
        ["Empire commercial", 23000, { income: 800, buff: { global: true, only: ["buccaneer"], dmg: 2, pierce: 2, rateMul: 0.2 } }, "+800 par manche ; tous tes navires sont renforcés."],
      ]],
    ],
  },
  heli: {
    name: "Hélico", cat: "military", key: "b", cost: 1600, range: 90, color: "#5dffb0", mobile: 170,
    desc: "Se déplace selon le mode choisi : suivre ta souris, rester en place ou patrouiller entre deux points. Tire sur la première bulle à sa portée.",
    atk: { main: { shot: "dart", multi: 2, spread: 0.1, rate: 1.75, dmg: 1, pierce: 3, kind: "sharp", speed: 700 } },
    paths: [
      ["Armement", [
        ["Quatre canons", 800, { multi: 2 }, "4 fléchettes par tir."],
        ["Poursuite", 500, { mobile: 70, pursuit: true }, "Nouveau ciblage « Poursuite » : l'hélico se place tout seul devant les bulles les plus avancées."],
        ["Rotors tranchants", 1750, { atk: { rotor: { shot: "ring", radius: 42, rate: 1.3, dmg: 2, pierce: 20, kind: "sharp", lead: true } } }, "Les pales hachent les bulles en dessous."],
        ["Hélico de combat", 19600, { dmg: 1, rateMul: 1.5, atk: { missile: { shot: "bomb", seek: true, rate: 1, dmg: 4, pierce: 20, splash: 30, moab: 20, kind: "explosive", speed: 500 } } }, "Missiles à tête chercheuse."],
        ["Hélico suprême", 45000, { dmg: 4, rateMul: 1.5, atk: { laser: { shot: "beam", rate: 3, dmg: 6, pierce: 12, kind: "energy" } } }, "Lasers lourds et missiles."],
      ]],
      ["Pilotage", [
        ["Réacteurs", 300, { mobile: 60 }, "Vole plus vite."],
        ["Vol aux instruments", 600, { camo: true }, "Repère les camouflées."],
        ["Souffle", 2300, { atk: { blow: { shot: "ring", radius: 55, rate: 0.4, dmg: 0, knock: 120, pierce: 12, kind: "normal" } } }, "Le souffle des pales repousse les bulles."],
        ["Ravitailleur", 8500, { ability: "chinook", chinook: true }, "Capacité : largue des crédits et des vies. Peut aussi déplacer une de tes tours terrestres (bouton « Déplacer une tour »)."],
        ["Opérations spéciales", 35000, { ability: "specops", rateMul: 1.5 }, "Capacité : dépose un commando d'élite (6 dégâts, perce 30 bulles, plomb et camouflées) pendant 30 s, sur la terre la plus proche."],
      ]],
      ["Escadrille", [
        ["Fléchettes rapides", 250, { speedMul: 1.3, rateMul: 1.1 }, "Tirs plus rapides."],
        ["Tir rapide", 350, { rateMul: 1.33 }, "+33 % de cadence."],
        ["Poussée", 3000, { moabShove: 0.5 }, "Ralentit de moitié les dirigeables sous l'hélico."],
        ["Escorte", 9500, { atk: { escort: { shot: "summon", summon: "miniheli", n: 3, life: 15, rate: 1 / 25 } } }, "Appelle 3 mini-hélicos en renfort de temps en temps."],
        ["Commandant d'escadrille", 30000, { rateMul: 2, dmg: 2, atk: { escort: { "=life": 9999, "=rate": 0.5 } } }, "Les 3 mini-hélicos restent en permanence."],
      ]],
    ],
  },
  mortar: {
    name: "Mortier", cat: "military", key: "n", cost: 750, range: 9999, color: "#d6a35c", aims: true,
    desc: "Bombarde un point de la carte que tu choisis (bouton « Viser »). Portée infinie, un peu imprécis.",
    atk: { main: { shot: "lob", rate: 0.5, dmg: 1, pierce: 40, splash: 38, kind: "explosive", spreadR: 30, flight: 0.7 } },
    paths: [
      ["Calibre", [
        ["Plus grosse explosion", 500, { splash: 10, pierce: 10 }, "Explosion plus large."],
        ["Briseur de bulles", 500, { dmg: 1, ceram: 1 }, "+1 dégât."],
        ["Obus de choc", 900, { stun: 0.5, dmg: 1 }, "Étourdit les bulles."],
        ["La Grosse", 7500, { dmg: 6, splash: 22, pierce: 40 }, "Un obus énorme."],
        ["La Plus Grosse", 28000, { dmg: 20, splash: 30, pierce: 100, stun: 1 }, "Une explosion titanesque."],
      ]],
      ["Cadence", [
        ["Recharge rapide", 300, { rateMul: 1.33 }, "+33 % de cadence."],
        ["Recharge éclair", 500, { rateMul: 1.5 }, "+50 %."],
        ["Obus lourds", 900, { dmg: 2, ceram: 2 }, "+2 dégâts."],
        ["Batterie d'artillerie", 5500, { multi: 3 }, "3 obus à chaque tir."],
        ["Choc et effroi", 30000, { rateMul: 1.5, ability: "popawe" }, "Capacité : étourdit et blesse toutes les bulles de la carte."],
      ]],
      ["Incendie", [
        ["Précision accrue", 200, { spreadR: -20 }, "Tombe bien plus près du point visé."],
        ["Obus incendiaires", 500, { dot: { dmg: 1, every: 0.75, t: 3.75, kind: "fire" } }, "Les bulles touchées prennent feu et brûlent quelques secondes."],
        ["Fusée éclairante", 500, { decamo: true }, "Enlève le camouflage des bulles touchées."],
        ["Obus fracassants", 11000, { shatter: true, deregrow: true }, "Les obus enlèvent le renforcement (sauf forteresses, furtifs et colosses), le camouflage (sauf furtifs) et la régénération."],
        ["Incinération", 40000, { dmg: 5, black: true, dot: { dmg: 5, moab: 100, every: 0.75, t: 3.75, kind: "fire" }, blaze: { dmg: 1, every: 0.1, life: 2.5, pierce: 15 } }, "Chaque obus laisse un brasier au sol qui brûle tout (camouflées comprises, pas les violettes) ; la brûlure fait 100 dégâts aux dirigeables."],
      ]],
    ],
  },
  dartling: {
    name: "Mitrailleur", cat: "military", key: "m", cost: 850, range: 9999, color: "#ff4f4f", mouse: true,
    desc: "Une tourelle qui pivote : « Normal » vise vers ta souris, « Verrouillé » vers un point fixe. Cadence folle, mais imprécis. Ne voit pas les camouflées au départ.",
    atk: { main: { shot: "dart", rate: 5, dmg: 1, pierce: 1, kind: "sharp", speed: 820, inacc: 0.35 } },
    paths: [
      ["Laser", [
        ["Tir concentré", 300, { inacc: -0.2 }, "Bien plus précis."],
        ["Choc laser", 1200, { "=kind": "energy", dot: { dmg: 1, every: 1, t: 1, kind: "energy" } }, "Fléchettes électriques : éclatent tout, et électrocutent."],
        ["Canon laser", 3000, { laser: true, lead: true, pierce: 12, moab: 3, speedMul: 1.6 }, "Tire très vite des lasers puissants qui éclatent les bulles gelées et le plomb, +3 contre les dirigeables."],
        ["Accélérateur à plasma", 11000, { "=shot": "beam", pierce: 28, beamW: 2, focus: { dmg: 12, moab: 40, r: 20 }, dot: { dmg: 1, every: 1, t: 5, kind: "energy" } }, "Un rayon continu jusqu'au point visé : dégâts le long du rayon, et énormes dégâts au point de focalisation (surtout aux dirigeables)."],
        ["Rayon de la fin", 90000, { dmg: 18, pierce: 9999, beamW: 5, infinite: true, "=focus": null }, "Le rayon ne s'arrête plus au point visé : il traverse toute la carte et efface presque tout."],
      ]],
      ["Roquettes", [
        ["Visée avancée", 300, { camo: true, speedMul: 1.2 }, "Repère les camouflées."],
        ["Rotation rapide", 950, { rateMul: 1.5 }, "+50 % de cadence."],
        ["Nacelles à roquettes", 5000, { "=shot": "bomb", dmg: 1, splash: 24, pierce: 9, "=kind": "explosive" }, "Tire des roquettes explosives."],
        ["Tempête de roquettes", 7200, { ability: "rocketstorm" }, "Capacité : une salve de roquettes sur les bulles."],
        ["Missiles anti-dirigeables", 60000, { moab: 30, ability: "mad" }, "Capacité plus forte, roquettes spéciales dirigeables."],
      ]],
      ["Chevrotine", [
        ["Pivot rapide", 150, { swivel: 1 }, "La tourelle pivote deux fois plus vite."],
        ["Fléchettes lourdes", 1000, { dmg: 1, pierce: 1 }, "+1 dégât, +1 perçage."],
        ["Chevrotine", 3000, { multi: 6, spread: 0.35, rateMul: 0.5 }, "6 plombs par tir."],
        ["Zone d'interdiction", 6000, { moab: 15, knock: 4, rateMul: 1.5, indep: true, camo: true }, "Repousse les dirigeables ; nouveau ciblage « Indépendant » : vise les bulles toute seule."],
        ["Zone d'exclusion", 55000, { dmg: 5, moab: 40, rateMul: 1.5 }, "Une barrière infranchissable."],
      ]],
    ],
  },
  ace: {
    name: "As du ciel", cat: "military", key: "v", cost: 800, range: 9999, color: "#7fb5ff", orbit: 150,
    desc: "Un avion qui vole autour de sa piste selon un schéma (cercle, infini, huit) et lâche des fléchettes dans toutes les directions. Ses attaques ont une portée infinie.",
    atk: { main: { shot: "burst", multi: 8, rate: 0.6, dmg: 1, pierce: 5, kind: "sharp", speed: 520 } },
    paths: [
      ["Chasse", [
        ["Tir rapide", 650, { rateMul: 1.43 }, "+43 % de cadence."],
        ["Plus de fléchettes", 650, { multi: 4 }, "12 fléchettes."],
        ["Chasseur", 1000, { atk: { missile: { shot: "bomb", seek: true, rate: 0.7, multi: 2, dmg: 1, pierce: 12, splash: 25, moab: 2, kind: "explosive", speed: 500, near: 2000 } } }, "Missiles à tête chercheuse."],
        ["Tempête de fléchettes", 3000, { rateMul: 2, multi: 4 }, "Cadence ×2, 16 fléchettes."],
        ["Broyeur céleste", 25000, { dmg: 3, pierce: 5, multi: 4 }, "Une pluie de fléchettes lourdes."],
      ]],
      ["Bombardement", [
        ["Ananas explosifs", 200, { atk: { pine: { shot: "drop", rate: 0.33, dmg: 1, pierce: 20, splash: 40, kind: "explosive" } } }, "Lâche des bombes de temps en temps."],
        ["Avion espion", 350, { camo: true }, "Repère les camouflées."],
        ["Bombardier", 1000, { atk: { bombs: { shot: "drop", rate: 0.67, dmg: 5, pierce: 30, splash: 45, kind: "explosive" } } }, "Une bombe lourde toutes les 1,5 s."],
        ["Point zéro", 15000, { ability: "groundzero" }, "Capacité : une bombe qui frappe toute la carte."],
        ["Bombe ultime", 35000, { ability: "tsar" }, "Capacité : une bombe encore bien plus puissante."],
      ]],
      ["Précision", [
        ["Fléchettes acérées", 500, { pierce: 3 }, "Percent 8 bulles."],
        ["Trajectoire centrée", 300, { centered: true }, "Nouveau schéma de vol « Centré » : un grand cercle autour d'un point que tu choisis (le milieu de la carte au départ)."],
        ["Visée infaillible", 2200, { seek: true }, "Les fléchettes poursuivent les bulles."],
        ["Spectre", 24000, { dmg: 2, lifeK: 1.8, atk: {
          specD: { shot: "dart", seek: true, rate: 6, dmg: 8, pierce: 4, kind: "sharp", speed: 650, lifeK: 3, near: 2000 },
          specB: { shot: "bomb", seek: true, rate: 6, dmg: 3, ceram: 5, pierce: 20, splash: 28, kind: "explosive", speed: 520, lifeK: 3, near: 2000 } } },
          "Tire en plus, à toute vitesse et en alternance, des fléchettes (8 dégâts) et des bombes (3 dégâts, +5 aux céramiques) à tête chercheuse ; ses volées en étoile font 3 dégâts et volent plus loin."],
        ["Forteresse volante", 85000, { "=dmg": 6, lead: true, black: true, white: true, rateMul: 1.5, atk: {
          specD: { moab: 14, lead: true, black: true, white: true, rateMul: 1.5, targets: ["first", "last", "close"] },
          specB: { dmg: 2, lead: true, black: true, white: true, rateMul: 1.5, targets: ["first", "last", "close"] } } },
          "Attaque 50 % plus vite, sur trois cibles à la fois (première, dernière, proche) : fléchettes à 8 dégâts (+14 aux dirigeables), bombes à 5 dégâts, volées à 6 dégâts. Tout éclate n'importe quelle bulle."],
      ]],
    ],
  },

  /* ===== Magie ===== */
  wizard: {
    name: "Sorcier", cat: "magic", key: "a", cost: 375, range: 120, color: "#b58cff",
    desc: "Des éclairs magiques qui éclatent toutes les bulles, plomb compris.",
    atk: { main: { shot: "dart", rate: 0.91, dmg: 1, pierce: 3, kind: "magic", speed: 480, r: 4 } },
    paths: [
      ["Arcanes", [
        ["Magie guidée", 150, { seek: true }, "Les éclairs poursuivent les bulles."],
        ["Rafale arcanique", 600, { dmg: 1 }, "+1 dégât."],
        ["Maîtrise arcanique", 1300, { rateMul: 2, pierce: 4, rangeMul: 1.1 }, "Cadence ×2."],
        ["Pic arcanique", 10900, { dmg: 4, moab: 12 }, "Gros dégâts contre les dirigeables."],
        ["Archimage", 32000, { dmg: 5, rateMul: 1.5, pierce: 5, decamoAura: true, atk: { wall: { rateMul: 2, moab: 1 }, fire: { dmg: 8, moab: 9, multi: 3 }, breath: { shot: "dart", rate: 16, dmg: 2, moab: 2, pierce: 2, kind: "fire", speed: 360, spread: 0.3, multi: 1, lifeK: 0.7 } } }, "Gagne le souffle du dragon et le miroitement ; avec Boule de feu, 3 boules de feu bien plus fortes ; avec Mur de feu, un mur 2 fois plus fréquent."],
      ]],
      ["Feu", [
        ["Boule de feu", 300, { atk: { fire: { shot: "bomb", rate: 0.45, dmg: 1, pierce: 15, splash: 30, kind: "explosive", speed: 420 } } }, "Lance aussi des boules de feu."],
        ["Mur de feu", 800, { atk: { wall: { shot: "zone", wall: true, rate: 1 / 6.5, dmg: 1, every: 0.15, radius: 28, life: 4.5, pierce: 15, kind: "fire" } } }, "Toutes les 6,5 s, un mur de feu sur la partie du chemin la plus proche (avec Magie guidée : selon le ciblage). Dure 4,5 s, ou jusqu'à ce qu'il touche une bulle violette."],
        ["Souffle du dragon", 3000, { atk: { wall: { dmg: 1 }, breath: { shot: "dart", rate: 25, dmg: 1, pierce: 2, kind: "fire", speed: 360, spread: 0.3, multi: 1, lifeK: 0.7 } } }, "Crache un torrent de flammes."],
        ["Phénix", 4000, { ability: "phoenix" }, "Capacité : un phénix de feu vole autour de la carte pendant 20 s."],
        ["Seigneur phénix", 54000, { ability: "phoenix2", atk: { lord: { shot: "summon", summon: "phoenix", n: 1, life: 9999, rate: 0.2 } } }, "Un phénix permanent ; capacité : un phénix géant."],
      ]],
      ["Ténèbres", [
        ["Magie intense", 300, { dmg: 1, pierce: 2, speedMul: 1.3 }, "Éclairs plus puissants."],
        ["Sixième sens", 300, { camo: true }, "Repère les camouflées."],
        ["Miroitement", 1700, { decamoAura: true }, "Enlève le camouflage des bulles à portée."],
        ["Nécromancien", 2200, { atk: { necro: { shot: "walker", rate: 1.2, dmg: 2, pierce: 11, kind: "magic", life: 10, speed: 80 } } }, "Les bulles éclatées à sa portée (par n'importe quelle tour) remplissent son cimetière (500 max, gardées 2 manches) ; il les relève en morts-vivants qui remontent le chemin. Bouton « Morts-vivants » pour choisir où ils apparaissent."],
        ["Prince des ténèbres", 26500, { atk: { necro: { dmg: 2, rateMul: 1.5, bigEvery: 5 } } }, "Des morts-vivants plus forts et plus fréquents, et de temps en temps un dirigeable mort-vivant."],
      ]],
    ],
  },
  super: {
    name: "Super-héros", cat: "magic", key: "s", cost: 2500, range: 150, color: "#ff4fd8",
    desc: "Une mitrailleuse vivante : une vingtaine de tirs par seconde.",
    atk: { main: { shot: "dart", rate: 22, dmg: 1, pierce: 1, kind: "sharp", speed: 900 } },
    paths: [
      ["Soleil", [
        ["Lasers", 2500, { pierce: 1, "=kind": "energy" }, "Tirs laser : éclatent tout sauf… rien n'y résiste."],
        ["Plasma", 4500, { dmg: 1, rateMul: 2 }, "Cadence ×2, +1 dégât."],
        ["Avatar solaire", 22000, { "=shot": "beam", multi: 3, pierce: 10, dmg: 2, beamW: 2 }, "Trois rayons de soleil."],
        ["Temple solaire", 100000, { dmg: 10, pierce: 30, sacrifice: true }, "Sacrifie les tours à portée : selon ce qu'elles ont coûté (primaires, militaires, magie, soutien ; 3 familles au plus), le temple gagne de nouvelles attaques et des bonus."],
        ["Dieu du soleil", 500000, { dmg: 30, multi: 2, moab: 30, sacrifice: true }, "Rien ne survit. Sacrifie à nouveau les tours à portée."],
      ]],
      ["Technologie", [
        ["Super portée", 1000, { rangeMul: 1.25 }, "+25 % de portée."],
        ["Portée épique", 1400, { rangeMul: 1.3, speedMul: 1.2 }, "Encore plus loin."],
        ["Robot", 5000, { robo: true }, "Un deuxième bras qui vise de son côté, avec son propre ciblage."],
        ["Terreur technologique", 16500, { ability: "annihilate" }, "Capacité : anéantit tout autour (1 000 dégâts)."],
        ["L'Anti-bulle", 100000, { dmg: 2, ability: "antibloon" }, "Capacité : 4 000 dégâts sur toute la carte."],
      ]],
      ["Nuit", [
        ["Onde de recul", 3000, { knock: 6 }, "Les tirs repoussent les bulles."],
        ["Ultravision", 1200, { camo: true, rangeMul: 1.1 }, "Repère les camouflées."],
        ["Chevalier noir", 5500, { moab: 2, dmg: 1, lead: true, black: true, ability: "darkshift" }, "Éclate tout, +2 contre les dirigeables ; capacité : se téléporte où tu veux à sa portée."],
        ["Champion noir", 60000, { dmg: 3, moab: 4, rateMul: 1.5 }, "Une furie sombre."],
        ["Légende de la nuit", 240000, { dmg: 5, moab: 10, ability: "blackhole" }, "Capacité : un trou noir avale toutes les bulles."],
      ]],
    ],
  },
  ninja: {
    name: "Ninja", cat: "magic", key: "d", cost: 500, range: 120, color: "#ff2a3d", camo: true,
    desc: "Rapide et discret : repère les camouflées dès le départ.",
    atk: { main: { shot: "dart", rate: 1.43, dmg: 1, pierce: 2, kind: "sharp", speed: 650 } },
    paths: [
      ["Art", [
        ["Discipline", 300, { rateMul: 1.3, rangeMul: 1.1 }, "Plus vite, plus loin."],
        ["Shurikens tranchants", 350, { pierce: 2 }, "Percent 4 bulles."],
        ["Double tir", 850, { multi: 2 }, "Deux shurikens."],
        ["Art du shuriken", 2750, { multi: 3 }, "Cinq shurikens."],
        ["Grand maître", 35000, { multi: 3, dmg: 2, rateMul: 2 }, "Huit shurikens, cadence ×2."],
      ]],
      ["Ruse", [
        ["Diversion", 350, { knock: 30 }, "Les shurikens repoussent les bulles."],
        ["Contre-espionnage", 500, { decamo: true }, "Enlève le camouflage des bulles touchées."],
        ["Tactique furtive", 900, { buff: { only: ["ninja"], rateMul: 0.15, pierce: 1 } }, "Les ninjas proches tirent plus vite."],
        ["Sabotage", 5200, { ability: "sabotage" }, "Capacité : toutes les bulles avancent 2 fois moins vite pendant 15 s."],
        ["Grand saboteur", 22000, { dmg: 2, ability: "sabotage2" }, "Capacité : sabotage plus long, dirigeables affaiblis."],
      ]],
      ["Bombes", [
        ["Shuriken chercheur", 250, { seek: true }, "Les shurikens poursuivent les bulles."],
        ["Chausse-trappes", 400, { atk: { caltrop: { shot: "pile", rate: 0.23, dmg: 1, pierce: 6, kind: "sharp", life: 30 } } }, "Sème des chausse-trappes sur le chemin."],
        ["Bombe flash", 2750, { atk: { flash: { shot: "lob", targeted: true, rate: 0.3, dmg: 1, pierce: 50, splash: 45, stun: 1, kind: "normal", flight: 0.3 } } }, "Des bombes qui étourdissent tout un groupe."],
        ["Bombe collante", 4000, { atk: { sticky: { shot: "dart", rate: 0.67, dmg: 0, pierce: 1, moabOnly: true, sticky: { dmg: 500, t: 3 }, kind: "normal", speed: 600 } } }, "Colle une bombe de 500 dégâts sur les dirigeables."],
        ["Maître artificier", 40000, { atk: { sticky: { sticky: { dmg: 5000, t: 1 }, rateMul: 1.5 }, flash: { stun: 1 } } }, "Des bombes collantes dévastatrices."],
      ]],
    ],
  },
  alch: {
    name: "Alchimiste", cat: "magic", key: "f", cost: 550, range: 110, color: "#3ddc68",
    desc: "Lance des fioles d'acide qui rongent les bulles, et renforce les tours proches avec ses potions.",
    atk: { main: { shot: "lob", targeted: true, rate: 0.5, dmg: 1, pierce: 15, splash: 25, kind: "normal", flight: 0.4, dot: { dmg: 1, every: 1, t: 2, kind: "normal" } } },
    paths: [
      ["Potions", [
        ["Grandes fioles", 250, { splash: 8, pierce: 5 }, "Éclaboussures plus larges."],
        ["Mélange acide", 350, { buff: { moab: 1, ceram: 1 } }, "Les tours proches font +1 dégât aux dirigeables et céramiques."],
        ["Potion de berserker", 1250, { buff: { dmg: 1, pierce: 2, rateMul: 0.1, rangeMul: 0.1 } }, "Les tours proches : +1 dégât, +2 perçage, +10 % de cadence et de portée."],
        ["Stimulant", 3000, { buff: { dmg: 1, pierce: 3, rateMul: 0.15, rangeMul: 0.15 } }, "Une potion encore plus forte."],
        ["Potion éternelle", 60000, { buff: { dmg: 2, pierce: 4, rateMul: 0.25, rangeMul: 0.2 } }, "Les effets deviennent énormes."],
      ]],
      ["Mutation", [
        ["Acide fort", 250, { dot: { dmg: 2, every: 0.8, t: 3 } }, "L'acide ronge plus vite."],
        ["Fioles corrosives", 475, { moab: 5 }, "+5 dégâts contre les dirigeables."],
        ["Mélange instable", 3000, { unstable: 30 }, "Un dirigeable touché explose en éclatant."],
        ["Tonique", 4500, { ability: "tonic" }, "Capacité : se transforme en monstre lanceur de rayons pendant 20 s."],
        ["Transformation totale", 45000, { ability: "tonic2" }, "Capacité : transforme aussi 5 tours proches."],
      ]],
      ["Or", [
        ["Lancer rapide", 650, { rateMul: 1.5 }, "+50 % de cadence."],
        ["Flaque d'acide", 450, { atk: { pool: { shot: "zone", onPath: true, rate: 0.25, dmg: 1, every: 0.5, radius: 22, life: 8, pierce: 10, kind: "normal" } } }, "Verse des flaques d'acide sur le chemin."],
        ["Plomb en or", 1000, { gold: 50 }, "Le plomb éclaté par l'alchimiste rapporte 50 crédits."],
        ["Bulles dorées", 2750, { goldHit: true }, "Les bulles touchées rapportent 1 crédit de plus par couche."],
        ["Grand alchimiste", 40000, { shrink: true, rateMul: 1.5 }, "Ses potions changent les bulles (céramique et moins) en rouges."],
      ]],
    ],
  },
  druid: {
    name: "Druide", cat: "magic", key: "g", cost: 400, range: 105, color: "#8fe37a",
    desc: "Lance une gerbe de 5 épines, et peut appeler la foudre, le vent ou la jungle.",
    atk: { main: { shot: "dart", multi: 5, spread: 0.12, rate: 0.91, dmg: 1, pierce: 1, kind: "sharp", speed: 520 } },
    paths: [
      ["Tempête", [
        ["Épines dures", 250, { pierce: 1 }, "Percent 2 bulles."],
        ["Cœur du tonnerre", 1000, { atk: { bolt: { shot: "chain", rate: 0.43, dmg: 1, chain: 10, kind: "energy" } } }, "Un éclair saute de bulle en bulle."],
        ["Druide des vents", 1650, { atk: { tornado: { shot: "dart", rate: 0.4, dmg: 0, pierce: 30, knock: 90, kind: "normal", speed: 250, r: 14 } } }, "Une tornade renvoie les bulles en arrière."],
        ["Foudre en boule", 4500, { atk: { ball: { shot: "dart", seek: true, rate: 0.42, dmg: 3, pierce: 30, kind: "energy", speed: 260, r: 9 } } }, "Des boules de foudre qui poursuivent les bulles."],
        ["Supertempête", 65000, { atk: { bolt: { dmg: 8, chain: 20 }, tornado: { pierce: 100, moabKnock: true, dmg: 10 } } }, "Une tempête qui repousse même les dirigeables."],
      ]],
      ["Jungle", [
        ["Nuée d'épines", 250, { multi: 3 }, "8 épines."],
        ["Cœur de chêne", 350, { deregrow: true }, "Les bulles touchées perdent leur régénération."],
        ["Druide de la jungle", 950, { atk: { vine: { shot: "vine", rate: 0.67, maxRbe: 60, kind: "normal" } } }, "Des lianes saisissent et détruisent une bulle entière."],
        ["Prime de la jungle", 5000, { ability: "bounty" }, "Capacité : récolte des crédits et des vies."],
        ["Esprit de la forêt", 35000, { atk: { vine: { "=maxRbe": 400, rateMul: 2 } }, forest: true, income: 1000 }, "Des lianes épineuses poussent peu à peu le long du chemin, en partant du druide, et restent tant qu'il est là (2 dégâts toutes les 0,5 s, 10 aux céramiques, 6 aux dirigeables ; camouflées oui, plomb non). +1 000 crédits par manche."],
      ]],
      ["Colère", [
        ["Portée druidique", 100, { rangeMul: 1.15 }, "+15 % de portée."],
        ["Cœur de vengeance", 300, { vengeance: true }, "Tire plus vite quand tu perds des vies."],
        ["Druide de colère", 600, { wrath: true }, "Tire de plus en plus vite tant qu'il y a des bulles."],
        ["Fureur", 2300, { buff: { only: ["druid"], rateMul: 0.15, dmg: 1 }, dmg: 1 }, "Les druides proches tirent plus vite et plus fort."],
        ["Avatar de colère", 45000, { dmg: 3, rateMul: 2 }, "La colère incarnée."],
      ]],
    ],
  },

  sky: {
    name: "Gardien du ciel", cat: "magic", key: "p", cost: 205, range: 150, color: "#9fd8ff",
    desc: "Un archer dont l'arc est taillé dans un if battu par les tempêtes : ses tirs s'accélèrent tant qu'il touche. Ses améliorations mêlent le vent, la foudre et le givre.",
    atk: { main: { shot: "dart", rate: 0.65, dmg: 1, pierce: 4, kind: "sharp", speed: 700, r: 1 } },
    base: { streak: true },
    paths: [
      ["Vent", [
        ["Harmonie aérienne", 110, { rangeMul: 1.2, buff: { rangeMul: 0.06 } }, "Beaucoup plus de portée, et un peu plus pour les tours proches."],
        ["Flèches de rafale", 400, { knock: 18, pierce: 2 }, "Les flèches repoussent les bulles."],
        ["Tisse-vent", 2600, { atk: { gust: { shot: "beam", rate: 0.5, dmg: 1, pierce: 30, beamW: 6, knock: 40, kind: "normal" } } }, "Chaque salve libère une bourrasque qui renvoie les bulles en arrière."],
        ["Œil du cyclone", 8000, { atk: { gust: { dmg: 4, pierce: 70, moabKnock: true, rateMul: 1.5 } } }, "Les bourrasques repoussent même les dirigeables."],
        ["Seigneur des vents", 36000, { dmg: 5, pierce: 10, atk: { gust: { dmg: 15, moab: 30 } } }, "Des tempêtes qui balaient le chemin."],
      ]],
      ["Foudre", [
        ["Flèches chargées", 250, { "=kind": "energy", dmg: 1 }, "Flèches électriques : éclatent tout."],
        ["Arc électrique", 650, { atk: { arc: { shot: "chain", rate: 0.6, dmg: 1, chain: 6, kind: "energy" } } }, "Un éclair saute de bulle en bulle."],
        ["Flèches orageuses", 2400, { atk: { arc: { dmg: 2, chain: 6, rateMul: 1.5 } }, rateMul: 1.3 }, "Des éclairs plus longs et plus fréquents."],
        ["Œil de la tempête", 7500, { atk: { arc: { dmg: 5, chain: 12, moab: 10 } } }, "Des éclairs qui frappent fort les dirigeables."],
        ["Courroux céleste", 40000, { dmg: 6, atk: { arc: { dmg: 20, chain: 25, rateMul: 2 } } }, "Le ciel entier se déchaîne."],
      ]],
      ["Givre", [
        ["Flèches de givre", 180, { glue: { slow: 0.3, t: 2 } }, "Les bulles touchées ralentissent."],
        ["Pointes de glace", 450, { freezeHit: 0.5, "=kind": "cold", lead: true, white: true }, "Les flèches gèlent les bulles touchées."],
        ["Givre mordant", 1800, { brittle: 1, dmg: 1 }, "Les bulles gelées prennent +1 dégât de toutes les tours."],
        ["Pluie glacée", 6000, { atk: { hail: { shot: "lob", targeted: true, rate: 0.5, dmg: 3, pierce: 30, splash: 45, freezeHit: 1, kind: "cold", lead: true, white: true, flight: 0.5 } } }, "Fait tomber une averse de grêle qui gèle tout un groupe."],
        ["Hiver éternel", 34000, { dmg: 5, atk: { hail: { dmg: 12, moab: 20, freezeMoab: 1.5 } } }, "La grêle fige même les dirigeables."],
      ]],
    ],
  },
  merm: {
    name: "Sirène", cat: "magic", key: "o", cost: 480, range: 105, color: "#4fb6ff", amphibious: true,
    desc: "Amphibie : se pose sur la terre ou sur l'eau. Lance un trident qui transperce les bulles.",
    atk: { main: { shot: "dart", rate: 1, dmg: 1, pierce: 4, kind: "normal", speed: 520, r: 2 } },
    paths: [
      ["Marée", [
        ["Trident aiguisé", 200, { pierce: 3 }, "Perce 7 bulles."],
        ["Vagues", 450, { atk: { wave: { shot: "beam", rate: 0.5, dmg: 1, pierce: 15, kind: "normal", beamW: 4, knock: 20 } } }, "Lance des vagues qui repoussent les bulles."],
        ["Raz-de-marée", 2400, { atk: { wave: { dmg: 2, pierce: 30, knock: 20, rateMul: 1.5 } } }, "Des vagues énormes."],
        ["Tsunami", 9000, { atk: { wave: { dmg: 6, moab: 10, pierce: 100, moabKnock: true } } }, "Les vagues repoussent même les dirigeables."],
        ["Reine des océans", 42000, { dmg: 6, atk: { wave: { dmg: 12, rateMul: 2 } } }, "Le pouvoir de la mer."],
      ]],
      ["Chant", [
        ["Écho", 250, { rangeMul: 1.2 }, "+20 % de portée."],
        ["Chant hypnotique", 700, { atk: { song: { shot: "ring", rate: 0.4, dmg: 0, pierce: 30, stun: 0.8, kind: "normal" } } }, "Son chant étourdit les bulles autour."],
        ["Harmonie", 1800, { buff: { rateMul: 0.12, rangeMul: 0.1 } }, "Les tours proches tirent plus vite et plus loin."],
        ["Chœur", 6000, { buff: { rateMul: 0.12, dmg: 1 }, atk: { song: { stun: 0.6 } } }, "Encore plus fort."],
        ["Voix des abysses", 35000, { buff: { pierce: 2 }, atk: { song: { stunMoab: true, dmg: 5 } } }, "Le chant fige même les dirigeables."],
      ]],
      ["Abysses", [
        ["Courant", 200, { rateMul: 1.25 }, "+25 % de cadence."],
        ["Givre marin", 500, { "=kind": "cold", freezeHit: 0.4, white: true, lead: true }, "Le trident gèle les bulles touchées."],
        ["Tourbillon", 2000, { atk: { whirl: { shot: "zone", targeted: true, rate: 0.3, dmg: 1, every: 0.25, radius: 34, life: 4, pierce: 20, knock: 6, kind: "normal" } } }, "Crée des tourbillons qui aspirent les bulles en arrière."],
        ["Fosse", 7500, { atk: { whirl: { dmg: 3, radius: 10, moab: 10 } } }, "Des tourbillons dévastateurs."],
        ["Léviathan", 38000, { dmg: 8, moab: 20, rateMul: 2 }, "Une créature des profondeurs."],
      ]],
    ],
  },

  /* ===== Soutien ===== */
  farm: {
    name: "Ferme de minage", cat: "support", key: "h", cost: 1250, range: 60, color: "#5dffb0", income: 80,
    desc: "Ne tire pas : produit des cristaux pendant la manche. Passe la souris dessus pour les ramasser avant qu'ils disparaissent. Interdite en déflation et en CHIMPS.",
    atk: {},
    paths: [
      ["Production", [
        ["Production accrue", 500, { income: 40 }, "+40 crédits par manche."],
        ["Production supérieure", 600, { income: 40 }, "+40 crédits par manche."],
        ["Plantation", 3000, { income: 200 }, "+200 crédits par manche."],
        ["Centre de recherche", 19000, { income: 1300 }, "+1 300 crédits par manche."],
        ["Mine centrale", 100000, { income: 3500 }, "+3 500 crédits par manche."],
      ]],
      ["Banque", [
        ["Cristaux durables", 300, { income: 10 }, "+10 crédits par manche."],
        ["Cristaux précieux", 800, { income: 40 }, "+40 crédits par manche."],
        ["Banque", 3650, { bank: 7000 }, "Les gains vont dans un coffre qui rapporte 15 % par manche (7 000 max). Bouton « Retirer »."],
        ["Prêt", 7200, { ability: "imf", bank: 3000 }, "Capacité : 10 000 crédits tout de suite… à rembourser avec la moitié de tes gains."],
        ["Grande finance", 100000, { ability: "nomics", bank: 10000 }, "Capacité : 10 000 crédits sans rien à rembourser."],
      ]],
      ["Marché", [
        ["Ramassage facile", 250, { income: 20, ezCollect: true }, "+20 crédits ; les cristaux durent plus longtemps et se ramassent de plus loin."],
        ["Récupération", 200, { sellRate: 0.8 }, "Se revend 80 % de son prix (au lieu de 70 %)."],
        ["Marché", 2900, { income: 250 }, "+250 crédits par manche, ramassés tout seuls."],
        ["Marché central", 15000, { income: 900 }, "+900 crédits par manche."],
        ["Bourse", 60000, { income: 3000, lifeIncome: 20 }, "+3 000 crédits et +20 vies par manche."],
      ]],
    ],
  },
  spike: {
    name: "Usine à pointes", cat: "support", key: "j", cost: 1000, range: 100, color: "#c0c8d8",
    desc: "Pose des tas de pointes sur le chemin à sa portée. Ils éclatent les bulles qui passent dessus.",
    atk: { main: { shot: "pile", rate: 0.57, dmg: 1, pierce: 5, kind: "sharp", life: 30 } },
    paths: [
      ["Tas", [
        ["Gros tas", 800, { pierce: 5 }, "10 pointes par tas."],
        ["Pointes chauffées", 600, { lead: true, "=kind": "fire" }, "Éclatent le plomb."],
        ["Boules à pointes", 2300, { dmg: 1, ceram: 3 }, "+1 dégât, +3 contre les céramiques."],
        ["Mines à pointes", 4000, { mine: { dmg: 10, splash: 35 } }, "Le tas explose quand il est épuisé."],
        ["Super mines", 140000, { mine: { dmg: 500, splash: 60 }, dmg: 3 }, "Des explosions monstrueuses."],
      ]],
      ["Production", [
        ["Production rapide", 600, { rateMul: 1.3 }, "+30 % de cadence."],
        ["Production éclair", 800, { rateMul: 1.4 }, "+40 %."],
        ["Déchiqueteur", 2500, { moab: 3, rateMul: 1.25 }, "+3 dégâts aux dirigeables."],
        ["Tempête de pointes", 5000, { rateMul: 1.25, ability: "spikestorm" }, "Capacité : couvre tout le chemin de pointes."],
        ["Tapis de pointes", 40000, { rateMul: 1.5, ability: "carpet" }, "Capacité : un tapis de pointes bien plus dense."],
      ]],
      ["Durée", [
        ["Longue portée", 150, { rangeMul: 1.3 }, "+30 % de portée."],
        ["Pointes malignes", 400, { smart: true }, "Nouveau ciblage « Intelligent » : pose les tas juste devant les bulles."],
        ["Pointes durables", 1400, { longLife: true, life: 40 }, "Les tas restent après la fin de la manche."],
        ["Pointes mortelles", 3500, { dmg: 2 }, "+2 dégâts."],
        ["Pointe permanente", 30000, { pierce: 20, dmg: 3, life: 200 }, "Des tas immenses qui ne disparaissent presque jamais."],
      ]],
    ],
  },
  village: {
    name: "Village", cat: "support", key: "k", cost: 1200, range: 120, color: "#ff4fd8",
    desc: "Ne tire pas : renforce les tours à sa portée (+10 % de portée).",
    base: { buff: { rangeMul: 0.1 } },
    atk: {},
    paths: [
      ["Entraînement", [
        ["Rayon élargi", 400, { rangeMul: 1.2 }, "+20 % de rayon."],
        ["Tambours", 1500, { buff: { rateMul: 0.15 } }, "+15 % de cadence aux tours proches."],
        ["Formation primaire", 800, { buff: { only: "primary", pierce: 1, rangeMul: 0.1 } }, "Les tours primaires proches : +1 perçage, +10 % de portée."],
        ["Mentorat", 2500, { discount: { v: 0.2, only: "primary" } }, "Améliorations des tours primaires proches 20 % moins chères."],
        ["Expertise", 25000, { atk: { ballista: { shot: "dart", rate: 0.67, dmg: 20, moab: 40, pierce: 40, kind: "sharp", lead: true, speed: 600, r: 6 } } }, "Le village tire de gros carreaux."],
      ]],
      ["Renseignement", [
        ["Anti-repousse", 250, { deregrowAura: true }, "Les bulles à portée perdent leur régénération."],
        ["Radar", 2000, { buff: { camo: true } }, "Les tours proches repèrent les camouflées."],
        ["Bureau du renseignement", 7500, { buff: { lead: true, black: true, white: true } }, "Les tours proches éclatent tous les types de bulles."],
        ["Appel aux armes", 20000, { ability: "calltoarms" }, "Capacité : les tours proches tirent 50 % plus vite et percent 50 % de plus pendant 12 s."],
        ["Défense nationale", 40000, { ability: "homeland" }, "Capacité : toutes les tours tirent 2 fois plus vite pendant 20 s."],
      ]],
      ["Commerce", [
        ["Bonnes affaires", 500, { discount: { v: 0.1 } }, "Améliorations des tours proches 10 % moins chères."],
        ["Commerce", 500, { discount: { v: 0.05 } }, "5 % de plus."],
        ["Ville", 10000, { buff: { popCash: 0.5 } }, "Les bulles éclatées par les tours proches rapportent 50 % de plus."],
        ["Cité", 3000, { income: 500 }, "+500 crédits par manche."],
        ["Mégapole", 5000, { opolis: true }, "Absorbe les fermes à portée (sauf palier 5) : +5 000 au prix par ferme ; rapporte chaque manche selon leur valeur."],
      ]],
    ],
  },
  engineer: {
    name: "Ingénieur", cat: "support", key: "l", cost: 450, range: 110, color: "#ffb347",
    desc: "Un pistolet à clous, des tourelles et des pièges. Capacités de soutien pour les autres tours.",
    atk: { main: { shot: "dart", rate: 1.43, dmg: 1, pierce: 3, kind: "sharp", speed: 650 } },
    paths: [
      ["Tourelles", [
        ["Tourelle", 500, { atk: { sentry: { shot: "summon", summon: "sentry", n: 3, life: 25, rate: 0.1 } } }, "Pose des tourelles temporaires."],
        ["Ingénierie rapide", 400, { atk: { sentry: { rateMul: 1.6 } } }, "Construit plus vite."],
        ["Engrenages", 525, { sentryLv: 1 }, "Tourelles plus rapides."],
        ["Tourelles expertes", 2500, { sentryLv: 1 }, "Tourelles explosives, glacées, lourdes ou laser."],
        ["Tourelle championne", 32400, { sentryLv: 1, atk: { sentry: { n: 1 } } }, "Des tourelles redoutables."],
      ]],
      ["Atelier", [
        ["Zone de service", 250, { rangeMul: 1.25 }, "+25 % de portée."],
        ["Déconstruction", 350, { moab: 1, fort: 1 }, "+1 dégât contre les dirigeables et les renforcées."],
        ["Mousse nettoyante", 800, { atk: { foam: { shot: "zone", onPath: true, rate: 0.5, dmg: 0, every: 0.3, radius: 26, life: 6, pierce: 30, decamo: true, deregrow: true, kind: "normal" } } }, "Une mousse qui enlève camouflage et régénération."],
        ["Surcadençage", 13500, { ability: "overclock" }, "Capacité : la meilleure tour proche tire 60 % plus vite pendant 45 s."],
        ["Surboost", 105000, { ability: "ultraboost" }, "Capacité : le bonus de cadence devient en plus permanent (cumulable)."],
      ]],
      ["Clous", [
        ["Gros clous", 450, { pierce: 5, dmg: 1 }, "+5 perçage."],
        ["Épingle", 220, { stun: 0.4 }, "Les clous clouent les bulles sur place."],
        ["Double canon", 450, { rateMul: 2 }, "Cadence ×2."],
        ["Piège", 3500, { atk: { trap: { shot: "pile", trap: true, cap: 500, rate: 0.08, life: 60, pierce: 999, dmg: 0, kind: "normal" } } }, "Pose un piège qui avale les bulles (et les revend)."],
        ["Piège géant", 54000, { atk: { trap: { cap: 4500, trapMoab: true, rateMul: 1.5 } } }, "Le piège avale même les dirigeables."],
      ]],
    ],
  },
};
// Dresseur (comme le Beast Handler de BTD6) : sans amélioration, il frappe avec son bâton ; chaque chemin lui donne
// une bête (mer, terre ou ciel) qui remplace le bâton. Pas de bonus croisé : deux chemins = deux bêtes séparées.
// La force d'une bête dépend de sa « puissance », qu'on augmente en fusionnant d'autres dresseurs du même chemin.
// Le palier 5 demande 3 autres dresseurs de palier 4 fusionnés (puissance 64).
TOWERS.beast = {
  name: "Dresseur", cat: "support", key: "", cost: 250, range: 36, color: "#c98a5a",
  desc: "Frappe au bâton (courte portée). Ses améliorations lui donnent une bête de mer (il faut de l'eau à portée), de terre ou du ciel, qu'on renforce en fusionnant plusieurs dresseurs.",
  atk: { main: { shot: "ring", radius: 36, rate: 1, dmg: 1, pierce: 4, kind: "sharp" } },
  paths: [
    ["Mer", [
      ["Piranha", 160, {}, "Un petit poisson bondit hors de l'eau sur les bulles. Il faut de l'eau à portée."],
      ["Barracuda", 810, {}, "Frappe les bulles en arrière et retire plusieurs couches."],
      ["Grand requin", 2010, {}, "Broie une bulle entière (plomb compris) et l'entraîne sous l'eau ; à puissance max, même un dirigeable."],
      ["Orque", 12500, {}, "Entraîne presque tout au fond, jusqu'aux bombardiers ; à puissance max, les forteresses."],
      ["Mégalodon", 45000, {}, "Un requin colossal. Demande 3 autres dresseurs Orque fusionnés."],
    ]],
    ["Terre", [
      ["Microraptor", 175, {}, "Un petit dinosaure griffu, posé où tu veux à portée."],
      ["Adasaure", 830, {}, "Gros dégâts à courte portée, perce le plomb."],
      ["Vélociraptor", 2065, {}, "Griffes et morsures, dégâts bonus contre les bulles étourdies."],
      ["Tyrannosaure", 9500, { ability: "stomp" }, "Morsures lourdes ; capacité : un piétinement qui étourdit tout autour, forteresses comprises."],
      ["Giganotosaure", 60000, { ability: "stomp2" }, "Déchiquette presque tout ; le piétinement touche toute la carte. Demande 3 autres dresseurs Tyrannosaure fusionnés."],
    ]],
    ["Ciel", [
      ["Faucon", 190, {}, "Attrape une bulle et la ramène au point de dépôt choisi sur le chemin ; griffe celles qui sont déjà avant."],
      ["Grand-duc", 860, {}, "Attrape les céramiques et repère les camouflées."],
      ["Aigle royal", 2120, {}, "Attrape plusieurs bulles d'un coup ; à puissance max, un petit dirigeable."],
      ["Condor", 9000, {}, "Emporte les petits dirigeables."],
      ["Pouākai", 30000, {}, "Emporte et détruit presque n'importe quoi. Demande 3 autres dresseurs Condor fusionnés."],
    ]],
  ],
};
// Puissance de base / maximale par palier (comme dans BTD6), et caractéristiques des bêtes : [puissance min, max].
export const BEAST_POWER = [[1, 1], [3, 6], [8, 24], [16, 64], [36, 132]];
export const BEASTS = [
  [ // mer : bondit depuis l'eau
    { name: "Piranha", reach: 80, rate: [0.7, 0.7], dmg: [2, 2], pierce: [3, 3] },
    { name: "Barracuda", reach: 95, rate: [0.8, 1.1], dmg: [3, 6], pierce: [6, 10], knock: 30 },
    { name: "Grand requin", reach: 115, rate: [0.25, 0.5], grab: [120, 700], splash: [3, 10] },
    { name: "Orque", reach: 135, rate: [0.3, 0.6], grab: [3200, 17000], splash: [20, 60] },
    { name: "Mégalodon", reach: 170, rate: [0.5, 1], grab: [17000, 17000], splash: [80, 300], multi: 3 },
  ],
  [ // terre : se bat là où il est posé
    { name: "Microraptor", radius: 42, rate: [1.4, 1.4], dmg: [1, 1], pierce: [2, 2] },
    { name: "Adasaure", radius: 42, rate: [1.2, 1.5], dmg: [4, 8], pierce: [3, 5], lead: true },
    { name: "Vélociraptor", radius: 50, rate: [1.4, 2], dmg: [10, 25], pierce: [6, 12], lead: true, stunBonus: [10, 30] },
    { name: "Tyrannosaure", radius: 60, rate: [0.9, 1.3], dmg: [30, 100], pierce: [12, 24], lead: true, stunBonus: [30, 90], moab: [20, 80] },
    { name: "Giganotosaure", radius: 72, rate: [1, 1.5], dmg: [150, 500], pierce: [30, 60], lead: true, stunBonus: [100, 300], moab: [100, 400] },
  ],
  [ // ciel : attrape et ramène les bulles au point de dépôt
    { name: "Faucon", speed: [260, 260], rate: [0.7, 0.7], carry: [1, 1], grab: [23, 23], dmg: [1, 1] },
    { name: "Grand-duc", speed: [280, 320], rate: [0.7, 0.9], carry: [1, 2], grab: [104, 104], dmg: [2, 3], camo: true },
    { name: "Aigle royal", speed: [300, 380], rate: [0.7, 1], carry: [3, 8], grab: [104, 616], dmg: [3, 6], camo: true },
    { name: "Condor", speed: [320, 420], rate: [0.6, 0.9], carry: [6, 15], grab: [616, 3164], dmg: [10, 30], camo: true },
    { name: "Pouākai", speed: [380, 520], rate: [0.7, 1.1], carry: [10, 30], grab: [17000, 17000], dmg: [50, 150], camo: true, destroy: true },
  ],
];

TOWERS.scrapper = {
  name: "Broyeur", cat: "support", key: "-", cost: 850, range: 95, color: "#ffb347",
  desc: "Un aspirateur géant : ralentit les bulles devant lui, les aspire (pas les camouflées, le plomb ni les dirigeables au départ) et les déchiquette.",
  base: { slowAura: 0.25 },
  atk: { main: { shot: "vacuum", rate: 3.3, dmg: 2, pierce: 2, cap: 3, hold: 1, cone: 0.8, maxRbe: 11, kind: "normal" } },
  paths: [
    ["Succion", [
      ["Plus d'aspiration", 350, { pierce: 1, rateMul: 1.25 }, "Aspire plus de bulles, plus vite."],
      ["Aspiration lourde", 450, { "=maxRbe": 110, pierce: 1, dmg: 2 }, "Aspire aussi les arcs-en-ciel et les céramiques."],
      ["Broyeur xénotech", 2700, { cap: 3, cone: 0.4, atk: { chip: { shot: "beam", rate: 1, dmg: 0, moab: 25, pierce: 2, beamW: 2, kind: "normal", moabOnly: true } } }, "Plus de capacité ; déchiquette les dirigeables à distance."],
      ["Entonnoir de distorsion", 9500, { moabs: true, "=maxRbe": 700, atk: { chip: { moab: 50 } } }, "Aspire un dirigeable entier et le broie."],
      ["Omni-broyeur", 43210, { "=maxRbe": 17000, cap: 4, atk: { chip: { moab: 150, pierce: 3 } } }, "Aspire même les forteresses."],
    ]],
    ["Ferraille", [
      ["Gueule large", 200, { slowAura: 0.15, cone: 0.4 }, "Ralentit plus, sur une zone plus large."],
      ["Mâcheur de métal", 500, { lead: true, rateMul: 1.3 }, "Broie plus vite, aspire le plomb."],
      ["Croqueur de ferraille", 1200, { camo: true, decamo: true, deregrow: true, scrap: 1 }, "Aspire les camouflées, enlève camouflage et régénération ; la ferraille est revendue après chaque manche."],
      ["Recracheur", 8400, { ability: "scraplaunch", scrap: 1 }, "Capacité : recrache la ferraille en une salve dévastatrice."],
      ["Gueule en fusion", 50000, { ability: "scraplaunch2", dmg: 6 }, "Capacité : la salve laisse du métal en fusion qui brûle les dirigeables."],
    ]],
    ["Tout-terrain", [
      ["Longue aspiration", 150, { rangeMul: 1.25, hold: 0.5 }, "Aspire de plus loin et retient plus longtemps."],
      ["Grande capacité", 650, { cap: 3 }, "Retient plus de bulles à la fois."],
      ["Aspirateur tout-terrain", 1100, { mobile: 110, hold: 0.5, dmg: 2 }, "Devient pilotable : roule jusqu'aux bulles."],
      ["Moteur de broyage", 3000, { mobile: 90, moabs: true, "=maxRbe": 700, rateMul: 1.5 }, "Va partout et attaque même les dirigeables."],
      ["Lame de terminaison", 48000, { atk: { saw: { shot: "ring", radius: 34, rate: 12, dmg: 12, moab: 40, pierce: 999, kind: "sharp", lead: true, black: true } } }, "Une scie géante qui déchiquette tout sur son passage."],
    ]],
  ],
};

export const TOWER_ORDER = Object.keys(TOWERS);
export const TOWER_BY_KEY = Object.fromEntries(TOWER_ORDER.map((id) => [TOWERS[id].key, id]));
// Héros : rangés avec les tours (même moteur), mais hors des catégories de la boutique.
for (const [id, H] of Object.entries(HEROES)) TOWERS[id] = { paths: [], ...H };
export const HERO_ORDER = Object.keys(HEROES);

// Invocations (tourelles, mini-hélicos, phénix, commando). lv : niveau de l'invocateur (tourelles).
export function summonSpec(kind, lv = 0, up = [0, 0, 0]) {
  if (kind === "sentry") {
    const types = lv >= 2 ? [
      { shot: "dart", dmg: 3, pierce: 5, kind: "normal", lead: true, color: "#ffb347" },
      { shot: "bomb", dmg: 2, pierce: 10, splash: 26, kind: "explosive", color: "#ff9a3d" },
      { shot: "dart", dmg: 2, pierce: 4, kind: "cold", freezeHit: 1, lead: true, white: true, color: "#9ff3ff" },
      { shot: "beam", dmg: 2, pierce: 6, kind: "energy", color: "#b58cff" },
    ] : [{ shot: "dart", dmg: 1, pierce: 2, kind: "sharp", color: "#ffb347" }];
    const a = { ...types[Math.floor(Math.random() * types.length)], rate: lv >= 3 ? 8 : lv >= 1 ? 1.6 : 1.05, speed: 600 };
    if (lv >= 3) { a.dmg += 3; a.pierce += 5; a.lead = true; a.kind = "energy"; }
    return { range: 85, camo: lv >= 3, atk: { main: a }, color: a.color, r: 9 };
  }
  if (kind === "miniheli") return { range: 80, camo: true, mobile: 210, atk: { main: { shot: "dart", rate: 2.5, dmg: 1, pierce: 3, kind: "sharp", speed: 700 } }, color: "#5dffb0", r: 9 };
  if (kind === "phoenix") return { range: 9999, camo: true, orbit: 110, atk: { main: { shot: "dart", rate: 6, dmg: 2, pierce: 4, kind: "fire", lead: true, black: true, speed: 650, seek: true, near: 320 } }, color: "#ff9a3d", r: 12 };
  if (kind === "phoenix2") return { range: 9999, camo: true, orbit: 140, atk: { main: { shot: "dart", rate: 12, dmg: 6, pierce: 8, kind: "fire", lead: true, black: true, speed: 700, seek: true, near: 420 }, wave: { shot: "ring", radius: 90, rate: 1, dmg: 10, pierce: 80, kind: "fire", lead: true, black: true } }, color: "#ff4f2a", r: 16 };
  if (kind === "plane") {
    // Avions du porte-avions (comme dans BTD6) : fléchettes en étoile + doublé vers l'avant + missiles anti-dirigeables.
    // Avec Mitraille (x-1-x), l'étoile devient un éventail de 6 plombs ; avec Boulets chauffés (x-2-x), ils brûlent.
    // Le Vaisseau amiral (5-x-x) leur donne des fléchettes à tête chercheuse et plus de dégâts.
    const flag = up[0] >= 5, hot = up[1] >= 2;
    const radial = up[1] >= 1
      ? { shot: "dart", multi: 6, spread: 0.31, rate: 1, dmg: flag ? 3 : 1, pierce: 3, speed: 420, near: 150, kind: hot ? "fire" : "sharp", lead: hot, ...(hot ? { dot: { dmg: flag ? 9 : 4, every: 1.5, t: 3.1, kind: "fire" } } : {}) }
      : { shot: "burst", multi: 8, rate: 1.4, dmg: flag ? 3 : 1, pierce: 3, speed: 520, near: 130, kind: "sharp" };
    return { range: 9999, camo: up[2] >= 2, plane: true, atk: {
      main: radial,
      fwd: { shot: "dart", multi: 2, spread: 0.06, rate: 4, dmg: flag ? 4 : 1, pierce: flag ? 5 : 2, speed: 720, near: 170, kind: "sharp", seek: flag },
      missile: { shot: "bomb", seek: true, moabOnly: true, rate: flag ? 1 : 0.4, dmg: flag ? 25 : 6, moab: flag ? 60 : 20, pierce: flag ? 3 : 1, splash: 18, speed: 480, near: 400, kind: "explosive" },
    }, color: "#d6a35c", r: 8 };
  }
  if (kind === "commando") return { range: 140, camo: true, atk: { main: { shot: "dart", rate: 10, dmg: 6, pierce: 30, kind: "normal", lead: true, speed: 800 } }, color: "#5dffb0", r: 10 };
  return heroSummonSpec(kind, lv);
}

// Capacités : temps de recharge (s). Une tour n'en a que si une de ses améliorations la donne (comme dans BTD6).
export const ABILITIES = {
  fanclub: { name: "Club des fans", cd: 50 },
  fanclub2: { name: "Club plasma", cd: 50 },
  turbo: { name: "Turbo", cd: 45 },
  maelstrom: { name: "Maelström", cd: 20 },
  maelstrom2: { name: "Super maelström", cd: 20 },
  moabstrike: { name: "Chasseur", cd: 30 },
  moabstrike2: { name: "Exterminateur", cd: 10 },
  snowstorm: { name: "Tempête de neige", cd: 30 },
  abszero: { name: "Zéro absolu", cd: 20 },
  gluestrike: { name: "Frappe collante", cd: 30 },
  gluestorm: { name: "Tempête collante", cd: 20 },
  supply: { name: "Largage", cd: 60 },
  chinook: { name: "Ravitaillement", cd: 40 },
  specops: { name: "Commando", cd: 40 },
  darkshift: { name: "Téléportation", cd: 20 },
  popawe: { name: "Choc et effroi", cd: 45 },
  rocketstorm: { name: "Tempête de roquettes", cd: 40 },
  mad: { name: "Salve anti-dirigeable", cd: 30 },
  groundzero: { name: "Point zéro", cd: 60 },
  tsar: { name: "Bombe ultime", cd: 60 },
  phoenix: { name: "Phénix", cd: 40 },
  phoenix2: { name: "Grand phénix", cd: 20 },
  annihilate: { name: "Anéantissement", cd: 45 },
  antibloon: { name: "Anti-bulle", cd: 30 },
  blackhole: { name: "Trou noir", cd: 60 },
  sabotage: { name: "Sabotage", cd: 60 },
  sabotage2: { name: "Grand sabotage", cd: 60 },
  tonic: { name: "Tonique", cd: 40 },
  tonic2: { name: "Transformation", cd: 40 },
  bounty: { name: "Prime", cd: 60 },
  imf: { name: "Prêt", cd: 90 },
  nomics: { name: "Grande finance", cd: 60 },
  spikestorm: { name: "Tempête de pointes", cd: 40 },
  carpet: { name: "Tapis de pointes", cd: 40 },
  calltoarms: { name: "Appel aux armes", cd: 45 },
  homeland: { name: "Défense nationale", cd: 60 },
  overclock: { name: "Surcadençage", cd: 45 },
  firststrike: { name: "Première frappe", cd: 45 },
  firststrike2: { name: "Frappe préventive", cd: 30 },
  hook: { name: "Harpon", cd: 40 },
  stomp: { name: "Piétinement", cd: 40 },
  stomp2: { name: "Grand piétinement", cd: 40 },
  scraplaunch: { name: "Salve de ferraille", cd: 40 },
  scraplaunch2: { name: "Métal en fusion", cd: 30 },
  hook2: { name: "Trois harpons", cd: 30 },
  ultraboost: { name: "Surboost", cd: 45 },
  ...HERO_ABILITIES,
};

/* ---------- Manches ----------
   Chaque manche a un « budget » de couches (RBE) qui grandit avec le numéro, et des types de bulles qui arrivent
   au fil des manches. Tirage reproductible : la même manche donne toujours les mêmes bulles. */
const UNLOCK = [["red", 1], ["blue", 2], ["green", 5], ["yellow", 10], ["pink", 15], ["black", 18], ["white", 20], ["purple", 48], ["lead", 23], ["zebra", 26], ["rainbow", 30], ["ceramic", 34]];

function rngFor(n) {
  let a = (n * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function roundBudget(n) {
  return Math.round((20 + 6 * n + 0.55 * n * n) * (n > 40 ? Math.pow(1.06, n - 40) : 1));
}

// Liste de groupes : { type, count, gap (s entre deux bulles), delay (s avant le groupe), camo, regrow, fort }.
export function roundGroups(n, alt = false) {
  const R = rngFor(alt ? n * 7 + 12345 : n);   // manches alternatives : autre tirage
  let budget = roundBudget(n);
  const groups = [];
  let delay = 0;
  const camoOk = n >= 24, regrowOk = n >= 20, fortOk = n >= 50;
  const push = (type, count, gap, mods = {}) => {
    groups.push({ type, count, gap, delay, ...mods });
    delay += count * gap * 0.55 + 0.6;
  };
  // Dirigeables (Colosses à partir de 100, Furtifs à partir de 90)
  if (n >= 100 && n % 5 === 0) { push("bad", 1 + Math.floor((n - 100) / 20), 6, { fort: R() < 0.4 }); budget *= 0.4; }
  if (n >= 90 && (n % 3 === 0 || n >= 96)) { const c = 3 + Math.floor((n - 90) / 3); push("ddt", c, 0.9, { fort: R() < 0.3 }); budget -= rbe("ddt") * c * 0.6; }
  if (n >= 80 && n % 5 === 0) { push("zomg", 1 + Math.floor((n - 80) / 15), 3, { fort: fortOk && R() < 0.4 }); budget *= 0.5; }
  if (n >= 60 && (n % 4 === 0 || n >= 70)) { const c = n >= 75 ? 2 + Math.floor((n - 75) / 6) : 1; push("bfb", c, 2.5, { fort: fortOk && R() < 0.4 }); budget -= rbe("bfb") * c * 0.6; }
  if (n === 40 || (n >= 46 && n % 3 !== 0) || n >= 52) { const c = n >= 52 ? 1 + Math.floor((n - 52) / 4) : 1; push("moab", c, 1.6, { fort: fortOk && R() < 0.35 }); budget -= rbe("moab") * c * 0.6; }
  budget = Math.max(budget, roundBudget(Math.min(n, 30)) * 0.5);
  const avail = UNLOCK.filter(([, r]) => n >= r).map(([t]) => t);
  // 2 à 4 groupes ordinaires, en privilégiant les types récents
  const k = 2 + Math.floor(R() * 3);
  for (let i = 0; i < k && budget > 0; i++) {
    const idx = Math.max(0, avail.length - 1 - Math.floor(Math.pow(R(), 1.7) * avail.length));
    const type = avail[idx];
    const share = i === k - 1 ? budget : budget * (0.3 + R() * 0.4);
    const count = Math.max(1, Math.min(160, Math.round(share / rbe(type))));
    budget -= count * rbe(type);
    const gap = Math.max(0.12, 0.75 - n * 0.012) * (rbe(type) > 20 ? 1.5 : 1);
    push(type, count, gap, {
      camo: camoOk && R() < 0.22,
      regrow: regrowOk && CHAIN.includes(type) && R() < 0.25,
      fort: fortOk && (type === "lead" || type === "ceramic") && R() < 0.4,
    });
  }
  return groups;
}

export const roundCash = (n) => 100 + n;

/* ---------- Modes de jeu (comme dans BTD6) ----------
   only : une seule famille de tours. startRound : on commence après cette manche. last : manche de la victoire.
   noIncome : pas de revenus hors éclatements (fermes, banques, capacités qui rapportent). noPopCash / noRoundCash : déflation.
   cashMul : multiplicateur de tous les gains. moabHp : PV des dirigeables. reverse : les bulles suivent le chemin à l'envers.
   alt : manches alternatives. apop : les manches s'enchaînent sans attendre. noSell : vente interdite. */
export const MODES = {
  standard: { name: "Standard", desc: "La partie normale.", reward: 1 },
  primary: { name: "Primaires seulement", desc: "Seules les tours primaires sont disponibles.", only: "primary", reward: 1.2 },
  military: { name: "Militaires seulement", desc: "Seules les tours militaires sont disponibles.", only: "military", reward: 1.3 },
  magic: { name: "Magie seulement", desc: "Seules les tours de magie sont disponibles.", only: "magic", reward: 1.4 },
  reverse: { name: "Inversé", desc: "Les bulles suivent le chemin à l'envers.", reverse: true, reward: 1.2 },
  abr: { name: "Manches alternatives", desc: "Des manches différentes, plus dures.", alt: true, reward: 1.5 },
  apop: { name: "Apopalypse", desc: "Les manches s'enchaînent sans pause.", apop: true, reward: 1.6 },
  doublehp: { name: "PV doubles", desc: "Les dirigeables ont deux fois plus de PV.", moabHp: 2, reward: 1.6 },
  halfcash: { name: "Demi-crédits", desc: "Tous les gains sont divisés par deux.", cashMul: 0.5, reward: 1.8 },
  deflation: { name: "Déflation", desc: "20 000 crédits au départ, plus aucun gain. Départ à la manche 31, victoire à la 60.", startCash: 20000, startRound: 30, noIncome: true, noPopCash: true, noRoundCash: true, last: 60, reward: 1.5 },
  impoppable: { name: "Impoppable", desc: "1 vie, tours 20 % plus chères, de la manche 6 à la 100.", lives: 1, costMul: 1.2, startRound: 5, last: 100, reward: 3 },
  chimps: { name: "CHIMPS", desc: "1 vie, pas de vente, pas de revenus hors éclatements, de la manche 6 à la 100.", lives: 1, noSell: true, noIncome: true, startRound: 5, last: 100, reward: 3.5 },
};
