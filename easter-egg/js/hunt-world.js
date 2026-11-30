// js/hunt-world.js — le monde explorable de « Chasse aux Titans » (aucun accès au DOM).
//
// La région est faite de 11 cartes extérieures reliées par leurs bords (comme les routes d'un jeu Pokémon),
// plus les intérieurs : Centres de soin, Arènes des Gardiens, maisons, labo et Plateau du Conseil.
// Chaque carte est « peinte » à partir de rectangles (plus simple à relire et à modifier qu'une grille de texte),
// puis les bâtiments y sont posés avec leur porte. Les PNJ, dresseurs, objets et barrières sont des entités.
//
// Tuiles :
//   T arbre / obstacle du thème   , sol        . chemin       " hautes herbes (rencontres)   ~ eau / lave
//   # rocher   = clôture   * borne / lampadaire   f fleurs   L rebord (on ne peut que le descendre)
//   B bâtiment (plein)   D porte
//   Intérieurs : W mur   _ plancher   m paillasson (sortie)   c comptoir   k meuble   p plante   x machine   S statue   d grande porte

import { ZONES, LEADERS, LEGENDS, SPECIES, STARTERS, createMon, wildSpecies, legendOpen } from "./hunt.js";

export const TILE = 16;
export const OUT_W = 30;
export const OUT_H = 20;

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const EDGE = { N: "up", S: "down", W: "left", E: "right" };
const OPPOSITE = { N: "S", S: "N", E: "W", W: "E" };

const WALKABLE = new Set([",", ".", '"', "f", "_", "m", "L", "D"]);

/* =========================================================
   BÂTIMENTS : taille et position de la porte
========================================================= */

export const BUILDINGS = {
  center: { w: 5, h: 4, door: 2, name: "Centre de soin" },
  gym:    { w: 7, h: 5, door: 3, name: "Arène" },
  house:  { w: 4, h: 4, door: 1, name: "Maison" },
  lab:    { w: 6, h: 4, door: 2, name: "Labo" },
  ligue:  { w: 9, h: 6, door: 4, name: "Conseil des Titans" }
};

/* =========================================================
   APPARENCE DES PERSONNAGES (couleurs : peau, cheveux, haut, bas, accent)
========================================================= */

export const LOOKS = {
  player:  ["#f1c7a0", "#2a1840", "#ff2a6d", "#1a1a2e", "#05d9e8"],
  mom:     ["#f1c7a0", "#8a4b2a", "#f2a65a", "#4a3a6a", "#ffd36e"],
  prof:    ["#e8b890", "#d9d9e6", "#f4f4ff", "#3a3a5a", "#05d9e8"],
  nurse:   ["#f6d2b0", "#ff7ab8", "#ffffff", "#ffb3d4", "#ff2a6d"],
  clerk:   ["#d9a77a", "#2a2a3a", "#3a9bff", "#1a2a4a", "#fcee0a"],
  kid:     ["#f1c7a0", "#d4752a", "#4ccf6a", "#2a4a8a", "#fcee0a"],
  old:     ["#e0b48a", "#e6e6e6", "#7a6a5a", "#3a3a3a", "#b9b6c8"],
  punk:    ["#c98c62", "#ff2a6d", "#1a1a1a", "#3a1450", "#fcee0a"],
  worker:  ["#d9a77a", "#3a2a1a", "#f2a65a", "#3a4a5a", "#fcee0a"],
  diver:   ["#f1c7a0", "#1a3a5a", "#0f6a7a", "#0a2a3a", "#8ff0ff"],
  science: ["#f6d2b0", "#4a2a1a", "#e8f4e8", "#2a4a2a", "#4ccf6a"],
  tech:    ["#c98c62", "#1a1a1a", "#fcee0a", "#3a3a2a", "#3a9bff"],
  nomad:   ["#b07a52", "#e8d8b0", "#d4a656", "#6a4a2a", "#ff6a3d"],
  smith:   ["#a8704a", "#1a0a0a", "#5a2a1a", "#2a1a1a", "#ff6a3d"],
  climber: ["#f6d2b0", "#6a3a1a", "#3a9bff", "#e8f4ff", "#ff2a6d"],
  hacker:  ["#e0b48a", "#8a6cff", "#14142a", "#0a0a1a", "#05d9e8"],
  guard:   ["#d9a77a", "#1a1a1a", "#3a3a5a", "#1a1a2e", "#ff2a6d"]
};

// Tenue d'un Gardien : couleur de son type.
export const leaderLook = (type, color) => ["#e0b48a", "#14141e", color, "#14141e", "#ffffff"];

/* =========================================================
   CARTES EXTÉRIEURES
   paint : [tuile, x, y, largeur = 1, hauteur = 1]   ·   b : [type, x, y, options]
   exits : bord → carte voisine (les passages font 2 cases, au milieu du bord)
   gates : barrière sur un passage tant que la condition n'est pas remplie (nombre de badges, "team" ou "champion")
========================================================= */

const T = (cls, name) => `${cls} ${name}`;

