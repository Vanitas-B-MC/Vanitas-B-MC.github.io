// js/roguelike.js — logique du « Puits » (roguelike au tour par tour en ASCII, façon NetHack / Rogue).
// Aucun accès à la page : ui-roguelike.js dessine la grille de caractères et envoie les actions.
//
// Chaque action du joueur prend un tour ; les monstres jouent ensuite selon leur vitesse (système d'« énergie »).
// Les étages sont générés au hasard (salles reliées par des couloirs), le champ de vision est calculé par
// lancer de rayons, et ce qu'on a déjà vu reste affiché en sombre. La mort est définitive.
// Les stims (potions) et les puces (parchemins) ne sont pas identifiés au début d'une partie : leur couleur
// ou leur code change à chaque partie, on découvre leur effet en les utilisant.

export const MW = 64;
export const MH = 26;
export const DEPTH_MAX = 10;
const FOV_R = 8;

/* ---------- Monstres ---------- */

export const MONSTERS = {
  r: { name: "Rat mutant", ch: "r", color: "#b98c5a", hp: 4, atk: 0, dmg: [1, 3], def: 0, speed: 12, xp: 2, from: 1, to: 4 },
  d: { name: "Drone de sécurité", ch: "d", color: "#00f0ff", hp: 5, atk: 1, dmg: [1, 3], def: 1, speed: 14, xp: 3, from: 1, to: 6 },
  g: { name: "Ganger", ch: "g", color: "#ff7a3d", hp: 11, atk: 3, dmg: [1, 6], def: 1, speed: 10, xp: 6, from: 2, to: 7 },
  t: { name: "Tourelle", ch: "T", color: "#fcee0a", hp: 12, atk: 4, dmg: [1, 6], def: 3, speed: 10, xp: 8, from: 3, to: 9, ranged: 6, still: true },
  n: { name: "Netrunner", ch: "n", color: "#b026ff", hp: 13, atk: 4, dmg: [2, 4], def: 1, speed: 10, xp: 10, from: 4, to: 10, ranged: 7, keep: 4 },
  c: { name: "Cyberpsycho", ch: "C", color: "#ff2a6d", hp: 24, atk: 5, dmg: [2, 5], def: 2, speed: 11, xp: 18, from: 5, to: 10 },
  m: { name: "Méca de sécurité", ch: "M", color: "#c8c8e0", hp: 40, atk: 6, dmg: [2, 6], def: 4, speed: 8, xp: 35, from: 7, to: 10 },
  boss: { name: "Le Noyau", ch: "Ω", color: "#5dffb0", hp: 110, atk: 8, dmg: [2, 7], def: 4, speed: 10, xp: 200, ranged: 8, boss: true },
};

/* ---------- Objets ---------- */

export const WEAPONS = [
  { id: "couteau", name: "Couteau", dmg: [1, 4], bonus: 0, from: 0 },
  { id: "batte", name: "Batte cloutée", dmg: [1, 6], bonus: 0, from: 1 },
  { id: "machette", name: "Machette", dmg: [1, 8], bonus: 1, from: 3 },
  { id: "katana", name: "Katana thermique", dmg: [2, 5], bonus: 2, from: 5 },
  { id: "monofil", name: "Mono-fil", dmg: [2, 7], bonus: 3, from: 7 },
];
export const ARMORS = [
  { id: "veste", name: "Veste en cuir", def: 1, from: 1 },
  { id: "gilet", name: "Gilet pare-balles", def: 2, from: 2 },
  { id: "plaques", name: "Plaques sous-cutanées", def: 3, from: 4 },
  { id: "exo", name: "Exosquelette", def: 5, from: 7 },
];
const STIMS = ["soin", "regen", "adren", "poison", "vision", "tele"];
const STIM_NAMES = { soin: "Stim de soin", regen: "Stim de régénération", adren: "Stim d'adrénaline", poison: "Stim frelaté", vision: "Stim de vision", tele: "Stim de téléportation" };
const STIM_COLORS = ["ambré", "cyan", "magenta", "vert acide", "noir", "argenté"];
const CHIPS = ["carte", "surcharge", "ident", "fuite", "peur"];
const CHIP_NAMES = { carte: "Puce de cartographie", surcharge: "Puce de surcharge", ident: "Puce d'identification", fuite: "Puce de fuite", peur: "Puce de terreur" };
const CHIP_CODES = ["XJ-7", "KR-2", "ZETA", "NULL", "0xFF", "OMNI"];

