// js/drive.js — « Néon Drive » : course de nuit façon OutRun, logique pure (aucun accès au DOM).
//
// La route est une suite de segments de 200 unités. Chaque segment a une courbure (virage) et une hauteur
// (collines) : à l'affichage, on projette les segments devant la caméra pour obtenir la fausse 3D des jeux
// d'arcade des années 80 (technique popularisée par OutRun ; voir ui-drive.js pour le dessin).
// 5 étapes à travers Night City. Le chrono descend ; chaque point de passage (fin d'étape) rajoute du temps.
// Les virages poussent la voiture vers l'extérieur ; hors de la route on ralentit ; le décor et le trafic arrêtent net.

export const SEG = 200;
export const ROAD_W = 2000;
export const LANES = 3;
export const RUMBLE = 3;
export const DRAW = 260;
export const CAM_H = 1000;
export const FOV = 100;
export const CAM_DEPTH = 1 / Math.tan(((FOV / 2) * Math.PI) / 180);
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const STEP = 1 / 60;
export const MAX_SPEED = SEG / STEP;                 // 12 000 unités/s ≈ 290 km/h affichés
const ACCEL = MAX_SPEED / 5;
const BRAKE = -MAX_SPEED;
const DECEL = -MAX_SPEED / 5;
const OFFROAD_DECEL = -MAX_SPEED / 2;
const OFFROAD_LIMIT = MAX_SPEED / 4;
const CENTRIFUGAL = 0.3;
export const PLAYER_W = 0.3;                          // largeur de la voiture (en largeurs de route, ±)
export const CAR_W = 0.3;
export const KMH = 290;

// Étapes : nom, couleurs, décor, morceaux de route [entrée, tenue, sortie, courbe, colline], temps ajouté.
export const STAGES = [
  { name: "Kabuki", scenery: "city", sky: ["#12051f", "#3a0a3a", "#ff2a6d"], ground: ["#140c22", "#100a1c"], road: ["#2a2438", "#262033"], rumble: ["#ff2a6d", "#fcee0a"], lane: "#d0c8ff", time: 0,
    pieces: [[25, 50, 25, 0, 0], [40, 60, 40, -3, 0], [30, 80, 30, 0, 20], [40, 40, 40, 4, -20], [25, 50, 25, 0, 0], [50, 60, 50, -5, 30], [30, 30, 30, 2, -30], [40, 80, 40, 0, 0], [40, 40, 40, 5, 20], [40, 40, 40, -5, -20], [30, 60, 30, 0, 0]] },
  { name: "Watson", scenery: "neon", sky: ["#05101f", "#0a2a3a", "#00f0ff"], ground: ["#081420", "#06101a"], road: ["#232a36", "#1f2531"], rumble: ["#00f0ff", "#ffffff"], lane: "#bff8ff", time: 34,
    pieces: [[30, 40, 30, 6, 0], [30, 40, 30, -6, 0], [25, 60, 25, 0, 40], [25, 60, 25, 0, -40], [40, 50, 40, 4, 20], [40, 50, 40, -4, -20], [30, 30, 30, 6, 0], [30, 30, 30, -6, 0], [30, 80, 30, 0, 0], [40, 40, 40, 3, 30], [30, 40, 30, 0, -30]] },
  { name: "Pacifica", scenery: "palm", sky: ["#1a0614", "#5a1a3a", "#ff9a3c"], ground: ["#2a1a10", "#24160c"], road: ["#2e2a2c", "#2a2628"], rumble: ["#ff9a3c", "#ffffff"], lane: "#ffe0c0", time: 34,
    pieces: [[40, 100, 40, 2, 0], [50, 50, 50, -4, 60], [50, 50, 50, 3, -60], [30, 80, 30, 0, 20], [40, 40, 40, -6, -20], [40, 40, 40, 6, 0], [30, 60, 30, 0, 40], [30, 60, 30, 0, -40], [40, 80, 40, -2, 0]] },
  { name: "Badlands", scenery: "desert", sky: ["#0c0820", "#2a1a4a", "#fcee0a"], ground: ["#3a2614", "#341f10"], road: ["#36302c", "#322c28"], rumble: ["#fcee0a", "#3a2614"], lane: "#fff3c0", time: 36,
    pieces: [[50, 120, 50, 0, 60], [50, 60, 50, 0, -60], [40, 60, 40, 5, 0], [40, 60, 40, -5, 0], [60, 120, 60, 1, 40], [60, 60, 60, -2, -40], [40, 40, 40, 6, 20], [40, 40, 40, -6, -20], [40, 80, 40, 0, 0]] },
  { name: "Cité Haute", scenery: "tower", sky: ["#020210", "#0a0a2a", "#b77dff"], ground: ["#0c0a1a", "#0a0816"], road: ["#1e1c2c", "#1a1828"], rumble: ["#b77dff", "#00f0ff"], lane: "#e0d0ff", time: 36,
    pieces: [[30, 40, 30, -6, 30], [30, 40, 30, 6, -30], [30, 40, 30, -6, 0], [30, 40, 30, 6, 0], [40, 80, 40, 0, 50], [40, 80, 40, 0, -50], [30, 30, 30, 6, 20], [30, 30, 30, -6, -20], [50, 100, 50, 0, 0]] }
];
export const START_TIME = 42;

