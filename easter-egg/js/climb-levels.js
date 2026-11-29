// js/climb-levels.js — « Ascension » : les 3 chapitres (6 salles chacun).
//
// Chaque salle est construite à partir d'une liste de pièces (en tuiles de 8 px, grille 40 × 23) :
//   ["#", x, y, w, h]  bloc plein          [".", x, y, w, h]  vide (creuse)
//   ["^", x, y, w] / ["v", x, y, w]  rangée de pics vers le haut / le bas
//   [">", x, y, h] / ["<", x, y, h]  colonne de pics vers la droite / la gauche
//   ["C", x, y, w]  blocs friables     ["S", x, y] ressort   ["D", x, y] cristal   ["B", x, y] fraise
//   ["X", x, y] drapeau (fin du chapitre)   ["P", x, y] départ (le joueur a les pieds sur la tuile du dessous)
// Le bord haut et les bords gauche/droite sont des murs, sauf l'ouverture de sortie (exit). Le bas est ouvert :
// sans sol, on tombe (et on meurt). Chaque salle est vérifiée par un robot qui cherche un chemin jusqu'à la sortie.

import { COLS, ROWS } from "./climb.js";

function build({ exit, parts }) {
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill("."));
  const set = (x, y, ch) => { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y][x] = ch; };
  for (let x = 0; x < COLS; x++) set(x, 0, "#");
  for (let y = 0; y < ROWS; y++) { set(0, y, "#"); set(COLS - 1, y, "#"); }
  if (exit) {
    const [side, a, b] = exit;
    for (let k = a; k <= b; k++) {
      if (side === "right") set(COLS - 1, k, ".");
      else if (side === "left") set(0, k, ".");
      else set(k, 0, ".");
    }
  }
  for (const [t, x, y, a = 1, b = 1] of parts) {
    if (t === "#" || t === ".") for (let yy = y; yy < y + b; yy++) for (let xx = x; xx < x + a; xx++) set(xx, yy, t);
    else if (t === "^" || t === "v" || t === "C") for (let xx = x; xx < x + a; xx++) set(xx, y, t);
    else if (t === ">" || t === "<") for (let yy = y; yy < y + a; yy++) set(x, yy, t);
    else set(x, y, t);
  }
  return g.map((r) => r.join(""));
}

const R = (name, spec, hint = "") => ({ name, hint, exit: spec.exit, map: build(spec) });
const floor = (x, w, y = 19) => ["#", x, y, w, ROWS - y];

