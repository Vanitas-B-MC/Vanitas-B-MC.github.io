// js/doom.js — « Purge Néon » (FPS façon Doom) : logique du jeu, sans aucun accès au DOM.
//
// Le monde est une grille (voir doom-levels.js). Le joueur, les ennemis, les objets et les projectiles ont des
// positions à virgule (1 case = 1 unité). update(g, input, dt) fait avancer le jeu :
//   - déplacements avec collisions contre les murs et les portes fermées ;
//   - portes coulissantes (certaines verrouillées par une carte d'accès), interrupteur de sortie ;
//   - armes : lame (corps à corps), tir instantané (pistolet, fusil à pompe, mitrailleuse), projectiles (plasma) ;
//   - ennemis : réveil à vue ou au bruit, recherche de chemin (parcours en largeur depuis le joueur),
//     attaques à distance ou au corps à corps, douleur, mort ; barils qui explosent.

import { LEVELS, normalize, WALLS, KEY_FOR } from "./doom-levels.js";

export { LEVELS };

export const WEAPONS = [
  { id: "blade", key: 1, name: "Lame mono", ammo: null, rate: 0.42, melee: true, dmg: [20, 40], range: 1.25 },
  { id: "pistol", key: 2, name: "Pistolet", ammo: "bullets", rate: 0.36, dmg: [10, 18], spread: 0.012 },
  { id: "shotgun", key: 3, name: "Fusil à pompe", ammo: "shells", rate: 0.85, pellets: 7, dmg: [6, 13], spread: 0.09 },
  { id: "chaingun", key: 4, name: "Mitrailleuse", ammo: "bullets", rate: 0.1, dmg: [9, 16], spread: 0.035 },
  { id: "plasma", key: 5, name: "Fusil plasma", ammo: "cells", rate: 0.12, proj: true, dmg: [18, 30], speed: 15 },
  // armes lourdes du mode Brutal
  { id: "ssg", key: 6, name: "Super fusil à pompe", ammo: "shells", use: 2, rate: 1.15, pellets: 16, dmg: [6, 14], spread: 0.13, brutal: true },
  { id: "rocket", key: 7, name: "Lance-roquettes", ammo: "rockets", rate: 0.8, proj: true, rocket: true, dmg: [80, 110], speed: 10, brutal: true }
];
export const weaponById = (id) => WEAPONS.find((w) => w.id === id);
export const MAX_AMMO = { bullets: 200, shells: 50, cells: 300, rockets: 50 };
export const AMMO_NAME = { bullets: "balles", shells: "cartouches", cells: "cellules", rockets: "roquettes" };

export const MONSTER_DEF = {
  g: { name: "Garde cyborg", hp: 40, speed: 1.5, kind: "hitscan" /* tire des balles traçantes */, dmg: [5, 12], cool: 1.3, range: 14, pain: 0.6, size: 1, drop: "o" },
  z: { name: "Drone", hp: 30, speed: 1.9, kind: "proj", dmg: [8, 14], cool: 1.7, range: 14, pain: 0.5, size: 0.75, fly: true },
  c: { name: "Cyberpsycho", hp: 75, speed: 2.9, kind: "melee", dmg: [10, 20], cool: 0.8, range: 1.0, pain: 0.35, size: 1 },
  M: { name: "Méca de garde", hp: 900, speed: 1.0, kind: "boss", dmg: [20, 34], cool: 1.1, range: 18, pain: 0.06, size: 1.6 },
  x: { name: "Baril", hp: 15, speed: 0, kind: "barrel", size: 0.7 },
  // ennemis du mode Brutal
  H: { name: "Mitrailleur lourd", hp: 110, speed: 1.1, kind: "burst", dmg: [4, 9], cool: 1.9, range: 13, pain: 0.3, size: 1.15, drop: "k" },
  k: { name: "Drone kamikaze", hp: 20, speed: 3.6, kind: "kamikaze", dmg: [40, 55], cool: 0, range: 1.0, pain: 0, size: 0.7, fly: true },
  B: { name: "Brute", hp: 220, speed: 2.1, kind: "melee", dmg: [18, 30], cool: 1.0, range: 1.1, pain: 0.15, size: 1.25, drop: "s" }
};
export const SIZE = Object.fromEntries(Object.entries(MONSTER_DEF).map(([k, d]) => [k, d.size || 1]));

// Mode Brutal (façon Brutal Doom) : ennemis plus agressifs et nouveaux, exécutions, coup de pied, démembrement, armes lourdes.
export const BRUTAL_LINES = ["EXÉCUTION !", "DÉMEMBRÉ !", "PAS DE QUARTIER !", "RIP AND TEAR !", "DÉBRANCHÉ !", "RECYCLÉ !"];
export const SKILLS = [
  { id: 0, name: "Facile", dmg: 0.5, hp: 0.8 },
  { id: 1, name: "Normal", dmg: 1, hp: 1 },
  { id: 2, name: "Cauchemar néon", dmg: 1.6, hp: 1.25 }
];

