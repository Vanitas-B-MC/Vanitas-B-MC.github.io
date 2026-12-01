// js/legend.js — moteur de « La Légende des Éclats » (sans DOM) : randomizer avec logique, monde, combat, objets, boss.
// Unité : la case. Le joueur se déplace en continu ; les salles (16 × 11) défilent comme dans A Link to the Past.

import { RW, RH, ITEMS, PROG_ITEMS, FILLERS, USE_ITEMS, REGIONS, LOCATIONS, BOSSES, VANILLA, OW_REGION, MAPS_DEF, SIGN_COUNT, START, buildMaps } from "./legend-data.js";

export const MAPS = buildMaps();
export { ITEMS, USE_ITEMS, LOCATIONS, BOSSES, RW, RH, REGIONS };

/* ================= Hasard ================= */

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function seedNum(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const WORDS = ["ARC", "BRUME", "CRISTAL", "DAGUE", "ECLAT", "FORGE", "GIVRE", "HALO", "IRIS", "JADE", "KOI", "LUNE", "MOUSSE", "NEON", "ONDE", "PLUME", "QUARTZ", "ROC", "SAULE", "TOUR", "URNE", "VENT", "WATT", "ZINC"];
export function randomSeed() {
  const r = Math.random;
  return `${WORDS[Math.floor(r() * WORDS.length)]}-${WORDS[Math.floor(r() * WORDS.length)]}-${Math.floor(r() * 900 + 100)}`;
}

/* ================= Logique ================= */

const count = (have, id) => have[id] ?? 0;
function meets(have, need) {
  for (const n of need) {
    if (n === "epee2") { if (count(have, "epee") < 2) return false; }
    else if (!count(have, n)) return false;
  }
  return true;
}
export const locById = (id) => LOCATIONS.find((l) => l.id === id);
export const canReachLoc = (have, loc) => meets(have, REGIONS[loc.region].need) && meets(have, loc.need);
export const canBeatBoss = (have, bossId) => meets(have, REGIONS[bossId === "tour" ? "tour" : bossId].need) && meets(have, BOSSES[bossId].need);

// Rassemble tout ce qu'on peut obtenir avec ce placement en partant de rien. → { have, shards, win, spheres }
export function sweep(placement, start = {}) {
  const have = { ...start };
  const got = new Set();
  const spheres = [];
  let shards = 0;
  const beaten = new Set();
  for (let guard = 0; guard < 50; guard++) {
    const sphere = [];
    for (const loc of LOCATIONS) if (!got.has(loc.id) && canReachLoc(have, loc)) { got.add(loc.id); sphere.push(loc.id); }
    for (const id of sphere) { const it = placement[id]; if (it) have[it] = count(have, it) + 1; }
    for (const b of ["d1", "d2", "d3"]) if (!beaten.has(b) && canBeatBoss(have, b)) { beaten.add(b); shards++; sphere.push(`boss:${b}`); }
    if (sphere.length) spheres.push(sphere);
    if (!sphere.length) break;
  }
  const win = shards >= 3 && canBeatBoss(have, "tour");
  return { have, shards, win, spheres, got };
}

// Placement « assumed fill » : chaque objet important est posé là où il reste accessible
// en supposant qu'on possède tous les objets importants pas encore posés.
export function randomize(seedStr, mode = "random") {
  const seed = seedNum(seedStr);
  if (mode === "classic") return { items: { ...VANILLA }, hints: makeHints({ ...VANILLA }, mulberry(seed)) };
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = mulberry(seed + attempt * 7919);
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const placement = {};
    const prog = shuffle([...PROG_ITEMS]);
    let ok = true;
    while (prog.length) {
      const item = prog.pop();
      const assumed = {};
      for (const p of prog) assumed[p] = (assumed[p] ?? 0) + 1;
      const { got } = sweep(placement, assumed);
      const spots = LOCATIONS.filter((l) => !placement[l.id] && got.has(l.id));
      if (!spots.length) { ok = false; break; }
      placement[spots[Math.floor(rng() * spots.length)].id] = item;
    }
    if (!ok) continue;
    const fill = shuffle([...FILLERS]);
    for (const l of shuffle([...LOCATIONS])) if (!placement[l.id]) placement[l.id] = fill.pop();
    if (!sweep(placement).win) continue;
    return { items: placement, hints: makeHints(placement, rng) };
  }
  return { items: { ...VANILLA }, hints: makeHints({ ...VANILLA }, mulberry(seed)) };
}

function makeHints(placement, rng) {
  const keys = ["grappin", "gants", "palmes", "lanterne", "arc", "bombes"];
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  return keys.slice(0, SIGN_COUNT).map((it) => {
    const loc = LOCATIONS.find((l) => placement[l.id] === it);
    return { item: it, loc: loc?.id ?? null };
  });
}
const ARTICLE = { arc: "l'Arc repose", bombes: "le Sac de bombes repose", grappin: "le Grappin repose", gants: "les Gants de force reposent", palmes: "les Palmes reposent", lanterne: "la Lanterne repose" };
export const hintText = (h) => (h?.loc ? `On raconte que ${ARTICLE[h.item] ?? `${ITEMS[h.item].name} repose`} quelque part : ${REGIONS[locById(h.loc).region].name}.` : "Le panneau est effacé.");

/* ================= Partie ================= */

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function newRun(seedStr, mode = "random") {
  const { items, hints } = randomize(seedStr, mode);
  return {
    seed: seedStr, mode, items, hints,
    map: START.map, px: START.x, py: START.y, dir: 2,
    hp: 6, maxHp: 6, frag: 0,
    inv: { epee: 0, arc: 0, bombes: 0, grappin: 0, gants: 0, palmes: 0, lanterne: 0, flacon: 0, tunique: 0, bouclier: 0, carquois: 0 },
    flaconFull: false, rubis: 0, bombs: 0, arrows: 0, keys: {}, bigkeys: {}, shards: 0, sel: 0,
    flags: [], got: [], time: 0, deaths: 0, done: false,
  };
}

// État de jeu (non sauvegardé) autour d'une partie.
export function createGame(run) {
  const g = {
    run, flags: new Set(run.flags), got: new Set(run.got), temp: new Set(),
    enemies: [], shots: [], fx: [], drops: [], bombsLive: [], hook: null,
    swing: 0, swingCd: 0, inv: 0, kb: null, msg: null, hold: 0, trans: null, warpLock: true, events: [],
    room: null, dead: false, win: false, bossDown: null, exitTimer: 0, swimming: false, t: 0,
  };
  enterRoom(g, true);
  return g;
}
export function syncRun(g) { g.run.flags = [...g.flags]; g.run.got = [...g.got]; return g.run; }

