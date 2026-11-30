// js/fight.js — logique de « Mode Combat » (jeu de combat en 2D façon Street Fighter).
// Aucun accès à la page : ui-fight.js lit le clavier, dessine et appelle update() 60 fois par seconde.
//
// Tout est compté en images (frames), comme dans les vrais jeux de combat : chaque coup a un démarrage,
// des images actives (où il peut toucher) et une récupération. Un coup qui touche gèle l'action quelques
// images (« hitstop ») et met l'adversaire en « hitstun » : s'il est encore sonné quand le coup suivant arrive,
// c'est un combo. Certains coups normaux peuvent être « annulés » en coup spécial pendant qu'ils touchent.
//
// Directions en notation « pavé numérique », vues depuis le combattant (6 = avant, 4 = arrière, 2 = bas…) :
//   7 8 9
//   4 5 6
//   1 2 3
// Coups spéciaux : ↓↘→ + poing (236P), →↓↘ + poing (623P), ↓↙← + pied (214K), ↓↘→↓↘→ + poing (super, jauge pleine).

export const GROUND = 470;
export const ARENA_L = 40;
export const ARENA_R = 920;
const GRAV = 0.85;
const ROUND_TIME = 99;

/* ---------- Coups normaux (données de base, adaptées à chaque perso) ----------
   box : [avant, hauteur du bas, largeur, hauteur] par rapport aux pieds (ou à la hanche en l'air) */

const NORMALS = {
  lp:    { startup: 4, active: 3, recovery: 8,  dmg: 30, hitstun: 15, blockstun: 10, push: 6, box: [18, 112, 64, 24], level: "mid", cancel: true, pose: "jab", sfx: "punch" },
  hp:    { startup: 8, active: 4, recovery: 18, dmg: 72, hitstun: 21, blockstun: 16, push: 9, box: [22, 104, 82, 30], level: "mid", cancel: true, pose: "straight", sfx: "punch" },
  lk:    { startup: 7, active: 4, recovery: 16, dmg: 60, hitstun: 18, blockstun: 14, push: 9, box: [26, 62, 92, 32], level: "mid", cancel: false, pose: "kick", sfx: "kick" },
  cr_lp: { startup: 4, active: 3, recovery: 8,  dmg: 26, hitstun: 14, blockstun: 9,  push: 5, box: [18, 66, 62, 24], level: "mid", cancel: true, pose: "crjab", sfx: "punch" },
  cr_hp: { startup: 7, active: 5, recovery: 20, dmg: 68, hitstun: 22, blockstun: 15, push: 6, box: [6, 80, 60, 110], level: "mid", cancel: true, launch: true, pose: "crup", sfx: "punch" },
  cr_lk: { startup: 7, active: 4, recovery: 22, dmg: 50, hitstun: 20, blockstun: 14, push: 8, box: [24, 0, 104, 26], level: "low", cancel: false, knockdown: true, pose: "sweep", sfx: "kick" },
  j_p:   { startup: 5, active: 8, recovery: 4,  dmg: 55, hitstun: 18, blockstun: 12, push: 5, box: [10, 40, 60, 46], level: "high", cancel: false, pose: "jpunch", sfx: "punch" },
  j_k:   { startup: 6, active: 10, recovery: 4, dmg: 72, hitstun: 20, blockstun: 14, push: 6, box: [18, 10, 76, 46], level: "high", cancel: false, pose: "jkick", sfx: "kick" },
};

/* ---------- Personnages ---------- */

