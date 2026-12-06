/* Bulles Néon — héros et parangons (mécaniques de BTD6, noms originaux).
   Héros : un seul par partie, 20 niveaux gagnés avec l'XP de fin de manche (ou achetés : 1 crédit par XP manquant).
   Parangons : quand les trois paliers 5 d'une tour sont sur la carte, l'un d'eux peut devenir parangon ;
   il absorbe toutes les tours de son type et prend un degré (1 à 100) selon ce qu'elles valaient. */

/* ---------- XP (formules de BTD6) ---------- */

// XP gagnée à la fin de la manche r
export const roundXP = (r) => (r <= 20 ? 20 * r + 20 : r <= 50 ? 40 * (r - 20) + 420 : 90 * (r - 50) + 1620);
// XP pour passer du niveau n-1 au niveau n (n = 2..20), courbe ×1
export const XP_STEPS = [180, 460, 1000, 1860, 3280, 5180, 8320, 9380, 13620, 16380, 14400, 16650, 14940, 16380, 17820, 19260, 20700, 16470, 17280];
export const xpFor = (curve, level) => Math.round(XP_STEPS[level - 2] * curve);

/* ---------- Héros ----------
   levels[i] = [effets du niveau i+2, description]. Les effets suivent le même format que les améliorations des tours. */

const L = (fx, d) => [fx, d];

