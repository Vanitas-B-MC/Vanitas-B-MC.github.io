// js/artillery.js — logique de « Barrage Néon » (artillerie au tour par tour façon Worms). Aucun accès à la page ici :
// ui-artillery.js dessine et envoie les commandes.
//
// - Le terrain est un masque d'un octet par pixel (1 = solide). Chaque explosion y creuse un trou ; la liste
//   g.carves dit à l'interface quelles zones redessiner.
// - Chaque équipe joue à tour de rôle avec un de ses mercenaires : se déplacer, sauter, viser, choisir une arme,
//   tirer. Après le tir, 3 s pour se mettre à l'abri, puis on attend que tout se pose avant le tour suivant.
// - Le vent dévie les roquettes ; tomber dans l'eau tue ; tomber de haut fait mal. Après 20 tours, l'eau monte.
// - L'IA essaie des centaines de tirs en simulation (même physique que le vrai jeu) et garde le meilleur,
//   avec plus ou moins d'erreur selon la difficulté.

export const W = 1800;
export const H = 900;
export const STEP = 1 / 120;
export const UNIT_R = 7;
export const GRAVITY = 620;
const WALK = 62;
const TURN_TIME = 45;
const RETREAT = 3;
const MAX_POWER = 920;

export const WEAPONS = {
  bazooka: { name: "Lance-roquettes", key: "1", ammo: Infinity, kind: "shot", desc: "Roquette déviée par le vent, explose au contact." },
  grenade: { name: "Grenade", key: "2", ammo: Infinity, kind: "throw", desc: "Rebondit, explose au bout de 3 s." },
  cluster: { name: "Grenade à fragments", key: "3", ammo: 3, kind: "throw", desc: "Explose en 5 éclats." },
  shotgun: { name: "Fusil à pompe", key: "4", ammo: Infinity, kind: "hitscan", desc: "Deux tirs directs par tour." },
  bat: { name: "Batte néon", key: "5", ammo: Infinity, kind: "melee", desc: "Envoie valser un ennemi au contact." },
  dynamite: { name: "Dynamite", key: "6", ammo: 1, kind: "drop", desc: "Posée à tes pieds, explose fort après 5 s." },
  mine: { name: "Mine", key: "7", ammo: 2, kind: "drop", desc: "S'arme en 2 s, saute quand on passe à côté." },
  drone: { name: "Drone kamikaze", key: "8", ammo: 1, kind: "drone", desc: "Roule et saute tout seul ; Espace pour le faire sauter." },
  airstrike: { name: "Frappe aérienne", key: "9", ammo: 1, kind: "target", desc: "Clique une cible : 5 missiles tombent du ciel." },
  teleport: { name: "Téléporteur", key: "0", ammo: 2, kind: "target", desc: "Clique où apparaître." },
  neon: { name: "Grenade néon", key: "N", ammo: 1, kind: "throw", desc: "Énorme, et ses éclats explosent encore." },
  skip: { name: "Passer le tour", key: "P", ammo: Infinity, kind: "skip", desc: "Ne rien faire ce tour-ci." },
};
export const WEAPON_ORDER = Object.keys(WEAPONS);

export const MAPS = {
  ile: "Île",
  archipel: "Archipel",
  ruines: "Ville en ruines",
};
export const DIFFS = {
  easy: { name: "Facile", angle: 0.16, power: 0.12, think: 1.4 },
  normal: { name: "Normal", angle: 0.07, power: 0.06, think: 1.0 },
  hard: { name: "Difficile", angle: 0.025, power: 0.025, think: 0.7 },
};
export const TEAMS = [
  { name: "Les Néons", color: "#00f0ff", dark: "#04606a", names: ["Spark", "Néva", "Rivet", "Kilo"] },
  { name: "Les Rouilles", color: "#ff2a6d", dark: "#6a0c2a", names: ["Bastos", "Grinch", "Sulfure", "Tôle"] },
];

/* ---------- Hasard reproductible ---------- */

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Terrain ---------- */

export const solidAt = (g, x, y) => {
  x |= 0; y |= 0;
  if (x < 0 || x >= W || y < 0) return false;
  if (y >= H) return true;
  return g.mask[y * W + x] === 1;
};

function fillColumn(mask, x, top) {
  for (let y = Math.max(0, Math.floor(top)); y < H; y++) mask[y * W + x] = 1;
}
function rect(mask, x0, y0, w, h, v) {
  for (let y = Math.max(0, y0 | 0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x0 + w); x++) mask[y * W + x] = v;
}
function disc(mask, cx, cy, r, v) {
  for (let y = Math.max(0, (cy - r) | 0); y <= Math.min(H - 1, cy + r); y++) {
    const dy = y - cy;
    const half = Math.sqrt(Math.max(0, r * r - dy * dy));
    for (let x = Math.max(0, (cx - half) | 0); x <= Math.min(W - 1, cx + half); x++) mask[y * W + x] = v;
  }
}

