// js/shmup.js — logique d'« Essaim » (shoot'em up à pluie de balles façon Touhou).
// Aucun accès à la page : ui-shmup.js dessine et envoie les commandes.
//
// Principe : le vaisseau a un point d'impact minuscule (on peut frôler les balles : c'est le « graze », qui rapporte),
// le mode concentré (Maj) ralentit et resserre le tir. Les bombes effacent l'écran. Chaque niveau finit par un boss
// qui enchaîne des attaques normales et des « programmes » (cartes de sort) : les réussir sans mourir ni bomber
// rapporte un gros bonus.

export const FW = 420;          // largeur de l'aire de jeu
export const FH = 520;          // hauteur
export const STEP = 1 / 60;
const POC = FH * 0.27;           // au-dessus de cette ligne, les objets sont aspirés

export const DIFFS = {
  easy:    { name: "Facile",    dens: 0.55, spd: 0.8, mult: 0.5 },
  normal:  { name: "Normal",    dens: 1,    spd: 1,   mult: 1 },
  lunatic: { name: "Lunatique", dens: 1.55, spd: 1.2, mult: 2 },
};

const TYPES = { orb: 4, rice: 3, big: 9, star: 5, kunai: 3 };   // rayon de collision de chaque type de balle

/* ---------- Outils ---------- */

const n = (g, k) => Math.max(1, Math.round(k * g.D.dens));
const toPlayer = (g, x, y) => Math.atan2(g.p.y - y, g.p.x - x);

function bullet(g, x, y, ang, speed, type = "orb", color = 0, extra = {}) {
  const sp = speed * g.D.spd;
  const b = { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, type, color, r: TYPES[type], age: 0, grazed: false, acc: 0, w: 0, max: 600, ...extra };
  g.bullets.push(b);
  return b;
}

function ring(g, x, y, count, speed, off = 0, type = "orb", color = 0, extra) {
  const k = n(g, count);
  for (let i = 0; i < k; i++) bullet(g, x, y, off + (i / k) * Math.PI * 2, speed, type, color, extra);
}

function fan(g, x, y, count, spread, center, speed, type = "rice", color = 0, extra) {
  const k = n(g, count);
  for (let i = 0; i < k; i++) bullet(g, x, y, center + (k === 1 ? 0 : (i / (k - 1) - 0.5) * spread), speed, type, color, extra);
}

/* ---------- Ennemis des vagues ---------- */

function enemy(g, kind, path, fire, opts = {}) {
  const stats = { drone: [6, 11, 300], wing: [14, 13, 600], turret: [70, 20, 2500] }[kind];
  const e = { kind, path, fire, t: 0, x: -99, y: -99, hp: stats[0] * (opts.hpMul || 1), maxHp: stats[0] * (opts.hpMul || 1), r: stats[1], score: stats[2], drops: opts.drops || (kind === "turret" ? "PPpp" : "pt"), color: opts.color ?? 0, f: 0 };
  [e.x, e.y] = path(0);
  g.enemies.push(e);
  return e;
}

// trajectoires (position en fonction du temps)
const P = {
  dive: (x0, stopY, wait, dir) => (t) => t < 1 ? [x0, -20 + (stopY + 20) * Math.sin((t * Math.PI) / 2)] : t < 1 + wait ? [x0, stopY] : [x0 + dir * (t - 1 - wait) * 160, stopY - (t - 1 - wait) ** 2 * 80],
  swoop: (fromLeft, y0) => (t) => [fromLeft ? -20 + t * 150 : FW + 20 - t * 150, y0 + Math.sin(t * 1.6) * 70 + t * 20],
  line: (x0, y0, vx, vy) => (t) => [x0 + vx * t, y0 + vy * t],
  arc: (fromLeft) => (t) => { const a = Math.PI * Math.min(1, t / 5); return [FW / 2 + (fromLeft ? -1 : 1) * Math.cos(a) * (FW / 2 + 20), -20 + Math.sin(a) * 240]; },
};

