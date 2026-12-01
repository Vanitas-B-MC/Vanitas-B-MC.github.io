// js/ranch-town.js — le village à côté de la ferme de Vallée Néon (extension « Vallée Expanded »).
// Données seules (aucune dépendance) : carte, bâtiments, décor, lieux nommés et emplois du temps des habitants.
// On y entre par le bout est du chemin de la ferme ; on en ressort par l'ouest.

export const TOWN_W = 44;
export const TOWN_H = 34;
// Mêmes codes que G dans ranch.js pour ceux qui existent, plus la place pavée et la terre des vignes.
export const TG = { GRASS: 0, PATH: 1, WATER: 2, SAND: 3, WALL: 4, BUILD: 5, PLAZA: 12, FIELD: 13 };
export const tIdx = (x, y) => y * TOWN_W + x;
export const inTown = (x, y) => x >= 0 && y >= 0 && x < TOWN_W && y < TOWN_H;

// Entrées : de la ferme (case est du chemin) vers le village, et retour.
export const TOWN_ENTRY = { x: 0.7, y: 7.6 };
export const FARM_EXIT = { x: 46.6, y: 7.6 };

// Bâtiments. door : la case devant la porte (côté sud).
export const TOWN_BUILDINGS = [
  { id: "mairie",  name: "Maison commune",               x: 23, y: 5,  w: 7, h: 4, door: { x: 26, y: 9 },  owner: null,      text: "La maison commune. On y prépare les festivals, et le panneau annonce les anniversaires." },
  { id: "marche",  name: "Marché aux fleurs de Mireille", x: 9,  y: 13, w: 5, h: 3, door: { x: 11, y: 16 }, owner: "mireille", text: "Le marché de Mireille vend aussi les graines du kiosque (de 8 h à 20 h)." },
  { id: "bistrot", name: "Bistrot de Bastien",           x: 30, y: 13, w: 6, h: 4, door: { x: 32, y: 17 }, owner: "bastien", text: "Ça sent le beurre et les herbes. Bastien est derrière les fourneaux." },
  { id: "atelier", name: "Atelier d'Ada",                x: 30, y: 21, w: 5, h: 4, door: { x: 32, y: 25 }, owner: "ada",     text: "Des drones à moitié démontés, des câbles partout. Un écriteau : « Ne touchez à rien. Surtout à ça. »" },
  { id: "forge",   name: "Maison de Gaspard",            x: 9,  y: 21, w: 5, h: 4, door: { x: 11, y: 25 }, owner: "gaspard", text: "Une maison de pierre, une pioche accrochée près de la porte." },
  { id: "tour",    name: "Tour de Nova",                 x: 37, y: 3,  w: 3, h: 6, door: { x: 38, y: 9 },  owner: "nova",    text: "La tour d'observation. La coupole s'ouvre à la nuit tombée." },
  { id: "domaine", name: "Domaine Lune-Bleue",           x: 36, y: 22, w: 6, h: 4, door: { x: 38, y: 26 }, owner: "ines",    text: "Le domaine d'Inès. Des tonneaux et une odeur de raisin." },
  { id: "chalet",  name: "Chalet de Lou",                x: 2,  y: 25, w: 5, h: 4, door: { x: 4, y: 29 },  owner: "lou",     text: "Un chalet en rondins au bord de la forêt. Des bottes boueuses sur le perron." },
  { id: "tente",   name: "Camp de Théo",                 x: 38, y: 15, w: 3, h: 2, door: { x: 39, y: 17 }, owner: "theo",    text: "Une tente, des cordes qui sèchent et une carte du Sommet clouée à un piquet." },
];
export const PLAZA = { x: 16, y: 12, w: 12, h: 10 };
export const POND_T = { cx: 20, cy: 29.6, rx: 3.3, ry: 2 };
export const VINES = { x: 34, y: 28, w: 8, h: 4 };

