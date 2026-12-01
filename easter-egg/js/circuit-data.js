// js/circuit-data.js — missions de « Coupe-Circuit » (infiltration en vue de dessus façon Intravenous).
// Cartes en texte, une case = 32 px :
//   #  mur            .  sol             (espace) vide
//   @  départ         X  sortie (ouverte quand les objectifs sont remplis)
//   D  porte          L  porte verrouillée (crochetage ou tir dans la serrure)
//   v  conduit d'aération (le joueur seul, à quatre pattes : invisible et silencieux)
//   g  vitre (on voit et la lumière passe à travers ; une balle la brise)
//   *  lampe          =  disjoncteur (coupe les lampes et les caméras les plus proches)
//   o  bouteille      h  kit de soin      m  chargeur de pistolet      $  renseignements (bonus)
//   H  terminal à pirater (objectif)      T  cible à neutraliser (objectif)
//   p  garde au pistolet · r  garde en armure (fusil) · u  ouvrier désarmé · c  caméra
//   En majuscule (P, R, U) : le personnage fait une ronde au lieu de garder son poste.

export const LEVELS = [
  {
    name: "Chambre froide Kessler",
    brief: "Un entrepôt frigorifique du port. Copie les registres de livraison sur le terminal (H) puis repars par la sortie (X). Les gardes sont peu nombreux : profites-en pour apprendre à jouer avec la lumière.",
    floor: ["#252f39", "#2c3947"], wall: "#00f0ff", ambient: 0.07, par: 150,
    map: [
      "############################################",
      "#........#...........#.........#...........#",
      "#..@.....#.....*.....#....*....#.....*.....#",
      "#........D...........D....P....D.....H.....#",
      "#........#.....p.....#.........#...........#",
      "####.#####...........#####L######.......=..#",
      "#vvvv....#####D#######.........#####.#######",
      "#v##v.........................*.........u..#",
      "#v##.......*.........=...............p.....#",
      "#v####L#####.....##########D#####..........#",
      "#v#.......#......#...........#..#####......#",
      "#vvv...X..#..o...#....r......#....*........#",
      "#.........#......#....*......#.............#",
      "############################################",
    ],
  },
  {
    name: "Clinique du docteur Varga",
    brief: "Une clinique de greffes clandestines. Neutralise le docteur Varga (T), en vie de préférence, puis sors par le conduit qui mène au parking (X).",
    floor: ["#2c2c40", "#34344e"], wall: "#5dffb0", ambient: 0.06, par: 200,
    map: [
      "##############################################",
      "#.....#..........#..............#............#",
      "#.@...D....*.....#......*.......#.....*......#",
      "#.....#..........D..............D............#",
      "#.....#....p.....#.....U........#.....T......#",
      "#..o..####D#######..............#.....p......#",
      "#.....#.........###########D#####.........=..#",
      "###D###....*....#.........#.....######L#######",
      "#...............D....*....#..*..#............#",
      "#..=......u.....#.........#.....D.....*......#",
      "#.........h.....#....p....#..r..#............#",
      "####vvvvvvvvvv###########D#######.....P......#",
      "#..........v.................*...............#",
      "#....X.....v.......m.........................#",
      "#..........v.......................=.........#",
      "##############################################",
    ],
  },
  {
    name: "Datacentre Ferroglyphe",
    brief: "Des baies de serveurs, des caméras et des vitres partout. Pirate le serveur central (H). Une caméra qui te repère déclenche l'alarme : coupe-leur le courant ou détruis-les.",
    floor: ["#1e2840", "#25324e"], wall: "#b026ff", ambient: 0.05, par: 230,
    map: [
      "################################################",
      "#......#.........g.........#.........#.........#",
      "#..@...#....*....g....*....#....*....#....*....#",
      "#......D.........g....c....D.........L....H....#",
      "#......#....p....g.........#....r....#.........#",
      "#..o...#.........D.........#.........#....r....#",
      "###D#######D###########D#########D####.........#",
      "#.....................*........................#",
      "#..=.........c...........U............*....=...#",
      "#vvvvvv###########D#############D#######...h...#",
      "#.....v#.........#.........#.........#.........#",
      "#..X..v#....*....#....*....#....*....#.........#",
      "#.....vv....P....D....u....#....$....#....c....#",
      "#......#.........#.........L.........#.........#",
      "################################################",
    ],
  },
  {
    name: "Quais du Levant",
    brief: "Des hangars et des bureaux vitrés sur les quais. Le contrebandier Osei (T) attend une livraison : il ne doit pas repartir. Les gardes en armure portent des fusils.",
    floor: ["#2f2c25", "#39342a"], wall: "#ff9a3d", ambient: 0.05, par: 260,
    map: [
      "##################################################",
      "#.......#..............g.............#...........#",
      "#..@....#......*.......g......*......#.....*.....#",
      "#.......D..............g.............D...........#",
      "#..o....#.....R........D.......r.....#.....T.....#",
      "#.......#..............g.............#...........#",
      "###D#####..............g......p......####.#####L##",
      "#...........######D######################.#......#",
      "#....*......#...........#...............#.#..*...#",
      "#...........#.....*.....#.......*.......D.D..r...#",
      "###.#####...#...........g...............#.#......#",
      "#vvv#...#...#.....u.....g.......U.......#.#......#",
      "#v###...#...#...........#...............#.###D####",
      "#v#.....D...####D########...............#........#",
      "#v#..X..#...............=.......c.......L...=....#",
      "#vvv....#.....h.........................#....$...#",
      "##################################################",
    ],
  },
  {
    name: "Tour Halcyon",
    brief: "Le dernier étage de la tour. Vide le coffre de données (H) et neutralise le directeur Halcyon (T). Caméras, gardes en armure et ouvriers partout : à toi de voir si tu passes en silence.",
    floor: ["#312336", "#3b2a43"], wall: "#ff2a6d", ambient: 0.05, par: 320,
    map: [
      "####################################################",
      "#......#..........#...........#........#...........#",
      "#..@...#....*.....#.....*.....#...*....#.....*.....#",
      "#......D..........L...........D........D.....T.....#",
      "#..o...#....p.....#.....r.....#...c....#.....r.....#",
      "#......#..........#...........#........#...........#",
      "###D####....=.....###D#########D########.....p.....#",
      "#.................................*......####D######",
      "#..*.....c.......U.......*...........r...#.........#",
      "#.......................................=#....H....#",
      "####D######gggggg####D#####vvvvvvv######.#.........#",
      "#.........#..........#....#v#.....#......L.........#",
      "#....*....#....*.....#.$..vv#..*..#..R...#....*....#",
      "#.........#....P.....#....#.#.....#......#.........#",
      "#..X......D..........D....#.D.....D......#....c....#",
      "#.........#....h.....#....#.#.....#......#.........#",
      "####################################################",
    ],
  },
];

