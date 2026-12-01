// js/legend-data.js — données de « La Légende des Éclats » (aventure vue de dessus façon A Link to the Past + Randomizer).
// Monde, intérieurs, donjons, emplacements d'objets (avec leur logique d'accès), réserve d'objets et placement classique.
// Univers, personnages et noms originaux.
//
// Une carte est une grille de « salles » de 16 × 11 cases. Caractères :
//   #  arbre (mur extérieur)        T  roche / mur de donjon     .  sol          :  chemin        ,  fleurs (déco)
//   ~  eau (palmes)                 b  buisson (épée)            R  gros rocher (gants)         c  mur fissuré (bombes)
//   h  gouffre (infranchissable)    O  ancre du grappin          =  pont         p  pot (épée)
//   C  coffre de l'emplacement      Y  coffre à petite clé       Z  coffre à grande clé
//   L  porte verrouillée (petite clé) M  grande porte (grande clé) E  œil (à toucher à l'arc)  X  herse (ouverte par l'œil)
//   F  sceau de la tour (3 éclats)  D  façade (bâtiment)         H  maison         s  panneau (indice)
//   S  comptoir (objet en vente)    P  bombes en vente           Q  flèches en vente  U  potion en vente
//   W  apparition du boss           1-9  porte (passage vers une autre carte)
//   Ennemis : g gelée · m soldat · a archer · v chauve-souris · n chevalier · u tourelle

export const RW = 16;   // largeur d'une salle (cases)
export const RH = 11;   // hauteur d'une salle

/* ================= Objets ================= */

export const ITEMS = {
  epee:      { name: "Épée", prog: true, icon: "⚔", desc: "Coupe les buissons et frappe. La deuxième devient l'Épée de lumière (dégâts doublés)." },
  arc:       { name: "Arc", prog: true, icon: "🏹", desc: "Tire des flèches. Touche les yeux de cristal qui ouvrent les herses." },
  bombes:    { name: "Sac de bombes", prog: true, icon: "💣", desc: "Pose des bombes qui font sauter les murs fissurés." },
  grappin:   { name: "Grappin", prog: true, icon: "🪝", desc: "S'accroche aux ancres et te tire par-dessus les gouffres." },
  gants:     { name: "Gants de force", prog: true, icon: "🧤", desc: "Soulèvent les gros rochers." },
  palmes:    { name: "Palmes", prog: true, icon: "🩴", desc: "Pour nager dans l'eau profonde." },
  lanterne:  { name: "Lanterne", prog: true, icon: "🏮", desc: "Éclaire les salles obscures." },
  fragment:  { name: "Fragment de cœur", icon: "♥", desc: "4 fragments = 1 cœur de plus." },
  rubis50:   { name: "50 rubis", icon: "◆", desc: "" },
  rubis100:  { name: "100 rubis", icon: "◆", desc: "" },
  flacon:    { name: "Flacon de fée", icon: "🧚", desc: "Te relève une fois quand tu tombes (se remplit à la boutique)." },
  tunique:   { name: "Tunique d'azur", icon: "🧥", desc: "Divise par deux les dégâts reçus." },
  bouclier:  { name: "Bouclier miroir", icon: "🛡", desc: "Bloque aussi les projectiles magiques." },
  carquois:  { name: "Grand carquois", icon: "➶", desc: "Porte 60 flèches et 20 bombes." },
};
export const PROG_ITEMS = ["epee", "epee", "arc", "bombes", "grappin", "gants", "palmes", "lanterne"];
export const FILLERS = ["fragment", "fragment", "fragment", "fragment", "fragment", "fragment", "fragment", "fragment",
  "rubis50", "rubis50", "rubis50", "rubis100", "rubis100", "flacon", "tunique", "bouclier", "carquois"];
// Objets utilisables (dans l'ordre du sélecteur)
export const USE_ITEMS = ["arc", "bombes", "grappin", "lanterne"];

/* ================= Emplacements et logique ================= */

