// js/climb.js — « Ascension » : moteur du platformer façon Celeste. Logique pure (aucun accès au DOM).
//
// Une salle = une grille de 40 × 23 tuiles de 8 px (320 × 184 px). Le joueur fait 8 × 11 px.
// Les constantes reprennent celles de Celeste (vitesses en px/s) : course 90, saut 105 avec hauteur variable,
// dash 240 pendant 0,15 s dans 8 directions (une fois en l'air, rechargé au sol), escalade avec endurance (110),
// saut mural, marge pour sauter juste après le bord (0,1 s) et saut mémorisé si on appuie un poil trop tôt (0,08 s).
// update() avance d'un pas fixe de 1/60 s. La salle se quitte par un bord ouvert ; tomber en bas = mort.

export const TILE = 8;
export const COLS = 40;
export const ROWS = 23;
export const W = COLS * TILE;
export const H = ROWS * TILE;
export const DT = 1 / 60;
const PW = 8;
const PH = 11;

const C = {
  maxRun: 90, runAccel: 1000, runReduce: 400, airMult: 0.65,
  gravity: 900, halfGravThreshold: 40, maxFall: 160, fastMaxFall: 240, wallSlideMax: 40,
  jumpSpeed: -105, jumpHBoost: 40, varJumpTime: 0.2, coyote: 0.1, buffer: 0.08,
  wallJumpH: 130, wallJumpForceTime: 0.16, wallCheck: 3,
  climbUp: -45, climbDown: 80, stamina: 110, climbUpCost: 45.45, climbStillCost: 10, climbJumpCost: 27.5, tired: 20,
  dashSpeed: 240, endDashSpeed: 160, dashTime: 0.15, dashCooldown: 0.2, dashRefillCooldown: 0.1,
  springSpeed: -185, crystalRespawn: 2.5, crumbleShake: 0.45, crumbleRespawn: 2
};
export const CONST = C;

/* ---------- Salle ---------- */

// Une salle est donnée sous forme de lignes de texte (voir climb-levels.js) :
//   #  bloc      ^ v < >  pics (vers le haut, le bas, la gauche, la droite)
//   S  ressort   D  cristal (recharge le dash)   C  bloc friable   B  fraise   X  drapeau (fin du chapitre)
//   P  départ    .  vide
export function parseRoom(lines) {
  const grid = [];
  const objs = { spawn: { x: 16, y: 16 }, springs: [], crystals: [], crumbles: [], berries: [], flags: [], spikes: [] };
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    const line = lines[y] || "";
    for (let x = 0; x < COLS; x++) {
      const ch = line[x] || ".";
      const px = x * TILE;
      const py = y * TILE;
      row.push(ch === "#" ? 1 : 0);
      if (ch === "P") objs.spawn = { x: px, y: py + TILE - PH };
      else if (ch === "S") objs.springs.push({ x: px, y: py + 5, w: 8, h: 3 });
      else if (ch === "D") objs.crystals.push({ x: px + 1, y: py + 1, w: 6, h: 6, t: 0 });
      else if (ch === "C") objs.crumbles.push({ tx: x, ty: y, state: "solid", t: 0 });
      else if (ch === "B") objs.berries.push({ x: px + 1, y: py + 1, w: 6, h: 6, id: `${x},${y}`, got: false });
      else if (ch === "X") objs.flags.push({ x: px, y: py - 8, w: 8, h: 16 });
      else if (ch === "^") objs.spikes.push({ x: px, y: py + 5, w: 8, h: 3, dir: "up" });
      else if (ch === "v") objs.spikes.push({ x: px, y: py, w: 8, h: 3, dir: "down" });
      else if (ch === ">") objs.spikes.push({ x: px, y: py, w: 3, h: 8, dir: "right" });
      else if (ch === "<") objs.spikes.push({ x: px + 5, y: py, w: 3, h: 8, dir: "left" });
    }
    grid.push(row);
  }
  for (const c of objs.crumbles) grid[c.ty][c.tx] = 2;
  return { grid, ...objs };
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function solidAt(room, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return false;     // bords ouverts : on sort de la salle
  const v = room.grid[ty][tx];
  return v === 1 || v === 2;
}
function collides(room, x, y, w = PW, h = PH) {
  for (let yy = Math.floor(y); yy < y + h; yy += 4) for (let xx = Math.floor(x); xx < x + w; xx += 4) if (solidAt(room, xx, yy)) return true;
  for (let xx = Math.floor(x); xx < x + w; xx += 4) if (solidAt(room, xx, y + h - 0.01)) return true;
  for (let yy = Math.floor(y); yy < y + h; yy += 4) if (solidAt(room, x + w - 0.01, yy)) return true;
  return solidAt(room, x + w - 0.01, y + h - 0.01);
}