// tirs des ennemis
const F = {
  aimed: (every, count = 1, speed = 150, color = 0) => (e, g) => { if (e.t > 0.6 && (e.f += STEP) >= every) { e.f = 0; fan(g, e.x, e.y, count, 0.35, toPlayer(g, e.x, e.y), speed, "rice", color); } },
  ring: (every, count, speed = 110, color = 1) => (e, g) => { if (e.t > 0.6 && (e.f += STEP) >= every) { e.f = 0; ring(g, e.x, e.y, count, speed, e.t, "orb", color); } },
  spiral: (rate, speed = 120, color = 2) => (e, g) => { if (e.t > 1 && (e.f += STEP) >= rate / g.D.dens) { e.f = 0; for (let k = 0; k < 3; k++) bullet(g, e.x, e.y, e.t * 3.1 + (k * Math.PI * 2) / 3, speed, "orb", color); } },
  none: () => {},
};

/* ---------- Niveaux ---------- */

export const STAGES = [
  {
    name: "Niveau 1 · Toits de Kabuki",
    colors: ["#1a0b2e", "#ff2a6d", "#00f0ff"],
    boss: "Sentinelle d'Arasaka",
    waves: [
      [1, (g) => { for (let i = 0; i < 5; i++) setTimeout0(g, i * 0.35, () => enemy(g, "drone", P.swoop(true, 60), F.aimed(1.4))); }],
      [5, (g) => { for (let i = 0; i < 5; i++) setTimeout0(g, i * 0.35, () => enemy(g, "drone", P.swoop(false, 90), F.aimed(1.4))); }],
      [9, (g) => { for (const x of [100, 210, 320]) enemy(g, "wing", P.dive(x, 120, 2.5, x < 200 ? -1 : 1), F.ring(0.9, 10)); }],
      [15, (g) => { for (let i = 0; i < 8; i++) setTimeout0(g, i * 0.25, () => enemy(g, "drone", P.line(40 + i * 45, -20, 0, 140), F.aimed(1.2, 1, 170))); }],
      [20, (g) => enemy(g, "turret", P.dive(FW / 2, 140, 7, 1), F.spiral(0.09))],
      [29, (g) => { for (let i = 0; i < 6; i++) setTimeout0(g, i * 0.4, () => { enemy(g, "drone", P.arc(true), F.aimed(1.1, 3)); enemy(g, "drone", P.arc(false), F.aimed(1.1, 3)); }); }],
      [37, (g) => { for (const x of [70, 350]) enemy(g, "wing", P.dive(x, 100, 4, x < 200 ? 1 : -1), F.aimed(0.5, 3, 160, 3)); }],
    ],
    bossAt: 45,
  },
  {
    name: "Niveau 2 · Autoroute de données",
    colors: ["#06142a", "#00f0ff", "#5dffb0"],
    boss: "Hydre de données",
    waves: [
      [1, (g) => { for (let i = 0; i < 7; i++) setTimeout0(g, i * 0.3, () => enemy(g, "drone", P.swoop(i % 2 === 0, 50 + i * 10), F.aimed(1, 2, 170, 2))); }],
      [6, (g) => { for (const x of [90, 330]) enemy(g, "turret", P.dive(x, 110, 6, x < 200 ? -1 : 1), F.ring(0.7, 14, 100, 1), { hpMul: 0.7 }); }],
      [14, (g) => { for (let i = 0; i < 10; i++) setTimeout0(g, i * 0.3, () => enemy(g, "drone", P.line(i % 2 ? FW + 20 : -20, 60 + (i % 5) * 30, i % 2 ? -150 : 150, 30), F.aimed(0.9, 1, 190, 0))); }],
      [20, (g) => { for (const x of [80, 170, 250, 340]) enemy(g, "wing", P.dive(x, 90 + (x % 3) * 20, 3, x < 200 ? -1 : 1), F.spiral(0.14, 110, 3)); }],
      [27, (g) => enemy(g, "turret", P.dive(FW / 2, 150, 8, -1), (e, gg) => { F.ring(0.5, 18, 90, 2)(e, gg); }, { hpMul: 1.3 })],
      [37, (g) => { for (let i = 0; i < 12; i++) setTimeout0(g, i * 0.22, () => enemy(g, "drone", P.arc(i % 2 === 0), F.aimed(0.8, 3, 150, 1))); }],
    ],
    bossAt: 46,
  },
  {
    name: "Niveau 3 · Ruche Kagemori",
    colors: ["#1c1206", "#fcee0a", "#ff2a6d"],
    boss: "Reine de l'Essaim",
    waves: [
      [1, (g) => { for (let i = 0; i < 10; i++) setTimeout0(g, i * 0.25, () => enemy(g, "drone", P.swoop(i < 5, 50), F.aimed(0.9, 3, 170, 3))); }],
      [6, (g) => { for (const x of [70, 210, 350]) enemy(g, "wing", P.dive(x, 100, 3.5, x < 200 ? -1 : 1), F.ring(0.6, 12, 120, 0)); }],
      [13, (g) => { for (const x of [110, 310]) enemy(g, "turret", P.dive(x, 130, 7, x < 200 ? -1 : 1), F.spiral(0.08, 120, x < 200 ? 1 : 2), { hpMul: 0.8 }); }],
      [22, (g) => { for (let i = 0; i < 14; i++) setTimeout0(g, i * 0.2, () => enemy(g, "drone", P.line(30 + ((i * 97) % 360), -20, 0, 170), F.aimed(0.7, 1, 200, 0))); }],
      [28, (g) => { for (let i = 0; i < 8; i++) setTimeout0(g, i * 0.4, () => enemy(g, "wing", P.arc(i % 2 === 0), F.aimed(0.6, 5, 150, 2))); }],
      [37, (g) => enemy(g, "turret", P.dive(FW / 2, 120, 8, 1), (e, gg) => { F.ring(0.35, 22, 85, 3)(e, gg); }, { hpMul: 1.6 })],
    ],
    bossAt: 48,
  },
];