export const TILE = { WALL: 0, FLOOR: 1, STAIRS: 2, DOOR: 3 };

const rnd = (n) => Math.floor(Math.random() * n);
const roll = ([n, s]) => { let t = 0; for (let i = 0; i < n; i++) t += 1 + rnd(s); return t; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Nouvelle partie ---------- */

export function newRun() {
  const colors = shuffle([...STIM_COLORS]);
  const codes = shuffle([...CHIP_CODES]);
  const g = {
    depth: 1, turn: 0, log: [], over: false, won: false, cause: "",
    names: { stim: Object.fromEntries(STIMS.map((s, i) => [s, colors[i]])), chip: Object.fromEntries(CHIPS.map((c, i) => [c, codes[i]])) },
    known: {},
    p: { x: 0, y: 0, hp: 28, maxHp: 28, lvl: 1, xp: 0, atk: 3, weapon: WEAPONS[0], armor: null, inv: [], gold: 0, kills: 0, adren: 0, regen: 0, poison: 0, fear: 0 },
  };
  g.p.inv.push({ kind: "stim", id: "soin" }, { kind: "stim", id: "soin" });
  g.known.soin = true;
  makeLevel(g);
  say(g, "Tu descends dans le Puits, sous les fondations de la tour. Le Noyau t'attend au niveau 10.", "#fcee0a");
  return g;
}

export function say(g, text, color = "#c8c8e0") {
  g.log.push({ text, color });
  if (g.log.length > 60) g.log.shift();
}

export function itemName(g, it) {
  switch (it.kind) {
    case "stim": return g.known[it.id] ? STIM_NAMES[it.id] : `Stim ${g.names.stim[it.id]}`;
    case "chip": return g.known[it.id] ? CHIP_NAMES[it.id] : `Puce « ${g.names.chip[it.id]} »`;
    case "weapon": return `${it.w.name} (${it.w.dmg[0]}d${it.w.dmg[1]}${it.w.bonus ? "+" + it.w.bonus : ""})`;
    case "armor": return `${it.a.name} (+${it.a.def} déf)`;
    case "gold": return `${it.n} eddies`;
    default: return "?";
  }
}
export const itemChar = (it) => ({ stim: "!", chip: "?", weapon: ")", armor: "[", gold: "$" })[it.kind];
export const itemColor = (g, it) => it.kind === "gold" ? "#fcee0a" : it.kind === "weapon" ? "#e8f6ff" : it.kind === "armor" ? "#8ab4ff"
  : it.kind === "stim" ? ({ ambré: "#ffb347", cyan: "#00f0ff", magenta: "#ff2a6d", "vert acide": "#a6ff00", noir: "#8888aa", argenté: "#dde" })[g.names.stim[it.id]] : "#5dffb0";

/* ---------- Génération d'un étage ---------- */

function makeLevel(g) {
  const map = new Uint8Array(MW * MH);
  const rooms = [];
  for (let tries = 0; tries < 120 && rooms.length < 10; tries++) {
    const w = 4 + rnd(9), h = 3 + rnd(5);
    const x = 1 + rnd(MW - w - 2), y = 1 + rnd(MH - h - 2);
    if (rooms.some((r) => x <= r.x + r.w + 1 && x + w + 1 >= r.x && y <= r.y + r.h + 1 && y + h + 1 >= r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) map[yy * MW + xx] = TILE.FLOOR;
  }
  rooms.sort((a, b) => a.cx - b.cx);
  // couloirs en L entre salles voisines, plus quelques boucles
  const dig = (x, y) => { if (map[y * MW + x] === TILE.WALL) map[y * MW + x] = TILE.FLOOR; };
  const corridor = (a, b) => {
    let x = a.cx, y = a.cy;
    const horizFirst = Math.random() < 0.5;
    const stepX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); dig(x, y); } };
    const stepY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); dig(x, y); } };
    if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
  };
  for (let i = 1; i < rooms.length; i++) corridor(rooms[i - 1], rooms[i]);
  for (let k = 0; k < 2; k++) corridor(rooms[rnd(rooms.length)], rooms[rnd(rooms.length)]);
  // portes là où un couloir entre dans une salle
  for (const r of rooms) {
    for (let x = r.x - 1; x <= r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) if (map[y * MW + x] === TILE.FLOOR && Math.random() < 0.6) map[y * MW + x] = TILE.DOOR;
    for (let y = r.y; y < r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) if (map[y * MW + x] === TILE.FLOOR && Math.random() < 0.6) map[y * MW + x] = TILE.DOOR;
  }
  g.map = map;
  g.seen = new Uint8Array(MW * MH);
  g.vis = new Uint8Array(MW * MH);
  g.rooms = rooms;
  g.items = [];
  g.mons = [];
  const start = rooms[0];
  g.p.x = start.cx; g.p.y = start.cy;
  const last = rooms[rooms.length - 1];
  if (g.depth < DEPTH_MAX) map[last.cy * MW + last.cx] = TILE.STAIRS;

  const freeCell = (room) => {
    for (let k = 0; k < 30; k++) {
      const x = room.x + rnd(room.w), y = room.y + rnd(room.h);
      if (map[y * MW + x] === TILE.FLOOR && !(x === g.p.x && y === g.p.y) && !g.mons.some((m) => m.x === x && m.y === y) && !g.items.some((i) => i.x === x && i.y === y)) return { x, y };
    }
    return null;
  };
  // monstres (jamais dans la salle de départ)
  const pool = Object.entries(MONSTERS).filter(([, M]) => !M.boss && g.depth >= M.from && g.depth <= M.to).map(([k]) => k);
  const count = 3 + g.depth + rnd(3);
  for (let i = 0; i < count; i++) {
    const room = rooms[1 + rnd(rooms.length - 1)];
    const c = freeCell(room);
    if (c) spawn(g, pool[rnd(pool.length)], c.x, c.y);
  }
  if (g.depth === DEPTH_MAX) {
    const c = { x: last.cx, y: last.cy };
    spawn(g, "boss", c.x, c.y);
    say(g, "Un bourdonnement immense fait vibrer les murs. Le Noyau est ici.", "#5dffb0");
  }
  // objets
  const nItems = 5 + rnd(4);
  for (let i = 0; i < nItems; i++) {
    const c = freeCell(rooms[rnd(rooms.length)]);
    if (c) g.items.push({ ...c, it: randomItem(g) });
  }
  computeFov(g);
}

