// js/billiard.js — « Billard néon » : physique des boules, règles du billard américain (le 8) et IA. Aucun accès au DOM.
//
// Le tapis fait 800 × 400 (sans les bandes). Les boules ont un rayon de 11. Les 6 poches sont aux coins et au milieu
// des grands côtés. La physique avance par petits pas (step) : déplacement, frottement, chocs entre boules
// (élastiques, masses égales), rebonds sur les bandes (sauf devant les poches), boules empochées.
// simulate() rejoue un coup entier hors écran : l'IA s'en sert pour tester des centaines de coups.

export const TW = 800;
export const TH = 400;
export const R = 11;
export const MAX_SPEED = 1700;
export const POCKETS = [
  { x: -2, y: -2, r: 24 }, { x: TW / 2, y: -10, r: 21 }, { x: TW + 2, y: -2, r: 24 },
  { x: -2, y: TH + 2, r: 24 }, { x: TW / 2, y: TH + 10, r: 21 }, { x: TW + 2, y: TH + 2, r: 24 }
];
const MOUTH_CORNER = 30;       // pas de bande à moins de 30 px d'un coin
const MOUTH_SIDE = 20;         // ni à moins de 20 px du milieu d'un grand côté
const FRICTION = 230;          // décélération (px/s²)
const DRAG = 0.25;             // frottement proportionnel (par seconde)
const CUSHION = 0.78;          // énergie gardée sur une bande
const RESTITUTION = 0.96;      // entre deux boules

export const groupOf = (n) => (n === 0 ? null : n < 8 ? "solid" : n === 8 ? "eight" : "stripe");
export const GROUP_NAME = { solid: "pleines (1 à 7)", stripe: "rayées (9 à 15)" };

/* ---------- Mise en place ---------- */

export function rack(rng = Math.random) {
  const balls = [{ n: 0, x: 200, y: TH / 2, vx: 0, vy: 0, in: false }];
  // triangle : pointe en (590, 200) ; le 8 au centre de la 3e rangée, une pleine et une rayée aux coins arrière
  const others = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const slots = [];
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) slots.push({ row, k });
  const order = [];
  const solidCorner = others.findIndex((n) => n < 8);
  const a = others.splice(solidCorner, 1)[0];
  const stripeCorner = others.findIndex((n) => n > 8);
  const b = others.splice(stripeCorner, 1)[0];
  for (const s of slots) {
    if (s.row === 2 && s.k === 1) order.push(8);
    else if (s.row === 4 && s.k === 0) order.push(a);
    else if (s.row === 4 && s.k === 4) order.push(b);
    else order.push(others.shift());
  }
  const dx = R * Math.sqrt(3) + 0.3;
  slots.forEach((s, i) => {
    balls.push({ n: order[i], x: 590 + s.row * dx, y: TH / 2 + (s.k - s.row / 2) * (2 * R + 0.4), vx: 0, vy: 0, in: false });
  });
  return balls;
}

export const cloneBalls = (balls) => balls.map((b) => ({ ...b }));
export const moving = (balls) => balls.some((b) => !b.in && (b.vx || b.vy));

/* ---------- Physique ---------- */

// Avance d'un pas dt (s). ev : { firstHit, potted[] } complété au fil des chocs. Renvoie true si quelque chose bouge.
export function step(balls, dt, ev) {
  let any = false;
  for (const b of balls) {
    if (b.in || (!b.vx && !b.vy)) continue;
    any = true;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const sp = Math.hypot(b.vx, b.vy);
    const ns = Math.max(0, sp - FRICTION * dt - sp * DRAG * dt);
    if (ns < 4) { b.vx = 0; b.vy = 0; } else { b.vx *= ns / sp; b.vy *= ns / sp; }
  }
  if (!any) return false;

  // chocs entre boules
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.in) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.in) continue;
      if (!a.vx && !a.vy && !b.vx && !b.vy) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = 2 * R - d;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const imp = rel * (1 + RESTITUTION) / 2;
      a.vx -= imp * nx; a.vy -= imp * ny;
      b.vx += imp * nx; b.vy += imp * ny;
      if (ev && ev.firstHit === null && (a.n === 0 || b.n === 0)) ev.firstHit = a.n === 0 ? b.n : a.n;
    }
  }

  // poches et bandes
  for (const b of balls) {
    if (b.in) continue;
    for (const p of POCKETS) {
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < p.r * p.r) { pot(b, ev); break; }
    }
    if (b.in) continue;
    if (b.x < -30 || b.x > TW + 30 || b.y < -30 || b.y > TH + 30) { pot(b, ev); continue; }
    const nearCornerX = b.x < MOUTH_CORNER || b.x > TW - MOUTH_CORNER;
    const nearCornerY = b.y < MOUTH_CORNER || b.y > TH - MOUTH_CORNER;
    const nearSide = Math.abs(b.x - TW / 2) < MOUTH_SIDE;
    if (b.x < R && !nearCornerY) { b.x = R; b.vx = Math.abs(b.vx) * CUSHION; b.vy *= 0.95; }
    if (b.x > TW - R && !nearCornerY) { b.x = TW - R; b.vx = -Math.abs(b.vx) * CUSHION; b.vy *= 0.95; }
    if (b.y < R && !nearCornerX && !nearSide) { b.y = R; b.vy = Math.abs(b.vy) * CUSHION; b.vx *= 0.95; }
    if (b.y > TH - R && !nearCornerX && !nearSide) { b.y = TH - R; b.vy = -Math.abs(b.vy) * CUSHION; b.vx *= 0.95; }
  }
  return true;
}