const OUTDOOR = [
  {
    id: "ville", name: "Néo-Bourg", theme: "ville", grid: [0, 3],
    exits: { E: "ruelles" },
    gates: { E: { need: "team", say: ["Hé ! Ne sors pas sans créature : les hautes herbes sont pleines de machines sauvages.", "Va voir la Prof. Ada au labo, juste à côté."] } },
    paint: [
      [".", 1, 9, 29, 2], [".", 13, 11, 2, 7], [".", 7, 17, 8, 1],
      ["~", 21, 12, 6, 4], ["f", 2, 2, 2, 1], ["f", 25, 2, 2, 1], ["f", 22, 17, 1, 1], ["f", 25, 17, 2, 1], ["f", 2, 18, 2, 1],
      ["*", 11, 2], ["*", 19, 2], ["T", 27, 12, 2, 4], ["=", 16, 13, 4, 1]
    ],
    b: [["house", 3, 5, { id: "maison", name: "Ta maison" }], ["center", 9, 5], ["lab", 17, 5], ["house", 6, 13, { id: "voisin" }]],
    e: [
      { k: "sign", x: 12, y: 11, say: ["Néo-Bourg — Là où les néons s'allument pour la première fois."] },
      { k: "sign", x: 16, y: 8, say: ["Labo de la Prof. Ada — Recherche sur les machines vivantes."] },
      { k: "npc", x: 20, y: 14, d: "right", look: "kid", turn: true, say: ["Les créatures sortent des hautes herbes néon. Si tu marches dedans, il y en a toujours une qui saute !"] },
      { k: "npc", x: 11, y: 18, d: "up", look: "old", say: ["Tu vois ce sentier vers l'est ? Il mène aux Ruelles Néon.", "Puis aux Égouts, aux Serres… toute la région est reliée, de route en route."] },
      { k: "item", id: "ville-potion", x: 27, y: 17, item: "potion", n: 3 }
    ]
  },
  {
    id: "ruelles", name: "Ruelles Néon", theme: "ruelles", zone: "ruelles", grid: [1, 3],
    exits: { W: "ville", E: "egouts" },
    gates: { E: { need: 1, say: ["BARRIÈRE DE SÉCURITÉ — Accès aux Égouts réservé.", "Il faut le Badge Chrome de Kiro (Arène des Ruelles)."] } },
    paint: [
      [".", 0, 9, 30, 2], [".", 11, 11, 2, 6], [".", 11, 16, 6, 1], [".", 15, 16, 2, 3],
      ['"', 2, 12, 7, 3], ['"', 15, 12, 9, 4], ['"', 5, 17, 4, 2], ['"', 24, 1, 5, 4],
      ["#", 1, 16, 2, 2], ["*", 26, 14], ["*", 9, 2], ["*", 15, 2], ["=", 1, 4, 8, 1]
    ],
    b: [["center", 3, 5], ["house", 10, 5, { id: "ruelles-house", look: "punk", say: ["Ici, tout le monde dort le jour et vit la nuit.", "Les Ratzap sortent surtout près des poubelles fluo… c'est-à-dire partout."], gift: { id: "ruelles-gift", item: "module", n: 5, say: "Tiens, j'en ai trop : 5 Modules de capture." } }], ["gym", 17, 4]],
    e: [
      { k: "sign", x: 15, y: 8, say: ["Arène des Ruelles — Gardien : Kiro, le plus rapide du quartier."] },
      { k: "npc", x: 7, y: 11, d: "down", look: "kid", say: ["Affaiblis une créature avant de lancer un Module : plus ses PV sont bas, plus c'est facile.", "Si elle dort ou qu'elle est paralysée, c'est encore mieux !"] },
      { k: "trainer", id: "ruelles-1", x: 13, y: 13, d: "left", look: "punk", cls: "Gamin des rues", name: "Léo", n: 1, mons: [["ratzap", 4]], say: "Toi ! T'as l'air d'avoir des créatures. Montre-les !", lose: "Ok, ok… t'es plus fort que t'en as l'air." },
      { k: "trainer", id: "ruelles-2", x: 25, y: 11, d: "down", look: "worker", cls: "Livreur à vélo", name: "Sami", n: 2, mons: [["ratzap", 4], ["larvabit", 4]], say: "Ma livraison peut attendre, un combat non !", lose: "Je vais être en retard…" },
      { k: "trainer", id: "ruelles-3", x: 10, y: 18, d: "right", look: "punk", cls: "Noctambule", name: "Nyx", n: 2, mons: [["ratzap", 5], ["pixapiaf", 6]], say: "La nuit est jeune. Et toi aussi.", lose: "La nuit m'a trahie." },
      { k: "item", id: "ruelles-superpotion", x: 28, y: 18, item: "superpotion", n: 1 },
      { k: "item", id: "ruelles-module", x: 27, y: 1, item: "module", n: 3 }
    ]
  },
  {
    id: "egouts", name: "Égouts Hydro", theme: "egouts", zone: "egouts", grid: [2, 3],
    exits: { W: "ruelles", N: "serres" },
    gates: { N: { need: 2, say: ["Une vanne géante bloque le passage vers les Serres.", "Seul le Badge Flux de Maru l'ouvre."] } },
    paint: [
      [".", 0, 9, 27, 2], [".", 14, 0, 2, 9], [".", 16, 11, 1, 7], [".", 16, 17, 11, 1],
      ["~", 2, 1, 8, 3], ["~", 11, 12, 4, 7], ["~", 27, 3, 2, 8],
      ['"', 17, 1, 9, 2], ['"', 2, 12, 8, 5], ['"', 18, 12, 8, 4],
      ["#", 10, 1, 1, 3], ["*", 12, 6], ["*", 27, 18]
    ],
    b: [["center", 3, 5], ["gym", 19, 4]],
    e: [
      { k: "sign", x: 17, y: 8, say: ["Arène des Égouts — Gardienne : Maru. « L'eau use la pierre. »"] },
      { k: "npc", x: 9, y: 8, d: "down", look: "diver", say: ["Les attaques Hydro font ×2 sur les Plasma et les Séisme.", "Mais attention : le Bio les arrête net."] },
      { k: "trainer", id: "egouts-1", x: 10, y: 12, d: "down", look: "worker", cls: "Égoutier", name: "Marcel", n: 2, say: "Personne ne descend ici sans se battre !", lose: "Bon, tu peux passer…" },
      { k: "trainer", id: "egouts-2", x: 26, y: 11, d: "left", look: "diver", cls: "Plongeuse", name: "Coralie", n: 2, say: "Je t'ai vu arriver depuis le canal !", lose: "Glouglou… perdu." },
      { k: "trainer", id: "egouts-3", x: 17, y: 16, d: "right", look: "hacker", cls: "Pirate du réseau", name: "Byte", n: 3, say: "J'ai piraté ta position. Combat !", lose: "Erreur 404 : victoire introuvable." },
      { k: "item", id: "egouts-module", x: 26, y: 1, item: "module", n: 4 },
      { k: "item", id: "egouts-elixir", x: 2, y: 17, item: "elixir", n: 1 },
      { k: "item", id: "egouts-totalsoin", x: 28, y: 18, item: "totalsoin", n: 2 }
    ]
  },
  {
    id: "serres", name: "Serres Bio", theme: "serres", zone: "serres", grid: [2, 2],
    exits: { S: "egouts", W: "centrale" },
    gates: { W: { need: 3, say: ["Le sas de sortie des Serres est verrouillé.", "Il s'ouvre avec le Badge Sève de Sylva."] } },
    paint: [
      [".", 0, 9, 28, 2], [".", 14, 11, 2, 9], [".", 18, 7, 1, 2],
      ['"', 2, 1, 12, 7], ['"', 2, 12, 10, 6], ['"', 17, 12, 10, 5],
      ["T", 6, 3, 2, 2], ["T", 10, 5, 1, 2], ["T", 22, 14, 2, 2], ["T", 5, 14, 1, 2],
      ["f", 16, 1, 4, 1], ["f", 24, 2, 3, 1], ["f", 17, 18, 3, 1], ["L", 2, 11, 10, 1]
    ],
    b: [["center", 16, 3], ["gym", 22, 4]],
    e: [
      { k: "sign", x: 21, y: 8, say: ["Arène des Serres — Gardienne : Sylva. Le poison y pousse lentement."] },
      { k: "npc", x: 12, y: 10, d: "down", look: "science", turn: true, say: ["Tu vois ce rebord ? On peut sauter en bas, mais pas remonter.", "Fais le tour par le chemin si tu veux revenir."] },
      { k: "trainer", id: "serres-1", x: 14, y: 3, d: "left", look: "science", cls: "Botaniste", name: "Iris", n: 2, say: "Ne piétine pas mes plants ! …Bon, battons-nous.", lose: "Mes pauvres plantes…" },
      { k: "trainer", id: "serres-2", x: 12, y: 13, d: "right", look: "worker", cls: "Apicultrice", name: "Mélie", n: 3, say: "Bzz ! Mes drones vont te piquer !", lose: "Retour à la ruche." },
      { k: "trainer", id: "serres-3", x: 27, y: 12, d: "left", look: "science", cls: "Chercheur fou", name: "Docteur Spore", n: 3, say: "Un nouveau sujet d'expérience ! Parfait !", lose: "Mes calculs étaient… faux." },
      { k: "item", id: "serres-superpotion", x: 3, y: 17, item: "superpotion", n: 2 },
      { k: "item", id: "serres-stimspe", x: 26, y: 1, item: "stimspe", n: 1 },
      { k: "item", id: "serres-baie", x: 12, y: 1, item: "baie", n: 1 }
    ]
  },
  {
    id: "centrale", name: "Centrale Volt", theme: "centrale", zone: "centrale", grid: [1, 2],
    exits: { E: "serres", W: "desert" },
    gates: { W: { need: 4, say: ["DANGER — Haute tension sur la sortie ouest.", "Le Badge Ampère d'Ohm coupe le courant de la barrière."] } },
    paint: [
      [".", 0, 9, 30, 2], [".", 5, 8], [".", 22, 11, 1, 2], [".", 18, 18, 10, 1], [".", 28, 11, 1, 7],
      ['"', 2, 12, 10, 6], ['"', 19, 1, 9, 6],
      ["=", 19, 13, 8, 1], ["=", 19, 17, 8, 1], ["=", 19, 13, 1, 5], ["=", 26, 13, 1, 5], [".", 22, 13],
      ["*", 4, 13], ["*", 8, 13], ["*", 4, 16], ["*", 8, 16], ["*", 14, 14], ["*", 14, 17]
    ],
    b: [["center", 3, 4], ["gym", 11, 4]],
    e: [
      { k: "sign", x: 9, y: 8, say: ["Arène de la Centrale — Gardien : Ohm. Un million de volts."] },
      { k: "sign", x: 21, y: 12, say: ["Turbine n° 0 — Ne pas entrer. Elle tourne toute seule la nuit…"] },
      { k: "npc", x: 18, y: 7, d: "down", look: "tech", say: ["Les attaques Séisme ne touchent pas les volants, mais elles écrasent les Volt.", "Et les Volt ne peuvent rien contre le Séisme !"] },
      { k: "trainer", id: "centrale-1", x: 19, y: 8, d: "down", look: "tech", cls: "Technicien", name: "Volta", n: 3, say: "Tu traverses ma zone de maintenance !", lose: "Court-circuit…" },
      { k: "trainer", id: "centrale-2", x: 13, y: 13, d: "left", look: "tech", cls: "Électricienne", name: "Ampère", n: 3, say: "Je sens ton énergie d'ici. Bzzz !", lose: "Plus de jus." },
      { k: "trainer", id: "centrale-3", x: 28, y: 8, d: "down", look: "worker", cls: "Ingénieur", name: "Watt", n: 3, say: "Mes calculs prévoient ta défaite.", lose: "Erreur d'arrondi." },
      { k: "legend", id: "fulgurtitan", x: 22, y: 15 },
      { k: "item", id: "centrale-supermodule", x: 28, y: 1, item: "supermodule", n: 3 },
      { k: "item", id: "centrale-hyperpotion", x: 2, y: 17, item: "hyperpotion", n: 1 }
    ]
  },
  {
    id: "desert", name: "Désert de Silice", theme: "desert", zone: "desert", grid: [0, 2],
    exits: { E: "centrale", N: "fonderie" },
    gates: { N: { need: 5, say: ["Une tempête de silice bloque le col vers la Fonderie.", "Les nomades disent que le Badge Silice de Duna la calme."] } },
    paint: [
      [".", 8, 9, 22, 2], [".", 14, 0, 2, 9], [".", 18, 8], [".", 25, 8], [".", 8, 11, 1, 6], [".", 8, 17, 10, 1],
      ['"', 1, 1, 12, 7], ['"', 18, 12, 11, 6], ['"', 1, 12, 6, 6], ['"', 10, 12, 6, 4],
      ["#", 3, 3, 2, 2], ["#", 9, 5, 1, 2], ["#", 22, 14, 2, 1], ["#", 1, 9, 6, 2], ["*", 12, 18], ["*", 17, 2]
    ],
    b: [["center", 16, 4], ["gym", 22, 3]],
    e: [
      { k: "sign", x: 21, y: 8, say: ["Arène du Désert — Gardienne : Duna. On ne voit pas d'où viennent les coups."] },
      { k: "npc", x: 11, y: 8, d: "down", look: "nomad", turn: true, say: ["La tempête de silice blesse tout le monde, sauf les Séisme et les Acier.", "Et elle renforce la défense spéciale des Séisme."] },
      { k: "trainer", id: "desert-1", x: 9, y: 8, d: "down", look: "nomad", cls: "Nomade", name: "Zaïd", n: 3, say: "Le désert ne pardonne pas. Moi non plus.", lose: "Le sable m'a fait trébucher." },
      { k: "trainer", id: "desert-2", x: 17, y: 12, d: "left", look: "nomad", cls: "Pilleuse d'épaves", name: "Rouille", n: 3, say: "Tout ce qui traîne ici est à moi. Toi compris !", lose: "Prends ce que tu veux…" },
      { k: "trainer", id: "desert-3", x: 9, y: 16, d: "right", look: "worker", cls: "Routier", name: "Gérard", n: 3, say: "Pas de radar ici. On fonce !", lose: "Panne sèche." },
      { k: "item", id: "desert-supermodule", x: 28, y: 18, item: "supermodule", n: 3 },
      { k: "item", id: "desert-rappel", x: 1, y: 18, item: "rappel", n: 1 },
      { k: "item", id: "desert-lentille", x: 12, y: 1, item: "lentille", n: 1 }
    ]
  },
  {
    id: "fonderie", name: "Fonderie", theme: "fonderie", zone: "fonderie", grid: [0, 1],
    exits: { S: "desert", E: "pic" },
    gates: { E: { need: 6, say: ["La porte blindée vers le Pic Cryo est soudée.", "Le Badge Brasier de Forgia la fait fondre."] } },
    paint: [
      [".", 8, 9, 22, 2], [".", 14, 11, 2, 9], [".", 11, 8], [".", 16, 18, 12, 1], [".", 28, 11, 1, 8],
      ["~", 2, 2, 6, 5], ["~", 22, 13, 6, 4],
      ['"', 1, 12, 11, 6], ['"', 17, 11, 4, 7], ['"', 9, 1, 4, 3],
      ["#", 1, 8, 7, 1], ["#", 1, 9, 6, 2], ["*", 24, 2], ["*", 27, 2], ["*", 24, 6]
    ],
    b: [["center", 9, 4], ["gym", 17, 4]],
    e: [
      { k: "sign", x: 16, y: 8, say: ["Arène de la Fonderie — Gardienne : Forgia. On y forge des champions."] },
      { k: "npc", x: 26, y: 8, d: "down", look: "smith", say: ["Le soleil ardent renforce le Plasma et affaiblit l'Hydro.", "Personne ne gèle sous ce soleil-là."] },
      { k: "trainer", id: "fonderie-1", x: 13, y: 13, d: "left", look: "smith", cls: "Forgeron", name: "Brann", n: 3, say: "Mon marteau a soif de combats !", lose: "Le métal a refroidi." },
      { k: "trainer", id: "fonderie-2", x: 24, y: 8, d: "down", look: "smith", cls: "Soudeuse", name: "Étincelle", n: 3, say: "Lunettes baissées. Ça va chauffer !", lose: "Soudure ratée." },
      { k: "trainer", id: "fonderie-3", x: 16, y: 15, d: "right", look: "worker", cls: "Contremaître", name: "Gaston", n: 4, say: "Pause terminée. Au travail… et au combat !", lose: "Je retourne à la chaîne." },
      { k: "legend", id: "pyrotitan", x: 25, y: 17 },
      { k: "item", id: "fonderie-bandeau", x: 28, y: 2, item: "bandeau", n: 1 },
      { k: "item", id: "fonderie-hyperpotion", x: 2, y: 17, item: "hyperpotion", n: 2 }
    ]
  },
  {
    id: "pic", name: "Pic Cryo", theme: "pic", zone: "pic", grid: [1, 1],
    exits: { W: "fonderie", E: "datacentre" },
    gates: { E: { need: 7, say: ["Un mur de glace scelle le chemin vers le Datacentre.", "Seul le Badge Zéro de Neva le fait fondre."] } },
    paint: [
      [".", 0, 9, 30, 2], [".", 14, 8], [".", 23, 8], [".", 14, 12, 2, 1], [".", 14, 13, 2, 6], [".", 2, 18, 12, 1],
      ['"', 1, 1, 9, 7], ['"', 2, 14, 11, 4], ['"', 17, 14, 11, 4],
      ["L", 1, 12, 13, 1], ["L", 16, 12, 13, 1],
      ["#", 3, 2, 3, 1], ["#", 7, 4, 1, 3], ["#", 10, 1, 1, 7], ["T", 5, 15, 2, 1], ["T", 22, 15, 1, 2]
    ],
    b: [["center", 12, 4], ["gym", 20, 3]],
    e: [
      { k: "sign", x: 17, y: 8, say: ["Arène du Pic — Gardienne : Neva. Le froid ralentit même les pensées."] },
      { k: "npc", x: 27, y: 7, d: "down", look: "climber", turn: true, say: ["Au sommet, à l'ouest, un blizzard ne s'arrête jamais.", "Les anciens disent qu'un Titan y dort."] },
      { k: "trainer", id: "pic-1", x: 16, y: 13, d: "right", look: "climber", cls: "Alpiniste", name: "Edmond", n: 3, say: "Encordé ou pas, je ne recule pas !", lose: "Je redescends en rappel." },
      { k: "trainer", id: "pic-2", x: 11, y: 8, d: "down", look: "climber", cls: "Skieuse", name: "Flocon", n: 3, say: "Schuss ! Droit sur toi !", lose: "Gamelle…" },
      { k: "trainer", id: "pic-3", x: 28, y: 13, d: "left", look: "old", cls: "Ermite", name: "Sage Givre", n: 4, say: "Cela fait 40 ans que personne n'est passé ici.", lose: "Tu as la sagesse du froid." },
      { k: "legend", id: "cryotitan", x: 4, y: 4 },
      { k: "item", id: "pic-restes", x: 28, y: 18, item: "restes", n: 1 },
      { k: "item", id: "pic-elixir", x: 1, y: 18, item: "elixir", n: 2 }
    ]
  },
  {
    id: "datacentre", name: "Datacentre Hanté", theme: "datacentre", zone: "datacentre", grid: [2, 1],
    exits: { W: "pic", E: "plateau" },
    gates: { E: { need: 8, say: ["PARE-FEU ACTIF — Accès au Plateau du Conseil refusé.", "Il faut les 8 badges des Gardiens."] } },
    paint: [
      [".", 0, 9, 30, 2], [".", 5, 8], [".", 13, 11, 1, 8], [".", 17, 11, 1, 1], [".", 2, 18, 12, 1],
      ["T", 2, 12, 10, 1], ["T", 2, 14, 10, 1], ["T", 2, 16, 10, 1], ['"', 2, 13, 10, 1], ['"', 2, 15, 10, 1], ['"', 2, 17, 10, 1],
      ["T", 17, 12, 11, 1], ["T", 17, 17, 11, 1], ['"', 17, 13, 10, 4], [".", 27, 13, 1, 4], ["T", 28, 12, 1, 6],
      ['"', 24, 1, 5, 7], ["x", 10, 2], ["x", 12, 2], ["x", 14, 2]
    ],
    b: [["center", 3, 4], ["gym", 16, 4]],
    e: [
      { k: "sign", x: 15, y: 8, say: ["Arène du Datacentre — Gardienne : Spectra. Les serveurs murmurent."] },
      { k: "sign", x: 18, y: 11, say: ["Salle des serveurs — Le serveur zéro bat comme un cœur…"] },
      { k: "npc", x: 9, y: 7, d: "down", look: "hacker", turn: true, say: ["Le Chrome ne touche pas les Glitch, et le Glitch ne touche pas le Chrome.", "Contre Spectra, prends de l'Impact… non, attends, ça non plus. Du Glitch, alors !"] },
      { k: "trainer", id: "datacentre-1", x: 14, y: 13, d: "left", look: "hacker", cls: "Hackeuse", name: "Zéro", n: 3, say: "Tu es entré dans mon réseau. Mauvaise idée.", lose: "Connexion perdue…" },
      { k: "trainer", id: "datacentre-2", x: 23, y: 8, d: "down", look: "old", cls: "Exorciste", name: "Père Kernel", n: 3, say: "Un esprit habite tes créatures. Je vais le chasser !", lose: "L'esprit est trop fort." },
      { k: "trainer", id: "datacentre-3", x: 26, y: 8, d: "down", look: "hacker", cls: "Netrunner", name: "Vesper", n: 4, say: "Je cours le Net depuis avant ta naissance.", lose: "Flatline…" },
      { k: "legend", id: "titanalpha", x: 27, y: 15 },
      { k: "item", id: "datacentre-potionmax", x: 9, y: 1, item: "potionmax", n: 2 },
      { k: "item", id: "datacentre-ceinture", x: 1, y: 18, item: "ceinture", n: 1 },
      { k: "item", id: "datacentre-lunettes", x: 28, y: 1, item: "lunettes", n: 1 }
    ]
  },
  {
    id: "plateau", name: "Plateau du Conseil", theme: "plateau", grid: [3, 1],
    exits: { W: "datacentre", N: "coeur" },
    gates: { N: { need: "champion", say: ["Le passage vers le cœur du réseau ne s'ouvre qu'au Champion des Titans."] } },
    paint: [
      [".", 0, 9, 24, 2], [".", 14, 0, 2, 9], [".", 7, 8], [".", 21, 8],
      ["*", 12, 3], ["*", 12, 6], ["*", 17, 12], ["*", 12, 12], ["f", 2, 13, 8, 1], ["f", 2, 16, 8, 1], ["f", 18, 14, 9, 1],
      ["~", 3, 14, 6, 2], ["=", 18, 16, 9, 1]
    ],
    b: [["center", 5, 4], ["ligue", 17, 2]],
    e: [
      { k: "sign", x: 13, y: 11, say: ["Plateau du Conseil — Seuls les porteurs des 8 badges montent jusqu'ici."] },
      { k: "npc", x: 23, y: 11, d: "left", look: "guard", say: ["Le Conseil, c'est 5 combats d'affilée, sans passer par le Centre de soin.", "Fais le plein de potions avant d'entrer !"] },
      { k: "npc", x: 4, y: 11, d: "right", look: "old", say: ["Il paraît qu'au nord, derrière le Plateau, il existe un endroit où le réseau lui-même est vivant."] },
      { k: "item", id: "plateau-moduletitan", x: 27, y: 18, item: "moduletitan", n: 1 }
    ]
  },
  {
    id: "coeur", name: "Cœur du réseau", theme: "coeur", grid: [3, 0],
    exits: { S: "plateau" },
    paint: [
      [".", 14, 9, 2, 11], [".", 9, 2, 12, 7],
      ["T", 8, 2, 1, 7], ["T", 21, 2, 1, 7], ["*", 10, 3], ["*", 19, 3], ["*", 10, 7], ["*", 19, 7],
      ["~", 2, 12, 9, 6], ["~", 19, 12, 9, 6]
    ],
    b: [],
    e: [
      { k: "sign", x: 13, y: 12, say: ["▓▒░ CŒUR DU RÉSEAU ░▒▓", "Tout ce qui a été créé ici finit par revenir ici."] },
      { k: "legend", id: "titanomega", x: 14, y: 4 },
      { k: "item", id: "coeur-moduletitan", x: 20, y: 8, item: "moduletitan", n: 2 }
    ]
  }
];

