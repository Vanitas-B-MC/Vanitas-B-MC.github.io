// js/circuit.js — logique de « Coupe-Circuit » (infiltration en vue de dessus façon Intravenous).
// Aucun accès à la page ici : ui-circuit.js dessine et envoie les commandes. Les missions sont dans circuit-data.js.
//
// Ce qui compte :
// - La lumière : chaque case a un niveau d'éclairage (lampes alimentées par un disjoncteur). Dans le noir, un garde
//   ne te voit qu'à bout portant ; sous une lampe, de très loin. On peut tirer dans les lampes ou couper le courant,
//   mais un garde ira remettre le disjoncteur, et les gardes sortent leur lampe torche quand le courant saute.
// - Le bruit : courir, tirer (même avec le silencieux), briser une vitre ou lancer une bouteille attire les gardes.
// - Les gardes : un garde qui te voit remplit sa jauge (« ? » puis « ! »). Alerté, il tire, crie et prévient la radio
//   au bout de 3 s : c'est l'alarme. Un ouvrier désarmé court prévenir le garde le plus proche. Un corps découvert
//   déclenche aussi l'alarme : traîne-les dans l'ombre.
// - Les armes : les chargeurs sont gérés un par un ; recharger range le chargeur entamé et prend le plus plein.

import { LEVELS, WEAPONS, GEAR, BUDGET, DIFFS } from "./circuit-data.js";

export { LEVELS, WEAPONS, GEAR, BUDGET, DIFFS };

export const TS = 32;
export const STEP = 1 / 120;

export const T = { FLOOR: 0, WALL: 1, GLASS: 2, VOID: 3, VENT: 4, DOOR: 5, OPEN: 6, LOCKED: 7 };
const { FLOOR, WALL, GLASS, VOID, VENT, DOOR, OPEN, LOCKED } = T;

const P_R = 10;
const E_R = 11;
const WALK = 105;
const RUN = 185;
const CRAWL = 62;
const LAMP_R = 5.6 * TS;
export const TORCH_R = 250;
export const TORCH_ARC = 0.42;
export const VIEW_ARC = 1.0;
const BULLET = 900;

const ENEMY_STATS = {
  p: { hp: 100, gun: "pistol" },
  r: { hp: 150, gun: "rifle" },
  u: { hp: 60, gun: null },
  t: { hp: 90, gun: "pistol" },
};
const ENEMY_GUN = {
  pistol: { dmg: 20, rate: 0.62, noise: 600 },
  rifle: { dmg: 14, rate: 0.11, noise: 650, burst: 4 },
};

const CONSCIOUS = new Set(["idle", "patrol", "sus", "search", "return", "alert", "fix", "flee", "cower"]);
export const isDown = (e) => e.state === "ko" || e.state === "dead";
const awake = (e) => CONSCIOUS.has(e.state);

/* ---------- Carte ---------- */

export function parseLevel(idx) {
  const L = LEVELS[idx];
  const w = Math.max(...L.map.map((r) => r.length));
  const h = L.map.length;
  const tiles = new Uint8Array(w * h);
  const lv = { w, h, tiles, start: { x: TS, y: TS }, exit: { x: TS, y: TS }, lamps: [], breakers: [], cams: [], items: [], enemies: [], terminal: null };
  const center = (x) => (x + 0.5) * TS;
  for (let y = 0; y < h; y++) {
    const row = L.map[y].padEnd(w, "#");
    for (let x = 0; x < w; x++) {
      const c = row[x];
      tiles[y * w + x] = c === "#" ? WALL : c === "g" ? GLASS : c === " " ? VOID : c === "v" ? VENT : c === "D" ? DOOR : c === "L" ? LOCKED : FLOOR;
      const cx = center(x), cy = center(y);
      if (c === "@") lv.start = { x: cx, y: cy };
      else if (c === "X") lv.exit = { x: cx, y: cy };
      else if (c === "*") lv.lamps.push({ x: cx, y: cy, tx: x, ty: y, c: 0, broken: false });
      else if (c === "=") lv.breakers.push({ x: cx, y: cy, tx: x, ty: y, on: true });
      else if ("ohm$".includes(c)) lv.items.push({ x: cx, y: cy, kind: c });
      else if (c === "H") lv.terminal = { x: cx, y: cy, done: false };
      else if (c === "c") lv.cams.push({ x: cx, y: cy, base: 0, ang: 0, c: 0, broken: false, meter: 0, cool: 0, phase: x * 0.7 + y });
      else if ("pPrRuUT".includes(c)) {
        const t = c === "T" ? "t" : c.toLowerCase();
        lv.enemies.push({ type: t, x: cx, y: cy, patrol: c !== t && c !== "T" });
      }
    }
  }
  // Chaque lampe et chaque caméra dépend du disjoncteur le plus proche.
  const nearest = (o) => {
    let best = 0, bd = Infinity;
    lv.breakers.forEach((b, i) => { const d = Math.hypot(b.x - o.x, b.y - o.y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  for (const l of lv.lamps) l.c = nearest(l);
  for (const cam of lv.cams) {
    cam.c = nearest(cam);
    cam.base = longestRay(lv, cam.x, cam.y, 16);
    cam.ang = cam.base;
  }
  return lv;
}

// Direction la plus dégagée depuis un point (n directions testées).
function longestRay(lv, x, y, n) {
  let best = 0, bl = -1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI;
    let len = 0;
    while (len < 12 * TS && !sightBlock(lv, Math.floor((x + Math.cos(a) * len) / TS), Math.floor((y + Math.sin(a) * len) / TS))) len += 8;
    if (len > bl) { bl = len; best = a; }
  }
  return best;
}

const tileAt = (lv, tx, ty) => (tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h ? WALL : lv.tiles[ty * lv.w + tx]);
export const tileAtPx = (lv, x, y) => tileAt(lv, Math.floor(x / TS), Math.floor(y / TS));
export function sightBlock(lv, tx, ty) {
  const t = tileAt(lv, tx, ty);
  return t === WALL || t === VOID || t === VENT || t === DOOR || t === LOCKED;
}
const solidPlayer = (t) => t === WALL || t === GLASS || t === VOID || t === DOOR || t === LOCKED;
const solidGuard = (t) => t !== FLOOR && t !== OPEN;
const pathGuard = (t) => t === FLOOR || t === OPEN || t === DOOR || t === LOCKED;
const solidShot = (t) => t === WALL || t === VOID || t === VENT || t === DOOR || t === LOCKED;

function circleHits(lv, x, y, r, solid) {
  const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS);
  const y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!solid(tileAt(lv, tx, ty))) continue;
    const nx = Math.max(tx * TS, Math.min(x, (tx + 1) * TS));
    const ny = Math.max(ty * TS, Math.min(y, (ty + 1) * TS));
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}

function moveCircle(lv, o, dx, dy, r, solid) {
  let hit = false;
  if (dx) { o.x += dx; if (circleHits(lv, o.x, o.y, r, solid)) { o.x -= dx; hit = true; } }
  if (dy) { o.y += dy; if (circleHits(lv, o.x, o.y, r, solid)) { o.y -= dy; hit = true; } }
  return hit;
}

// Ligne de vue (murs, portes fermées, conduits). Les vitres laissent passer le regard et la lumière.
export function lineOfSight(lv, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 8);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (sightBlock(lv, Math.floor((ax + (bx - ax) * t) / TS), Math.floor((ay + (by - ay) * t) / TS))) return false;
  }
  return true;
}