const mapOf = (g) => MAPS[g.run.map];
const fkey = (g, x, y) => `${g.run.map}:${x},${y}`;
export function tileAt(g, x, y, map = mapOf(g)) {
  if (x < 0 || y < 0 || x >= map.W || y >= map.H) return "#";
  const c = map.tiles[y * map.W + x];
  const k = `${map.id}:${x},${y}`;
  if (g.flags.has(`rm:${k}`) || g.temp.has(`rm:${k}`)) return ".";
  return c;
}
export const opened = (g, x, y) => g.flags.has(`open:${fkey(g, x, y)}`);
const SOLID = new Set(["#", "T", "b", "R", "c", "h", "C", "Y", "Z", "L", "M", "E", "X", "F", "D", "H", "s", "S", "P", "Q", "U", "p"]);
export function solid(g, x, y, swim = g.run.inv.palmes > 0) {
  const c = tileAt(g, x, y);
  if (c === "~") return !swim;
  return SOLID.has(c);
}
const roomKey = (x, y) => `${Math.floor(x / RW)},${Math.floor(y / RH)}`;
export const curRoom = (g) => roomKey(g.run.px, g.run.py);
export function isDark(g) { return mapOf(g).dark.has(curRoom(g)); }
export function owRegion(g) {
  if (g.run.map !== "monde") return null;
  return OW_REGION[Math.floor(g.run.py / RH)]?.[Math.floor(g.run.px / RW)] ?? null;
}

function say(g, text, t = 2.6) { g.msg = { text, t }; }

/* ================= Salles et ennemis ================= */

const EDEF = {
  g: { name: "Gelée", hp: 1, dmg: 1, speed: 1.6, col: "#5dffb0" },
  m: { name: "Soldat", hp: 2, dmg: 1, speed: 2.2, col: "#ff6a5a" },
  a: { name: "Archer", hp: 2, dmg: 1, speed: 1.8, col: "#ffb43a" },
  v: { name: "Chauve-souris", hp: 1, dmg: 1, speed: 3.2, col: "#b07aff", fly: true },
  n: { name: "Chevalier", hp: 4, dmg: 2, speed: 1.7, col: "#8a9ab8", heavy: true },
  u: { name: "Tourelle", hp: 99, dmg: 1, speed: 0, col: "#ff2bd6", still: true, invul: true },
};
export { EDEF };

function enterRoom(g, snap = false) {
  const map = mapOf(g);
  const rk = curRoom(g);
  g.room = rk;
  g.enemies = [];
  g.shots = [];
  g.drops = [];
  g.hook = null;
  for (const s of map.spawns) if (s.room === rk) {
    const d = EDEF[s.t];
    g.enemies.push({ t: s.t, x: s.x + 0.5, y: s.y + 0.5, hp: d.hp, cd: 1 + Math.random(), dir: 2, kb: null, hit: 0, stun: 0, anim: Math.random() * 6 });
  }
  if (map.boss && map.boss.room === rk) {
    const id = map.def.boss;
    if (!g.flags.has(`boss:${id}`)) spawnBoss(g, map);
    else bossDrops(g, id, map.boss.x + 0.5, map.boss.y + 0.5);   // butin oublié : il attend toujours
  }
  if (!snap) g.events.push("room");
}

function spawnBoss(g, map) {
  const id = map.def.boss;
  const hp = { d1: 10, d2: 6, d3: 6, tour: 10 }[id];
  g.enemies.push({ t: "boss", boss: id, x: map.boss.x + 0.5, y: map.boss.y + 0.5, hp, max: hp, cd: 2, dir: 2, kb: null, hit: 0, stun: 0, anim: 0, phase: 1, mouth: 0, tp: 0, vx: 0, vy: 0, intro: 1.2 });
  say(g, `${BOSSES[id].name} !`, 2);
  g.events.push("boss");
}

/* ================= Mise à jour ================= */

const SPEED = 5;
const HALF = 0.32;   // demi-taille de la boîte de collision du joueur
function boxFree(g, x, y, swim) {
  for (const [ox, oy] of [[-HALF, -0.05], [HALF, -0.05], [-HALF, 0.42], [HALF, 0.42]]) if (solid(g, Math.floor(x + ox), Math.floor(y + oy), swim)) return false;
  return true;
}

// input : { dx, dy, attack, use, interact, cycle }
export function update(g, input, dt) {
  const run = g.run;
  g.events.length = 0;
  g.t += dt;
  if (g.win) return g.events;
  run.time += dt;
  if (g.msg) { g.msg.t -= dt; if (g.msg.t <= 0) g.msg = null; }
  if (g.hold > 0) { g.hold -= dt; return g.events; }
  if (g.trans) {
    g.trans.t += dt / 0.42;
    run.px += g.trans.dx * dt / 0.42 * 0.9; run.py += g.trans.dy * dt / 0.42 * 0.9;
    if (g.trans.t >= 1) { g.trans = null; enterRoom(g); }
    return g.events;
  }
  if (g.dead) return g.events;
  if (g.exitTimer > 0) { g.exitTimer -= dt; if (g.exitTimer <= 0) leaveDungeon(g); return g.events; }

  g.swing = Math.max(0, g.swing - dt);
  g.swingCd = Math.max(0, g.swingCd - dt);
  g.inv = Math.max(0, g.inv - dt);

  // --- grappin en cours : rien d'autre ne bouge pour le joueur
  if (g.hook) { updateHook(g, dt); updateWorld(g, dt); return g.events; }

  // --- déplacement
  const swimBefore = tileAt(g, Math.floor(run.px), Math.floor(run.py + 0.2)) === "~";
  g.swimming = swimBefore;
  let { dx, dy } = input;
  if (g.kb) {
    dx = g.kb.x; dy = g.kb.y; g.kb.t -= dt;
    const sp = 9 * dt;
    if (boxFree(g, run.px + dx * sp, run.py)) run.px += dx * sp;
    if (boxFree(g, run.px, run.py + dy * sp)) run.py += dy * sp;
    if (g.kb.t <= 0) g.kb = null;
  } else if ((dx || dy) && g.swing <= 0.08) {
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    if (Math.abs(dx) > Math.abs(dy) + 0.01) run.dir = dx > 0 ? 1 : 3; else if (dy) run.dir = dy > 0 ? 2 : 0;
    const sp = (g.swimming ? 3.2 : SPEED) * dt;
    const nx = run.px + dx * sp, ny = run.py + dy * sp;
    if (boxFree(g, nx, run.py)) run.px = nx;
    else if (!dy) slide(g, nx, run.py, "y");
    if (boxFree(g, run.px, ny)) run.py = ny;
    else if (!dx) slide(g, run.px, ny, "x");
    if (!g.kb && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) bump(g, run.px + DIRS[run.dir][0] * 0.5, run.py + 0.2 + DIRS[run.dir][1] * 0.5);
  }

  // --- changement de salle
  const map = mapOf(g);
  const rk = curRoom(g);
  if (rk !== g.room) {
    const [orx, ory] = g.room.split(",").map(Number);
    const [nrx, nry] = rk.split(",").map(Number);
    g.trans = { t: 0, from: g.room, to: rk, dx: Math.sign(nrx - orx), dy: Math.sign(nry - ory) };
    g.enemies = []; g.shots = []; g.drops = []; g.bombsLive = [];
    g.temp.clear();
    g.events.push("trans");
    return g.events;
  }
  if (run.px < 0.2 || run.py < 0.2 || run.px > map.W - 0.2 || run.py > map.H - 0.2) { run.px = Math.max(0.3, Math.min(map.W - 0.3, run.px)); run.py = Math.max(0.3, Math.min(map.H - 0.3, run.py)); }

  // --- portes vers une autre carte
  const tx = Math.floor(run.px), ty = Math.floor(run.py + 0.2);
  const here = tileAt(g, tx, ty);
  if (here >= "1" && here <= "9") { if (!g.warpLock) { warp(g, here); return g.events; } }
  else g.warpLock = false;

  // --- actions
  if (input.cycle) cycleItem(g, input.cycle);
  if (input.attack) attack(g);
  if (input.use) useItem(g);
  if (input.interact) interact(g);

  updateWorld(g, dt);
  return g.events;
}