export const HEROES = {
  h_archer: {
    name: "Flèche", hero: true, cat: "hero", cost: 540, curve: 1, range: 135, color: "#7fd1ff", glyph: "arc",
    desc: "Archer : ses flèches rebondissent d'une bulle à l'autre. Capacités : Tir rapide (niv. 3), Pluie de flèches (niv. 10).",
    atk: { main: { shot: "dart", bounce: true, rate: 1.05, dmg: 1, pierce: 3, kind: "sharp", speed: 620 } },
    levels: [
      L({ pierce: 1 }, "+1 perçage."),
      L({ ability: "h_rapid" }, "Capacité Tir rapide : tire 3 fois plus vite pendant 8 s."),
      L({ rangeMul: 1.1 }, "+10 % de portée."),
      L({ atk: { explo: { shot: "bomb", rate: 0.5, dmg: 1, pierce: 8, splash: 22, kind: "explosive", speed: 520 } } }, "Flèches explosives, une toutes les 2 s."),
      L({ rateMul: 1.15 }, "Tire 15 % plus vite."),
      L({ pierce: 2, atk: { explo: { dmg: 1 } } }, "+2 perçage, explosions plus fortes."),
      L({ moab: 2 }, "+2 dégâts aux dirigeables."),
      L({ rateMul: 1.15 }, "Tire encore 15 % plus vite."),
      L({ ability: "h_arrowstorm" }, "Capacité Pluie de flèches sur la bulle la plus forte."),
      L({ dmg: 1 }, "+1 dégât."),
      L({ atk: { explo: { rateMul: 1.5 } } }, "Flèches explosives plus fréquentes."),
      L({ pierce: 2 }, "+2 perçage."),
      L({ ability: "h_rapid2" }, "Tir rapide : ×4 pendant 10 s."),
      L({ moab: 3, ceram: 2 }, "+3 dirigeables, +2 céramiques."),
      L({ rateMul: 1.2 }, "Tire 20 % plus vite."),
      L({ dmg: 1, pierce: 3 }, "+1 dégât, +3 perçage."),
      L({ ability: "h_arrowstorm2" }, "Pluie de flèches bien plus forte."),
      L({ rangeMul: 1.1 }, "+10 % de portée."),
      L({ dmg: 2, pierce: 5, rateMul: 1.25 }, "Maître archer : +2 dégâts, +5 perçage, +25 % de cadence."),
    ],
  },
  h_pyro: {
    name: "Braise", hero: true, cat: "hero", cost: 725, curve: 1, range: 105, color: "#ff7a2a", glyph: "flame",
    desc: "Pyromancienne : enflamme les bulles et chauffe les tours autour d'elle. Ne touche pas les violettes. Capacités : Cocktail incendiaire (niv. 3), Tempête de feu (niv. 10).",
    atk: { main: { shot: "dart", multi: 2, spread: 0.3, rate: 3, dmg: 1, pierce: 2, kind: "fire", speed: 380, lifeK: 0.9, dot: { dmg: 1, every: 1.5, t: 3, kind: "fire" } } },
    levels: [
      L({ pierce: 1 }, "+1 perçage."),
      L({ ability: "h_cocktail" }, "Capacité Cocktail incendiaire : une flaque de feu sur la bulle la plus forte."),
      L({ buff: { pierce: 1 } }, "Chauffe : les tours à sa portée ont +1 perçage."),
      L({ rangeMul: 1.12 }, "+12 % de portée."),
      L({ dot: { dmg: 2 } }, "Brûlures plus fortes."),
      L({ rateMul: 1.2 }, "Tire 20 % plus vite."),
      L({ buff: { rangeMul: 0.1 } }, "Chauffe : +10 % de portée aux tours proches."),
      L({ moab: 2 }, "+2 dégâts aux dirigeables."),
      L({ ability: "h_firestorm" }, "Capacité Tempête de feu : enflamme toutes les bulles de la carte."),
      L({ dmg: 1 }, "+1 dégât."),
      L({ pierce: 2 }, "+2 perçage."),
      L({ buff: { pierce: 2 } }, "Chauffe : +2 perçage aux tours proches."),
      L({ ability: "h_cocktail2" }, "Cocktail plus grand et plus chaud."),
      L({ rateMul: 1.2 }, "Tire 20 % plus vite."),
      L({ dot: { dmg: 3 }, moab: 3 }, "Brûlures et dégâts aux dirigeables renforcés."),
      L({ ability: "h_firestorm2" }, "Tempête de feu plus violente."),
      L({ dmg: 1, rangeMul: 1.1 }, "+1 dégât, +10 % de portée."),
      L({ buff: { dmg: 1 } }, "Chauffe : +1 dégât aux tours proches."),
      L({ dmg: 2, pierce: 4 }, "Brasier vivant : +2 dégâts, +4 perçage."),
    ],
  },
  h_striker: {
    name: "Obus", hero: true, cat: "hero", cost: 650, curve: 1, range: 125, color: "#ff9a3d", glyph: "bomb",
    desc: "Artificier : lance des bombes et renforce les lanceurs de bombes et les mortiers. Capacités : Obus sonnant (niv. 3), Commandement d'artillerie (niv. 10).",
    atk: { main: { shot: "bomb", rate: 0.7, dmg: 1, pierce: 12, splash: 26, kind: "explosive", speed: 420 } },
    levels: [
      L({ buff: { only: ["bomb", "mortar"], black: true } }, "Les lanceurs de bombes et mortiers à portée éclatent les noires."),
      L({ ability: "h_concussive" }, "Capacité Obus sonnant : assomme les bulles autour de la plus forte."),
      L({ splash: 6 }, "Explosions plus larges."),
      L({ buff: { only: ["bomb", "mortar"], pierce: 2 } }, "Bombes et mortiers à portée : +2 perçage."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ dmg: 1, moab: 2 }, "+1 dégât, +2 aux dirigeables."),
      L({ discount: { only: ["bomb", "mortar"], v: 0.1 } }, "Améliorations des bombes et mortiers à portée −10 %."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ ability: "h_artillery" }, "Capacité Commandement d'artillerie : recharge les capacités des bombes et mortiers, qui tirent 2 fois plus vite 10 s."),
      L({ pierce: 6 }, "+6 perçage."),
      L({ buff: { only: ["bomb", "mortar"], pierce: 2, global: true } }, "Ses bonus s'appliquent à toute la carte."),
      L({ ability: "h_concussive2" }, "Obus sonnant plus long et plus fort."),
      L({ dmg: 1, rateMul: 1.2 }, "+1 dégât, +20 % de cadence."),
      L({ moab: 5 }, "+5 aux dirigeables."),
      L({ buff: { only: ["bomb", "mortar"], dmg: 1, global: true } }, "Bombes et mortiers de la carte : +1 dégât."),
      L({ splash: 8, pierce: 6 }, "Explosions énormes."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ dmg: 3, moab: 10, buff: { only: ["bomb", "mortar"], rateMul: 0.15, global: true } }, "Général : bombes et mortiers tirent 15 % plus vite."),
    ],
  },
  h_sylve: {
    name: "Sylve", hero: true, cat: "hero", cost: 650, curve: 1, range: 125, color: "#3ddc68", glyph: "leaf",
    desc: "Esprit de la forêt : projectiles magiques, renforce les tours de magie. Capacités : Ronces (niv. 3), Mur d'arbres (niv. 10).",
    atk: { main: { shot: "dart", rate: 0.9, dmg: 2, pierce: 4, kind: "magic", speed: 500 } },
    levels: [
      L({ buff: { only: "magic", pierce: 1 } }, "Les tours de magie à portée ont +1 perçage."),
      L({ ability: "h_brambles" }, "Capacité Ronces : un tas de ronces sur le chemin."),
      L({ rangeMul: 1.1 }, "+10 % de portée."),
      L({ seek: true }, "Projectiles à tête chercheuse."),
      L({ buff: { only: "magic", rangeMul: 0.1 } }, "Tours de magie : +10 % de portée."),
      L({ atk: { totem: { shot: "summon", summon: "h_totem", n: 1, life: 9999, rate: 0.2 } } }, "Fait pousser un totem qui tire des épines."),
      L({ dmg: 1, pierce: 2 }, "+1 dégât, +2 perçage."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_treewall" }, "Capacité Mur d'arbres : un arbre sur le chemin avale les bulles (pas les dirigeables)."),
      L({ buff: { only: "magic", dmg: 1 } }, "Tours de magie à portée : +1 dégât."),
      L({ pierce: 4 }, "+4 perçage."),
      L({ ability: "h_brambles2" }, "Ronces plus nombreuses et solides."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_treewall2" }, "Mur d'arbres bien plus gros."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ buff: { only: "magic", pierce: 2, rateMul: 0.1 } }, "Tours de magie : +2 perçage, +10 % de cadence."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ dmg: 3, pierce: 6 }, "Gardien de la forêt : +3 dégâts, +6 perçage."),
    ],
  },
  h_rotor: {
    name: "Rotor", hero: true, cat: "hero", cost: 875, curve: 1.425, range: 140, color: "#ff4fd8", glyph: "jet",
    desc: "Mécanicienne à réacteur dorsal : laser et lance-grenades. Capacités : Réacteur (niv. 3, se pose où tu veux), Surcharge (niv. 10).",
    atk: { main: { shot: "beam", rate: 1.2, dmg: 2, pierce: 4, kind: "energy", beamW: 2 }, gren: { shot: "bomb", rate: 0.45, dmg: 2, pierce: 14, splash: 26, kind: "explosive", speed: 420 } },
    levels: [
      L({ pierce: 1 }, "+1 perçage du laser."),
      L({ ability: "h_jet" }, "Capacité Réacteur : vole jusqu'à n'importe quel endroit libre de la carte."),
      L({ atk: { gren: { splash: 6 } } }, "Grenades plus larges."),
      L({ rateMul: 1.2 }, "Laser 20 % plus rapide."),
      L({ camo: true }, "Voit les camouflées."),
      L({ dmg: 1, atk: { gren: { dmg: 1 } } }, "+1 dégât partout."),
      L({ atk: { gren: { rateMul: 1.5 } } }, "Grenades plus fréquentes."),
      L({ moab: 3 }, "+3 aux dirigeables."),
      L({ ability: "h_overdrive" }, "Capacité Surcharge : cadence ×3 et +3 dégâts pendant 10 s."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ atk: { gren: { cluster: { n: 6, dmg: 1, pierce: 8, splash: 20 } } } }, "Grenades à fragmentation."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ ability: "h_overdrive2" }, "Surcharge plus longue et plus forte."),
      L({ moab: 6, atk: { gren: { moab: 6 } } }, "+6 aux dirigeables."),
      L({ pierce: 5 }, "+5 perçage."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ dmg: 3, atk: { gren: { dmg: 3 } } }, "Ingénieure de génie : +3 dégâts partout."),
    ],
  },
  h_tank: {
    name: "Blindé", hero: true, cat: "hero", cost: 2000, curve: 1.71, range: 150, color: "#8fae5a", glyph: "tank",
    desc: "Char d'assaut : obus explosifs très puissants. Capacités : Obus perforants (niv. 3), Barrage anti-dirigeables (niv. 10).",
    atk: { main: { shot: "bomb", rate: 1.4, dmg: 3, pierce: 18, splash: 30, kind: "explosive", speed: 650, black: true } },
    levels: [
      L({ pierce: 4 }, "+4 perçage."),
      L({ ability: "h_apshells" }, "Capacité Obus perforants : +4 dégâts et éclate tout pendant 8 s."),
      L({ rangeMul: 1.1 }, "+10 % de portée."),
      L({ camo: true }, "Voit les camouflées."),
      L({ rateMul: 1.2 }, "Tire 20 % plus vite."),
      L({ dmg: 1, moab: 3 }, "+1 dégât, +3 aux dirigeables."),
      L({ atk: { mg: { shot: "dart", rate: 6, dmg: 1, pierce: 2, kind: "normal", speed: 800, lead: true } } }, "Mitrailleuse coaxiale."),
      L({ splash: 8 }, "Explosions plus larges."),
      L({ ability: "h_moabbarrage" }, "Capacité Barrage : missiles sur tous les dirigeables de la carte."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ pierce: 8, atk: { mg: { dmg: 1 } } }, "+8 perçage, mitrailleuse renforcée."),
      L({ moab: 6 }, "+6 aux dirigeables."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_apshells2" }, "Obus perforants : +10 dégâts."),
      L({ dmg: 3 }, "+3 dégâts."),
      L({ ability: "h_moabbarrage2" }, "Barrage bien plus destructeur."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ dmg: 6, moab: 15 }, "Commandant : +6 dégâts, +15 aux dirigeables."),
    ],
  },
  h_glitch: {
    name: "Glitch", hero: true, cat: "hero", cost: 1200, curve: 1.5, range: 70, color: "#5dffb0", glyph: "code",
    desc: "Pirate informatique : ne tire pas, pirate des crédits à chaque manche. Capacités : Biopiratage (niv. 3), Siphon (niv. 10).",
    atk: {}, income: 90,
    levels: [
      L({ income: 50 }, "Rapporte 140 par manche."),
      L({ ability: "h_biohack" }, "Capacité Biopiratage : les 4 tours les plus proches font +1 dégât pendant 8 s."),
      L({ skim: 1 }, "Écrémage : +1 crédit par bulle qui apparaît."),
      L({ lifeIncome: 1 }, "Cheval de Troie : +1 vie par manche."),
      L({ income: 110 }, "Rapporte 250 par manche."),
      L({ bankHack: 0.05 }, "Piratage bancaire : les coffres des fermes gagnent 5 % de plus."),
      L({ rangeMul: 1.3 }, "+30 % de portée (pour le Biopiratage)."),
      L({ bankHack: 0.07 }, "Piratage bancaire porté à 12 %."),
      L({ ability: "h_syphon" }, "Capacité Siphon : fait perdre une couche à toutes les bulles et en tire des crédits."),
      L({ income: 750 }, "Rapporte 1 000 par manche."),
      L({ skim: 1 }, "Écrémage : 2 crédits par bulle."),
      L({ ability: "h_biohack2" }, "Biopiratage : +2 dégâts."),
      L({ lifeIncome: 2 }, "+3 vies par manche."),
      L({ income: 250 }, "Rapporte 1 250 par manche."),
      L({ ability: "h_syphon2" }, "Siphon plus rentable."),
      L({ skim: 1 }, "Écrémage : 3 crédits par bulle."),
      L({ income: 250 }, "Rapporte 1 500 par manche."),
      L({ lifeIncome: 2 }, "+5 vies par manche."),
      L({ income: 500, ability: "h_biohack3" }, "Rapporte 2 000 par manche ; Biopiratage +3 dégâts."),
    ],
  },
  h_colosse: {
    name: "Colosse", hero: true, cat: "hero", cost: 800, curve: 1.425, range: 85, color: "#7fb5ff", glyph: "fist",
    desc: "Géant : frappe le sol et assomme les bulles autour de lui. Capacités : Cri de ralliement (niv. 3), Étreinte (niv. 10).",
    atk: { main: { shot: "ring", radius: 60, rate: 0.8, dmg: 2, pierce: 20, kind: "normal", stun: 0.4 } },
    levels: [
      L({ pierce: 5 }, "+5 perçage."),
      L({ ability: "h_roar" }, "Capacité Cri de ralliement : les tours à portée font +1 dégât pendant 8 s."),
      L({ radius: 8 }, "Frappe plus large."),
      L({ rateMul: 1.2 }, "Frappe 20 % plus vite."),
      L({ dmg: 1, stun: 0.2 }, "+1 dégât, étourdit plus longtemps."),
      L({ rangeMul: 1.15, radius: 6 }, "Plus grand : plus de portée."),
      L({ camo: true }, "Voit les camouflées."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ ability: "h_squeeze" }, "Capacité Étreinte : écrase le plus gros dirigeable (jusqu'au bombardier)."),
      L({ pierce: 10 }, "+10 perçage."),
      L({ ability: "h_roar2" }, "Cri de ralliement : +2 dégâts."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ rateMul: 1.25 }, "Frappe 25 % plus vite."),
      L({ radius: 10, rangeMul: 1.15 }, "Encore plus grand."),
      L({ moab: 8 }, "+8 aux dirigeables."),
      L({ ability: "h_squeeze2" }, "Étreinte : écrase même les forteresses."),
      L({ dmg: 3, pierce: 10 }, "+3 dégâts, +10 perçage."),
      L({ ability: "h_roar3" }, "Cri de ralliement : +3 dégâts, cadence ×1,2."),
      L({ dmg: 5, stun: 0.4 }, "Titan : +5 dégâts, étourdit encore plus."),
    ],
  },
  h_hex: {
    name: "Hex", hero: true, cat: "hero", cost: 600, curve: 1.425, range: 135, color: "#b58cff", glyph: "eye",
    desc: "Sorcière : malédictions qui rongent les bulles. Capacités : Arrêt du cœur (niv. 3), Totem sacrificiel (niv. 7), Malédiction de dirigeable (niv. 10).",
    atk: { main: { shot: "dart", seek: true, rate: 0.8, dmg: 1, pierce: 2, kind: "magic", lead: true, speed: 460, dot: { dmg: 1, every: 1, t: 4, kind: "magic" } } },
    levels: [
      L({ pierce: 1 }, "+1 perçage."),
      L({ ability: "h_heartstop" }, "Capacité Arrêt du cœur : plus aucune bulle de la carte ne se régénère, et toutes perdent une couche."),
      L({ deregrowAura: true }, "Les bulles à sa portée perdent leur régénération."),
      L({ dot: { dmg: 2 } }, "Malédiction plus forte."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_totem" }, "Capacité Totem sacrificiel : coûte 10 vies ; tours à portée +20 % de cadence et +1 perçage pendant 20 s."),
      L({ camo: true }, "Voit les camouflées."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ ability: "h_hexmoab" }, "Capacité Malédiction : le plus gros dirigeable perd 30 % de ses PV en 10 s."),
      L({ dmg: 1, dot: { dmg: 3 } }, "+1 dégât, malédiction renforcée."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ ability: "h_hexmoab2" }, "Malédiction : 50 % des PV."),
      L({ dot: { dmg: 5 } }, "Malédiction bien plus forte."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ ability: "h_totem2" }, "Totem plus puissant."),
      L({ dmg: 3, dot: { dmg: 10 } }, "Grande prêtresse : malédictions dévastatrices."),
    ],
  },
  h_aurore: {
    name: "Aurore", hero: true, cat: "hero", cost: 1000, curve: 1.71, range: 150, color: "#fcee0a", glyph: "sun",
    desc: "Prêtresse du soleil : rayons à tête chercheuse très puissants. Capacités : Bras de lumière (niv. 3), Sacrifice (niv. 7), Sphère de lumière (niv. 10).",
    atk: { main: { shot: "dart", seek: true, rate: 1, dmg: 3, pierce: 4, kind: "energy", speed: 650 } },
    levels: [
      L({ pierce: 2 }, "+2 perçage."),
      L({ ability: "h_longarm" }, "Capacité Bras de lumière : +6 dégâts et cadence ×1,5 pendant 10 s."),
      L({ rangeMul: 1.1 }, "+10 % de portée."),
      L({ camo: true }, "Voit les camouflées."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_sacrifice" }, "Capacité Sacrifice : sacrifie une tour à sa portée et gagne autant d'XP que la tour a coûté."),
      L({ dmg: 1, moab: 2 }, "+1 dégât, +2 aux dirigeables."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ ability: "h_lightball" }, "Capacité Sphère de lumière : une sphère tourne autour d'elle et brûle tout 15 s."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ buff: { only: ["super"], rateMul: 0.15 } }, "Les super-héros à sa portée tirent 15 % plus vite."),
      L({ ability: "h_longarm2" }, "Bras de lumière : +12 dégâts."),
      L({ moab: 6 }, "+6 aux dirigeables."),
      L({ dmg: 3 }, "+3 dégâts."),
      L({ ability: "h_lightball2" }, "Sphère de lumière bien plus forte."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ dmg: 8, pierce: 8 }, "Déesse du soleil : +8 dégâts, +8 perçage."),
    ],
  },
  h_essaim: {
    name: "Essaim", hero: true, cat: "hero", cost: 850, curve: 1, range: 150, color: "#2fd6c8", glyph: "drone",
    desc: "Pilote de drones : ses drones chassent les bulles. Capacités : Nuée (niv. 3), Drone de combat (niv. 10, fait voir les camouflées à toutes les tours).",
    atk: { drones: { shot: "summon", summon: "h_drone", n: 1, life: 9999, rate: 0.5 } },
    levels: [
      L({ atk: { drones: { n: 1 } } }, "Un deuxième drone."),
      L({ ability: "h_swarm" }, "Capacité Nuée : 4 drones de plus pendant 15 s."),
      L({ buff: { camo: true } }, "Les tours à sa portée voient les camouflées."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ atk: { drones: { n: 1 } } }, "Un troisième drone."),
      L({ rateMul: 1.25 }, "Drones plus rapides à reconstruire."),
      L({ dronesLv: 1 }, "Drones plus forts."),
      L({ buff: { rangeMul: 0.05 } }, "Tours à portée : +5 % de portée."),
      L({ ability: "h_ucav" }, "Capacité Drone de combat 20 s ; toutes les tours voient les camouflées pendant ce temps."),
      L({ atk: { drones: { n: 1 } } }, "Un quatrième drone."),
      L({ dronesLv: 1 }, "Drones encore plus forts."),
      L({ ability: "h_swarm2" }, "Nuée de 6 drones."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ buff: { camo: true, global: true } }, "Toutes les tours de la carte voient les camouflées."),
      L({ dronesLv: 1 }, "Drones lourds."),
      L({ ability: "h_ucav2" }, "Drone de combat bien plus fort."),
      L({ atk: { drones: { n: 1 } } }, "Un cinquième drone."),
      L({ dronesLv: 1 }, "Drones d'élite."),
      L({ dronesLv: 2 }, "Maître des drones : drones dévastateurs."),
    ],
  },
  h_lame: {
    name: "Lame", hero: true, cat: "hero", cost: 600, curve: 1.425, range: 70, color: "#e8fbff", glyph: "sword",
    desc: "Épéiste : tranche très vite tout ce qui passe près d'elle, plus fort sur les bulles ralenties. À poser près du chemin. Capacités : Saut de lame (niv. 3), Charge (niv. 10).",
    atk: { main: { shot: "ring", radius: 52, rate: 2.5, dmg: 1, pierce: 6, kind: "sharp", lead: true, slowBonus: 1 } },
    levels: [
      L({ pierce: 2 }, "+2 perçage."),
      L({ ability: "h_leap" }, "Capacité Saut de lame : bondit sur la bulle de tête et frappe autour."),
      L({ rateMul: 1.2 }, "Frappe 20 % plus vite."),
      L({ slowBonus: 1 }, "+1 dégât de plus sur les bulles ralenties ou assommées."),
      L({ camo: true }, "Voit les camouflées."),
      L({ dmg: 1 }, "+1 dégât."),
      L({ radius: 8, rangeMul: 1.1 }, "Portée plus grande."),
      L({ moab: 3 }, "+3 aux dirigeables."),
      L({ ability: "h_charge" }, "Capacité Charge : traverse le chemin et tranche toutes les bulles autour."),
      L({ pierce: 4 }, "+4 perçage."),
      L({ rateMul: 1.25 }, "Frappe 25 % plus vite."),
      L({ ability: "h_leap2" }, "Saut de lame bien plus fort."),
      L({ dmg: 2, slowBonus: 2 }, "+2 dégâts, +2 sur les ralenties."),
      L({ moab: 6 }, "+6 aux dirigeables."),
      L({ ability: "h_charge2" }, "Charge dévastatrice."),
      L({ rateMul: 1.3 }, "Frappe 30 % plus vite."),
      L({ dmg: 3 }, "+3 dégâts."),
      L({ pierce: 6 }, "+6 perçage."),
      L({ dmg: 6, slowBonus: 4 }, "Maîtresse d'armes : +6 dégâts, +4 sur les ralenties."),
    ],
  },
  h_abysse: {
    name: "Abysse", hero: true, cat: "hero", cost: 750, curve: 1.425, range: 130, color: "#2f8cff", glyph: "anchor", water: true,
    desc: "Amirale (sur l'eau) : mitrailleuse et mines marines sur le chemin. Capacités : Tactique navale (niv. 3), Méga-mine (niv. 10).",
    atk: { main: { shot: "dart", rate: 4, dmg: 1, pierce: 1, kind: "normal", speed: 800 }, mines: { shot: "pile", rate: 0.2, dmg: 1, pierce: 8, kind: "explosive", mine: { dmg: 6, splash: 34 }, life: 40 } },
    levels: [
      L({ pierce: 1 }, "+1 perçage."),
      L({ ability: "h_naval" }, "Capacité Tactique navale : navires, sous-marins et l'amirale tirent 2 fois plus vite pendant 10 s."),
      L({ atk: { mines: { rateMul: 1.5 } } }, "Mines plus fréquentes."),
      L({ camo: true }, "Voit les camouflées."),
      L({ buff: { only: ["sub", "buccaneer"], pierce: 1 } }, "Navires et sous-marins à portée : +1 perçage."),
      L({ dmg: 1, atk: { mines: { mine: { dmg: 12, splash: 34 } } } }, "+1 dégât, mines plus fortes."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ ability: "h_megamine" }, "Capacité Méga-mine : énorme explosion sur le plus gros dirigeable."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ buff: { only: ["sub", "buccaneer"], rateMul: 0.1, global: true } }, "Navires et sous-marins de la carte : +10 % de cadence."),
      L({ ability: "h_naval2" }, "Tactique navale plus longue."),
      L({ atk: { mines: { mine: { dmg: 40, splash: 50 } } } }, "Mines énormes."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ ability: "h_megamine2" }, "Méga-mine bien plus forte."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ atk: { mines: { rateMul: 2 } } }, "Mines deux fois plus fréquentes."),
      L({ dmg: 4, atk: { mines: { mine: { dmg: 120, splash: 55 } } } }, "Grand amiral : tout est plus fort."),
    ],
  },
  h_psy: {
    name: "Psyché", hero: true, cat: "hero", cost: 800, curve: 1.5, range: 9999, color: "#ff4fd8", glyph: "brain",
    desc: "Télépathe : vise n'importe quelle bulle de la carte et la fait imploser. Capacités : Onde psychique (niv. 3), Cri psionique (niv. 10).",
    atk: { main: { shot: "hitscan", rate: 0.5, dmg: 4, pierce: 1, kind: "magic", lead: true, dot: { dmg: 1, every: 0.5, t: 3, kind: "magic" } } },
    levels: [
      L({ dmg: 1 }, "+1 dégât."),
      L({ ability: "h_psyblast" }, "Capacité Onde psychique : assomme et blesse les bulles autour de la plus forte."),
      L({ rateMul: 1.2 }, "Frappe 20 % plus vite."),
      L({ camo: true }, "Voit les camouflées."),
      L({ pierce: 2 }, "Frappe aussi les bulles voisines."),
      L({ dot: { dmg: 2 } }, "Implosion plus forte."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ rateMul: 1.25 }, "Frappe 25 % plus vite."),
      L({ ability: "h_scream" }, "Capacité Cri psionique : assomme et blesse toutes les bulles de la carte."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ pierce: 2 }, "+2 perçage."),
      L({ ability: "h_psyblast2" }, "Onde psychique plus forte."),
      L({ dot: { dmg: 4 } }, "Implosion bien plus forte."),
      L({ rateMul: 1.3 }, "Frappe 30 % plus vite."),
      L({ ability: "h_scream2" }, "Cri psionique dévastateur."),
      L({ moab: 8 }, "+8 aux dirigeables."),
      L({ dmg: 3 }, "+3 dégâts."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ dmg: 6, dot: { dmg: 8 } }, "Esprit absolu : tout est plus fort."),
    ],
  },
  h_bazar: {
    name: "Bazar", hero: true, cat: "hero", cost: 750, curve: 1, range: 128, color: "#ffb347", glyph: "bag",
    desc: "Marchand : un petit éclair, et surtout sa boutique (bouton « Boutique ») : on achète un objet puis on le pose sur la carte, le chemin ou une tour. Le stock se reconstitue au fil des manches, de nouveaux objets à chaque niveau. Ne touche ni le plomb ni les violettes.",
    atk: { main: { shot: "bomb", rate: 1 / 1.1, dmg: 1, pierce: 5, splash: 10, kind: "energy", noLead: true, speed: 900 } },
    base: { ability: "h_shop" },
    levels: [
      L({}, "Débloque la Figurine rare."),
      L({ rangeMul: 1.125 }, "+12 % de portée ; débloque la Potion de clairvoyance."),
      L({}, "Débloque le Tube de super-colle."),
      L({ rateMul: 1.1 }, "Éclair toutes les 1 s ; débloque la Pierre à aiguiser."),
      L({}, "Débloque la Vieille cape de héros."),
      L({ dmg: 1, pierce: 5 }, "2 dégâts, 10 bulles ; débloque le Piège à lames."),
      L({}, "Débloque la Bouteille de feu."),
      L({ splash: 3 }, "Éclair plus large ; débloque l'Engrais."),
      L({}, "Débloque le Lapin de compagnie."),
      L({ pierce: 10 }, "Touche 20 bulles ; débloque la Potion de jouvence."),
      L({}, "Débloque le Génie en bouteille ; l'Idole sinistre peut assommer les dirigeables."),
      L({}, "Tourelles et clous plus forts."),
      L({}, "Potion de clairvoyance : +20 % de portée, 10 manches."),
      L({}, "Pierre à aiguiser +2 perçage ; Piège à lames en super maelström."),
      L({}, "Clous piégés (plomb et explosion), feu 10 manches, cornichons plus forts."),
      L({ dmg: 1 }, "3 dégâts ; la super-colle colle aussi les dirigeables."),
      L({}, "Le génie a deux jets de plasma ; l'idole laisse un voile mystique."),
      L({ dmg: 1, pierce: 5, rateMul: 1.25, rangeMul: 1.07 }, "4 dégâts, éclair toutes les 0,8 s, plus de portée et 25 bulles."),
      L({ dmg: 5 }, "9 dégâts ; débloque le Totem de puissance et remplit toute la boutique (une fois)."),
    ],
  },
  h_nocturne: {
    name: "Nocturne", hero: true, cat: "hero", cost: 1000, curve: 1.5, range: 130, color: "#8a5cff", glyph: "raven",
    desc: "Esprit des corbeaux : ses corbeaux fondent sur les bulles. Capacités : Lance d'ombre (niv. 3), Corbeau gardien (niv. 7), Malveillance (niv. 10).",
    atk: { main: { shot: "dart", seek: true, rate: 2, dmg: 1, pierce: 3, kind: "magic", speed: 450 } },
    levels: [
      L({ pierce: 1 }, "+1 perçage."),
      L({ ability: "h_spear" }, "Capacité Lance d'ombre : un coup énorme sur la bulle la plus forte."),
      L({ rateMul: 1.2 }, "Tire 20 % plus vite."),
      L({ camo: true }, "Voit les camouflées."),
      L({ dmg: 1 }, "+1 dégât."),
      L({ ability: "h_ravenguard" }, "Capacité Corbeau gardien : un grand corbeau tourne sur la carte 20 s."),
      L({ rangeMul: 1.15 }, "+15 % de portée."),
      L({ moab: 4 }, "+4 aux dirigeables."),
      L({ ability: "h_malev" }, "Capacité Malveillance : toutes les bulles de la carte sont rongées 6 s."),
      L({ pierce: 3 }, "+3 perçage."),
      L({ rateMul: 1.25 }, "Tire 25 % plus vite."),
      L({ ability: "h_spear2" }, "Lance d'ombre bien plus forte."),
      L({ dmg: 2 }, "+2 dégâts."),
      L({ moab: 6 }, "+6 aux dirigeables."),
      L({ ability: "h_malev2" }, "Malveillance plus forte."),
      L({ rateMul: 1.3 }, "Tire 30 % plus vite."),
      L({ dmg: 3 }, "+3 dégâts."),
      L({ ability: "h_ravenguard2" }, "Corbeau gardien géant."),
      L({ dmg: 6, pierce: 6 }, "Seigneur des corbeaux : +6 dégâts, +6 perçage."),
    ],
  },
};