export function generateTerrain(map, seed) {
  const R = rng(seed);
  const mask = new Uint8Array(W * H);
  const waves = Array.from({ length: 5 }, (_, i) => ({ a: (R() * 60 + 20) / (i + 1), f: (R() * 0.004 + 0.002) * (i + 1), p: R() * 10 }));
  const height = (x) => waves.reduce((s, w) => s + Math.sin(x * w.f + w.p) * w.a, 0);
  if (map === "ile") {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x - 120, W - 120 - x);
      if (edge < -60) continue;
      const fall = edge < 120 ? (120 - edge) * 1.8 : 0;
      fillColumn(mask, x, 470 + height(x) + fall);
    }
    for (let i = 0; i < 7; i++) disc(mask, 250 + R() * (W - 500), 600 + R() * 160, 30 + R() * 45, 0);          // grottes
    for (let i = 0; i < 3; i++) rect(mask, 300 + R() * (W - 600), 220 + R() * 120, 90 + R() * 90, 16, 1);      // plateformes
  } else if (map === "archipel") {
    const isl = 4;
    for (let k = 0; k < isl; k++) {
      const cx = 220 + k * ((W - 440) / (isl - 1));
      const half = 130 + R() * 60;
      for (let x = Math.max(0, Math.floor(cx - half)); x < Math.min(W, cx + half); x++) {
        const t = Math.abs(x - cx) / half;
        fillColumn(mask, x, 520 + height(x) * 0.6 + t * t * 260 - (k % 2 ? 40 : 0));
      }
    }
    for (let k = 0; k < isl - 1; k++) {
      const x0 = 220 + k * ((W - 440) / (isl - 1)) + 100;
      rect(mask, x0, 470 + R() * 60, (W - 440) / (isl - 1) - 200, 10, 1);                                       // ponts
    }
    for (let i = 0; i < 4; i++) rect(mask, 200 + R() * (W - 400), 230 + R() * 120, 70 + R() * 70, 14, 1);
  } else {
    // Ville en ruines : un sol, des immeubles avec des étages creusés, des passerelles.
    for (let x = 0; x < W; x++) if (x > 60 && x < W - 60) fillColumn(mask, x, 700 + height(x) * 0.3);
    let x = 120;
    while (x < W - 200) {
      const w = 90 + R() * 110;
      const h = 140 + R() * 300;
      const top = 700 - h;
      rect(mask, x, top, w, h + 20, 1);
      for (let fy = top + 30; fy < 680; fy += 70) if (R() < 0.75) rect(mask, x + 10, fy, w - 20, 40, 0);    // étages
      if (R() < 0.5) disc(mask, x + w * R(), top, 40 + R() * 30, 0);                                             // toit effondré
      x += w + 60 + R() * 90;
    }
    for (let i = 0; i < 4; i++) rect(mask, 200 + R() * (W - 400), 250 + R() * 200, 80 + R() * 80, 10, 1);
  }
  return mask;
}

// Première surface solide en descendant depuis le haut, à cette abscisse (null si on tombe dans l'eau).
export function surfaceY(g, x, from = 0) {
  for (let y = from; y < g.water; y++) if (solidAt(g, x, y)) return y;
  return null;
}

/* ---------- Partie ---------- */

export function newGame(opt = {}) {
  const seed = opt.seed ?? (Math.random() * 1e9) | 0;
  const map = opt.map in MAPS ? opt.map : "ile";
  const size = Math.max(1, Math.min(4, opt.size || 3));
  const g = {
    seed, map, size, diff: opt.diff in DIFFS ? opt.diff : "normal", versus: !!opt.versus,
    mask: generateTerrain(map, seed), R: rng(seed ^ 0x9e3779b9),
    water: 840, wind: 0, turn: 0, team: 0, state: "aim", timer: TURN_TIME, retreat: 0,
    units: [], projectiles: [], mines: [], crates: [], fx: [], carves: [{ all: true }], events: [],
    weapon: "bazooka", ammo: [{}, {}], cursor: [0, 0], power: 0, charging: false, shotsLeft: 0, target: null,
    drone: null, settleT: 0, winner: null, t: 0, ai: null, stats: { kills: [0, 0], dmg: [0, 0], shots: 0 },
  };
  for (const t of [0, 1]) for (const [id, w] of Object.entries(WEAPONS)) g.ammo[t][id] = w.ammo;
  // placement : alterné, pas trop près les uns des autres
  const taken = [];
  for (let i = 0; i < size * 2; i++) {
    const team = i % 2;
    let x = 0, y = 0;
    for (let k = 0; k < 400; k++) {
      const cx = 80 + g.R() * (W - 160);
      const sy = surfaceY(g, cx | 0);
      if (sy === null || sy < 40 || taken.some((o) => Math.abs(o - cx) < 70)) continue;
      x = cx; y = sy - UNIT_R - 1; break;
    }
    if (!x) { x = 100 + g.R() * (W - 200); y = 100; }
    taken.push(x);
    g.units.push({ id: i, team, name: TEAMS[team].names[Math.floor(i / 2)], x, y, vx: 0, vy: 0, hp: 100, alive: true, facing: x < W / 2 ? 1 : -1, aim: -0.6, ground: false, fallFrom: y, hurt: 0, shown: 100 });
  }
  // quelques mines au départ
  for (let i = 0; i < 4; i++) {
    const x = 150 + g.R() * (W - 300);
    const sy = surfaceY(g, x | 0);
    if (sy !== null && !g.units.some((u) => Math.abs(u.x - x) < 50)) g.mines.push({ x, y: sy - 4, vx: 0, vy: 0, armed: true, fuse: -1, owner: -1 });
  }
  g.cursor = [0, 0];
  g.active = g.units[0].id;
  newWind(g);
  settleUnits(g);
  return g;
}

function newWind(g) { g.wind = Math.round((g.R() * 2 - 1) * 10) / 10; }
const unit = (g, id) => g.units.find((u) => u.id === id);
export const activeUnit = (g) => unit(g, g.active);
export const isHuman = (g, team) => team === 0 || g.versus;