function slide(g, x, y, axis) {
  // aide à passer les coins : décale légèrement vers l'ouverture la plus proche
  const run = g.run;
  if (axis === "y") { for (const o of [0.25, -0.25]) if (boxFree(g, x, y + o)) { run.py += Math.sign(o) * 0.06; return; } }
  else { for (const o of [0.25, -0.25]) if (boxFree(g, x + o, y)) { run.px += Math.sign(o) * 0.06; return; } }
}

let bumpCd = 0;
function bump(g, x, y) {
  bumpCd -= 1;
  if (bumpCd > 0) return;
  const c = tileAt(g, Math.floor(x), Math.floor(y));
  const tips = { L: "Une porte verrouillée. Il faut une petite clé (E).", M: "Une grande porte. Il faut la grande clé (E).", R: g.run.inv.gants ? "E : soulever le rocher." : "Ce rocher est trop lourd.",
    "~": "L'eau est trop profonde sans palmes.", c: "Ce mur a l'air fissuré…", F: "Un sceau. Il faudrait les trois éclats (E).", X: "Une herse. Un mécanisme doit l'ouvrir.", b: g.run.inv.epee ? "" : "Des buissons. Une lame les couperait." };
  const tip = c === "~" && g.run.inv.palmes ? "" : tips[c];
  if (tip && (!g.msg || g.msg.text !== tip)) { say(g, tip, 1.6); bumpCd = 40; }
}

function warp(g, digit) {
  const run = g.run;
  const w = MAPS_DEF[run.map].warps[digit];
  if (!w) return;
  const target = MAPS[w.to];
  const at = target.warps[String(w.at)];
  run.map = w.to;
  run.px = at.x + 0.5;
  run.py = at.y + (target.def.ow ? 1.5 : -0.5);
  run.dir = target.def.ow ? 2 : 0;
  g.warpLock = true;
  g.temp.clear();
  g.bombsLive = [];
  enterRoom(g, true);
  g.events.push("warp");
  if (!target.def.ow && target.def.dungeon) say(g, target.name, 2);
}

function leaveDungeon(g) {
  const map = mapOf(g);
  const digit = Object.keys(map.def.warps)[0];
  const w = map.def.warps[digit];
  const target = MAPS[w.to];
  const at = target.warps[String(w.at)];
  g.run.map = w.to; g.run.px = at.x + 0.5; g.run.py = at.y + 1.5; g.run.dir = 2;
  g.warpLock = true; g.temp.clear();
  enterRoom(g, true);
  g.events.push("warp");
}

/* ================= Actions ================= */

export function frontTile(g) {
  const r = g.run;
  const [dx, dy] = DIRS[r.dir];
  return { x: Math.floor(r.px + dx * 0.75), y: Math.floor(r.py + 0.2 + dy * 0.75) };
}

function cycleItem(g, d) {
  const owned = USE_ITEMS.map((id, i) => [id, i]).filter(([id]) => g.run.inv[id]);
  if (!owned.length) return;
  const idx = owned.findIndex(([, i]) => i === g.run.sel);
  g.run.sel = owned[(idx + d + owned.length * 2) % owned.length][1];
  g.events.push("select");
}
export const selectedItem = (g) => (g.run.inv[USE_ITEMS[g.run.sel]] ? USE_ITEMS[g.run.sel] : USE_ITEMS.find((id) => g.run.inv[id]) ?? null);

function attack(g) {
  const run = g.run;
  if (g.swingCd > 0 || g.swimming) return;
  if (!run.inv.epee) { say(g, "Tu n'as pas encore d'épée…", 1.4); g.swingCd = 0.5; return; }
  g.swing = 0.24; g.swingCd = 0.32;
  g.events.push("swing");
  const [dx, dy] = DIRS[run.dir];
  const cx = run.px + dx * 0.85, cy = run.py + 0.15 + dy * 0.85;
  const dmg = run.inv.epee >= 2 ? 2 : 1;
  // ennemis
  for (const e of g.enemies) if (Math.abs(e.x - cx) < 0.95 && Math.abs(e.y - cy) < 0.95) hitEnemy(g, e, dmg, dx, dy, "sword");
  // renvoyer les projectiles magiques
  for (const s of g.shots) if (s.reflect && !s.mine && Math.abs(s.x - cx) < 1 && Math.abs(s.y - cy) < 1) { s.vx = -s.vx * 1.3; s.vy = -s.vy * 1.3; s.mine = true; g.events.push("reflect"); }
  // buissons et pots
  for (const [ox, oy] of [[0, 0], [dx ? 0 : -0.5, dy ? 0 : -0.5], [dx ? 0 : 0.5, dy ? 0 : 0.5]]) {
    const x = Math.floor(cx + ox), y = Math.floor(cy + oy);
    const c = tileAt(g, x, y);
    if (c === "b" || c === "p") { g.temp.add(`rm:${fkey(g, x, y)}`); g.fx.push({ t: c === "b" ? "leaf" : "shard", x: x + 0.5, y: y + 0.5, life: 0.5 }); g.events.push(c === "b" ? "cut" : "pot"); maybeDrop(g, x + 0.5, y + 0.5, 0.35); }
  }
  // rayon de l'Épée de lumière (cœurs pleins)
  if (run.inv.epee >= 2 && run.hp >= run.maxHp) g.shots.push({ x: run.px + dx * 0.6, y: run.py + 0.1 + dy * 0.6, vx: dx * 11, vy: dy * 11, mine: true, t: "beam", dmg: 1, life: 0.9 });
}