function findPath(lv, sx, sy, gx, gy) {
  const W = lv.w;
  const start = Math.floor(sy / TS) * W + Math.floor(sx / TS);
  const goal = Math.floor(gy / TS) * W + Math.floor(gx / TS);
  if (start === goal) return [];
  if (!pathGuard(lv.tiles[goal])) return null;
  const prev = new Int32Array(lv.w * lv.h).fill(-1);
  prev[start] = start;
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi];
    if (c === goal) break;
    const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!pathGuard(tileAt(lv, nx, ny))) continue;
      if (dx && dy && (solidGuard(tileAt(lv, cx + dx, cy)) || solidGuard(tileAt(lv, cx, cy + dy)))) continue;
      const n = ny * W + nx;
      if (prev[n] !== -1) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push({ x: (c % W + 0.5) * TS, y: (((c / W) | 0) + 0.5) * TS, i: c });
  return path.reverse();
}

export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/* ---------- Lumière ---------- */

export function computeLight(g) {
  const lv = g.lv;
  const L = g.light;
  L.fill(LEVELS[g.level].ambient);
  const R = Math.ceil(LAMP_R / TS);
  for (const lamp of lv.lamps) {
    if (lamp.broken || !lv.breakers[lamp.c]?.on) continue;
    for (let ty = lamp.ty - R; ty <= lamp.ty + R; ty++) for (let tx = lamp.tx - R; tx <= lamp.tx + R; tx++) {
      if (tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h) continue;
      const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
      const d = Math.hypot(cx - lamp.x, cy - lamp.y);
      if (d > LAMP_R) continue;
      if (!lineOfSight(lv, lamp.x, lamp.y, cx, cy)) continue;
      const v = Math.min(1, (1 - d / LAMP_R) * 1.25);
      const i = ty * lv.w + tx;
      if (v > L[i]) L[i] = v;
    }
  }
  g.lightDirty = false;
}

export const lightAt = (g, x, y) => {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (tx < 0 || ty < 0 || tx >= g.lv.w || ty >= g.lv.h) return 0;
  return g.light[ty * g.lv.w + tx];
};

// Éclairage du joueur : lampes, lampes torches braquées sur lui, éclair du tir.
function playerLight(g) {
  const p = g.p;
  if (p.inVent) return 0;
  let v = lightAt(g, p.x, p.y);
  if (p.flashT > 0) v = Math.max(v, 0.9);
  for (const e of g.enemies) {
    if (!e.torch) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d > TORCH_R || Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.ang)) > TORCH_ARC) continue;
    if (!lineOfSight(g.lv, e.x, e.y, p.x, p.y)) continue;
    v = Math.max(v, 0.95 - 0.45 * (d / TORCH_R));
  }
  return Math.min(1, v);
}

/* ---------- Partie ---------- */

export const freshGear = () => ({ mag: 1, bottle: 1, medkit: 0, picks: 0, soles: 0, taser: 0 });
export const gearCost = (gear) => GEAR.reduce((s, it) => s + (gear[it.id] || 0) * it.cost, 0);

export function newRun(levelIdx, diff = "normal", gear = freshGear()) {
  const lv = parseLevel(levelIdx);
  const enemies = lv.enemies.map((e, i) => {
    const st = ENEMY_STATS[e.type];
    const ang = longestRay(lv, e.x, e.y, 4);
    return {
      id: i, type: e.type, x: e.x, y: e.y, r: e.type === "r" ? 12 : E_R, ang,
      home: { x: e.x, y: e.y, ang }, patrol: e.patrol, pdir: ang, pauseT: 0,
      state: e.patrol ? "patrol" : "idle", hp: st.hp, gun: st.gun,
      meter: 0, target: null, path: null, pathT: 0, cool: 0, react: 0, burst: 0, lookT: 0, alertT: 0,
      torch: false, looted: !st.gun, found: false, fixing: -1, step: 0, hurtT: 0,
    };
  });
  const guns = { pistol: { inMag: WEAPONS.pistol.mag, spare: Array.from({ length: 1 + (gear.mag || 0) }, () => WEAPONS.pistol.mag) } };
  if (gear.taser) guns.taser = { inMag: 1, spare: [1] };
  const g = {
    level: levelIdx, diff, gear: { ...gear }, lv, t: 0,
    light: new Float32Array(lv.w * lv.h), lightDirty: true,
    p: {
      x: lv.start.x, y: lv.start.y, ang: 0, hp: 100, slot: "pistol", guns,
      bottles: 1 + (gear.bottle || 0), medkits: 1 + (gear.medkit || 0),
      cool: 0, reloadT: 0, healT: 0, flashT: 0, hurtT: 0, act: null, choke: null, drag: null,
      step: 0, stepT: 0, inVent: false, running: false, dead: false, light: 0,
    },
    enemies, bullets: [], thrown: [], fx: [], decals: [],
    obj: { hack: lv.terminal ? false : null, target: enemies.some((e) => e.type === "t") ? false : null },
    alarm: false, alarmT: 0, alarmEver: false, seen: false, lastKnown: null,
    kills: 0, kos: 0, intel: 0, shots: 0, done: false, prompt: null,
    prev: {},
  };
  computeLight(g);
  return g;
}