const R_PLAYER = 0.25;
const R_MONSTER = 0.3;
const rand = (a, b) => a + Math.random() * (b - a);
const rint = ([a, b]) => Math.round(rand(a, b));

/* ---------- Chargement ---------- */

export function loadLevel(idx, skillId = 1, carry = null, { brutal = false } = {}) {
  const lv = LEVELS[idx];
  const rows = normalize(lv.map);
  const H = rows.length;
  const W = rows[0].length;
  const grid = [];
  const g = {
    idx, level: lv, W, H, grid, doors: new Map(), monsters: [], items: [], projectiles: [], effects: [],
    player: null, time: 0, kills: 0, killsTotal: 0, itemsTaken: 0, itemsTotal: 0, msgs: [], done: false, dead: false,
    skill: SKILLS[skillId] || SKILLS[1], field: null, fieldT: 0, flash: { dmg: 0, pick: 0, exec: 0 }, noise: 0, bossAlive: false, events: [],
    brutal, decals: [], combo: 0, comboT: 0, execs: 0, gibbed: 0
  };
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const c = rows[y][x];
      if (WALLS.includes(c) || c === "E") row.push(c);
      else if ("Drby".includes(c)) { row.push(c); g.doors.set(`${x},${y}`, { x, y, open: 0, state: "closed", t: 0, lock: c === "D" ? null : KEY_FOR[c] }); }
      else row.push(".");
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (c === "P") g.player = newPlayer(cx, cy, lv.dir || 0, carry);
      else if ("gzcMx".includes(c)) {
        // mode Brutal : une partie des ennemis devient un modèle plus dangereux
        let type = c;
        if (brutal) {
          const r = Math.random();
          if (c === "g" && r < 0.3) type = "H";
          else if (c === "z" && r < 0.35) type = "k";
          else if (c === "c" && r < 0.3) type = "B";
        }
        const d = MONSTER_DEF[type];
        const hp = Math.round(d.hp * (type === "x" ? 1 : g.skill.hp));
        g.monsters.push({ type, x: cx, y: cy, hp, max: hp, state: type === "x" ? "barrel" : "idle", t: 0, cool: rand(0.3, 1.2), awake: false, anim: Math.random() * 2, hurt: 0 });
        if (type !== "x") g.killsTotal++;
        if (c === "M") g.bossAlive = true;
      } else if ("hmaoseSCLRBY".includes(c)) {
        // mode Brutal : le fusil à pompe devient le super fusil, la mitrailleuse s'accompagne d'un lance-roquettes
        const type = brutal && c === "S" ? "W" : c;
        g.items.push({ type, x: cx, y: cy, taken: false }); g.itemsTotal++;
        if (brutal && c === "C") { g.items.push({ type: "K", x: cx + 0.3, y: cy + 0.3, taken: false }); g.itemsTotal++; }
      }
    }
    grid.push(row);
  }
  // orientation des portes : plan horizontal si les cases à gauche et à droite sont des murs
  for (const d of g.doors.values()) d.horiz = isWallCode(grid[d.y]?.[d.x - 1]) && isWallCode(grid[d.y]?.[d.x + 1]);
  msg(g, `${lv.name} — ${lv.text}`, 5);
  return g;
}

function newPlayer(x, y, a, carry) {
  const p = {
    x, y, a, hp: 100, armor: 0, ammo: { bullets: 50, shells: 0, cells: 0, rockets: 0 }, weapons: ["blade", "pistol"], cur: "pistol",
    keys: [], cool: 0, fireT: 0, bob: 0, switchT: 0, moving: false, kickT: 0, kickCool: 0, invul: 0
  };
  if (carry) {
    p.hp = Math.max(50, carry.hp); p.armor = carry.armor;
    p.ammo = { rockets: 0, ...carry.ammo }; p.weapons = [...carry.weapons]; p.cur = carry.cur;
  }
  return p;
}

export const carryOf = (p) => ({ hp: p.hp, armor: p.armor, ammo: { ...p.ammo }, weapons: [...p.weapons], cur: p.cur });

const isWallCode = (c) => !!c && (WALLS.includes(c) || c === "E");

/* ---------- Géométrie ---------- */

export function cellAt(g, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= g.W || ty >= g.H) return "1";
  return g.grid[ty][tx];
}

// Une case bloque-t-elle le passage ? (murs, interrupteur, portes pas assez ouvertes)
export function blocks(g, x, y) {
  const c = cellAt(g, x, y);
  if (c === ".") return false;
  if ("Drby".includes(c)) return g.doors.get(`${Math.floor(x)},${Math.floor(y)}`).open < 0.9;
  return true;
}

function freeAt(g, x, y, r) {
  return !blocks(g, x - r, y - r) && !blocks(g, x + r, y - r) && !blocks(g, x - r, y + r) && !blocks(g, x + r, y + r);
}