// Décor. solid : bloque le passage.
export const TOWN_DECOR = [
  { t: "fontaine", x: 21, y: 16, w: 2, h: 2, solid: true },
  { t: "panneau", x: 22, y: 9, solid: true },          // panneau d'affichage de la maison commune
  { t: "poteau", x: 2, y: 6, solid: true },            // panneau « Ferme ← »
  ...[[17, 12], [26, 12], [17, 21], [26, 21], [19, 6], [8, 16], [28, 16], [10, 27], [33, 27], [36, 11]].map(([x, y]) => ({ t: "lampe", x, y, solid: true })),
  ...[[18, 15], [25, 15], [18, 18], [25, 18]].map(([x, y]) => ({ t: "banc", x, y, solid: false })),
  ...[[16, 12], [27, 12], [16, 21], [27, 21]].map(([x, y]) => ({ t: "massif", x, y, solid: false })),
  ...[[30, 18], [34, 18]].map(([x, y]) => ({ t: "table", x, y, solid: true })),
  { t: "feu", x: 37, y: 18, solid: false },
  ...[[35, 27], [41, 27]].map(([x, y]) => ({ t: "tonneau", x, y, solid: true })),
  ...[[7, 4], [12, 3], [15, 9], [4, 12], [6, 18], [14, 27], [26, 29], [29, 4], [33, 9], [42, 12], [3, 21], [41, 20], [25, 25], [8, 31]].map(([x, y], k) => ({ t: "tree", x, y, v: k % 3, solid: true })),
  ...[[13, 10], [35, 5], [5, 15], [27, 31]].map(([x, y], k) => ({ t: "rock", x, y, v: k % 3, solid: true })),
];

function buildTown() {
  const g = new Uint8Array(TOWN_W * TOWN_H);
  const solid = new Uint8Array(TOWN_W * TOWN_H);
  const set = (x, y, t) => { if (inTown(x, y)) g[tIdx(x, y)] = t; };
  for (let y = 0; y < TOWN_H; y++) for (let x = 0; x < TOWN_W; x++) {
    let t = TG.GRASS;
    if (x === 0 || y === 0 || x === TOWN_W - 1 || y === TOWN_H - 1 || (y <= 1 && x > 30) ) t = TG.WALL;
    const d = ((x - POND_T.cx) / POND_T.rx) ** 2 + ((y - POND_T.cy) / POND_T.ry) ** 2;
    if (d <= 1) t = TG.WATER; else if (d <= 1.6 && t === TG.GRASS) t = TG.SAND;
    g[tIdx(x, y)] = t;
  }
  for (let y = PLAZA.y; y < PLAZA.y + PLAZA.h; y++) for (let x = PLAZA.x; x < PLAZA.x + PLAZA.w; x++) set(x, y, TG.PLAZA);
  for (let y = VINES.y; y < VINES.y + VINES.h; y++) for (let x = VINES.x; x < VINES.x + VINES.w; x++) set(x, y, TG.FIELD);
  const hline = (x0, x1, y) => { for (let x = x0; x <= x1; x++) if (g[tIdx(x, y)] !== TG.PLAZA) set(x, y, TG.PATH); };
  const vline = (x, y0, y1) => { for (let y = y0; y <= y1; y++) if (g[tIdx(x, y)] !== TG.PLAZA) set(x, y, TG.PATH); };
  hline(0, 21, 7); vline(20, 7, 11); vline(21, 7, 11);       // la route de la ferme, puis la descente vers la place
  vline(26, 9, 11); hline(26, 38, 10);                        // maison commune et tour
  hline(11, 15, 16);                                          // marché
  hline(28, 39, 17); vline(39, 17, 17);                       // bistrot et camp
  vline(21, 22, 26); vline(22, 22, 26); hline(11, 38, 26);    // route du sud
  vline(11, 16, 26); vline(32, 25, 26); vline(38, 26, 27);    // Gaspard, Ada, Inès
  vline(11, 26, 29); hline(4, 11, 29);                        // chalet de Lou
  for (const b of TOWN_BUILDINGS) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { set(x, y, TG.BUILD); }
  for (const b of TOWN_BUILDINGS) set(b.door.x, b.door.y, TG.PATH);
  for (let y = 0; y < TOWN_H; y++) for (let x = 0; x < TOWN_W; x++) {
    const t = g[tIdx(x, y)];
    if (t === TG.WALL || t === TG.WATER || t === TG.BUILD) solid[tIdx(x, y)] = 1;
  }
  for (const d of TOWN_DECOR) if (d.solid) for (let y = d.y; y < d.y + (d.h ?? 1); y++) for (let x = d.x; x < d.x + (d.w ?? 1); x++) solid[tIdx(x, y)] = 1;
  set(0, 7, TG.PATH); solid[tIdx(0, 7)] = 0;                  // l'ouverture vers la ferme
  return { g, solid };
}
export const { g: TOWN_GROUND, solid: TOWN_SOLID } = buildTown();
export const townGround = (x, y) => (inTown(x, y) ? TOWN_GROUND[tIdx(x, y)] : TG.WALL);
export const townSolid = (x, y) => !inTown(x, y) || TOWN_SOLID[tIdx(x, y)] === 1;
export const townBuildingAt = (x, y) => TOWN_BUILDINGS.find((b) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) ?? null;
export const townDoorAt = (x, y) => TOWN_BUILDINGS.find((b) => b.door.x === x && b.door.y === y) ?? null;
export const townDecorAt = (x, y) => TOWN_DECOR.find((d) => x >= d.x && y >= d.y && x < d.x + (d.w ?? 1) && y < d.y + (d.h ?? 1)) ?? null;

