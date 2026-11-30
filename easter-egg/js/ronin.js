// js/ronin.js — logique de « Ronin Néon » (action en vue de dessus façon Hotline Miami).
// Aucun accès à la page ici : ui-ronin.js dessine et envoie les commandes.
//
// Règles : un seul coup tue (le joueur comme les gardes). Le katana est toujours en main ; on peut ramasser
// l'arme d'un garde (pistolet, fusil à pompe, mitraillette), la vider, puis la lancer pour assommer.
// Un garde assommé s'achève au katana. Les tirs font du bruit et attirent les gardes ; le katana est silencieux.
// L'étage est fini quand tous les gardes sont tombés et qu'on rejoint la sortie (X).

export const TS = 32;                // taille d'une case en pixels
export const STEP = 1 / 120;         // pas fixe de la simulation

/* ---------- Cartes ----------
   #  mur          g  vitre (on voit et on tire à travers, elle se brise)
   .  sol          (espace) vide, hors du bâtiment
   @  départ       X  sortie
   k  garde au katana · p pistolet · f fusil à pompe · m mitraillette · c chien-robot · B garde du corps (boss)
   En majuscule (K, P, F, M, C) : le garde fait une ronde au lieu d'attendre.
   a  pistolet au sol · b fusil à pompe au sol · u mitraillette au sol */

export const LEVELS = [
  {
    name: "Love hotel de Jig-Jig Street",
    floor: ["#1a1024", "#21132d"], wall: "#ff2a6d",
    map: [
      "########################################",
      "#......#.........#..........#..........#",
      "#..@...#....k....#....p.....#.....c....#",
      "#......#.........#..........#..........#",
      "#......#####.#####g####.#####.....######",
      "#...........................a.........##",
      "#......#####.#####.######.............##",
      "#......#.........#......#.........#....#",
      "###.####....p....#..K...######.#########",
      "#......#.........#......#..............#",
      "#..X...#.........#......#.....f........#",
      "#......#####.#####......#..............#",
      "#......................................#",
      "########################################",
    ],
  },
  {
    name: "Entrepôt de Watson",
    floor: ["#141a1c", "#182226"], wall: "#00f0ff",
    map: [
      "##############################################",
      "#.....#.....................#................#",
      "#..@..#...##....##....##.........p.....c.....#",
      "#.....#...##....##....##....#................#",
      "#..X..#.............M.......####.#####g#######",
      "#.....#...##....##....##.......#.....#.......#",
      "##.####...##....##....##...p...#..c..#...f...#",
      "#.........................b....#.....#.......#",
      "#.....######g######.############.....#.......#",
      "#.....#...........#.........#........#...k...#",
      "#..c..#.....P.....#....u....#..m.....g.......#",
      "#.....#...........#.........#........#.......#",
      "#.................#.........##########.......#",
      "#.....#...........#..........................#",
      "##############################################",
    ],
  },
  {
    name: "Club Atlantis",
    floor: ["#0d1426", "#111a33"], wall: "#b026ff",
    map: [
      "################################################",
      "#.........#..........................#.........#",
      "#...@.....#....g.g.g.g.g.g.g.g.g.....#....k....#",
      "#.........#..........................#.........#",
      "#..X......#...p.......M........p.....g....p....#",
      "#.........#..........................#.........#",
      "####.######....g.g.g.g.g.g.g.g.g.....####.######",
      "#........................a.....................#",
      "#....c.....................................c...#",
      "######.#########.gggggg##########.##############",
      "#.........#.....................#..............#",
      "#....k....#.........f...........#......m.......#",
      "#.........#.....K.........K.....#..............#",
      "#.........g.....................g......b.......#",
      "#.........#.........p...........#..............#",
      "################################################",
    ],
  },
  {
    name: "Laboratoire Biotechnica",
    floor: ["#0e1a14", "#122219"], wall: "#5dffb0",
    map: [
      "##################################################",
      "#........#...........g...........#...............#",
      "#...@....#.....p.....g.....m.....#.......F.......#",
      "#........#...........g...........#...............#",
      "#..X.....####.########.######.####.......c.......#",
      "#..............................................f.#",
      "#........#######.###########.######.####g###.#####",
      "######.###.....#.....#.....#.....#.......#.......#",
      "#........#..k..#..u..#..p..#..k..#...M...#...p...#",
      "#..c.....#.....#.....#.....#.....#.......#.......#",
      "#........###.#####.#####.#####.###.......g.......#",
      "#.............................b..........#...c...#",
      "#..p.....###.##gggggg######..............#.......#",
      "#........#.......................m.......#.......#",
      "#........#.......F.........#.............#.......#",
      "##################################################",
    ],
  },
  {
    name: "Penthouse Kagemori",
    floor: ["#1c1608", "#241c0b"], wall: "#fcee0a",
    map: [
      "####################################################",
      "#.....#.........................#..................#",
      "#..@..#....p...........p........#........B.........#",
      "#.....#.........................#..................#",
      "#..X..#....g...g...g...g...g....#....m........m....#",
      "#.....#.............M...........#..................#",
      "##.####.........................####g####g####.#####",
      "#...........a...........................#..........#",
      "#.......#####.#########.########........#....k.....#",
      "#..c....#.........#.........#....c......#..........#",
      "#.......#....f....#....u....#...........g....p.....#",
      "#.......#.........#....K....#..f........#..........#",
      "#.......####.##########.#####...........####.#######",
      "#..p........................................b......#",
      "#.......gggggggg.............ggggggg.........k.....#",
      "#....................C.............................#",
      "####################################################",
    ],
  },
];