function slide(g, e, dx, dy, r) {
  if (freeAt(g, e.x + dx, e.y, r)) e.x += dx;
  if (freeAt(g, e.x, e.y + dy, r)) e.y += dy;
}

// Ligne de vue entre deux points (pas de mur ni de porte fermée entre les deux).
export function los(g, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 0.1);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (blocks(g, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

// Distance jusqu'au mur dans une direction (pour savoir si une balle touche un ennemi avant le mur).
function wallDist(g, x, y, a, max = 64) {
  const dx = Math.cos(a) * 0.05;
  const dy = Math.sin(a) * 0.05;
  for (let d = 0; d < max; d += 0.05) { x += dx; y += dy; if (blocks(g, x, y)) return d; }
  return max;
}

/* ---------- Messages ---------- */

export function msg(g, text, dur = 2.5) {
  g.msgs.unshift({ text, t: dur });
  g.msgs.length = Math.min(g.msgs.length, 4);
}

/* ---------- Carte de distances (recherche de chemin des ennemis) ---------- */

function buildField(g) {
  const { W, H } = g;
  const f = new Int16Array(W * H).fill(-1);
  const px = Math.floor(g.player.x);
  const py = Math.floor(g.player.y);
  const q = [px + py * W];
  f[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const k = q[i];
    const x = k % W;
    const y = (k / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = nx + ny * W;
      if (f[nk] >= 0) continue;
      const c = g.grid[ny][nx];
      const door = g.doors.get(`${nx},${ny}`);
      if (c !== "." && !(door && (!door.lock || door.open > 0.9))) continue;   // les ennemis ouvrent les portes simples
      f[nk] = f[k] + 1;
      q.push(nk);
    }
  }
  g.field = f;
}
const fieldAt = (g, x, y) => (g.field ? g.field[Math.floor(x) + Math.floor(y) * g.W] : -1);

/* ---------- Joueur ---------- */

// Ennemi chancelant (mode Brutal) juste devant le joueur ?
function staggeredAhead(g, reach = 1.5) {
  const p = g.player;
  let best = null;
  for (const m of g.monsters) {
    if (m.state !== "stagger") continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(m.y - p.y, m.x - p.x) - p.a), Math.cos(Math.atan2(m.y - p.y, m.x - p.x) - p.a)));
    if (d < reach && ang < 0.7 && (!best || d < best.d)) best = { m, d };
  }
  return best?.m || null;
}

export const canExecute = (g) => !!staggeredAhead(g);

function execute(g, m) {
  const p = g.player;
  g.execs++;
  p.hp = Math.min(125, p.hp + 15);
  p.armor = Math.min(150, p.armor + 10);
  p.invul = 0.7;
  p.fireT = 0.25;
  g.flash.exec = 1;
  msg(g, BRUTAL_LINES[Math.floor(Math.random() * BRUTAL_LINES.length)] + " +15 PV", 1.6);
  g.events.push("execute");
  kill(g, m, true);
}

function useAction(g) {
  const p = g.player;
  if (g.brutal) { const m = staggeredAhead(g); if (m) { execute(g, m); return; } }
  for (const reach of [0.7, 1.2]) {
    const x = p.x + Math.cos(p.a) * reach;
    const y = p.y + Math.sin(p.a) * reach;
    const c = cellAt(g, x, y);
    const key = `${Math.floor(x)},${Math.floor(y)}`;
    if (c === "E") {
      if (g.level.boss && g.bossAlive) { msg(g, "L'interrupteur est verrouillé : détruis le méca de garde !"); return; }
      g.done = true;
      g.events.push("exit");
      return;
    }
    const d = g.doors.get(key);
    if (d) {
      if (d.lock && !p.keys.includes(d.lock)) { msg(g, `Il te faut la carte ${{ R: "rouge", B: "bleue", Y: "jaune" }[d.lock]}.`); g.events.push("denied"); return; }
      if (d.state === "closed" || d.state === "closing") { d.state = "opening"; g.events.push("door"); }
      return;
    }
  }
}

function fire(g) {
  const p = g.player;
  const w = weaponById(p.cur);
  if (w.ammo && p.ammo[w.ammo] < (w.use || 1)) { autoSwitch(g); return; }
  if (w.ammo) p.ammo[w.ammo] -= w.use || 1;
  p.cool = w.rate;
  p.fireT = 0.12;
  g.events.push(`shot:${w.id}`);
  if (!w.melee) g.noise = 0.1;
  if (w.melee) {
    let best = null;
    for (const m of g.monsters) {
      if (m.state === "dead" || m.state === "gone") continue;
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const d = Math.hypot(dx, dy);
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - p.a), Math.cos(Math.atan2(dy, dx) - p.a)));
      if (d < w.range && ang < 0.6 && (!best || d < best.d)) best = { m, d };
    }
    if (best) { hurt(g, best.m, rint(w.dmg)); g.events.push("slash"); }
    return;
  }
  if (w.proj) {
    g.projectiles.push({ x: p.x + Math.cos(p.a) * 0.4, y: p.y + Math.sin(p.a) * 0.4, vx: Math.cos(p.a) * w.speed, vy: Math.sin(p.a) * w.speed, dmg: rint(w.dmg), owner: "p", type: w.rocket ? "procket" : "pplasma", life: 3 });
    return;
  }
  const n = w.pellets || 1;
  if (n === 1) { hitscan(g, p.a + rand(-w.spread, w.spread), rint(w.dmg)); return; }
  // plombs : on additionne les dégâts par ennemi, puis un seul coup (permet de pulvériser à bout portant)
  const acc = new Map();
  for (let i = 0; i < n; i++) hitscan(g, p.a + rand(-w.spread, w.spread), rint(w.dmg), acc);
  for (const [m, dmg] of acc) hurt(g, m, dmg);
}