// need : objets nécessaires (tous). "epee2" = les deux épées.
export const REGIONS = {
  depart: { name: "Bourg des Brumes", need: [] },
  prairie: { name: "Prairie des Vents", need: [] },
  ruines: { name: "Ruines de l'Est", need: [] },
  plage: { name: "Plage d'Argent", need: [] },
  crique: { name: "Crique aux Cristaux", need: [] },
  lac: { name: "Lac Néon", need: [] },
  marais: { name: "Marais Bleu", need: [] },
  foret: { name: "Forêt Murmurante", need: ["epee"] },
  montagne: { name: "Monts de Fer", need: ["gants"] },
  tour: { name: "Plateau de la Tour", need: ["gants", "grappin"] },
  d1: { name: "Sanctuaire Vert", need: ["epee"] },
  d2: { name: "Temple Noyé", need: ["palmes"] },
  d3: { name: "Forteresse de Roc", need: ["gants"] },
};
export const LOCATIONS = [
  { id: "maison",    name: "Maison du héros (coffre)", region: "depart", need: [] },
  { id: "village",   name: "Bourg des Brumes (coffre)", region: "depart", need: [] },
  { id: "boutique",  name: "Boutique du Bourg (comptoir, 60 rubis)", region: "depart", need: [], shop: 60 },
  { id: "prairie",   name: "Prairie des Vents", region: "prairie", need: [] },
  { id: "plage_garde", name: "Plage d'Argent (coffre gardé)", region: "plage", need: [] },
  { id: "plage_ilot", name: "Plage d'Argent (îlot du gouffre)", region: "plage", need: ["grappin"] },
  { id: "crique",    name: "Crique aux Cristaux (derrière le rocher)", region: "crique", need: ["gants"] },
  { id: "ruines_alcove", name: "Ruines de l'Est (mur fissuré)", region: "ruines", need: ["bombes"] },
  { id: "ruines_grotte", name: "Ruines de l'Est (grotte obscure)", region: "ruines", need: ["lanterne"] },
  { id: "foret",     name: "Forêt Murmurante (clairière)", region: "foret", need: [] },
  { id: "marais",    name: "Marais Bleu (île)", region: "marais", need: ["palmes"] },
  { id: "lac_ilot",  name: "Lac Néon (îlot)", region: "lac", need: ["palmes"] },
  { id: "montagne_ouest", name: "Monts de Fer (alcôve fissurée)", region: "montagne", need: ["bombes"] },
  { id: "montagne_corniche", name: "Monts de Fer (corniche)", region: "montagne", need: ["grappin"] },
  { id: "gouffre",   name: "Bord du Gouffre", region: "montagne", need: [] },
  { id: "d1_a", name: "Sanctuaire Vert : entrée", region: "d1", need: [] },
  { id: "d1_b", name: "Sanctuaire Vert : salle de l'œil", region: "d1", need: ["arc"] },
  { id: "d1_c", name: "Sanctuaire Vert : salle de la grande clé", region: "d1", need: [] },
  { id: "d1_d", name: "Sanctuaire Vert : îlot du gouffre", region: "d1", need: ["grappin"] },
  { id: "d2_a", name: "Temple Noyé : entrée", region: "d2", need: [] },
  { id: "d2_b", name: "Temple Noyé : bassin", region: "d2", need: [] },
  { id: "d2_c", name: "Temple Noyé : alcôve fissurée", region: "d2", need: ["lanterne", "bombes"] },
  { id: "d3_a", name: "Forteresse de Roc : entrée", region: "d3", need: [] },
  { id: "d3_b", name: "Forteresse de Roc : gouffre", region: "d3", need: ["grappin"] },
  { id: "d3_c", name: "Forteresse de Roc : salle obscure", region: "d3", need: ["bombes", "lanterne"] },
];
// Les boss gardent chacun un éclat (emplacement fixe) ; la tour demande les trois.
export const BOSSES = {
  d1: { name: "Gardien de Mousse", need: ["epee"], shard: 1 },
  d2: { name: "Œil des Brumes", need: ["epee", "lanterne", "arc"], shard: 2 },
  d3: { name: "Mâchoire de Roc", need: ["epee", "bombes", "lanterne"], shard: 3 },
  tour: { name: "L'Archonte", need: ["epee2", "arc", "grappin"], final: true },
};

