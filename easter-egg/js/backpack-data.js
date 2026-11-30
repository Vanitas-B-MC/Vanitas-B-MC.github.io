// js/backpack-data.js — contenu de « Sac de Contrebande » (autobattler d'inventaire façon Backpack Battles).
//
// Chaque objet :
//   id, name, icon, rarity (1 commun · 2 rare · 3 épique · 4 légendaire · 5 divin), price, shape (lignes de « X »),
//   tags (arme, melee, distance, bouclier, nourriture, potion, gadget, hack, sac…), cls (objet réservé à une classe),
//   text (description), et ses effets :
//     w     : arme { cd (s), dmg [min, max], st (endurance), acc (précision 0-1), crit, life (vol de vie 0-1) }
//     start : gains au début du combat ({ block, chance, overclock, regen, epines, ram, hp, crit, armure… })
//     estart: effets sur l'ennemi au début du combat ({ gel, toxine… })
//     every : effet périodique { cd, self:{…}, enemy:{…}, dmg, heal, ram (coût), st (gain d'endurance) }
//     hit   : sur coup réussi de CETTE arme { self:{…}, enemy:{…}, chance }
//     hurt  : quand on reçoit un coup { chance, self:{…}, enemy:{…}, dmg }
//     low   : une seule fois, quand les PV passent sous pct { pct, self:{…}, heal, cleanse, dmgMul }
//     adj   : bonus aux objets adjacents (qui se touchent par un côté) { melee, distance, arme, nourriture, any : { dmg, acc, speed, st, hit:{…} } }
//     inside: (sacs) bonus aux objets rangés dedans, même format que adj
//     gold  : €$ gagnés à chaque nouvelle boutique
// Statuts : block (absorbe les dégâts), toxine (dégâts toutes les 2 s), brulure (dégâts chaque seconde, -1 par tic),
//   regen (soin toutes les 2 s), overclock (+3 % de vitesse par charge), gel (-3 % de vitesse), chance (précision et critiques),
//   epines (renvoie des dégâts aux attaques au corps à corps), ram (carburant des hacks), armure (dégâts reçus -1 par point).

export const RARITY = {
  1: { name: "Commun", color: "#9aa0b5" },
  2: { name: "Rare", color: "#3fa9ff" },
  3: { name: "Épique", color: "#b45cff" },
  4: { name: "Légendaire", color: "#ffb347" },
  5: { name: "Divin", color: "#ff4fd8" }
};

export const CLASSES = [
  { id: "solo", name: "Solo", icon: "🩸", color: "#ff4f7b", start: "c_berserk",
    text: "Combattant au corps à corps. Plus il est blessé, plus il frappe fort." },
  { id: "techie", name: "Techie", icon: "🔧", color: "#ffd34d", start: "c_etabli",
    text: "Armes à distance, drones et tourelles. Précision et coups critiques." },
  { id: "netrunner", name: "Netrunner", icon: "⌁", color: "#3fe0ff", start: "c_cyberdeck",
    text: "Génère de la RAM et lance des hacks : brûlure, gel, dégâts directs." },
  { id: "nomade", name: "Nomade", icon: "☠", color: "#5dffb0", start: "c_fiole",
    text: "Toxines et régénération : il use l'adversaire sur la durée." }
];
export const classById = (id) => CLASSES.find((c) => c.id === id) || CLASSES[0];

const I = (id, name, icon, rarity, price, shape, tags, text, o = {}) => ({ id, name, icon, rarity, price, shape, tags, text, ...o });