function hitscan(g, a, dmg, acc = null) {
  const p = g.player;
  const wd = wallDist(g, p.x, p.y, a);
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let best = null;
  for (const m of g.monsters) {
    if (m.state === "dead" || m.state === "gone") continue;
    const rx = m.x - p.x;
    const ry = m.y - p.y;
    const along = rx * dx + ry * dy;
    if (along <= 0 || along > wd) continue;
    const perp = Math.abs(rx * dy - ry * dx);
    const rad = 0.3 * (MONSTER_DEF[m.type].size || 1);
    if (perp < rad && (!best || along < best.along)) best = { m, along };
  }
  if (best && acc) acc.set(best.m, (acc.get(best.m) || 0) + dmg);
  else if (best) hurt(g, best.m, dmg);
  else g.effects.push({ type: "puff", x: p.x + dx * (wd - 0.05), y: p.y + dy * (wd - 0.05), t: 0, life: 0.25 });
}

function autoSwitch(g) {
  const p = g.player;
  const order = ["plasma", "chaingun", "ssg", "shotgun", "pistol", "blade"];
  for (const id of order) {
    const w = weaponById(id);
    if (p.weapons.includes(id) && (!w.ammo || p.ammo[w.ammo] >= (w.use || 1))) { if (p.cur !== id) { p.cur = id; p.switchT = 0.3; } return; }
  }
}

export function selectWeapon(g, id) {
  const p = g.player;
  const w = weaponById(id);
  if (!w || !p.weapons.includes(id) || p.cur === id) return false;
  p.cur = id;
  p.switchT = 0.3;
  return true;
}
export function cycleWeapon(g, dir) {
  const p = g.player;
  const owned = WEAPONS.filter((w) => p.weapons.includes(w.id) && (!w.ammo || p.ammo[w.ammo] >= (w.use || 1)));
  const i = owned.findIndex((w) => w.id === p.cur);
  const next = owned[(i + dir + owned.length) % owned.length];
  if (next) selectWeapon(g, next.id);
}

export function damagePlayer(g, amount, fromX, fromY) {
  if (g.dead || g.done) return;
  const p = g.player;
  if (p.invul > 0) return;
  let dmg = Math.round(amount * g.skill.dmg);
  if (p.armor > 0) { const absorb = Math.min(p.armor, Math.floor(dmg / 3)); p.armor -= absorb; dmg -= absorb; }
  p.hp -= dmg;
  g.flash.dmg = Math.min(1, g.flash.dmg + dmg / 40);
  g.events.push("hurt");
  if (fromX !== undefined) p.hurtDir = Math.atan2(fromY - p.y, fromX - p.x);
  if (p.hp <= 0) { p.hp = 0; g.dead = true; g.events.push("die"); msg(g, "Tu es mort. Appuie sur Utiliser (E) pour recommencer le niveau.", 99); }
}

/* ---------- Ennemis ---------- */

function hurt(g, m, dmg) {
  if (m.state === "dead" || m.state === "gone" || m.state === "boom") return;
  const before = m.hp;
  m.hp -= dmg;
  m.hurt = 0.12;
  m.awake = true;
  const def = MONSTER_DEF[m.type];
  if (g.brutal && m.type !== "x") spray(g, m, 2);
  if (m.hp <= 0) {
    if (m.type === "x") { m.state = "boom"; m.t = 0.15; return; }
    // mode Brutal : un coup qui dépasse largement les PV restants pulvérise l'ennemi
    kill(g, m, g.brutal && (dmg - before >= 40 || dmg >= 70) && m.type !== "M");
    return;
  }
  // mode Brutal : un ennemi très affaibli peut chanceler (exécution possible avec E / Utiliser)
  if (g.brutal && !["M", "x", "k"].includes(m.type) && m.state !== "stagger" && m.hp < (m.max || def.hp) * 0.3 && Math.random() < 0.5) {
    m.state = "stagger"; m.t = 2.6; g.events.push("stagger");
    return;
  }
  if (m.state !== "stagger" && Math.random() < def.pain) { m.state = "pain"; m.t = 0.22; }
}