function pot(b, ev) {
  b.in = true; b.vx = 0; b.vy = 0;
  if (ev) ev.potted.push(b.n);
}

export function shoot(balls, angle, power) {
  const cue = balls[0];
  const v = MAX_SPEED * Math.max(0.03, Math.min(1, power));
  cue.vx = Math.cos(angle) * v;
  cue.vy = Math.sin(angle) * v;
}

// Joue un coup entier hors écran. Renvoie { balls, firstHit, potted }.
export function simulate(balls, angle, power, dt = 1 / 120, maxT = 14) {
  const bs = cloneBalls(balls);
  const ev = { firstHit: null, potted: [] };
  shoot(bs, angle, power);
  for (let t = 0; t < maxT; t += dt) if (!step(bs, dt, ev)) break;
  return { balls: bs, ...ev };
}

// Première boule que touchera la blanche dans cette direction (pour la ligne de visée).
export function aimGuide(balls, angle) {
  const cue = balls[0];
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = null;
  for (const b of balls) {
    if (b.in || b.n === 0) continue;
    const fx = b.x - cue.x;
    const fy = b.y - cue.y;
    const proj = fx * dx + fy * dy;
    if (proj <= 0) continue;
    const perp2 = fx * fx + fy * fy - proj * proj;
    if (perp2 > 4 * R * R) continue;
    const t = proj - Math.sqrt(4 * R * R - perp2);
    if (!best || t < best.t) best = { t, ball: b };
  }
  // sinon, jusqu'à la bande
  let wall = Infinity;
  if (dx > 0) wall = Math.min(wall, (TW - R - cue.x) / dx);
  if (dx < 0) wall = Math.min(wall, (R - cue.x) / dx);
  if (dy > 0) wall = Math.min(wall, (TH - R - cue.y) / dy);
  if (dy < 0) wall = Math.min(wall, (R - cue.y) / dy);
  if (best && best.t < wall) {
    const gx = cue.x + dx * best.t;
    const gy = cue.y + dy * best.t;
    const nx = best.ball.x - gx;
    const ny = best.ball.y - gy;
    const l = Math.hypot(nx, ny) || 1;
    return { x: gx, y: gy, ball: best.ball.n, dir: { x: nx / l, y: ny / l } };
  }
  return { x: cue.x + dx * wall, y: cue.y + dy * wall, ball: null };
}

export const canPlace = (balls, x, y) =>
  x >= R && x <= TW - R && y >= R && y <= TH - R && balls.every((b) => b.in || b.n === 0 || (b.x - x) ** 2 + (b.y - y) ** 2 >= 4 * R * R + 1);

/* ---------- Règles du 8 ---------- */

// Partie : { balls, turn (0 = toi, 1 = IA), groups: [g0, g1], inHand, over, winner, msg, shots }
export function newGame(firstTurn = 0, rng = Math.random) {
  return { balls: rack(rng), turn: firstTurn, groups: [null, null], inHand: false, over: false, winner: null, msg: "", shots: 0, broke: false };
}

export const remaining = (g, p) => (g.groups[p] ? g.balls.filter((b) => !b.in && groupOf(b.n) === g.groups[p]).length : 7);
export const onEight = (g, p) => !!g.groups[p] && remaining(g, p) === 0;