export const ITEMS = [
  /* ---------- Sacs (ils donnent les cases où ranger les objets) ---------- */
  I("b_sacoche", "Sacoche de départ", "👜", 1, 0, ["XXX", "XXX", "XXX"], ["sac"], "Ton premier sac : 9 cases.", { bag: true, noShop: true }),
  I("b_pochette", "Pochette", "👛", 1, 2, ["XX"], ["sac"], "2 cases.", { bag: true }),
  I("b_toile", "Sac en toile", "🛍", 1, 4, ["XX", "XX"], ["sac"], "4 cases.", { bag: true }),
  I("b_dos", "Sac à dos tactique", "🎒", 2, 6, ["XXX", "XXX"], ["sac"], "6 cases.", { bag: true }),
  I("b_long", "Housse longue", "🧳", 2, 5, ["XXXX"], ["sac"], "4 cases en ligne. Armes rangées dedans : +5 % de précision.", { bag: true, inside: { arme: { acc: 0.05 } } }),
  I("b_glaciere", "Glacière", "🧊", 2, 5, ["XX", "XX"], ["sac"], "4 cases. Nourriture rangée dedans : 20 % plus rapide.", { bag: true, inside: { nourriture: { speed: 0.2 } } }),
  I("b_etui", "Étui d'armurier", "💼", 3, 8, ["XXX", "XX."], ["sac"], "5 cases. Armes rangées dedans : +1 dégât.", { bag: true, inside: { arme: { dmg: 1 } } }),
  I("b_contrebande", "Double fond", "🕳", 3, 7, ["X.X", "XXX"], ["sac"], "5 cases. Objets rangés dedans : 10 % plus rapides.", { bag: true, inside: { any: { speed: 0.1 } } }),
  I("b_militaire", "Paquetage militaire", "🪖", 4, 11, ["XXXX", "XXXX"], ["sac"], "8 cases.", { bag: true }),
  I("b_quantique", "Sac quantique", "🌀", 5, 16, ["XXX", "XXX", "XXX"], ["sac"], "9 cases. Objets rangés dedans : 15 % plus rapides.", { bag: true, inside: { any: { speed: 0.15 } } }),

  /* ---------- Armes de corps à corps ---------- */
  I("couteau", "Couteau à cran", "🔪", 1, 3, ["X", "X"], ["arme", "melee"], "Arme rapide de base.", { w: { cd: 1.4, dmg: [2, 4], st: 1, acc: 0.9 } }),
  I("matraque", "Matraque", "🏏", 1, 3, ["X", "X"], ["arme", "melee"], "1 chance sur 3 d'infliger 1 Gel.", { w: { cd: 1.8, dmg: [3, 5], st: 1, acc: 0.9 }, hit: { chance: 1 / 3, enemy: { gel: 1 } } }),
  I("batte", "Batte cloutée", "🪵", 1, 5, ["X", "X", "X"], ["arme", "melee"], "Lourde mais solide.", { w: { cd: 2.2, dmg: [5, 8], st: 2, acc: 0.85 } }),
  I("katana", "Katana", "🗡", 2, 8, ["X", "X", "X"], ["arme", "melee"], "10 % de coups critiques.", { w: { cd: 1.6, dmg: [5, 8], st: 1.5, acc: 0.95, crit: 0.1 } }),
  I("gorille", "Bras de gorille", "🦍", 2, 8, ["XX", "XX"], ["arme", "melee"], "Chaque coup donne 3 Blocage.", { w: { cd: 2, dmg: [6, 9], st: 2, acc: 0.9 }, hit: { self: { block: 3 } } }),
  I("fouet", "Nanofouet", "〰", 2, 8, ["X", "X", "X"], ["arme", "melee"], "Chaque coup inflige 1 Toxine.", { w: { cd: 1.5, dmg: [3, 6], st: 1, acc: 0.9 }, hit: { enemy: { toxine: 1 } } }),
  I("mante", "Lames de mante", "🦗", 3, 12, ["X", "X"], ["arme", "melee"], "Vole 30 % des dégâts infligés.", { w: { cd: 1, dmg: [3, 5], st: 1, acc: 0.9, life: 0.3 } }),
  I("hache", "Hache à plasma", "🪓", 3, 12, ["XX", "XX"], ["arme", "melee"], "Chaque coup inflige 2 Brûlure.", { w: { cd: 2.5, dmg: [10, 14], st: 2.5, acc: 0.85 }, hit: { enemy: { brulure: 2 } } }),
  I("marteau", "Marteau-piqueur", "🔨", 3, 11, ["XXX", ".X.", ".X."], ["arme", "melee"], "Énorme. Chaque coup retire 4 Blocage à l'ennemi.", { w: { cd: 3, dmg: [16, 22], st: 3, acc: 0.85 }, hit: { enemy: { block: -4 } } }),
  I("monokatana", "Monokatana", "⚔", 4, 16, ["X", "X", "X"], ["arme", "melee"], "25 % de coups critiques, vole 15 % des dégâts.", { w: { cd: 1.2, dmg: [7, 10], st: 1.5, acc: 0.95, crit: 0.25, life: 0.15 }, noShop: true }),
  I("lame_affutee", "Lame affûtée", "🔪", 2, 6, ["X", "X"], ["arme", "melee"], "Couteau retravaillé : plus rapide, plus tranchant.", { w: { cd: 1.2, dmg: [4, 6], st: 1, acc: 0.92, crit: 0.05 }, noShop: true }),
  I("batte_elec", "Batte électrique", "⚡", 3, 10, ["X", "X", "X"], ["arme", "melee"], "Chaque coup inflige 2 Gel.", { w: { cd: 2, dmg: [7, 10], st: 2, acc: 0.88 }, hit: { enemy: { gel: 2 } }, noShop: true }),
  I("matraque_elec", "Matraque Tesla", "🔌", 3, 9, ["X", "X"], ["arme", "melee"], "Chaque coup inflige 1 Gel et 2 Brûlure.", { w: { cd: 1.6, dmg: [4, 6], st: 1, acc: 0.92 }, hit: { enemy: { gel: 1, brulure: 2 } }, noShop: true }),
  I("lame_dieu", "Lame du Dieu-Machine", "✴", 5, 22, ["X", "X", "X"], ["arme", "melee"], "Vole 20 % des dégâts, inflige 3 Brûlure, ne rate jamais.", { w: { cd: 1.2, dmg: [8, 12], st: 1, acc: 1, life: 0.2 }, hit: { enemy: { brulure: 3 } } }),

  /* ---------- Armes à distance ---------- */
  I("shuriken", "Shuriken", "✴", 1, 2, ["X"], ["arme", "distance"], "Ne coûte pas d'endurance.", { w: { cd: 1.2, dmg: [1, 3], st: 0, acc: 0.85 } }),
  I("pistolet", "Pistolet 9 mm", "🔫", 1, 4, ["XX"], ["arme", "distance"], "Fiable.", { w: { cd: 1.6, dmg: [2, 5], st: 0.5, acc: 0.85 } }),
  I("pompe", "Fusil à pompe", "💥", 2, 7, ["XXX"], ["arme", "distance"], "Gros dégâts, recharge lente.", { w: { cd: 2.6, dmg: [7, 11], st: 2, acc: 0.8 } }),
  I("arbalete", "Arbalète carbone", "🏹", 2, 7, ["XX", "XX"], ["arme", "distance"], "Chaque coup inflige 1 Toxine.", { w: { cd: 2.4, dmg: [6, 8], st: 1, acc: 0.95 }, hit: { enemy: { toxine: 1 } } }),
  I("smartgun", "Smart gun", "🎯", 3, 11, ["XX"], ["arme", "distance"], "Ne rate jamais.", { w: { cd: 1.3, dmg: [3, 6], st: 1, acc: 1 } }),
  I("lanceflamme", "Lance-flammes", "🔥", 3, 10, ["XX", "XX"], ["arme", "distance"], "Ne rate jamais. Chaque coup inflige 2 Brûlure.", { w: { cd: 2, dmg: [3, 5], st: 1, acc: 1 }, hit: { enemy: { brulure: 2 } } }),
  I("sniper", "Fusil de précision", "🔭", 3, 13, ["XXXX"], ["arme", "distance"], "25 % de coups critiques.", { w: { cd: 3.5, dmg: [15, 20], st: 2, acc: 0.95, crit: 0.25 } }),
  I("railgun", "Railgun", "⚡", 4, 17, ["XXXX"], ["arme", "distance"], "Traverse le Blocage.", { w: { cd: 4, dmg: [25, 35], st: 3, acc: 0.9, pierce: true } }),
  I("pistolet_prec", "Pistolet de précision", "🔫", 2, 8, ["XX"], ["arme", "distance"], "Pistolet avec lunette : précis et critique.", { w: { cd: 1.4, dmg: [3, 6], st: 0.5, acc: 0.97, crit: 0.15 }, noShop: true }),
  I("shuriken_tox", "Shuriken empoisonné", "☣", 2, 6, ["X"], ["arme", "distance"], "Chaque coup inflige 2 Toxine.", { w: { cd: 1.1, dmg: [1, 3], st: 0, acc: 0.88 }, hit: { enemy: { toxine: 2 } }, noShop: true }),

  /* ---------- Défense ---------- */
  I("plaque", "Plaque subdermale", "▪", 1, 3, ["X"], ["bouclier"], "+6 Blocage au début du combat.", { start: { block: 6 } }),
  I("bouclier", "Bouclier anti-émeute", "🛡", 1, 5, ["XX", "XX"], ["bouclier"], "Coup reçu : 1 chance sur 3 de gagner 7 Blocage.", { hurt: { chance: 1 / 3, self: { block: 7 } } }),
  I("gilet", "Gilet pare-balles", "🦺", 2, 6, ["XX", "XX"], ["bouclier"], "+15 Blocage au début du combat.", { start: { block: 15 } }),
  I("casque", "Casque balistique", "⛑", 2, 6, ["X"], ["bouclier"], "+1 Armure (les coups reçus font 1 dégât de moins).", { start: { armure: 1 } }),
  I("epines", "Épines dermiques", "🦔", 2, 5, ["X"], ["bouclier"], "+3 Épines.", { start: { epines: 3 } }),
  I("champ", "Champ de force portable", "🔰", 3, 10, ["X", "X"], ["bouclier", "gadget"], "Toutes les 3 s : +4 Blocage.", { every: { cd: 3, self: { block: 4 } } }),
  I("tesla", "Bobine Tesla", "🌩", 3, 9, ["X"], ["gadget"], "Coup reçu : 30 % de chances de renvoyer 4 dégâts et 1 Gel.", { hurt: { chance: 0.3, dmg: 4, enemy: { gel: 1 } } }),
  I("bouclier_lourd", "Bouclier lourd", "🛡", 3, 10, ["XX", "XX"], ["bouclier"], "+10 Blocage, puis coup reçu : 40 % de chances de gagner 8 Blocage.", { start: { block: 10 }, hurt: { chance: 0.4, self: { block: 8 } }, noShop: true }),
  I("armure_herisson", "Armure hérisson", "🦔", 3, 11, ["XX", "XX"], ["bouclier"], "+20 Blocage et +5 Épines.", { start: { block: 20, epines: 5 }, noShop: true }),
  I("exosquelette", "Exosquelette", "🤖", 4, 15, ["XX", "XX", "XX"], ["bouclier"], "+2 Armure, +25 PV max, +1 endurance max.", { start: { armure: 2, hp: 25, stmax: 1 } }),

  /* ---------- Nourriture (plus rapide quand on varie les plats) ---------- */
  I("ramen", "Ramen instantané", "🍜", 1, 2, ["X"], ["nourriture"], "Toutes les 4 s : soigne 3 PV.", { every: { cd: 4, heal: 3 } }),
  I("banane", "Banane synthétique", "🍌", 1, 2, ["X"], ["nourriture"], "Toutes les 4 s : soigne 2 PV et +1 endurance.", { every: { cd: 4, heal: 2, st: 1 } }),
  I("cafe", "Café noir", "☕", 1, 2, ["X"], ["nourriture"], "Toutes les 5 s : +1 Overclock.", { every: { cd: 5, self: { overclock: 1 } } }),
  I("soda", "Soda NRJ", "🥤", 1, 2, ["X"], ["nourriture"], "Toutes les 3 s : +1 endurance.", { every: { cd: 3, st: 1 } }),
  I("kebab", "Kebab de rat", "🥙", 1, 3, ["X", "X"], ["nourriture"], "Toutes les 5 s : soigne 6 PV (mais 1 chance sur 5 de te donner 1 Toxine).", { every: { cd: 5, heal: 6, risk: { chance: 0.2, self: { toxine: 1 } } } }),
  I("sushi", "Sushi néon", "🍣", 2, 4, ["X"], ["nourriture"], "Toutes les 4 s : +2 Régénération.", { every: { cd: 4, self: { regen: 2 } } }),
  I("bonbon", "Bonbon électrique", "🍬", 1, 2, ["X"], ["nourriture"], "Toutes les 4 s : +1 Chance.", { every: { cd: 4, self: { chance: 1 } } }),
  I("bento", "Bento du chef", "🍱", 3, 7, ["XX"], ["nourriture"], "Toutes les 3 s : soigne 4 PV et +1 endurance.", { every: { cd: 3, heal: 4, st: 1 }, noShop: true }),

  /* ---------- Potions et injections (une seule fois) ---------- */
  I("injection", "Injection de soin", "💉", 1, 3, ["X"], ["potion"], "Sous 50 % de PV : soigne 15 PV.", { low: { pct: 0.5, heal: 15 } }),
  I("antidote", "Antidote", "🧪", 1, 3, ["X"], ["potion"], "Dès 4 Toxine : la retire et donne 5 Blocage.", { cure: { toxine: 4, block: 5 } }),
  I("stim", "Stim de combat", "💊", 2, 5, ["X"], ["potion"], "Sous 50 % de PV : +8 Overclock.", { low: { pct: 0.5, self: { overclock: 8 } } }),
  I("nanomedic", "Nanomédic", "🩹", 3, 9, ["X"], ["potion"], "Sous 50 % de PV : soigne 25 PV, retire les malus et +4 Régénération.", { low: { pct: 0.5, heal: 25, cleanse: true, self: { regen: 4 } }, noShop: true }),
  I("adrenaline", "Adrénaline", "❤‍🔥", 3, 8, ["X"], ["potion"], "Sous 30 % de PV : +15 Overclock et dégâts ×1,3.", { low: { pct: 0.3, self: { overclock: 15 }, dmgMul: 1.3 } }),

  /* ---------- Gadgets et accessoires ---------- */
  I("pierre", "Pierre à aiguiser", "🪨", 1, 2, ["X"], ["gadget"], "Armes de mêlée adjacentes : +1 dégât.", { adj: { melee: { dmg: 1 } } }),
  I("lunette", "Lunette", "🔍", 1, 3, ["X"], ["gadget"], "Armes à distance adjacentes : +10 % de précision.", { adj: { distance: { acc: 0.1 } } }),
  I("batterie", "Batterie", "🔋", 1, 3, ["X"], ["gadget"], "Objets adjacents : 10 % plus rapides.", { adj: { any: { speed: 0.1 } } }),
  I("ventirad", "Ventirad", "❄", 2, 4, ["X"], ["gadget"], "Armes adjacentes : coûtent 0,5 endurance de moins.", { adj: { arme: { st: -0.5 } } }),
  I("toxreservoir", "Réservoir de toxine", "🧫", 2, 6, ["X", "X"], ["gadget"], "Armes adjacentes : chaque coup inflige 1 Toxine.", { adj: { arme: { hit: { enemy: { toxine: 1 } } } } }),
  I("puce_chance", "Puce de chance", "🍀", 2, 4, ["X"], ["gadget"], "+3 Chance au début du combat.", { start: { chance: 3 } }),
  I("de", "Dé pipé", "🎲", 2, 5, ["X"], ["gadget"], "+2 Chance et +5 % de critiques.", { start: { chance: 2, crit: 0.05 } }),
  I("tirelire", "Tirelire crypto", "🐷", 1, 4, ["X"], ["gadget"], "+1 €$ à chaque nouvelle boutique.", { gold: 1 }),
  I("coffre", "Compte offshore", "🏦", 3, 10, ["XX", "XX"], ["gadget"], "+3 €$ à chaque nouvelle boutique.", { gold: 3 }),
  I("tourelle", "Tourelle", "🗼", 2, 8, ["XX", "XX"], ["gadget", "distance"], "Toutes les 3 s : 4 dégâts.", { every: { cd: 3, dmg: 4 } }),
  I("drone", "Drone de combat", "🛸", 3, 11, ["XX", "XX"], ["gadget", "distance"], "Toutes les 2 s : 3 dégâts.", { every: { cd: 2, dmg: 3 } }),
  I("essaim", "Essaim de drones", "🐝", 4, 16, ["XX", "XX"], ["gadget", "distance"], "Toutes les 1,5 s : 4 dégâts.", { every: { cd: 1.5, dmg: 4 }, noShop: true }),
  I("kiroshi", "Optiques Kiroshi", "👁", 3, 10, ["X"], ["gadget"], "+15 % de critiques et +10 % de précision pour toutes tes armes.", { start: { crit: 0.15, acc: 0.1 } }),
  I("recycleur", "Module de recyclage", "♻", 3, 9, ["XX"], ["gadget"], "Toutes les 6 s : retire 2 Toxine, 2 Brûlure et 2 Gel.", { every: { cd: 6, self: { toxine: -2, brulure: -2, gel: -2 } } }),
  I("coeur", "Cœur artificiel", "🫀", 4, 14, ["X"], ["gadget"], "+20 PV max. Toutes les 5 s : +2 Régénération.", { start: { hp: 20 }, every: { cd: 5, self: { regen: 2 } } }),
  I("sandevistan", "Sandevistan", "⏱", 4, 16, ["X", "X"], ["gadget"], "+12 Overclock au début du combat ; sous 30 % de PV : +10 de plus.", { start: { overclock: 12 }, low: { pct: 0.3, self: { overclock: 10 } } }),
  I("relique", "Relique d'Arasaka", "💠", 5, 20, ["XX", "XX"], ["gadget"], "Début du combat : +20 Blocage, +5 Chance, +5 Overclock. Toutes les 4 s : +3 Régénération.", { start: { block: 20, chance: 5, overclock: 5 }, every: { cd: 4, self: { regen: 3 } } }),

  /* ---------- Objets de classe ---------- */
  // Solo
  I("c_berserk", "Implant berserk", "🩸", 2, 5, ["X", "X"], ["gadget"], "Sous 50 % de PV : dégâts ×1,5.", { cls: "solo", low: { pct: 0.5, dmgMul: 1.5 } }),
  I("c_gantelet", "Gantelet de choc", "🥊", 2, 6, ["XX"], ["arme", "melee"], "Rapide. +1 dégât par tranche de 20 % de PV perdus.", { cls: "solo", w: { cd: 1.1, dmg: [2, 4], st: 0.5, acc: 0.92, rage: true } }),
  I("c_trophee", "Collier de trophées", "📿", 3, 9, ["X"], ["gadget"], "Armes de mêlée adjacentes : volent 15 % des dégâts.", { cls: "solo", adj: { melee: { life: 0.15 } } }),
  I("c_chainsaw", "Tronçonneuse", "⛓", 4, 15, ["XXX", "XX."], ["arme", "melee"], "Frappe très vite, inflige 1 Toxine et 1 Brûlure.", { cls: "solo", w: { cd: 0.8, dmg: [3, 5], st: 1, acc: 0.9 }, hit: { enemy: { toxine: 1, brulure: 1 } } }),
  // Techie
  I("c_etabli", "Établi portatif", "🧰", 2, 5, ["XX"], ["gadget"], "Armes à distance adjacentes : +2 dégâts.", { cls: "techie", adj: { distance: { dmg: 2 } } }),
  I("c_mine", "Mine de proximité", "💣", 2, 5, ["X"], ["gadget"], "Coup reçu au corps à corps : 1 chance sur 2 d'infliger 8 dégâts (une seule fois).", { cls: "techie", hurt: { chance: 0.5, dmg: 8, once: true, melee: true } }),
  I("c_scanner", "Scanner tactique", "📡", 3, 9, ["X"], ["gadget"], "Début du combat : +4 Chance et l'ennemi perd 10 Blocage.", { cls: "techie", start: { chance: 4 }, estart: { block: -10 } }),
  I("c_mech", "Mecha de poche", "🦾", 4, 17, ["XX", "XX"], ["gadget", "distance"], "Toutes les 2,5 s : 7 dégâts et +2 Blocage.", { cls: "techie", every: { cd: 2.5, dmg: 7, self: { block: 2 } } }),
  // Netrunner
  I("c_cyberdeck", "Cyberdeck", "💻", 2, 5, ["XX", "XX"], ["gadget"], "Toutes les 2 s : +1 RAM.", { cls: "netrunner", every: { cd: 2, self: { ram: 1 } } }),
  I("c_courtcircuit", "Hack : Court-circuit", "⚡", 2, 5, ["X"], ["hack"], "Toutes les 3 s, 2 RAM : 6 dégâts qui ignorent le Blocage.", { cls: "netrunner", every: { cd: 3, ram: 2, dmg: 6, pierce: true } }),
  I("c_surchauffe", "Hack : Surchauffe", "🌡", 2, 6, ["X"], ["hack"], "Toutes les 3 s, 2 RAM : 3 Brûlure.", { cls: "netrunner", every: { cd: 3, ram: 2, enemy: { brulure: 3 } } }),
  I("c_ice", "ICE défensive", "🧊", 2, 6, ["X"], ["hack"], "Coup reçu, 1 RAM : +4 Blocage.", { cls: "netrunner", hurt: { ram: 1, self: { block: 4 } } }),
  I("c_gel", "Hack : Paralysie", "🥶", 3, 9, ["X"], ["hack"], "Toutes les 4 s, 3 RAM : 3 Gel à l'ennemi.", { cls: "netrunner", every: { cd: 4, ram: 3, enemy: { gel: 3 } } }),
  I("c_synapse", "Hack : Grillage synaptique", "🧠", 4, 15, ["XX"], ["hack"], "Toutes les 4 s, 4 RAM : 15 dégâts et 3 Brûlure.", { cls: "netrunner", every: { cd: 4, ram: 4, dmg: 15, enemy: { brulure: 3 } } }),
  // Nomade
  I("c_fiole", "Fiole de toxine", "⚗", 2, 5, ["X", "X"], ["gadget"], "Toutes les 3 s : 1 Toxine à l'ennemi.", { cls: "nomade", every: { cd: 3, enemy: { toxine: 1 } } }),
  I("c_champignon", "Champignon mutant", "🍄", 2, 5, ["X"], ["nourriture"], "Toutes les 4 s : +1 Régénération et 1 Toxine à l'ennemi.", { cls: "nomade", every: { cd: 4, self: { regen: 1 }, enemy: { toxine: 1 } } }),
  I("c_faux", "Faux du désert", "🌙", 3, 11, ["XX", "X.", "X."], ["arme", "melee"], "Chaque coup inflige 2 Toxine ; +1 dégât par 3 Toxine sur l'ennemi.", { cls: "nomade", w: { cd: 2, dmg: [5, 8], st: 1.5, acc: 0.9, toxScale: true }, hit: { enemy: { toxine: 2 } } }),
  I("c_peste", "Masque de peste", "🎭", 4, 15, ["XX"], ["gadget"], "La Toxine de l'ennemi fait ses dégâts toutes les 1 s au lieu de 2. +5 Régénération au début.", { cls: "nomade", start: { regen: 5, peste: 1 } })
];

