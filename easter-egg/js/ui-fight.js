// js/ui-fight.js — interface de « Mode Combat » (la logique est dans fight.js).
// Les combattants sont dessinés au canvas comme des squelettes : chaque pose donne l'angle du buste, des bras
// et des jambes, et l'affichage glisse d'une pose à l'autre. Les pieds restent posés au sol : la hauteur de
// la hanche est calculée à partir de la longueur des jambes pliées.
//
// Commandes (solo) : ZQSD / WASD / flèches · J poing léger · K poing fort · L pied
//   Spéciaux : ↓↘→ + poing · →↓↘ + poing · ↓↙← + pied · ↓↘→↓↘→ + poing (super) — ou raccourcis U, I, O et P.
// À deux : joueur 1 = ZQSD + F G H (spéciaux R T Y, super E) ; joueur 2 = flèches + J K L (U I O, super P).

import * as F from "./fight.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const G = F.GROUND;

/* ---------- Poses (angles en degrés : 0 = vers le bas, positif = vers l'avant) ---------- */

const BASE = { lean: 6, head: 0, a1u: 40, a1l: 150, a2u: 25, a2l: 140, l1u: 18, l1l: -6, l2u: -16, l2l: -24, rot: 0 };
const POSES = {
  idle: {},
  crouch: { lean: 18, a1u: 55, a1l: 150, a2u: 40, a2l: 140, l1u: 85, l1l: -15, l2u: 62, l2l: -40 },
  jump: { lean: 0, a1u: 60, a1l: 150, a2u: 40, a2l: 130, l1u: 80, l1l: -20, l2u: 45, l2l: -60 },
  jab: { lean: 10, a1u: 88, a1l: 90, a2u: 35, a2l: 140, l1u: 25, l1l: 0, l2u: -22, l2l: -26 },
  straight: { lean: 20, a1u: 92, a1l: 92, a2u: 5, a2l: 70, l1u: 32, l1l: 6, l2u: -30, l2l: -30 },
  kick: { lean: -20, a1u: 40, a1l: 140, a2u: -20, a2l: 30, l1u: 100, l1l: 93, l2u: -8, l2l: -8 },
  crjab: { lean: 18, a1u: 88, a1l: 88, a2u: 40, a2l: 140, l1u: 85, l1l: -15, l2u: 62, l2l: -40 },
  crup: { lean: 0, a1u: 168, a1l: 178, a2u: 30, a2l: 100, l1u: 50, l1l: -10, l2u: 30, l2l: -30 },
  sweep: { lean: 38, a1u: 70, a1l: 100, a2u: 40, a2l: 150, l1u: 93, l1l: 95, l2u: 82, l2l: -40 },
  jpunch: { lean: 15, a1u: 55, a1l: 50, a2u: 30, a2l: 120, l1u: 80, l1l: -20, l2u: 45, l2l: -60 },
  jkick: { lean: -12, a1u: 50, a1l: 140, a2u: 10, a2l: 120, l1u: 72, l1l: 62, l2u: 30, l2l: -50 },
  uppercut: { lean: -5, a1u: 175, a1l: 180, a2u: 20, a2l: 60, l1u: 30, l1l: 10, l2u: -10, l2l: -45 },
  spin: { lean: 0, a1u: 90, a1l: 90, a2u: -90, a2l: -90, l1u: 22, l1l: 0, l2u: -22, l2l: 0 },
  slide: { lean: -40, a1u: -30, a1l: -10, a2u: -40, a2l: -20, l1u: 96, l1l: 96, l2u: 70, l2l: 30 },
  charge: { lean: 38, a1u: 70, a1l: 120, a2u: 40, a2l: 120, l1u: 42, l1l: 0, l2u: -45, l2l: -40 },
  throw: { lean: 12, a1u: 90, a1l: 90, a2u: 84, a2l: 88, l1u: 30, l1l: 4, l2u: -30, l2l: -28 },
  hit: { lean: -24, head: -20, a1u: -10, a1l: 30, a2u: -30, a2l: 20 },
  block: { lean: -4, a1u: 70, a1l: 170, a2u: 60, a2l: 165 },
  crblock: { lean: 6, a1u: 70, a1l: 170, a2u: 60, a2l: 165, l1u: 85, l1l: -15, l2u: 62, l2l: -40 },
  win: { lean: -4, a1u: 175, a1l: 178, a2u: 20, a2l: 40 },
  air: { lean: -30, a1u: -40, a1l: -20, a2u: -60, a2l: -30, l1u: 40, l1l: 10, l2u: 10, l2l: -10, rot: -50 },
  down: { lean: 0, a1u: 20, a1l: 30, a2u: -10, a2l: 0, l1u: 6, l1l: 0, l2u: -6, l2l: 0, rot: -90 },
};