export const objectivesDone = (g) => g.obj.hack !== false && g.obj.target !== false;

function say(g, x, y, text, color = "#fcee0a") { g.fx.push({ kind: "text", x, y, text, color, t: 1.2 }); }

function noise(g, x, y, r, src = null) {
  g.fx.push({ kind: "ring", x, y, r, t: 0.45 });
  for (const e of g.enemies) {
    if (e === src || !awake(e) || e.state === "alert" || e.state === "flee" || e.state === "cower") continue;
    const d = Math.hypot(e.x - x, e.y - y);
    const reach = lineOfSight(g.lv, e.x, e.y, x, y) ? r : r * 0.6;
    if (d > reach) continue;
    if (e.type === "u" && r >= 400) { e.state = "cower"; continue; }
    if (e.state === "fix" && r < 400) continue;
    if (r < 400 && e.state === "patrol") e.pauseT = 0;
    e.state = e.state === "search" ? "search" : "sus";
    e.target = { x, y };
    e.path = null;
    e.lookT = 0;
    e.meter = Math.max(e.meter, 0.25);
  }
}

function raiseAlarm(g, x, y, why) {
  g.lastKnown = { x, y };
  if (!g.alarm) say(g, g.p.x, g.p.y - 30, `ALARME : ${why}`, "#ff2a6d");
  g.alarm = true;
  g.alarmEver = true;
  g.alarmT = 45;
  g.events.push("alarm");
  for (const e of g.enemies) {
    if (!awake(e) || e.state === "alert") continue;
    if (!e.gun) { if (e.state !== "flee") e.state = "cower"; continue; }
    if (e.state === "fix") continue;
    e.state = "search";
    e.target = { x: x + (Math.random() - 0.5) * 80, y: y + (Math.random() - 0.5) * 80 };
    e.path = null;
    e.lookT = 0;
  }
}

function becomeAlert(g, e, x, y) {
  g.seen = true;
  g.lastKnown = { x, y };
  if (!e.gun) {
    if (e.state !== "flee" && e.state !== "cower") { e.state = "flee"; e.path = null; say(g, e.x, e.y - 20, "!", "#ff2a6d"); g.events.push("spot"); }
    return;
  }
  if (e.state !== "alert") {
    e.state = "alert";
    e.react = DIFFS[g.diff].react;
    e.alertT = 0;
    e.path = null;
    g.events.push("spot");
    // Il crie : les gardes proches viennent voir.
    for (const o of g.enemies) {
      if (o === e || !awake(o) || o.state === "alert" || !o.gun) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d < 160 || (d < 300 && lineOfSight(g.lv, o.x, o.y, e.x, e.y))) {
        o.state = "search"; o.target = { x, y }; o.path = null; o.lookT = 0; o.meter = Math.max(o.meter, 0.5);
      }
    }
  }
  e.target = { x, y };
  e.meter = 1;
}

function knockDown(g, e, dead) {
  e.state = dead ? "dead" : "ko";
  e.torch = false;
  e.meter = 0;
  e.path = null;
  if (dead) {
    g.kills++;
    const a = Math.atan2(e.y - g.p.y, e.x - g.p.x);
    for (let i = 0; i < 3; i++) g.decals.push({ x: e.x + Math.cos(a) * (6 + i * 8), y: e.y + Math.sin(a) * (6 + i * 8), r: 9 - i * 2 });
  } else g.kos++;
  if (e.type === "t") { g.obj.target = true; say(g, e.x, e.y - 24, dead ? "Cible éliminée" : "Cible neutralisée", "#5dffb0"); g.events.push("objective"); }
}

function fire(g, sx, sy, ang, owner, dmg, spread, taser = false) {
  const a = ang + (Math.random() - 0.5) * spread * 2;
  g.bullets.push({ x: sx + Math.cos(ang) * 14, y: sy + Math.sin(ang) * 14, vx: Math.cos(a) * (taser ? 520 : BULLET), vy: Math.sin(a) * (taser ? 520 : BULLET), owner, dmg, taser, life: taser ? 0.5 : 1.1 });
  g.fx.push({ kind: "flash", x: sx + Math.cos(ang) * 18, y: sy + Math.sin(ang) * 18, t: 0.06, taser });
}

/* ---------- Interactions ---------- */

function nearDoor(g, maxD, kinds) {
  const p = g.p, lv = g.lv;
  const tx0 = Math.floor(p.x / TS), ty0 = Math.floor(p.y / TS);
  let best = null, bd = maxD;
  for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) {
    if (!kinds.includes(tileAt(lv, tx, ty))) continue;
    const d = Math.hypot((tx + 0.5) * TS - p.x, (ty + 0.5) * TS - p.y);
    if (d < bd) { bd = d; best = { tx, ty }; }
  }
  return best;
}