function useItem(g) {
  const run = g.run;
  const it = selectedItem(g);
  if (!it || g.swimming) return;
  const [dx, dy] = DIRS[run.dir];
  if (it === "arc") {
    if (run.arrows <= 0) { say(g, "Plus de flèches !", 1.2); return; }
    if (g.shots.some((s) => s.t === "arrow" && s.mine)) return;
    run.arrows--;
    g.shots.push({ x: run.px + dx * 0.5, y: run.py + 0.1 + dy * 0.5, vx: dx * 13, vy: dy * 13, mine: true, t: "arrow", dmg: 2, life: 1.2, dir: run.dir });
    g.events.push("arrow");
  } else if (it === "bombes") {
    if (run.bombs <= 0) { say(g, "Plus de bombes !", 1.2); return; }
    if (g.bombsLive.length >= 2) return;
    run.bombs--;
    g.bombsLive.push({ x: Math.floor(run.px + dx * 0.9) + 0.5, y: Math.floor(run.py + 0.2 + dy * 0.9) + 0.5, t: 1.5 });
    g.events.push("bombset");
  } else if (it === "grappin") {
    g.hook = { x: run.px, y: run.py + 0.1, dx, dy, d: 0, back: false, pull: null };
    g.events.push("hook");
  } else if (it === "lanterne") {
    say(g, isDark(g) ? "La lanterne repousse l'obscurité." : "La lanterne éclaire les salles obscures.", 1.6);
  }
}

function updateHook(g, dt) {
  const h = g.hook, run = g.run;
  if (h.pull) {
    const sp = 15 * dt;
    const dx = h.pull.x - run.px, dy = h.pull.y - run.py, d = Math.hypot(dx, dy);
    if (d <= sp) { run.px = h.pull.x; run.py = h.pull.y; g.hook = null; return; }
    run.px += (dx / d) * sp; run.py += (dy / d) * sp;
    return;
  }
  if (h.back) { h.d -= 16 * dt; if (h.d <= 0) g.hook = null; return; }
  h.d += 16 * dt;
  const hx = run.px + h.dx * h.d, hy = run.py + 0.1 + h.dy * h.d;
  const tx = Math.floor(hx), ty = Math.floor(hy + (h.dy ? 0 : 0.1));
  const c = tileAt(g, tx, ty);
  if (c === "O" && h.d > 1) { h.pull = { x: tx + 0.5, y: ty + 0.35 }; g.events.push("pull"); return; }
  for (const e of g.enemies) if (Math.abs(e.x - hx) < 0.6 && Math.abs(e.y - hy) < 0.6) { if (e.t !== "boss") e.stun = 2; h.back = true; g.events.push("tink"); return; }
  if (h.d >= 7.5 || (c !== "h" && c !== "~" && c !== "O" && solid(g, tx, ty, true))) { h.back = true; if (h.d < 7.5) g.events.push("tink"); }
}

function interact(g) {
  const run = g.run;
  const { x, y } = frontTile(g);
  const c = tileAt(g, x, y);
  const map = mapOf(g);
  const k = fkey(g, x, y);
  if (c === "C" || c === "Y" || c === "Z") {
    if (g.flags.has(`open:${k}`)) { say(g, "Le coffre est vide.", 1); return; }
    g.flags.add(`open:${k}`);
    g.events.push("chest");
    if (c === "Y") { run.keys[map.id] = (run.keys[map.id] ?? 0) + 1; say(g, "Tu obtiens une petite clé !"); g.hold = 0.6; return; }
    if (c === "Z") { run.bigkeys[map.id] = true; say(g, "Tu obtiens la grande clé !"); g.hold = 0.6; return; }
    const loc = map.chests[`${x},${y}`];
    giveLoc(g, loc);
    return;
  }
  if (c === "s") { const n = map.signs[`${x},${y}`] ?? 0; say(g, hintText(run.hints[n]), 4.5); g.events.push("sign"); return; }
  if (c === "R") { if (!run.inv.gants) { say(g, "Ce rocher est trop lourd."); return; } g.flags.add(`rm:${k}`); g.fx.push({ t: "dust", x: x + 0.5, y: y + 0.5, life: 0.6 }); g.events.push("lift"); return; }
  if (c === "L") {
    if (!(run.keys[map.id] > 0)) { say(g, "Il faut une petite clé."); return; }
    run.keys[map.id]--; flood(g, x, y, "L"); g.events.push("door"); say(g, "La porte s'ouvre.", 1.2); return;
  }
  if (c === "M") {
    if (!run.bigkeys[map.id]) { say(g, "Il faut la grande clé de ce donjon."); return; }
    flood(g, x, y, "M"); g.events.push("door"); say(g, "La grande porte s'ouvre…", 1.4); return;
  }
  if (c === "F") {
    if (run.shards < 3) { say(g, `Le sceau réclame les trois éclats (tu en as ${run.shards}).`); return; }
    g.flags.add(`rm:${k}`); g.events.push("seal"); say(g, "Les trois éclats brisent le sceau !", 2.6); return;
  }
  if (c === "S") {
    if (g.got.has("boutique")) { say(g, "« Plus rien sur ce présentoir, désolé ! »", 1.6); return; }
    const price = locById("boutique").shop;
    if (run.rubis < price) { say(g, `« ${ITEMS[run.items.boutique].name}, ${price} rubis. Reviens quand tu les auras ! »`, 2.4); return; }
    run.rubis -= price; giveLoc(g, "boutique"); return;
  }
  if (c === "P") {
    if (!run.inv.bombes) { say(g, "« Des bombes ? Il te faut d'abord un sac de bombes. »", 2); return; }
    const max = run.inv.carquois ? 20 : 10;
    if (run.bombs >= max) { say(g, "Ton sac de bombes est plein.", 1.4); return; }
    if (run.rubis < 30) { say(g, "« 10 bombes : 30 rubis. »", 1.6); return; }
    run.rubis -= 30; run.bombs = Math.min(max, run.bombs + 10); g.events.push("buy"); say(g, "Bombes rechargées !", 1.2); return;
  }
  if (c === "Q") {
    if (!run.inv.arc) { say(g, "« Des flèches ? Il te faut d'abord un arc. »", 2); return; }
    const max = run.inv.carquois ? 60 : 30;
    if (run.arrows >= max) { say(g, "Ton carquois est plein.", 1.4); return; }
    if (run.rubis < 20) { say(g, "« 20 flèches : 20 rubis. »", 1.6); return; }
    run.rubis -= 20; run.arrows = Math.min(max, run.arrows + 20); g.events.push("buy"); say(g, "Flèches rechargées !", 1.2); return;
  }
  if (c === "U") {
    if (run.inv.flacon && !run.flaconFull) {
      if (run.rubis < 50) { say(g, "« Une fée en flacon : 50 rubis. »", 1.6); return; }
      run.rubis -= 50; run.flaconFull = true; g.events.push("buy"); say(g, "Une fée rejoint ton flacon !", 1.6); return;
    }
    if (run.hp >= run.maxHp) { say(g, "« Potion de soin : 20 rubis. Tu as l'air en forme ! »", 1.8); return; }
    if (run.rubis < 20) { say(g, "« Potion de soin : 20 rubis. »", 1.6); return; }
    run.rubis -= 20; run.hp = run.maxHp; g.events.push("heal"); say(g, "Tu te sens revigoré !", 1.2); return;
  }
}