/* ================= Lieux et emplois du temps ================= */

export const SPOTS = {
  place1: [18, 13], place2: [25, 13], place3: [18, 20], place4: [25, 20], fontaine: [20, 18], fontaine2: [23, 16],
  marche: [12, 17], marche2: [14, 16], terrasse: [31, 18], terrasse2: [32, 19], terrasse3: [33, 18],
  atelier: [33, 26], forge: [10, 26], tour: [38, 10], domaine: [37, 27], vigne: [35, 29], vigne2: [39, 30],
  chalet: [5, 30], etang: [16, 28], etang2: [24, 28], camp: [38, 18], mairie: [25, 10], route: [6, 7], sortie: [1, 7],
};
// Le jour des festivals, tout le monde se retrouve sur la place.
export const FEST_SPOTS = { mireille: [17, 14], bastien: [19, 13], ada: [24, 13], gaspard: [26, 15], lou: [17, 19], ines: [24, 20], theo: [26, 19], nova: [20, 20] };

// [heure de début (minutes), lieu] ; "home" = chez soi (à l'intérieur), "away" = parti hors du village.
export const SCHEDULES = {
  mireille: [[8 * 60, "marche"], [13 * 60, "place1"], [15 * 60, "marche"], [19 * 60, "fontaine"], [21 * 60, "home"]],
  bastien:  [[7 * 60 + 30, "marche2"], [10 * 60, "terrasse"], [15 * 60, "etang2"], [17 * 60, "terrasse"], [23 * 60, "home"]],
  ada:      [[9 * 60, "atelier"], [12 * 60 + 30, "terrasse2"], [14 * 60, "atelier"], [18 * 60, "place4"], [21 * 60, "home"]],
  gaspard:  [[6 * 60, "route"], [7 * 60, "away"], [16 * 60 + 30, "forge"], [18 * 60, "terrasse3"], [22 * 60, "home"]],
  lou:      [[6 * 60 + 30, "chalet"], [9 * 60, "etang"], [12 * 60, "away"], [17 * 60, "etang"], [20 * 60, "home"]],
  ines:     [[7 * 60, "vigne"], [12 * 60, "domaine"], [14 * 60, "vigne2"], [18 * 60, "place2"], [21 * 60, "home"]],
  theo:     [[7 * 60, "camp"], [10 * 60, "away"], [17 * 60, "camp"], [19 * 60, "fontaine2"], [23 * 60, "home"]],
  nova:     [[12 * 60, "tour"], [14 * 60, "place3"], [17 * 60, "tour"], [20 * 60, "home"]],
};
export const PLACE_TEXT = {
  home: "chez soi", away: "hors du village", place1: "sur la place", place2: "sur la place", place3: "sur la place", place4: "sur la place",
  fontaine: "près de la fontaine", fontaine2: "près de la fontaine", marche: "au marché", marche2: "au marché", terrasse: "en terrasse du bistrot",
  terrasse2: "en terrasse du bistrot", terrasse3: "en terrasse du bistrot", atelier: "devant l'atelier", forge: "devant sa maison", tour: "au pied de la tour",
  domaine: "devant le domaine", vigne: "dans les vignes", vigne2: "dans les vignes", chalet: "devant son chalet", etang: "au bord de l'étang",
  etang2: "au bord de l'étang", camp: "au camp", mairie: "devant la maison commune", route: "sur la route", sortie: "sur la route", fest: "à la fête, sur la place",
};
export const homeOf = (id) => TOWN_BUILDINGS.find((b) => b.owner === id) ?? null;