/* ---------- Construction de la piste ---------- */

const easeIn = (a, b, p) => a + (b - a) * p * p;
const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack(seed = 7) {
  const segs = [];
  const r = rng(seed);
  let lastY = 0;
  const add = (curve, y, stage) => {
    const n = segs.length;
    segs.push({ index: n, p1: { world: { y: lastY, z: n * SEG }, camera: {}, screen: {} }, p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} }, curve, sprites: [], cars: [], stage });
    lastY = y;
  };
  const road = (enter, hold, leave, curve, hill, stage) => {
    const startY = lastY;
    const endY = startY + hill * SEG;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) add(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), stage);
    for (let n = 0; n < hold; n++) add(curve, easeInOut(startY, endY, (enter + n) / total), stage);
    for (let n = 0; n < leave; n++) add(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), stage);
  };
  const checkpoints = [];
  STAGES.forEach((st, i) => {
    if (i > 0) checkpoints.push(segs.length);
    road(10, 20, 10, 0, 0, i);                          // ligne droite d'entrée
    for (const [a, b, c, curve, hill] of st.pieces) road(a, b, c, curve, hill, i);
  });
  const finish = segs.length;
  for (let n = 0; n < DRAW + 40; n++) add(0, lastY, STAGES.length - 1);   // route après l'arrivée

  // décor
  for (const s of segs) {
    if (s.index < 8) continue;
    const scen = STAGES[s.stage].scenery;
    if (s.index % 12 === 0) { s.sprites.push({ type: "lamp", offset: -1.25 }); s.sprites.push({ type: "lamp", offset: 1.25 }); }
    if (s.index % 6 === 3) {
      const side = r() < 0.5 ? -1 : 1;
      const pool = { city: ["building", "building", "sign", "car_wreck"], neon: ["sign", "building", "holo", "sign"], palm: ["palm", "palm", "rock", "sign"], desert: ["cactus", "rock", "rock", "pylon"], tower: ["tower", "tower", "holo", "building"] }[scen];
      s.sprites.push({ type: pool[Math.floor(r() * pool.length)], offset: side * (1.6 + r() * 2.2) });
    }
    if (s.index % 6 === 0 && r() < 0.5) {
      const pool = { city: "building", neon: "building", palm: "palm", desert: "cactus", tower: "tower" }[scen];
      s.sprites.push({ type: pool, offset: (r() < 0.5 ? -1 : 1) * (3.5 + r() * 2.5) });
    }
  }
  for (const cp of checkpoints) segs[cp].sprites.push({ type: "gate", offset: 0 });
  segs[finish].sprites.push({ type: "finish", offset: 0 });
  return { segs, checkpoints, finish, length: segs.length * SEG };
}

// Largeur (en largeurs de route) des sprites pour les collisions ; 0 = on passe à travers.
export const SPRITE_W = { lamp: 0.12, building: 0.9, sign: 0.35, car_wreck: 0.35, holo: 0.3, palm: 0.2, rock: 0.3, cactus: 0.15, pylon: 0.15, tower: 1.1, gate: 0, finish: 0 };

/* ---------- Course ---------- */

export function newRace(track, seed = (Math.random() * 2 ** 32) >>> 0) {
  const r = rng(seed);
  const cars = [];
  const n = 70;
  for (let i = 0; i < n; i++) {
    const z = (30 + Math.floor(r() * (track.finish - 40))) * SEG;
    const car = { offset: [-0.66, 0, 0.66][Math.floor(r() * 3)] + (r() - 0.5) * 0.1, z, speed: MAX_SPEED * (0.2 + r() * 0.35), type: Math.floor(r() * 4) };
    cars.push(car);
  }
  for (const s of track.segs) s.cars = [];
  for (const c of cars) segAt(track, c.z).cars.push(c);
  return { track, pos: 0, x: 0, speed: 0, time: START_TIME, score: 0, stage: 0, cars, nitro: 1, nitroOn: false, crashT: 0, done: false, over: false, elapsed: 0, cp: 0, offroad: false, steer: 0 };
}

export const segAt = (track, z) => track.segs[Math.min(track.segs.length - 1, Math.max(0, Math.floor(z / SEG)))];
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = (w1 * pct) / 2;
  const h2 = (w2 * pct) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