/* =========================================================
   INTÉRIEURS (gabarits)
========================================================= */

const ROOMS = {
  center: {
    rows: [
      "WWWWWWWWWWW",
      "Wx__n_s__pW",
      "W_ccccccc_W",
      "W_________W",
      "Wk_______kW",
      "W_________W",
      "W_________W",
      "WWWWWmWWWWW"
    ],
    entry: [5, 6]
  },
  gym: {
    rows: [
      "WWWWWWWWWWW",
      "WS_______SW",
      "W_________W",
      "W__S___S__W",
      "W_________W",
      "W_________W",
      "WSS_____SSW",
      "W_________W",
      "W_________W",
      "W__S___S__W",
      "W_________W",
      "WS_______SW",
      "W_________W",
      "WWWWWmWWWWW"
    ],
    entry: [5, 12]
  },
  house: {
    rows: [
      "WWWWWWWW",
      "Wkk_p_xW",
      "W______W",
      "W_kk___W",
      "W______W",
      "W______W",
      "WWmWWWWW"
    ],
    entry: [2, 5]
  },
  lab: {
    rows: [
      "WWWWWWWWWWW",
      "Wxx_____xxW",
      "W_________W",
      "W_________W",
      "W__kkkkk__W",
      "W_________W",
      "Wpk_____kpW",
      "W_________W",
      "WWWWWmWWWWW"
    ],
    entry: [5, 7]
  },
  ligue: {
    rows: [
      "WWWWWWWWWWW",
      "WS___d___SW",
      "W_________W",
      "W_________W",
      "WS_______SW",
      "W_________W",
      "W_________W",
      "W_________W",
      "WWWWWmWWWWW"
    ],
    entry: [5, 7]
  }
};