function settleUnits(g) {
  for (const u of g.units) {
    for (let k = 0; k < 200 && !onGround(g, u); k++) u.y += 1;
    u.ground = onGround(g, u);
    u.fallFrom = u.y;
  }
}

/* ---------- Corps physiques ---------- */

function hitsCircle(g, x, y, r) {
  if (solidAt(g, x, y)) return true;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (solidAt(g, x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
  }
  return false;
}
// Au sol si un point de la moitié basse du cercle (élargi de 1,5 px) touche le terrain.
const onGround = (g, u) => {
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.15 + 0.7 * (i / 8));
    if (solidAt(g, u.x + Math.cos(a) * (UNIT_R + 1.5), u.y + Math.sin(a) * (UNIT_R + 1.5))) return true;
  }
  return false;
};

// Normale de la surface au point (x, y) : moyenne des directions vers le vide.
function normalAt(g, x, y) {
  let nx = 0, ny = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const cx = Math.cos(a), cy = Math.sin(a);
    if (!solidAt(g, x + cx * 5, y + cy * 5)) { nx += cx; ny += cy; }
  }
  const l = Math.hypot(nx, ny) || 1;
  return [nx / l, ny / l || -1];
}

function stepUnit(g, u, dt) {
  if (!u.alive) return;
  if (u.ground && Math.abs(u.vx) < 1 && Math.abs(u.vy) < 1) {
    if (!onGround(g, u)) { u.ground = false; u.fallFrom = u.y; }
    return;
  }
  u.vy += GRAVITY * dt;
  const n = Math.ceil(Math.max(Math.abs(u.vx), Math.abs(u.vy)) * dt / 2) + 1;
  for (let i = 0; i < n; i++) {
    const nx = u.x + (u.vx * dt) / n;
    const ny = u.y + (u.vy * dt) / n;
    if (!hitsCircle(g, nx, u.y, UNIT_R)) u.x = nx;
    else {
      // petite marche : on remonte jusqu'à 4 px
      let climbed = false;
      for (let k = 1; k <= 4 && u.vy >= 0; k++) if (!hitsCircle(g, nx, u.y - k, UNIT_R)) { u.x = nx; u.y -= k; climbed = true; break; }
      if (!climbed) u.vx *= -0.3;
    }
    if (!hitsCircle(g, u.x, ny, UNIT_R)) u.y = ny;
    else {
      if (u.vy > 0) {
        // atterrissage
        const fall = u.vy;
        u.vy = 0;
        u.vx *= 0.5;
        if (Math.abs(u.vx) < 30) u.vx = 0;
        if (fall > 420) hurt(g, u, Math.round((fall - 420) / 9), "chute");
        if (onGround(g, u) && u.vx === 0) { u.ground = true; u.fallFrom = u.y; return; }
      } else u.vy = 0;
    }
  }
  u.ground = false;
  // coincé sans bouger (entre deux pentes) : on le considère posé
  if (Math.abs(u.vx) < 1 && Math.abs(u.vy) < 1 && hitsCircle(g, u.x, u.y + 1.5, UNIT_R)) { u.stuck = (u.stuck || 0) + dt; if (u.stuck > 0.3) { u.ground = true; u.stuck = 0; u.vy = 0; } }
  else u.stuck = 0;
  if (u.y > g.water) drown(g, u);
  if (u.x < -40 || u.x > W + 40) drown(g, u);
}

function drown(g, u) {
  if (!u.alive) return;
  u.alive = false;
  u.hp = 0;
  u.drowned = true;
  g.fx.push({ kind: "splash", x: u.x, y: g.water, t: 1 });
  g.fx.push({ kind: "text", x: u.x, y: g.water - 30, text: `${u.name} coule !`, color: "#7ad8ff", t: 1.6 });
  g.events.push("splash");
  g.stats.kills[1 - u.team]++;
}

function hurt(g, u, dmg, why) {
  if (!u.alive || dmg <= 0) return;
  dmg = Math.round(dmg);
  u.hp = Math.max(0, u.hp - dmg);
  u.hurt = 1;
  g.stats.dmg[1 - u.team] += dmg;
  if (u.hp <= 0 && !u.dying) u.dying = 0.6;
  g.fx.push({ kind: "text", x: u.x, y: u.y - 24, text: `-${dmg}`, color: why === "chute" ? "#ffd23f" : TEAMS[u.team].color, t: 1.4 });
  if (u.id === g.active && (g.state === "aim" || g.state === "retreat")) { g.state = "settle"; g.charging = false; g.settleT = 0; }
}

/* ---------- Explosions ---------- */

export function explode(g, x, y, r, dmg, opt = {}) {
  // trou dans le terrain
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
  if (!opt.noCarve) {
    disc(g.mask, x, y, r, 0);
    g.carves.push({ x: x0 - 3, y: y0 - 3, w: x1 - x0 + 7, h: y1 - y0 + 7, cx: x, cy: y, r });
  }
  g.fx.push({ kind: "boom", x, y, r, t: 0.5 });
  g.events.push(r > 45 ? "bigboom" : "boom");
  for (const u of g.units) {
    if (!u.alive) continue;
    const d = Math.hypot(u.x - x, u.y - y);
    const reach = r + UNIT_R + 6;
    if (d > reach) continue;
    const k = 1 - d / reach;
    hurt(g, u, dmg * (0.35 + 0.65 * k), "boom");
    const a = d > 0.5 ? Math.atan2(u.y - y, u.x - x) : -Math.PI / 2;
    const push = dmg * 7.5 * (0.3 + 0.7 * k);
    u.vx += Math.cos(a) * push;
    u.vy += Math.sin(a) * push - push * 0.35;
    u.ground = false;
  }
  for (const m of g.mines) if (Math.hypot(m.x - x, m.y - y) < r + 20 && m.fuse < 0) { m.fuse = 0.25; m.armed = true; }
  for (const c of g.crates) if (Math.hypot(c.x - x, c.y - y) < r + 10) c.gone = true;
}

