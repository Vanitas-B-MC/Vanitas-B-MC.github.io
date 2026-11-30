// js/gwent-data.js — « Duel Néon » (jeu de cartes façon Gwent) : cartes, adversaires, cartes à gagner dans l'arcade.
//
// Rangées : 0 = Mêlée, 1 = Distance, 2 = Hack. row "agile" = Mêlée ou Distance au choix.
// Capacités (ab) :
//   spy     : se joue chez l'adversaire (sa force compte pour lui), et tu pioches 2 cartes
//   medic   : ramène une unité de ta défausse sur le plateau        muster : appelle du deck les cartes du même groupe
//   bond    : force × nombre de copies dans la rangée               morale : +1 aux autres unités de la rangée
//   horn    : double la force des autres unités de sa rangée        draw   : pioche 1 carte
//   gamble  : force tirée au hasard entre 0 et 12 en arrivant
// Spéciales (special) : weather (rangée réduite à 1), clear, horn (au choix d'une rangée), scorch (détruit la/les
//   unité(s) la/les plus forte(s) hors héros), decoy (reprend une de tes unités en main).
// Héros (hero) : insensibles à tous les effets.

export const ROWS = [
  { id: 0, name: "Mêlée", icon: "⚔" },
  { id: 1, name: "Distance", icon: "➹" },
  { id: 2, name: "Hack", icon: "⌁" }
];

const U = (id, name, row, str, extra = {}) => ({ id, name, row, str, kind: "unit", rarity: 1, ...extra });
const SP = (id, name, special, extra = {}) => ({ id, name, row: null, str: 0, kind: "special", special, rarity: 1, ...extra });