const GYM_TRAINERS = [
  ["Rôdeur", "Rôdeuse"], ["Nageur", "Nageuse"], ["Jardinier", "Jardinière"], ["Électro", "Électra"],
  ["Ranger", "Rangeuse"], ["Fondeur", "Fondeuse"], ["Patineur", "Patineuse"], ["Médium", "Médium"]
];
const GYM_NAMES = [["Tag", "Néna"], ["Flot", "Ondine"], ["Lierre", "Rose"], ["Ion", "Lux"], ["Silex", "Dune"], ["Magma", "Braise"], ["Givre", "Neige"], ["Bug", "Echo"]];

const HOUSE_TALKS = {
  maison: { look: "mom", heal: true, say: ["Maman : Te voilà ! Repose-toi un peu, et tes créatures aussi."] },
  voisin: { look: "old", say: ["Avant, Néo-Bourg n'était qu'un dépôt de pièces détachées.", "Puis un jour, les machines se sont mises à rêver."], gift: { id: "voisin-gift", item: "potion", n: 5, say: "Prends ces 5 Potions, ça te servira plus qu'à moi." } }
};

/* =========================================================
   CONSTRUCTION
========================================================= */

const grid = (w, h, fill) => Array.from({ length: h }, () => Array(w).fill(fill));