/* ---------- Projectiles ---------- */

const SPEC = {
  bazooka: { r: 42, dmg: 48, wind: true, contact: true },
  grenade: { r: 38, dmg: 44, fuse: 3, bounce: 0.45 },
  cluster: { r: 30, dmg: 26, fuse: 3, bounce: 0.45, frags: 5, frag: "frag" },
  frag: { r: 22, dmg: 18, contact: true },
  neon: { r: 70, dmg: 60, fuse: 3, bounce: 0.5, frags: 6, frag: "neonfrag" },
  neonfrag: { r: 40, dmg: 34, fuse: 1.6, bounce: 0.5 },
  dynamite: { r: 75, dmg: 65, fuse: 5, bounce: 0.15 },
  missile: { r: 36, dmg: 34, contact: true },
};

function spawn(g, kind, x, y, vx, vy, owner) {
  const s = SPEC[kind];
  g.projectiles.push({ kind, x, y, vx, vy, owner, fuse: s.fuse ?? -1, rest: false, age: 0, spin: 0 });
}

// Un pas de projectile ; renvoie l'événement de fin (« boom », « water ») ou null. sim : ne modifie rien.
function stepProjectile(g, p, dt, sim = false) {
  const s = SPEC[p.kind];
  p.age += dt;
  if (s.fuse) { p.fuse -= dt; if (p.fuse <= 0) return "boom"; }
  if (p.rest) {
    if (!solidAt(g, p.x, p.y + 4)) p.rest = false;
    else return null;
  }
  p.vy += GRAVITY * dt;
  if (s.wind) p.vx += g.wind * 140 * dt;
  p.spin += dt * (p.vx > 0 ? 8 : -8);
  const steps = Math.ceil(Math.hypot(p.vx, p.vy) * dt / 3) + 1;
  for (let i = 0; i < steps; i++) {
    const nx = p.x + (p.vx * dt) / steps, ny = p.y + (p.vy * dt) / steps;
    if (s.contact) {
      if (p.age > 0.04) for (const u of g.units) if (u.alive && (u.id !== p.owner || p.age > 0.3) && Math.hypot(u.x - nx, u.y - ny) < UNIT_R + 2) { p.x = nx; p.y = ny; return "boom"; }
      if (solidAt(g, nx, ny)) { p.x = nx; p.y = ny; return "boom"; }
    } else if (solidAt(g, nx, ny)) {
      const [nxn, nyn] = normalAt(g, nx, ny);
      const dot = p.vx * nxn + p.vy * nyn;
      p.vx = (p.vx - 2 * dot * nxn) * s.bounce;
      p.vy = (p.vy - 2 * dot * nyn) * s.bounce;
      if (!sim && Math.abs(dot) > 120) g.events.push("bounce");
      if (Math.hypot(p.vx, p.vy) < 40) { p.vx = 0; p.vy = 0; p.rest = true; }
      // sort du sol
      for (let k = 0; k < 6 && solidAt(g, p.x, p.y); k++) { p.x += nxn; p.y += nyn; }
      break;
    }
    p.x = nx; p.y = ny;
  }
  if (p.y > g.water) return "water";
  if (p.x < -200 || p.x > W + 200) return "water";
  return null;
}

function detonate(g, p) {
  const s = SPEC[p.kind];
  explode(g, p.x, p.y, s.r, s.dmg);
  if (s.frags) for (let i = 0; i < s.frags; i++) {
    const a = -Math.PI / 2 + (i - (s.frags - 1) / 2) * 0.45;
    const sp = 230 + g.R() * 120;
    spawn(g, s.frag, p.x, p.y - 6, Math.cos(a) * sp, Math.sin(a) * sp, p.owner);
  }
}

/* ---------- Tir ---------- */

export function aimVector(u) {
  const a = u.aim;             // 0 = horizontal, négatif = vers le haut
  return [Math.cos(a) * u.facing, Math.sin(a)];
}