export const CHARS = {
  kaze: {
    name: "Kaze", title: "Ninja cyborg", hp: 1000, walk: 3.4, back: 2.7, jumpV: 15.5, jumpX: 4.4, scale: 1, dmg: 1,
    colors: { body: "#1c2a4a", trim: "#00f0ff", skin: "#e0b48a", hair: "#0b0b14", glow: "#00f0ff", legs: "#141c30" },
    specials: {
      proj: { kind: "proj", name: "Shuriken plasma", speed: 8, dmg: 80, color: "#00f0ff" },
      rise: { kind: "rise", name: "Lame ascendante", dmg: 115 },
      rush: { kind: "rush", name: "Tourbillon", speed: 7, hits: 3, dmg: 36 },
      super: { kind: "beam", name: "Tempête de shurikens", hits: 6, dmg: 44, color: "#00f0ff" },
    },
  },
  vipere: {
    name: "Vipère", title: "Tueuse à gages", hp: 900, walk: 4.0, back: 3.2, jumpV: 16, jumpX: 5, scale: 0.95, dmg: 0.9,
    colors: { body: "#3a0f2a", trim: "#ff2a6d", skin: "#c99272", hair: "#5dffb0", glow: "#5dffb0", legs: "#1d0b18" },
    specials: {
      proj: { kind: "proj", name: "Dard toxique", speed: 11, dmg: 62, color: "#5dffb0" },
      rise: { kind: "rise", name: "Morsure", dmg: 100 },
      rush: { kind: "rush", name: "Glissade venimeuse", speed: 9, hits: 2, dmg: 42, low: true },
      super: { kind: "rushsuper", name: "Mille morsures", hits: 8, dmg: 34 },
    },
  },
  brick: {
    name: "Brick", title: "Mercenaire blindé", hp: 1150, walk: 2.5, back: 2.1, jumpV: 14.5, jumpX: 3.8, scale: 1.14, dmg: 1.18,
    colors: { body: "#4a3010", trim: "#fcee0a", skin: "#8a5c3c", hair: "#222", glow: "#ff7a3d", legs: "#2a1c0c" },
    specials: {
      proj: { kind: "charge", name: "Charge blindée", speed: 9, dmg: 110 },
      rise: { kind: "rise", name: "Uppercut hydraulique", dmg: 135 },
      rush: { kind: "rush", name: "Marteau-piqueur", speed: 4, hits: 4, dmg: 34 },
      super: { kind: "rushsuper", name: "Démolition", hits: 5, dmg: 62 },
    },
  },
  colosse: {
    name: "Le Colosse", title: "Garde du corps de la tour", hp: 1450, walk: 2.7, back: 2.3, jumpV: 14.5, jumpX: 4, scale: 1.25, dmg: 1.25, boss: true,
    colors: { body: "#1a1a1a", trim: "#ff2a6d", skin: "#6e4a34", hair: "#111", glow: "#ff2a6d", legs: "#0e0e0e" },
    specials: {
      proj: { kind: "proj", name: "Missile d'épaule", speed: 7, dmg: 95, color: "#ff2a6d" },
      rise: { kind: "rise", name: "Bras-canon", dmg: 140 },
      rush: { kind: "charge", name: "Bélier", speed: 10, dmg: 120 },
      super: { kind: "beam", name: "Laser orbital", hits: 7, dmg: 48, color: "#ff2a6d" },
    },
  },
};
export const PLAYABLE = ["kaze", "vipere", "brick"];

export const AI_LEVELS = [
  { name: "Recrue", react: 26, block: 0.25, aa: 0.15, combo: 0.15, aggro: 0.35 },
  { name: "Pro", react: 16, block: 0.5, aa: 0.45, combo: 0.45, aggro: 0.5 },
  { name: "Légende", react: 9, block: 0.8, aa: 0.8, combo: 0.8, aggro: 0.6 },
];

/* ---------- Combattants ---------- */

function newFighter(charId, x, facing, side) {
  const ch = CHARS[charId];
  return {
    id: charId, ch, side, x, alt: 0, vx: 0, vy: 0, facing, hp: ch.hp, meter: 0,
    state: "idle", sf: 0, move: null, mf: 0, hits: 0, hitDone: false, jumpDir: 0,
    stun: 0, combo: 0, juggle: 0, invuln: 0, armor: false, proj: null, buf: [], prev: {}, crouch: false,
    pose: null, wins: 0, lastHit: 0,
  };
}

const H = (f) => (f.crouch || f.state === "down" ? 112 : 172) * f.ch.scale;
const W2 = (f) => 30 * f.ch.scale;

export function newMatch(p1, p2, opts = {}) {
  const m = {
    f: [newFighter(p1, 300, 1, 0), newFighter(p2, 660, -1, 1)],
    cpu: opts.cpu ?? null,       // niveau de l'IA du joueur 2 (null = deux humains)
    round: 1, phase: "intro", pf: 0, timer: ROUND_TIME, tf: 0, freeze: 0, flash: 0,
    projectiles: [], sparks: [], winner: null, matchWinner: null, events: [], superFreeze: 0, superBy: null,
    ai: { wait: 0, plan: null, hold: 0 },
  };
  return m;
}

