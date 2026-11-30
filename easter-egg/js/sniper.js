// js/sniper.js — logique de « Lunette » (tir de précision depuis un toit de Night City).
// Aucun accès à la page : ui-sniper.js dessine la scène, la lunette et envoie la visée.
//
// Le fusil tire des fléchettes neurales : la cible s'endort, rien de sanglant.
// La scène a 4 plans à des distances différentes. Avec la perspective, un mètre à la distance d mesure K / d pixels,
// donc un « mil » (1 m à 1 000 m) mesure toujours K / 1000 pixels à l'écran, quel que soit le plan : c'est ce qui
// permet de graduer le réticule en mils, comme une vraie lunette.
// La fléchette met du temps à arriver (t ≈ d / 850 m/s, un peu plus loin) : elle tombe de ½·g·t² et le vent la
// pousse de côté. Il faut donc viser au-dessus de la tête et contre le vent, et devant une cible qui marche.

export const K = 5500;                 // pixels × mètres (échelle de la perspective)
export const MIL = K / 1000;           // taille d'un mil dans la scène (pixels)
const V0 = 850;
const GRAV = 9.8;
export const W = 960;
export const H = 540;

export const LAYERS = [
  { d: 220, y: 470, name: "Trottoir" },
  { d: 360, y: 388, name: "Marché" },
  { d: 520, y: 322, name: "Terrasse du club" },
  { d: 720, y: 268, name: "Passerelle" },
];
export const scaleOf = (L) => K / L.d;

/* ---------- Balistique ---------- */

export const flightTime = (d) => (d / V0) * (1 + d / 4000);
export function dropMil(d) { const t = flightTime(d); return ((0.5 * GRAV * t * t) / d) * 1000; }
export function driftMilPerMs(d) { return ((0.55 * flightTime(d)) / d) * 1000; }

/* ---------- Passants ---------- */

export const COATS = [
  { id: "rouge", name: "manteau rouge", color: "#d8283c" },
  { id: "bleu", name: "manteau bleu", color: "#2a5ad8" },
  { id: "jaune", name: "manteau jaune", color: "#e8c020" },
  { id: "vert", name: "manteau vert", color: "#2aa85a" },
  { id: "blanc", name: "manteau blanc", color: "#e4e4ee" },
  { id: "noir", name: "manteau noir", color: "#1c1c24" },
  { id: "violet", name: "manteau violet", color: "#8a3ad8" },
];
export const HATS = [
  { id: "aucun", name: "tête nue" },
  { id: "casquette", name: "une casquette" },
  { id: "chapeau", name: "un chapeau" },
  { id: "capuche", name: "une capuche" },
];
export const BAGS = [
  { id: "aucun", name: "les mains vides" },
  { id: "mallette", name: "une mallette" },
  { id: "parapluie", name: "un parapluie" },
  { id: "sac", name: "un sac à dos" },
];

/* ---------- Contrats ---------- */