function fire(g, power) {
  const u = activeUnit(g);
  const w = g.weapon;
  const team = u.team;
  if (g.ammo[team][w] <= 0) return;
  const [dx, dy] = aimVector(u);
  const sx = u.x + dx * 12, sy = u.y - 2 + dy * 12;
  g.stats.shots++;
  let after = "retreat";
  if (w === "bazooka") { spawn(g, "bazooka", sx, sy, dx * power * MAX_POWER, dy * power * MAX_POWER, u.id); g.events.push("rocket"); }
  else if (w === "grenade" || w === "cluster" || w === "neon") { spawn(g, w, sx, sy, dx * power * MAX_POWER * 0.8, dy * power * MAX_POWER * 0.8, u.id); g.events.push("throw"); }
  else if (w === "dynamite") { spawn(g, "dynamite", u.x + u.facing * 6, u.y, u.facing * 40, -60, u.id); g.events.push("throw"); }
  else if (w === "mine") { g.mines.push({ x: u.x + u.facing * 10, y: u.y, vx: u.facing * 30, vy: -80, armed: false, arm: 2, fuse: -1, owner: u.id }); g.events.push("throw"); }
  else if (w === "shotgun") {
    shotgun(g, u, dx, dy);
    g.shotsLeft--;
    if (g.shotsLeft > 0) { g.ammo[team][w] -= 0; return; }
  } else if (w === "bat") {
    g.events.push("swing");
    for (const o of g.units) {
      if (!o.alive || o === u) continue;
      const rx = o.x - u.x, ry = o.y - u.y;
      if (Math.hypot(rx, ry) > 26 || Math.sign(rx || u.facing) !== u.facing) continue;
      hurt(g, o, 30, "bat");
      o.vx = dx * 520; o.vy = dy * 520 - 120; o.ground = false;
      g.events.push("bat");
    }
  } else if (w === "drone") {
    g.drone = { x: u.x + u.facing * 10, y: u.y, vx: u.facing * 75, vy: 0, facing: u.facing, t: 6, owner: u.id, jumpT: 0 };
    after = "drone";
    g.events.push("drone");
  } else if (w === "airstrike") {
    if (!g.target) return;
    for (let i = 0; i < 5; i++) spawn(g, "missile", g.target.x + (i - 2) * 34 - u.facing * 80, -40 - i * 20, u.facing * 120, 120, u.id);
    g.events.push("airstrike");
    g.target = null;
  } else if (w === "teleport") {
    if (!g.target) return;
    u.x = g.target.x; u.y = g.target.y; u.vx = 0; u.vy = 0; u.ground = false;
    g.fx.push({ kind: "tp", x: u.x, y: u.y, t: 0.6 });
    g.events.push("teleport");
    g.target = null;
    after = "settle";
  } else if (w === "skip") after = "settle";
  if (Number.isFinite(g.ammo[team][w])) g.ammo[team][w]--;
  g.charging = false;
  g.power = 0;
  if (after === "retreat") { g.state = "retreat"; g.retreat = RETREAT; }
  else if (after === "drone") g.state = "drone";
  else { g.state = "settle"; g.settleT = 0; }
}

function shotgun(g, u, dx, dy) {
  g.events.push("shotgun");
  let x = u.x + dx * 10, y = u.y - 2 + dy * 10;
  for (let i = 0; i < 160; i++) {
    x += dx * 4; y += dy * 4;
    const hit = g.units.find((o) => o.alive && o !== u && Math.hypot(o.x - x, o.y - y) < UNIT_R + 2);
    if (hit) {
      hurt(g, hit, 25, "shot");
      hit.vx += dx * 260; hit.vy += dy * 260 - 90; hit.ground = false;
      g.fx.push({ kind: "tracer", x0: u.x, y0: u.y - 2, x1: x, y1: y, t: 0.25 });
      return;
    }
    if (solidAt(g, x, y)) { explode(g, x, y, 11, 0, {}); g.fx.push({ kind: "tracer", x0: u.x, y0: u.y - 2, x1: x, y1: y, t: 0.25 }); return; }
  }
  g.fx.push({ kind: "tracer", x0: u.x, y0: u.y - 2, x1: x, y1: y, t: 0.25 });
}

/* ---------- Commandes ---------- */

export function selectWeapon(g, id) {
  if (!(id in WEAPONS) || g.state !== "aim" || g.charging) return false;
  const team = activeUnit(g).team;
  if (g.ammo[team][id] <= 0) return false;
  g.weapon = id;
  g.target = null;
  g.shotsLeft = id === "shotgun" ? 2 : 0;
  return true;
}

// Cible pour la frappe aérienne et le téléporteur (clic sur le terrain). Le tir part aussitôt.
export function setTarget(g, x, y) {
  if (g.state !== "aim") return false;
  const kind = WEAPONS[g.weapon].kind;
  if (kind !== "target") return false;
  if (g.weapon === "teleport" && (hitsCircle(g, x, y, UNIT_R) || y > g.water - 20 || y < 10)) { g.events.push("denied"); return false; }
  g.target = { x, y };
  fire(g, 1);
  return true;
}

/* ---------- Mise à jour ----------
   input : { left, right, up, down, jump, backflip, fire (maintenu) } — appuis détectés ici (front montant). */