function openExit(tiles, edge) {
  const w = tiles[0].length;
  const h = tiles.length;
  const cells = edge === "E" ? [[w - 1, 9], [w - 1, 10]] : edge === "W" ? [[0, 9], [0, 10]] : edge === "N" ? [[14, 0], [15, 0]] : [[14, h - 1], [15, h - 1]];
  for (const [x, y] of cells) tiles[y][x] = ".";
  return cells;
}

function buildRoom(id, kind, outside, extra = {}) {
  const room = ROOMS[kind];
  const tiles = room.rows.map((r) => r.split(""));
  return {
    id, kind, name: extra.name, theme: extra.theme || `room-${kind}`, interior: true,
    w: tiles[0].length, h: tiles.length, tiles, exits: {}, buildings: [], ents: extra.ents || [],
    entry: room.entry, outside, zone: extra.zone || null, type: extra.type || null, home: extra.home || null
  };
}

function buildWorld() {
  const maps = {};
  OUTDOOR.forEach((def) => {
    const tiles = grid(OUT_W, OUT_H, ",");
    for (let x = 0; x < OUT_W; x++) { tiles[0][x] = "T"; tiles[OUT_H - 1][x] = "T"; }
    for (let y = 0; y < OUT_H; y++) { tiles[y][0] = "T"; tiles[y][OUT_W - 1] = "T"; }
    const ents = [];
    for (const edge of Object.keys(def.exits)) {
      const cells = openExit(tiles, edge);
      const gate = def.gates?.[edge];
      if (gate) cells.forEach(([x, y], i) => ents.push({ k: "gate", id: `${def.id}-gate-${edge}${i}`, x, y, need: gate.need, say: gate.say, edge }));
    }
    for (const [ch, x, y, w = 1, h = 1] of def.paint) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (tiles[j]?.[i] !== undefined) tiles[j][i] = ch;
    }
    const map = {
      id: def.id, name: def.name, theme: def.theme, zone: def.zone || null, grid: def.grid, interior: false,
      w: OUT_W, h: OUT_H, tiles, exits: { ...def.exits }, buildings: [], ents
    };
    maps[def.id] = map;

    let houses = 0;
    def.b.forEach(([kind, bx, by, opt = {}]) => {
      const spec = BUILDINGS[kind];
      for (let j = by; j < by + spec.h; j++) for (let i = bx; i < bx + spec.w; i++) tiles[j][i] = "B";
      const door = [bx + spec.door, by + spec.h - 1];
      tiles[door[1]][door[0]] = "D";
      const roomId = kind === "house" ? `${def.id}:${opt.id || `house${houses++}`}` : `${def.id}:${kind}`;
      const outside = { map: def.id, x: door[0], y: door[1] + 1 };
      map.buildings.push({ kind, x: bx, y: by, w: spec.w, h: spec.h, door, to: roomId, opt });
      maps[roomId] = buildRoom(roomId, kind, outside, roomExtras(def, kind, opt, roomId));
    });

    def.e.forEach((e) => ents.push({ ...e, id: e.id || `${def.id}-${e.k}-${e.x}-${e.y}` }));
  });
  return maps;
}