export const WEAPONS = {
  pistol:  { name: "Pistolet", ammo: 12, rate: 0.32, auto: false, pellets: 1, spread: 0.03, noise: 560 },
  shotgun: { name: "Fusil à pompe", ammo: 6, rate: 0.7, auto: false, pellets: 6, spread: 0.32, noise: 640 },
  smg:     { name: "Mitraillette", ammo: 30, rate: 0.085, auto: true, pellets: 1, spread: 0.12, noise: 600 },
};
const PICKUP = { a: "pistol", b: "shotgun", u: "smg" };
const ENEMY_WEAPON = { k: null, p: "pistol", f: "shotgun", m: "smg", c: null, b: "shotgun" };

const P_SPEED = 180;
const P_R = 10;
const E_R = 11;
const BULLET_SPEED = 950;
const MELEE_RANGE = 48;
const MELEE_ARC = 1.25;            // demi-angle en radians
const VIEW_RANGE = 540;
const VIEW_ARC = 1.25;
const COMBO_TIME = 2.6;

export const DIFFS = {
  normal: { name: "Normal", react: 0.42, aim: 0.07, mult: 1 },
  hard:   { name: "Brutal", react: 0.26, aim: 0.035, mult: 1.5 },
};

/* ---------- Grille ---------- */

export function parseLevel(idx) {
  const L = LEVELS[idx];
  const w = Math.max(...L.map.map((r) => r.length));
  const h = L.map.length;
  const tiles = new Uint8Array(w * h);   // 0 sol, 1 mur, 2 vitre, 3 vide
  let start = { x: 1, y: 1 };
  let exit = { x: 1, y: 1 };
  const enemies = [];
  const drops = [];
  for (let y = 0; y < h; y++) {
    const row = L.map[y].padEnd(w, "#");
    for (let x = 0; x < w; x++) {
      const c = row[x];
      const i = y * w + x;
      tiles[i] = c === "#" ? 1 : c === "g" ? 2 : c === " " ? 3 : 0;
      const cx = (x + 0.5) * TS;
      const cy = (y + 0.5) * TS;
      if (c === "@") start = { x: cx, y: cy };
      else if (c === "X") exit = { x: cx, y: cy };
      else if (PICKUP[c]) drops.push({ x: cx, y: cy, w: { id: PICKUP[c], ammo: WEAPONS[PICKUP[c]].ammo }, ang: (x * 7 + y * 3) % 6 });
      else if ("kpfmcKPFMCB".includes(c)) {
        const t = c.toLowerCase();
        enemies.push({ type: t, x: cx, y: cy, patrol: c !== t && c !== "B" });
      }
    }
  }
  return { w, h, tiles, start, exit, enemies, drops };
}