function spawn(g, type, x, y) {
  const M = MONSTERS[type];
  const hp = M.boss ? M.hp : Math.round(M.hp * (1 + (g.depth - M.from) * 0.08));
  g.mons.push({ type, x, y, hp, maxHp: hp, awake: false, energy: 0, fear: 0 });
}

function randomItem(g) {
  const r = Math.random();
  const d = g.depth;
  if (r < 0.3) return { kind: "stim", id: STIMS[rnd(STIMS.length)] };
  if (r < 0.48) return { kind: "chip", id: CHIPS[rnd(CHIPS.length)] };
  if (r < 0.62) { const ok = WEAPONS.filter((w) => w.from <= d && w.from >= d - 4 && w.from > 0); return ok.length ? { kind: "weapon", w: ok[rnd(ok.length)] } : { kind: "gold", n: 10 + rnd(20) * d }; }
  if (r < 0.74) { const ok = ARMORS.filter((a) => a.from <= d && a.from >= d - 4); return ok.length ? { kind: "armor", a: ok[rnd(ok.length)] } : { kind: "gold", n: 10 + rnd(20) * d }; }
  return { kind: "gold", n: 5 + rnd(15) * d };
}

/* ---------- Champ de vision (lancer de rayons vers le bord d'un carré) ---------- */