/* ---------- Capacités des héros et des parangons ----------
   slot : capacités qui se remplacent (Tir rapide → Tir rapide II). do : effet (voir runFx dans bubbles.js). */

export const HERO_ABILITIES = {
  h_shop: { name: "Boutique", cd: 0, slot: "shop", shop: true },
  h_rapid: { name: "Tir rapide", cd: 45, slot: "a", do: { self: { rate: 3, t: 8 } } },
  h_rapid2: { name: "Tir rapide", cd: 40, slot: "a", do: { self: { rate: 4, t: 10 } } },
  h_arrowstorm: { name: "Pluie de flèches", cd: 60, slot: "b", do: { storm: { at: "strong", radius: 70, life: 3, dmg: 2, moab: 2, every: 0.1, pierce: 40, kind: "sharp" } } },
  h_arrowstorm2: { name: "Pluie de flèches", cd: 50, slot: "b", do: { storm: { at: "strong", radius: 95, life: 4, dmg: 6, moab: 10, every: 0.1, pierce: 80, kind: "sharp" } } },
  h_cocktail: { name: "Cocktail incendiaire", cd: 30, slot: "a", do: { storm: { at: "strong", radius: 50, life: 6, dmg: 1, every: 0.2, pierce: 25, kind: "fire", dot: { dmg: 1, every: 1, t: 3, kind: "fire" } } } },
  h_cocktail2: { name: "Cocktail incendiaire", cd: 25, slot: "a", do: { storm: { at: "strong", radius: 70, life: 8, dmg: 3, moab: 5, every: 0.2, pierce: 50, kind: "fire", dot: { dmg: 3, every: 1, t: 3, kind: "fire" } } } },
  h_firestorm: { name: "Tempête de feu", cd: 60, slot: "b", do: { global: { dmg: 1, dot: { dmg: 2, every: 1, t: 5, kind: "fire" }, kind: "fire", knockMoab: 40 } } },
  h_firestorm2: { name: "Tempête de feu", cd: 50, slot: "b", do: { global: { dmg: 3, dot: { dmg: 8, moab: 20, every: 1, t: 6, kind: "fire" }, kind: "fire", knockMoab: 80 } } },
  h_concussive: { name: "Obus sonnant", cd: 15, slot: "a", do: { strike: { at: "strong", radius: 50, dmg: 5, stun: 3, stunMoab: 1, kind: "explosive" } } },
  h_concussive2: { name: "Obus sonnant", cd: 12, slot: "a", do: { strike: { at: "strong", radius: 70, dmg: 20, moab: 40, stun: 4, stunMoab: 2, kind: "explosive" } } },
  h_artillery: { name: "Commandement d'artillerie", cd: 60, slot: "b", do: { resetAb: { only: ["bomb", "mortar"] }, all: { only: ["bomb", "mortar"], boost: { rate: 2, t: 10 } } } },
  h_brambles: { name: "Ronces", cd: 30, slot: "a", do: { piles: { n: 1, pierce: 100, dmg: 1, kind: "sharp", lead: true, life: 30 } } },
  h_brambles2: { name: "Ronces", cd: 25, slot: "a", do: { piles: { n: 3, pierce: 200, dmg: 2, kind: "sharp", lead: true, life: 30 } } },
  h_treewall: { name: "Mur d'arbres", cd: 90, slot: "b", do: { tree: { cap: 500, life: 40 } } },
  h_treewall2: { name: "Mur d'arbres", cd: 80, slot: "b", do: { tree: { cap: 3000, life: 60 } } },
  h_jet: { name: "Réacteur", cd: 15, slot: "a", do: { teleport: true } },
  h_overdrive: { name: "Surcharge", cd: 50, slot: "b", do: { self: { rate: 3, dmg: 3, t: 10 } } },
  h_overdrive2: { name: "Surcharge", cd: 45, slot: "b", do: { self: { rate: 4, dmg: 8, t: 15 } } },
  h_apshells: { name: "Obus perforants", cd: 60, slot: "a", do: { self: { dmg: 4, lead: true, t: 8 } } },
  h_apshells2: { name: "Obus perforants", cd: 50, slot: "a", do: { self: { dmg: 10, lead: true, t: 10 } } },
  h_moabbarrage: { name: "Barrage", cd: 60, slot: "b", do: { moabs: { dmg: 400, hits: 4 } } },
  h_moabbarrage2: { name: "Barrage", cd: 50, slot: "b", do: { moabs: { dmg: 1200, hits: 8 } } },
  h_biohack: { name: "Biopiratage", cd: 15, slot: "a", do: { near: { n: 4, boost: { dmg: 1, t: 8 } } } },
  h_biohack2: { name: "Biopiratage", cd: 15, slot: "a", do: { near: { n: 4, boost: { dmg: 2, t: 8 } } } },
  h_biohack3: { name: "Biopiratage", cd: 15, slot: "a", do: { near: { n: 4, boost: { dmg: 3, t: 8 } } } },
  h_syphon: { name: "Siphon", cd: 30, slot: "b", do: { syphon: { cash: 1 } } },
  h_syphon2: { name: "Siphon", cd: 25, slot: "b", do: { syphon: { cash: 2 } } },
  h_roar: { name: "Cri de ralliement", cd: 45, slot: "a", do: { near: { boost: { dmg: 1, t: 8 } } } },
  h_roar2: { name: "Cri de ralliement", cd: 45, slot: "a", do: { near: { boost: { dmg: 2, t: 8 } } } },
  h_roar3: { name: "Cri de ralliement", cd: 40, slot: "a", do: { near: { boost: { dmg: 3, rate: 1.2, t: 10 } } } },
  h_squeeze: { name: "Étreinte", cd: 60, slot: "b", do: { kill: { types: ["moab", "bfb", "ddt"] } } },
  h_squeeze2: { name: "Étreinte", cd: 50, slot: "b", do: { kill: { types: ["moab", "bfb", "ddt", "zomg"] } } },
  h_heartstop: { name: "Arrêt du cœur", cd: 30, slot: "a", do: { global: { dmg: 1, deregrow: true, kind: "magic" } } },
  h_totem: { name: "Totem sacrificiel", cd: 60, slot: "b", do: { lives: -10, near: { boost: { rate: 1.2, pierce: 1.2, t: 20 } } } },
  h_totem2: { name: "Totem sacrificiel", cd: 50, slot: "b", do: { lives: -10, near: { boost: { rate: 1.4, pierce: 1.4, dmg: 1, t: 25 } } } },
  h_hexmoab: { name: "Malédiction", cd: 45, slot: "c", do: { hex: { pct: 0.3, t: 10 } } },
  h_hexmoab2: { name: "Malédiction", cd: 40, slot: "c", do: { hex: { pct: 0.5, t: 10 } } },
  h_longarm: { name: "Bras de lumière", cd: 45, slot: "a", do: { self: { dmg: 6, rate: 1.5, t: 10 } } },
  h_longarm2: { name: "Bras de lumière", cd: 40, slot: "a", do: { self: { dmg: 12, rate: 1.5, t: 12 } } },
  h_sacrifice: { name: "Sacrifice", cd: 30, slot: "b", do: { sacrificeTower: true } },
  h_lightball: { name: "Sphère de lumière", cd: 60, slot: "c", do: { summon: { kind: "h_lightball", life: 15 } } },
  h_lightball2: { name: "Sphère de lumière", cd: 50, slot: "c", do: { summon: { kind: "h_lightball2", life: 20 } } },
  h_swarm: { name: "Nuée", cd: 45, slot: "a", do: { summon: { kind: "h_drone", n: 4, life: 15 } } },
  h_swarm2: { name: "Nuée", cd: 40, slot: "a", do: { summon: { kind: "h_drone", n: 6, life: 20 } } },
  h_ucav: { name: "Drone de combat", cd: 60, slot: "b", do: { summon: { kind: "h_ucav", life: 20 }, camoAll: 20 } },
  h_ucav2: { name: "Drone de combat", cd: 50, slot: "b", do: { summon: { kind: "h_ucav2", life: 25 }, camoAll: 25 } },
  h_leap: { name: "Saut de lame", cd: 15, slot: "a", do: { strike: { at: "first", radius: 70, dmg: 20, moab: 20, kind: "sharp" } } },
  h_leap2: { name: "Saut de lame", cd: 12, slot: "a", do: { strike: { at: "first", radius: 90, dmg: 80, moab: 150, kind: "sharp", stun: 1 } } },
  h_charge: { name: "Charge", cd: 45, slot: "b", do: { sweep: { dmg: 40, moab: 100, len: 500 } } },
  h_charge2: { name: "Charge", cd: 40, slot: "b", do: { sweep: { dmg: 200, moab: 800, len: 900 } } },
  h_naval: { name: "Tactique navale", cd: 50, slot: "a", do: { all: { only: ["sub", "buccaneer", "h_abysse"], boost: { rate: 2, t: 10 } } } },
  h_naval2: { name: "Tactique navale", cd: 45, slot: "a", do: { all: { only: ["sub", "buccaneer", "h_abysse"], boost: { rate: 2, t: 15 } } } },
  h_megamine: { name: "Méga-mine", cd: 45, slot: "b", do: { strike: { at: "strongMoab", radius: 100, dmg: 1000, kind: "explosive" } } },
  h_megamine2: { name: "Méga-mine", cd: 40, slot: "b", do: { strike: { at: "strongMoab", radius: 120, dmg: 6000, kind: "explosive" } } },
  h_psyblast: { name: "Onde psychique", cd: 30, slot: "a", do: { strike: { at: "strong", radius: 80, dmg: 10, stun: 2, stunMoab: 1, kind: "magic" } } },
  h_psyblast2: { name: "Onde psychique", cd: 25, slot: "a", do: { strike: { at: "strong", radius: 110, dmg: 60, moab: 200, stun: 3, stunMoab: 1.5, kind: "magic" } } },
  h_scream: { name: "Cri psionique", cd: 60, slot: "b", do: { global: { dmg: 5, stun: 3, stunMoab: 1, kind: "magic" } } },
  h_scream2: { name: "Cri psionique", cd: 50, slot: "b", do: { global: { dmg: 30, moab: 300, stun: 4, stunMoab: 2, kind: "magic" } } },
  h_spear: { name: "Lance d'ombre", cd: 20, slot: "a", do: { strike: { at: "strong", radius: 10, dmg: 100, moab: 200, kind: "magic" } } },
  h_spear2: { name: "Lance d'ombre", cd: 15, slot: "a", do: { strike: { at: "strong", radius: 20, dmg: 600, moab: 1500, kind: "magic" } } },
  h_ravenguard: { name: "Corbeau gardien", cd: 60, slot: "b", do: { summon: { kind: "h_raven", life: 20 } } },
  h_ravenguard2: { name: "Corbeau gardien", cd: 50, slot: "b", do: { summon: { kind: "h_raven2", life: 25 } } },
  h_malev: { name: "Malveillance", cd: 60, slot: "c", do: { global: { dot: { dmg: 1, every: 0.5, t: 6, kind: "magic" } } } },
  h_malev2: { name: "Malveillance", cd: 50, slot: "c", do: { global: { dot: { dmg: 5, moab: 40, every: 0.5, t: 6, kind: "magic" } } } },
  // parangons
  p_overcharge: { name: "Surcharge", cd: 45, slot: "a", do: { self: { rate: 2.87, t: 30 } } },
  p_eruption: { name: "Maelström-éruption", cd: 40, slot: "a", do: { self: { rate: 2.5, t: 10 }, ringZone: { radius: 130, life: 10, dmg: 20, moab: 60, every: 0.2, pierce: 200, kind: "fire" } } },
  p_meteor: { name: "Impact de météore", cd: 30, slot: "b", aim: "bubble", do: { strike: { at: "aim", radius: 90, dmg: 3000, moab: 15000, kind: "fire", stun: 1, dot: { dmg: 200, moab: 1000, every: 0.5, t: 4, kind: "fire" } } } },
  p_isabm: { name: "Missile ultime", cd: 30, slot: "a", aim: "bubble", do: { strike: { at: "aim", radius: 150, dmg: 40000, kind: "explosive", stun: 2, stunMoab: 1 } } },
  p_eclipse: { name: "Éclipse de Fimbulvetr", cd: 60, slot: "a", do: { charge: 2.5, global: { dmg: 100, freeze: 10, freezeBad: 5, permafrost: true, kind: "cold" } } },
  p_carpet: { name: "Tapis de bombes", cd: 60, slot: "a", aim: "line", do: { carpet: { n: 24, dmg: 2000, moab: 8000, splash: 60, stun: 1.5 } } },
  p_finalstrike: { name: "Frappe finale", cd: 240, slot: "a", do: { finalStrike: { delay: 15, n: 3, dmg: 60000, radius: 160 } } },
  p_ammoswap: { name: "Changement de munitions", cd: 90, slot: "a", perRound: 1, do: { self: { dmgMul: 2, pierceAdd: 3, rounds: 1 } } },
  p_singleout: { name: "Élimination", cd: 180, slot: "b", perRound: 3, do: { kill: { types: ["bad", "zomg", "ddt", "bfb", "moab", "ceramic", "rainbow", "zebra", "lead", "black", "white", "purple", "pink", "yellow", "green", "blue", "red"] } } },
  p_phoenixboom: { name: "Explosion du phénix", cd: 60, slot: "a", do: { manaPhoenix: true } },
  p_metamorph: { name: "Métamorphose arcanique", cd: 90, slot: "b", do: { manaMorph: true } },
  p_wrath: { name: "Colère primordiale", cd: 9, slot: "a", do: { wrathToggle: true } },
  p_glove: { name: "Gant de puissance", cd: 50, slot: "a", aim: "tower", do: { glove: true } },
  p_burst: { name: "Rafale contrôlée", cd: 15, slot: "a", perRound: 1, do: { self: { rate: 4, t: 15 } } },
  p_spikegeddon: { name: "Pointes partout", cd: 75, slot: "b", do: { spikegeddon: { every: 26, pierce: 20, dmg: 30, kind: "sharp", lead: true, black: true, mine: { dmg: 1500, splash: 55 } } } },
};