function interactTarget(g) {
  const p = g.p, lv = g.lv;
  if (p.drag) return { kind: "drop", text: "Lâcher le corps" };
  if (lv.terminal && !lv.terminal.done && Math.hypot(lv.terminal.x - p.x, lv.terminal.y - p.y) < 40) return { kind: "hack", text: "Pirater le terminal (maintenir)", need: 3 };
  for (let i = 0; i < lv.breakers.length; i++) {
    const b = lv.breakers[i];
    if (Math.hypot(b.x - p.x, b.y - p.y) < 36) return { kind: "breaker", i, text: b.on ? "Couper le disjoncteur" : "Rétablir le courant" };
  }
  const body = g.enemies.find((e) => isDown(e) && Math.hypot(e.x - p.x, e.y - p.y) < 30);
  if (body) return body.looted ? { kind: "drag", e: body, text: "Traîner le corps" } : { kind: "loot", e: body, text: "Fouiller (munitions)" };
  const lock = nearDoor(g, 44, [LOCKED]);
  if (lock) return { kind: "pick", ...lock, text: "Crocheter la serrure (maintenir)", need: g.gear.picks ? 1.2 : 2.4 };
  const door = nearDoor(g, 44, [DOOR, OPEN]);
  if (door) return { kind: "door", ...door, text: tileAt(lv, door.tx, door.ty) === DOOR ? "Ouvrir la porte" : "Fermer la porte" };
  return null;
}

const sameTarget = (a, b) => a && b && a.kind === b.kind && a.tx === b.tx && a.ty === b.ty && a.i === b.i && a.e === b.e;

function occupied(g, tx, ty) {
  const inTile = (o) => Math.floor(o.x / TS) === tx && Math.floor(o.y / TS) === ty;
  return inTile(g.p) || g.enemies.some((e) => inTile(e));
}

/* ---------- Mise à jour ----------
   input : { up, down, left, right, run, aimX, aimY, fire (maintenu), reload, use (maintenu), choke, knife, throw, heal,
             slot1, slot2, slot3 } — les touches « appuyées » sont détectées ici (front montant). */