function flood(g, x, y, ch) {
  const st = [[x, y]];
  const seen = new Set();
  while (st.length) {
    const [cx, cy] = st.pop();
    const k = `${cx},${cy}`;
    if (seen.has(k) || tileAt(g, cx, cy) !== ch) continue;
    seen.add(k);
    g.flags.add(`rm:${fkey(g, cx, cy)}`);
    for (const [dx, dy] of DIRS) st.push([cx + dx, cy + dy]);
  }
}

function giveLoc(g, locId) {
  const run = g.run;
  if (!locId || g.got.has(locId)) return;
  g.got.add(locId);
  const it = run.items[locId];
  giveItem(g, it);
  g.hold = 0.8;
  g.events.push(ITEMS[it]?.prog ? "fanfare" : "item");
}

function giveItem(g, it) {
  const run = g.run;
  const name = ITEMS[it]?.name ?? it;
  switch (it) {
    case "fragment":
      run.frag++;
      if (run.frag % 4 === 0) { run.maxHp += 2; run.hp = run.maxHp; say(g, "4 fragments : un cœur de plus !"); }
      else say(g, `Fragment de cœur (${run.frag % 4} / 4)`);
      return;
    case "rubis50": run.rubis = Math.min(999, run.rubis + 50); say(g, "Tu obtiens 50 rubis !"); return;
    case "rubis100": run.rubis = Math.min(999, run.rubis + 100); say(g, "Tu obtiens 100 rubis !"); return;
    case "epee": run.inv.epee++; say(g, run.inv.epee >= 2 ? "L'Épée de lumière ! (dégâts doublés, rayon à pleine vie)" : "Tu obtiens l'Épée ! (Espace ou J)", 3); return;
    case "bombes": run.inv.bombes = 1; run.bombs = Math.max(run.bombs, 10); say(g, "Le Sac de bombes ! (10 bombes)", 3); break;
    case "arc": run.inv.arc = 1; run.arrows = Math.max(run.arrows, 20); say(g, "L'Arc ! (20 flèches)", 3); break;
    case "flacon": run.inv.flacon = 1; run.flaconFull = true; say(g, "Un flacon avec une fée dedans !", 3); return;
    case "carquois": run.inv.carquois = 1; run.arrows = Math.max(run.arrows, 30); say(g, "Le Grand carquois : 60 flèches et 20 bombes au maximum.", 3); return;
    default: run.inv[it] = 1; say(g, `Tu obtiens : ${name} !`, 3);
  }
  if (USE_ITEMS.includes(it)) run.sel = USE_ITEMS.indexOf(it);
}

/* ================= Monde : ennemis, projectiles, bombes ================= */

function hurtPlayer(g, dmg, fx, fy) {
  const run = g.run;
  if (g.inv > 0 || g.dead) return;
  const d = run.inv.tunique ? Math.max(1, Math.round(dmg / 2)) : dmg;
  run.hp -= d;
  g.inv = 1.1;
  const ax = run.px - fx, ay = run.py - fy, l = Math.hypot(ax, ay) || 1;
  g.kb = { x: ax / l, y: ay / l, t: 0.16 };
  g.hook = null;
  g.events.push("hurt");
  if (run.hp <= 0) {
    if (run.inv.flacon && run.flaconFull) { run.flaconFull = false; run.hp = 8; say(g, "La fée du flacon te relève !", 2.4); g.events.push("fairy"); return; }
    g.dead = true;
    run.deaths++;
    g.events.push("die");
  }
}

export function respawn(g) {
  const run = g.run;
  const map = mapOf(g);
  g.dead = false;
  run.hp = Math.max(6, Math.floor(run.maxHp / 2));
  g.kb = null; g.inv = 1.5; g.temp.clear();
  if (map.def.dungeon) {
    const d = Object.keys(map.def.warps)[0];
    const at = map.warps[d];
    run.px = at.x + 0.5; run.py = at.y - 0.5; run.dir = 0;
  } else {
    const house = MAPS.monde.warps["1"];
    run.map = "monde"; run.px = house.x + 0.5; run.py = house.y + 1.5; run.dir = 2;
  }
  g.warpLock = true;
  enterRoom(g, true);
}

function hitEnemy(g, e, dmg, dx, dy, src) {
  if (e.hit > 0 || e.dead) return;
  if (e.t === "boss") { hitBoss(g, e, dmg, src); return; }
  const d = EDEF[e.t];
  if (d.invul) { g.events.push("tink"); return; }
  e.hp -= dmg;
  e.hit = 0.25;
  if (!d.heavy) e.kb = { x: dx, y: dy, t: 0.15 };
  g.events.push("hit");
  if (e.hp <= 0) {
    e.dead = true;
    g.fx.push({ t: "poof", x: e.x, y: e.y, life: 0.4 });
    maybeDrop(g, e.x, e.y, 0.6);
    g.events.push("kill");
  }
}

function hitBoss(g, e, dmg, src) {
  if (e.intro > 0) return;
  const id = e.boss;
  let real = 0;
  if (id === "d1") real = src === "sword" || src === "beam" ? dmg : src === "arrow" ? 1 : src === "bomb" ? 2 : 0;
  else if (id === "d2") { if (src === "arrow" && e.stun <= 0) { e.stun = 3; g.events.push("stun"); say(g, "L'œil est sonné !", 1); return; } real = e.stun > 0 && (src === "sword" || src === "beam") ? dmg : 0; }
  else if (id === "d3") { if (src === "bomb" && e.mouth > 0) { e.stun = 3.2; e.mouth = 0; g.events.push("stun"); say(g, "La Mâchoire est sonnée !", 1); real = 1; } else real = e.stun > 0 && (src === "sword" || src === "beam") ? dmg : 0; }
  else if (id === "tour") {
    if (src === "reflect") { e.stun = 2.4; real = 2; g.events.push("stun"); }
    else if (e.stun > 0 && (src === "sword" || src === "beam")) { real = g.run.inv.epee >= 2 ? dmg : 0; if (!real) say(g, "Ton épée ne lui fait rien… Il faudrait une lame plus puissante.", 2); }
  }
  if (!real) { g.events.push("tink"); return; }
  e.hp -= real;
  e.hit = 0.35;
  g.events.push("bosshit");
  if (e.hp <= 0) bossDefeated(g, e);
}