/* ---------- Invocations des héros et des parangons ---------- */

export function heroSummonSpec(kind, lv = 0) {
  const k = 1 + lv;
  switch (kind) {
    case "h_drone": return { range: 90, camo: true, mobile: 240, atk: { main: { shot: "dart", rate: 3, dmg: k, pierce: 2 + lv, kind: "normal", lead: lv >= 2, speed: 700 } }, color: "#2fd6c8", r: 7 };
    case "h_ucav": return { range: 140, camo: true, mobile: 200, atk: { main: { shot: "dart", rate: 8, dmg: 3, moab: 6, pierce: 4, kind: "normal", lead: true, speed: 800 }, rk: { shot: "bomb", seek: true, rate: 1, dmg: 10, moab: 40, pierce: 20, splash: 40, kind: "explosive", speed: 500 } }, color: "#2fd6c8", r: 13 };
    case "h_ucav2": return { range: 170, camo: true, mobile: 220, atk: { main: { shot: "dart", rate: 12, dmg: 8, moab: 20, pierce: 6, kind: "normal", lead: true, speed: 800 }, rk: { shot: "bomb", seek: true, rate: 2, dmg: 40, moab: 200, pierce: 30, splash: 50, kind: "explosive", speed: 520 } }, color: "#2fd6c8", r: 15 };
    case "h_lightball": return { range: 9999, camo: true, orbit: 70, atk: { main: { shot: "ring", radius: 45, rate: 5, dmg: 6, moab: 12, pierce: 40, kind: "energy" } }, color: "#fcee0a", r: 12 };
    case "h_lightball2": return { range: 9999, camo: true, orbit: 90, atk: { main: { shot: "ring", radius: 60, rate: 8, dmg: 20, moab: 50, pierce: 80, kind: "energy" } }, color: "#fcee0a", r: 15 };
    case "h_raven": return { range: 9999, camo: true, orbit: 130, atk: { main: { shot: "dart", seek: true, rate: 8, dmg: 3, moab: 3, pierce: 4, kind: "magic", speed: 600, near: 300 } }, color: "#8a5cff", r: 12 };
    case "h_raven2": return { range: 9999, camo: true, orbit: 160, atk: { main: { shot: "dart", seek: true, rate: 14, dmg: 10, moab: 20, pierce: 8, kind: "magic", speed: 650, near: 400 } }, color: "#8a5cff", r: 15 };
    case "h_totem": return { range: 110, camo: false, atk: { main: { shot: "burst", multi: 6, rate: 0.8, dmg: 1 + lv, pierce: 3, kind: "sharp", speed: 420 } }, color: "#3ddc68", r: 8 };
    case "h_turret": return { range: 110, camo: false, atk: { main: { shot: "dart", rate: 1 / 1.5, dmg: 2, pierce: 10, kind: "normal", speed: 700 } }, color: "#ffb347", r: 9 };
    case "h_turret2": return { range: 110, camo: false, atk: { main: { shot: "dart", rate: 1 / 0.8, dmg: 5, pierce: 10, kind: "normal", speed: 700 } }, color: "#ffb347", r: 9 };
    case "h_genie": return { range: 9999, camo: true, orbit: 110, flight: "eight", atk: { main: { shot: "beam", rate: 3, dmg: 5, moab: 5, pierce: 20, kind: "energy", beamW: 3, near: 200 } }, color: "#b58cff", r: 14 };
    case "h_genie2": return { range: 9999, camo: true, orbit: 110, flight: "eight", atk: { main: { shot: "beam", multi: 2, spread: 0.4, rate: 3, dmg: 5, moab: 5, pierce: 20, kind: "energy", beamW: 3, near: 200 } }, color: "#b58cff", r: 14 };
    case "h_firespirit": return { range: 9999, camo: false, orbit: 34, atk: { main: { shot: "dart", rate: 5, dmg: 1, pierce: 3, kind: "fire", speed: 380, near: 110, lifeK: 0.6, dot: { dmg: 1, every: 1.5, t: 3, kind: "fire" } } }, color: "#ff7a2a", r: 7 };
    case "h_rabbit": return { range: 70, camo: true, atk: { main: { shot: "ring", radius: 60, rate: 1.2, dmg: 10, moab: 20, pierce: 30, kind: "sharp", lead: true } }, color: "#e8e8f0", r: 12 };
    case "p_sentryR": return { range: 160, camo: true, atk: { main: { shot: "zone", rate: 2, radius: 40, life: 1.5, dmg: 30, moab: 60, every: 0.2, pierce: 60, kind: "fire", lead: true, black: true } }, color: "#ff2a3d", r: 13 };
    case "p_sentryG": return { range: 170, camo: true, atk: { main: { shot: "dart", rate: 20, dmg: 20, moab: 40, pierce: 8, kind: "normal", lead: true, speed: 900 } }, color: "#3ddc68", r: 13 };
    case "p_sentryB": return { range: 200, camo: true, atk: { main: { shot: "beam", rate: 6, dmg: 60, moab: 120, pierce: 30, kind: "energy", beamW: 4 } }, color: "#2f8cff", r: 13 };
    case "megasentry": return null;
    case "p_shadow": return { range: 160, camo: true, atk: { main: { shot: "dart", seek: true, multi: 3, rate: 6, dmg: 20, moab: 40, pierce: 10, kind: "sharp", lead: true, speed: 750 } }, color: "#5a2a8a", r: 10 };
    default: return null;
  }
}