export const CARDS = [
  // ----- unités communes -----
  U("voyou", "Voyou de Watson", 0, 4, { ab: "muster", group: "voyous", text: "Appelle tous les Voyous de ton deck." }),
  U("chien", "Chien cybernétique", 0, 2, { ab: "muster", group: "meute", text: "Appelle toute la meute de ton deck." }),
  U("garde", "Garde du corps", 0, 5, { text: "Solide et fiable." }),
  U("videur", "Videur", 0, 3, { ab: "morale", text: "+1 aux autres unités de sa rangée." }),
  U("motard", "Motard néon", 0, 6, { text: "Fonce dans le tas." }),
  U("infiltre", "Infiltré corpo", 0, 3, { ab: "spy", text: "Espion : se joue chez l'adversaire. Tu pioches 2 cartes." }),
  U("tireur", "Tireur d'élite", 1, 6, { text: "Ne rate jamais deux fois." }),
  U("drone", "Drone Kagemori", 1, 4, { ab: "bond", text: "Lien : force × nombre de Drones dans la rangée." }),
  U("infirmier", "Infirmier de rue", 1, 3, { ab: "medic", text: "Ramène une unité de ta défausse." }),
  U("sniper", "Sniper corpo", 1, 7, { rarity: 2, text: "Tire depuis le toit d'en face." }),
  U("netrunner", "Netrunner débutant", 2, 3, { text: "Apprend vite." }),
  U("script", "Script kiddie", 2, 2, { ab: "muster", group: "scripts", text: "Appelle tous les Script kiddies de ton deck." }),
  U("tourelle", "Tourelle automatique", 2, 5, { ab: "bond", text: "Lien : force × nombre de Tourelles dans la rangée." }),
  U("blinde", "Blindé Militron", 2, 8, { rarity: 2, text: "Une forteresse sur chenilles." }),
  U("fantome", "Hackeuse fantôme", 2, 4, { ab: "spy", text: "Espionne : se joue chez l'adversaire. Tu pioches 2 cartes." }),
  U("nomade", "Nomade des Badlands", "agile", 5, { text: "Agile : Mêlée ou Distance." }),
  U("medecin", "Médecin de guerre", 1, 5, { ab: "medic", rarity: 2, text: "Ramène une unité de ta défausse." }),
  U("dj", "DJ du club", 1, 3, { ab: "horn", rarity: 2, text: "Double la force des autres unités de sa rangée." }),
  // ----- spéciales -----
  SP("smog", "Smog épais", "weather", { wrow: 0, text: "Les unités de Mêlée des deux camps passent à 1." }),
  SP("pluie", "Pluie acide", "weather", { wrow: 1, text: "Les unités à Distance des deux camps passent à 1." }),
  SP("blackout", "Blackout", "weather", { wrow: 2, text: "Les unités de Hack des deux camps passent à 1." }),
  SP("clair", "Ciel dégagé", "clear", { text: "Annule tous les effets de météo." }),
  SP("overclock", "Overclock", "horn", { text: "Double la force d'une de tes rangées." }),
  SP("orbitale", "Frappe orbitale", "scorch", { rarity: 2, text: "Détruit l'unité (ou les unités) la plus forte du plateau, hors héros." }),
  SP("hologramme", "Hologramme", "decoy", { text: "Reprends en main une unité de ton côté (un espion adverse, par exemple)." }),
  // ----- cartes à gagner dans l'arcade -----
  U("jun", "Jun", 0, 6, { hero: true, ab: "horn", rarity: 3, text: "Héros. Double la force des autres unités de sa rangée." }),
  U("brick", "Brick", 0, 10, { hero: true, rarity: 3, text: "Héros. Mercenaire, ne recule jamais." }),
  U("nyx", "Nyx", 2, 9, { hero: true, rarity: 3, text: "Héros. La meilleure netrunneuse de Kabuki." }),
  U("sato", "Dre Sato", 1, 7, { hero: true, ab: "medic", rarity: 3, text: "Héros. Ramène une unité de ta défausse." }),
  U("pixel", "Pixel", 1, 5, { ab: "horn", rarity: 3, text: "Double la force des autres unités de sa rangée (le stream fait le reste)." }),
  U("vasco", "Vasco", "agile", 7, { rarity: 3, text: "Agile. Le dernier taxi à volant de Night City." }),
  U("k7", "K-7", 0, 8, { hero: true, rarity: 3, text: "Héros. Ses mains ne tremblent jamais." }),
  U("chat", "Chat robot", 0, 1, { ab: "morale", rarity: 3, text: "+1 aux autres unités de sa rangée. Ronronne en Wi-Fi." }),
  U("croupier", "Croupier chromé", 0, 4, { ab: "gamble", rarity: 3, text: "Quitte ou double : force au hasard entre 0 et 12." }),
  U("controleur", "Contrôleur du Poste 7", 1, 6, { ab: "morale", rarity: 3, text: "+1 aux autres unités de sa rangée. Papiers, s'il vous plaît." }),
  U("trader", "Trader de Night City", 2, 5, { ab: "draw", rarity: 3, text: "Pioche 1 carte." }),
  U("titan", "Titan sauvage", 2, 12, { hero: true, rarity: 3, text: "Héros. Échappé de la Chasse aux Titans." }),
  U("dieu", "Dieu-Machine", 2, 15, { hero: true, rarity: 3, text: "Héros. Le boss final du Grimoire Néon." }),
  U("archon", "Archon de cristal", 0, 12, { hero: true, rarity: 3, text: "Héros. Taillé comme une boule de billard." }),
  U("seraphine", "Directrice Séraphine", 1, 11, { hero: true, rarity: 3, text: "Héros. Elle a le parcours de golf de la tour." }),
  U("survivant", "Survivant de l'Arène", 0, 10, { hero: true, rarity: 3, text: "Héros. Dix minutes dans l'Arène, et toujours debout." }),
  U("ame", "Âme du Donjon", 1, 10, { hero: true, rarity: 3, text: "Héros. Remontée des profondeurs du Donjon." }),
  U("grimpeuse", "La Grimpeuse", "agile", 9, { hero: true, rarity: 3, text: "Héros. Agile. Elle a planté son drapeau au sommet de la tour Kagemori." }),
  U("purgeur", "Le Purgeur", 0, 11, { hero: true, rarity: 3, text: "Héros. Il a nettoyé la tour Kagemori, étage par étage, au fusil à pompe." }),
  U("pilote", "La Pilote de nuit", 1, 8, { hero: true, ab: "draw", rarity: 3, text: "Héros. Pioche 1 carte. Elle a traversé les 5 quartiers avant la fin du chrono." }),
  U("mere", "La Drone-mère", 2, 13, { hero: true, rarity: 3, text: "Héros. Elle régnait sur les Profondeurs, jusqu'à ce que tu la fasses tomber." }),
  U("ronin", "Le Ronin", "agile", 10, { hero: true, rarity: 3, text: "Héros. Agile. Cinq étages, un katana, aucun témoin." }),
  U("reine", "La Reine de l'Essaim", 2, 12, { hero: true, ab: "draw", rarity: 3, text: "Héros. Pioche 1 carte. Elle a vidé le ciel de Kagemori de ses balles." }),
  U("colosse", "Le Colosse", 0, 13, { hero: true, rarity: 3, text: "Héros. Le garde du corps de la tour, mis K.O. en deux rounds." }),
  U("ingenieure", "L'Ingénieure en chef", 2, 9, { hero: true, ab: "horn", rarity: 3, text: "Héros. Double la force des autres unités de sa rangée. Cent implants livrés, pas un de moins." }),
  U("tireuse", "La Tireuse", 1, 11, { hero: true, rarity: 3, text: "Héros. Huit contrats, huit fléchettes, aucun civil touché." }),
  U("noyau", "Le Noyau", 2, 13, { hero: true, rarity: 3, text: "Héros. Il dormait au fond du Puits. Tu l'as éteint." })
];
export const CARD_IDS = CARDS.map((c) => c.id);
export const cardById = (id) => CARDS.find((c) => c.id === id);