export function update(g, input, dt) {
  g.events = [];
  g.t += dt;
  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter((f) => f.t > 0);
  const pressed = (k) => input[k] && !g.prev?.[k];
  const u = activeUnit(g);

  if (g.state === "over") { physics(g, dt); g.prev = { ...input }; return g.events; }

  if (g.state === "aim" || g.state === "retreat") {
    g.timer -= dt;
    if (g.state === "retreat") { g.retreat -= dt; if (g.retreat <= 0) { g.state = "settle"; g.settleT = 0; } }
    if (g.timer <= 0 && g.state === "aim") { g.state = "settle"; g.settleT = 0; g.charging = false; g.events.push("timeout"); }
    const human = isHuman(g, u.team);
    const ctl = human ? input : aiInput(g, u, dt);
    const press = human ? pressed : (k) => ctl[k];
    if (u.alive && u.ground && !g.charging) {
      const dir = (ctl.right ? 1 : 0) - (ctl.left ? 1 : 0);
      if (dir) { u.facing = dir; walk(g, u, dir * WALK * dt); }
      if (press("jump")) { u.vx = u.facing * 160; u.vy = -260; u.ground = false; g.events.push("jump"); }
      else if (press("backflip")) { u.vx = -u.facing * 80; u.vy = -360; u.ground = false; g.events.push("jump"); }
    }
    if (g.state === "aim" && u.alive) {
      if (ctl.up) u.aim = Math.max(-1.5, u.aim - 1.6 * dt);
      if (ctl.down) u.aim = Math.min(1.5, u.aim + 1.6 * dt);
      const kind = WEAPONS[g.weapon].kind;
      if (kind === "shot" || kind === "throw") {
        if (ctl.fire && !g.charging) { g.charging = true; g.power = 0; }
        if (g.charging) {
          g.power = Math.min(1, g.power + dt / 1.1);
          if (!ctl.fire || g.power >= 1 || (!human && g.power >= ctl.power)) fire(g, g.power);
        }
      } else if (kind !== "target" && press("fire")) {
        if (g.weapon === "shotgun" && g.shotsLeft <= 0) g.shotsLeft = 2;
        fire(g, 1);
      }
    }
  } else if (g.state === "drone") {
    const d = g.drone;
    if (d) {
      d.t -= dt;
      d.vy += GRAVITY * dt;
      const ground = solidAt(g, d.x, d.y + 6);
      if (ground) {
        d.vy = Math.min(d.vy, 0);
        d.vx = d.facing * 80;
        if (solidAt(g, d.x + d.facing * 8, d.y)) { d.vy = -230; }
        d.jumpT -= dt;
        if (d.jumpT <= 0 && g.R() < dt * 0.6) { d.vy = -220; d.jumpT = 1; }
      }
      const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt;
      if (!solidAt(g, nx, d.y)) d.x = nx; else d.facing *= solidAt(g, nx, d.y - 14) ? -1 : 1;
      if (!solidAt(g, d.x, ny + 6) || d.vy < 0) d.y = ny;
      const near = g.units.some((o) => o.alive && o.id !== d.owner && Math.hypot(o.x - d.x, o.y - d.y) < 14);
      const human = isHuman(g, u.team);
      if (d.t <= 0 || near || (human && pressed("fire")) || (!human && d.t < d.aiAt)) { explode(g, d.x, d.y, 60, 55); g.drone = null; g.state = "settle"; g.settleT = 0; }
      else if (d.y > g.water) { g.drone = null; g.fx.push({ kind: "splash", x: d.x, y: g.water, t: 1 }); g.state = "settle"; g.settleT = 0; }
    } else { g.state = "settle"; g.settleT = 0; }
  }

  physics(g, dt);

  if (g.state === "settle") {
    g.settleT += dt;
    const moving = g.projectiles.length || g.units.some((o) => o.alive && !o.ground) || g.units.some((o) => o.dying > 0) || g.mines.some((m) => m.fuse >= 0);
    if (!moving && g.settleT > 0.8) nextTurn(g);
  }
  g.prev = { ...input };
  return g.events;
}

function walk(g, u, dx) {
  const nx = u.x + dx;
  for (let k = 0; k <= 6; k++) {
    if (!hitsCircle(g, nx, u.y - k, UNIT_R)) {
      u.x = nx; u.y -= k;
      // redescendre la pente
      for (let j = 0; j < 8 && !onGround(g, u); j++) u.y += 1;
      if (!onGround(g, u)) { u.ground = false; u.fallFrom = u.y; }
      u.step = (u.step || 0) + Math.abs(dx);
      return true;
    }
  }
  return false;
}

function physics(g, dt) {
  for (const u of g.units) stepUnit(g, u, dt);
  for (const u of g.units) {
    if (u.dying > 0) {
      u.dying -= dt;
      if (u.dying <= 0) {
        u.dying = 0;
        if (u.alive) {
          u.alive = false;
          g.stats.kills[1 - u.team]++;
          g.fx.push({ kind: "text", x: u.x, y: u.y - 30, text: `${u.name} est K.O.`, color: "#fcee0a", t: 1.6 });
          g.events.push("death");
          explode(g, u.x, u.y, 22, 12);
          if (u.id === g.active && (g.state === "aim" || g.state === "retreat" || g.state === "drone")) { g.state = "settle"; g.settleT = 0; }
        }
      }
    }
  }
  for (const p of g.projectiles) {
    const r = stepProjectile(g, p, dt);
    if (r === "boom") { p.done = true; detonate(g, p); }
    else if (r === "water") { p.done = true; g.fx.push({ kind: "splash", x: p.x, y: g.water, t: 0.8 }); g.events.push("plop"); }
  }
  g.projectiles = g.projectiles.filter((p) => !p.done);
  // mines
  for (const m of g.mines) {
    if (!solidAt(g, m.x, m.y + 4)) { m.vy += GRAVITY * dt; m.x += m.vx * dt; const ny = m.y + m.vy * dt; if (solidAt(g, m.x, ny + 4)) { m.vy = 0; m.vx = 0; } else m.y = ny; }
    if (m.y > g.water) { m.gone = true; continue; }
    if (!m.armed) { m.arm -= dt; if (m.arm <= 0) m.armed = true; continue; }
    if (m.fuse < 0 && g.units.some((o) => o.alive && Math.hypot(o.x - m.x, o.y - m.y) < 24)) { m.fuse = 1; g.events.push("beep"); }
    if (m.fuse >= 0) { m.fuse -= dt; if (m.fuse <= 0) { m.gone = true; explode(g, m.x, m.y, 38, 42); } }
  }
  g.mines = g.mines.filter((m) => !m.gone);
  // caisses
  for (const c of g.crates) {
    if (!solidAt(g, c.x, c.y + 9)) { c.y += (c.chute ? 70 : 300) * dt; if (c.y > g.water) c.gone = true; }
    else c.chute = false;
    const taker = g.units.find((o) => o.alive && Math.hypot(o.x - c.x, o.y - c.y) < 16);
    if (taker) {
      c.gone = true;
      if (c.kind === "soin") { taker.hp = Math.min(150, taker.hp + 30); g.fx.push({ kind: "text", x: c.x, y: c.y - 20, text: "+30 PV", color: "#5dffb0", t: 1.4 }); }
      else {
        const pick = ["cluster", "airstrike", "dynamite", "mine", "drone", "teleport", "neon"][Math.floor(g.R() * 7)];
        g.ammo[taker.team][pick] = (g.ammo[taker.team][pick] || 0) + 1;
        g.fx.push({ kind: "text", x: c.x, y: c.y - 20, text: `+1 ${WEAPONS[pick].name}`, color: "#fcee0a", t: 1.6 });
      }
      g.events.push("crate");
    }
  }
  g.crates = g.crates.filter((c) => !c.gone);
}