// Recettes : deux objets qui se touchent à la fin d'un combat fusionnent.
export const RECIPES = [
  { a: "couteau", b: "pierre", out: "lame_affutee" },
  { a: "katana", b: "pierre", out: "monokatana" },
  { a: "pistolet", b: "lunette", out: "pistolet_prec" },
  { a: "batte", b: "batterie", out: "batte_elec" },
  { a: "matraque", b: "tesla", out: "matraque_elec" },
  { a: "bouclier", b: "plaque", out: "bouclier_lourd" },
  { a: "gilet", b: "epines", out: "armure_herisson" },
  { a: "ramen", b: "cafe", out: "bento" },
  { a: "shuriken", b: "toxreservoir", out: "shuriken_tox" },
  { a: "drone", b: "batterie", out: "essaim" },
  { a: "injection", b: "sushi", out: "nanomedic" },
  { a: "gilet", b: "casque", out: "exosquelette" },
  { a: "lame_affutee", b: "mante", out: "lame_dieu" },
  { a: "tourelle", b: "c_etabli", out: "c_mech" }
];

export const ITEM_MAP = new Map(ITEMS.map((it) => [it.id, it]));
export const itemById = (id) => ITEM_MAP.get(id);

// Noms des adversaires (des « fantômes » d'autres mercenaires)
export const RIVALS = ["Ganger de Watson", "Mercenaire de Kabuki", "Nomade des Badlands", "Garde du corps Arasaka", "Tyger Claw", "Valentino",
  "Maelstrom", "Voodoo Boy", "Scav de Santo Domingo", "Mox de Jig-Jig Street", "Recrue de Militech", "Fixer véreux", "Netrunner rebelle",
  "Sniper de Pacifica", "Contrebandier", "Chasseur de primes", "Cyberpsycho évadé", "Vétéran de la 4e guerre corpo"];