/* ---------- Joueur ---------- */

export function newPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, vx: 0, vy: 0, state: "normal", facing: 1, dashes: 1, maxDashes: 1,
    stamina: C.stamina, onGround: false, coyote: 0, buffer: 0, varJump: 0, varJumpSpeed: 0, forceX: 0, forceTimer: 0,
    dashTimer: 0, dashCooldown: 0, dashRefill: 0, dashDir: { x: 1, y: 0 }, dead: false, lastJump: false, lastDash: false
  };
}

const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));

function onGround(room, p) { return collides(room, p.x, p.y + 1); }
function wallDir(room, p, dir, dist = C.wallCheck) {
  for (let d = 1; d <= dist; d++) if (collides(room, p.x + dir * d, p.y)) return true;
  return false;
}

function moveX(room, p, amount, ev) {
  let move = amount;
  const sign = Math.sign(move);
  while (move !== 0) {
    const step = Math.abs(move) >= 1 ? sign : move;
    if (collides(room, p.x + step, p.y)) {
      // correction de coin en dash horizontal : on glisse au-dessus d'un petit rebord (3 px au plus)
      let slid = false;
      if (p.state === "dash" && p.dashDir.y === 0) {
        for (let k = 1; k <= 3; k++) if (!collides(room, p.x + step, p.y - k)) { p.y -= k; slid = true; break; }
      }
      if (!slid) {
        p.vx = 0;
        if (ev) ev.push("wall");
        return true;
      }
    }
    p.x += step;
    move -= step;
  }
  return false;
}

function moveY(room, p, amount) {
  let move = amount;
  const sign = Math.sign(move);
  while (move !== 0) {
    const step = Math.abs(move) >= 1 ? sign : move;
    if (collides(room, p.x, p.y + step)) {
      // correction de coin en montant : on se décale de 1 à 4 px si ça passe
      if (sign < 0) {
        let fixed = false;
        for (let k = 1; k <= 4 && !fixed; k++) {
          for (const dir of [1, -1]) {
            if (!collides(room, p.x + dir * k, p.y + step)) { p.x += dir * k; fixed = true; break; }
          }
        }
        if (fixed) continue;
      }
      if (sign > 0 && p.state === "dash" && p.dashDir.y > 0) { p.vy = 0; }
      p.vy = 0;
      p.varJump = 0;
      return true;
    }
    p.y += step;
    move -= step;
  }
  return false;
}

function jump(p, dirX) {
  p.vy = C.jumpSpeed;
  p.vx += dirX * C.jumpHBoost;
  p.varJump = C.varJumpTime;
  p.varJumpSpeed = p.vy;
  p.coyote = 0;
  p.buffer = 0;
}
function wallJump(p, dir) {
  p.vx = dir * C.wallJumpH;
  p.vy = C.jumpSpeed;
  p.varJump = C.varJumpTime;
  p.varJumpSpeed = p.vy;
  p.forceX = dir;
  p.forceTimer = C.wallJumpForceTime;
  p.facing = dir;
  p.buffer = 0;
  p.state = "normal";
}

/* ---------- Partie ---------- */

// opts : { assist: { infiniteDash, invincible, infiniteStamina } }
export function enterRoom(game, idx) {
  game.roomIdx = idx;
  game.room = parseRoom(game.rooms[idx].map);
  game.p = newPlayer(game.room.spawn);
  game.roomTime = 0;
  game.events = ["room"];
}

export function newGame(rooms, opts = {}) {
  const g = { rooms, roomIdx: 0, room: null, p: null, time: 0, deaths: 0, berries: [], done: false, assist: opts.assist || {}, events: [] };
  enterRoom(g, opts.start || 0);
  return g;
}

export function respawn(g) {
  const keepBerries = g.room.berries.map((b) => b.got);
  g.room = parseRoom(g.rooms[g.roomIdx].map);
  g.room.berries.forEach((b, i) => { b.got = keepBerries[i]; });
  g.p = newPlayer(g.room.spawn);
}