const opaque = (g, x, y) => x < 0 || y < 0 || x >= MW || y >= MH || g.map[y * MW + x] === TILE.WALL || g.map[y * MW + x] === TILE.DOOR;

export function computeFov(g) {
  g.vis.fill(0);
  const { x: px, y: py } = g.p;
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < MW && y < MH) { g.vis[y * MW + x] = 1; g.seen[y * MW + x] = 1; } };
  mark(px, py);
  const edge = [];
  for (let i = -FOV_R; i <= FOV_R; i++) edge.push([px + i, py - FOV_R], [px + i, py + FOV_R], [px - FOV_R, py + i], [px + FOV_R, py + i]);
  for (const [tx, ty] of edge) {
    // ligne de Bresenham du joueur vers la case du bord, stoppée par le premier mur
    let x = px, y = py;
    const dx = Math.abs(tx - px), dy = -Math.abs(ty - py), sx = px < tx ? 1 : -1, sy = py < ty ? 1 : -1;
    let err = dx + dy;
    while (true) {
      if (x === tx && y === ty) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
      if ((x - px) ** 2 + (y - py) ** 2 > FOV_R * FOV_R + 2) break;
      mark(x, y);
      if (opaque(g, x, y)) break;
    }
  }
}

function lineClear(g, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy;
  while (!(x === bx && y === by)) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if (x === bx && y === by) return true;
    if (opaque(g, x, y)) return false;
  }
  return true;
}

/* ---------- Combat ---------- */

const playerDef = (g) => 10 + (g.p.armor ? g.p.armor.def : 0);

function hitMonster(g, m) {
  const M = MONSTERS[m.type];
  const p = g.p;
  const atk = p.atk + p.weapon.bonus + (p.adren ? 2 : 0);
  if (1 + rnd(20) + atk < 10 + M.def) { say(g, `Tu rates ${M.name.toLowerCase()}.`); return; }
  const dmg = roll(p.weapon.dmg) + p.weapon.bonus + Math.floor(p.lvl / 3) + (p.adren ? 3 : 0);
  m.hp -= dmg;
  m.awake = true;
  if (m.hp <= 0) kill(g, m);
  else say(g, `Tu frappes ${M.name.toLowerCase()} (${dmg}).`);
}

function kill(g, m) {
  const M = MONSTERS[m.type];
  g.mons = g.mons.filter((x) => x !== m);
  g.p.kills++;
  say(g, `Tu neutralises : ${M.name}.`, "#5dffb0");
  gainXp(g, M.xp);
  if (Math.random() < 0.25 && !M.boss) g.items.push({ x: m.x, y: m.y, it: { kind: "gold", n: 5 + rnd(10) * g.depth } });
  if (M.boss) { g.won = true; g.over = true; g.cause = "victoire"; say(g, "Le Noyau s'éteint. La tour plonge dans le noir. Tu as gagné !", "#fcee0a"); }
}

function gainXp(g, n) {
  const p = g.p;
  p.xp += n;
  while (p.xp >= xpNeed(p.lvl)) {
    p.xp -= xpNeed(p.lvl);
    p.lvl++;
    p.maxHp += 7;
    p.hp = Math.min(p.maxHp, p.hp + 7);
    p.atk++;
    say(g, `Niveau ${p.lvl} ! (+7 PV max, +1 attaque)`, "#fcee0a");
  }
}
export const xpNeed = (lvl) => Math.round(12 * lvl ** 1.5);