// Cartes gagnées en jouant aux autres jeux de l'arcade (condition lue dans la sauvegarde commune).
export const UNLOCKS = [
  { id: "jun", how: "Terminer l'histoire du Dernier Verre", test: (d) => d.bar?.storyDone },
  { id: "brick", how: "Lien fort avec Brick au Dernier Verre", test: (d) => (d.bar?.aff?.brick || 0) >= 4 },
  { id: "nyx", how: "Lien fort avec Nyx au Dernier Verre", test: (d) => (d.bar?.aff?.nyx || 0) >= 4 },
  { id: "sato", how: "Lien fort avec la Dre Sato au Dernier Verre", test: (d) => (d.bar?.aff?.sato || 0) >= 4 },
  { id: "pixel", how: "Lien fort avec Pixel au Dernier Verre", test: (d) => (d.bar?.aff?.pixel || 0) >= 4 },
  { id: "vasco", how: "Lien fort avec Vasco au Dernier Verre", test: (d) => (d.bar?.aff?.vasco || 0) >= 4 },
  { id: "k7", how: "Lien fort avec K-7 au Dernier Verre", test: (d) => (d.bar?.aff?.k7 || 0) >= 4 },
  { id: "chat", how: "Installer le chat robot au Dernier Verre", test: (d) => d.bar?.upgrades?.includes("cat") },
  { id: "croupier", how: "Gagner une partie de Main Chromée", test: (d) => (d.poker?.stats?.wins || 0) >= 1 },
  { id: "controleur", how: "Tenir 7 jours au Poste-frontière 7", test: (d) => (d.checkpoint?.stats?.days || 0) >= 7 },
  { id: "trader", how: "Faire 10 ordres en bénéfice total à la Bourse", test: (d) => (d.market?.stats?.trades || 0) >= 10 && (d.market?.stats?.realized || 0) > 0 },
  { id: "titan", how: "Obtenir 4 badges dans Chasse aux Titans", test: (d) => (d.hunt?.badges || 0) >= 4 },
  { id: "dieu", how: "Gagner une partie de Grimoire Néon", test: (d) => (d.deck?.stats?.wins || 0) >= 1 },
  { id: "archon", how: "Battre l'IA difficile au Billard néon", test: (d) => (d.billiard?.wins?.hard || 0) >= 1 },
  { id: "seraphine", how: "Finir le Mini-golf néon au par ou mieux", test: (d) => (d.golf?.best || 99) <= 27 },
  { id: "survivant", how: "Survivre 10 minutes dans Survivor Arena", test: (d) => (d.bestSurvivor || 0) >= 600 },
  { id: "ame", how: "Atteindre l'étage 10 du Donjon", test: (d) => (d.bestDungeon || 0) >= 10 },
  { id: "grimpeuse", how: "Atteindre le sommet dans Ascension (chapitre 3)", test: (d) => !!d.climb?.ch?.sommet?.done },
  { id: "purgeur", how: "Terminer le dernier niveau de Purge Néon", test: (d) => !!d.doom?.finished },
  { id: "pilote", how: "Franchir la ligne d'arrivée de Néon Drive", test: (d) => (d.drive?.finishes || 0) >= 1 },
  { id: "mere", how: "Vaincre la Drone-mère dans Profondeurs", test: (d) => (d.survival?.bossKills || 0) >= 1 },
  { id: "ronin", how: "Terminer le dernier étage de Ronin Néon", test: (d) => (d.ronin?.finished || 0) >= 1 },
  { id: "reine", how: "Vaincre la Reine de l'Essaim (partie complète d'Essaim)", test: (d) => (d.shmup?.clears || 0) >= 1 },
  { id: "colosse", how: "Terminer le mode arcade de Mode Combat", test: (d) => (d.fight?.arcade || 0) >= 1 },
  { id: "ingenieure", how: "Livrer 100 implants neuraux dans Usine Néon", test: (d) => (d.factory?.wins || 0) >= 1 },
  { id: "tireuse", how: "Remplir le dernier contrat de Lunette", test: (d) => !!d.sniper?.done?.[7] },
  { id: "noyau", how: "Détruire le Noyau au fond du Puits", test: (d) => (d.rogue?.wins || 0) >= 1 }
];