/* ---------- Boutique du marchand (Bazar) ----------
   lv : niveau du héros requis ; use : "point" (sur la carte), "path" (sur le chemin), "tower" (sur une tour), "now" */

export const SHOP_ITEMS = [
  // max : stock maximum ; start : stock au déblocage ; every : +1 toutes les N manches
  { id: "turret", name: "Tourelle de tir", cost: 250, lv: 1, max: 4, start: 2, every: 5, use: "point", desc: "Une tourelle posée sur la carte : 2 dégâts sur 10 bulles toutes les 1,5 s (5 dégâts toutes les 0,8 s à partir du niveau 13)." },
  { id: "nails", name: "Tas de vieux clous", cost: 50, lv: 1, max: 10, start: 4, every: 1, use: "path", desc: "10 clous sur le chemin, 1 dégât chacun (6 au niveau 13 ; au niveau 16, ils éclatent le plomb et explosent à la fin)." },
  { id: "idol", name: "Idole sinistre", cost: 120, lv: 1, max: 4, start: 1, every: 3, use: "near", desc: "Près du chemin : renvoie en arrière une bulle sur 4 qui entre dans son rayon, pendant 2 manches (niveau 12 : peut assommer les dirigeables)." },
  { id: "pickles", name: "Bocal de cornichons", cost: 100, lv: 1, max: 4, start: 2, every: 4, use: "tower", desc: "Sur une tour : +1 dégât mais tire 33 % moins vite, pendant 5 manches." },
  { id: "figure", name: "Figurine rare", cost: 650, lv: 2, max: 1, start: 1, every: 4, use: "point", desc: "Un objet de collection posé sur la carte : sa valeur monte à chaque manche (+10 % jusqu'à la 30, +5 % jusqu'à la 81, +2 % ensuite). Clique dessus pour la revendre 95 %. Interdite en déflation et CHIMPS." },
  { id: "potion", name: "Potion de clairvoyance", cost: 200, lv: 3, max: 2, start: 1, every: 10, use: "tower", desc: "Sur une tour qui attaque : voit les camouflées pendant 5 manches (niveau 14 : 10 manches et +20 % de portée)." },
  { id: "glue", name: "Tube de super-colle", cost: 150, lv: 4, max: 3, start: 2, every: 4, use: "path", desc: "Sur le chemin : ralentit de 50 % pendant 24 s les 100 prochaines bulles (pas les dirigeables avant le niveau 17), 4 manches au plus." },
  { id: "stone", name: "Pierre à aiguiser", cost: 200, lv: 5, max: 3, start: 1, every: 5, use: "sharp", desc: "Sur une tour à projectiles tranchants : +1 perçage pendant 10 manches (+2 au niveau 15)." },
  { id: "cape", name: "Vieille cape de héros", cost: 1750, lv: 6, max: 3, start: 1, every: 7, use: "dart", desc: "Sur un lance-fléchettes de palier 2 au plus : il devient un super-héros (améliorable jusqu'au palier 3)." },
  { id: "blades", name: "Piège à lames", cost: 650, lv: 7, max: 4, start: 1, every: 5, use: "path", desc: "Sur le chemin : au premier contact, déclenche un maelström de lames (super maelström au niveau 15 : 2 dégâts, éclate le plomb)." },
  { id: "fire", name: "Bouteille de feu", cost: 600, lv: 8, max: 3, start: 2, every: 2, use: "tower", desc: "Sur une tour : un esprit de feu tourne autour et crache des flammes qui brûlent, pendant 5 manches (10 au niveau 16)." },
  { id: "fert", name: "Engrais", cost: 300, lv: 9, max: 4, start: 1, every: 3, use: "farm", desc: "Sur une ferme : cristaux +20 % pendant 4 manches." },
  { id: "rabbit", name: "Lapin de compagnie", cost: 2000, lv: 10, max: 2, start: 1, every: 3, use: "range", desc: "Posé à portée du marchand. Il ne fait rien… jusqu'au 4e : les quatre fusionnent en lapin tueur." },
  { id: "rejuv", name: "Potion de jouvence", cost: 2000, lv: 11, max: 2, start: 1, every: 5, use: "now", desc: "Recharge toutes les capacités (sauf celles des parangons) et rend 50 vies." },
  { id: "genie", name: "Génie en bouteille", cost: 2000, lv: 12, max: 2, start: 1, every: 5, use: "point", desc: "Un génie vole en 8 autour de l'endroit choisi pendant 2 manches et lance du plasma (deux jets au niveau 18)." },
  { id: "totem", name: "Totem de puissance", cost: 26000, lv: 20, max: 2, start: 2, every: 1, use: "point", desc: "Posé sur la carte, il donne 2 000 de puissance au prochain parangon, qui l'absorbe." },
];