export const CONTRACTS = [
  { name: "Premier contrat", text: "Un comptable de la Militech qui en sait trop. Il attend quelqu'un, il ne bouge pas.", crowd: 10, layers: [0, 1], wind: [0, 0], moving: false, ammo: 3, time: 90 },
  { name: "Le fixeur bavard", text: "Il fait ses affaires au marché. Le vent se lève un peu.", crowd: 14, layers: [0, 1, 2], wind: [1, 2], moving: false, ammo: 3, time: 90 },
  { name: "Rendez-vous au club", text: "Le contact boit un verre sur la terrasse.", crowd: 16, layers: [1, 2], wind: [2, 3], moving: false, ammo: 3, time: 90 },
  { name: "Promenade", text: "La cible traverse la ville à pied. Anticipe sa marche.", crowd: 18, layers: [2, 3], wind: [1, 3], moving: true, ammo: 3, time: 90 },
  { name: "Nuit de pluie", text: "Pluie, vent et foule. La cible flâne quelque part.", crowd: 20, layers: [0, 1, 2, 3], wind: [3, 4], moving: true, ammo: 3, time: 90, rain: true },
  { name: "L'espion pressé", text: "Il marche vite sur la passerelle, loin d'ici.", crowd: 20, layers: [3], wind: [3, 5], moving: true, fast: true, ammo: 3, time: 80 },
  { name: "Rafales", text: "Le vent change sans arrêt. Deux fléchettes seulement.", crowd: 24, layers: [1, 2, 3], wind: [4, 6], gusty: true, moving: true, ammo: 2, time: 80 },
  { name: "Le dernier contrat", text: "Le patron en personne, sur la passerelle. Pas de seconde chance.", crowd: 28, layers: [3], wind: [5, 6], gusty: true, moving: true, fast: true, ammo: 2, time: 60, rain: true },
];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function randomContract() {
  const lvl = Math.random();
  return { name: "Contrat libre", text: "Un contrat au hasard, comme ils viennent.", crowd: 14 + Math.floor(lvl * 16), layers: [0, 1, 2, 3].filter(() => Math.random() < 0.7).concat([Math.floor(Math.random() * 4)]), wind: [Math.floor(lvl * 4), 2 + Math.floor(lvl * 4)], moving: Math.random() < 0.6, fast: lvl > 0.7, gusty: lvl > 0.5, ammo: lvl > 0.6 ? 2 : 3, time: 80, rain: Math.random() < 0.3, random: true };
}

function newPed(id, layer, attrs) {
  const L = LAYERS[layer];
  return {
    id, layer, x: rnd(30, W - 30), dir: Math.random() < 0.5 ? -1 : 1,
    speed: rnd(0.7, 1.5), state: Math.random() < 0.35 ? "idle" : "walk", idleT: rnd(1, 6), phase: Math.random() * 10,
    ...attrs, asleep: false, flee: 0, gone: false, scale: scaleOf(L),
  };
}

const randAttrs = () => ({ coat: pick(COATS).id, hat: pick(HATS).id, bag: pick(BAGS).id, skin: pick(["#f0c8a0", "#c69a74", "#8a5c3c", "#5a3a28"]), hair: pick(["#111", "#5a3a1a", "#e8d080", "#ff2a6d", "#00f0ff"]) });
const sameLook = (a, b) => a.coat === b.coat && a.hat === b.hat && a.bag === b.bag;

export function newMission(idx) {
  const C = idx === null || idx === undefined || idx >= CONTRACTS.length ? randomContract() : CONTRACTS[idx];
  const layers = [...new Set(C.layers)];
  const tLayer = pick(layers);
  const target = newPed(0, tLayer, randAttrs());
  target.isTarget = true;
  if (!C.moving) { target.state = "idle"; target.idleT = 9999; }
  else { target.state = "walk"; target.speed = C.fast ? rnd(1.6, 2) : rnd(1.1, 1.4); }
  const peds = [target];
  for (let i = 1; i < C.crowd; i++) {
    const layer = pick([0, 1, 2, 3]);
    let a = randAttrs();
    // aucun passant du même plan ne doit ressembler exactement à la cible
    while (layer === tLayer && sameLook(a, target)) a = randAttrs();
    peds.push(newPed(i, layer, a));
  }
  // quelques sosies partiels sur le même plan, pour qu'il faille lire tous les indices
  for (let k = 0; k < 2; k++) {
    const p = peds[1 + Math.floor(Math.random() * (peds.length - 1))];
    if (!p) continue;
    p.layer = tLayer; p.scale = scaleOf(LAYERS[tLayer]);
    if (k === 0) p.coat = target.coat; else p.hat = target.hat;
    if (sameLook(p, target)) p.bag = BAGS.find((b) => b.id !== target.bag).id;
  }
  const w = rnd(C.wind[0], C.wind[1]) * (Math.random() < 0.5 ? -1 : 1);
  return {
    C, idx: idx ?? null, peds, target, t: 0, timeLeft: C.time, ammo: C.ammo, shots: 0,
    wind: Math.round(w * 10) / 10, windBase: w, darts: [], fx: [],
    breath: 1, holding: false, exhaust: 0, alarm: false, over: false, success: false, reason: "",
  };
}