// Où doit être cet habitant à cette heure ? → { spot, x, y, hidden }
export function npcTarget(id, time, festival) {
  if (festival && time >= 9 * 60 && time < 22 * 60 && FEST_SPOTS[id]) { const [x, y] = FEST_SPOTS[id]; return { spot: "fest", x, y, hidden: false }; }
  let cur = "home";
  for (const [t, s] of SCHEDULES[id] ?? []) if (time >= t) cur = s;
  if (cur === "home") { const b = homeOf(id); return { spot: "home", x: b.door.x, y: b.door.y, hidden: true }; }
  if (cur === "away") { const [x, y] = SPOTS.sortie; return { spot: "away", x, y, hidden: true }; }
  const [x, y] = SPOTS[cur];
  return { spot: cur, x, y, hidden: false };
}

// Plus court chemin (cases) entre deux cases du village, en évitant les obstacles.
export function townPath(sx, sy, gx, gy) {
  if (!inTown(sx, sy) || !inTown(gx, gy)) return null;
  const prev = new Int32Array(TOWN_W * TOWN_H).fill(-2);
  const start = tIdx(sx, sy), goal = tIdx(gx, gy);
  prev[start] = -1;
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    if (cur === goal) {
      const out = [];
      for (let c = cur; c !== -1 && c !== start; c = prev[c]) out.push({ x: c % TOWN_W, y: Math.floor(c / TOWN_W) });
      return out.reverse();
    }
    const cx = cur % TOWN_W, cy = Math.floor(cur / TOWN_W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!inTown(nx, ny)) continue;
      const n = tIdx(nx, ny);
      if (prev[n] !== -2) continue;
      if (TOWN_SOLID[n] && n !== goal) continue;
      prev[n] = cur;
      q.push(n);
    }
  }
  return null;
}

// Tenues des habitants (pour le dessin).
export const LOOKS = {
  mireille: { shirt: "#ff7ab8", hair: "#e8b048", hat: "fleur", long: true, pants: "#7a3a6a" },
  gaspard:  { shirt: "#7a5a3a", hair: "#3a2a1a", hat: "casque", pants: "#3a3a44", beard: true },
  lou:      { shirt: "#3a8a5a", hair: "#c85a2a", hat: "casquette", pants: "#4a3a2a" },
  ines:     { shirt: "#4a5aff", hair: "#1a1a2a", hat: null, long: true, pants: "#2a2a5a" },
  theo:     { shirt: "#ffb43a", hair: "#8a5a2a", hat: "bandana", pants: "#3a4a2a" },
  ada:      { shirt: "#00b8d8", hair: "#ff5ad8", hat: "lunettes", pants: "#2a2a3a" },
  bastien:  { shirt: "#f4f4f8", hair: "#2a1a1a", hat: "toque", pants: "#2a2a2a", beard: true },
  nova:     { shirt: "#6a4aa8", hair: "#dcdcf0", hat: "etoile", long: true, pants: "#2a1a4a" },
};