function targetPose(f, t) {
  const st = f.state;
  let name = "idle";
  if (st === "crouch" || st === "getup") name = "crouch";
  else if (st === "jump") name = f.move ? f.move.pose : "jump";
  else if (st === "attack") name = f.move?.pose || "jab";
  else if (st === "hitstun") name = "hit";
  else if (st === "blockstun") name = f.crouch ? "crblock" : "block";
  else if (st === "air") name = "air";
  else if (st === "down" || st === "ko") name = f.alt > 0 && st === "ko" ? "air" : "down";
  else if (st === "win") name = "win";
  const p = { ...BASE, ...POSES[name] };
  // anticipation : pendant le démarrage d'un coup, le geste n'est pas encore lancé
  if (st === "attack" && f.move && f.mf < f.move.startup && name !== "spin" && name !== "charge" && name !== "slide") {
    p.a1u = (p.a1u + BASE.a1u) / 2; p.a1l = (p.a1l + BASE.a1l) / 2;
  }
  if (st === "walk") {
    const s = Math.sin(t * 0.22) * 22;
    p.l1u = 14 + s; p.l1l = -8 + Math.max(0, s) * 0.6; p.l2u = -12 - s; p.l2l = -20 + Math.max(0, -s) * 0.6;
  }
  if (st === "idle" || st === "crouch") p.a1u += Math.sin(t * 0.08) * 3;
  if (name === "spin" && Math.floor(t / 4) % 2) { [p.a1u, p.a2u] = [p.a2u, p.a1u]; [p.a1l, p.a2l] = [p.a2l, p.a1l]; }
  return p;
}

/* ---------- Décors ---------- */

const STAGES = [
  { name: "Ruelle de Kabuki", sky: ["#12051f", "#3a0a3a"], neon: ["#ff2a6d", "#00f0ff", "#fcee0a"] },
  { name: "Docks de Pacifica", sky: ["#04101f", "#0a3a4a"], neon: ["#5dffb0", "#00f0ff", "#ff7a3d"] },
  { name: "Sommet de la tour", sky: ["#1a0505", "#4a1010"], neon: ["#ff2a6d", "#fcee0a", "#ffffff"] },
];