const solidAt = (lv, tx, ty) => tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h || lv.tiles[ty * lv.w + tx] !== 0;
const sightBlock = (lv, tx, ty) => tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h || lv.tiles[ty * lv.w + tx] === 1 || lv.tiles[ty * lv.w + tx] === 3;

function circleHits(lv, x, y, r) {
  const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS);
  const y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!solidAt(lv, tx, ty)) continue;
    const nx = Math.max(tx * TS, Math.min(x, (tx + 1) * TS));
    const ny = Math.max(ty * TS, Math.min(y, (ty + 1) * TS));
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}

function moveCircle(lv, o, dx, dy, r) {
  let hit = false;
  if (dx) { o.x += dx; if (circleHits(lv, o.x, o.y, r)) { o.x -= dx; hit = true; } }
  if (dy) { o.y += dy; if (circleHits(lv, o.x, o.y, r)) { o.y -= dy; hit = true; } }
  return hit;
}

// Ligne de vue : on avance par petits pas le long du segment (les cases font 32 px, des pas de 8 suffisent).
export function lineOfSight(lv, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 8);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (sightBlock(lv, Math.floor((ax + (bx - ax) * t) / TS), Math.floor((ay + (by - ay) * t) / TS))) return false;
  }
  return true;
}

// Plus court chemin en cases (parcours en largeur), renvoie la liste des cases à suivre.
function findPath(lv, sx, sy, gx, gy) {
  const W = lv.w;
  const start = Math.floor(sy / TS) * W + Math.floor(sx / TS);
  const goal = Math.floor(gy / TS) * W + Math.floor(gx / TS);
  if (start === goal) return [];
  const prev = new Int32Array(lv.w * lv.h).fill(-1);
  prev[start] = start;
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi];
    if (c === goal) break;
    const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (solidAt(lv, nx, ny)) continue;
      if (dx && dy && (solidAt(lv, cx + dx, cy) || solidAt(lv, cx, cy + dy))) continue; // pas de coin coupé
      const n = ny * W + nx;
      if (prev[n] !== -1) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push({ x: (c % W + 0.5) * TS, y: (((c / W) | 0) + 0.5) * TS });
  return path.reverse();
}

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/* ---------- Partie ---------- */

export function newRun(levelIdx, diff = "normal") {
  const lv = parseLevel(levelIdx);
  const enemies = lv.enemies.map((e, i) => ({
    id: i, type: e.type, x: e.x, y: e.y, r: e.type === "b" ? 14 : E_R,
    ang: ((i * 2.4) % (Math.PI * 2)) - Math.PI,
    state: e.patrol ? "patrol" : "idle",
    patrolAng: (i % 4) * (Math.PI / 2),
    hp: e.type === "b" ? 3 : 1,
    weapon: ENEMY_WEAPON[e.type] ? { id: ENEMY_WEAPON[e.type], ammo: 999 } : null,
    cool: 0, react: 0, wind: 0, stun: 0, path: null, pathT: 0, target: null, searchT: 0, dead: false, deadAng: 0, hurtT: 0,
  }));
  return {
    level: levelIdx, diff, lv, t: 0,
    p: { x: lv.start.x, y: lv.start.y, ang: 0, weapon: null, cool: 0, swing: 0, dead: false, killedBy: null, step: 0 },
    enemies, drops: lv.drops, bullets: [], thrown: [], decals: [], shells: [], fx: [],
    score: 0, combo: 0, comboT: 0, bestCombo: 0, kills: 0, shots: 0, cleared: false, done: false,
    tilesDirty: true, prevAttack: false, prevUse: false,
  };
}

export const remaining = (g) => g.enemies.filter((e) => !e.dead).length;