function kill(g, m, gib = false) {
  const def = MONSTER_DEF[m.type];
  m.state = gib ? "gone" : "dead"; m.t = 0; m.hp = 0;
  g.kills++;
  g.events.push(m.type === "M" ? "bossdie" : gib ? "gib" : "kill");
  if (m.type === "M") { g.bossAlive = false; msg(g, "Méca détruit ! L'interrupteur de sortie est déverrouillé.", 4); explode(g, m.x, m.y, 0, 0, null); }
  if (m.type === "k") explode(g, m.x, m.y, 30, 1.8, m);
  if (g.brutal) {
    if (gib) { g.gibbed++; spray(g, m, 14, true); } else spray(g, m, 5);
    // combos
    g.combo = g.comboT > 0 ? g.combo + 1 : 1;
    g.comboT = 2.5;
    if (g.combo >= 2) msg(g, ["", "", "DOUBLE !", "TRIPLE !", "MASSACRE !", "CARNAGE !", "BRUTAL !"][Math.min(6, g.combo)] + ` ×${g.combo}`, 1.4);
  }
  const dropRate = g.brutal ? 0.85 : 0.6;
  if (def.drop && Math.random() < dropRate) g.items.push({ type: def.drop, x: m.x, y: m.y, taken: false, dropped: true });
  if (g.brutal && m.type === "B" && Math.random() < 0.5) g.items.push({ type: "h", x: m.x + 0.2, y: m.y, taken: false, dropped: true });
}

// Morceaux et fluides (stylisés : huile, étincelles et sang synthétique) qui retombent au sol et y restent.
function spray(g, m, n, big = false) {
  const kinds = m.type === "z" || m.type === "k" || m.type === "M" ? ["spark", "oil", "chunk"] : ["blood", "blood", "chunk", "oil"];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (big ? 2.2 : 1.2) * Math.random();
    g.effects.push({ type: kinds[Math.floor(Math.random() * kinds.length)], x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 0.4 + Math.random() * 0.3, vz: (big ? 2.5 : 1.4) * Math.random(), t: 0, life: 1.6, gib: true });
  }
}

// Coup de pied (mode Brutal, touche V) : repousse, étourdit, achève ceux qui chancellent.
function kick(g) {
  const p = g.player;
  p.kickCool = 0.7;
  p.kickT = 0.25;
  g.events.push("kick");
  const ahead = staggeredAhead(g, 1.3);
  if (ahead) { execute(g, ahead); return; }
  for (const m of g.monsters) {
    if (m.state === "dead" || m.state === "gone") continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(m.y - p.y, m.x - p.x) - p.a), Math.cos(Math.atan2(m.y - p.y, m.x - p.x) - p.a)));
    if (d > 1.35 || ang > 0.8) continue;
    const push = m.type === "M" ? 0.15 : m.type === "B" ? 0.5 : 1.2;
    const ux = (m.x - p.x) / (d || 1);
    const uy = (m.y - p.y) / (d || 1);
    for (let s = 0; s < 6; s++) slide(g, m, (ux * push) / 6, (uy * push) / 6, R_MONSTER);
    if (m.type === "x") { hurt(g, m, 20); continue; }
    hurt(g, m, rint([15, 25]));
    if (m.state !== "dead" && m.state !== "gone" && m.state !== "stagger" && m.type !== "M") { m.state = "pain"; m.t = 0.6; }
    g.events.push("thud");
  }
}

function explode(g, x, y, dmg, radius, src) {
  g.effects.push({ type: "boom", x, y, t: 0, life: 0.5 });
  g.events.push("boom");
  if (!dmg) return;
  const p = g.player;
  const dp = Math.hypot(p.x - x, p.y - y);
  if (dp < radius && los(g, x, y, p.x, p.y)) damagePlayer(g, dmg * (1 - dp / radius), x, y);
  for (const m of g.monsters) {
    if (m === src || m.state === "dead" || m.state === "gone") continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < radius && los(g, x, y, m.x, m.y)) hurt(g, m, Math.round(dmg * 1.5 * (1 - d / radius)));
  }
}

// Tous les tirs ennemis sont de vrais projectiles visibles : on peut les esquiver en se déplaçant sur le côté.
function shoot(g, m, a, speed, type, dmg, spread = 0, ahead = 0.45) {
  const aa = a + (Math.random() * 2 - 1) * spread;
  g.projectiles.push({ x: m.x + Math.cos(aa) * ahead, y: m.y + Math.sin(aa) * ahead, vx: Math.cos(aa) * speed, vy: Math.sin(aa) * speed, dmg, owner: "m", type, life: 4 });
}