export function createFightUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let m = null;
  let screen = "menu";          // menu · fight · end
  let mode = "arcade";          // arcade · cpu · versus
  let pick1 = "kaze";
  let pick2 = "vipere";
  let level = 1;
  let ladder = null;            // arcade : { opponents, idx }
  let stageIdx = 0;
  let bgCache = {};
  let announce = null;          // { text, t, color }
  let shake = 0;
  let sparks = [];
  const comboShow = [null, null];
  const poses = [null, null];
  const keys = new Set();
  const touch = {};
  let result = null;

  const sv = () => wallet.data.fight;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette HTML ---------- */

  const canvas = h("canvas", { class: "fc-canvas", tabindex: "0", "aria-label": "Mode Combat : écran de jeu" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  let ctx = canvas.getContext("2d");   // « let » : les portraits empruntent la même fonction de dessin
  const tb = (label, key, cls = "") => {
    const b = h("button", { class: `fc-tbtn ${cls}`, type: "button" }, label);
    const set = (v) => (e) => { e.preventDefault(); touch[key] = v; b.classList.toggle("is-on", v); };
    b.addEventListener("pointerdown", set(true));
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, set(false));
    return b;
  };
  const touchEl = h("div", { class: "fc-touch" },
    h("div", { class: "fc-tpad" }, tb("◀", "left"), h("div", { class: "fc-tcol" }, tb("▲", "up"), tb("▼", "down")), tb("▶", "right")),
    h("div", { class: "fc-tpad" }, tb("Poing", "lp"), tb("Fort", "hp"), tb("Pied", "lk"), tb("Spécial", "s1", "is-sp"), tb("Super", "sup", "is-sp")));
  const stage = h("div", { class: "fc-stage chamfer" }, canvas, touchEl);
  const panelEl = h("div", { class: "fc-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Jeu de combat en 2D façon Street Fighter, en 2 rounds gagnants. ZQSD (ou flèches) pour bouger, sauter et s'accroupir · J poing léger · K poing fort · L pied. ",
      "Recule pour garder (accroupi contre les coups bas). Spéciaux : ↓↘→ + poing (projectile), →↓↘ + poing (coup montant), ↓↙← + pied (ruée), ↓↘→↓↘→ + poing quand la jauge est pleine (super). ",
      "Raccourcis : U, I, O pour les spéciaux et P pour le super. Un coup normal qui touche peut s'enchaîner sur un spécial : c'est un combo."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Clavier ---------- */

  // touches de chaque joueur selon le mode
  const MAP_SOLO = {
    z: "up", w: "up", arrowup: "up", s: "down", arrowdown: "down", q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right",
    j: "lp", f: "lp", k: "hp", g: "hp", l: "lk", h: "lk", u: "s1", i: "s2", o: "s3", p: "sup",
  };
  const MAP_P1 = { z: "up", w: "up", s: "down", q: "left", a: "left", d: "right", f: "lp", g: "hp", h: "lk", r: "s1", t: "s2", y: "s3", e: "sup" };
  const MAP_P2 = { arrowup: "up", arrowdown: "down", arrowleft: "left", arrowright: "right", j: "lp", k: "hp", l: "lk", u: "s1", i: "s2", o: "s3", p: "sup" };

  function keyTarget(k) {
    if (mode !== "versus") return MAP_SOLO[k] ? ["1", MAP_SOLO[k]] : null;
    if (MAP_P1[k]) return ["1", MAP_P1[k]];
    if (MAP_P2[k]) return ["2", MAP_P2[k]];
    return null;
  }
  document.addEventListener("keydown", (e) => {
    if (!active || screen !== "fight" || e.target.closest?.("input, textarea, select")) return;
    const t = keyTarget(e.key.toLowerCase());
    if (t) { keys.add(t.join(":")); e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const t = keyTarget(e.key.toLowerCase()); if (t) keys.delete(t.join(":")); });
  window.addEventListener("blur", () => keys.clear());

  const rawFor = (p) => {
    const r = {};
    for (const k of ["up", "down", "left", "right", "lp", "hp", "lk", "s1", "s2", "s3", "sup"]) r[k] = keys.has(`${p}:${k}`) || (p === "1" && !!touch[k]);
    return r;
  };

  /* ---------- Dessin des combattants ---------- */

  function drawFighter(f, pose, t) {
    const s = f.ch.scale;
    const c = f.ch.colors;
    const d = f.facing;
    const TH = 46 * s, SH = 46 * s, TO = 64 * s, UA = 34 * s, FA = 32 * s, HR = 13 * s;
    const rad = (a) => (a * Math.PI) / 180;
    const vec = (a, len) => [d * Math.sin(rad(a)) * len, Math.cos(rad(a)) * len];
    // hauteur de la hanche : les pieds touchent le sol
    const legH = (u, l) => TH * Math.cos(rad(u)) + SH * Math.cos(rad(l));
    const hipH = Math.max(legH(pose.l1u, pose.l1l), legH(pose.l2u, pose.l2l), 20 * s);
    const lying = Math.abs(pose.rot) > 1;
    const footY = G - f.alt;
    let hip = [f.x, footY - (lying ? 24 * s : hipH)];

    ctx.save();
    if (lying) {
      // allongé : on tourne tout le corps autour de la hanche
      ctx.translate(hip[0], hip[1]);
      ctx.rotate(rad(pose.rot) * d);
      ctx.translate(-hip[0], -hip[1]);
    }
    // ombre au sol
    if (!lying) {
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath(); ctx.ellipse(f.x, G + 4, 42 * s * Math.max(0.4, 1 - f.alt / 300), 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    const sh = [hip[0] + d * Math.sin(rad(pose.lean)) * TO, hip[1] - Math.cos(rad(pose.lean)) * TO];
    const limb = (from, a1, l1, a2, l2, w, col, joint) => {
      const k = [from[0] + vec(a1, l1)[0], from[1] + vec(a1, l1)[1]];
      const e = [k[0] + vec(a2, l2)[0], k[1] + vec(a2, l2)[1]];
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(k[0], k[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
      if (joint) { ctx.fillStyle = joint; ctx.beginPath(); ctx.arc(e[0], e[1], w * 0.55, 0, Math.PI * 2); ctx.fill(); }
      return e;
    };
    const dark = (col) => shade(col, -0.35);
    // jambe et bras arrière (plus sombres)
    limb(hip, pose.l2u, TH, pose.l2l, SH, 15 * s, dark(c.legs), dark(c.legs));
    limb([sh[0] - d * 4 * s, sh[1] + 4 * s], pose.a2u, UA, pose.a2l, FA, 12 * s, dark(c.body), dark(c.skin));
    // buste
    ctx.strokeStyle = c.body; ctx.lineWidth = 32 * s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hip[0], hip[1] - 6 * s); ctx.lineTo(sh[0], sh[1] + 6 * s); ctx.stroke();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3 * s; ctx.shadowColor = c.glow; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(hip[0] + d * 6 * s, hip[1] - 4 * s); ctx.lineTo(sh[0] + d * 6 * s, sh[1] + 8 * s); ctx.stroke();
    ctx.shadowBlur = 0;
    // ceinture
    ctx.fillStyle = c.trim; ctx.fillRect(hip[0] - 15 * s, hip[1] - 8 * s, 30 * s, 5 * s);
    // détails par personnage
    if (f.id === "brick" || f.id === "colosse") {
      ctx.fillStyle = c.trim;
      ctx.beginPath(); ctx.ellipse(sh[0], sh[1] + 2 * s, 22 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    // tête
    const neck = rad(pose.lean + pose.head);
    const hc = [sh[0] + d * Math.sin(neck) * (HR + 6 * s), sh[1] - Math.cos(neck) * (HR + 6 * s)];
    if (f.id === "vipere") {
      // queue de cheval qui flotte
      ctx.strokeStyle = c.hair; ctx.lineWidth = 7 * s;
      ctx.beginPath(); ctx.moveTo(hc[0] - d * 8 * s, hc[1] - 6 * s);
      ctx.quadraticCurveTo(hc[0] - d * 30 * s, hc[1] - 4 * s + Math.sin(t * 0.2) * 5, hc[0] - d * 34 * s, hc[1] + 22 * s); ctx.stroke();
    }
    if (f.id === "kaze") {
      // écharpe
      ctx.strokeStyle = c.trim; ctx.lineWidth = 5 * s;
      ctx.beginPath(); ctx.moveTo(sh[0], sh[1]);
      ctx.quadraticCurveTo(sh[0] - d * 26 * s, sh[1] + Math.sin(t * 0.25) * 6, sh[0] - d * 46 * s, sh[1] + 10 * s + Math.sin(t * 0.3) * 8); ctx.stroke();
    }
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(hc[0], hc[1], HR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(hc[0] - d * 2 * s, hc[1] - 3 * s, HR, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    // visière / yeux lumineux
    ctx.fillStyle = c.glow; ctx.shadowColor = c.glow; ctx.shadowBlur = 8;
    if (f.id === "kaze" || f.id === "colosse") ctx.fillRect(hc[0] + (d > 0 ? 0 : -HR), hc[1] - 3 * s, HR, 4 * s);
    else ctx.fillRect(hc[0] + d * 5 * s - 2 * s, hc[1] - 2 * s, 4 * s, 3 * s);
    ctx.shadowBlur = 0;
    if (f.id === "brick") { ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(hc[0], hc[1] - 2 * s, HR + 1, Math.PI, 0); ctx.fill(); }
    // jambe et bras avant
    limb(hip, pose.l1u, TH, pose.l1l, SH, 16 * s, c.legs, c.legs);
    const fist = limb([sh[0] + d * 4 * s, sh[1] + 4 * s], pose.a1u, UA, pose.a1l, FA, 13 * s, c.body, c.skin);
    // traînée lumineuse sur un coup actif
    if (f.state === "attack" && f.move && f.mf >= f.move.startup && f.mf < f.move.startup + f.move.active && f.move.box) {
      ctx.fillStyle = c.glow; ctx.globalAlpha = 0.6; ctx.shadowColor = c.glow; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(fist[0], fist[1], 9 * s, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    ctx.restore();
    // armure de la charge : halo
    if (f.armor) { ctx.strokeStyle = "rgba(255,122,61,.8)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, G - f.alt - 90 * s, 50 * s, 100 * s, 0, 0, Math.PI * 2); ctx.stroke(); }
    // clignotement au relevé
    if (f.state === "getup" && Math.floor(t / 3) % 2) { ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(f.x - 40, G - 180, 80, 180); }
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v * k : (255 - v) * k))));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  function lerpPose(cur, tgt, k) {
    if (!cur) return { ...tgt };
    const out = {};
    for (const key of Object.keys(tgt)) out[key] = cur[key] + (tgt[key] - cur[key]) * k;
    return out;
  }

  /* ---------- Décor ---------- */

  function bgFor(i) {
    if (bgCache[i]) return bgCache[i];
    const S = STAGES[i];
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 0, G);
    gr.addColorStop(0, S.sky[0]); gr.addColorStop(1, S.sky[1]);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // immeubles lointains
    let seed = i * 97 + 13;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let layer = 0; layer < 2; layer++) {
      for (let bx = -20; bx < W; ) {
        const bw = 50 + rnd() * 80, bh = (layer ? 180 : 120) + rnd() * (layer ? 160 : 120);
        x.fillStyle = layer ? "#0b0812" : "#140e22";
        x.fillRect(bx, G - 60 - bh, bw, bh + 60);
        for (let wy = G - 50 - bh; wy < G - 70; wy += 12) for (let wx = bx + 6; wx < bx + bw - 6; wx += 10) {
          if (rnd() < 0.3) { x.fillStyle = S.neon[Math.floor(rnd() * 3)]; x.globalAlpha = 0.25 + rnd() * 0.4; x.fillRect(wx, wy, 4, 5); x.globalAlpha = 1; }
        }
        bx += bw + rnd() * 10;
      }
    }
    // enseignes
    const signs = ["RIPPERDOC", "拳 DOJO", "BAR 24/7", "NOODLES", "CHROME"];
    for (let k = 0; k < 3; k++) {
      const sx = 80 + k * 300 + rnd() * 60, sy = 120 + rnd() * 120;
      const col = S.neon[k % 3];
      x.font = "700 28px Rajdhani, sans-serif"; x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 18;
      x.strokeStyle = col; x.lineWidth = 2; x.strokeRect(sx - 8, sy - 30, x.measureText(signs[(i + k) % 5]).width + 16, 40);
      x.fillText(signs[(i + k) % 5], sx, sy);
      x.shadowBlur = 0;
    }
    // sol
    const fg = x.createLinearGradient(0, G, 0, H);
    fg.addColorStop(0, "#1a1626"); fg.addColorStop(1, "#06050a");
    x.fillStyle = fg; x.fillRect(0, G, W, H - G);
    x.strokeStyle = S.neon[0]; x.globalAlpha = 0.5; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, G); x.lineTo(W, G); x.stroke();
    x.globalAlpha = 0.15;
    for (let k = -10; k <= 10; k++) { x.beginPath(); x.moveTo(W / 2 + k * 40, G); x.lineTo(W / 2 + k * 140, H); x.stroke(); }
    x.globalAlpha = 1;
    bgCache[i] = c;
    return c;
  }

  function drawCrowd(t) {
    // spectateurs en ombres chinoises, qui sautillent
    ctx.fillStyle = "#07060c";
    for (let i = 0; i < 26; i++) {
      const x = i * 38 + (i % 3) * 7;
      const bob = Math.abs(Math.sin(t * 0.08 + i)) * (m && m.phase === "ko" ? 8 : 3);
      const hgt = 60 + (i * 13) % 25;
      ctx.beginPath(); ctx.arc(x, G - hgt - 8 - bob, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 12, G - hgt - bob, 24, hgt);
    }
  }

  /* ---------- Affichage d'une image ---------- */

  function render() {
    const t = performance.now() / 16.67;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    if (shake > 0 && !prefersReducedMotion()) ctx.translate((Math.random() - 0.5) * 12 * shake, (Math.random() - 0.5) * 8 * shake);
    ctx.drawImage(bgFor(stageIdx), 0, 0);
    ctx.globalAlpha = 0.85; drawCrowd(t); ctx.globalAlpha = 1;
    // super : l'écran s'assombrit
    if (m.superFreeze > 0) { ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, 0, W, H); }

    // projectiles
    for (const p of m.projectiles) {
      const y = G - p.alt;
      const owner = m.f[p.side];
      if (p.beam) {
        const d = owner.facing;
        const x0 = owner.x + d * 40;
        const fl = 0.7 + Math.random() * 0.3;
        ctx.fillStyle = p.color; ctx.globalAlpha = 0.35 * fl; ctx.shadowColor = p.color; ctx.shadowBlur = 30;
        ctx.fillRect(Math.min(x0, x0 + d * 960), y - 34, 960, 68);
        ctx.globalAlpha = 0.9 * fl; ctx.fillStyle = "#fff";
        ctx.fillRect(Math.min(x0, x0 + d * 960), y - 10, 960, 20);
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        continue;
      }
      ctx.save(); ctx.translate(p.x, y); ctx.rotate(t * 0.5 * Math.sign(p.vx));
      ctx.fillStyle = p.color || "#ff7a3d"; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18;
      if (owner.id === "kaze") {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) { const r = k % 2 ? 6 : 20; const a = (k * Math.PI) / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
      } else if (owner.id === "colosse") {
        ctx.rotate(-t * 0.5 * Math.sign(p.vx)); ctx.fillRect(-22, -7, 44, 14); ctx.fillStyle = "#fcee0a"; ctx.fillRect(-Math.sign(p.vx) * 30, -4, 8, 8);
      } else { ctx.beginPath(); ctx.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); ctx.shadowBlur = 0;
    }

    // combattants : celui qui attaque passe devant
    const order = [...m.f].sort((a, b) => (a.state === "attack" ? 1 : 0) - (b.state === "attack" ? 1 : 0));
    for (const f of order) {
      const k = f.state === "attack" ? 0.55 : 0.3;
      poses[f.side] = lerpPose(poses[f.side], targetPose(f, t), m.freeze > 0 ? 0 : k);
      drawFighter(f, poses[f.side], t);
    }

    // étincelles d'impact
    for (const sp of sparks) {
      const k = sp.t / sp.max;
      ctx.strokeStyle = sp.block ? `rgba(120,200,255,${k})` : `rgba(255,240,120,${k})`;
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + sp.seed;
        const r0 = (1 - k) * 10, r1 = (1 - k) * (sp.heavy ? 46 : 30) + 8;
        ctx.beginPath(); ctx.moveTo(sp.x + Math.cos(a) * r0, sp.y + Math.sin(a) * r0); ctx.lineTo(sp.x + Math.cos(a) * r1, sp.y + Math.sin(a) * r1); ctx.stroke();
      }
    }
    if (m.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    drawHud(t);
  }

  function drawHud(t) {
    const [a, b] = m.f;
    const bar = (f, x, w, right) => {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x - 3, 23, w + 6, 26);
      const k = Math.max(0, f.hp / f.ch.hp);
      f.trail = f.trail === undefined ? k : Math.max(k, f.trail - 0.004);
      ctx.fillStyle = "#ff2a6d"; ctx.fillRect(right ? x + w * (1 - f.trail) : x, 26, w * f.trail, 20);
      ctx.fillStyle = k > 0.3 ? "#fcee0a" : "#ff7a3d"; ctx.fillRect(right ? x + w * (1 - k) : x, 26, w * k, 20);
      ctx.font = "700 20px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = right ? "right" : "left"; ctx.textBaseline = "top";
      ctx.fillText(f.ch.name.toUpperCase(), right ? x + w : x, 52);
      // rounds gagnés
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i < f.wins ? "#fcee0a" : "rgba(255,255,255,.2)";
        ctx.beginPath(); ctx.arc(right ? x + 12 + i * 22 : x + w - 12 - i * 22, 62, 7, 0, Math.PI * 2); ctx.fill();
      }
      // jauge de super
      const mx = right ? W - 40 - 220 : 40;
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(mx - 2, H - 34, 224, 16);
      ctx.fillStyle = f.meter >= 100 ? (Math.floor(t / 6) % 2 ? "#00f0ff" : "#5dffb0") : "#2a6dff";
      ctx.fillRect(right ? mx + 220 * (1 - f.meter / 100) : mx, H - 32, 220 * (f.meter / 100), 12);
      ctx.font = "700 14px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = right ? "right" : "left"; ctx.textBaseline = "bottom";
      ctx.fillText(f.meter >= 100 ? "SUPER PRÊT !" : "SUPER", right ? mx + 220 : mx, H - 38);
    };
    bar(a, 40, 380, false);
    bar(b, W - 40 - 380, 380, true);
    // chrono
    ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(W / 2 - 34, 16, 68, 50);
    ctx.font = "700 40px Rajdhani, sans-serif"; ctx.fillStyle = m.timer <= 10 ? "#ff2a6d" : "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(m.timer), W / 2, 42);
    // compteurs de combo
    for (const side of [0, 1]) {
      const c = comboShow[side];
      if (!c || c.t <= 0) continue;
      ctx.globalAlpha = Math.min(1, c.t / 20);
      ctx.font = "italic 700 44px Rajdhani, sans-serif"; ctx.fillStyle = "#fcee0a"; ctx.textAlign = side ? "right" : "left";
      ctx.fillText(`${c.n} COUPS`, side ? W - 40 : 40, 140);
      ctx.globalAlpha = 1;
    }
    // annonces
    if (announce && announce.t > 0) {
      const k = Math.min(1, announce.t / 15);
      ctx.globalAlpha = k;
      ctx.font = `italic 700 ${announce.size || 86}px Rajdhani, sans-serif`;
      ctx.fillStyle = announce.color; ctx.shadowColor = announce.color; ctx.shadowBlur = 24; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(announce.text, W / 2, H / 2 - 50);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if (announce.sub) { ctx.font = "700 24px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(announce.sub, W / 2, H / 2 + 6); }
    }
  }

  function drawIdle() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(bgFor(0), 0, 0);
    const t = performance.now() / 16.67;
    // deux combattants en garde sur l'écran titre
    const fa = { id: pick1, ch: F.CHARS[pick1], x: 330, alt: 0, facing: 1, state: "idle", side: 0 };
    const fb = { id: pick2, ch: F.CHARS[mode === "arcade" ? "colosse" : pick2], x: 630, alt: 0, facing: -1, state: "idle", side: 1 };
    fb.id = mode === "arcade" ? "colosse" : pick2;
    drawFighter(fa, targetPose(fa, t), t);
    drawFighter(fb, targetPose(fb, t), t);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, 60, W, 110);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "italic 700 84px Rajdhani, sans-serif"; ctx.fillStyle = "#fcee0a"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 24;
    ctx.fillText("MODE COMBAT", W / 2, 115); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
    ctx.fillText("Choisis ton combattant sous l'écran", W / 2, 200);
  }

  /* ---------- Match ---------- */

  function startMatch(opponent) {
    const cpu = mode === "versus" ? null : level;
    m = F.newMatch(pick1, opponent, { cpu });
    stageIdx = opponent === "colosse" ? 2 : (F.PLAYABLE.indexOf(opponent) + 1) % 2;
    poses[0] = poses[1] = null;
    sparks = [];
    announce = null;
    comboShow[0] = comboShow[1] = null;
    screen = "fight";
    result = null;
    keys.clear();
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function start() {
    if (mode === "arcade") {
      const others = F.PLAYABLE.filter((c) => c !== pick1);
      ladder = { opponents: [...others, "colosse"], idx: 0 };
      startMatch(ladder.opponents[0]);
    } else { ladder = null; startMatch(pick2); }
  }

  function onEvents(ev) {
    for (const e of ev) {
      switch (e.type) {
        case "round": announce = { text: `ROUND ${e.n}`, t: 70, color: "#fff" }; sfx("select"); break;
        case "fight": announce = { text: "COMBAT !", t: 40, color: "#fcee0a" }; sfx("spell"); break;
        case "hit":
          sparks.push({ x: e.x, y: G - e.alt, t: 14, max: 14, heavy: e.heavy, seed: Math.random() * 6 });
          sfx(e.sfx === "kick" ? "kick" : e.heavy ? "kick" : "punch");
          shake = Math.max(shake, e.heavy ? 0.5 : 0.25);
          break;
        case "block": sparks.push({ x: e.x, y: G - e.alt, t: 10, max: 10, block: true, seed: 0 }); sfx("block"); break;
        case "whiff": sfx("swing"); break;
        case "special": sfx("special"); break;
        case "super": sfx("super"); announce = { text: e.name.toUpperCase(), t: 50, color: "#00f0ff", size: 48 }; break;
        case "proj": case "beam": sfx("special"); break;
        case "combo": comboShow[e.f] = { n: e.n, t: 70 }; break;
        case "land": if (e.heavy) { shake = Math.max(shake, 0.4); sfx("hit"); } break;
        case "clash": sparks.push({ x: e.x, y: G - e.alt, t: 18, max: 18, heavy: true, seed: 1 }); sfx("boom"); break;
        case "ko": announce = { text: "K.O.", t: 120, color: "#ff2a6d", size: 130 }; sfx("ko"); shake = 0.8; break;
        case "timeup": announce = { text: "TEMPS !", t: 100, color: "#fff" }; break;
        case "matchEnd": endMatch(e.winner); break;
      }
    }
  }

  function endMatch(winner) {
    const st = sv();
    const p1won = winner === 0;
    const opp = m.f[1].id;
    let credits = 0, blue = 0, text, sub = "", next = null, firstArcade = false;
    if (mode === "versus") {
      text = winner === null ? "MATCH NUL" : `VICTOIRE : JOUEUR ${winner + 1}`;
    } else {
      if (p1won) {
        st.wins++;
        st.perChar[pick1] = (st.perChar[pick1] || 0) + 1;
        credits = Math.round(500 * (level + 1) * (opp === "colosse" ? 2 : 1)) + wealthBonus(wallet.credits, 0.002 * (level + 1));
        if (opp === "colosse") st.bossWins++;
      } else st.losses++;
      text = p1won ? `${F.CHARS[pick1].name.toUpperCase()} GAGNE !` : winner === null ? "MATCH NUL" : "DÉFAITE…";
      if (mode === "arcade") {
        if (p1won) {
          ladder.idx++;
          st.arcadeBest = Math.max(st.arcadeBest, ladder.idx);
          if (ladder.idx >= ladder.opponents.length) {
            firstArcade = !st.arcade;
            st.arcade++;
            blue = firstArcade ? 3 : 1;
            credits += wealthBonus(wallet.credits, 0.015 * (level + 1));
            sub = "Mode arcade terminé !";
          } else next = ladder.opponents[ladder.idx];
        }
      }
      if (credits) wallet.addCredits(credits);
      if (blue) wallet.addBlue(blue);
      wallet.saveFight();
    }
    announce = { text, t: 9999, color: p1won || mode === "versus" ? "#5dffb0" : "#ff2a6d", size: 64, sub };
    result = { p1won, credits, blue, next, firstArcade, arcadeDone: mode === "arcade" && p1won && !next, winner };
    screen = "end";
    renderPanel();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!m) drawIdle();
    else {
      if (screen === "fight" || screen === "end") {
        acc += dt;
        let n = 0;
        while (acc >= 1 / 60 && n < 4) {
          acc -= 1 / 60; n++;
          const ev = F.update(m, rawFor("1"), rawFor("2"));
          if (ev.length) onEvents(ev);
          if (announce && announce.t < 9999) announce.t--;
          for (const c of comboShow) if (c) c.t--;
          for (const sp of sparks) sp.t--;
          sparks = sparks.filter((sp) => sp.t > 0);
          shake = Math.max(0, shake - 1 / 30);
        }
        if (n >= 4) acc = 0;
      }
      render();
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Panneau : choix du mode et des combattants ---------- */

  function portrait(id) {
    const c = h("canvas", { class: "fc-portrait", width: 240, height: 300, "aria-hidden": "true" });
    const x = c.getContext("2d");
    const k = 1.15;
    x.translate(0, 290 - G * k);
    x.scale(k, k);
    const f = { id, ch: F.CHARS[id], x: 104 / k * 1, alt: 0, facing: 1, state: "idle", side: 0 };
    f.x = 120 / k;
    const keep = ctx;
    ctx = x;
    try { drawFighter(f, targetPose(f, 0), 0); } finally { ctx = keep; }
    return c;
  }

  function charGrid(label, current, onPick, ids = F.PLAYABLE) {
    return h("div", { class: "fc-pick" },
      h("p", { class: "fc-pick-label" }, label),
      h("div", { class: "fc-chars" }, ...ids.map((id) => h("button", {
        class: `fc-char chamfer${id === current ? " is-on" : ""}`, type: "button", onclick: () => onPick(id),
      }, portrait(id), h("span", { class: "fc-char-name" }, F.CHARS[id].name), h("span", { class: "fc-char-title" }, F.CHARS[id].title)))));
  }

  function renderPanel() {
    const st = sv();
    const kids = [];
    if (screen === "end" && result) {
      const r = result;
      kids.push(h("div", { class: "fc-end chamfer" },
        h("h3", { class: "subhead" }, mode === "versus" ? (r.winner === null ? "Match nul" : `Le joueur ${r.winner + 1} gagne`) : r.arcadeDone ? "Mode arcade terminé : le Colosse est tombé !" : r.p1won ? "Victoire !" : "Défaite"),
        mode !== "versus" ? h("p", {}, `+${fmtShort(r.credits)} crédits${r.blue ? ` · +${r.blue} ●` : ""}${r.firstArcade ? " · carte « Le Colosse » débloquée dans Duel Néon" : ""}`) : null,
        h("div", { class: "fc-actions" },
          r.next ? h("button", { class: "button button-primary", type: "button", onclick: () => startMatch(r.next) }, `Combat suivant : ${F.CHARS[r.next].name}`) : null,
          mode === "arcade" && !r.p1won ? h("button", { class: "button button-primary", type: "button", onclick: () => startMatch(ladder.opponents[ladder.idx]) }, "Réessayer ce combat") : null,
          mode !== "arcade" ? h("button", { class: "button button-primary", type: "button", onclick: start }, "Revanche") : null,
          h("button", { class: "button button-secondary", type: "button", onclick: () => { m = null; screen = "menu"; renderPanel(); } }, "Changer de combattant"))));
    }
    if (screen === "menu" || screen === "end") {
      kids.push(h("div", { class: "fc-modes", role: "group", "aria-label": "Mode de jeu" },
        ...[["arcade", "Arcade (3 combats)"], ["cpu", "Contre l'IA"], ["versus", "2 joueurs"]].map(([k, label]) =>
          h("button", { class: `button ${mode === k ? "button-primary" : "button-secondary"}`, type: "button", onclick: () => { mode = k; renderPanel(); } }, label))));
      kids.push(charGrid(mode === "versus" ? "Joueur 1 (ZQSD + F G H)" : "Ton combattant", pick1, (id) => { pick1 = id; renderPanel(); }));
      if (mode !== "arcade") kids.push(charGrid(mode === "versus" ? "Joueur 2 (flèches + J K L)" : "Adversaire", pick2, (id) => { pick2 = id; renderPanel(); }, st.arcade ? [...F.PLAYABLE, "colosse"] : F.PLAYABLE));
      if (mode !== "versus") kids.push(h("div", { class: "fc-modes", role: "group", "aria-label": "Niveau de l'IA" },
        ...F.AI_LEVELS.map((L, i) => h("button", { class: `button ${i === level ? "button-primary" : "button-secondary"}`, type: "button", onclick: () => { level = i; renderPanel(); } }, `IA : ${L.name}`))));
      kids.push(h("div", { class: "fc-actions" },
        h("button", { class: "button button-primary", type: "button", onclick: start }, "Combattre !")));
    } else {
      kids.push(h("div", { class: "fc-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { m = null; screen = "menu"; renderPanel(); } }, "Abandonner le combat")));
    }
    kids.push(h("div", { class: "fc-actions" },
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveFight(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "fc-note" },
      `Victoires : ${st.wins} · défaites : ${st.losses} · arcade terminée : ${st.arcade} fois${st.arcade ? " (le Colosse est maintenant jouable comme adversaire)" : ""}. `,
      "Finir l'arcade : 3 ● la première fois, puis 1 ●. Plus l'IA est forte, plus les victoires rapportent."));
    panelEl.replaceChildren(...kids.filter(Boolean));
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; keys.clear(); },
  };
}