function nextTurn(g) {
  // victoire ?
  const alive = [0, 1].map((t) => g.units.some((u) => u.alive && u.team === t));
  if (!alive[0] || !alive[1]) {
    g.state = "over";
    g.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
    g.events.push("over");
    return;
  }
  g.turn++;
  g.team = 1 - g.team;
  // mercenaire suivant de cette équipe (chacun son tour)
  const mine = g.units.filter((u) => u.team === g.team);
  let idx = g.cursor[g.team];
  for (let k = 0; k < mine.length; k++) {
    const u = mine[(idx + k) % mine.length];
    if (u.alive) { g.active = u.id; g.cursor[g.team] = (idx + k + 1) % mine.length; break; }
  }
  g.state = "aim";
  g.timer = TURN_TIME;
  g.charging = false;
  g.power = 0;
  g.target = null;
  g.ai = null;
  if (g.ammo[g.team][g.weapon] <= 0 || g.weapon === "skip") g.weapon = "bazooka";
  g.shotsLeft = g.weapon === "shotgun" ? 2 : 0;
  newWind(g);
  // mort subite : l'eau monte
  if (g.turn >= 20) { g.water = Math.max(300, g.water - 22); g.fx.push({ kind: "text", x: activeUnit(g).x, y: activeUnit(g).y - 50, text: "Mort subite : l'eau monte !", color: "#7ad8ff", t: 2 }); }
  // caisse
  if (g.R() < 0.4) {
    const x = 100 + g.R() * (W - 200);
    if (surfaceY(g, x | 0) !== null) g.crates.push({ x, y: -20, kind: g.R() < 0.45 ? "soin" : "arme", chute: true });
  }
  for (const u of g.units) u.hurt = 0;
  g.events.push("turn");
}

/* ---------- IA ---------- */

// Simule un tir et renvoie le point d'explosion (ou null s'il finit dans l'eau).
function simulate(g, kind, x, y, vx, vy, owner) {
  const p = { kind, x, y, vx, vy, owner, fuse: SPEC[kind].fuse ?? -1, rest: false, age: 0, spin: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < 360; i++) {
    const r = stepProjectile(g, p, dt, true);
    if (r === "boom") return { x: p.x, y: p.y };
    if (r === "water") return null;
  }
  return { x: p.x, y: p.y };
}

// Valeur d'une explosion pour l'équipe qui tire : dégâts aux ennemis (plus si ça tue ou pousse vers l'eau), moins
// les dégâts à son équipe.
function judge(g, team, x, y, r, dmg) {
  let score = 0;
  for (const u of g.units) {
    if (!u.alive) continue;
    const d = Math.hypot(u.x - x, u.y - y);
    const reach = r + UNIT_R + 6;
    if (d > reach) continue;
    const hit = dmg * (0.35 + 0.65 * (1 - d / reach));
    const value = hit + (hit >= u.hp ? 40 : 0) + (u.y > g.water - 120 ? 10 : 0);
    score += u.team === team ? -value * 1.6 : value;
  }
  return score;
}