// Applique le résultat d'un coup (ev = { firstHit, potted }) aux règles. Modifie g et renvoie un message.
export function resolve(g, ev) {
  const p = g.turn;
  const o = 1 - p;
  const wasOnEight = onEight(g, p);
  const mine = g.groups[p];
  let foul = "";
  if (ev.potted.includes(0)) foul = "la blanche est tombée";
  else if (ev.firstHit === null) foul = "aucune boule touchée";
  else if (!mine && ev.firstHit === 8 && g.broke) foul = "le 8 touché en premier";
  else if (mine && wasOnEight && ev.firstHit !== 8) foul = "il fallait toucher le 8 en premier";
  else if (mine && !wasOnEight && groupOf(ev.firstHit) !== mine) foul = "boule adverse (ou le 8) touchée en premier";
  g.shots++;
  const breakShot = !g.broke;
  g.broke = true;

  // le 8 est tombé : fin de partie
  if (ev.potted.includes(8)) {
    if (breakShot && !foul) {
      // 8 empoché à la casse : on le replace au point
      const eight = g.balls.find((b) => b.n === 8);
      eight.in = false; eight.x = 600; eight.y = TH / 2;
      while (!canPlaceAny(g.balls, eight)) eight.x += 2 * R + 1;
    } else {
      g.over = true;
      g.winner = wasOnEight && !foul ? p : o;
      return (g.msg = g.winner === p ? `${who(p)} empoche le 8 : victoire !` : `${who(p)} empoche le 8 trop tôt (ou avec une faute) : défaite.`);
    }
  }

  // attribution des groupes à la première boule empochée sans faute
  const pottedBalls = ev.potted.filter((n) => n !== 0 && n !== 8);
  if (!foul && !mine && pottedBalls.length && !breakShot) {
    const gr = groupOf(pottedBalls[0]);
    g.groups[p] = gr;
    g.groups[o] = gr === "solid" ? "stripe" : "solid";
  }
  if (ev.potted.includes(0)) {
    const cue = g.balls[0];
    cue.in = false; cue.vx = 0; cue.vy = 0; cue.x = 200; cue.y = TH / 2;
  }

  if (foul) {
    g.turn = o;
    g.inHand = true;
    const cue = g.balls[0];
    if (!canPlace(g.balls, cue.x, cue.y)) { cue.x = 200; cue.y = TH / 2; }
    return (g.msg = `Faute : ${foul}. ${who(o)} a la blanche en main.`);
  }
  g.inHand = false;
  const myGroup = g.groups[p];
  const scored = myGroup ? pottedBalls.filter((n) => groupOf(n) === myGroup).length : pottedBalls.length;
  if (scored > 0) {
    const assigned = !mine && myGroup ? ` ${who(p)} joue les ${GROUP_NAME[myGroup]}.` : "";
    return (g.msg = `${who(p)} empoche ${scored > 1 ? `${scored} boules` : "une boule"} et rejoue.${assigned}`);
  }
  g.turn = o;
  return (g.msg = `${who(p)} ne marque pas. À ${who(o).toLowerCase()} de jouer.`);
}

const canPlaceAny = (balls, ball) => balls.every((b) => b === ball || b.in || (b.x - ball.x) ** 2 + (b.y - ball.y) ** 2 >= 4 * R * R);
const who = (p) => (p === 0 ? "Toi" : "L'IA");

/* ---------- IA ---------- */

export const LEVELS = {
  easy: { name: "Facile", noise: 0.05, powerNoise: 0.12, tries: 30, reward: 150, blue: 0 },
  normal: { name: "Normal", noise: 0.022, powerNoise: 0.06, tries: 80, reward: 400, blue: 1 },
  hard: { name: "Difficile", noise: 0.007, powerNoise: 0.03, tries: 150, reward: 1000, blue: 2 }
};