function bossDefeated(g, e) {
  e.dead = true;
  const id = e.boss;
  g.fx.push({ t: "boom", x: e.x, y: e.y, life: 0.9 }, { t: "boom", x: e.x - 0.8, y: e.y + 0.4, life: 1.1 }, { t: "boom", x: e.x + 0.8, y: e.y - 0.3, life: 1.3 });
  g.events.push("bossdie");
  g.enemies = g.enemies.filter((o) => o === e);
  g.shots = [];
  g.flags.add(`boss:${id}`);
  if (BOSSES[id].final) { g.win = true; g.run.done = true; g.events.push("win"); return; }
  bossDrops(g, id, e.x, e.y);
  say(g, `${BOSSES[id].name} est vaincu !`, 2.2);
}
function bossDrops(g, id, x, y) {
  if (!g.flags.has(`cont:${id}`)) g.drops.push({ t: "container", x: x - 0.8, y, life: 1e9, boss: id });
  if (!g.flags.has(`shard:${id}`)) g.drops.push({ t: "shard", x: x + 0.8, y, life: 1e9, n: BOSSES[id].shard, boss: id });
}

function maybeDrop(g, x, y, chance) {
  if (Math.random() > chance) return;
  const run = g.run;
  const r = Math.random();
  let t = "rubis";
  if (r < 0.3 && run.hp < run.maxHp) t = "heart";
  else if (r < 0.45 && run.inv.bombes) t = "bomb";
  else if (r < 0.6 && run.inv.arc) t = "arrows";
  else if (r < 0.7) t = "rubis5";
  g.drops.push({ t, x, y, life: 9 });
}

function updateWorld(g, dt) {
  const run = g.run;
  // ennemis
  for (const e of g.enemies) {
    if (e.dead) continue;
    e.anim += dt;
    e.hit = Math.max(0, e.hit - dt);
    if (e.t === "boss") { updateBoss(g, e, dt); continue; }
    const d = EDEF[e.t];
    if (e.kb) {
      const nx = e.x + e.kb.x * 8 * dt, ny = e.y + e.kb.y * 8 * dt;
      if (!solid(g, Math.floor(nx), Math.floor(ny), false)) { e.x = nx; e.y = ny; }
      e.kb.t -= dt; if (e.kb.t <= 0) e.kb = null;
      continue;
    }
    if (e.stun > 0) { e.stun -= dt; continue; }
    const dx = run.px - e.x, dy = run.py - e.y, dist = Math.hypot(dx, dy);
    e.cd -= dt;
    let vx = 0, vy = 0;
    switch (e.t) {
      case "g": if (e.cd <= 0) { e.cd = 0.9 + Math.random() * 0.6; e.hop = 0.35; const a = dist < 6 ? Math.atan2(dy, dx) + (Math.random() - 0.5) : Math.random() * 6.28; e.hx = Math.cos(a); e.hy = Math.sin(a); }
        if (e.hop > 0) { e.hop -= dt; vx = e.hx * d.speed * 2; vy = e.hy * d.speed * 2; } break;
      case "m": case "n":
        if (dist < 6.5) { vx = dx / dist * d.speed; vy = dy / dist * d.speed; }
        else { if (e.cd <= 0) { e.cd = 1.5; e.wd = Math.floor(Math.random() * 4); } const [wx, wy] = DIRS[e.wd ?? 2]; vx = wx * d.speed * 0.5; vy = wy * d.speed * 0.5; }
        break;
      case "a":
        if (dist < 3) { vx = -dx / dist * d.speed; vy = -dy / dist * d.speed; }
        if (e.cd <= 0 && dist < 8 && (Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6)) { e.cd = 1.8; const sx = Math.abs(dx) < 0.6 ? 0 : Math.sign(dx), sy = sx ? 0 : Math.sign(dy); g.shots.push({ x: e.x, y: e.y, vx: sx * 7, vy: sy * 7, t: "earrow", dmg: 1, life: 2, dir: sx > 0 ? 1 : sx < 0 ? 3 : sy > 0 ? 2 : 0 }); g.events.push("shoot"); }
        break;
      case "v": {
        if (e.cd <= 0) { e.cd = 0.5 + Math.random() * 0.5; const a = dist < 7 ? Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.6 : Math.random() * 6.28; e.hx = Math.cos(a); e.hy = Math.sin(a); }
        vx = (e.hx ?? 0) * d.speed; vy = (e.hy ?? 0) * d.speed; break;
      }
      case "u":
        if (e.cd <= 0 && dist < 9) { e.cd = 2.2; g.shots.push({ x: e.x, y: e.y, vx: dx / dist * 5, vy: dy / dist * 5, t: "orb", dmg: 1, life: 3, magic: true }); g.events.push("shoot"); }
        break;
    }
    if (vx || vy) {
      e.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 1 : 3) : (vy > 0 ? 2 : 0);
      const nx = e.x + vx * dt, ny = e.y + vy * dt;
      const blocked = (x, y) => (d.fly ? ["#", "T", "D", "H"].includes(tileAt(g, Math.floor(x), Math.floor(y))) : solid(g, Math.floor(x), Math.floor(y), false) || tileAt(g, Math.floor(x), Math.floor(y)) === "~");
      if (!blocked(nx, e.y) && roomKey(nx, e.y) === g.room) e.x = nx; else if (e.hx !== undefined) e.hx = -e.hx;
      if (!blocked(e.x, ny) && roomKey(e.x, ny) === g.room) e.y = ny; else if (e.hy !== undefined) e.hy = -e.hy;
    }
    if (Math.abs(e.x - run.px) < 0.7 && Math.abs(e.y - (run.py + 0.1)) < 0.75) hurtPlayer(g, d.dmg, e.x, e.y);
  }
  g.enemies = g.enemies.filter((e) => !e.dead || (e.t === "boss" && !g.flags.has(`boss:${e.boss}`)));

  // projectiles
  for (const s of g.shots) {
    s.life -= dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.homing && !s.mine) { const dx = run.px - s.x, dy = run.py - s.y, d = Math.hypot(dx, dy); s.vx += (dx / d) * 4 * dt; s.vy += (dy / d) * 4 * dt; }
    const tx = Math.floor(s.x), ty = Math.floor(s.y);
    const c = tileAt(g, tx, ty);
    if (s.mine) {
      if (s.t === "arrow" && c === "E") { openShutters(g, tx, ty); s.life = 0; continue; }
      for (const e of g.enemies) if (!e.dead && Math.abs(e.x - s.x) < (e.t === "boss" ? 1.1 : 0.6) && Math.abs(e.y - s.y) < (e.t === "boss" ? 1.1 : 0.6)) {
        hitEnemy(g, e, s.dmg ?? 1, Math.sign(s.vx), Math.sign(s.vy), s.reflect ? "reflect" : s.t === "beam" ? "beam" : "arrow"); s.life = 0; break;
      }
    } else if (Math.abs(s.x - run.px) < 0.5 && Math.abs(s.y - (run.py + 0.1)) < 0.55 && g.inv <= 0) {
      // bouclier : bloque les flèches de face (le Bouclier miroir bloque aussi la magie)
      const facing = (s.vx > 0 && run.dir === 3) || (s.vx < 0 && run.dir === 1) || (s.vy > 0 && run.dir === 0) || (s.vy < 0 && run.dir === 2);
      if (facing && g.swing <= 0 && (!s.magic || run.inv.bouclier) && !s.big) { s.life = 0; g.events.push("block"); continue; }
      hurtPlayer(g, s.dmg, s.x, s.y); s.life = 0; continue;
    }
    if (c !== "h" && c !== "~" && c !== "O" && solid(g, tx, ty, true) && !s.fly) { s.life = 0; if (s.t === "arrow") g.events.push("tink"); }
    if (s.fall !== undefined) { s.fall -= dt; if (s.fall <= 0) { s.life = 0; g.fx.push({ t: "dust", x: s.tx, y: s.ty, life: 0.5 }); if (Math.abs(s.tx - run.px) < 0.8 && Math.abs(s.ty - run.py) < 0.8) hurtPlayer(g, 2, s.tx, s.ty - 1); } }
  }
  g.shots = g.shots.filter((s) => s.life > 0);

  // bombes
  for (const b of g.bombsLive) {
    b.t -= dt;
    if (b.t <= 0) explode(g, b.x, b.y);
  }
  g.bombsLive = g.bombsLive.filter((b) => b.t > 0);

  // objets au sol
  for (const d of g.drops) {
    d.life -= dt;
    if (Math.abs(d.x - run.px) < 0.65 && Math.abs(d.y - (run.py + 0.1)) < 0.7) { pickup(g, d); d.life = 0; }
  }
  g.drops = g.drops.filter((d) => d.life > 0);
  for (const f of g.fx) f.life -= dt;
  g.fx = g.fx.filter((f) => f.life > 0);
}