// petits délais dans une vague (une liste de minuteurs avancée par update)
function setTimeout0(g, delay, fn) { g.timers.push({ t: delay, fn }); }

/* ---------- Boss : phases (attaque normale puis programmes) ---------- */

const BOSSES = [
  [
    { hp: 900, time: 30, update(b, g, t) {
      b.tx = FW / 2 + Math.sin(t * 0.7) * 90; b.ty = 110;
      if (every(b, "a", 0.9)) fan(g, b.x, b.y, 5, 0.7, toPlayer(g, b.x, b.y), 170, "rice", 0);
      if (every(b, "b", 1.6)) ring(g, b.x, b.y, 16, 90, t, "orb", 1);
    } },
    { spell: "Signal « Pluie de pixels »", hp: 1100, time: 40, update(b, g, t) {
      b.tx = FW / 2; b.ty = 100;
      if (every(b, "a", 0.07 / g.D.dens)) bullet(g, Math.random() * FW, -10, Math.PI / 2 + (Math.random() - 0.5) * 0.3, 90 + Math.random() * 70, "orb", 2);
      if (every(b, "b", 1.3)) ring(g, b.x, b.y, 20, 120, toPlayer(g, b.x, b.y), "rice", 0);
    } },
    { spell: "Pare-feu « Double spirale »", hp: 1400, time: 45, update(b, g, t) {
      b.tx = FW / 2; b.ty = 140;
      if (every(b, "a", 0.06 / g.D.dens)) {
        bullet(g, b.x, b.y, t * 2.3, 130, "orb", 1);
        bullet(g, b.x, b.y, -t * 2.3 + Math.PI, 130, "orb", 2);
      }
      if (every(b, "b", 2)) fan(g, b.x, b.y, 3, 0.25, toPlayer(g, b.x, b.y), 200, "big", 0);
    } },
  ],
  [
    { hp: 1100, time: 30, update(b, g, t) {
      b.tx = FW / 2 + Math.cos(t * 0.9) * 110; b.ty = 100 + Math.sin(t * 1.4) * 30;
      if (every(b, "a", 0.5)) ring(g, b.x, b.y, 12, 110, t * 0.7, "rice", (b.k = (b.k || 0) + 1) % 2 ? 1 : 3);
    } },
    { spell: "Hydre « Têtes multiples »", hp: 1500, time: 45, update(b, g, t) {
      b.tx = FW / 2; b.ty = 120;
      // trois têtes tournent autour du boss et visent le joueur
      if (every(b, "a", 0.55 / Math.sqrt(g.D.dens))) for (let k = 0; k < 3; k++) {
        const a = t * 1.2 + (k * Math.PI * 2) / 3;
        const hx = b.x + Math.cos(a) * 80, hy = b.y + Math.sin(a) * 50;
        fan(g, hx, hy, 3, 0.3, toPlayer(g, hx, hy), 160, "rice", k);
      }
      b.heads = 3;
    } },
    { spell: "Corruption « Fuite de mémoire »", hp: 1600, time: 45, update(b, g, t) {
      b.tx = FW / 2 + Math.sin(t * 0.5) * 60; b.ty = 110;
      // anneaux qui freinent, s'arrêtent, puis repartent vers le joueur
      if (every(b, "a", 1.1)) {
        const k = n(g, 18);
        for (let i = 0; i < k; i++) {
          const bb = bullet(g, b.x, b.y, (i / k) * Math.PI * 2 + t, 220, "orb", 3, { acc: -260, min: 0 });
          bb.then = { at: 1.4, fn: (x, gg) => { const a = toPlayer(gg, x.x, x.y); x.vx = Math.cos(a) * 20; x.vy = Math.sin(a) * 20; x.acc = 160 * gg.D.spd; x.max = 260 * gg.D.spd; x.color = 0; } };
        }
      }
    } },
  ],
  [
    { hp: 1300, time: 30, update(b, g, t) {
      b.tx = FW / 2 + Math.sin(t * 0.8) * 100; b.ty = 110;
      // fleur : pétales d'anneaux décalés
      if (every(b, "a", 0.18 / g.D.dens)) for (let k = 0; k < 5; k++) bullet(g, b.x, b.y, t * 1.7 + (k * Math.PI * 2) / 5, 140, "rice", 3);
      if (every(b, "b", 1.5)) fan(g, b.x, b.y, 7, 1, toPlayer(g, b.x, b.y), 180, "kunai", 0);
    } },
    { spell: "Essaim « Nuée »", hp: 1700, time: 45, update(b, g, t) {
      b.tx = FW / 2; b.ty = 100;
      // grosses boules qui éclatent en petites balles
      if (every(b, "a", 1.2)) for (let k = 0; k < 4; k++) {
        const bb = bullet(g, b.x, b.y, Math.PI / 2 + (k - 1.5) * 0.5 + Math.sin(t) * 0.2, 110, "big", 2);
        bb.then = { at: 1.3, fn: (x, gg) => { x.dead = true; ring(gg, x.x, x.y, 12, 100, Math.random() * 6, "orb", 1); } };
      }
    } },
    { spell: "Ruche « Alvéoles »", hp: 1900, time: 50, update(b, g, t) {
      b.tx = FW / 2; b.ty = 130;
      // murs en rotation lente, avec des trous réguliers
      if (every(b, "a", 0.32)) {
        const k = n(g, 36);
        const off = t * 0.35;
        for (let i = 0; i < k; i++) if (i % 6 !== Math.floor(t * 2) % 6) bullet(g, b.x, b.y, off + (i / k) * Math.PI * 2, 95, "star", i % 2 ? 3 : 2);
      }
    } },
    { spell: "« Dernier battement »", survival: true, hp: 1, time: 30, update(b, g, t) {
      b.tx = FW / 2 + Math.sin(t * 1.1) * 40; b.ty = 120;
      // programme de survie : impossible de toucher la Reine, il faut tenir 30 secondes
      if (every(b, "a", Math.max(0.45, 1.1 - t * 0.025))) {
        const k = n(g, 26);
        const gap = toPlayer(g, b.x, b.y);
        for (let i = 0; i < k; i++) { const a = gap + 0.35 + (i / k) * (Math.PI * 2 - 0.7); bullet(g, b.x, b.y, a, 120 + t * 2, "orb", 0); }
      }
      if (every(b, "b", 0.12 / g.D.dens)) bullet(g, b.x, b.y, -t * 3, 100, "rice", 1);
    } },
  ],
];