function monsterAttack(g, m) {
  const def = MONSTER_DEF[m.type];
  const p = g.player;
  const d = Math.hypot(p.x - m.x, p.y - m.y);
  if (def.kind === "melee") { if (d < 1.15 + (m.type === "B" ? 0.2 : 0)) { damagePlayer(g, rint(def.dmg), m.x, m.y); g.events.push("claw"); } return; }
  if (def.kind === "burst") {
    const a0 = Math.atan2(p.y - m.y, p.x - m.x);
    for (let i = 0; i < 4; i++) shoot(g, m, a0 + (i - 1.5) * 0.05, 9.5, "bullet", rint(def.dmg), 0.03);
    g.events.push("enemyshot");
    return;
  }
  const a = Math.atan2(p.y - m.y, p.x - m.x);
  if (def.kind === "hitscan") {
    // garde : une balle traçante assez rapide, un peu imprécise de loin
    shoot(g, m, a, 9, "bullet", rint(def.dmg), Math.min(0.12, 0.02 + d * 0.006));
    g.events.push("enemyshot");
    return;
  }
  if (def.kind === "proj") {
    shoot(g, m, a, 6, "plasma", rint(def.dmg), 0.03);
    g.events.push("enemyplasma");
    return;
  }
  // boss : rafale de 3 balles en éventail si le joueur est proche, sinon 2 roquettes
  if (d < 4 || Math.random() < 0.3) {
    for (const off of [-0.14, 0, 0.14]) shoot(g, m, a + off, 9, "bullet", rint([5, 10]), 0.02, 0.8);
    g.events.push("enemyshot");
  } else {
    for (const off of [-0.12, 0.12]) shoot(g, m, a + off, 7, "rocket", rint(def.dmg), 0, 0.8);
    g.events.push("rocket");
  }
}

function updateMonster(g, m, dt) {
  const def = MONSTER_DEF[m.type];
  const p = g.player;
  m.anim += dt;
  m.hurt = Math.max(0, m.hurt - dt);
  if (m.state === "barrel" || m.state === "gone") return;
  if (m.state === "boom") { m.t -= dt; if (m.t <= 0) { m.state = "gone"; explode(g, m.x, m.y, 70, 2.4, m); } return; }
  if (m.state === "dead") { m.t += dt; return; }
  if (m.state === "stagger") { m.t -= dt; if (m.t <= 0) { m.state = "chase"; m.hp = Math.max(m.hp, 1); } return; }
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  const dist = Math.hypot(dx, dy);
  const see = dist < 18 && los(g, m.x, m.y, p.x, p.y);
  if (!m.awake) {
    if ((see && dist < 14) || (g.noise > 0 && fieldAt(g, m.x, m.y) >= 0 && fieldAt(g, m.x, m.y) < 14)) { m.awake = true; m.cool = rand(0.3, 0.9); g.events.push(m.type === "M" ? "bossawake" : "awake"); }
    return;
  }
  if (g.dead) return;
  m.cool -= dt * (g.brutal ? 1.25 : 1);
  // drone kamikaze : fonce et explose au contact
  if (def.kind === "kamikaze") {
    if (dist < def.range) { m.hp = 0; kill(g, m, true); return; }
  }
  if (m.state === "pain") { m.t -= dt; if (m.t <= 0) m.state = "chase"; return; }
  if (m.state === "attack") {
    m.t -= dt;
    if (!m.fired && m.t <= 0.18) { m.fired = true; monsterAttack(g, m); }
    if (m.t <= 0) m.state = "chase";
    return;
  }
  m.state = "chase";
  // attaque ?
  const inRange = def.kind === "melee" ? dist < def.range + 0.1 : dist < def.range;
  if (see && inRange && m.cool <= 0 && def.kind !== "kamikaze") {
    m.state = "attack"; m.t = def.kind === "melee" ? 0.3 : 0.45; m.fired = false;
    m.cool = def.cool * rand(0.8, 1.4);
    return;
  }
  // déplacement : droit vers le joueur s'il est visible et proche, sinon en suivant la carte de distances
  let tx = p.x;
  let ty = p.y;
  if (!see || dist > 6) {
    const here = fieldAt(g, m.x, m.y);
    let best = null;
    const cx = Math.floor(m.x);
    const cy = Math.floor(m.y);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = fieldAt(g, cx + ox + 0.5, cy + oy + 0.5);
      if (v >= 0 && (here < 0 || v < here) && (!best || v < best.v)) best = { v, x: cx + ox + 0.5, y: cy + oy + 0.5 };
    }
    if (best) {
      tx = best.x; ty = best.y;
      const door = g.doors.get(`${Math.floor(tx)},${Math.floor(ty)}`);
      if (door && !door.lock && door.state === "closed") door.state = "opening";
    } else if (!see) return;
  }
  const keepAway = def.kind !== "melee" && def.kind !== "kamikaze" && see && dist < 2.5;
  const ddx = tx - m.x;
  const ddy = ty - m.y;
  const l = Math.hypot(ddx, ddy) || 1;
  const charge = m.type === "B" && see && dist > 3 && dist < 9 ? 1.9 : 1;
  const sp = def.speed * dt * (keepAway ? -0.5 : 1) * (g.brutal ? 1.15 : 1) * charge;
  if ((def.kind === "melee" || def.kind === "kamikaze") && dist < 0.75) return;
  slide(g, m, (ddx / l) * sp, (ddy / l) * sp, R_MONSTER * Math.min(1.2, def.size));
}