export function clueText(m) {
  const t = m.target;
  return [
    COATS.find((c) => c.id === t.coat).name,
    HATS.find((x) => x.id === t.hat).name,
    BAGS.find((x) => x.id === t.bag).name,
    `zone : ${LAYERS[t.layer].name.toLowerCase()} (≈ ${LAYERS[t.layer].d} m)`,
  ];
}

/* ---------- Visée ---------- */

// amplitude du tremblement, en mils : respiration retenue = stable, mais seulement quelques secondes
export function swayMil(m) {
  if (m.exhaust > 0) return 2.2;
  if (m.holding) return 0.12;
  return 0.9;
}

// distance du plan sous le réticule (télémètre)
export function rangeAt(y) {
  let best = null;
  for (const L of LAYERS) {
    const s = scaleOf(L);
    if (y <= L.y + 2 && y >= L.y - 3.5 * s) { if (!best || L.d > best.d) best = L; }
  }
  return best;
}

export function fire(m, ax, ay) {
  if (m.over || m.ammo <= 0) return false;
  m.ammo--;
  m.shots++;
  m.darts.push({ ax, ay, t: 0, done: new Set(), wind: m.wind });
  return true;
}

/* ---------- Mise à jour ---------- */

export function update(m, dt, input = {}) {
  const ev = [];
  if (m.over) return ev;
  m.t += dt;
  m.timeLeft -= dt;
  // vent : rafales lentes
  const gust = m.C.gusty ? Math.sin(m.t * 0.35) * 1.6 + Math.sin(m.t * 0.9) * 0.6 : Math.sin(m.t * 0.2) * 0.3;
  m.wind = Math.round((m.windBase + gust) * 10) / 10;

  // respiration
  if (m.exhaust > 0) { m.exhaust -= dt; m.holding = false; m.breath = Math.min(1, m.breath + dt * 0.3); }
  else if (input.breath && m.breath > 0) { m.holding = true; m.breath -= dt / 4; if (m.breath <= 0) { m.breath = 0; m.exhaust = 2.5; m.holding = false; ev.push("exhale"); } }
  else { m.holding = false; m.breath = Math.min(1, m.breath + dt * 0.25); }

  // passants
  for (const p of m.peds) {
    if (p.asleep || p.gone) continue;
    const s = p.scale;
    p.phase += dt * (p.flee ? 3 : 1.4) * (p.state === "walk" || p.flee ? 1 : 0);
    if (p.flee > 0) {
      p.x += p.dir * 4.2 * s * dt;
    } else if (p.state === "walk") {
      p.x += p.dir * p.speed * s * dt;
      if (!p.isTarget || !m.C.moving) { p.idleT -= dt; if (p.idleT <= 0) { p.state = "idle"; p.idleT = rnd(1.5, 5); } }
      if (p.x < 15 || p.x > W - 15) {
        if (p.isTarget && m.alarm) { p.gone = true; }
        else p.dir *= -1;
      }
    } else {
      p.idleT -= dt;
      if (p.idleT <= 0) { p.state = "walk"; p.idleT = rnd(3, 9); if (Math.random() < 0.5) p.dir *= -1; }
    }
    if (p.flee > 0 && (p.x < -40 || p.x > W + 40)) p.gone = true;
  }
  if (m.target.gone) { m.over = true; m.reason = "La cible s'est enfuie."; ev.push("fail"); return ev; }

  // fléchettes en vol : on regarde chaque plan, du plus proche au plus lointain, au moment où elle l'atteint
  for (const dart of m.darts) {
    dart.t += dt;
    for (let li = 0; li < LAYERS.length && !dart.stop; li++) {
      if (dart.done.has(li)) continue;
      const L = LAYERS[li];
      const tf = flightTime(L.d);
      if (dart.t < tf) break;
      dart.done.add(li);
      const s = scaleOf(L);
      const ix = dart.ax + 0.55 * tf * dart.wind * s;
      const iy = dart.ay + 0.5 * GRAV * tf * tf * s;
      let hit = null;
      for (const p of m.peds) {
        if (p.layer !== li || p.gone || p.asleep) continue;
        const half = 0.28 * p.scale;
        if (Math.abs(ix - p.x) <= half && iy <= L.y && iy >= L.y - 1.85 * p.scale) { hit = p; break; }
      }
      if (hit) {
        hit.asleep = true;
        dart.stop = true;
        m.fx.push({ kind: "hit", x: ix, y: iy, layer: li, t: 1 });
        if (hit.isTarget) {
          m.over = true; m.success = true; m.distance = L.d;
          ev.push("success");
        } else {
          m.over = true; m.reason = "Tu as endormi un civil. Le contrat est annulé.";
          ev.push("civilian");
        }
      } else if (iy > L.y && iy < L.y + 60) {
        // la fléchette se plante au sol de ce plan
        dart.stop = true;
        m.fx.push({ kind: "miss", x: ix, y: iy, layer: li, t: 1 });
      } else if (li === LAYERS.length - 1) {
        dart.stop = true;
        m.fx.push({ kind: "miss", x: ix, y: iy, layer: li, t: 1 });
      }
      if (dart.stop && !hit) {
        ev.push("miss");
        // la foule panique autour de l'impact, la cible finit par s'enfuir
        m.alarm = true;
        for (const p of m.peds) {
          if (p.asleep) continue;
          const near = p.layer === li && Math.abs(p.x - ix) < 8 * p.scale;
          if (near || Math.random() < 0.25) { p.flee = 1; p.dir = p.x < ix ? -1 : 1; }
        }
        const T = m.target;
        if (!T.flee) { T.state = "walk"; T.speed = 2.6; T.dir = T.x < W / 2 ? -1 : 1; T.idleT = 9999; }
      }
    }
  }
  m.darts = m.darts.filter((d) => !d.stop);
  for (const f of m.fx) f.t -= dt * 0.8;
  m.fx = m.fx.filter((f) => f.t > 0);

  if (!m.over && m.timeLeft <= 0) { m.over = true; m.reason = "Temps écoulé : la cible est partie."; ev.push("fail"); }
  if (!m.over && m.ammo <= 0 && !m.darts.length) { m.over = true; m.reason = "Plus de fléchettes."; ev.push("fail"); }
  return ev;
}

export function missionScore(m) {
  if (!m.success) return 0;
  return Math.round(1000 + m.distance * 2 + Math.max(0, m.timeLeft) * 10 + m.ammo * 250 + (m.shots === 1 ? 500 : 0) + Math.abs(m.windBase) * 60);
}

/* ---------- Sauvegarde ---------- */

export function freshSniper() { return { unlocked: 1, best: {}, done: {}, random: 0, randomBest: 0, sfx: true }; }
export function sanitizeSniper(raw) {
  const s = freshSniper();
  if (!raw || typeof raw !== "object") return s;
  s.unlocked = Math.max(1, Math.min(CONTRACTS.length, Math.floor(Number(raw.unlocked) || 1)));
  for (let i = 0; i < CONTRACTS.length; i++) {
    const b = Number(raw.best?.[i]); if (b > 0) s.best[i] = Math.floor(b);
    if (raw.done?.[i]) s.done[i] = true;
  }
  s.random = Math.max(0, Math.floor(Number(raw.random) || 0));
  s.randomBest = Math.max(0, Math.floor(Number(raw.randomBest) || 0));
  s.sfx = raw.sfx !== false;
  return s;
}