function roomExtras(def, kind, opt, roomId) {
  const zi = ZONES.findIndex((z) => z.id === def.zone);
  if (kind === "center") {
    return {
      name: `Centre de soin — ${def.name}`, home: def.id,
      ents: [
        { k: "nurse", id: `${roomId}-nurse`, x: 4, y: 1, d: "down", look: "nurse" },
        { k: "clerk", id: `${roomId}-clerk`, x: 6, y: 1, d: "down", look: "clerk" },
        { k: "pc", id: `${roomId}-pc`, x: 1, y: 1 },
        { k: "npc", id: `${roomId}-npc`, x: 8, y: 5, d: "left", look: "old", turn: true, say: centerTip(def) }
      ]
    };
  }
  if (kind === "gym") {
    const L = LEADERS[zi];
    const names = GYM_NAMES[zi];
    const cls = GYM_TRAINERS[zi];
    return {
      name: `Arène — ${L.title}`, zone: def.zone, type: L.type,
      ents: [
        { k: "leader", id: `${roomId}-leader`, x: 5, y: 1, d: "down", leader: zi },
        { k: "trainer", id: `${def.id}-gym-1`, x: 8, y: 4, d: "left", range: 5, look: "gym", gym: zi, cls: cls[1], name: names[1], n: 2, say: `Tu veux voir ${L.name} ? Il faudra d'abord me battre !`, lose: `${L.name} est bien plus fort que moi…` },
        { k: "trainer", id: `${def.id}-gym-2`, x: 2, y: 8, d: "right", range: 5, look: "gym", gym: zi, cls: cls[0], name: names[0], n: 2, say: "Halte ! L'Arène se mérite.", lose: "Passe. Et bonne chance." },
        { k: "npc", id: `${roomId}-guide`, x: 7, y: 12, d: "left", look: "guard", say: gymTip(L) }
      ]
    };
  }
  if (kind === "lab") {
    return {
      name: "Labo de la Prof. Ada",
      ents: [
        { k: "prof", id: `${roomId}-prof`, x: 5, y: 2, d: "down", look: "prof" },
        { k: "starter", id: `${roomId}-s0`, x: 4, y: 4, species: "braisinet" },
        { k: "starter", id: `${roomId}-s1`, x: 5, y: 4, species: "aquabit" },
        { k: "starter", id: `${roomId}-s2`, x: 6, y: 4, species: "pousseron" },
        { k: "npc", id: `${roomId}-aide`, x: 8, y: 7, d: "left", look: "science", say: ["La Prof. Ada étudie les machines vivantes depuis des années.", "Plasma bat Bio, Bio bat Hydro, Hydro bat Plasma. C'est la base !"] }
      ]
    };
  }
  if (kind === "ligue") {
    return {
      name: "Conseil des Titans",
      ents: [
        { k: "council", id: `${roomId}-door`, x: 5, y: 2, d: "down", look: "guard" },
        { k: "nurse", id: `${roomId}-nurse`, x: 2, y: 3, d: "down", look: "nurse" },
        { k: "clerk", id: `${roomId}-clerk`, x: 8, y: 3, d: "down", look: "clerk" }
      ]
    };
  }
  // maison
  const talk = HOUSE_TALKS[opt.id] || { look: opt.look || "old", say: opt.say || ["Bonjour !"], gift: opt.gift };
  return {
    name: opt.name || "Maison",
    ents: [{ k: talk.heal ? "mom" : "npc", id: `${roomId}-npc`, x: 4, y: 2, d: "down", look: talk.look, say: talk.say, gift: talk.gift, turn: !talk.heal }]
  };
}