export function update(g, input, dt) {
  const ev = [];
  g.events = ev;
  g.t += dt;
  const p = g.p, lv = g.lv, D = DIFFS[g.diff];
  const pressed = (k) => input[k] && !g.prev[k];
  const was = { ...input };

  if (g.lightDirty) computeLight(g);
  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter((f) => f.t > 0);
  if (g.alarm) { g.alarmT -= dt; if (g.alarmT <= 0) { g.alarm = false; ev.push("calm"); } }

  /* --- joueur --- */
  g.prompt = null;
  if (!p.dead && !g.done) {
    p.cool = Math.max(0, p.cool - dt);
    p.flashT = Math.max(0, p.flashT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.ang = Math.atan2(input.aimY - p.y, input.aimX - p.x);

    if (p.choke) {
      const e = p.choke.e;
      p.choke.t += dt;
      e.x += (p.x + Math.cos(p.ang) * 16 - e.x) * Math.min(1, dt * 10);
      e.y += (p.y + Math.sin(p.ang) * 16 - e.y) * Math.min(1, dt * 10);
      if (p.choke.t >= p.choke.need) { knockDown(g, e, false); e.looted = !e.gun; p.choke = null; ev.push("ko"); }
    } else {
      p.inVent = tileAtPx(lv, p.x, p.y) === VENT;
      p.running = !!input.run && !p.inVent && !p.drag && p.healT <= 0;
      let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
      const speed = p.inVent ? CRAWL : p.drag ? 68 : p.healT > 0 ? WALK * 0.5 : p.running ? RUN : WALK;
      moveCircle(lv, p, mx * speed * dt, my * speed * dt, P_R, solidPlayer);
      const moving = !!(mx || my);
      if (moving) {
        p.step += dt;
        if (p.running) {
          p.stepT -= dt;
          if (p.stepT <= 0) { p.stepT = 0.3; noise(g, p.x, p.y, g.gear.soles ? 85 : 170); }
        }
      }

      // objets ramassés en passant dessus
      for (const it of lv.items) {
        if (it.taken || Math.hypot(it.x - p.x, it.y - p.y) > 22) continue;
        it.taken = true;
        if (it.kind === "o") { p.bottles = Math.min(5, p.bottles + 1); say(g, it.x, it.y - 16, "+1 bouteille"); }
        else if (it.kind === "h") { p.medkits = Math.min(4, p.medkits + 1); say(g, it.x, it.y - 16, "+1 kit de soin"); }
        else if (it.kind === "m") { p.guns.pistol.spare.push(WEAPONS.pistol.mag); say(g, it.x, it.y - 16, "+1 chargeur"); }
        else if (it.kind === "$") { g.intel++; say(g, it.x, it.y - 16, "Renseignements +500", "#5dffb0"); }
        ev.push("pickup");
      }

      // E : interaction (appui ou maintien)
      const tgt = interactTarget(g);
      g.prompt = tgt ? { text: tgt.text, progress: 0 } : null;
      if (tgt && (tgt.kind === "hack" || tgt.kind === "pick")) {
        if (input.use) {
          if (!sameTarget(p.act, tgt)) p.act = { ...tgt, t: 0 };
          p.act.t += dt;
          g.prompt.progress = p.act.t / tgt.need;
          if (p.act.t >= tgt.need) {
            if (tgt.kind === "hack") { lv.terminal.done = true; g.obj.hack = true; say(g, lv.terminal.x, lv.terminal.y - 24, "Données copiées", "#5dffb0"); ev.push("objective"); }
            else { lv.tiles[tgt.ty * lv.w + tgt.tx] = DOOR; g.lightDirty = true; ev.push("unlock"); }
            p.act = null;
          }
        } else p.act = null;
      } else {
        p.act = null;
        if (tgt && pressed("use")) {
          if (tgt.kind === "breaker") {
            const b = lv.breakers[tgt.i];
            b.on = !b.on;
            g.lightDirty = true;
            ev.push("breaker");
            if (!b.on) powerCut(g, tgt.i);
          } else if (tgt.kind === "door") {
            const i = tgt.ty * lv.w + tgt.tx;
            if (lv.tiles[i] === DOOR) { lv.tiles[i] = OPEN; ev.push("door"); }
            else if (!occupied(g, tgt.tx, tgt.ty)) { lv.tiles[i] = DOOR; ev.push("door"); }
            g.lightDirty = true;
          } else if (tgt.kind === "loot") loot(g, tgt.e, ev);
          else if (tgt.kind === "drag") { p.drag = tgt.e; ev.push("pickup"); }
          else if (tgt.kind === "drop") p.drag = null;
        }
      }

      // corps traîné
      if (p.drag) {
        const b = p.drag;
        const tx = p.x - Math.cos(p.ang) * 22, ty = p.y - Math.sin(p.ang) * 22;
        moveCircle(lv, b, (tx - b.x) * Math.min(1, dt * 8), (ty - b.y) * Math.min(1, dt * 8), 8, solidGuard);
        if (Math.hypot(b.x - p.x, b.y - p.y) > 54 || p.inVent) p.drag = null;
      }

      // armes
      if (pressed("slot1") && p.slot !== "pistol") { p.slot = "pistol"; p.reloadT = 0; ev.push("switch"); }
      if (pressed("slot2") && p.guns.rifle && p.slot !== "rifle") { p.slot = "rifle"; p.reloadT = 0; ev.push("switch"); }
      if (pressed("slot3") && p.guns.taser && p.slot !== "taser") { p.slot = "taser"; p.reloadT = 0; ev.push("switch"); }
      const gun = p.guns[p.slot];
      const W = WEAPONS[p.slot];
      if (p.reloadT > 0) {
        p.reloadT -= dt;
        if (p.reloadT <= 0) {
          let bi = 0;
          gun.spare.forEach((n, i) => { if (n > gun.spare[bi]) bi = i; });
          const fresh = gun.spare.splice(bi, 1)[0];
          if (gun.inMag > 0) gun.spare.push(gun.inMag);
          gun.inMag = fresh;
          ev.push("reloaded");
        }
      } else if (pressed("reload") && gun.spare.length && gun.inMag < W.mag) { p.reloadT = W.reload; ev.push("reload"); }
      const wantFire = W.auto ? input.fire : pressed("fire");
      if (wantFire && p.cool <= 0 && p.reloadT <= 0 && !p.inVent) {
        if (gun.inMag > 0) {
          gun.inMag--;
          p.cool = W.rate;
          g.shots++;
          fire(g, p.x, p.y, p.ang, "p", W.dmg, W.spread, p.slot === "taser");
          if (p.slot !== "taser") p.flashT = 0.08;
          noise(g, p.x, p.y, W.noise);
          ev.push(p.slot === "pistol" ? "shotSilenced" : p.slot === "rifle" ? "rifle" : "zap");
          if (p.slot === "taser" && gun.inMag === 0 && !gun.spare.length) { delete p.guns.taser; p.slot = "pistol"; }
        } else if (pressed("fire")) { p.cool = 0.25; ev.push("empty"); }
      }

      // bouteille
      if (pressed("throw") && p.bottles > 0 && !p.inVent) {
        p.bottles--;
        const d = Math.min(300, Math.hypot(input.aimX - p.x, input.aimY - p.y));
        g.thrown.push({ x: p.x, y: p.y, vx: Math.cos(p.ang) * 520, vy: Math.sin(p.ang) * 520, left: d, spin: 0 });
        ev.push("throw");
      }

      // soin
      if (p.healT > 0) { p.healT -= dt; if (p.healT <= 0) { p.hp = Math.min(100, p.hp + 45); p.medkits--; ev.push("healed"); } }
      else if (pressed("heal") && p.medkits > 0 && p.hp < 100) { p.healT = 1.5; ev.push("heal"); }

      // corps à corps : étranglement (F) ou couteau (V), par derrière ou sur un garde qui ne t'a pas repéré
      if ((pressed("choke") || pressed("knife")) && !p.inVent) {
        let best = null, bd = 40;
        for (const e of g.enemies) {
          if (!awake(e)) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
          if (d > bd || Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.ang)) > 1.3) continue;
          best = e; bd = d;
        }
        if (best) {
          const behind = Math.abs(angDiff(Math.atan2(p.y - best.y, p.x - best.x), best.ang)) > 1.9;
          if (best.state === "alert" && !behind) { say(g, best.x, best.y - 24, "Il te fait face !", "#ff2a6d"); ev.push("denied"); }
          else if (pressed("knife")) {
            knockDown(g, best, true);
            p.drag = null;
            noise(g, p.x, p.y, 50, best);
            ev.push("knife");
          } else {
            best.state = "choked";
            best.torch = false;
            p.drag = null;
            p.choke = { e: best, t: 0, need: g.diff === "hard" ? 1.6 : 1.2 };
            noise(g, p.x, p.y, 70, best);
            ev.push("choke");
          }
        }
      }
    }

    if (objectivesDone(g) && Math.hypot(p.x - lv.exit.x, p.y - lv.exit.y) < 22) { g.done = true; ev.push("done"); }
  }
  p.light = playerLight(g);
  g.prev = was;

  /* --- bouteilles --- */
  for (const t of g.thrown) {
    const step = Math.hypot(t.vx, t.vy) * dt;
    t.spin += dt * 20;
    t.left -= step;
    const nx = t.x + t.vx * dt, ny = t.y + t.vy * dt;
    const tile = tileAtPx(lv, nx, ny);
    if (tile === WALL || tile === VOID || tile === DOOR || tile === LOCKED || tile === GLASS || tile === VENT || t.left <= 0) {
      t.done = true;
      g.fx.push({ kind: "shatter", x: t.x, y: t.y, t: 0.5 });
      noise(g, t.x, t.y, 290);
      ev.push("bottle");
    } else { t.x = nx; t.y = ny; }
  }
  g.thrown = g.thrown.filter((t) => !t.done);

  /* --- balles --- */
  for (const b of g.bullets) {
    const n = 4;
    for (let s = 0; s < n && b.life > 0; s++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
      const tile = tileAt(lv, tx, ty);
      if (tile === LOCKED && b.owner === "p" && !b.taser) {
        lv.tiles[ty * lv.w + tx] = DOOR;
        b.life = 0;
        noise(g, b.x, b.y, 220);
        g.fx.push({ kind: "spark", x: b.x, y: b.y, t: 0.2 });
        say(g, (tx + 0.5) * TS, ty * TS, "Serrure brisée");
        ev.push("lock");
        break;
      }
      if (solidShot(tile)) { b.life = 0; g.fx.push({ kind: "spark", x: b.x, y: b.y, t: 0.12 }); break; }
      if (tile === GLASS && !b.taser) {
        lv.tiles[ty * lv.w + tx] = FLOOR;
        g.tilesDirty = true;
        noise(g, b.x, b.y, 300);
        g.fx.push({ kind: "glass", x: (tx + 0.5) * TS, y: (ty + 0.5) * TS, t: 0.5 });
        ev.push("glass");
      }
      if (b.owner === "p") {
        if (!b.taser) {
          const lamp = lv.lamps.find((l) => !l.broken && Math.hypot(l.x - b.x, l.y - b.y) < 9);
          if (lamp) {
            lamp.broken = true; g.lightDirty = true; b.life = 0;
            noise(g, lamp.x, lamp.y, 160);
            g.fx.push({ kind: "glass", x: lamp.x, y: lamp.y, t: 0.5 });
            ev.push("lamp");
            break;
          }
          const cam = lv.cams.find((c) => !c.broken && Math.hypot(c.x - b.x, c.y - b.y) < 10);
          if (cam) {
            cam.broken = true; b.life = 0;
            noise(g, cam.x, cam.y, 150);
            g.fx.push({ kind: "spark", x: cam.x, y: cam.y, t: 0.4 });
            ev.push("lamp");
            break;
          }
        }
        for (const e of g.enemies) {
          if (!awake(e) && e.state !== "choked") continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) > e.r + 2) continue;
          b.life = 0;
          if (b.taser) { knockDown(g, e, false); ev.push("zap"); break; }
          e.hp -= b.dmg;
          e.hurtT = 0.15;
          if (e.hp <= 0) { knockDown(g, e, true); ev.push("kill"); }
          else { becomeAlert(g, e, p.x, p.y); ev.push("hit"); }
          break;
        }
      } else if (!p.dead && !p.inVent && Math.hypot(p.x - b.x, p.y - b.y) < P_R + 2) {
        b.life = 0;
        p.hp -= b.dmg * D.dmg;
        p.hurtT = 0.25;
        p.healT = 0;
        ev.push("hurt");
        if (p.choke) { const e = p.choke.e; p.choke = null; e.state = "alert"; e.react = 0.3; }
        if (p.hp <= 0) { p.hp = 0; p.dead = true; ev.push("death"); }
      }
    }
    b.life -= dt;
  }
  g.bullets = g.bullets.filter((b) => b.life > 0);

  /* --- caméras --- */
  for (const cam of lv.cams) {
    cam.on = !cam.broken && lv.breakers[cam.c]?.on;
    if (!cam.on) { cam.meter = 0; continue; }
    cam.ang = cam.base + Math.sin(g.t * 0.55 + cam.phase) * 0.9;
    cam.cool = Math.max(0, cam.cool - dt);
    const d = Math.hypot(p.x - cam.x, p.y - cam.y);
    const sees = !p.dead && !g.done && d < 60 + 440 * p.light && Math.abs(angDiff(Math.atan2(p.y - cam.y, p.x - cam.x), cam.ang)) < 0.45
      && lineOfSight(lv, cam.x, cam.y, p.x, p.y);
    if (sees) {
      cam.meter += dt * D.detect * (0.8 + 2.6 * p.light);
      if (cam.meter >= 1 && cam.cool <= 0) { cam.meter = 0; cam.cool = 6; g.seen = true; raiseAlarm(g, p.x, p.y, "caméra"); }
    } else cam.meter = Math.max(0, cam.meter - dt * 0.4);
    cam.meter = Math.min(1, cam.meter);
  }

  /* --- gardes et ouvriers --- */
  for (const e of g.enemies) updateEnemy(g, e, dt, ev);

  // ils ne se marchent pas dessus
  for (let i = 0; i < g.enemies.length; i++) for (let j = i + 1; j < g.enemies.length; j++) {
    const a = g.enemies[i], b = g.enemies[j];
    if (!awake(a) || !awake(b)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (d > 0 && d < m) {
      const push = (m - d) / 2;
      moveCircle(lv, a, (-dx / d) * push, (-dy / d) * push, a.r, solidGuard);
      moveCircle(lv, b, (dx / d) * push, (dy / d) * push, b.r, solidGuard);
    }
  }
  return ev;
}