function resetRound(m) {
  const [a, b] = m.f;
  for (const [f, x, fc] of [[a, 300, 1], [b, 660, -1]]) {
    Object.assign(f, { x, alt: 0, vx: 0, vy: 0, facing: fc, hp: f.ch.hp, state: "idle", sf: 0, move: null, mf: 0, stun: 0, combo: 0, juggle: 0, invuln: 0, proj: null, buf: [], crouch: false, armor: false });
  }
  m.projectiles = [];
  m.timer = ROUND_TIME; m.tf = 0;
  m.phase = "intro"; m.pf = 0;
  m.winner = null;
}

/* ---------- Lecture des commandes ----------
   raw : { left, right, up, down, lp, hp, lk, s1, s2, s3, sup } (touches maintenues)
   → cmd : { dir, lp, hp, lk (appuis), special } */

function dirOf(raw, facing) {
  const fwd = facing > 0 ? raw.right : raw.left;
  const back = facing > 0 ? raw.left : raw.right;
  const col = fwd && !back ? 2 : back && !fwd ? 0 : 1;
  const row = raw.up ? 2 : raw.down ? 0 : 1;
  return row * 3 + col + 1;
}

function hasMotion(buf, seq, within) {
  let i = seq.length - 1;
  for (let k = buf.length - 1; k >= 0 && buf.length - k <= within; k--) {
    if (buf[k] === seq[i]) { i--; if (i < 0) return true; }
  }
  return false;
}

export function readInput(f, raw) {
  const dir = dirOf(raw, f.facing);
  if (f.buf[f.buf.length - 1] !== dir) f.buf.push(dir);
  else f.buf.push(dir);
  if (f.buf.length > 40) f.buf.shift();
  const press = (k) => raw[k] && !f.prev[k];
  const cmd = { dir, lp: press("lp"), hp: press("hp"), lk: press("lk"), special: null };
  const punch = cmd.lp || cmd.hp;
  if ((punch && hasMotion(f.buf, [2, 3, 6, 2, 3, 6], 34)) || press("sup")) cmd.special = "super";
  else if (punch && hasMotion(f.buf, [6, 2, 3], 16)) cmd.special = "rise";
  else if (punch && hasMotion(f.buf, [2, 3, 6], 14)) cmd.special = "proj";
  else if (cmd.lk && hasMotion(f.buf, [2, 1, 4], 14)) cmd.special = "rush";
  else if (press("s1")) cmd.special = "proj";
  else if (press("s2")) cmd.special = "rise";
  else if (press("s3")) cmd.special = "rush";
  if (cmd.special) cmd.heavy = cmd.hp;
  f.prev = { ...raw };
  return cmd;
}

/* ---------- Actions ---------- */

const canAct = (f) => f.state === "idle" || f.state === "walk" || f.state === "crouch";

function startMove(m, f, name, mv) {
  f.state = "attack";
  f.move = { name, ...mv };
  f.mf = 0;
  f.hitDone = false;
  f.hits = 0;
  f.armor = false;
  m.events.push({ type: "whiff", f: f.side });
}

function startSpecial(m, f, key, heavy) {
  const sp = f.ch.specials[key];
  if (!sp) return false;
  if (key === "super") {
    if (f.meter < 100) return false;
    f.meter = 0;
    m.superFreeze = 40;
    m.superBy = f.side;
    m.events.push({ type: "super", f: f.side, name: sp.name });
  } else {
    if (sp.kind === "proj" && f.proj) return false;
    m.events.push({ type: "special", f: f.side, name: sp.name });
  }
  const s = f.ch.dmg;
  let mv;
  switch (sp.kind) {
    case "proj":
      mv = { startup: 12, active: 1, recovery: 26, dmg: 0, spawn: { speed: sp.speed * (heavy ? 1.3 : 1), dmg: sp.dmg * s, color: sp.color }, pose: "throw", special: true };
      break;
    case "rise":
      mv = { startup: 3, active: 14, recovery: 20, dmg: sp.dmg * s * (heavy ? 1.1 : 1), hitstun: 30, blockstun: 18, push: 4, box: [8, 70, 64, 110], level: "mid", knockdown: true, launch: true, rise: heavy ? 15 : 13, invulnTo: 9, pose: "uppercut", special: true, sfx: "special" };
      break;
    case "rush":
      mv = { startup: 8, active: 22, recovery: 16, dmg: sp.dmg * s, hitstun: 18, blockstun: 12, push: 2, box: [6, sp.low ? 0 : 40, 78, sp.low ? 40 : 80], level: sp.low ? "low" : "mid", multi: sp.hits, every: 6, dash: sp.speed, pose: sp.low ? "slide" : "spin", special: true, sfx: "kick" };
      break;
    case "charge":
      mv = { startup: 10, active: 20, recovery: 22, dmg: sp.dmg * s, hitstun: 26, blockstun: 16, push: 12, box: [10, 50, 70, 100], level: "mid", knockdown: true, dash: sp.speed * (heavy ? 1.2 : 1), armorTo: 18, pose: "charge", special: true, sfx: "special" };
      break;
    case "beam":
      mv = { startup: 10, active: 1, recovery: 40, dmg: 0, beam: { hits: sp.hits, dmg: sp.dmg * s, color: sp.color }, invulnTo: 12, pose: "throw", special: true, isSuper: true };
      break;
    case "rushsuper":
      mv = { startup: 8, active: 36, recovery: 24, dmg: sp.dmg * s, hitstun: 20, blockstun: 10, push: 1, box: [4, 30, 84, 120], level: "mid", multi: sp.hits, every: 4, dash: 7, invulnTo: 14, knockdown: true, pose: "spin", special: true, isSuper: true, sfx: "punch" };
      break;
    default: return false;
  }
  startMove(m, f, key, mv);
  return true;
}