function every(b, key, period) {
  b.cd = b.cd || {};
  b.cd[key] = (b.cd[key] ?? period * 0.5) - STEP;
  if (b.cd[key] <= 0) { b.cd[key] += period; return true; }
  return false;
}

/* ---------- Partie ---------- */

export function newGame(diff = "normal", stage = 0, practice = false) {
  const g = {
    diff, D: DIFFS[diff], stage, practice, t: 0, st: 0,
    p: { x: FW / 2, y: FH - 60, inv: 2, lives: practice ? 4 : 2, bombs: 3, power: practice ? 1 + stage : 1, focus: false, bombT: 0, deadT: 0, fire: 0 },
    shots: [], bullets: [], enemies: [], items: [], fx: [], timers: [],
    score: 0, graze: 0, wave: 0, boss: null, state: "stage", stageBanner: 3, captures: 0, spells: 0, extends: 0,
    clears: [], over: false, won: false, bombPrev: false,
  };
  return g;
}

function addScore(g, v) {
  g.score += Math.round(v * g.D.mult);
  const thresholds = [400000, 1200000, 2500000];
  while (g.extends < thresholds.length && g.score >= thresholds[g.extends]) { g.extends++; g.p.lives++; g.fx.push({ kind: "text", text: "VIE EN PLUS !", x: FW / 2, y: FH / 2, t: 1.5 }); g.events.push("extend"); }
}