function addKill(g, e, how) {
  e.dead = true;
  e.deadAng = Math.atan2(e.y - g.p.y, e.x - g.p.x);
  g.kills++;
  g.combo = g.comboT > 0 ? g.combo + 1 : 1;
  g.comboT = COMBO_TIME;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  const base = e.type === "b" ? 1500 : how === "exec" ? 400 : how === "melee" ? 300 : how === "throw" ? 350 : 200;
  g.score += Math.round(base * g.combo * DIFFS[g.diff].mult);
  g.fx.push({ kind: "score", x: e.x, y: e.y, text: `+${Math.round(base * g.combo * DIFFS[g.diff].mult)}`, t: 0.9 });
  for (let i = 0; i < 3; i++) {
    g.decals.push({ x: e.x + Math.cos(e.deadAng) * (8 + i * 9), y: e.y + Math.sin(e.deadAng) * (8 + i * 9), r: 10 - i * 2 + ((g.kills * 7 + i) % 5), c: i & 1 });
  }
  if (g.decals.length > 400) g.decals.splice(0, g.decals.length - 400);
  if (e.weapon) {
    g.drops.push({ x: e.x, y: e.y, w: { id: e.weapon.id, ammo: Math.max(2, Math.round(WEAPONS[e.weapon.id].ammo * (0.4 + ((e.id * 37) % 60) / 100))) }, ang: e.deadAng });
    e.weapon = null;
  }
  if (!remaining(g)) g.cleared = true;
}

function killPlayer(g, by) {
  if (g.p.dead) return;
  g.p.dead = true;
  g.p.killedBy = by;
  g.decals.push({ x: g.p.x, y: g.p.y, r: 14, c: 0 });
}

function noise(g, x, y, radius) {
  for (const e of g.enemies) {
    if (e.dead || e.stun > 0 || e.state === "alert") continue;
    if (Math.hypot(e.x - x, e.y - y) < radius) {
      e.state = "search";
      e.target = { x, y };
      e.path = null;
      e.searchT = 0;
    }
  }
}

function fire(g, shooter, ang, weaponId, owner) {
  const W = WEAPONS[weaponId];
  for (let i = 0; i < W.pellets; i++) {
    const a = ang + (W.pellets > 1 ? (i / (W.pellets - 1) - 0.5) * W.spread * 2 : (Math.random() - 0.5) * W.spread);
    const sp = BULLET_SPEED * (W.pellets > 1 ? 0.85 + Math.random() * 0.2 : 1);
    g.bullets.push({ x: shooter.x + Math.cos(ang) * 14, y: shooter.y + Math.sin(ang) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, owner, life: W.pellets > 1 ? 0.32 : 1.2 });
  }
  g.fx.push({ kind: "flash", x: shooter.x + Math.cos(ang) * 18, y: shooter.y + Math.sin(ang) * 18, ang, t: 0.06 });
  g.shells.push({ x: shooter.x, y: shooter.y, vx: Math.cos(ang + 1.6) * 60, vy: Math.sin(ang + 1.6) * 60, t: 0.4 });
  if (g.shells.length > 120) g.shells.shift();
}

/* ---------- Mise à jour ----------
   input : { up, down, left, right, aimX, aimY (monde), attack (maintenu), use (maintenu) } */