function planShot(g, u) {
  const team = u.team;
  let best = { score: 0.5, weapon: "bazooka", aim: -0.7, facing: u.facing, power: 0.6 };
  const try1 = (weapon, kind, speedK) => {
    const s = SPEC[kind];
    for (const facing of [-1, 1]) for (let aim = -1.45; aim <= 0.9; aim += 0.075) for (let pw = 0.25; pw <= 1.001; pw += 0.06) {
      const dx = Math.cos(aim) * facing, dy = Math.sin(aim);
      const hit = simulate(g, kind, u.x + dx * 12, u.y - 2 + dy * 12, dx * pw * MAX_POWER * speedK, dy * pw * MAX_POWER * speedK, u.id);
      if (!hit) continue;
      let score = judge(g, team, hit.x, hit.y, s.r, s.dmg);
      if (s.frags) score *= 1.25;
      if (score > best.score) best = { score, weapon, aim, facing, power: pw };
    }
  };
  try1("bazooka", "bazooka", 1);
  try1("grenade", "grenade", 0.8);
  if (g.ammo[team].cluster > 0) try1("cluster", "cluster", 0.8);
  // fusil à pompe : ligne directe
  for (const o of g.units) {
    if (!o.alive || o.team === team) continue;
    const d = Math.hypot(o.x - u.x, o.y - u.y);
    if (d > 500) continue;
    const aimTo = Math.atan2(o.y - u.y, Math.abs(o.x - u.x));
    const facing = o.x >= u.x ? 1 : -1;
    let clear = true;
    for (let t = 12; t < d - 8; t += 4) if (solidAt(g, u.x + Math.cos(aimTo) * facing * t, u.y - 2 + Math.sin(aimTo) * t)) { clear = false; break; }
    if (clear) {
      const score = 50 + (50 >= o.hp ? 40 : 0) + (o.y > g.water - 120 ? 15 : 0);
      if (score > best.score) best = { score, weapon: "shotgun", aim: aimTo, facing, power: 1 };
    }
    if (d < 24 && 30 + (o.y > g.water - 200 ? 40 : 0) > best.score) best = { score: 30 + (o.y > g.water - 200 ? 40 : 0), weapon: "bat", aim: -0.5, facing, power: 1 };
  }
  // frappe aérienne : au-dessus de l'ennemi le plus groupé, s'il n'y a rien de bon
  if (g.ammo[team].airstrike > 0 && best.score < 40) {
    for (const o of g.units) {
      if (!o.alive || o.team === team) continue;
      const score = judge(g, team, o.x, o.y, 36, 34) * 1.6;
      if (score > best.score) best = { score, weapon: "airstrike", target: { x: o.x, y: 100 }, facing: u.facing, aim: 0, power: 1 };
    }
  }
  return best;
}

function aiInput(g, u, dt) {
  const D = DIFFS[g.diff];
  const out = {};
  // après le tir : s'éloigner un peu de l'impact
  if (g.state === "retreat") { if (g.retreat > 1.5) out[u.facing > 0 ? "left" : "right"] = true; return out; }
  const noisy = (plan) => {
    const p = { ...plan };
    if (p.weapon !== "airstrike") {
      p.aim += (g.R() * 2 - 1) * D.angle;
      p.power = Math.max(0.2, Math.min(1, p.power + (g.R() * 2 - 1) * D.power));
    }
    return p;
  };
  if (!g.ai) {
    const plan = planShot(g, u);
    // rien de bon d'ici : on se rapproche d'abord
    g.ai = plan.score < 6 && g.timer > 20 ? { phase: "walk", walkT: 2.2, walkDir: nearestEnemyDir(g, u) } : { plan: noisy(plan), wait: 0.8 * D.think, phase: "think" };
  }
  const ai = g.ai;
  if (ai.phase === "walk") {
    ai.walkT -= dt;
    out[ai.walkDir > 0 ? "right" : "left"] = true;
    if (ai.walkT <= 0 || !u.ground) { ai.phase = "replan"; ai.wait = 0.5; }
    return out;
  }
  if (ai.phase === "replan") {
    if (!u.ground) return out;
    ai.wait -= dt;
    if (ai.wait <= 0) { ai.plan = noisy(planShot(g, u)); ai.phase = "think"; ai.wait = 0.3; }
    return out;
  }
  if (ai.phase === "think") {
    ai.wait -= dt;
    if (ai.wait <= 0) { ai.phase = "aim"; if (g.weapon !== ai.plan.weapon && !selectWeapon(g, ai.plan.weapon)) ai.plan.weapon = g.weapon; }
    return out;
  }
  if (ai.phase === "aim") {
    if (u.facing !== ai.plan.facing) { u.facing = ai.plan.facing; return out; }
    if (ai.plan.weapon === "airstrike") { setTarget(g, ai.plan.target.x, ai.plan.target.y); ai.phase = "done"; return out; }
    const diff = ai.plan.aim - u.aim;
    if (Math.abs(diff) > 0.03) { out[diff < 0 ? "up" : "down"] = true; return out; }
    u.aim = ai.plan.aim;
    ai.phase = "fire";
  }
  if (ai.phase === "fire") {
    out.fire = true;
    out.power = ai.plan.power;
    if (g.weapon === "shotgun") ai.phase = "fire2";
    else if (g.weapon === "bat") ai.phase = "done";
    return out;
  }
  if (ai.phase === "fire2") { ai.phase = "fire2b"; return out; }
  if (ai.phase === "fire2b") { out.fire = true; ai.phase = "done"; return out; }
  return out;
}

function nearestEnemyDir(g, u) {
  let best = null, bd = Infinity;
  for (const o of g.units) if (o.alive && o.team !== u.team) { const d = Math.abs(o.x - u.x); if (d < bd) { bd = d; best = o; } }
  return best && best.x < u.x ? -1 : 1;
}

/* ---------- Sauvegarde ---------- */

export function freshArtillery() {
  return { games: 0, wins: 0, losses: 0, kills: 0, firstWin: {}, streak: 0, bestStreak: 0, diff: "normal", size: 3, map: "ile", versus: false, sfx: true };
}

export function sanitizeArtillery(raw) {
  const s = freshArtillery();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["games", "wins", "losses", "kills", "streak", "bestStreak"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  for (const d of Object.keys(DIFFS)) if (raw.firstWin?.[d]) s.firstWin[d] = true;
  if (raw.diff in DIFFS) s.diff = raw.diff;
  if (raw.map in MAPS || raw.map === "random") s.map = raw.map;
  s.size = Math.max(1, Math.min(4, Math.floor(Number(raw.size) || 3)));
  s.versus = raw.versus === true;
  s.sfx = raw.sfx !== false;
  return s;
}