function drop(g, x, y, what) {
  for (const c of what) g.items.push({ x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 16, vy: -140, type: c, magnet: false });
}

function clearBullets(g, toPoints) {
  for (const b of g.bullets) {
    if (toPoints) g.items.push({ x: b.x, y: b.y, vy: 0, type: "s", magnet: true });
    g.fx.push({ kind: "pop", x: b.x, y: b.y, t: 0.25, color: b.color });
  }
  g.bullets = [];
}

function startBoss(g) {
  g.state = "boss";
  g.boss = { x: FW / 2, y: -60, tx: FW / 2, ty: 110, pi: -1, phaseT: 0, hp: 1, maxHp: 1, phases: BOSSES[g.stage], name: STAGES[g.stage].boss, enter: 1.5 };
  g.events.push("bossIn");
  nextPhase(g);
}

function nextPhase(g) {
  const b = g.boss;
  if (b.pi >= 0) {
    const ph = b.phases[b.pi];
    clearBullets(g, true);
    for (const it of g.items) it.magnet = true;
    if (ph.spell) {
      g.spells++;
      if (b.capture) {
        const bonus = Math.round((ph.survival ? 300000 : 150000) * (1 + g.stage * 0.5) * Math.max(0.3, 1 - b.phaseT / ph.time));
        addScore(g, bonus);
        g.captures++;
        g.fx.push({ kind: "text", text: `PROGRAMME RÉUSSI · +${bonus.toLocaleString("fr-FR")}`, x: FW / 2, y: 160, t: 2.2 });
        g.events.push("capture");
      } else g.fx.push({ kind: "text", text: "Programme raté…", x: FW / 2, y: 160, t: 1.5 });
    }
    drop(g, b.x, b.y, "PPpppp");
  }
  b.pi++;
  if (b.pi >= b.phases.length) {
    g.fx.push({ kind: "boom", x: b.x, y: b.y, t: 1.2 });
    addScore(g, 100000 * (g.stage + 1));
    g.boss = null;
    g.state = "clear";
    g.clearT = 3.5;
    g.clears.push(g.stage);
    g.events.push("bossDown");
    return;
  }
  const ph = b.phases[b.pi];
  b.hp = b.maxHp = ph.hp;
  b.phaseT = 0;
  b.cd = {};
  b.capture = true;
  b.heads = 0;
  if (ph.spell) g.events.push("spell");
}