// Collection de départ (et deck de départ).
export const STARTER = [
  "voyou", "voyou", "voyou", "drone", "drone", "drone", "garde", "garde", "videur", "videur", "tireur", "tireur",
  "netrunner", "netrunner", "script", "script", "script", "nomade", "nomade", "infirmier", "infiltre", "blinde",
  "smog", "pluie", "clair", "overclock", "hologramme"
];

// Cartes qu'on peut trouver dans un paquet (2 ●, 3 cartes) ou gagner contre un adversaire.
export const POOL = CARDS.filter((c) => c.rarity < 3).map((c) => c.id);

// Adversaires, du plus facile au boss.
export const OPPONENTS = [
  { id: "pixel", name: "Pixel", title: "Stream chaotique", color: "#ff5fae",
    deck: ["script", "script", "script", "chien", "chien", "chien", "videur", "videur", "netrunner", "netrunner", "drone", "drone", "garde", "nomade", "infiltre", "tireur", "garde", "dj", "pluie", "clair", "overclock", "pixel"] },
  { id: "vasco", name: "Vasco", title: "Les routiers de la nuit", color: "#fcee0a",
    deck: ["nomade", "nomade", "nomade", "motard", "motard", "garde", "garde", "videur", "tireur", "tireur", "drone", "drone", "drone", "infirmier", "netrunner", "netrunner", "blinde", "smog", "clair", "overclock", "hologramme", "vasco"] },
  { id: "nyx", name: "Nyx", title: "Réseau fantôme", color: "#b77dff",
    deck: ["fantome", "fantome", "script", "script", "script", "tourelle", "tourelle", "tourelle", "netrunner", "netrunner", "blinde", "drone", "drone", "drone", "garde", "tireur", "infirmier", "blackout", "smog", "clair", "overclock", "nyx"] },
  { id: "sato", name: "Dre Sato", title: "Clinique de Kabuki", color: "#5dffb0",
    deck: ["infirmier", "infirmier", "medecin", "medecin", "garde", "garde", "garde", "tireur", "tireur", "sniper", "sniper", "videur", "videur", "nomade", "nomade", "netrunner", "blinde", "pluie", "clair", "hologramme", "orbitale", "sato", "k7"] },
  { id: "brick", name: "Brick", title: "Mercenaires de Watson", color: "#ff9a3c",
    deck: ["voyou", "voyou", "voyou", "motard", "motard", "motard", "garde", "garde", "chien", "chien", "chien", "sniper", "sniper", "blinde", "blinde", "tourelle", "tourelle", "infiltre", "smog", "orbitale", "orbitale", "overclock", "brick"] },
  { id: "jun", name: "Jun", title: "La patronne du Dernier Verre", color: "#ff2a6d",
    deck: ["sniper", "sniper", "blinde", "blinde", "tourelle", "tourelle", "tourelle", "medecin", "medecin", "fantome", "infiltre", "motard", "motard", "garde", "garde", "dj", "nomade", "orbitale", "clair", "overclock", "blackout", "jun", "brick", "nyx", "seraphine"] }
];