// Armes du joueur. mag : balles par chargeur. Le silencieux n'est pas muet : il fait moins de bruit, pas zéro.
export const WEAPONS = {
  pistol: { name: "Pistolet silencieux", mag: 12, rate: 0.26, dmg: 55, noise: 170, spread: 0.035, reload: 1.2, auto: false },
  rifle: { name: "Fusil d'assaut", mag: 30, rate: 0.1, dmg: 40, noise: 650, spread: 0.08, reload: 1.7, auto: true },
  taser: { name: "Taser", mag: 1, rate: 0.9, dmg: 0, noise: 60, spread: 0.01, reload: 0.9, auto: false },
};

// Équipement à choisir avant chaque mission, avec un budget de points.
export const GEAR = [
  { id: "mag", name: "Chargeur de pistolet", desc: "+1 chargeur de 12 balles.", cost: 1, max: 3 },
  { id: "bottle", name: "Bouteille", desc: "+1 bouteille à lancer pour attirer un garde.", cost: 1, max: 3 },
  { id: "medkit", name: "Kit de soin", desc: "+1 kit (A : rend 45 PV en 1,5 s).", cost: 2, max: 2 },
  { id: "picks", name: "Crochets pro", desc: "Crochetage deux fois plus rapide.", cost: 2, max: 1 },
  { id: "soles", name: "Semelles feutrées", desc: "Courir fait moitié moins de bruit.", cost: 2, max: 1 },
  { id: "taser", name: "Taser", desc: "2 charges (touche 3) : assomme net, à distance.", cost: 3, max: 1 },
];
export const BUDGET = { normal: 6, hard: 5 };

export const DIFFS = {
  normal: { name: "Normal", detect: 1, react: 0.5, aim: 0.09, dmg: 1, mult: 1 },
  hard: { name: "Difficile", detect: 1.45, react: 0.32, aim: 0.05, dmg: 1.35, mult: 1.5 },
};