function hitPlayer(g) {
  const p = g.p;
  if (p.inv > 0 || p.deadT > 0 || p.bombT > 0) return;
  p.deadT = 0.7;
  g.events.push("death");
  g.fx.push({ kind: "boom", x: p.x, y: p.y, t: 0.8 });
  if (g.boss) g.boss.capture = false;
  const lost = Math.min(p.power, 1);
  p.power -= lost;
  drop(g, p.x, p.y - 30, lost >= 1 ? "Pppp" : "pp");
}

function bomb(g) {
  const p = g.p;
  if (p.bombs <= 0 || p.bombT > 0 || p.deadT > 0) return;
  p.bombs--;
  p.bombT = 3;
  p.inv = Math.max(p.inv, 3.4);
  if (g.boss) g.boss.capture = false;
  clearBullets(g, true);
  g.events.push("bomb");
  g.fx.push({ kind: "bombwave", x: p.x, y: p.y, t: 1 });
}

/* ---------- Mise à jour ----------
   input : { left, right, up, down, focus, bomb, touchDx, touchDy } */

export function update(g, input) {
  const dt = STEP;
  g.events = [];
  g.t += dt;
  const p = g.p;
  if (g.over || g.won) return g.events;
  if (g.stageBanner > 0) g.stageBanner -= dt;

  /* --- joueur --- */
  p.inv = Math.max(0, p.inv - dt);
  if (p.bombT > 0) {
    p.bombT -= dt;
    clearBullets(g, true);
    for (const e of g.enemies) e.hp -= 60 * dt;
    if (g.boss && !g.boss.phases[g.boss.pi].survival && g.boss.enter <= 0) g.boss.hp -= 45 * dt;
  }
  if (p.deadT > 0) {
    p.deadT -= dt;
    if (p.deadT <= 0) {
      p.lives--;
      if (p.lives < 0) { g.over = true; g.events.push("gameover"); return g.events; }
      p.x = FW / 2; p.y = FH - 50; p.inv = 2.6; p.bombs = Math.max(p.bombs, 3);
      clearBullets(g, false);
    }
  } else {
    p.focus = !!input.focus;
    const sp = p.focus ? 115 : 255;
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
    p.x += mx * sp * dt + (input.touchDx || 0);
    p.y += my * sp * dt + (input.touchDy || 0);
    p.x = Math.max(8, Math.min(FW - 8, p.x));
    p.y = Math.max(12, Math.min(FH - 12, p.y));
    if (input.bomb && !g.bombPrev) bomb(g);

    // tir automatique
    p.fire -= dt;
    if (p.fire <= 0) {
      p.fire = 0.066;
      const pw = Math.min(4, Math.floor(p.power));
      g.shots.push({ x: p.x - 5, y: p.y - 10, vx: 0, vy: -900, dmg: 2.2 }, { x: p.x + 5, y: p.y - 10, vx: 0, vy: -900, dmg: 2.2 });
      for (let i = 0; i < pw; i++) {
        const side = i % 2 ? 1 : -1;
        const rank = Math.floor(i / 2) + 1;
        const ox = p.focus ? side * (8 + rank * 6) : side * (14 + rank * 12);
        const ang = p.focus ? side * 0.03 : side * (0.1 + rank * 0.12);
        g.shots.push({ x: p.x + ox, y: p.y - 4, vx: Math.sin(ang) * 820, vy: -Math.cos(ang) * 820, dmg: 1.3, opt: true });
      }
      g.events.push("shot");
    }
  }
  g.bombPrev = !!input.bomb;

  /* --- déroulement du niveau --- */
  for (const tm of g.timers) { tm.t -= dt; if (tm.t <= 0) tm.fn(); }
  g.timers = g.timers.filter((tm) => tm.t > 0);
  const S = STAGES[g.stage];
  if (g.state === "stage") {
    g.st += dt;
    while (g.wave < S.waves.length && g.st >= S.waves[g.wave][0]) { S.waves[g.wave][1](g); g.wave++; }
    if (g.st >= S.bossAt || (g.wave >= S.waves.length && !g.enemies.length && !g.timers.length && g.st > S.waves[S.waves.length - 1][0] + 4)) {
      g.enemies.forEach((e) => { e.hp = 0; });
      startBoss(g);
    }
  } else if (g.state === "clear") {
    g.clearT -= dt;
    for (const it of g.items) it.magnet = true;
    if (g.clearT <= 0) {
      if (g.practice || g.stage >= STAGES.length - 1) { g.won = true; g.events.push("win"); return g.events; }
      g.stage++;
      g.st = 0; g.wave = 0; g.state = "stage"; g.stageBanner = 3;
      g.events.push("nextStage");
    }
  }

  /* --- boss --- */
  const b = g.boss;
  if (b) {
    const ph = b.phases[b.pi];
    if (b.enter > 0) {
      b.enter -= dt;
      b.y += (110 - b.y) * 0.05;
    } else {
      b.phaseT += dt;
      ph.update(b, g, b.phaseT);
      b.x += (b.tx - b.x) * 0.04;
      b.y += (b.ty - b.y) * 0.04;
      if (b.phaseT >= ph.time) {
        if (!ph.survival) b.capture = false;  // temps écoulé : programme raté (sauf pour la survie)
        nextPhase(g);
      } else if (b.hp <= 0) nextPhase(g);
    }
  }

  /* --- ennemis --- */
  for (const e of g.enemies) {
    e.t += dt;
    [e.x, e.y] = e.path(e.t);
    if (e.hp > 0) e.fire(e, g);
  }

  /* --- tirs du joueur --- */
  const bb = g.boss;  // le boss a pu tomber juste au-dessus
  for (const s of g.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y < -20) { s.dead = true; continue; }
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      if (Math.abs(s.x - e.x) < e.r + 4 && Math.abs(s.y - e.y) < e.r + 8) { e.hp -= s.dmg; s.dead = true; break; }
    }
    if (!s.dead && bb && bb.enter <= 0 && Math.abs(s.x - bb.x) < 28 && Math.abs(s.y - bb.y) < 30) {
      s.dead = true;
      if (!bb.phases[bb.pi].survival) { bb.hp -= s.dmg; addScore(g, 10); }
    }
  }
  g.shots = g.shots.filter((s) => !s.dead);

  // ennemis abattus ou sortis
  for (const e of g.enemies) {
    if (e.hp <= 0 && !e.gone) {
      e.gone = true;
      if (g.state === "stage") { addScore(g, e.score); drop(g, e.x, e.y, e.drops); }
      g.fx.push({ kind: "boom", x: e.x, y: e.y, t: 0.4, small: e.kind !== "turret" });
      g.events.push(e.kind === "turret" ? "boom" : "kill");
    }
    if (e.t > 1 && (e.x < -60 || e.x > FW + 60 || e.y < -80 || e.y > FH + 60)) e.gone = true;
  }
  g.enemies = g.enemies.filter((e) => !e.gone);

  /* --- balles --- */
  const pr = 2.6;
  for (const bl of g.bullets) {
    bl.age += dt;
    if (bl.then && bl.age >= bl.then.at) { const f = bl.then.fn; bl.then = null; f(bl, g); }
    if (bl.acc) {
      const sp = Math.hypot(bl.vx, bl.vy) || 1;
      let ns = sp + bl.acc * dt;
      if (bl.min !== undefined) ns = Math.max(bl.min, ns);
      ns = Math.min(bl.max, ns);
      if (ns <= 0.01) { bl.vx *= 0.0001; bl.vy *= 0.0001; }
      else { bl.vx = (bl.vx / sp) * ns; bl.vy = (bl.vy / sp) * ns; }
    }
    if (bl.w) { const a = Math.atan2(bl.vy, bl.vx) + bl.w * dt; const sp = Math.hypot(bl.vx, bl.vy); bl.vx = Math.cos(a) * sp; bl.vy = Math.sin(a) * sp; }
    bl.x += bl.vx * dt; bl.y += bl.vy * dt;
    if (bl.x < -30 || bl.x > FW + 30 || bl.y < -40 || bl.y > FH + 30) { bl.dead = true; continue; }
    if (p.deadT > 0) continue;
    const d = Math.hypot(bl.x - p.x, bl.y - p.y);
    if (d < bl.r + pr) { hitPlayer(g); bl.dead = true; }
    else if (!bl.grazed && d < bl.r + 18) {
      bl.grazed = true;
      g.graze++;
      addScore(g, 200);
      g.events.push("graze");
    }
  }
  g.bullets = g.bullets.filter((bl) => !bl.dead);

  /* --- objets --- */
  const value = () => Math.round(3000 + g.graze * 8);
  for (const it of g.items) {
    if (it.type === "s") { it.magnet = true; }
    if (!it.magnet && p.deadT <= 0 && (p.y < POC || Math.hypot(it.x - p.x, it.y - p.y) < 40)) it.magnet = true;
    if (it.magnet && p.deadT <= 0) {
      const a = Math.atan2(p.y - it.y, p.x - it.x);
      it.x += Math.cos(a) * 620 * dt; it.y += Math.sin(a) * 620 * dt;
    } else {
      it.vy = Math.min(130, it.vy + 260 * dt);
      it.y += it.vy * dt;
    }
    if (it.y > FH + 20) { it.dead = true; continue; }
    if (p.deadT <= 0 && Math.hypot(it.x - p.x, it.y - p.y) < 18) {
      it.dead = true;
      if (it.type === "p") { p.power = Math.min(4, p.power + 0.05); addScore(g, 100); }
      else if (it.type === "P") { p.power = Math.min(4, p.power + 1); addScore(g, 1000); }
      else if (it.type === "s") addScore(g, 120);
      else if (it.type === "pt") { const v = p.y < POC ? value() : Math.round(value() * (1 - (p.y - POC) / FH)); addScore(g, v); g.fx.push({ kind: "num", text: String(v), x: it.x, y: it.y, t: 0.5 }); }
      if (it.type !== "s") g.events.push("item");
    }
  }
  g.items = g.items.filter((it) => !it.dead);
  if (g.items.length > 700) g.items.splice(0, g.items.length - 700);

  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter((f) => f.t > 0);
  return g.events;
}

/* ---------- Sauvegarde ---------- */

export function freshShmup() { return { best: {}, stageMax: 0, clears: 0, captures: 0, firstStage: {}, games: 0, sfx: true }; }
export function sanitizeShmup(raw) {
  const s = freshShmup();
  if (!raw || typeof raw !== "object") return s;
  for (const d of Object.keys(DIFFS)) { const v = Number(raw.best?.[d]); if (v > 0) s.best[d] = Math.floor(v); }
  s.stageMax = Math.max(0, Math.min(STAGES.length, Math.floor(Number(raw.stageMax) || 0)));
  for (const k of ["clears", "captures", "games"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  for (let i = 0; i < STAGES.length; i++) if (raw.firstStage?.[i]) s.firstStage[i] = true;
  s.sfx = raw.sfx !== false;
  return s;
}