function hurtPlayer(g, dmg, by) {
  const p = g.p;
  dmg = Math.max(1, dmg - Math.floor((p.armor ? p.armor.def : 0) / 2));
  p.hp -= dmg;
  g.lastHurt = (g.lastHurt || 0) + dmg;
  if (p.hp <= 0) { p.hp = 0; g.over = true; g.cause = by; say(g, `Tu meurs, tué par : ${by}.`, "#ff2a6d"); }
  return dmg;
}

function monsterAttack(g, m, ranged = false) {
  const M = MONSTERS[m.type];
  if (1 + rnd(20) + M.atk < playerDef(g)) { say(g, `${M.name} te rate.`); return; }
  const dmg = hurtPlayer(g, roll(M.dmg) + Math.floor(g.depth / 4), M.name.toLowerCase());
  say(g, `${M.name} ${ranged ? (m.type === "n" || M.boss ? "te pirate" : "te tire dessus") : "te frappe"} (${dmg}).`, "#ff7a3d");
}

/* ---------- Tour des monstres ---------- */

function distanceMap(g) {
  const dist = new Int16Array(MW * MH).fill(-1);
  const q = [g.p.y * MW + g.p.x];
  dist[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], cx = c % MW, cy = (c / MW) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy, n = ny * MW + nx;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || g.map[n] === TILE.WALL || dist[n] !== -1) continue;
      dist[n] = dist[c] + 1;
      q.push(n);
    }
  }
  return dist;
}

const occupied = (g, x, y) => (g.p.x === x && g.p.y === y) || g.mons.some((m) => m.x === x && m.y === y);

function monstersAct(g) {
  const dist = distanceMap(g);
  for (const m of [...g.mons]) {
    if (g.over) return;
    if (!g.mons.includes(m)) continue;
    const M = MONSTERS[m.type];
    const sees = g.vis[m.y * MW + m.x] === 1;
    if (sees) m.awake = true;
    if (!m.awake) continue;
    m.energy += M.speed;
    while (m.energy >= 10 && !g.over) {
      m.energy -= 10;
      const d = Math.max(Math.abs(m.x - g.p.x), Math.abs(m.y - g.p.y));
      const scared = m.fear > 0 || g.p.fear > 0;
      if (m.fear > 0) m.fear--;
      if (!scared && d === 1) { monsterAttack(g, m); continue; }
      if (!scared && M.ranged && d <= M.ranged && sees && lineClear(g, m.x, m.y, g.p.x, g.p.y) && (M.still || d >= (M.keep || 2) || Math.random() < 0.5)) {
        if (Math.random() < (M.boss ? 0.55 : 0.6)) { monsterAttack(g, m, true); continue; }
      }
      if (M.boss && Math.random() < 0.06 && g.mons.length < 14) {
        // le Noyau appelle des drones
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.map[(m.y + dy) * MW + m.x + dx] !== TILE.WALL && !occupied(g, m.x + dx, m.y + dy)) { spawn(g, "d", m.x + dx, m.y + dy); g.mons[g.mons.length - 1].awake = true; }
        say(g, "Le Noyau libère des drones !", "#5dffb0");
        continue;
      }
      if (M.still) continue;
      // se rapprocher (ou fuir s'il a peur, ou garder ses distances pour les tireurs)
      const here = dist[m.y * MW + m.x];
      const wantAway = scared || (M.keep && d < M.keep && sees);
      let best = null, bestV = wantAway ? here : here;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = m.x + dx, ny = m.y + dy, n = ny * MW + nx;
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || g.map[n] === TILE.WALL || occupied(g, nx, ny) || dist[n] < 0) continue;
        const v = dist[n];
        if (wantAway ? v > bestV : v < bestV) { bestV = v; best = [nx, ny]; }
      }
      if (best) { m.x = best[0]; m.y = best[1]; }
    }
  }
}

/* ---------- Effets de fin de tour ---------- */