function gauss(rng) {
  let u = 0;
  while (!u) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

// Note un coup simulé du point de vue du joueur p.
function evaluate(g, p, res) {
  const copy = { ...g, balls: res.balls, groups: [...g.groups] };
  const ev = { firstHit: res.firstHit, potted: res.potted };
  const before = { ...g, balls: g.balls };
  const mine = g.groups[p];
  const eightNow = onEight(before, p);
  if (ev.potted.includes(8)) return eightNow && !ev.potted.includes(0) && res.firstHit === 8 ? 10000 : -10000;
  if (ev.potted.includes(0) || res.firstHit === null) return -500;
  if (mine && !eightNow && groupOf(res.firstHit) !== mine) return -400;
  if (mine && eightNow && res.firstHit !== 8) return -400;
  if (!mine && res.firstHit === 8) return -400;
  let s = 0;
  for (const n of ev.potted) {
    const gr = groupOf(n);
    if (!mine) s += 100;
    else s += gr === mine ? 120 : -60;
  }
  // position de la blanche : on préfère qu'elle reste loin des bandes
  const cue = copy.balls[0];
  s += Math.min(cue.x, TW - cue.x, cue.y, TH - cue.y) * 0.05;
  return s;
}

// Choisit le coup de l'IA (joueur g.turn). Renvoie { angle, power, place? }.
export function aiShot(g, level = "normal", rng = Math.random) {
  const L = LEVELS[level] || LEVELS.normal;
  const p = g.turn;
  const places = g.inHand ? [{ x: 200, y: TH / 2 }, ...Array.from({ length: level === "easy" ? 0 : 5 }, () => ({ x: 40 + rng() * (TW - 80), y: 40 + rng() * (TH - 80) }))] : [null];
  let best = null;
  for (const place of places) {
    let balls = g.balls;
    if (place) {
      if (!canPlace(g.balls, place.x, place.y)) continue;
      balls = cloneBalls(g.balls); balls[0].x = place.x; balls[0].y = place.y;
    }
    const cue = balls[0];
    const mine = g.groups[p];
    const targets = balls.filter((b) => !b.in && b.n !== 0 && (onEight(g, p) ? b.n === 8 : mine ? groupOf(b.n) === mine : b.n !== 8));
    const cands = [];
    for (const t of targets) {
      for (const pk of POCKETS) {
        const tx = pk.x - t.x;
        const ty = pk.y - t.y;
        const l = Math.hypot(tx, ty);
        const gx = t.x - (tx / l) * 2 * R;
        const gy = t.y - (ty / l) * 2 * R;
        const ang = Math.atan2(gy - cue.y, gx - cue.x);
        // angle de coupe trop fin : on oublie
        const cut = Math.abs(Math.atan2(Math.sin(ang - Math.atan2(ty, tx)), Math.cos(ang - Math.atan2(ty, tx))));
        if (cut > 1.25) continue;
        const dist = Math.hypot(gx - cue.x, gy - cue.y) + l;
        const pw = Math.min(1, 0.22 + dist / 1500);
        cands.push({ angle: ang, power: pw }, { angle: ang, power: Math.min(1, pw * 1.5) });
      }
    }
    // quelques coups au hasard (dégagement, casse)
    const extra = g.broke ? 12 : 0;
    for (let i = 0; i < extra; i++) cands.push({ angle: rng() * Math.PI * 2, power: 0.3 + rng() * 0.5 });
    if (!g.broke) cands.push({ angle: Math.atan2(TH / 2 - cue.y, 590 - cue.x) + (rng() - 0.5) * 0.02, power: 1 });
    cands.sort(() => rng() - 0.5);
    for (const c of cands.slice(0, L.tries)) {
      const res = simulate(balls, c.angle, c.power, 1 / 60, 10);
      const s = evaluate(g, p, res) + rng() * 5;
      if (!best || s > best.s) best = { ...c, s, place };
    }
  }
  if (!best) best = { angle: rng() * Math.PI * 2, power: 0.5, place: g.inHand ? { x: 200, y: TH / 2 } : null };
  return {
    angle: best.angle + gauss(rng) * L.noise,
    power: Math.max(0.1, Math.min(1, best.power * (1 + gauss(rng) * L.powerNoise))),
    place: best.place
  };
}

/* ---------- Sauvegarde (statistiques seulement) ---------- */

export function freshBilliard() { return { wins: { easy: 0, normal: 0, hard: 0 }, games: 0, losses: 0, streak: 0, best: 0 }; }
export function sanitizeBilliard(raw) {
  const s = freshBilliard();
  if (!raw || typeof raw !== "object") return s;
  const n = (v) => Math.max(0, Math.floor(Number(v)) || 0);
  for (const k of Object.keys(s.wins)) s.wins[k] = n(raw.wins?.[k]);
  for (const k of ["games", "losses", "streak", "best"]) s[k] = n(raw[k]);
  return s;
}