/* ---------- Mise à jour ---------- */

// input : { fwd, strafe (-1..1), turn (radians à ajouter), fire (maintenu), use (appui), weapon (id ou null), cycle (-1, 0, 1) }
export function update(g, input, dt) {
  g.events = [];
  for (const m of g.msgs) m.t -= dt;
  g.msgs = g.msgs.filter((m) => m.t > 0);
  g.flash.dmg = Math.max(0, g.flash.dmg - dt * 1.5);
  g.flash.pick = Math.max(0, g.flash.pick - dt * 3);
  g.flash.exec = Math.max(0, (g.flash.exec || 0) - dt * 2.5);
  if (g.done) return g.events;
  const p = g.player;
  if (g.dead) { if (input.use) g.events.push("restart"); return g.events; }
  g.time += dt;
  g.noise = Math.max(0, g.noise - dt);

  // portes
  for (const d of g.doors.values()) {
    if (d.state === "opening") { d.open = Math.min(1, d.open + dt * 2); if (d.open >= 1) { d.state = "open"; d.t = 3.5; } }
    else if (d.state === "open") {
      d.t -= dt;
      const occupied = [p, ...g.monsters.filter((m) => m.state !== "dead" && m.state !== "gone")].some((e) => Math.floor(e.x) === d.x && Math.floor(e.y) === d.y);
      if (d.t <= 0 && !occupied) { d.state = "closing"; g.events.push("door"); }
    } else if (d.state === "closing") {
      const occupied = [p, ...g.monsters.filter((m) => m.state !== "dead" && m.state !== "gone")].some((e) => Math.hypot(e.x - (d.x + 0.5), e.y - (d.y + 0.5)) < 0.8);
      if (occupied) d.state = "opening";
      else { d.open = Math.max(0, d.open - dt * 2); if (d.open <= 0) d.state = "closed"; }
    }
  }

  // joueur
  p.a += input.turn || 0;
  const speed = (g.brutal ? 5 : 4.2) * dt;
  p.invul = Math.max(0, (p.invul || 0) - dt);
  p.kickT = Math.max(0, (p.kickT || 0) - dt);
  p.kickCool = Math.max(0, (p.kickCool || 0) - dt);
  g.comboT = Math.max(0, (g.comboT || 0) - dt);
  if (g.brutal && input.kick && p.kickCool <= 0) kick(g);
  const mx = Math.cos(p.a) * (input.fwd || 0) - Math.sin(p.a) * (input.strafe || 0);
  const my = Math.sin(p.a) * (input.fwd || 0) + Math.cos(p.a) * (input.strafe || 0);
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.01;
  if (p.moving) { slide(g, p, (mx / Math.max(1, ml)) * speed, (my / Math.max(1, ml)) * speed, R_PLAYER); p.bob += dt * 9; }
  if (input.use) useAction(g);
  if (input.weapon) selectWeapon(g, input.weapon);
  if (input.cycle) cycleWeapon(g, input.cycle);
  p.cool = Math.max(0, p.cool - dt);
  p.fireT = Math.max(0, p.fireT - dt);
  p.switchT = Math.max(0, p.switchT - dt);
  if (input.fire && p.cool <= 0 && p.switchT <= 0) fire(g);

  // objets
  for (const it of g.items) {
    if (it.taken || Math.hypot(it.x - p.x, it.y - p.y) > 0.55) continue;
    if (pickup(g, it)) { it.taken = true; if (!it.dropped) g.itemsTaken++; g.flash.pick = 0.6; g.events.push("pickup"); }
  }

  // carte de distances des ennemis (toutes les 0,3 s)
  g.fieldT -= dt;
  if (g.fieldT <= 0) { buildField(g); g.fieldT = 0.3; }
  for (const m of g.monsters) updateMonster(g, m, dt);

  // projectiles
  for (const pr of g.projectiles) {
    pr.life -= dt;
    const nx = pr.x + pr.vx * dt;
    const ny = pr.y + pr.vy * dt;
    if (blocks(g, nx, ny) || pr.life <= 0) {
      pr.dead = true;
      if (pr.type === "rocket" || pr.type === "procket") explode(g, pr.x, pr.y, pr.dmg, pr.type === "procket" ? 2.4 : 2, null);
      else g.effects.push({ type: pr.owner === "p" ? "zap" : "zapr", x: pr.x, y: pr.y, t: 0, life: 0.3 });
      continue;
    }
    pr.x = nx; pr.y = ny;
    if (pr.owner === "m") {
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < 0.4) {
        pr.dead = true;
        if (pr.type === "rocket") explode(g, pr.x, pr.y, pr.dmg, 2, null); else damagePlayer(g, pr.dmg, pr.x, pr.y);
      }
    } else {
      for (const m of g.monsters) {
        if (m.state === "dead" || m.state === "gone") continue;
        if (Math.hypot(m.x - pr.x, m.y - pr.y) < 0.35 * (MONSTER_DEF[m.type].size || 1)) {
          pr.dead = true;
          if (pr.type === "procket") { hurt(g, m, pr.dmg); explode(g, pr.x, pr.y, pr.dmg * 0.6, 2.4, m); }
          else { hurt(g, m, pr.dmg); g.effects.push({ type: "zap", x: pr.x, y: pr.y, t: 0, life: 0.3 }); }
          break;
        }
      }
    }
  }
  g.projectiles = g.projectiles.filter((pr) => !pr.dead);
  for (const e of g.effects) {
    e.t += dt;
    if (!e.gib) continue;
    // morceaux : petite physique (gravité, rebond sur les murs), puis tache au sol
    e.vz -= 7 * dt;
    e.z += e.vz * dt;
    const nx = e.x + e.vx * dt;
    const ny = e.y + e.vy * dt;
    if (!blocks(g, nx, ny)) { e.x = nx; e.y = ny; } else { e.vx *= -0.3; e.vy *= -0.3; }
    if (e.z <= 0) {
      e.t = e.life;
      if (g.decals.length > 160) g.decals.shift();
      g.decals.push({ type: `${e.type}_floor`, x: e.x, y: e.y });
    }
  }
  g.effects = g.effects.filter((e) => e.t < e.life);
  return g.events;
}