function endTurn(g) {
  const p = g.p;
  g.turn++;
  if (p.regen > 0) { p.regen--; p.hp = Math.min(p.maxHp, p.hp + 1); }
  else if (g.turn % 6 === 0) p.hp = Math.min(p.maxHp, p.hp + 1);
  if (p.poison > 0) { p.poison--; hurtPlayer(g, 1, "un stim frelaté"); }
  if (p.adren > 0) { p.adren--; if (!p.adren) say(g, "L'adrénaline retombe."); }
  if (p.fear > 0) p.fear--;
  if (!g.over) monstersAct(g);
  computeFov(g);
}

/* ---------- Actions du joueur ---------- */

export function move(g, dx, dy) {
  if (g.over) return false;
  g.lastHurt = 0;
  const p = g.p;
  const nx = p.x + dx, ny = p.y + dy;
  if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) return false;
  const m = g.mons.find((mm) => mm.x === nx && mm.y === ny);
  if (m) { hitMonster(g, m); endTurn(g); return true; }
  if (g.map[ny * MW + nx] === TILE.WALL) return false;
  p.x = nx; p.y = ny;
  pickup(g);
  if (g.map[ny * MW + nx] === TILE.STAIRS) say(g, "Un escalier descend ici (Entrée ou >).", "#fcee0a");
  endTurn(g);
  return true;
}

export function wait(g) { if (g.over) return false; g.lastHurt = 0; endTurn(g); return true; }

// se reposer jusqu'à être soigné, ou jusqu'à ce qu'un monstre apparaisse
export function rest(g) {
  if (g.over) return 0;
  let n = 0;
  while (n < 120 && g.p.hp < g.p.maxHp && !g.mons.some((m) => g.vis[m.y * MW + m.x]) && !g.over) { endTurn(g); n++; }
  if (n) say(g, `Tu te reposes ${n} tours.`);
  else say(g, g.p.hp >= g.p.maxHp ? "Tu es déjà en pleine forme." : "Impossible de te reposer : un ennemi est en vue.");
  return n;
}

function pickup(g) {
  const here = g.items.filter((i) => i.x === g.p.x && i.y === g.p.y);
  for (const i of here) {
    if (i.it.kind === "gold") { g.p.gold += i.it.n; say(g, `Tu ramasses ${i.it.n} eddies.`, "#fcee0a"); g.items.splice(g.items.indexOf(i), 1); continue; }
    if (g.p.inv.length >= 12) { say(g, `Ton sac est plein : ${itemName(g, i.it)} reste au sol.`); continue; }
    g.p.inv.push(i.it);
    g.items.splice(g.items.indexOf(i), 1);
    say(g, `Tu ramasses : ${itemName(g, i.it)}.`, "#8ab4ff");
  }
}

export function descend(g) {
  if (g.over) return false;
  if (g.map[g.p.y * MW + g.p.x] !== TILE.STAIRS) { say(g, "Il n'y a pas d'escalier ici."); return false; }
  g.depth++;
  makeLevel(g);
  say(g, `Niveau ${g.depth} du Puits.`, "#fcee0a");
  return true;
}

function teleport(g) {
  for (let k = 0; k < 200; k++) {
    const x = rnd(MW), y = rnd(MH);
    if (g.map[y * MW + x] !== TILE.WALL && !occupied(g, x, y)) { g.p.x = x; g.p.y = y; return; }
  }
}