function act(m, f, cmd) {
  // annulation : un coup normal qui vient de toucher peut enchaîner sur un spécial
  if (cmd.special && f.state === "attack" && f.move && f.move.cancel && f.hitDone && !f.move.special && f.mf < f.move.startup + f.move.active + 6) {
    if (startSpecial(m, f, cmd.special, cmd.heavy)) { m.events.push({ type: "cancel", f: f.side }); return; }
  }
  if (!canAct(f) && f.state !== "jump") return;
  const air = f.state === "jump";
  if (cmd.special && !air) { if (startSpecial(m, f, cmd.special, cmd.heavy)) return; }
  const btn = cmd.hp ? "hp" : cmd.lp ? "lp" : cmd.lk ? "lk" : null;
  if (btn) {
    if (air) { if (!f.airAttacked) { f.airAttacked = true; f.state = "jump"; f.move = { name: btn === "lk" ? "j_k" : "j_p", ...NORMALS[btn === "lk" ? "j_k" : "j_p"] }; f.mf = 0; f.hitDone = false; f.hits = 0; m.events.push({ type: "whiff", f: f.side }); } return; }
    const low = cmd.dir <= 3;
    const name = low ? (btn === "lk" ? "cr_lk" : btn === "hp" ? "cr_hp" : "cr_lp") : btn;
    startMove(m, f, name, NORMALS[name]);
    f.crouch = low;
    return;
  }
  if (air) return;
  // déplacements
  if (cmd.dir >= 7) {
    f.state = "jump"; f.sf = 0; f.vy = f.ch.jumpV; f.alt = 0.1; f.airAttacked = false; f.move = null;
    f.jumpDir = cmd.dir === 9 ? 1 : cmd.dir === 7 ? -1 : 0;
    f.vx = f.jumpDir * f.ch.jumpX * f.facing;
    f.crouch = false;
    return;
  }
  if (cmd.dir <= 3) { if (f.state !== "crouch") { f.state = "crouch"; f.sf = 0; } f.crouch = true; f.vx = 0; return; }
  f.crouch = false;
  if (cmd.dir === 6) { f.state = "walk"; f.vx = f.ch.walk * f.facing; }
  else if (cmd.dir === 4) { f.state = "walk"; f.vx = -f.ch.back * f.facing; }
  else { if (f.state !== "idle") f.sf = 0; f.state = "idle"; f.vx = 0; }
}

/* ---------- Touches ---------- */

function hitRect(f, mv) {
  const s = f.ch.scale;
  const [fx, by, w, h] = mv.box;
  const x0 = f.facing > 0 ? f.x + fx * s : f.x - fx * s - w * s;
  const baseAlt = f.state === "jump" ? f.alt + 40 * s : f.alt;
  return { x0, x1: x0 + w * s, a0: baseAlt + by * s, a1: baseAlt + (by + h) * s };
}
function hurtRect(f) {
  return { x0: f.x - W2(f), x1: f.x + W2(f), a0: f.alt, a1: f.alt + H(f) };
}
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.a0 < b.a1 && b.a0 < a.a1;