function loot(g, e, ev) {
  const p = g.p;
  e.looted = true;
  if (e.gun === "rifle") {
    if (!p.guns.rifle) { p.guns.rifle = { inMag: WEAPONS.rifle.mag, spare: [] }; say(g, e.x, e.y - 20, "Fusil d'assaut récupéré (touche 2)", "#5dffb0"); }
    else { p.guns.rifle.spare.push(10 + ((e.id * 7) % 21)); say(g, e.x, e.y - 20, "+1 chargeur de fusil"); }
  } else if (e.gun === "pistol") {
    const n = 4 + ((e.id * 5) % 9);
    p.guns.pistol.spare.push(n);
    say(g, e.x, e.y - 20, `+1 chargeur (${n} balles)`);
  }
  ev.push("pickup");
}

// Coupure de courant : les gardes plongés dans le noir s'inquiètent, le plus proche va remettre le disjoncteur.
function powerCut(g, bi) {
  const b = g.lv.breakers[bi];
  computeLight(g);
  let fixer = null, fd = Infinity;
  for (const e of g.enemies) {
    if (!awake(e) || !e.gun || e.state === "alert") continue;
    const d = Math.hypot(e.x - b.x, e.y - b.y);
    if (d < fd && findPath(g.lv, e.x, e.y, b.x, b.y)) { fd = d; fixer = e; }
    if (lightAt(g, e.x, e.y) < 0.25 && e.state !== "search") { e.state = "sus"; e.target = { x: e.x, y: e.y }; e.lookT = 0; e.path = null; }
  }
  if (fixer && !g.enemies.some((e) => e.state === "fix" && e.fixing === bi)) {
    fixer.state = "fix";
    fixer.fixing = bi;
    fixer.fixT = 0;
    fixer.path = null;
    say(g, fixer.x, fixer.y - 22, "?", "#fcee0a");
  }
}