/* ---------- Parangons ----------
   Une statistique par degré (formules de BTD6) : dégâts ×(1 + 1 % par degré) + 1 par 10 degrés,
   perçage ×(1 + 1 % par degré) + 0,1 par degré, temps entre deux tirs ÷ (1 + 0,01 × √(50D − 50)). */

export const PARAGONS = {
  // ---- primaires
  dart: {
    name: "Maître du plasma suprême", cost: 150000, range: 200, camo: true,
    desc: "Lance trois grosses boules de plasma qui rebondissent sur les bords de la carte et se brisent en petites boules rebondissantes. Dégâts bonus contre les céramiques. Pas de capacité.",
    atk: { main: { shot: "dart", ball: true, plasma: true, edgeBounce: true, multi: 3, spread: 0.25, rate: 1.6, dmg: 30, ceram: 60, moab: 20, pierce: 120, kind: "energy", lead: true, black: true, speed: 420, r: 8, lifeK: 3,
      frags: { n: 8, dmg: 10, ceram: 20, pierce: 20, kind: "energy", lead: true, ball: true, plasma: true, edgeBounce: true, speed: 360, r: 1 } } },
  },
  boomerang: {
    name: "Glaive souverain", cost: 375000, range: 175, camo: true, abilities: ["p_overcharge"],
    desc: "Des glaives qui ricochent de bulle en bulle, et un anneau de glaives qui tourne autour de lui. Capacité Surcharge : cadence jusqu'à ×2,87 pendant 30 s. Passif : toutes tes autres tours primaires (parangons compris) attaquent 11,1 % plus vite.",
    keys: { buff: { global: true, only: "primary", rateMul: 0.111 } },
    atk: {
      main: { shot: "dart", bounce: true, multi: 2, spread: 0.2, rate: 5, dmg: 20, moab: 40, ceram: 20, pierce: 60, kind: "sharp", lead: true, black: true, speed: 650, r: 3 },
      orbit: { shot: "ring", radius: 70, rate: 8, dmg: 25, moab: 50, pierce: 999, kind: "sharp", lead: true, black: true, orbitFx: true },
    },
  },
  tack: {
    name: "Creuset d'acier et de flammes", cost: 200000, range: 140, camo: true, abilities: ["p_eruption", "p_meteor"], startCD: true,
    desc: "Un anneau de lames enflammées qui tourne sans arrêt. Capacités (en recharge à l'achat) : Maelström-éruption (jets 2,5 fois plus longs et un grand anneau de flammes) et Impact de météore (sur la bulle que tu choisis).",
    atk: {
      main: { shot: "burst", spin: 4, multi: 8, rate: 14, dmg: 12, moab: 20, pierce: 20, kind: "fire", lead: true, black: true, speed: 480, lifeK: 0.9, dot: { dmg: 5, moab: 15, every: 0.5, t: 2, kind: "fire" } },
    },
  },
  bomb: {
    name: "Bunker de missiles d'oblitération", cost: 600000, range: 200, camo: true, abilities: ["p_isabm"], keys: { blitz: true, isabmLives: true },
    desc: "Missiles à tête chercheuse qui se divisent en grappes. Capacité Missile ultime : le haut du bunker part sur la cible que tu choisis (recharge 30 s, jusqu'à 10 s de moins quand tu perds des vies). Passif Tempête tactique : si une bulle passe, toutes les bulles de la carte sautent et les dirigeables prennent cher.",
    atk: { main: { shot: "bomb", seek: true, multi: 2, spread: 0.3, rate: 1.6, dmg: 120, moab: 500, pierce: 80, splash: 55, kind: "explosive", black: true, stun: 1, stunMoab: 0.25, speed: 360, near: 600, cluster: { n: 8, dmg: 30, pierce: 20, splash: 30, recur: true } } },
  },
  ice: {
    name: "Héraut du givre éternel", cost: 300000, range: 165, camo: true, slowAura: 0.5, abilities: ["p_eclipse"],
    desc: "Alterne des rayons de glace et un rugissement de blizzard. Capacité Éclipse de Fimbulvetr : il cesse de tirer, charge, puis frappe le sol : gèle presque tout 10 s (colosses 5 s) et met le permagel sur les dirigeables.",
    atk: {
      main: { shot: "beam", multi: 2, rate: 4, dmg: 30, moab: 40, pierce: 15, kind: "cold", lead: true, freezeHit: 1, beamW: 4 },
      roar: { shot: "pulse", rate: 0.5, dmg: 20, pierce: 400, kind: "cold", freezeHit: 2, moabSlow: 0.5, lead: true },
    },
  },
  // ---- militaires
  buccaneer: {
    name: "Navarque des mers", cost: 550000, range: 190, camo: true, income: 3200,
    desc: "Un porte-avions : canons, avions, et un harpon qui attrape un dirigeable (colosses compris) jusqu'à 2 fois par manche, toutes les 30 s (sans crédits). +3 200 crédits par manche. Navires, sous-marins et as du ciel tirent 17,65 % plus vite.",
    keys: { buff: { global: true, only: ["sub", "buccaneer", "ace", "h_abysse"], rateMul: 0.1765 } },
    atk: {
      main: { shot: "bomb", multi: 4, spread: 0.18, rate: 3, dmg: 40, moab: 80, pierce: 40, splash: 30, kind: "explosive", black: true, speed: 650 },
      grape: { shot: "dart", multi: 10, spread: 0.12, rate: 2, dmg: 10, pierce: 6, kind: "fire", lead: true, speed: 600, dot: { dmg: 10, every: 1, t: 3, kind: "fire" } },
      planes: { shot: "summon", summon: "plane", n: 6, life: 9999, rate: 0.5 },
      hook: { shot: "vine", rate: 1 / 30, moabs: true, maxRbe: 1e9, noCash: true, perRound: 2 },
    },
  },
  ace: {
    name: "Vaisseau Goliath", cost: 900000, range: 9999, camo: true, orbit: 170, abilities: ["p_carpet"],
    desc: "Un vaisseau géant qui survole la carte en tirant des salves de missiles. Capacité Tapis de bombes : trois petits vaisseaux lâchent chacun 8 explosifs le long de la ligne que tu traces (assomment tout sauf les colosses).",
    atk: {
      main: { shot: "bomb", seek: true, multi: 6, spread: 0.35, rate: 3, dmg: 200, moab: 600, pierce: 30, splash: 45, kind: "explosive", black: true, speed: 600, near: 9999 },
      guns: { shot: "burst", multi: 12, rate: 4, dmg: 25, moab: 40, pierce: 15, kind: "normal", lead: true, speed: 700, near: 240 },
    },
  },
  sub: {
    name: "Noyau de siège nautique", cost: 400000, range: 175, camo: true, abilities: ["p_finalstrike"], keys: { submerge: true },
    desc: "Tire des missiles. En mode Plongée (ciblage) : éclate les bulles proches, recharge toutes les capacités 20 % plus vite et donne +2 dégâts et +2 perçage à tes sous-marins. Capacité Frappe finale : se coupe 15 s, puis tire trois missiles nucléaires qui laissent des flaques radioactives.",
    atk: {
      main: { shot: "bomb", seek: true, multi: 3, spread: 0.3, rate: 3, dmg: 120, moab: 400, pierce: 40, splash: 45, kind: "explosive", black: true, speed: 550, near: 9999 },
      darts: { shot: "dart", seek: true, multi: 3, rate: 8, dmg: 20, moab: 30, pierce: 8, kind: "fire", lead: true, speed: 800 },
      sonar: { shot: "ring", sub: true, radius: 110, rate: 3, dmg: 40, moab: 80, pierce: 200, kind: "normal", lead: true, decamo: true },
    },
  },
  sniper: {
    name: "Araignée", cost: 800000, range: 9999, camo: true, abilities: ["p_ammoswap", "p_singleout"], keys: { crates: 10, crateValue: 2000 },
    desc: "Des tirs lents et perçants qui assomment et libèrent des éclats à tête chercheuse. Capacités : Changement de munitions (une fois par manche : +3 perçage, dégâts ×2, les éclats assomment même les colosses) et Élimination (jusqu'à 3 fois par manche : un tir qui détruit la bulle la plus forte). Passif : 10 caisses de 2 000 crédits par manche à ramasser.",
    atk: { main: { shot: "hitscan", rate: 1, dmg: 600, moab: 1200, pierce: 6, kind: "normal", lead: true, black: true, stun: 1, stunMoab: 0.4, frags: { n: 8, seek: true, dmg: 40, moab: 60, pierce: 4, kind: "normal", lead: true, speed: 500, stun: 0.5 } } },
  },
  // ---- magie
  ninja: {
    name: "Ombre ascendante", cost: 500000, range: 180, camo: true,
    desc: "Shurikens à tête chercheuse et bombes aveuglantes qui assomment. Pas de capacité. Passif : toutes les tours voient les camouflées, les bulles (sauf les colosses) avancent deux fois moins vite, et les dirigeables apparaissent avec 25 % de PV en moins.",
    keys: { buff: { global: true, camo: true }, shadow: true },
    atk: {
      main: { shot: "dart", seek: true, multi: 6, spread: 0.25, rate: 10, dmg: 20, moab: 35, pierce: 12, kind: "sharp", lead: true, speed: 800 },
      flash: { shot: "bomb", rate: 0.6, dmg: 50, moab: 150, pierce: 100, splash: 70, kind: "explosive", black: true, stun: 1.5, stunMoab: 0.5, speed: 500 },
    },
  },
  wizard: {
    name: "Mage parfait", cost: 800000, range: 200, camo: true, abilities: ["p_phoenixboom", "p_metamorph"], keys: { graveCap: 100000 },
    desc: "Ses sorts relèvent les bulles éclatées en morts-vivants ; chaque bulle éclatée à sa portée remplit sa réserve de mana. Capacités (une seule active à la fois, chacune vide toute la mana) : Explosion du phénix (une grande zone en feu 30 s et une forteresse morte-vivante par 9 000 mana) et Métamorphose arcanique (forme de feu et cascade de flammes).",
    atk: {
      main: { shot: "dart", seek: true, multi: 3, spread: 0.2, rate: 6, dmg: 40, moab: 60, pierce: 25, kind: "magic", lead: true, black: true, speed: 750 },
      necro: { shot: "walker", rate: 3, dmg: 20, pierce: 30, kind: "magic", life: 10, speed: 90 },
      cascade: { shot: "dart", needMorph: true, multi: 5, spread: 0.5, rate: 20, dmg: 30, moab: 40, pierce: 10, kind: "fire", speed: 420, lifeK: 1 },
    },
  },
  druid: {
    name: "Racine de toute nature", cost: 475000, range: 180, camo: true, abilities: ["p_wrath"], keys: { roundBonus: 2500 },
    desc: "Des épines qui ricochent de bulle en bulle. Capacité Colère primordiale (recharge 9 s) : bascule entre la forme élémentaire et la forme colérique (beaucoup plus de dégâts, +35 % de portée, tir plus serré), qui vide 1 % de tes crédits par seconde (1 000 à 10 000) et coupe les revenus des tours. Passif : crédits en fin de manche et à chaque colosse éclaté.",
    atk: { main: { shot: "dart", bounce: true, multi: 6, spread: 0.35, rate: 8, dmg: 15, moab: 25, pierce: 15, kind: "sharp", lead: true, speed: 600 } },
  },
  // ---- soutien
  engineer: {
    name: "Maître bâtisseur", cost: 650000, range: 165, camo: true, abilities: ["p_glove"],
    desc: "Tire trois clous à la fois et se surcadence un peu plus à chaque manche. Construit à tour de rôle trois méga-tourelles (feu, mitrailleuse, laser) qui explosent quand elles s'éteignent. Capacité Gant de puissance : un énorme surcadençage sur la tour de ton choix (parangons compris, pas lui-même), et un plus court sur les tours proches.",
    keys: { selfUltra: true },
    atk: {
      main: { shot: "dart", multi: 3, spread: 0.1, rate: 14, dmg: 18, moab: 30, pierce: 15, kind: "normal", lead: true, black: true, speed: 900 },
      sentries: { shot: "summon", summon: "megasentry", n: 1, life: 40, rate: 1 / 12 },
    },
  },
  spike: {
    name: "Usine de méga-munitions", cost: 750000, range: 190, camo: true, abilities: ["p_burst", "p_spikegeddon"],
    desc: "Pose des mines et des pointes sur le chemin (même ciblage que l'usine). Capacités : Rafale contrôlée (cadence ×4 pendant 15 s, une fois par manche) et Pointes partout (pose des petites mines tout le long du chemin ; relance-la pour toutes les faire sauter).",
    atk: {
      main: { shot: "pile", rate: 4, dmg: 25, moab: 50, pierce: 40, kind: "sharp", lead: true, black: true, life: 60, mine: { dmg: 800, splash: 60 } },
      spikes: { shot: "pile", rate: 6, dmg: 10, moab: 20, pierce: 60, kind: "sharp", lead: true, life: 60 },
    },
  },
};

// Puissance nécessaire pour un degré (formule de BTD6 ; le degré 100 demande 200 000).
export function paragonPowerFor(D) {
  if (D <= 1) return 0;
  if (D >= 100) return 200000;
  return Math.round((50 * D ** 3 + 5025 * D ** 2 + 168324 * D + 843000) / 600);
}
export function paragonDegree(power) {
  if (power >= 200000) return 100;
  let d = 1;
  while (d < 99 && paragonPowerFor(d + 1) <= power) d++;
  return d;
}