function isBlocking(def, cmd, level) {
  if (!cmd || !(canAct(def) || def.state === "blockstun")) return false;
  const back = cmd.dir === 4 || cmd.dir === 1;
  if (!back) return false;
  if (level === "low") return cmd.dir === 1;      // coup bas : garde accroupie
  if (level === "high") return cmd.dir === 4;     // coup sauté : garde debout
  return true;
}

function applyHit(m, att, def, mv, defCmd, fromProj = null) {
  const level = mv.level || "mid";
  if (def.invuln > 0 || def.state === "down" || def.state === "ko") return false;
  if (def.state === "air" && def.juggle >= 3) return false;   // pas de jonglage infini
  const blocked = def.alt <= 0 && isBlocking(def, defCmd, level);
  m.events.push({ type: blocked ? "block" : "hit", f: def.side, x: (att.x + def.x) / 2, alt: def.alt + H(def) * 0.6, heavy: mv.dmg > 60, sfx: mv.sfx });
  if (blocked) {
    const chip = mv.special ? mv.dmg * 0.15 : 0;
    def.hp = Math.max(1, def.hp - chip);
    def.state = "blockstun"; def.stun = mv.blockstun || 12; def.sf = 0; def.move = null;
    def.vx = (fromProj ? Math.sign(fromProj.vx) : att.facing) * (mv.push || 5) * 0.7;
    att.meter = Math.min(100, att.meter + 3);
    def.meter = Math.min(100, def.meter + 2);
    m.freeze = 3;
    return true;
  }
  if (def.armor) {  // coup encaissé sans être sonné (charge blindée)
    def.hp -= mv.dmg * 0.5;
    m.freeze = 4;
    if (def.hp <= 0) { def.hp = 0; ko(m, def, att); }
    return true;
  }
  def.combo++;
  const scale = Math.max(0.3, 1 - (def.combo - 1) * 0.12);
  const dmg = Math.round(mv.dmg * scale);
  def.hp -= dmg;
  def.lastHit = dmg;
  att.meter = Math.min(100, att.meter + 6 + dmg * 0.05);
  def.meter = Math.min(100, def.meter + 4);
  m.freeze = mv.dmg > 60 ? 7 : 5;
  def.move = null;
  def.crouch = def.state === "crouch" && !mv.launch && !mv.knockdown ? def.crouch : false;
  const dirX = fromProj ? Math.sign(fromProj.vx) : att.facing;
  if (def.hp <= 0) { def.hp = 0; ko(m, def, att); return true; }
  if (mv.launch && (def.alt > 0 || mv.knockdown) || mv.knockdown || def.alt > 0) {
    def.juggle++;
    def.state = "air";
    def.vy = def.alt > 0 ? 7 : 9;
    def.vx = dirX * 3.2;
    def.alt = Math.max(def.alt, 1);
  } else {
    def.state = "hitstun"; def.stun = mv.hitstun; def.sf = 0;
    def.vx = dirX * (mv.push || 6);
  }
  if (def.combo >= 2) m.events.push({ type: "combo", f: att.side, n: def.combo });
  return true;
}

function ko(m, def, att) {
  def.state = "ko"; def.vy = 10; def.vx = att.facing * 4; def.alt = Math.max(1, def.alt); def.sf = 0;
  m.phase = "ko"; m.pf = 0;
  m.winner = att.side;
  m.events.push({ type: "ko", f: def.side });
}

/* ---------- Mise à jour d'une image ---------- */