function updateEnemy(g, e, dt, ev) {
  const p = g.p, lv = g.lv, D = DIFFS[g.diff];
  e.cool = Math.max(0, e.cool - dt);
  e.hurtT = Math.max(0, e.hurtT - dt);
  if (!awake(e)) { e.torch = false; return; }

  const dark = lightAt(g, e.x, e.y) < 0.32;
  e.torch = !!e.gun && dark && (g.alarm || lv.breakers.some((b) => !b.on) || ["sus", "search", "alert", "fix", "return"].includes(e.state));

  const speedOf = () => (e.state === "alert" || e.state === "flee" ? 150 : e.state === "search" ? 120 : e.state === "patrol" ? 62 : 80);
  const turn = (a, rate) => { e.ang += Math.max(-rate * dt, Math.min(rate * dt, angDiff(a, e.ang))); };
  const goTo = (tx, ty) => {
    const speed = speedOf();
    e.pathT -= dt;
    if (!e.path || e.pathT <= 0) { e.path = findPath(lv, e.x, e.y, tx, ty) || []; e.pathT = 0.4; }
    const nxt = e.path[0];
    if (!nxt) {
      const d = Math.hypot(tx - e.x, ty - e.y);
      if (d < 5) return true;
      moveCircle(lv, e, ((tx - e.x) / d) * speed * dt, ((ty - e.y) / d) * speed * dt, e.r, solidGuard);
      turn(Math.atan2(ty - e.y, tx - e.x), 8);
      return d < 8;
    }
    // porte sur le chemin : le garde l'ouvre (les gardes ont les clés)
    const tile = lv.tiles[nxt.i];
    if ((tile === DOOR || tile === LOCKED) && Math.hypot(nxt.x - e.x, nxt.y - e.y) < 46) { lv.tiles[nxt.i] = OPEN; g.lightDirty = true; ev.push("door"); }
    const d = Math.hypot(nxt.x - e.x, nxt.y - e.y);
    if (d < 6) { e.path.shift(); return false; }
    if (moveCircle(lv, e, ((nxt.x - e.x) / d) * speed * dt, ((nxt.y - e.y) / d) * speed * dt, e.r, solidGuard)) e.pathT = Math.min(e.pathT, 0.1);
    turn(Math.atan2(nxt.y - e.y, nxt.x - e.x), 8);
    e.step += dt;
    return false;
  };
  const backHome = () => { e.state = "return"; e.path = null; e.meter = Math.min(e.meter, 0.2); };

  /* perception du joueur */
  const dx = p.x - e.x, dy = p.y - e.y;
  const dist = Math.hypot(dx, dy);
  const toP = Math.atan2(dy, dx);
  let sees = false;
  if (!p.dead && !g.done && !p.inVent) {
    if (e.state === "alert") sees = dist < 120 + 430 * Math.max(p.light, 0.3) && lineOfSight(lv, e.x, e.y, p.x, p.y);
    else {
      const arc = e.state === "search" || e.state === "sus" ? 1.3 : VIEW_ARC;
      const range = 60 + 480 * p.light;
      sees = dist < range && (dist < 34 || Math.abs(angDiff(toP, e.ang)) < arc) && lineOfSight(lv, e.x, e.y, p.x, p.y);
    }
  }
  if (e.state !== "alert" && e.state !== "flee" && e.state !== "cower") {
    if (sees) {
      const close = 1 + Math.max(0, (220 - dist) / 220);
      e.meter += dt * D.detect * (0.55 + 2.4 * p.light) * close * (g.alarm ? 1.5 : 1) * (p.running ? 1.25 : 1) * (e.state === "sus" || e.state === "search" ? 1.4 : 1);
      if (e.meter >= 1) { becomeAlert(g, e, p.x, p.y); return; }
      if (e.meter > 0.3 && (e.state === "idle" || e.state === "patrol" || e.state === "return")) {
        e.state = "sus"; e.lookT = 0; e.path = null;
      }
      if (e.meter > 0.3) e.target = { x: p.x, y: p.y };
    } else e.meter = Math.max(0, e.meter - dt * 0.3);
  }

  /* découverte des corps */
  if (["idle", "patrol", "sus", "search", "return", "fix"].includes(e.state)) {
    for (const b of g.enemies) {
      if (!isDown(b) || b.found || b === p.drag) continue;
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d > 60 + 380 * lightAt(g, b.x, b.y) || Math.abs(angDiff(Math.atan2(b.y - e.y, b.x - e.x), e.ang)) > 1.2) continue;
      if (!lineOfSight(lv, e.x, e.y, b.x, b.y)) continue;
      b.found = true;
      say(g, e.x, e.y - 24, "Un corps !", "#ff2a6d");
      if (!e.gun) { e.state = "flee"; e.path = null; g.lastKnown = { x: b.x, y: b.y }; return; }
      raiseAlarm(g, b.x, b.y, "corps découvert");
      e.state = "search"; e.target = { x: b.x, y: b.y }; e.path = null; e.lookT = 0;
      return;
    }
  }

  switch (e.state) {
    case "idle":
      turn(e.home.ang, 3);
      break;
    case "patrol": {
      if (e.pauseT > 0) { e.pauseT -= dt; turn(e.pdir, 4); break; }
      const vx = Math.cos(e.pdir), vy = Math.sin(e.pdir);
      // une ronde fait demi-tour devant une porte fermée (elle reste dans sa zone)
      if (moveCircle(lv, e, vx * 62 * dt, vy * 62 * dt, e.r, solidGuard)) { e.pdir += Math.PI; e.pauseT = 1.4; }
      else e.step += dt;
      turn(e.pdir, 5);
      break;
    }
    case "sus":
    case "search": {
      if (!e.target) { backHome(); break; }
      if (goTo(e.target.x, e.target.y)) {
        e.lookT += dt;
        e.ang += dt * (Math.sin(e.lookT * 1.7) > 0 ? 2 : -2);
        if (e.lookT > (e.state === "search" ? 5 : 3.5)) {
          if (g.alarm && e.state === "search") {
            const base = g.lastKnown || e.target;
            for (let k = 0; k < 10; k++) {
              const tx = base.x + (Math.random() - 0.5) * 12 * TS, ty = base.y + (Math.random() - 0.5) * 8 * TS;
              if (tileAtPx(lv, tx, ty) === FLOOR) { e.target = { x: Math.floor(tx / TS + 0) * TS + TS / 2, y: Math.floor(ty / TS) * TS + TS / 2 }; break; }
            }
            e.lookT = 0; e.path = null;
          } else backHome();
        }
      }
      break;
    }
    case "return":
      if (goTo(e.home.x, e.home.y)) { e.state = e.patrol ? "patrol" : "idle"; e.pdir = e.home.ang; e.meter = 0; }
      break;
    case "fix": {
      const b = lv.breakers[e.fixing];
      if (!b || b.on) { backHome(); break; }
      if (Math.hypot(b.x - e.x, b.y - e.y) < 30 || goTo(b.x, b.y)) {
        e.fixT += dt;
        turn(Math.atan2(b.y - e.y, b.x - e.x), 6);
        if (e.fixT > 1.5) { b.on = true; g.lightDirty = true; ev.push("breaker"); backHome(); }
      }
      break;
    }
    case "flee": {
      // va prévenir le garde armé le plus proche
      let best = null, bd = Infinity;
      for (const o of g.enemies) {
        if (!o.gun || !awake(o)) continue;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) { raiseAlarm(g, g.lastKnown?.x ?? e.x, g.lastKnown?.y ?? e.y, "un témoin"); e.state = "cower"; break; }
      if (bd < 70 && lineOfSight(lv, e.x, e.y, best.x, best.y)) {
        say(g, e.x, e.y - 22, "Au secours !", "#ff2a6d");
        const lk = g.lastKnown || { x: e.x, y: e.y };
        raiseAlarm(g, lk.x, lk.y, "un témoin");
        best.state = "search"; best.target = { ...lk }; best.path = null;
        e.state = "cower";
        break;
      }
      goTo(best.x, best.y);
      break;
    }
    case "cower":
      break;
    case "alert": {
      e.alertT += dt;
      if (e.alertT > 3 && !g.alarm) raiseAlarm(g, p.x, p.y, "appel radio");
      if (sees) {
        g.lastKnown = { x: p.x, y: p.y };
        e.target = { x: p.x, y: p.y };
        turn(toP, 7);
        if (e.react > 0) { e.react -= dt; break; }
        if (dist > 300) goTo(p.x, p.y);
        const G = ENEMY_GUN[e.gun];
        if (e.cool <= 0 && Math.abs(angDiff(toP, e.ang)) < 0.25) {
          fire(g, e.x, e.y, e.ang, "e", G.dmg, D.aim);
          noise(g, e.x, e.y, G.noise, e);
          ev.push(e.gun === "rifle" ? "enemyRifle" : "enemyShot");
          if (G.burst) { e.burst = (e.burst || 0) + 1; e.cool = e.burst >= G.burst ? 0.9 + Math.random() * 0.4 : G.rate; if (e.burst >= G.burst) e.burst = 0; }
          else e.cool = G.rate + Math.random() * 0.3;
        }
      } else if (e.target) {
        if (goTo(e.target.x, e.target.y)) { e.state = "search"; e.lookT = 0; e.react = 0; }
      } else e.state = "search";
      break;
    }
  }
}