export const CHAPTERS = [
  {
    id: "ruelles", name: "Les ruelles", text: "Le bas de la ville. Apprends à courir, sauter et dasher.", color: "#ff2a6d", sky: ["#1a0b24", "#3a0f2e"],
    reward: { credits: 1500, blue: 2 },
    rooms: [
      R("Kabuki", { exit: ["right", 12, 16], parts: [floor(0, 40), ["#", 14, 17, 4, 2], ["#", 22, 15, 5, 4], ["#", 30, 17, 9, 2], ["P", 2, 18], ["B", 24, 11]] },
        "← → (ou Q et D) pour courir · ↑, Espace ou C pour sauter (maintiens pour sauter plus haut)"),
      R("Les toits bas", { exit: ["right", 12, 18], parts: [floor(0, 10), floor(14, 8), floor(26, 14), ["P", 2, 18], ["B", 12, 15]] },
        "Tomber en bas, c'est recommencer l'écran. Tu peux sauter un court instant après le bord."),
      R("L'escalier de secours", { exit: ["top", 31, 38], parts: [floor(0, 40), ["^", 10, 18, 22], ["#", 8, 16, 4, 1], ["#", 14, 13, 4, 1], ["#", 20, 10, 4, 1], ["#", 26, 7, 4, 1], ["#", 32, 4, 5, 1], ["P", 2, 18], ["B", 3, 12]] },
        "Les pics tuent au contact. Sors par le haut."),
      R("La cour", { exit: ["right", 10, 18], parts: [floor(0, 40), ["#", 18, 13, 4, 6], ["S", 15, 18], ["^", 22, 18, 9], ["P", 2, 18], ["B", 20, 9]] },
        "Les ressorts te propulsent et rechargent ton dash."),
      R("Le grand saut", { exit: ["right", 12, 18], parts: [floor(0, 12), floor(23, 17), ["D", 17, 15], ["P", 2, 18], ["B", 17, 9]] },
        "X ou Maj pour dasher dans la direction choisie (8 directions). Un dash en l'air, rechargé au sol ou par un cristal."),
      R("Le néon rouge", { exit: null, parts: [floor(0, 10), floor(12, 4), ["S", 13, 18], ["#", 20, 13, 7, 2], ["#", 32, 12, 8, 11], ["X", 36, 11], ["P", 2, 18], ["B", 28, 6]] },
        "Atteins le drapeau !")
    ]
  },
  {
    id: "facade", name: "La façade", text: "La tour Kagemori. Agrippe-toi aux murs, saute de paroi en paroi.", color: "#00f0ff", sky: ["#06121f", "#0b2a3a"],
    reward: { credits: 3000, blue: 3 },
    rooms: [
      R("Le pied de la tour", { exit: ["right", 3, 8], parts: [floor(0, 40), ["#", 14, 9, 8, 10], ["#", 26, 9, 13, 2], ["P", 2, 18], ["B", 24, 4]] },
        "Z ou V (maintenu) pour t'agripper à un mur, puis ↑ ↓ pour grimper. Attention à l'endurance !"),
      R("La cheminée", { exit: ["top", 18, 21], parts: [floor(0, 40), ["#", 16, 3, 2, 14], ["#", 22, 0, 2, 19], ["P", 2, 18], ["B", 8, 8]] },
        "Saute contre un mur pour rebondir dessus (saut mural)."),
      R("Les piliers", { exit: ["right", 12, 18], parts: [floor(0, 6), floor(34, 6), ["#", 11, 7, 2, 16], ["#", 19, 4, 2, 19], ["#", 27, 7, 2, 16], ["P", 2, 18], ["B", 20, 1]] },
        ""),
      R("La passerelle", { exit: ["right", 13, 18], parts: [floor(0, 8), floor(32, 8), ["C", 8, 19, 24], ["#", 6, 0, 28, 14], ["v", 6, 14, 28], ["P", 2, 18], ["B", 20, 17]] },
        "Les blocs fissurés s'effondrent peu après qu'on s'y pose. Ne saute pas trop haut !"),
      R("Les cristaux", { exit: ["right", 12, 18], parts: [floor(0, 6), floor(34, 6), ["D", 12, 15], ["D", 20, 13], ["D", 28, 15], ["P", 2, 18], ["B", 20, 8]] },
        "Un cristal recharge ton dash : enchaîne-les."),
      R("Le toit du 40e", { exit: null, parts: [floor(0, 40), ["#", 12, 8, 2, 11], ["#", 14, 8, 6, 1], ["#", 24, 3, 2, 12], ["#", 26, 3, 9, 1], ["X", 30, 2], ["P", 2, 18], ["B", 18, 3]] },
        "")
    ]
  },
  {
    id: "sommet", name: "Le sommet", text: "Au-dessus des nuages de smog. Tout ce que tu as appris, en même temps.", color: "#fcee0a", sky: ["#0d0a26", "#2a1a4a"],
    reward: { credits: 6000, blue: 5 },
    rooms: [
      R("Le puits", { exit: ["top", 14, 25], parts: [floor(0, 40), ["#", 12, 4, 2, 13], ["#", 26, 4, 2, 15], [">", 14, 6, 9], ["<", 25, 6, 9], ["D", 19, 12], ["D", 19, 6], ["P", 2, 18], ["B", 5, 6]] },
        "Dash vers le haut (↑ + X), et en diagonale (↗ + X)."),
      R("Les marches fragiles", { exit: ["right", 3, 8], parts: [floor(0, 8), ["S", 4, 18], ["C", 9, 13, 4], ["C", 16, 11, 4], ["#", 23, 9, 5, 2], ["#", 31, 9, 8, 2], ["P", 1, 18], ["B", 12, 5]] },
        ""),
      R("Le tunnel", { exit: ["right", 12, 18], parts: [floor(0, 6), floor(34, 6), ["#", 6, 0, 28, 11], ["v", 6, 11, 28], ["D", 13, 16], ["D", 21, 16], ["D", 29, 16], ["P", 2, 18], ["B", 21, 13]] },
        ""),
      R("Le conduit", { exit: ["top", 12, 19], parts: [["#", 1, 0, 11, 23], ["#", 20, 0, 19, 23], floor(12, 8), [">", 12, 12, 3], ["<", 19, 6, 3], ["P", 15, 18], ["B", 13, 3]] },
        ""),
      R("La grue", { exit: ["right", 2, 7], parts: [floor(0, 6), ["S", 3, 18], ["C", 9, 12, 3], ["D", 16, 10], ["C", 20, 12, 3], ["#", 27, 13, 4, 10], ["D", 31, 8], ["#", 34, 8, 5, 2], ["P", 1, 18], ["B", 28, 4]] },
        ""),
      R("Le sommet", { exit: null, parts: [floor(0, 12), ["C", 14, 16, 3], ["C", 19, 13, 3], ["C", 24, 10, 3], ["#", 30, 7, 9, 16], ["X", 35, 6], ["P", 2, 18], ["B", 20, 4]] },
        "Le sommet de la tour. Plante ton drapeau !")
    ]
  }
];

export const TOTAL_ROOMS = CHAPTERS.reduce((a, c) => a + c.rooms.length, 0);
export const berryCount = (ch) => ch.rooms.reduce((a, r) => a + r.map.join("").split("B").length - 1, 0);