export function update(m, raw1, raw2) {
  m.events = [];
  const [a, b] = m.f;
  m.flash = Math.max(0, m.flash - 1);

  if (m.phase === "intro") {
    m.pf++;
    if (m.pf === 1) m.events.push({ type: "round", n: m.round });
    if (m.pf === 70) m.events.push({ type: "fight" });
    if (m.pf >= 90) m.phase = "fight";
    for (const f of m.f) { f.sf++; poseTick(f); }
    readInput(a, raw1 || {}); readInput(b, raw2 || {});
    return m.events;
  }
  if (m.phase === "matchEnd") { for (const f of m.f) f.sf++; return m.events; }

  // commandes
  const cmd1 = readInput(a, raw1 || {});
  const cmd2 = m.cpu !== null ? cpuCmd(m, b, a) : readInput(b, raw2 || {});

  if (m.superFreeze > 0) { m.superFreeze--; m.flash = Math.max(m.flash, 2); return m.events; }
  if (m.freeze > 0) { m.freeze--; return m.events; }

  if (m.phase === "fight") {
    m.tf++;
    if (m.tf % 60 === 0) {
      m.timer--;
      if (m.timer <= 0) {
        m.timer = 0;
        const ra = a.hp / a.ch.hp, rb = b.hp / b.ch.hp;
        m.winner = ra === rb ? null : ra > rb ? 0 : 1;
        m.phase = "ko"; m.pf = 0;
        m.events.push({ type: "timeup" });
      }
    }
    act(m, a, cmd1);
    act(m, b, cmd2);
  }

  for (const f of m.f) stepFighter(m, f);

  // les deux combattants ne se traversent pas
  const dx = b.x - a.x;
  const minD = W2(a) + W2(b) - 6;
  if (Math.abs(dx) < minD && a.alt < 90 && b.alt < 90) {
    const push = (minD - Math.abs(dx)) / 2;
    const s = dx >= 0 ? 1 : -1;
    a.x -= s * push; b.x += s * push;
  }
  for (const f of m.f) f.x = Math.max(ARENA_L, Math.min(ARENA_R, f.x));
  // se faire face (au sol, hors attaque)
  for (const [f, o] of [[a, b], [b, a]]) {
    if ((canAct(f) || f.state === "blockstun") && f.alt <= 0) f.facing = o.x >= f.x ? 1 : -1;
  }

  // coups au corps à corps
  if (m.phase === "fight") {
    for (const [att, def, dcmd] of [[a, b, cmd2], [b, a, cmd1]]) {
      const mv = att.move;
      if (!mv || !mv.box) continue;
      const activeStart = mv.startup, activeEnd = mv.startup + mv.active;
      if (att.mf < activeStart || att.mf >= activeEnd) continue;
      if (mv.multi) {
        if (att.hits >= mv.multi || (att.mf - activeStart) % mv.every !== 0) continue;
      } else if (att.hitDone) continue;
      if (overlap(hitRect(att, mv), hurtRect(def))) {
        if (applyHit(m, att, def, mv, dcmd)) { att.hitDone = true; att.hits++; }
      }
    }
  }

  // projectiles
  for (const p of m.projectiles) {
    p.x += p.vx;
    p.life--;
    const owner = m.f[p.side];
    const def = m.f[1 - p.side];
    if (p.beam) {
      p.x = owner.x + owner.facing * 40;
      if (p.life % 5 === 0 && p.hits < p.beam.hits) {
        const r = { x0: Math.min(p.x, p.x + owner.facing * 900), x1: Math.max(p.x, p.x + owner.facing * 900), a0: p.alt - 40, a1: p.alt + 40 };
        if (overlap(r, hurtRect(def))) {
          p.hits++;
          applyHit(m, owner, def, { dmg: p.beam.dmg, hitstun: 16, blockstun: 8, push: 2, level: "mid", special: true, knockdown: p.hits >= p.beam.hits, sfx: "punch" }, def === a ? cmd1 : cmd2, { vx: owner.facing });
        }
      }
      continue;
    }
    if (p.x < -60 || p.x > 1020) p.life = 0;
    if (p.life > 0 && overlap({ x0: p.x - 18, x1: p.x + 18, a0: p.alt - 18, a1: p.alt + 18 }, hurtRect(def))) {
      if (applyHit(m, owner, def, { dmg: p.dmg, hitstun: 22, blockstun: 14, push: 7, level: "mid", special: true, sfx: "special" }, def === a ? cmd1 : cmd2, p)) p.life = 0;
    }
  }
  // deux projectiles qui se croisent s'annulent
  for (const p of m.projectiles) for (const q of m.projectiles) {
    if (p !== q && p.side !== q.side && !p.beam && !q.beam && p.life > 0 && q.life > 0 && Math.abs(p.x - q.x) < 30) { p.life = q.life = 0; m.events.push({ type: "clash", x: p.x, alt: p.alt }); }
  }
  m.projectiles = m.projectiles.filter((p) => p.life > 0);
  for (const f of m.f) if (f.proj && f.proj.life <= 0) f.proj = null;

  // fin de round
  if (m.phase === "ko") {
    m.pf++;
    if (m.pf === 150) {
      if (m.winner !== null) m.f[m.winner].wins++;
      else { a.wins++; b.wins++; }          // égalité : un point chacun
      const over = a.wins >= 2 || b.wins >= 2;
      if (over) {
        m.matchWinner = a.wins === b.wins ? null : a.wins > b.wins ? 0 : 1;
        m.phase = "matchEnd"; m.pf = 0;
        m.events.push({ type: "matchEnd", winner: m.matchWinner });
      } else { m.round++; resetRound(m); }
    } else if (m.pf === 60 && m.winner !== null) {
      const w = m.f[m.winner];
      if (w.state !== "ko") { w.state = "win"; w.sf = 0; w.move = null; w.vx = 0; }
    }
  }
  return m.events;
}