// Placement « classique » (non mélangé), jouable dans l'ordre.
export const VANILLA = {
  maison: "epee", village: "rubis50", boutique: "bombes", prairie: "fragment", plage_garde: "lanterne", plage_ilot: "fragment",
  crique: "rubis100", ruines_alcove: "palmes", ruines_grotte: "gants", foret: "fragment", marais: "fragment", lac_ilot: "fragment",
  montagne_ouest: "fragment", montagne_corniche: "epee", gouffre: "bouclier",
  d1_a: "rubis50", d1_b: "fragment", d1_c: "arc", d1_d: "rubis100",
  d2_a: "grappin", d2_b: "tunique", d2_c: "fragment",
  d3_a: "rubis50", d3_b: "flacon", d3_c: "carquois",
};

/* ================= Le monde (4 × 3 écrans) ================= */

// Chaque écran : rows (11 × 16), chests (ids d'emplacement des coffres C, dans l'ordre de lecture), pal (palette).
const OW = [
  // ---- rangée du haut : les Monts de Fer et la Tour
  [
    { pal: "mont", name: "Monts de Fer (ouest)", chests: ["montagne_ouest"], rows: [
      "################",
      "#TTTTTTTTTTTTTT#",
      "#T.DDDD...TTTTT#",
      "#T.DD7D...T.C.T#",
      "#T........TTcTT.",
      "#T.....n........",
      "#T..............",
      "#T..,......,...#",
      "#T............T#",
      "#TTTTTTTTTTTTTT#",
      "################"] },
    { pal: "mont", name: "Monts de Fer", chests: ["montagne_corniche"], rows: [
      "################",
      "#TTTTTTTTTTTTTT#",
      "#T...hhhhh....T#",
      "#T..OhOC.h....T#",
      ".....hhhhh......",
      "................",
      "......m.........",
      "#T.....,.....,T#",
      "#T............T#",
      "#TTTTT....TTTTT#",
      "#######..#######"] },
    { pal: "mont", name: "Bord du Gouffre", chests: ["gouffre"], rows: [
      "################",
      "#TTTTTThhhhhTTT#",
      "#T.C...hhhhh..T#",
      "#T.....hhhhh..T#",
      "..m....hhhhh....",
      "......OhhhhhO...",
      ".......hhhhh....",
      "#T.....hhhhh..T#",
      "#T.....hhhhh..T#",
      "#TTTTTThhhhhTTT#",
      "################"] },
    { pal: "tour", name: "Plateau de la Tour", chests: [], rows: [
      "################",
      "#....DDDDDD....#",
      "#....DDDDDD....#",
      "#....DDD8DD....#",
      "........F......#",
      "...............#",
      "....,......,...#",
      "#..n.......n...#",
      "#..............#",
      "#..,........,..#",
      "################"] },
  ],
  // ---- rangée du milieu
  [
    { pal: "foret", name: "Forêt Murmurante", chests: ["foret"], rows: [
      "################",
      "#.,...DDDD..,..#",
      "#.....DDDD.....#",
      "#..,..DD3D...b##",
      "#.....::::...b..",
      "#..g..::.....b..",
      "#.C...::..g..b..",
      "#..,......,..b##",
      "#.#...,..#.....#",
      "#....#.......,.#",
      "################"] },
    { pal: "prairie", name: "Prairie des Vents", chests: ["prairie"], signs: [1], rows: [
      "#######RR#######",
      "#..,...::....,.#",
      "#.....:::...C..#",
      "#..m..::...s.,.#",
      "...:::::::::::::",
      "::::::..g.....::",
      "...::::::::::...",
      "#..,....::.....#",
      "#...m...::..,..#",
      "#.......::.....#",
      "#######::#######"] },
    { pal: "bourg", name: "Bourg des Brumes", chests: ["village"], signs: [0], rows: [
      "################",
      "#.HHHH,...HHHH.#",
      "#.HHHH....HHHH.#",
      "#.HH1H.s..HH2H.#",
      "..::::::::::::..",
      ".:::.C...g.....:",
      "..::...,....:...",
      "#..,...::....,.#",
      "#.b....::...b..#",
      "#......::......#",
      "#######::#######"] },
    { pal: "ruines", name: "Ruines de l'Est", chests: ["ruines_alcove"], rows: [
      "################",
      "#.TTTTT..TTTTT.#",
      "#.T.C.T..T6TTT.#",
      "#.T...T........#",
      "..TTcTT........#",
      "...........n...#",
      "...,...........#",
      "#......,.......#",
      "#..b.......b...#",
      "#.....m........#",
      "################"] },
  ],
  // ---- rangée du bas
  [
    { pal: "marais", name: "Marais Bleu", chests: ["marais"], rows: [
      "################",
      "#..~~~~~~~..,..#",
      "#.~~~~~~~~~....#",
      "#.~~~...~~~..g.#",
      "#.~~~.C.~~~.....",
      "#.~~~...~~~.....",
      "#.~~~~~~~~~.....",
      "#..~~~~~~~..,..#",
      "#....,.....b...#",
      "#..g.......,...#",
      "################"] },
    { pal: "lac", name: "Lac Néon", chests: ["lac_ilot"], signs: [2], rows: [
      "#######::#######",
      "#......::...s..#",
      "#.~~~~~~~~~~~~.#",
      "#.~~DDDD~~~~~~.#",
      "..~~DD4D~~~C~~..",
      "..~~~..~~~~~~~..",
      "..~~~~~~~~~~~~..",
      "#.~~~~~~~~~~~~.#",
      "#......,....g..#",
      "#..,.......,...#",
      "################"] },
    { pal: "plage", name: "Plage d'Argent", chests: ["plage_ilot", "plage_garde"], rows: [
      "#######::#######",
      "#.....::.......#",
      "#..m..::..hhhhh#",
      "#.....::.Oh.C.h#",
      "......::..hO..h.",
      "......::..hhhhh.",
      "..g...::........",
      "#.....::.......#",
      "#..C..::..m....#",
      "#.....::.......#",
      "################"] },
    { pal: "plage", name: "Crique aux Cristaux", chests: ["crique"], rows: [
      "################",
      "#.....,..TTTTTT#",
      "#........T.C..T#",
      "#..g.....T....T#",
      ".........TTRTTT#",
      "...............#",
      "..,............#",
      "#.....~~~~.....#",
      "#....~~~~~~..m.#",
      "#.....~~~~.....#",
      "################"] },
  ],
];