export function useItem(g, idx) {
  if (g.over) return false;
  const it = g.p.inv[idx];
  if (!it) return false;
  g.lastHurt = 0;
  const p = g.p;
  if (it.kind === "weapon") {
    const old = p.weapon;
    p.weapon = it.w;
    p.inv.splice(idx, 1);
    if (old.id !== "couteau") p.inv.push({ kind: "weapon", w: old });
    say(g, `Tu prends en main : ${it.w.name}.`);
    endTurn(g);
    return true;
  }
  if (it.kind === "armor") {
    const old = p.armor;
    p.armor = it.a;
    p.inv.splice(idx, 1);
    if (old) p.inv.push({ kind: "armor", a: old });
    say(g, `Tu enfiles : ${it.a.name}.`);
    endTurn(g);
    return true;
  }
  p.inv.splice(idx, 1);
  const first = !g.known[it.id];
  g.known[it.id] = true;
  if (it.kind === "stim") {
    switch (it.id) {
      case "soin": { const h = 12 + g.depth * 2; p.hp = Math.min(p.maxHp, p.hp + h); say(g, `Stim de soin : +${h} PV.`, "#5dffb0"); break; }
      case "regen": p.regen += 25; say(g, "Stim de régénération : tu récupères 1 PV par tour.", "#5dffb0"); break;
      case "adren": p.adren += 25; say(g, "Stim d'adrénaline : tes coups sont plus forts et plus précis !", "#ff7a3d"); break;
      case "poison": p.poison += 8; say(g, "Beurk : c'était un stim frelaté. Tu perds des PV.", "#ff2a6d"); break;
      case "vision": g.seen.fill(1); say(g, "Stim de vision : tout l'étage s'affiche dans ta tête.", "#00f0ff"); break;
      case "tele": teleport(g); say(g, "Stim de téléportation : tu te retrouves ailleurs !", "#b026ff"); break;
    }
  } else if (it.kind === "chip") {
    switch (it.id) {
      case "carte": g.seen.fill(1); say(g, "Puce de cartographie : le plan de l'étage est chargé.", "#00f0ff"); break;
      case "surcharge": {
        let n = 0;
        for (const m of [...g.mons]) if (g.vis[m.y * MW + m.x]) { m.hp -= 6 + rnd(6) + g.depth; m.awake = true; n++; if (m.hp <= 0) kill(g, m); }
        say(g, n ? `Puce de surcharge : ${n} ennemi${n > 1 ? "s" : ""} grillé${n > 1 ? "s" : ""} !` : "Puce de surcharge : aucun ennemi en vue, gâchis…", "#fcee0a");
        break;
      }
      case "ident": for (const s of STIMS) g.known[s] = true; for (const c of CHIPS) g.known[c] = true; say(g, "Puce d'identification : tous les stims et puces sont identifiés.", "#00f0ff"); break;
      case "fuite": teleport(g); say(g, "Puce de fuite : téléportation d'urgence !", "#b026ff"); break;
      case "peur": for (const m of g.mons) if (g.vis[m.y * MW + m.x]) m.fear = 15; say(g, "Puce de terreur : les ennemis en vue s'enfuient.", "#b026ff"); break;
    }
  }
  if (first) say(g, `(C'était : ${itemName(g, it)})`);
  endTurn(g);
  return true;
}

export function dropItem(g, idx) {
  if (g.over || !g.p.inv[idx]) return false;
  const it = g.p.inv.splice(idx, 1)[0];
  g.items.push({ x: g.p.x, y: g.p.y, it });
  say(g, `Tu poses : ${itemName(g, it)}.`);
  endTurn(g);
  return true;
}

export function score(g) { return g.depth * 100 + g.p.kills * 10 + g.p.gold + g.p.lvl * 50 + (g.won ? 2000 : 0); }

/* ---------- Sauvegarde de la partie en cours ---------- */

export function serialize(g) {
  return {
    depth: g.depth, turn: g.turn, log: g.log.slice(-12), names: g.names, known: g.known,
    map: Array.from(g.map).join(""), seen: Array.from(g.seen).join(""), rooms: g.rooms,
    p: { ...g.p, weapon: g.p.weapon.id, armor: g.p.armor?.id || null, inv: g.p.inv.map((i) => (i.kind === "weapon" ? { kind: "weapon", id: i.w.id } : i.kind === "armor" ? { kind: "armor", id: i.a.id } : i)) },
    mons: g.mons, items: g.items.map((i) => ({ x: i.x, y: i.y, it: i.it.kind === "weapon" ? { kind: "weapon", id: i.it.w.id } : i.it.kind === "armor" ? { kind: "armor", id: i.it.a.id } : i.it })),
  };
}