function pickup(g, it) {
  const p = g.player;
  const add = (k, n) => { if (p.ammo[k] >= MAX_AMMO[k]) return false; p.ammo[k] = Math.min(MAX_AMMO[k], p.ammo[k] + n); return true; };
  const weapon = (id, k, n, name) => {
    const isNew = !p.weapons.includes(id);
    if (isNew) { p.weapons.push(id); p.cur = id; p.switchT = 0.3; msg(g, `${name} récupéré !`); }
    const got = add(k, n);
    return isNew || got;
  };
  switch (it.type) {
    case "h": if (p.hp >= 100) return false; p.hp = Math.min(100, p.hp + 25); msg(g, "Trousse de soins (+25)"); return true;
    // (les exécutions du mode Brutal peuvent monter les PV jusqu'à 125)
    case "m": if (p.hp >= 100) return false; p.hp = Math.min(100, p.hp + 10); msg(g, "Stim (+10)"); return true;
    case "a": if (p.armor >= 100) return false; p.armor = Math.min(100, p.armor + 50); msg(g, "Gilet de blindage (+50)"); return true;
    case "o": if (!add("bullets", 20)) return false; msg(g, "Chargeur de balles"); return true;
    case "s": if (!add("shells", 8)) return false; msg(g, "Boîte de cartouches"); return true;
    case "e": if (!add("cells", 40)) return false; msg(g, "Cellules d'énergie"); return true;
    case "S": return weapon("shotgun", "shells", 8, "Fusil à pompe");
    case "C": return weapon("chaingun", "bullets", 20, "Mitrailleuse");
    case "L": return weapon("plasma", "cells", 40, "Fusil plasma");
    case "W": { const a = weapon("shotgun", "shells", 4, "Fusil à pompe"); const b = weapon("ssg", "shells", 6, "Super fusil à pompe"); return a || b; }
    case "K": return weapon("rocket", "rockets", 5, "Lance-roquettes");
    case "k": if (!add("rockets", 3)) return false; msg(g, "Roquettes (+3)"); return true;
    case "R": case "B": case "Y":
      p.keys.push(it.type);
      msg(g, `Carte d'accès ${{ R: "rouge", B: "bleue", Y: "jaune" }[it.type]} !`);
      return true;
    default: return false;
  }
}

/* ---------- Sauvegarde ---------- */

export function freshDoom() { return { unlocked: 1, best: {}, skill: 1, sens: 1, finished: false, sfx: true, brutal: false, brutalDone: [], execs: 0 }; }
export function sanitizeDoom(raw) {
  const s = freshDoom();
  if (!raw || typeof raw !== "object") return s;
  const n = (v) => Math.max(0, Number(v) || 0);
  s.unlocked = Math.min(LEVELS.length, Math.max(1, Math.floor(n(raw.unlocked))));
  s.skill = [0, 1, 2].includes(raw.skill) ? raw.skill : 1;
  s.sens = Math.min(3, Math.max(0.3, Number(raw.sens) || 1));
  s.finished = !!raw.finished;
  s.sfx = raw.sfx !== false;
  s.brutal = !!raw.brutal;
  s.brutalDone = Array.isArray(raw.brutalDone) ? raw.brutalDone.filter((id) => LEVELS.some((l) => l.id === id)) : [];
  s.execs = Math.floor(n(raw.execs));
  for (const l of LEVELS) {
    const b = raw.best?.[l.id];
    if (b && typeof b === "object") s.best[l.id] = { time: n(b.time), kills: n(b.kills), items: n(b.items), skill: Math.min(2, Math.floor(n(b.skill))) };
  }
  return s;
}