function openShutters(g, ex, ey) {
  if (g.flags.has(`eye:${fkey(g, ex, ey)}`)) return;
  g.flags.add(`eye:${fkey(g, ex, ey)}`);
  const map = mapOf(g);
  const rk = roomKey(ex, ey);
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (roomKey(x, y) === rk && tileAt(g, x, y) === "X") flood(g, x, y, "X");
  g.events.push("secret");
  say(g, "Un mécanisme s'enclenche…", 1.6);
}

function explode(g, x, y) {
  const run = g.run;
  g.fx.push({ t: "boom", x, y, life: 0.5 });
  g.events.push("boom");
  const R = 1.6;
  for (let ty = Math.floor(y - R); ty <= y + R; ty++) for (let tx = Math.floor(x - R); tx <= x + R; tx++) {
    if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > R + 0.3) continue;
    const c = tileAt(g, tx, ty);
    if (c === "c") { g.flags.add(`rm:${fkey(g, tx, ty)}`); g.events.push("secret"); }
    if (c === "b" || c === "p") g.temp.add(`rm:${fkey(g, tx, ty)}`);
  }
  for (const e of g.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < R + (e.t === "boss" ? 0.9 : 0.2)) hitEnemy(g, e, 2, Math.sign(e.x - x), Math.sign(e.y - y), "bomb");
  if (Math.hypot(run.px - x, run.py - y) < R) hurtPlayer(g, 2, x, y);
}

function pickup(g, d) {
  const run = g.run;
  g.events.push("pickup");
  switch (d.t) {
    case "heart": run.hp = Math.min(run.maxHp, run.hp + 2); break;
    case "rubis": run.rubis = Math.min(999, run.rubis + 1); break;
    case "rubis5": run.rubis = Math.min(999, run.rubis + 5); break;
    case "bomb": run.bombs = Math.min(run.inv.carquois ? 20 : 10, run.bombs + 4); break;
    case "arrows": run.arrows = Math.min(run.inv.carquois ? 60 : 30, run.arrows + 5); break;
    case "container": g.flags.add(`cont:${d.boss}`); run.maxHp += 2; run.hp = run.maxHp; say(g, "Réceptacle de cœur : un cœur de plus !"); g.hold = 0.6; g.events.push("fanfare"); break;
    case "shard":
      g.flags.add(`shard:${d.boss}`);
      run.shards = Math.min(3, run.shards + 1);
      say(g, `Tu obtiens l'Éclat n° ${d.n} ! (${run.shards} / 3)`, 3);
      g.events.push("fanfare");
      g.hold = 1.2;
      g.exitTimer = 1.6;
      break;
  }
}

/* ================= Boss ================= */

function roomBounds(g) {
  const [rx, ry] = g.room.split(",").map(Number);
  return { x0: rx * RW + 1.5, y0: ry * RH + 1.5, x1: rx * RW + RW - 1.5, y1: ry * RH + RH - 1.5 };
}

function updateBoss(g, e, dt) {
  const run = g.run;
  const b = roomBounds(g);
  if (e.intro > 0) { e.intro -= dt; return; }
  const dx = run.px - e.x, dy = run.py - e.y, dist = Math.hypot(dx, dy) || 1;
  e.cd -= dt;
  if (e.stun > 0) e.stun -= dt;
  const touch = (rad, dmg) => { if (Math.abs(dx) < rad && Math.abs(dy) < rad) hurtPlayer(g, dmg, e.x, e.y); };
  const clampB = () => { e.x = Math.max(b.x0, Math.min(b.x1, e.x)); e.y = Math.max(b.y0, Math.min(b.y1, e.y)); };
  switch (e.boss) {
    case "d1": {   // Gardien de Mousse : erre, puis charge en ligne droite
      if (e.state === "charge") {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x <= b.x0 || e.x >= b.x1 || e.y <= b.y0 || e.y >= b.y1) { clampB(); e.state = "daze"; e.tm = 1.1; g.events.push("thud"); }
      } else if (e.state === "daze") { e.tm -= dt; if (e.tm <= 0) { e.state = null; e.cd = 1.4; } }
      else {
        e.x += (dx / dist) * 1.3 * dt; e.y += (dy / dist) * 1.3 * dt; clampB();
        if (e.cd <= 0) { e.state = "charge"; const sp = e.hp <= 5 ? 9 : 7; e.vx = (dx / dist) * sp; e.vy = (dy / dist) * sp; g.events.push("roar"); }
      }
      touch(1.1, 2);
      break;
    }
    case "d2": {   // Œil des Brumes : flotte, crache des bulles ; une flèche l'étourdit
      if (e.stun > 0) { e.y = Math.min(b.y1, e.y + dt * 0.6); }
      else {
        e.tp += dt;
        e.x = (b.x0 + b.x1) / 2 + Math.sin(e.tp * 0.9) * (b.x1 - b.x0) * 0.4;
        e.y = b.y0 + 1.5 + Math.sin(e.tp * 1.7) * 1.2;
        if (e.cd <= 0) {
          e.cd = e.hp <= 3 ? 1.6 : 2.4;
          const n = e.hp <= 3 ? 5 : 3, a0 = Math.atan2(dy, dx);
          for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.3; g.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 4.5, vy: Math.sin(a) * 4.5, t: "bubble", dmg: 1, life: 3.5, magic: true, fly: true }); }
          g.events.push("shoot");
        }
      }
      touch(1, 2);
      break;
    }
    case "d3": {   // Mâchoire de Roc : avance, ouvre la gueule (une bombe dedans l'étourdit), lance des rochers
      if (e.stun > 0) break;
      if (e.mouth > 0) { e.mouth -= dt; if (e.mouth <= 0) e.cd = 2.5; }
      else {
        e.x += (dx / dist) * 0.9 * dt; e.y += (dy / dist) * 0.9 * dt; clampB();
        if (e.cd <= 0) {
          e.mouth = 2.4; g.events.push("roar");
          for (let i = 0; i < (e.hp <= 3 ? 4 : 2); i++) { const tx = run.px + (Math.random() - 0.5) * 3, ty = run.py + (Math.random() - 0.5) * 3; g.shots.push({ x: tx, y: ty - 6, vx: 0, vy: 0, t: "rock", dmg: 2, life: 1.3, fall: 1.2, tx, ty, fly: true }); }
        }
      }
      touch(1.2, 2);
      break;
    }
    case "tour": { // L'Archonte : se téléporte, lance des orbes qu'on peut renvoyer à l'épée
      if (e.stun > 0) { touch(0.9, 1); break; }
      e.tp -= dt;
      if (e.tp <= 0) {
        e.tp = e.hp <= 5 ? 2.2 : 3;
        const spots = [[b.x0 + 2, b.y0 + 1], [b.x1 - 2, b.y0 + 1], [b.x0 + 2, b.y1 - 2], [b.x1 - 2, b.y1 - 2], [(b.x0 + b.x1) / 2, b.y0 + 1]];
        const [sx, sy] = spots[Math.floor(Math.random() * spots.length)];
        g.fx.push({ t: "warpfx", x: e.x, y: e.y, life: 0.4 });
        e.x = sx; e.y = sy; e.cd = 0.9;
        g.events.push("tp");
      }
      if (e.cd <= 0) {
        e.cd = 9;
        const n = e.hp <= 5 ? 3 : 1, a0 = Math.atan2(dy, dx);
        for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.35; g.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: "bolt", dmg: 2, life: 4, reflect: true, magic: true, fly: true, big: false }); }
        g.events.push("cast");
        if (e.hp <= 5 && g.enemies.filter((o) => o.t === "v" && !o.dead).length < 3) g.enemies.push({ t: "v", x: e.x, y: e.y + 1, hp: 1, cd: 0.5, dir: 2, kb: null, hit: 0, stun: 0, anim: 0 });
      }
      break;
    }
  }
}