function reviveItem(i) {
  if (!i || typeof i !== "object") return null;
  if (i.kind === "weapon") { const w = WEAPONS.find((x) => x.id === i.id); return w ? { kind: "weapon", w } : null; }
  if (i.kind === "armor") { const a = ARMORS.find((x) => x.id === i.id); return a ? { kind: "armor", a } : null; }
  if (i.kind === "stim" && STIMS.includes(i.id)) return { kind: "stim", id: i.id };
  if (i.kind === "chip" && CHIPS.includes(i.id)) return { kind: "chip", id: i.id };
  if (i.kind === "gold") return { kind: "gold", n: Math.max(1, Math.floor(i.n) || 1) };
  return null;
}

export function loadRun(s) {
  if (!s || typeof s.map !== "string" || s.map.length !== MW * MH) return null;
  const g = newRun();
  g.depth = Math.max(1, Math.min(DEPTH_MAX, s.depth | 0));
  g.turn = s.turn | 0;
  g.log = Array.isArray(s.log) ? s.log.filter((l) => l && typeof l.text === "string").map((l) => ({ text: String(l.text).slice(0, 200), color: String(l.color || "#c8c8e0") })) : [];
  if (s.names?.stim && s.names?.chip) g.names = s.names;
  g.known = s.known && typeof s.known === "object" ? { ...s.known } : {};
  g.map = Uint8Array.from(s.map, (c) => Math.min(3, Number(c) || 0));
  g.seen = typeof s.seen === "string" && s.seen.length === MW * MH ? Uint8Array.from(s.seen, (c) => (c === "1" ? 1 : 0)) : new Uint8Array(MW * MH);
  g.vis = new Uint8Array(MW * MH);
  g.rooms = Array.isArray(s.rooms) ? s.rooms : [];
  const P = s.p || {};
  const p = g.p;
  for (const k of ["x", "y", "hp", "maxHp", "lvl", "xp", "atk", "gold", "kills", "adren", "regen", "poison", "fear"]) if (Number.isFinite(P[k])) p[k] = Math.floor(P[k]);
  p.weapon = WEAPONS.find((w) => w.id === P.weapon) || WEAPONS[0];
  p.armor = ARMORS.find((a) => a.id === P.armor) || null;
  p.inv = (Array.isArray(P.inv) ? P.inv : []).map(reviveItem).filter(Boolean).slice(0, 12);
  g.mons = (Array.isArray(s.mons) ? s.mons : []).filter((m) => MONSTERS[m.type]).map((m) => ({ type: m.type, x: m.x | 0, y: m.y | 0, hp: m.hp | 0, maxHp: m.maxHp | 0 || MONSTERS[m.type].hp, awake: !!m.awake, energy: 0, fear: m.fear | 0 }));
  g.items = (Array.isArray(s.items) ? s.items : []).map((i) => ({ x: i.x | 0, y: i.y | 0, it: reviveItem(i.it) })).filter((i) => i.it);
  computeFov(g);
  return g;
}

export function freshRogue() { return { run: null, best: 0, bestDepth: 0, wins: 0, deaths: 0, rewardedDepth: 0, scores: [], sfx: true }; }
export function sanitizeRogue(raw) {
  const s = freshRogue();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["best", "bestDepth", "wins", "deaths", "rewardedDepth"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  s.scores = Array.isArray(raw.scores) ? raw.scores.filter((x) => x && Number.isFinite(x.score)).slice(0, 5).map((x) => ({ score: Math.floor(x.score), depth: x.depth | 0, cause: String(x.cause || "").slice(0, 60), lvl: x.lvl | 0 })) : [];
  s.sfx = raw.sfx !== false;
  if (raw.run && typeof raw.run === "object") s.run = raw.run;
  return s;
}