export function update(g, input, dt) {
  const ev = [];
  g.t += dt;
  const p = g.p;
  if (g.comboT > 0) { g.comboT -= dt; if (g.comboT <= 0) g.combo = 0; }
  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter((f) => f.t > 0);
  for (const s of g.shells) { if (s.t > 0) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9; s.t -= dt; } }

  const attackPressed = input.attack && !g.prevAttack;
  const usePressed = input.use && !g.prevUse;
  g.prevAttack = input.attack;
  g.prevUse = input.use;

  /* --- joueur --- */
  if (!p.dead && !g.done) {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
    moveCircle(g.lv, p, mx * P_SPEED * dt, my * P_SPEED * dt, P_R);
    if (mx || my) p.step += dt;
    p.ang = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    p.cool = Math.max(0, p.cool - dt);
    p.swing = Math.max(0, p.swing - dt);

    // ramasser / lancer
    if (usePressed) {
      let near = null, nd = 30;
      for (const d of g.drops) { const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < nd) { nd = dd; near = d; } }
      if (near) {
        g.drops.splice(g.drops.indexOf(near), 1);
        if (p.weapon) g.drops.push({ x: p.x, y: p.y, w: p.weapon, ang: p.ang });
        p.weapon = near.w;
        ev.push("pickup");
      } else if (p.weapon) {
        g.thrown.push({ x: p.x, y: p.y, vx: Math.cos(p.ang) * 620, vy: Math.sin(p.ang) * 620, w: p.weapon, spin: 0, life: 0.7 });
        p.weapon = null;
        ev.push("throw");
      }
    }

    // attaquer
    if (p.weapon) {
      const W = WEAPONS[p.weapon.id];
      const wants = W.auto ? input.attack : attackPressed;
      if (wants && p.cool <= 0) {
        if (p.weapon.ammo > 0) {
          p.weapon.ammo--;
          p.cool = W.rate;
          g.shots++;
          fire(g, p, p.ang, p.weapon.id, "p");
          noise(g, p.x, p.y, W.noise);
          ev.push(p.weapon.id);
        } else if (attackPressed) { p.cool = 0.25; ev.push("empty"); }
      }
    } else if (attackPressed && p.cool <= 0) {
      p.cool = 0.3;
      p.swing = 0.18;
      ev.push("swing");
      let hit = false;
      for (const e of g.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > MELEE_RANGE + e.r) continue;
        const stunned = e.stun > 0;
        if (!stunned && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.ang)) > MELEE_ARC) continue;
        if (!lineOfSight(g.lv, p.x, p.y, e.x, e.y)) continue;
        if (e.type === "b" && !stunned) {
          e.hp--; e.hurtT = 0.2; hit = true;
          e.state = "alert"; e.react = 0;
          // le garde du corps recule sous le coup
          moveCircle(g.lv, e, Math.cos(p.ang) * 20, Math.sin(p.ang) * 20, e.r);
          if (e.hp <= 0) addKill(g, e, "melee"); else ev.push("clang");
          continue;
        }
        addKill(g, e, stunned ? "exec" : "melee");
        hit = true;
      }
      if (hit) ev.push("slash");
    }
    if (g.cleared && Math.hypot(p.x - g.lv.exit.x, p.y - g.lv.exit.y) < 22) { g.done = true; ev.push("done"); }
  }

  /* --- armes lancées --- */
  for (const t of g.thrown) {
    t.life -= dt;
    t.spin += dt * 25;
    const sx = t.vx * dt, sy = t.vy * dt;
    if (moveCircle(g.lv, t, sx, sy, 5)) { t.vx *= -0.3; t.vy *= -0.3; }
    t.vx *= 0.985; t.vy *= 0.985;
    for (const e of g.enemies) {
      if (e.dead || e.stun > 0 || t.life <= 0) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) < e.r + 6) {
        e.stun = e.type === "b" ? 0.9 : 1.8;
        e.state = "alert";
        e.wind = 0;
        if (e.weapon && e.type !== "b") {
          g.drops.push({ x: e.x + 12, y: e.y, w: { id: e.weapon.id, ammo: Math.round(WEAPONS[e.weapon.id].ammo / 2) }, ang: 0.5 });
          e.weapon = null;
          if (e.type !== "c") e.type = "k";
        }
        t.life = 0;
        ev.push("stun");
      }
    }
    if (t.life <= 0 || Math.hypot(t.vx, t.vy) < 40) g.drops.push({ x: t.x, y: t.y, w: t.w, ang: t.spin });
  }
  g.thrown = g.thrown.filter((t) => t.life > 0 && Math.hypot(t.vx, t.vy) >= 40);

  /* --- balles --- */
  for (const b of g.bullets) {
    const n = 3;
    for (let s = 0; s < n && b.life > 0; s++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
      const tile = tx < 0 || ty < 0 || tx >= g.lv.w || ty >= g.lv.h ? 1 : g.lv.tiles[ty * g.lv.w + tx];
      if (tile === 1 || tile === 3) { b.life = 0; g.fx.push({ kind: "spark", x: b.x, y: b.y, t: 0.12 }); break; }
      if (tile === 2) { g.lv.tiles[ty * g.lv.w + tx] = 0; g.tilesDirty = true; ev.push("glass"); g.fx.push({ kind: "glass", x: (tx + 0.5) * TS, y: (ty + 0.5) * TS, t: 0.5 }); }
      if (b.owner === "p") {
        for (const e of g.enemies) {
          if (e.dead || Math.hypot(e.x - b.x, e.y - b.y) > e.r + 2) continue;
          b.life = 0;
          if (e.type === "b") {
            e.hp -= 0.5; e.hurtT = 0.15; e.state = "alert";
            if (e.hp <= 0) addKill(g, e, "gun");
          } else addKill(g, e, "gun");
          ev.push("hit");
          break;
        }
      } else if (!p.dead && Math.hypot(p.x - b.x, p.y - b.y) < P_R + 2) {
        b.life = 0;
        killPlayer(g, "balle");
      }
    }
    b.life -= dt;
  }
  g.bullets = g.bullets.filter((b) => b.life > 0);

  /* --- gardes --- */
  const D = DIFFS[g.diff];
  for (const e of g.enemies) {
    if (e.dead) continue;
    e.cool = Math.max(0, e.cool - dt);
    e.hurtT = Math.max(0, e.hurtT - dt);
    if (e.stun > 0) { e.stun -= dt; continue; }
    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const toP = Math.atan2(dy, dx);
    const sees = !p.dead && dist < VIEW_RANGE && (dist < 70 || Math.abs(angDiff(toP, e.ang)) < VIEW_ARC) && lineOfSight(g.lv, e.x, e.y, p.x, p.y);
    if (sees) {
      if (e.state !== "alert") { e.state = "alert"; e.react = D.react * (e.type === "c" ? 0.5 : 1); ev.push("spot"); }
      e.target = { x: p.x, y: p.y };
    }
    const speed = e.type === "c" ? 205 : e.type === "b" ? 120 : e.state === "patrol" ? 70 : 150;
    const turn = (a, rate) => { e.ang += Math.max(-rate * dt, Math.min(rate * dt, angDiff(a, e.ang))); };
    const goTo = (tx, ty) => {
      e.pathT -= dt;
      if (!e.path || e.pathT <= 0) { e.path = findPath(g.lv, e.x, e.y, tx, ty) || []; e.pathT = 0.35; }
      const nxt = e.path[0];
      if (!nxt) {
        const d = Math.hypot(tx - e.x, ty - e.y);
        if (d < 4) return true;
        moveCircle(g.lv, e, ((tx - e.x) / d) * speed * dt, ((ty - e.y) / d) * speed * dt, e.r);
        turn(Math.atan2(ty - e.y, tx - e.x), 8);
        return d < 6;
      }
      const d = Math.hypot(nxt.x - e.x, nxt.y - e.y);
      if (d < 6) { e.path.shift(); return false; }
      moveCircle(g.lv, e, ((nxt.x - e.x) / d) * speed * dt, ((nxt.y - e.y) / d) * speed * dt, e.r);
      turn(Math.atan2(nxt.y - e.y, nxt.x - e.x), 8);
      return false;
    };

    if (e.state === "patrol") {
      const vx = Math.cos(e.patrolAng), vy = Math.sin(e.patrolAng);
      if (moveCircle(g.lv, e, vx * speed * dt, vy * speed * dt, e.r)) e.patrolAng += Math.PI / 2;
      turn(e.patrolAng, 5);
    } else if (e.state === "search") {
      if (e.target && goTo(e.target.x, e.target.y)) { e.searchT += dt; e.ang += dt * 2.2; if (e.searchT > 3) { e.state = "idle"; e.target = null; } }
    } else if (e.state === "alert") {
      if (e.react > 0) { e.react -= dt; turn(toP, 10); continue; }
      if (e.weapon) {
        // tireur : vise et tire s'il voit le joueur, sinon va voir où il l'a perdu de vue
        if (sees) {
          turn(toP, 7);
          if (dist > 120 && e.type !== "b") e.path = null;
          if (e.type === "b" && dist > 90) goTo(p.x, p.y);
          if (e.cool <= 0 && Math.abs(angDiff(toP, e.ang)) < 0.2) {
            const W = WEAPONS[e.weapon.id];
            fire(g, e, e.ang + (Math.random() - 0.5) * D.aim * 2, e.weapon.id, "e");
            e.cool = W.auto ? (Math.random() < 0.2 ? 0.7 : W.rate * 1.6) : W.rate * 2.6 + Math.random() * 0.3;
            noise(g, e.x, e.y, 300);
            ev.push("enemyShot");
          }
        } else if (e.target) {
          if (goTo(e.target.x, e.target.y)) { e.state = "search"; e.searchT = 0; }
        }
      } else {
        // corps à corps : fonce, arme son coup quand il est assez près
        const reach = e.type === "c" ? 26 : 34;
        if (e.wind > 0) {
          e.wind -= dt;
          if (e.wind <= 0) {
            if (!p.dead && dist < reach + P_R + 8 && Math.abs(angDiff(toP, e.ang)) < 1.2) killPlayer(g, e.type === "c" ? "chien" : "lame");
            e.cool = 0.6;
            ev.push("enemySwing");
          }
        } else if (sees && dist < reach + P_R && e.cool <= 0) {
          e.wind = e.type === "c" ? 0.16 : 0.26;
          turn(toP, 20);
        } else if (e.target) {
          if (goTo(sees ? p.x : e.target.x, sees ? p.y : e.target.y) && !sees) { e.state = "search"; e.searchT = 0; }
        }
      }
    }
  }

  // les gardes ne se marchent pas dessus
  for (let i = 0; i < g.enemies.length; i++) for (let j = i + 1; j < g.enemies.length; j++) {
    const a = g.enemies[i], b = g.enemies[j];
    if (a.dead || b.dead) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (d > 0 && d < m) {
      const push = (m - d) / 2;
      moveCircle(g.lv, a, (-dx / d) * push, (-dy / d) * push, a.r);
      moveCircle(g.lv, b, (dx / d) * push, (dy / d) * push, b.r);
    }
  }

  if (p.dead && !g.deadSent) { g.deadSent = true; ev.push("death"); }
  return ev;
}

