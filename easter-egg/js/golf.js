// js/golf.js — « Mini-golf néon » : 9 trous, physique de la balle et obstacles. Aucun accès au DOM.
//
// Chaque trou tient dans 800 × 500. Éléments possibles :
//   walls   : lignes brisées (murs, la balle rebondit)        bumpers : plots ronds qui renvoient la balle plus fort
//   sand    : sable (la balle freine beaucoup)                water   : eau (+1 coup, retour à la position d'avant)
//   boost   : tapis roulant / pente (accélération ax, ay)     portals : la balle entre en a et ressort en b
//   movers  : blocs qui vont et viennent (dx, dy, période)

export const W = 800;
export const H = 500;
export const BALL_R = 7;
export const CUP_R = 11;
export const MAX_SPEED = 950;
export const MAX_STROKES = 10;

const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]];

export const HOLES = [
  { name: "Échauffement", par: 2, start: [120, 250], cup: [680, 250], walls: [rect(60, 150, 740, 350)] },
  { name: "Le coude", par: 3, start: [110, 120], cup: [690, 370],
    walls: [[[60, 60], [520, 60], [520, 300], [740, 300], [740, 440], [380, 440], [380, 180], [60, 180], [60, 60]]] },
  { name: "Flipper", par: 3, start: [110, 250], cup: [690, 250], walls: [rect(60, 60, 740, 440)],
    bumpers: [[300, 170, 22], [300, 330, 22], [420, 250, 26], [540, 160, 20], [540, 340, 20]] },
  { name: "Le désert", par: 3, start: [110, 250], cup: [690, 250], walls: [rect(60, 100, 740, 400)],
    sand: [[320, 220, 150, 180]], water: [[480, 100, 130, 110]] },
  { name: "Tapis roulant", par: 3, start: [110, 250], cup: [690, 250],
    walls: [rect(60, 170, 740, 330), [[400, 170], [400, 215]], [[400, 285], [400, 330]]],
    boost: [[200, 170, 180, 160, -420, 0], [440, 170, 180, 160, -420, 0]] },
  { name: "Portails", par: 2, start: [110, 250], cup: [690, 110],
    walls: [rect(60, 60, 360, 440), rect(440, 60, 740, 440), [[560, 60], [560, 330]]],
    portals: [[310, 250, 490, 400]] },
  { name: "La porte", par: 3, start: [110, 250], cup: [690, 250],
    walls: [rect(60, 100, 740, 400), [[400, 100], [400, 200]], [[400, 300], [400, 400]]],
    movers: [[392, 200, 16, 50, 0, 50, 2.4]] },
  { name: "Zigzag", par: 4, start: [110, 120], cup: [690, 380],
    walls: [rect(60, 60, 740, 440), [[230, 60], [230, 330]], [[400, 440], [400, 170]], [[570, 60], [570, 330]]],
    bumpers: [[315, 400, 14], [485, 100, 14]] },
  { name: "Final néon", par: 4, start: [110, 380], cup: [690, 110], walls: [rect(60, 60, 740, 440)],
    water: [[300, 180, 200, 140]], bumpers: [[240, 130, 18], [560, 370, 18], [400, 410, 14]],
    sand: [[620, 180, 120, 70]], boost: [[470, 60, 120, 110, 360, 0]] }
];
export const TOTAL_PAR = HOLES.reduce((a, h) => a + h.par, 0);

/* ---------- Géométrie ---------- */

// Segments fixes du trou + ceux des blocs mobiles à l'instant t.
export function segments(hole, t) {
  const segs = [];
  for (const line of hole.walls) for (let i = 0; i < line.length - 1; i++) segs.push([line[i], line[i + 1]]);
  for (const [x, y, w, hh, dx, dy, period] of hole.movers || []) {
    const k = Math.sin((t / period) * Math.PI * 2);
    const ox = x + dx * k;
    const oy = y + dy * k;
    const r = rect(ox, oy, ox + w, oy + hh);
    for (let i = 0; i < 4; i++) segs.push([r[i], r[i + 1]]);
  }
  return segs;
}