/* ---------- Bilan ---------- */

export function finalScore(g) {
  const L = LEVELS[g.level];
  const ghost = !g.seen && !g.alarmEver;
  const silent = !g.alarmEver;
  const clean = g.kills === 0;
  const parts = [
    ["Mission accomplie", 2000],
    ghost ? ["Fantôme : jamais repéré", 2500] : null,
    silent ? ["Aucune alarme", 1200] : null,
    clean ? ["Aucun mort", 1200] : null,
    g.intel ? [`Renseignements ×${g.intel}`, g.intel * 500] : null,
    [`Temps (${Math.round(g.t)} s)`, Math.max(0, Math.round((L.par - g.t) * 12))],
  ].filter(Boolean);
  const mult = DIFFS[g.diff].mult;
  const total = Math.round(parts.reduce((s, [, v]) => s + v, 0) * mult);
  const grade = ghost && clean ? "S" : silent && (clean || ghost) ? "A" : silent || clean ? "B" : "C";
  const title = { S: "Fantôme", A: "Ombre", B: "Professionnel", C: "Boucher" }[grade];
  return { parts, total, grade, title, ghost, silent, clean, mult };
}

/* ---------- Sauvegarde ---------- */

export function freshCircuit() {
  return { unlocked: 1, best: {}, grades: {}, ghosts: {}, gear: freshGear(), diff: "normal", deaths: 0, kills: 0, kos: 0, finished: 0, sfx: true };
}

export function sanitizeCircuit(raw) {
  const s = freshCircuit();
  if (!raw || typeof raw !== "object") return s;
  s.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(Number(raw.unlocked) || 1)));
  for (const k of ["deaths", "kills", "kos", "finished"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  s.sfx = raw.sfx !== false;
  s.diff = raw.diff === "hard" ? "hard" : "normal";
  for (let i = 0; i < LEVELS.length; i++) {
    const b = Number(raw.best?.[i]);
    if (b > 0) s.best[i] = Math.floor(b);
    const gr = raw.grades?.[i];
    if (typeof gr === "string" && /^[SABC]$/.test(gr)) s.grades[i] = gr;
    if (raw.ghosts?.[i]) s.ghosts[i] = true;
  }
  if (raw.gear && typeof raw.gear === "object") {
    const gear = {};
    for (const it of GEAR) gear[it.id] = Math.max(0, Math.min(it.max, Math.floor(Number(raw.gear[it.id]) || 0)));
    if (gearCost(gear) <= BUDGET.normal) s.gear = gear;
  }
  return s;
}
