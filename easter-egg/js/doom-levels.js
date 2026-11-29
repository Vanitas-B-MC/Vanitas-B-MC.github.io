// js/doom-levels.js — « Purge Néon » : les 4 niveaux (cartes en texte) et la vérification qu'ils sont finissables.
//
// Légende des cartes (1 caractère = 1 case) :
//   1 2 3 4 5  murs (5 textures)       D  porte      r b y  portes verrouillées (carte rouge, bleue, jaune)
//   E  interrupteur de sortie (dans un mur : on l'active en face avec « Utiliser »)
//   .  sol     P  départ (regard vers dir du niveau)
//   Ennemis : g garde cyborg (tir) · z drone (plasma) · c cyberpsycho (corps à corps) · M méca (boss)
//   Objets  : h trousse (+25) · m stim (+10) · a armure (+50) · o balles · s cartouches · e cellules
//             S fusil à pompe · C mitrailleuse · L fusil plasma · R B Y cartes d'accès · x baril explosif

export const LEVELS = [
  {
    id: "m1", name: "Le parking", text: "Sous la tour Kagemori. Trouve l'interrupteur de sortie.", dir: 0, reward: { credits: 800, blue: 1 },
    map: [
      "1111111111111111111111111",
      "1P.....1.........1......1",
      "1......1....g....1...o..1",
      "1......D.........D......1",
      "1......1.........1...g..1",
      "1o.....1....x....1......1",
      "111D1111111D111111111D111",
      "1......1.........1......1",
      "1..z...1..h...h..1..S...1",
      "1......D.........D......1",
      "1...g..1....g....1...z..1",
      "1......1.........1......1",
      "111D111111111111111111D11",
      "1.......................1",
      "1..s......c.........a...1",
      "1.......................1",
      "1111111111E11111111111111"
    ]
  },
  {
    id: "m2", name: "Les labos", text: "Laboratoires d'implants. Une carte rouge ouvre la salle des serveurs.", dir: 0, reward: { credits: 1500, blue: 1 },
    map: [
      "22222222222222222222222222222",
      "2P....2..........2..........2",
      "2.....2...g..g...2....z.....2",
      "2.....D..........D..........2",
      "2.....2....x.....2....h.....2",
      "22D2222222222D222222222222222",
      "2.......2..........2........2",
      "2..o....2....c.....2...g....E",
      "2.......D..........r........2",
      "2...g...2....R.....2....z...2",
      "2.......2..........2..x.....2",
      "22D222222222D2222222222222222",
      "2...........................2",
      "2..a.....g.......s....C.....2",
      "2..........c................2",
      "22222222222222222222222222222"
    ]
  },
  {
    id: "m3", name: "La tour", text: "Les étages corpo. Carte bleue, puis carte jaune.", dir: 0, reward: { credits: 3000, blue: 2 },
    map: [
      "3333333333333333333333333333333",
      "3P.....3...........3..........3",
      "3......3....g......3...z..o...3",
      "3..x...D...........D..........3",
      "3......3.....h.....3....g.....3",
      "3...g..3...........3...B......3",
      "333D33333333b3333333333333D3333",
      "3..........3..........3.......3",
      "3..c....s..3....z.....3...h...3",
      "3..........3..........3...x...3",
      "3....g.....3....Y.....3..c....3",
      "3..........3...g......3.......3",
      "3333333y33333333333333333333333",
      "3.............................3",
      "3...a....g.......z....C..h....3",
      "3.........c.........g.........3",
      "333333333333333E333333333333333"
    ]
  },
  {
    id: "m4", name: "Le cœur du réseau", text: "Le méca de garde protège le cœur. Détruis-le pour activer la sortie.", dir: 0, boss: true, reward: { credits: 6000, blue: 3 },
    map: [
      "4444444444444444444444444",
      "4P..o......4.......s....4",
      "4..........D............4",
      "4.h....z...4....g...L...4",
      "444D44444444444444444D444",
      "4.......................4",
      "4...55.....M......55....4",
      "4...55............55....4",
      "4.......................4",
      "4..a..c.....x.....c..h..4",
      "4...55............55....4",
      "4...55............55..e.4",
      "4..e......e.....e.......4",
      "4444444444444E44444444444"
    ]
  }
];

export const WALLS = "12345";
export const DOORS = "Drby";
export const KEY_FOR = { r: "R", b: "B", y: "Y" };
export const MONSTERS = "gzcM";
export const ITEMS = "hmaoseSCLRBYx";

// Carte normalisée : toutes les lignes à la même largeur, bords fermés.
export function normalize(map) {
  const w = Math.max(...map.map((r) => r.length));
  return map.map((r, y) => {
    let row = r.padEnd(w, "1").split("");
    if (y === 0 || y === map.length - 1) row = row.map((c) => (c === "E" ? c : WALLS.includes(c) ? c : "1"));
    if (!WALLS.includes(row[0]) && row[0] !== "E") row[0] = "1";
    if (!WALLS.includes(row[w - 1]) && row[w - 1] !== "E") row[w - 1] = "1";
    return row.join("");
  });
}

// Le niveau est-il finissable ? Parcours en largeur en tenant compte des cartes ramassées.
export function verify(level) {
  const map = normalize(level.map);
  const H = map.length;
  const W = map[0].length;
  let start = null;
  map.forEach((r, y) => { const x = r.indexOf("P"); if (x >= 0) start = [x, y]; });
  if (!start) return { ok: false, why: "pas de départ" };
  const solid = (c) => WALLS.includes(c) || c === "E";
  let keys = "";
  for (let pass = 0; pass < 4; pass++) {
    const seen = new Set([start.join()]);
    const q = [start];
    let exit = false;
    const found = new Set();
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const c = map[ny][nx];
        if (c === "E") exit = true;
        if (solid(c) || seen.has(`${nx},${ny}`)) continue;
        if ("rby".includes(c) && !keys.includes(KEY_FOR[c])) continue;
        if ("RBY".includes(c)) found.add(c);
        seen.add(`${nx},${ny}`);
        q.push([nx, ny]);
      }
    }
    const before = keys;
    keys = [...new Set([...keys, ...found])].join("");
    if (exit && (pass > 0 || keys === before)) return { ok: true, keys, reachable: seen.size };
    if (keys === before) return { ok: exit, keys, why: exit ? "" : "sortie inaccessible", reachable: seen.size };
  }
  return { ok: false, why: "trop de passes" };
}