const inRect = (x, y, [rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;

// Point dans un polygone (le premier mur est le contour du trou) : sert à détecter une balle sortie.
function inside(hole, x, y) {
  const poly = hole.walls[0];
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/* ---------- Physique ---------- */

// Balle : { x, y, vx, vy }. Renvoie un événement : null, "cup", "water", "out".
export function step(hole, ball, dt, t) {
  const sp0 = Math.hypot(ball.vx, ball.vy);
  // accélérations (tapis, pentes)
  for (const [x, y, w, hh, ax, ay] of hole.boost || []) {
    if (inRect(ball.x, ball.y, [x, y, w, hh])) { ball.vx += ax * dt; ball.vy += ay * dt; }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // frottement (beaucoup plus fort dans le sable)
  const sand = (hole.sand || []).some((r) => inRect(ball.x, ball.y, r));
  const sp = Math.hypot(ball.vx, ball.vy);
  const onBoost = (hole.boost || []).some(([x, y, w, hh]) => inRect(ball.x, ball.y, [x, y, w, hh]));
  if (sp > 0) {
    const dec = (sand ? 900 : 110) * dt + sp * (sand ? 2 : 0.45) * dt;
    const ns = Math.max(0, sp - dec);
    if (ns < 6 && !onBoost) { ball.vx = 0; ball.vy = 0; } else { ball.vx *= ns / sp; ball.vy *= ns / sp; }
  }

  // murs
  for (const [[x1, y1], [x2, y2]] of segments(hole, t)) {
    const ex = x2 - x1;
    const ey = y2 - y1;
    const l2 = ex * ex + ey * ey;
    let u = ((ball.x - x1) * ex + (ball.y - y1) * ey) / l2;
    u = Math.max(0, Math.min(1, u));
    const cx = x1 + u * ex;
    const cy = y1 + u * ey;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= BALL_R || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = cx + nx * BALL_R;
    ball.y = cy + ny * BALL_R;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) { ball.vx -= 1.72 * vn * nx; ball.vy -= 1.72 * vn * ny; }
  }
  // plots
  for (const [bx, by, br] of hole.bumpers || []) {
    const dx = ball.x - bx;
    const dy = ball.y - by;
    const d = Math.hypot(dx, dy);
    if (d >= br + BALL_R || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = bx + nx * (br + BALL_R);
    ball.y = by + ny * (br + BALL_R);
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) { ball.vx -= 2.25 * vn * nx; ball.vy -= 2.25 * vn * ny; }
    const s = Math.hypot(ball.vx, ball.vy);
    if (s < 180) { ball.vx += nx * 120; ball.vy += ny * 120; }
  }
  // portails
  for (const [ax, ay, bx, by] of hole.portals || []) {
    if ((ball.x - ax) ** 2 + (ball.y - ay) ** 2 < 15 * 15 && !ball.ported) {
      ball.x = bx; ball.y = by; ball.ported = 0.4;
      if (Math.hypot(ball.vx, ball.vy) < 120) { const s = Math.hypot(ball.vx, ball.vy) || 1; ball.vx = (ball.vx / s) * 120; ball.vy = (ball.vy / s) * 120; }
    }
  }
  if (ball.ported) { ball.ported -= dt; if (ball.ported <= 0) ball.ported = 0; }

  // trou : la balle tombe si elle passe dessus assez lentement, sinon elle est déviée par le bord
  const cdx = hole.cup[0] - ball.x;
  const cdy = hole.cup[1] - ball.y;
  const cd = Math.hypot(cdx, cdy);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (cd < CUP_R - 2 && speed < 320) return "cup";
  if (cd < CUP_R + 4 && speed > 0) { ball.vx += (cdx / (cd || 1)) * 1000 * dt; ball.vy += (cdy / (cd || 1)) * 1000 * dt; }

  if ((hole.water || []).some((r) => inRect(ball.x, ball.y, r))) return "water";
  if (!inside(hole, ball.x, ball.y) && !(hole.walls.length > 1 && hole.walls.slice(1).some((w) => w.length === 5 && insidePoly(w, ball.x, ball.y)))) return "out";
  void sp0;
  return null;
}

function insidePoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export const stopped = (ball) => !ball.vx && !ball.vy;

/* ---------- Partie ---------- */

export function newRound() {
  return { hole: 0, strokes: HOLES.map(() => 0), ball: ballAt(HOLES[0].start), last: [...HOLES[0].start], done: false, aces: 0 };
}
export const ballAt = ([x, y]) => ({ x, y, vx: 0, vy: 0, ported: 0 });

export function hit(round, angle, power) {
  const b = round.ball;
  const v = MAX_SPEED * Math.max(0.04, Math.min(1, power));
  round.last = [b.x, b.y];
  b.vx = Math.cos(angle) * v;
  b.vy = Math.sin(angle) * v;
  round.strokes[round.hole]++;
}

// Pénalité eau / sortie : +1 coup, retour au dernier endroit d'où l'on a tiré.
export function penalty(round) {
  round.strokes[round.hole]++;
  round.ball = ballAt(round.last);
}

export function nextHole(round) {
  round.hole++;
  if (round.hole >= HOLES.length) { round.done = true; round.hole = HOLES.length - 1; return false; }
  round.ball = ballAt(HOLES[round.hole].start);
  round.last = [...HOLES[round.hole].start];
  return true;
}

export const totalStrokes = (round) => round.strokes.reduce((a, n) => a + n, 0);
export const parSoFar = (round) => HOLES.slice(0, round.hole + 1).reduce((a, h) => a + h.par, 0);
export const scoreName = (strokes, par) => {
  if (strokes === 1) return "Trou en un !";
  const d = strokes - par;
  return { "-3": "Albatros !", "-2": "Eagle !", "-1": "Birdie !", 0: "Par", 1: "Bogey", 2: "Double bogey" }[d] || `+${d}`;
};

// Récompenses de fin de parcours.
export function roundRewards(round) {
  const total = totalStrokes(round);
  const diff = total - TOTAL_PAR;
  return {
    total, diff,
    credits: Math.max(80, 300 - diff * 40),
    pct: diff <= 0 ? Math.min(0.02, 0.004 * (1 - diff)) : 0,
    blue: (diff <= 0 ? 1 : 0) + (diff <= -4 ? 1 : 0) + Math.min(3, round.aces)   // 3 trous en un payés au plus
  };
}

/* ---------- Sauvegarde ---------- */

export function freshGolf() { return { best: 0, bestHoles: HOLES.map(() => 0), rounds: 0, aces: 0 }; }
export function sanitizeGolf(raw) {
  const s = freshGolf();
  if (!raw || typeof raw !== "object") return s;
  const n = (v) => Math.max(0, Math.floor(Number(v)) || 0);
  s.best = n(raw.best); s.rounds = n(raw.rounds); s.aces = n(raw.aces);
  if (Array.isArray(raw.bestHoles)) s.bestHoles = HOLES.map((_, i) => n(raw.bestHoles[i]));
  return s;
}