// input : { x: -1|0|1, y: -1|0|1, jump: bool (maintenu), dash: bool (maintenu), grab: bool }
export function update(g, input) {
  const ev = [];
  g.events = ev;
  if (g.done) return ev;
  const p = g.p;
  const room = g.room;
  const dt = DT;
  g.time += dt;
  g.roomTime += dt;
  const jumpPressed = input.jump && !p.lastJump;
  const dashPressed = input.dash && !p.lastDash;
  p.lastJump = input.jump;
  p.lastDash = input.dash;
  const dirX = input.x;
  const dirY = input.y;

  // minuteries
  if (jumpPressed) p.buffer = C.buffer; else p.buffer = Math.max(0, p.buffer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.dashRefill = Math.max(0, p.dashRefill - dt);
  if (p.forceTimer > 0) { p.forceTimer -= dt; if (p.forceTimer <= 0) p.forceX = 0; }

  p.onGround = onGround(room, p) && p.vy >= 0;
  if (p.onGround) {
    p.coyote = C.coyote;
    if (p.state !== "climb") p.stamina = C.stamina;
    if (p.dashRefill <= 0 && p.state !== "dash" && p.dashes < p.maxDashes) { p.dashes = p.maxDashes; ev.push("refill"); }
  } else p.coyote = Math.max(0, p.coyote - dt);
  if (g.assist.infiniteDash && p.state !== "dash") p.dashes = Math.max(p.dashes, 1);
  if (g.assist.infiniteStamina) p.stamina = C.stamina;
  if (dirX) p.facing = dirX;

  // ----- dash -----
  if (dashPressed && p.dashes > 0 && p.dashCooldown <= 0 && p.state !== "dash") {
    let dx = dirX;
    let dy = dirY;
    if (!dx && !dy) dx = p.facing;
    const l = Math.hypot(dx, dy);
    p.dashDir = { x: dx / l, y: dy / l };
    p.vx = p.dashDir.x * C.dashSpeed;
    p.vy = p.dashDir.y * C.dashSpeed;
    p.state = "dash";
    p.dashTimer = C.dashTime;
    p.dashCooldown = C.dashCooldown;
    p.dashRefill = C.dashRefillCooldown;
    p.dashes--;
    p.varJump = 0;
    ev.push("dash");
  }

  if (p.state === "dash") {
    p.dashTimer -= dt;
    // saut pendant un dash au sol (« super ») : on garde l'élan
    if (p.buffer > 0 && p.coyote > 0 && p.dashDir.y >= 0) {
      p.state = "normal";
      const sx = Math.sign(p.vx) || p.facing;
      jump(p, 0);
      p.vx = sx * 260;
      ev.push("jump");
    } else if (p.dashTimer <= 0) {
      p.state = "normal";
      if (p.dashDir.y <= 0) { p.vx = p.dashDir.x * C.endDashSpeed; p.vy = p.dashDir.y * C.endDashSpeed; if (p.vy < 0) p.vy *= 0.75; }
    }
  } else if (p.state === "climb") {
    const wall = wallDir(room, p, p.facing, 1);
    if (!input.grab || p.stamina <= 0 || !wall) {
      // arrivé en haut du mur : petit saut pour passer le rebord
      if (input.grab && !wall && dirY < 0 && p.stamina > 0) { p.vy = -120; p.vx = p.facing * 60; ev.push("hop"); }
      p.state = "normal";
    } else {
      p.vx = 0;
      if (jumpPressed || p.buffer > 0) {
        if (dirX === -p.facing) { wallJump(p, -p.facing); ev.push("walljump"); }
        else if (p.stamina > 0) { jump(p, 0); p.stamina -= C.climbJumpCost; p.state = "normal"; ev.push("jump"); }
      } else if (dirY < 0) {
        // la tête dépasse le haut du mur : on se hisse
        if (!collides(room, p.x + p.facing, p.y - 5)) { p.vy = -120; p.vx = p.facing * 60; p.state = "normal"; ev.push("hop"); }
        else { p.vy = C.climbUp; p.stamina -= C.climbUpCost * dt; }
      } else if (dirY > 0) { p.vy = C.climbDown; }
      else { p.vy = 0; p.stamina -= C.climbStillCost * dt; }
      if (p.stamina <= 0) { p.stamina = 0; p.state = "normal"; }
    }
  }

  if (p.state === "normal") {
    // s'agripper
    if (input.grab && p.stamina > 0 && p.vy >= -40 && !p.onGround && wallDir(room, p, p.facing, 1)) {
      p.state = "climb";
      p.vx = 0;
      p.vy = 0;
      ev.push("grab");
    } else if (input.grab && p.stamina > 0 && p.onGround && dirY < 0 && wallDir(room, p, p.facing, 1)) {
      p.state = "climb";
    } else {
      // horizontal
      const mx = p.forceTimer > 0 ? p.forceX : dirX;
      const mult = p.onGround ? 1 : C.airMult;
      if (Math.abs(p.vx) > C.maxRun && Math.sign(p.vx) === mx) p.vx = approach(p.vx, C.maxRun * mx, C.runReduce * mult * dt);
      else p.vx = approach(p.vx, C.maxRun * mx, C.runAccel * mult * dt);
      // vertical
      let maxFall = dirY > 0 && !p.onGround ? C.fastMaxFall : C.maxFall;
      if (dirX && wallDir(room, p, dirX, 1) && p.vy > 0 && !p.onGround) { maxFall = C.wallSlideMax; }
      const half = Math.abs(p.vy) < C.halfGravThreshold && input.jump ? 0.5 : 1;
      if (!p.onGround) p.vy = approach(p.vy, maxFall, C.gravity * half * dt);
      if (p.varJump > 0) {
        if (input.jump) p.vy = Math.min(p.vy, p.varJumpSpeed);
        else p.varJump = 0;
        p.varJump -= dt;
      }
      // sauts
      if (p.buffer > 0) {
        if (p.coyote > 0) { jump(p, dirX); ev.push("jump"); }
        else if (wallDir(room, p, 1)) { wallJump(p, -1); ev.push("walljump"); }
        else if (wallDir(room, p, -1)) { wallJump(p, 1); ev.push("walljump"); }
      }
    }
  }

  // déplacement
  moveX(room, p, p.vx * dt, ev);
  const hitY = moveY(room, p, p.vy * dt);
  if (hitY && p.state === "dash" && p.dashDir.y > 0 && p.dashDir.x !== 0) { p.state = "normal"; p.vx = p.dashDir.x * C.endDashSpeed; }

  // objets
  const box = { x: p.x, y: p.y, w: PW, h: PH };
  const hurt = { x: p.x + 1, y: p.y + 2, w: PW - 2, h: PH - 3 };
  for (const s of room.springs) {
    if (overlap(box, s) && p.vy >= 0) {
      p.state = "normal"; p.vy = C.springSpeed; p.varJump = C.varJumpTime; p.varJumpSpeed = C.springSpeed;
      p.dashes = p.maxDashes; p.stamina = C.stamina; p.vx = approach(p.vx, 0, 30); s.t = 0.3; ev.push("spring");
    }
    if (s.t) s.t = Math.max(0, s.t - dt);
  }
  for (const c of room.crystals) {
    if (c.t > 0) { c.t -= dt; continue; }
    if (overlap(box, c) && p.dashes < p.maxDashes) { p.dashes = p.maxDashes; p.stamina = C.stamina; c.t = C.crystalRespawn; ev.push("crystal"); }
  }
  for (const b of room.berries) if (!b.got && overlap(box, b)) { b.got = true; ev.push("berry"); if (!g.berries.includes(`${g.roomIdx}:${b.id}`)) g.berries.push(`${g.roomIdx}:${b.id}`); }
  for (const f of room.flags) if (overlap(box, f)) { g.done = true; ev.push("flag"); }
  // blocs friables : ils tremblent quand on se tient dessus (ou qu'on s'y agrippe), disparaissent, puis reviennent
  for (const c of room.crumbles) {
    if (c.state === "solid") {
      const cb = { x: c.tx * TILE, y: c.ty * TILE - 1, w: TILE, h: TILE + 2 };
      const side = { x: c.tx * TILE - 2, y: c.ty * TILE, w: TILE + 4, h: TILE };
      if ((p.onGround && overlap(box, cb)) || (p.state === "climb" && overlap(box, side))) { c.state = "shake"; c.t = C.crumbleShake; ev.push("crumble"); }
    } else if (c.state === "shake") {
      c.t -= dt;
      if (c.t <= 0) { c.state = "gone"; c.t = C.crumbleRespawn; room.grid[c.ty][c.tx] = 0; }
    } else if (c.state === "gone") {
      c.t -= dt;
      if (c.t <= 0 && !overlap(box, { x: c.tx * TILE, y: c.ty * TILE, w: TILE, h: TILE })) { c.state = "solid"; room.grid[c.ty][c.tx] = 2; }
    }
  }

  // mort : pics ou chute
  if (!g.assist.invincible && room.spikes.some((s) => overlap(hurt, s))) die(g, ev);
  else if (p.y > H + 4) { if (g.assist.invincible) { p.y = -PH; } else die(g, ev); }

  // sortie de la salle
  if (!p.dead && (p.x > W || p.x + PW < 0 || p.y + PH < 0)) {
    if (g.roomIdx + 1 < g.rooms.length) { enterRoom(g, g.roomIdx + 1); g.events = ["exit", "room"]; return g.events; }
    g.done = true; ev.push("flag");
  }
  return ev;
}

function die(g, ev) {
  g.p.dead = true;
  g.deaths++;
  ev.push("death");
}

export const playerBox = (p) => ({ x: p.x, y: p.y, w: PW, h: PH });
export const PLAYER_W = PW;
export const PLAYER_H = PH;