/* ================= Intérieurs et donjons ================= */

const WALL = "TTTTTTTTTTTTTTTT";
const FULL = Array(11).fill(WALL);   // salle inutilisée

export const MAPS_DEF = {
  monde: { name: "Le monde", ow: true, grid: OW,
    warps: { 1: { to: "maison", at: 1, dir: 1 }, 2: { to: "boutique", at: 2, dir: 1 }, 3: { to: "d1", at: 3, dir: 1 }, 4: { to: "d2", at: 4, dir: 1 },
      6: { to: "grotte", at: 6, dir: 1 }, 7: { to: "d3", at: 7, dir: 1 }, 8: { to: "tour", at: 8, dir: 1 } } },
  maison: { name: "Maison du héros", pal: "maison", grid: [[{ chests: ["maison"], rows: [
    WALL,
    "T..............T",
    "T.,.......C....T",
    "T..............T",
    "T..TT..........T",
    "T..TT.....,....T",
    "T..............T",
    "T..............T",
    "T..............T",
    "T..............T",
    "TTTTTTT1TTTTTTTT"] }]], warps: { 1: { to: "monde", at: 1, dir: 2 } } },
  boutique: { name: "Boutique du Bourg", pal: "maison", grid: [[{ chests: [], rows: [
    WALL,
    "T..............T",
    "T..TTTTTTTTTT..T",
    "T..TPTQTSTUTT..T",
    "T..............T",
    "T..............T",
    "T..............T",
    "T..............T",
    "T..............T",
    "T..............T",
    "TTTTTTT2TTTTTTTT"] }]], warps: { 2: { to: "monde", at: 2, dir: 2 } } },
  grotte: { name: "Grotte obscure", pal: "grotte", dark: ["0,0"], grid: [[{ chests: ["ruines_grotte"], rows: [
    WALL,
    "T..............T",
    "T..v.......TT..T",
    "T.....TT...TC..T",
    "T.....TT.......T",
    "T..........v...T",
    "T...TT.........T",
    "T...TT....TT...T",
    "T..........v...T",
    "T..............T",
    "TTTTTTT6TTTTTTTT"] }]], warps: { 6: { to: "monde", at: 6, dir: 2 } } },

  d1: { name: "Sanctuaire Vert", pal: "d1", dungeon: true, boss: "d1", warps: { 3: { to: "monde", at: 3, dir: 2 } }, grid: [
    [
      { rows: [WALL, "T..............T", "T..............T", "T..............T", "T......W.......T", "T..............M", "T..............T", "T..............T", "T..............T", "T..............T", WALL] },
      { chests: ["d1_c"], rows: [WALL, "T..............T", "T.Z..........C.T", "T..............T", "T....u.....u...T", "M...............", "T..............T", "T..............T", "T....g......g..T", "T..............T", "TTTTTTTLLTTTTTTT"] },
      { chests: ["d1_d"], rows: [WALL, "T..............T", "T.....hhhhh....T", "T....OhOC.h....T", "T.....hhhhh....T", "...............T", "T..............T", "T....v.....v...T", "T..............T", "T..............T", WALL] },
    ],
    [
      { rows: [WALL, "T..............T", "T..Y...........T", "T......g.......T", "T..............T", "T...............", "T...p.....p....T", "T......m.......T", "T..............T", "T..............T", WALL] },
      { chests: ["d1_a"], rows: ["TTTTTTTLLTTTTTTT", "T..............T", "T..p........p..T", "T.....C........T", "T..............T", "................", "T..............T", "T....g.....g...T", "T..............T", "T..............T", "TTTTTTT3TTTTTTTT"] },
      { chests: ["d1_b"], rows: [WALL, "T......E.......T", "T..............T", "T..............T", "T....m.........T", "...............T", "T..............T", "T..........TXXTT", "T..........T.CTT", "T..........T..TT", WALL] },
    ],
  ] },

  d2: { name: "Temple Noyé", pal: "d2", dungeon: true, boss: "d2", dark: ["0,1", "1,0"], warps: { 4: { to: "monde", at: 4, dir: 2 } }, grid: [
    [
      { rows: [WALL, "T..............T", "T..............T", "T..............T", "T......W.......T", "T..............M", "T..............T", "T..............T", "T..............T", "T..............T", WALL] },
      { chests: ["d2_c"], rows: [WALL, "T.C.T..........T", "T...T..........T", "TTcTT.....Z....T", "T......v.......T", "M..............T", "T..............T", "T....v.....v...T", "T..............T", "T..............T", "TTTTTTTLLTTTTTTT"] },
      { rows: FULL },
    ],
    [
      { rows: [WALL, "T..............T", "T.~~~.....~~~..T", "T.~Y~..v..~~~..T", "T.~~~..........T", "T...............", "T......v.......T", "T..p.......p...T", "T..............T", "T..............T", WALL] },
      { chests: ["d2_a"], rows: ["TTTTTTTLLTTTTTTT", "T..............T", "T.~~........~~.T", "T.~~...C....~~.T", "T..............T", "................", "T..............T", "T...g......g...T", "T..............T", "T..............T", "TTTTTTT4TTTTTTTT"] },
      { chests: ["d2_b"], rows: [WALL, "T~~~~~~~~~~~~~~T", "T~~~~~~~~~~~~~~T", "T~~~~~~~C~~~~~~T", "T~~~~~~~~~~~~~~T", ".......~~~~~~~~T", "T......~~~~~~~~T", "T..g...~~~~~~~~T", "T......~~~~~~~~T", "T......~~~~~~~~T", WALL] },
    ],
  ] },

  d3: { name: "Forteresse de Roc", pal: "d3", dungeon: true, boss: "d3", dark: ["1,0"], warps: { 7: { to: "monde", at: 7, dir: 2 } }, grid: [
    [
      { rows: FULL },
      { chests: ["d3_c"], rows: [WALL, "T..............T", "T..Z......C....T", "T..............T", "T....v....v....T", "T..............M", "T..............T", "T..............T", "T..............T", "T..............T", "TTTTTTTLLTTTTTTT"] },
      { rows: [WALL, "T..............T", "T..............T", "T..............T", "T......W.......T", "M..............T", "T..............T", "T..............T", "T..............T", "T..............T", WALL] },
    ],
    [
      { rows: [WALL, "T..............T", "T.....Y........T", "T..............T", "T...n......u...T", "T..............c", "T..............T", "T..p......p....T", "T..............T", "T..............T", WALL] },
      { chests: ["d3_a"], rows: ["TTTTTTTLLTTTTTTT", "T..............T", "T..p.....C..p..T", "T..............T", "T..............T", "c...............", "T..............T", "T....n.....n...T", "T..............T", "T..............T", "TTTTTTT7TTTTTTTT"] },
      { chests: ["d3_b"], rows: [WALL, "T..............T", "T.....hhhhh....T", "T....OhOC.h....T", "T.....hhhhh....T", "...............T", "T..............T", "T...u......n...T", "T..............T", "T..............T", WALL] },
    ],
  ] },

  tour: { name: "Tour de l'Archonte", pal: "tour", dungeon: true, boss: "tour", warps: { 8: { to: "monde", at: 8, dir: 2 } }, grid: [
    [{ rows: [WALL, "T..............T", "T..............T", "T..............T", "T......W.......T", "T..............T", "T..............T", "T..............T", "T..............T", "T..............T", "TTTTTTT..TTTTTTT"] }],
    [{ rows: ["TTTTTTT..TTTTTTT", "T..............T", "T....n.........T", "T......O.......T", "ThhhhhhhhhhhhhhT", "ThhhhhhhhhhhhhhT", "ThhhhhhhhhhhhhhT", "T......O.......T", "T..............T", "T....v....v....T", "TTTTTTTXXTTTTTTT"] }],
    [{ rows: ["TTTTTTTXXTTTTTTT", "T..............T", "T..E...........T", "T..............T", "T....n....n....T", "T..............T", "T..............T", "T..u........u..T", "T..............T", "T..............T", "TTTTTTT8TTTTTTTT"] }],
  ] },
};