// input : { left, right, gas, brake, nitro } (booléens). Renvoie la liste des événements.
export function update(rc, input, dt) {
  const ev = [];
  if (rc.done || rc.over) return ev;
  const tr = rc.track;
  const seg = segAt(tr, rc.pos + PLAYER_Z);
  const max = rc.nitroOn ? MAX_SPEED * 1.25 : MAX_SPEED;
  const pct = rc.speed / MAX_SPEED;
  const dx = dt * 2 * pct;
  rc.elapsed += dt;

  // chrono
  rc.time -= dt;
  if (rc.time <= 0) { rc.time = 0; rc.speed = Math.max(0, rc.speed + DECEL * 3 * dt); if (rc.speed <= 0) { rc.over = true; ev.push("timeout"); } }

  // nitro : se recharge en 12 s, dure environ 3 s
  if (input.nitro && rc.nitro > 0.25 && !rc.nitroOn && rc.time > 0) { rc.nitroOn = true; ev.push("nitro"); }
  if (rc.nitroOn) { rc.nitro -= dt / 3; if (rc.nitro <= 0 || !input.gas) { rc.nitro = Math.max(0, rc.nitro); rc.nitroOn = false; } }
  else rc.nitro = Math.min(1, rc.nitro + dt / 12);

  // direction
  rc.steer = input.left ? -1 : input.right ? 1 : 0;
  rc.x += rc.steer * dx;
  rc.x -= dx * pct * seg.curve * CENTRIFUGAL;

  // vitesse
  if (rc.crashT > 0) rc.crashT -= dt;
  if (rc.time > 0 && input.gas && rc.crashT <= 0) rc.speed += (rc.nitroOn ? ACCEL * 1.6 : ACCEL) * dt;
  else if (input.brake) rc.speed += BRAKE * dt;
  else rc.speed += DECEL * dt;

  rc.offroad = rc.x < -1 || rc.x > 1;
  if (rc.offroad) {
    if (rc.speed > OFFROAD_LIMIT) rc.speed += OFFROAD_DECEL * dt;
    // choc contre le décor : grosse perte de vitesse, et on est repoussé vers la route (pas de blocage)
    if (rc.crashT <= 0) {
      for (const sp of seg.sprites) {
        const w = SPRITE_W[sp.type];
        if (!w) continue;
        if (overlap(rc.x, PLAYER_W * 2, sp.offset + (w / 2) * Math.sign(sp.offset), w)) {
          rc.speed = Math.min(rc.speed, MAX_SPEED / 6);
          rc.x -= Math.sign(rc.x) * 0.15;
          rc.crashT = 0.5;
          rc.nitroOn = false;
          ev.push("crash");
          break;
        }
      }
    }
  }
  // trafic
  for (const car of seg.cars) {
    if (rc.speed > car.speed && overlap(rc.x, PLAYER_W * 2, car.offset, CAR_W * 2, 0.8)) {
      rc.speed = car.speed * (car.speed / rc.speed);
      rc.crashT = 0.25;
      rc.nitroOn = false;
      ev.push("bump");
      break;
    }
  }
  rc.x = Math.max(-3, Math.min(3, rc.x));
  rc.speed = Math.max(0, Math.min(max, rc.speed));
  rc.pos += rc.speed * dt;

  // voitures : elles avancent et changent de segment ; elles évitent un peu la voiture du joueur
  for (const car of rc.cars) {
    const old = segAt(tr, car.z);
    car.z += car.speed * dt;
    if (car.z > tr.finish * SEG) car.z = 30 * SEG;
    const now = segAt(tr, car.z);
    if (old !== now) { old.cars.splice(old.cars.indexOf(car), 1); now.cars.push(car); }
    const ahead = car.z - (rc.pos + PLAYER_Z);
    if (ahead > 0 && ahead < 20 * SEG && Math.abs(car.offset - rc.x) < 0.5 && rc.speed > car.speed) {
      car.offset += (car.offset > rc.x ? 1 : -1) * dt * 0.25;
      car.offset = Math.max(-0.85, Math.min(0.85, car.offset));
    }
  }

  // score, points de passage, arrivée
  rc.score += (rc.speed * dt) / 40 * (rc.offroad ? 0.3 : 1);
  const segIdx = Math.floor((rc.pos + PLAYER_Z) / SEG);
  if (rc.cp < tr.checkpoints.length && segIdx >= tr.checkpoints[rc.cp]) {
    rc.cp++;
    rc.stage = rc.cp;
    rc.time += STAGES[rc.stage].time;
    ev.push("checkpoint");
  }
  if (segIdx >= tr.finish) {
    rc.done = true;
    rc.score += Math.round(rc.time * 500);
    ev.push("finish");
  }
  return ev;
}

export const progress = (rc) => Math.min(1, (rc.pos + PLAYER_Z) / (rc.track.finish * SEG));
export const kmh = (rc) => Math.round((rc.speed / MAX_SPEED) * KMH);

/* ---------- Sauvegarde ---------- */

export function freshDrive() { return { best: 0, bestStage: 0, runs: 0, finishes: 0, bestTime: 0 }; }
export function sanitizeDrive(raw) {
  const s = freshDrive();
  if (!raw || typeof raw !== "object") return s;
  for (const k of Object.keys(s)) s[k] = Math.max(0, Number(raw[k]) || 0);
  return s;
}