function stepFighter(m, f) {
  f.sf++;
  if (f.invuln > 0) f.invuln--;
  const mv = f.move;

  if (f.state === "attack" && mv) {
    f.mf++;
    if (mv.invulnTo) f.invuln = f.mf < mv.invulnTo ? 2 : f.invuln;
    f.armor = !!(mv.armorTo && f.mf < mv.armorTo);
    if (mv.dash && f.mf >= mv.startup && f.mf < mv.startup + mv.active) f.vx = mv.dash * f.facing;
    else if (mv.dash) f.vx *= 0.7;
    else if (f.alt <= 0) f.vx *= 0.6;
    if (mv.rise && f.mf === mv.startup) { f.vy = mv.rise; f.alt = 0.1; f.vx = 2.2 * f.facing; }
    if (mv.spawn && f.mf === mv.startup) {
      const p = { side: f.side, x: f.x + f.facing * 50 * f.ch.scale, alt: 110 * f.ch.scale, vx: mv.spawn.speed * f.facing, dmg: mv.spawn.dmg, color: mv.spawn.color, life: 200 };
      m.projectiles.push(p); f.proj = p;
      m.events.push({ type: "proj", f: f.side });
    }
    if (mv.beam && f.mf === mv.startup) {
      m.projectiles.push({ side: f.side, x: f.x, alt: 110 * f.ch.scale, vx: 0, beam: mv.beam, hits: 0, life: 40, color: mv.beam.color });
      m.events.push({ type: "beam", f: f.side });
    }
    const total = mv.startup + mv.active + mv.recovery;
    if (f.mf >= total && f.alt <= 0) { f.state = f.crouch ? "crouch" : "idle"; f.move = null; f.sf = 0; f.vx = 0; }
  } else if (f.state === "jump" && f.move) {
    f.mf++;
    if (f.mf >= f.move.startup + f.move.active + f.move.recovery) f.move = null;
  } else if (f.state === "hitstun" || f.state === "blockstun") {
    f.stun--;
    f.vx *= 0.82;
    if (f.stun <= 0) { f.state = f.crouch ? "crouch" : "idle"; f.sf = 0; f.vx = 0; }
  } else if (f.state === "down") {
    f.vx *= 0.8;
    if (f.sf > 42) { f.state = "getup"; f.sf = 0; f.invuln = 18; }
  } else if (f.state === "getup") {
    if (f.sf > 16) { f.state = "idle"; f.sf = 0; f.combo = 0; f.juggle = 0; }
  }
  if (canAct(f) && f.state !== "attack") f.combo = 0, f.juggle = 0;

  // physique
  f.x += f.vx;
  if (f.alt > 0 || f.vy > 0) {
    f.alt += f.vy;
    f.vy -= GRAV;
    if (f.alt <= 0) {
      f.alt = 0; f.vy = 0;
      if (f.state === "air") { f.state = "down"; f.sf = 0; f.invuln = 50; f.vx *= 0.4; m.events.push({ type: "land", heavy: true, x: f.x }); }
      else if (f.state === "ko") { f.vx = 0; m.events.push({ type: "land", heavy: true, x: f.x }); }
      else if (f.state === "jump") { f.state = "idle"; f.sf = 0; f.vx = 0; f.move = null; m.events.push({ type: "land", x: f.x }); }
      else if (f.state === "attack" && f.move?.rise) { f.vx = 0; }
    }
  } else if (f.state === "ko") f.vx *= 0.85;
  poseTick(f);
}

function poseTick() { /* la pose est calculée côté affichage */ }

/* ---------- Intelligence artificielle ----------
   Elle « voit » l'adversaire avec un temps de réaction, puis choisit : avancer, reculer, garder,
   sauter, tirer un projectile, contrer un saut, ou frapper et enchaîner sur un spécial si le coup touche. */