// Panneaux d'indices (dans l'ordre : Bourg, Prairie, Lac).
export const SIGN_COUNT = 3;
export const START = { map: "maison", x: 7.5, y: 6.5 };

/* ================= Construction des cartes ================= */

const ENEMY_CHARS = "gmavnu";
export function buildMaps() {
  const out = {};
  for (const [id, def] of Object.entries(MAPS_DEF)) {
    const gh = def.grid.length, gw = def.grid[0].length;
    const W = gw * RW, H = gh * RH;
    const tiles = new Array(W * H);
    const chests = {};         // "x,y" → id d'emplacement
    const signs = {};          // "x,y" → numéro d'indice
    const spawns = [];         // { t, x, y, room }
    const warps = {};          // chiffre → { x, y }
    let boss = null;
    for (let ry = 0; ry < gh; ry++) for (let rx = 0; rx < gw; rx++) {
      const room = def.grid[ry][rx];
      if (room.rows.length !== RH || room.rows.some((r) => r.length !== RW)) throw new Error(`salle ${id} ${rx},${ry} : mauvaise taille`);
      let ci = 0, si = 0;
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        let c = room.rows[y][x];
        const gx = rx * RW + x, gy = ry * RH + y;
        if (ENEMY_CHARS.includes(c)) { spawns.push({ t: c, x: gx, y: gy, room: `${rx},${ry}` }); c = "."; }
        if (c === "W") { boss = { x: gx, y: gy, room: `${rx},${ry}` }; c = "."; }
        if (c === "C") chests[`${gx},${gy}`] = room.chests[ci++];
        if (c === "s") signs[`${gx},${gy}`] = room.signs?.[si++] ?? 0;
        if (c >= "1" && c <= "9") warps[c] = { x: gx, y: gy };
        tiles[gy * W + gx] = c;
      }
    }
    out[id] = { id, def, name: def.name, W, H, gw, gh, tiles, chests, signs, spawns, warps, boss, dark: new Set(def.dark ?? []) };
  }
  return out;
}

// Région (pour la logique) d'un écran du monde.
export const OW_REGION = [
  ["montagne", "montagne", "montagne", "tour"],
  ["foret", "prairie", "depart", "ruines"],
  ["marais", "lac", "plage", "crique"],
];
export const ROOM_NAMES = OW.map((row) => row.map((r) => r.name));