function centerTip(def) {
  const tips = {
    ville: ["Le PC, là-bas, donne accès à ton box.", "Les créatures capturées quand ton équipe est pleine y sont envoyées."],
    ruelles: ["Si toute ton équipe est K.O., tu te réveilles au dernier Centre de soin où tu es passé."],
    egouts: ["Les dresseurs te repèrent s'ils te voient passer devant eux. Contourne-les… ou pas !"],
    serres: ["Tu peux reparler à un dresseur déjà battu : il acceptera une revanche, avec une autre équipe."],
    centrale: ["Depuis le menu, tu peux prendre le taxi volant vers n'importe quel Centre déjà visité."],
    desert: ["Un objet tenu peut tout changer. Les Restes, par exemple, soignent un peu à chaque tour."],
    fonderie: ["Les Titans légendaires n'apparaissent qu'à certains endroits, après certains badges."],
    pic: ["Il paraît que les Modules Titan sont les seuls capables de retenir un Titan."],
    datacentre: ["Après ce Datacentre, c'est le Plateau du Conseil. Prépare une équipe variée !"],
    plateau: ["Le Conseil enchaîne 5 combats. Le dernier, c'est le Champion Axel."]
  };
  return tips[def.id] || ["Bienvenue au Centre de soin !"];
}

function gymTip(L) {
  return [`Salut, futur champion ! ${L.name} utilise surtout des créatures de type ${L.type === "seisme" ? "Séisme" : L.type.charAt(0).toUpperCase() + L.type.slice(1)}.`, "Regarde le Titadex pour connaître leurs faiblesses !"];
}

export const WORLD = buildWorld();
export const OUTDOOR_IDS = OUTDOOR.map((d) => d.id);
export const mapById = (id) => WORLD[id];

/* =========================================================
   RÈGLES DE DÉPLACEMENT
========================================================= */

export const tileAt = (map, x, y) => map.tiles[y]?.[x];

export function gateOpen(hunt, need) {
  if (need === "team") return hunt.team.length > 0 || hunt.box.length > 0;
  if (need === "champion") return hunt.champion;
  return hunt.badges >= need;
}

// L'entité est-elle présente sur la carte (objet pas encore ramassé, Titan pas encore capturé…) ?
export function entityVisible(hunt, e) {
  if (e.k === "item") return !hunt.got.includes(e.id);
  if (e.k === "gate") return !gateOpen(hunt, e.need);
  if (e.k === "legend") { const def = LEGENDS.find((l) => l.id === e.id); return !!def && legendOpen(hunt, def); }
  if (e.k === "starter") return !hunt.team.length && !hunt.box.length;
  return true;
}

export function entityAt(map, hunt, x, y, except = null) {
  return map.ents.find((e) => e !== except && e.x === x && e.y === y && entityVisible(hunt, e)) || null;
}