function cpuCmd(m, me, op) {
  const L = AI_LEVELS[m.cpu] || AI_LEVELS[1];
  const ai = m.ai;
  const cmd = { dir: 5, lp: false, hp: false, lk: false, special: null };
  if (m.phase !== "fight") return cmd;
  const d = Math.abs(op.x - me.x);
  const rnd = Math.random;

  // annuler un coup qui vient de toucher en spécial (combo)
  if (me.state === "attack" && me.move?.cancel && me.hitDone && !ai.comboTried) {
    ai.comboTried = true;
    if (rnd() < L.combo) { cmd.special = me.meter >= 100 && rnd() < 0.5 ? "super" : rnd() < 0.5 ? "proj" : "rise"; cmd.heavy = true; return cmd; }
  }
  if (me.state !== "attack") ai.comboTried = false;

  // garder : l'adversaire attaque et sera à portée
  const opAttacking = (op.state === "attack" && op.move && op.mf < op.move.startup + op.move.active) || (op.state === "jump" && op.move);
  const projComing = m.projectiles.some((p) => p.side !== me.side && Math.sign(me.x - p.x) === Math.sign(p.vx || op.facing) && Math.abs(p.x - me.x) < 260);
  if ((opAttacking && d < 240) || projComing) {
    if (ai.blockDecided === undefined || ai.blockFor !== op.sf + (op.move?.name || "")) {
      ai.blockFor = op.sf + (op.move?.name || "");
      ai.blockDecided = rnd() < L.block;
    }
    if (ai.blockDecided) {
      const low = op.move?.level === "low";
      cmd.dir = low ? 1 : 4;
      return cmd;
    }
  } else ai.blockDecided = undefined;

  // contrer un saut
  if (op.state === "jump" && op.vy < 4 && d < 200 && canAct(me)) {
    if (ai.aaFor !== op.sf - (op.sf % 100)) { ai.aaFor = op.sf - (op.sf % 100); ai.aaYes = rnd() < L.aa; }
    if (ai.aaYes && op.alt < 150) { if (rnd() < 0.6) { cmd.special = "rise"; cmd.heavy = true; } else { cmd.dir = 2; cmd.hp = true; } return cmd; }
  }

  // temps de réaction entre deux décisions
  if (ai.wait > 0) { ai.wait--; return ai.plan || cmd; }
  ai.wait = L.react + Math.floor(rnd() * 10);
  const plan = { dir: 5, lp: false, hp: false, lk: false, special: null };
  const r = rnd();
  if (me.meter >= 100 && d < 400 && r < 0.25) plan.special = "super";
  else if (d > 360) {
    if (r < 0.35 && !me.proj) plan.special = "proj";
    else if (r < 0.35 + L.aggro) plan.dir = 6;
    else if (r < 0.9) plan.dir = 9;
    else plan.dir = 5;
  } else if (d > 140) {
    if (r < 0.2 && !me.proj) plan.special = "proj";
    else if (r < 0.2 + L.aggro * 0.8) plan.dir = 6;
    else if (r < 0.75) plan.dir = 9;
    else if (r < 0.85) plan.special = "rush";
    else plan.dir = 4;
  } else {
    if (r < 0.28) plan.lp = true;
    else if (r < 0.45) { plan.dir = 2; plan.lk = true; }
    else if (r < 0.62) plan.hp = true;
    else if (r < 0.72) plan.lk = true;
    else if (r < 0.8) { plan.dir = 2; plan.lp = true; }
    else if (r < 0.88) plan.dir = 4;
    else plan.special = "rush";
  }
  // le plan d'attaque ne s'applique qu'une fois, ensuite on garde la direction
  ai.plan = { dir: plan.dir, lp: false, hp: false, lk: false, special: null };
  if (plan.dir >= 7) ai.plan.dir = 5;
  return plan;
}

/* ---------- Sauvegarde ---------- */

export function freshFight() { return { wins: 0, losses: 0, arcade: 0, arcadeBest: 0, perChar: {}, bossWins: 0, sfx: true }; }
export function sanitizeFight(raw) {
  const s = freshFight();
  if (!raw || typeof raw !== "object") return s;
  for (const k of ["wins", "losses", "arcade", "arcadeBest", "bossWins"]) s[k] = Math.max(0, Math.floor(Number(raw[k]) || 0));
  for (const c of PLAYABLE) { const v = Number(raw.perChar?.[c]); if (v > 0) s.perChar[c] = Math.floor(v); }
  s.sfx = raw.sfx !== false;
  return s;
}