/* ---------- Note de fin d'étage ---------- */

export function finalScore(g) {
  const par = 25 + g.enemies.length * 6;
  const timeBonus = Math.max(0, Math.round((par - g.t) * 40));
  return { timeBonus, total: g.score + timeBonus };
}

export function grade(g, total) {
  const ref = g.enemies.length * 420 * DIFFS[g.diff].mult;
  const r = total / ref;
  return r >= 1.6 ? "S" : r >= 1.15 ? "A" : r >= 0.8 ? "B" : r >= 0.5 ? "C" : "D";
}

/* ---------- Sauvegarde ---------- */

export function freshRonin() { return { unlocked: 1, best: {}, grades: {}, deaths: 0, kills: 0, finished: 0, sfx: true }; }
export function sanitizeRonin(raw) {
  const s = freshRonin();
  if (!raw || typeof raw !== "object") return s;
  s.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(Number(raw.unlocked) || 1)));
  for (const k of ["deaths", "kills", "finished"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  s.sfx = raw.sfx !== false;
  for (let i = 0; i < LEVELS.length; i++) {
    const b = Number(raw.best?.[i]);
    if (b > 0) s.best[i] = Math.floor(b);
    const gr = raw.grades?.[i];
    if (typeof gr === "string" && /^[SABCD]$/.test(gr)) s.grades[i] = gr;
  }
  return s;
}