/* ================= Suivi ================= */

export function progress(run) {
  return { found: run.got.length, total: LOCATIONS.length };
}
export function locStatus(run, loc) {
  const have = {};
  for (const [k, v] of Object.entries(run.inv)) if (v) have[k] = v;
  if (run.got.includes(loc.id)) return "done";
  return canReachLoc(have, loc) ? "open" : "locked";
}
export function spoiler(run) {
  const sp = sweep(run.items).spheres;
  return sp.map((s) => s.filter((id) => !id.startsWith("boss:") || true).map((id) => (id.startsWith("boss:") ? { loc: id, item: `Éclat (${BOSSES[id.slice(5)].name})` } : { loc: locById(id).name, item: ITEMS[run.items[id]].name })));
}

/* ================= Sauvegarde ================= */

export function freshLegend() { return { run: null, wins: 0, best: 0, runs: 0, seedsWon: [], last: null, sfx: true, mode: "random" }; }
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
function sanitizeRun(r) {
  if (!r || typeof r !== "object" || typeof r.seed !== "string" || !MAPS[r.map]) return null;
  const items = {};
  for (const l of LOCATIONS) { const it = r.items?.[l.id]; if (!ITEMS[it]) return null; items[l.id] = it; }
  const out = newRun(r.seed, r.mode === "classic" ? "classic" : "random");
  out.items = items;
  out.hints = Array.isArray(r.hints) ? r.hints.slice(0, SIGN_COUNT).map((h) => ({ item: ITEMS[h?.item] ? h.item : "arc", loc: LOCATIONS.some((l) => l.id === h?.loc) ? h.loc : null })) : out.hints;
  out.map = r.map;
  const m = MAPS[r.map];
  out.px = num(r.px, 0.5, m.W - 0.5, START.x); out.py = num(r.py, 0.5, m.H - 0.5, START.y);
  out.dir = num(r.dir, 0, 3, 2) | 0;
  out.maxHp = num(r.maxHp, 6, 40, 6) | 0; out.hp = num(r.hp, 1, out.maxHp, out.maxHp) | 0;
  out.frag = num(r.frag, 0, 8, 0) | 0;
  for (const k of Object.keys(out.inv)) out.inv[k] = num(r.inv?.[k], 0, k === "epee" ? 2 : 1, 0) | 0;
  out.flaconFull = !!r.flaconFull;
  out.rubis = num(r.rubis, 0, 999, 0) | 0; out.bombs = num(r.bombs, 0, 20, 0) | 0; out.arrows = num(r.arrows, 0, 60, 0) | 0;
  for (const d of ["d1", "d2", "d3", "tour"]) { if (r.keys?.[d]) out.keys[d] = num(r.keys[d], 0, 3, 0) | 0; if (r.bigkeys?.[d]) out.bigkeys[d] = true; }
  out.shards = num(r.shards, 0, 3, 0) | 0;
  out.sel = num(r.sel, 0, USE_ITEMS.length - 1, 0) | 0;
  out.flags = Array.isArray(r.flags) ? r.flags.filter((f) => typeof f === "string" && f.length < 60).slice(0, 600) : [];
  out.got = Array.isArray(r.got) ? r.got.filter((id) => LOCATIONS.some((l) => l.id === id)) : [];
  out.time = num(r.time, 0, 1e7, 0); out.deaths = num(r.deaths, 0, 1e6, 0) | 0;
  out.done = !!r.done;
  return out.done ? null : out;
}
export function sanitizeLegend(raw) {
  const s = freshLegend();
  if (!raw || typeof raw !== "object") return s;
  s.run = sanitizeRun(raw.run);
  s.wins = num(raw.wins, 0, 1e6, 0) | 0;
  s.best = num(raw.best, 0, 1e7, 0);
  s.runs = num(raw.runs, 0, 1e6, 0) | 0;
  s.seedsWon = Array.isArray(raw.seedsWon) ? raw.seedsWon.filter((x) => typeof x === "string").slice(-30) : [];
  s.last = raw.last && typeof raw.last === "object" && typeof raw.last.seed === "string" ? { seed: raw.last.seed.slice(0, 40), mode: raw.last.mode === "classic" ? "classic" : "random", time: num(raw.last.time, 0, 1e7, 0), items: raw.last.items && typeof raw.last.items === "object" ? raw.last.items : null } : null;
  s.sfx = raw.sfx !== false;
  s.mode = raw.mode === "classic" ? "classic" : "random";
  return s;
}