// La tuile (x, y) laisse-t-elle passer quelqu'un qui arrive dans la direction dir ? (sans regarder les entités)
export function tileWalkable(map, x, y, dir) {
  const t = tileAt(map, x, y);
  if (t === undefined || !WALKABLE.has(t)) return false;
  if (t === "L" && dir !== "down") return false;
  if (t === "D" && dir !== "up") return false;
  return true;
}

// Peut-on entrer sur la case (x, y) en allant dans la direction dir ?
export const canStep = (map, hunt, x, y, dir) => tileWalkable(map, x, y, dir) && !entityAt(map, hunt, x, y);

// Sortie par le bord : renvoie { map, x, y } ou null.
export function edgeExit(map, x, y, dir) {
  const edge = Object.keys(EDGE).find((k) => EDGE[k] === dir);
  const to = map.exits[edge];
  if (!to) return null;
  const [dx, dy] = DIRS[dir];
  const nx = x + dx;
  const ny = y + dy;
  if (nx >= 0 && ny >= 0 && nx < map.w && ny < map.h) return null;
  const target = WORLD[to];
  if (!target) return null;
  const pos = OPPOSITE[edge] === "W" ? { x: 0, y } : OPPOSITE[edge] === "E" ? { x: target.w - 1, y } : OPPOSITE[edge] === "N" ? { x, y: 0 } : { x, y: target.h - 1 };
  return { map: to, ...pos };
}

// Un dresseur pas encore battu voit-il le joueur ? Renvoie la distance, ou 0.
export function trainerSees(map, hunt, tr, px, py) {
  if (tr.k !== "trainer" || hunt.beat.includes(tr.id)) return 0;
  const [dx, dy] = DIRS[tr.d];
  const range = tr.range || 4;
  for (let i = 1; i <= range; i++) {
    const x = tr.x + dx * i;
    const y = tr.y + dy * i;
    if (x === px && y === py) return i;
    const t = tileAt(map, x, y);
    if (t === undefined || !WALKABLE.has(t) || entityAt(map, hunt, x, y)) return 0;
  }
  return 0;
}

export const facingDir = (fromX, fromY, toX, toY) => (toX > fromX ? "right" : toX < fromX ? "left" : toY > fromY ? "down" : "up");

/* =========================================================
   DRESSEURS : équipes fixes (toujours les mêmes pour un même dresseur)
========================================================= */

export function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(rng, entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [id, w] of entries) { r -= w; if (r < 0) return id; }
  return entries[0][0];
}

export function trainerTeam(map, tr, rng = seeded(tr.id)) {
  const out = [];
  if (tr.mons) return tr.mons.map(([id, lv]) => createMon(id, lv, rng));   // équipe écrite à la main
  if (tr.gym !== undefined) {
    const L = LEADERS[tr.gym];
    const zone = ZONES[tr.gym];
    // Formes de base du type du Gardien (elles évoluent selon le niveau), sans les starters ni les Titans.
    const evolved = new Set(Object.values(SPECIES).filter((s) => s.evo).map((s) => s.evo[1]));
    const pool = Object.values(SPECIES).filter((s) => !s.fusion && s.types.includes(L.type) && !evolved.has(s.id) && !STARTERS.includes(s.id) && s.shape !== "titan" && s.rate > 3).map((s) => [s.id, 1]);
    const entries = pool.length ? pool : zone.wild;
    const lv = Math.max(3, L.team[0][1] - 2);
    for (let i = 0; i < tr.n; i++) out.push(createMon(wildSpecies(weightedPick(rng, entries), lv + i), lv + i, rng));
    return out;
  }
  const zone = ZONES.find((z) => z.id === map.zone);
  for (let i = 0; i < tr.n; i++) {
    // Niveaux dans la moyenne de la zone (le dernier est un peu plus fort) : battables sans trop farmer.
    const lv = zone.lv[0] + Math.floor((zone.lv[1] - zone.lv[0]) * 0.3) + Math.floor(rng() * 2) + (i === tr.n - 1 && i > 0 ? 1 : 0);
    out.push(createMon(wildSpecies(weightedPick(rng, zone.wild), lv), lv, rng));
  }
  return out;
}

export const trainerReward = (team) => Math.round(Math.max(...team.map((m) => m.lv)) * team.length * 27);

/* =========================================================
   POSITION DE DÉPART ET SAUVEGARDE
========================================================= */

// Juste devant la porte du Centre de soin d'une carte extérieure.
export function centerDoorSpot(mapId) {
  const map = WORLD[mapId];
  const c = map?.buildings.find((b) => b.kind === "center");
  if (!c) return null;
  return { m: mapId, x: c.door[0], y: c.door[1] + 1, d: "down" };
}

// Devant l'infirmière (après une défaite).
export function nurseSpot(mapId) {
  if (WORLD[`${mapId}:center`]) return { m: `${mapId}:center`, x: 4, y: 3, d: "up" };
  return { m: "ville:maison", x: 4, y: 3, d: "up" };
}

export function startSpot(hunt) {
  if (!hunt.team.length && !hunt.box.length) return { m: "ville:maison", x: 2, y: 4, d: "up" };
  const zone = ZONES[Math.min(hunt.badges, ZONES.length - 1)];
  const id = hunt.badges >= LEADERS.length ? "plateau" : zone.id;
  return centerDoorSpot(id) || { m: "ville", x: 4, y: 9, d: "down" };
}

// Vérifie la position sauvegardée (carte qui existe, case praticable).
export function validSpot(hunt, w) {
  if (!w || !WORLD[w.m]) return startSpot(hunt);
  const map = WORLD[w.m];
  const t = tileAt(map, w.x, w.y);
  if (t === undefined || !WALKABLE.has(t) || t === "D" || entityAt(map, hunt, w.x, w.y)) return startSpot(hunt);
  return { m: w.m, x: w.x, y: w.y, d: DIRS[w.d] ? w.d : "down" };
}

// Cartes où l'on peut prendre le taxi volant (Centre de soin déjà visité).
export const flySpots = (hunt) => OUTDOOR_IDS.filter((id) => hunt.vis.includes(id) && centerDoorSpot(id));
