// js/ui-doom.js — interface de « Purge Néon » (logique dans doom.js, rendu dans doom-render.js).
//
// Souris : clique sur l'écran pour capturer la souris (viser), clic gauche pour tirer, Échap pour la libérer.
// Clavier : Z/W ↑ avancer · S ↓ reculer · Q/A et D pas de côté · ← → tourner · E ou Espace utiliser ·
//           Ctrl ou F tirer · 1 à 7 armes (ou molette) · Tab carte · P pause · V coup de pied (mode Brutal).
// Tactile : moitié gauche = se déplacer, moitié droite = tourner, boutons Tir / Utiliser / Arme.

import * as D from "./doom.js";
import { makeTextures, makeSprites, makeWeapons } from "./doom-assets.js";
import { createRenderer, VW, VH } from "./doom-render.js";
import { h, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const SCALE = 3;
const CW = VW * SCALE;
const HUD_H = 32 * SCALE;
const CH = VH * SCALE + HUD_H;
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function createDoomUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let g = null;
  let screen = "menu";          // menu · play · stats
  let paused = false;
  let showMap = false;
  let renderer = null;
  let assets = null;
  let carryStart = null;        // équipement au début du niveau (pour recommencer après une mort)
  let stats = null;
  let mouseTurn = 0;
  let useQueued = false;
  let weaponQueued = null;
  let cycleQueued = 0;
  let kickQueued = false;
  let mouseFire = false;
  const keys = new Set();
  const touch = { mx: 0, my: 0, turn: 0, fire: false, moveId: null, turnId: null, mx0: 0, my0: 0, tx0: 0 };

  const sv = () => wallet.data.doom;
  const save = () => wallet.saveDoom();

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "dm-canvas", tabindex: "0", "aria-label": "Purge Néon : écran de jeu" });
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const view = document.createElement("canvas");
  view.width = VW; view.height = VH;
  const vctx = view.getContext("2d");
  const img = vctx.createImageData(VW, VH);
  const buf = new Uint32Array(img.data.buffer);
  const panelEl = h("div", { class: "dm-panel" });
  const tb = (label, onDown, onUp) => {
    const b = h("button", { class: "dm-tbtn", type: "button" }, label);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); onDown(); b.classList.add("is-on"); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => { onUp?.(); b.classList.remove("is-on"); });
    return b;
  };
  const touchEl = h("div", { class: "dm-touch" },
    tb("Utiliser", () => { useQueued = true; }),
    tb("Arme", () => { cycleQueued = 1; }),
    tb("Pied", () => { kickQueued = true; }),
    tb("TIR", () => { touch.fire = true; }, () => { touch.fire = false; }));

  const stage = h("div", { class: "dm-stage chamfer" }, canvas, touchEl);
  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    req?.call(stage).then?.(() => { if (screen === "play" && !matchMedia("(pointer: coarse)").matches) canvas.requestPointerLock?.(); }).catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Un FPS façon Doom, en raycasting fait main. Nettoie les 4 niveaux de la tour Kagemori : trouve les cartes d'accès et l'interrupteur de sortie. ",
      "Clique sur l'écran pour viser à la souris · Z/↑ S/↓ avancer, reculer · Q D pas de côté · ← → tourner · E ou Espace : utiliser · clic, Ctrl ou F : tirer · & é \" ' ( (ou 1-5, ou molette) : armes · Tab : carte · bouton Plein écran sous le jeu. ",
      "Mode Brutal (case sous les niveaux) : exécutions avec E, coup de pied avec V, armes 6 et 7."),
    stage, panelEl);

  /* ---------- Sons (petits bruitages synthétisés) ---------- */

  let actx = null;
  function sfx(kind) {
    if (!sv().sfx) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const gn = actx.createGain();
      const P = {
        pistol: ["square", 220, 80, 0.12, 0.08], shotgun: ["sawtooth", 120, 40, 0.25, 0.14], chaingun: ["square", 260, 120, 0.06, 0.06],
        plasma: ["sine", 900, 300, 0.12, 0.07], blade: ["triangle", 600, 200, 0.1, 0.06], hurt: ["sawtooth", 160, 60, 0.18, 0.1],
        pickup: ["sine", 700, 1200, 0.1, 0.06], door: ["triangle", 90, 60, 0.35, 0.06], boom: ["sawtooth", 80, 20, 0.5, 0.18],
        kill: ["square", 300, 60, 0.2, 0.06], gib: ["sawtooth", 140, 30, 0.35, 0.16], execute: ["sawtooth", 90, 30, 0.4, 0.2],
        kick: ["triangle", 160, 60, 0.12, 0.08], thud: ["square", 70, 40, 0.15, 0.12], stagger: ["sine", 500, 900, 0.15, 0.05],
        ssg: ["sawtooth", 90, 25, 0.35, 0.2], rocket: ["sawtooth", 200, 60, 0.3, 0.12], enemy: ["square", 180, 90, 0.1, 0.04], denied: ["square", 140, 140, 0.15, 0.06]
      }[kind];
      if (!P) return;
      o.type = P[0];
      o.frequency.setValueAtTime(P[1], t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, P[2]), t + P[3]);
      gn.gain.setValueAtTime(P[4], t);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + P[3]);
      o.connect(gn).connect(actx.destination);
      o.start(t); o.stop(t + P[3] + 0.02);
    } catch { /* pas de son, pas grave */ }
  }

  /* ---------- Entrées ---------- */

  const KEYS = {
    z: "fwd", w: "fwd", arrowup: "fwd", s: "back", arrowdown: "back", q: "left", a: "left", d: "right",
    arrowleft: "tl", arrowright: "tr", control: "fire", f: "fire"
  };
  document.addEventListener("keydown", (e) => {
    if (!active || screen !== "play" || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (KEYS[k]) { keys.add(KEYS[k]); e.preventDefault(); return; }
    // armes : rangée du haut du clavier, quelle que soit la disposition (1 2 3 4 5 en QWERTY, & é " ' ( en AZERTY), ou pavé numérique
    const slot = /^(Digit|Numpad)([1-7])$/.exec(e.code || "")?.[2] || "&é\"'(-è".indexOf(e.key) + 1 || (k >= "1" && k <= "7" ? Number(k) : 0);
    if (k === "e" || k === " ") { useQueued = true; e.preventDefault(); }
    else if (k === "v") { kickQueued = true; e.preventDefault(); }
    else if (slot && D.WEAPONS[Number(slot) - 1]) { weaponQueued = D.WEAPONS[Number(slot) - 1].id; e.preventDefault(); }
    else if (k === "tab") { showMap = !showMap; e.preventDefault(); }
    else if (k === "p") { paused = !paused; renderPanel(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => { keys.clear(); mouseFire = false; });

  canvas.addEventListener("click", () => {
    if (screen !== "play" || matchMedia("(pointer: coarse)").matches) return;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
  });
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement !== canvas) { mouseFire = false; if (screen === "play" && active) { paused = true; renderPanel(); } }
    else { paused = false; renderPanel(); }
  });
  document.addEventListener("mousemove", (e) => { if (document.pointerLockElement === canvas) mouseTurn += e.movementX * 0.0025 * sv().sens; });
  canvas.addEventListener("mousedown", (e) => { if (document.pointerLockElement === canvas && e.button === 0) mouseFire = true; });
  document.addEventListener("mouseup", (e) => { if (e.button === 0) mouseFire = false; });
  canvas.addEventListener("wheel", (e) => { if (screen === "play") { e.preventDefault(); cycleQueued = e.deltaY > 0 ? 1 : -1; } }, { passive: false });

  // tactile : moitié gauche = joystick de déplacement, moitié droite = tourner
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || screen !== "play") return;
    const r = canvas.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 2) { touch.moveId = e.pointerId; touch.mx0 = e.clientX; touch.my0 = e.clientY; }
    else { touch.turnId = e.pointerId; touch.tx0 = e.clientX; }
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") return;
    if (e.pointerId === touch.moveId) { touch.mx = Math.max(-1, Math.min(1, (e.clientX - touch.mx0) / 50)); touch.my = Math.max(-1, Math.min(1, (e.clientY - touch.my0) / 50)); }
    if (e.pointerId === touch.turnId) { mouseTurn += (e.clientX - touch.tx0) * 0.008 * sv().sens; touch.tx0 = e.clientX; }
  });
  const endTouch = (e) => { if (e.pointerId === touch.moveId) { touch.moveId = null; touch.mx = 0; touch.my = 0; } if (e.pointerId === touch.turnId) touch.turnId = null; };
  canvas.addEventListener("pointerup", endTouch);
  canvas.addEventListener("pointercancel", endTouch);

  function readInput(dt) {
    const fwd = (keys.has("fwd") ? 1 : 0) - (keys.has("back") ? 1 : 0) - touch.my;
    const strafe = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0) + touch.mx;
    const turn = ((keys.has("tr") ? 1 : 0) - (keys.has("tl") ? 1 : 0)) * 2.8 * dt + mouseTurn;
    mouseTurn = 0;
    const input = { fwd: Math.max(-1, Math.min(1, fwd)), strafe: Math.max(-1, Math.min(1, strafe)), turn, fire: keys.has("fire") || mouseFire || touch.fire, use: useQueued, weapon: weaponQueued, cycle: cycleQueued, kick: kickQueued };
    useQueued = false; weaponQueued = null; cycleQueued = 0; kickQueued = false;
    return input;
  }

  /* ---------- Partie ---------- */

  function ensureAssets() {
    if (assets) return;
    assets = { T: makeTextures(), S: makeSprites(), W: makeWeapons() };
    renderer = createRenderer(assets.T, assets.S, assets.W);
  }

  function startLevel(i, carry = null) {
    ensureAssets();
    g = D.loadLevel(i, sv().skill, carry, { brutal: sv().brutal });
    touchEl.classList.toggle("is-brutal", g.brutal);
    carryStart = carry;
    screen = "play";
    paused = false;
    showMap = false;
    stats = null;
    renderPanel();
    canvas.focus({ preventScroll: true });
    if (!matchMedia("(pointer: coarse)").matches) canvas.requestPointerLock?.();
  }

  function onEvents(evs) {
    for (const e of evs) {
      if (e.startsWith("shot:")) sfx(e.slice(5));
      else if (e === "hurt") sfx("hurt");
      else if (e === "pickup") sfx("pickup");
      else if (e === "door") sfx("door");
      else if (e === "boom") sfx("boom");
      else if (e === "kill" || e === "bossdie") sfx("kill");
      else if (e === "gib") sfx("gib");
      else if (e === "execute") sfx("execute");
      else if (e === "kick" || e === "thud") sfx(e);
      else if (e === "stagger") sfx("stagger");
      else if (e === "enemyshot" || e === "enemyplasma" || e === "rocket") sfx("enemy");
      else if (e === "denied") sfx("denied");
      else if (e === "restart") startLevel(g.idx, carryStart);
      else if (e === "exit") finishLevel();
    }
  }

  function finishLevel() {
    const st = sv();
    const lv = g.level;
    const prev = st.best[lv.id];
    const first = !prev;
    const killsPct = g.killsTotal ? Math.round((g.kills / g.killsTotal) * 100) : 100;
    const itemsPct = g.itemsTotal ? Math.round((g.itemsTaken / g.itemsTotal) * 100) : 100;
    st.best[lv.id] = {
      time: prev?.time ? Math.min(prev.time, g.time) : g.time,
      kills: Math.max(prev?.kills || 0, killsPct), items: Math.max(prev?.items || 0, itemsPct), skill: Math.max(prev?.skill || 0, st.skill)
    };
    st.unlocked = Math.max(st.unlocked, Math.min(D.LEVELS.length, g.idx + 2));
    if (g.idx === D.LEVELS.length - 1) st.finished = true;
    const mult = [0.6, 1, 1.6][st.skill] * (g.brutal ? 1.3 : 1);
    const credits = Math.round((first ? lv.reward.credits : lv.reward.credits / 5) * mult) + wealthBonus(wallet.credits, first ? 0.01 : 0.002);
    // mode Brutal : premier passage brutal d'un niveau = +1 ● bonus
    const firstBrutal = g.brutal && !st.brutalDone.includes(lv.id);
    if (firstBrutal) st.brutalDone.push(lv.id);
    if (g.brutal) st.execs += g.execs;
    const blue = (first ? lv.reward.blue + (st.skill === 2 ? 1 : 0) : 0) + (firstBrutal ? 1 : 0);
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    save();
    stats = { name: lv.name, time: g.time, killsPct, itemsPct, kills: g.kills, killsTotal: g.killsTotal, credits, blue, idx: g.idx, carry: D.carryOf(g.player), brutal: g.brutal, execs: g.execs, gibbed: g.gibbed };
    screen = "stats";
    document.exitPointerLock?.();
    renderPanel();
  }

  /* ---------- Affichage ---------- */

  function drawFace(x, y, s) {
    const p = g.player;
    const hp = p.hp;
    const skin = hp > 60 ? "#d8a888" : hp > 30 ? "#c08870" : "#a86858";
    const R = (a, b, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x + a * s, y + b * s, w * s, hh * s); };
    R(2, 1, 12, 14, skin);
    R(1, 0, 14, 4, "#ff2a6d");
    const look = g.flash.dmg > 0.3 && p.hurtDir !== undefined ? (Math.sin(p.hurtDir - p.a) > 0 ? 1 : -1) : Math.round(Math.sin(g.time * 0.7));
    R(4 + look, 6, 2, 2, "#00f0ff"); R(10 + look, 6, 2, 2, "#00f0ff");
    R(3, 5, 4, 1, "#14101e"); R(9, 5, 4, 1, "#14101e");
    if (g.flash.pick > 0.2) R(5, 11, 6, 1, "#14101e");
    else if (g.flash.dmg > 0.2 || hp < 30) { R(5, 12, 6, 1, "#14101e"); R(4, 11, 1, 1, "#14101e"); R(11, 11, 1, 1, "#14101e"); }
    else R(5, 11, 6, 1, "#7a3a3a");
    if (hp < 60) R(3, 9, 2, 2, "#8a2a3a");
    if (hp < 30) R(11, 3, 2, 3, "#8a2a3a");
  }

  function drawHud() {
    const p = g.player;
    const y0 = VH * SCALE;
    ctx.fillStyle = "#0d0b16"; ctx.fillRect(0, y0, CW, HUD_H);
    ctx.fillStyle = "#ff2a6d"; ctx.fillRect(0, y0, CW, 3);
    const w = D.weaponById(p.cur);
    const box = (x, wd, label, value, color) => {
      ctx.fillStyle = "#171424"; ctx.fillRect(x, y0 + 8, wd, HUD_H - 14);
      ctx.fillStyle = color; ctx.font = "700 40px Rajdhani, 'Arial Narrow', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(value, x + wd / 2, y0 + 40);
      ctx.fillStyle = "#a3a3bb"; ctx.font = "13px 'Share Tech Mono', monospace";
      ctx.fillText(label, x + wd / 2, y0 + 78);
    };
    box(10, 150, w.ammo ? D.AMMO_NAME[w.ammo].toUpperCase() : "LAME", w.ammo ? String(p.ammo[w.ammo]) : "∞", "#fcee0a");
    box(170, 150, "SANTÉ", `${p.hp}%`, p.hp > 50 ? "#5dffb0" : p.hp > 25 ? "#fcee0a" : "#ff2a6d");
    // armes
    ctx.fillStyle = "#171424"; ctx.fillRect(330, y0 + 8, 120, HUD_H - 14);
    ctx.font = "700 20px 'Share Tech Mono', monospace";
    D.WEAPONS.forEach((wp, i) => {
      if (wp.brutal && !g.brutal && !p.weapons.includes(wp.id)) return;
      if (g.brutal) ctx.font = "700 16px 'Share Tech Mono', monospace";
      const has = p.weapons.includes(wp.id);
      ctx.fillStyle = wp.id === p.cur ? "#fcee0a" : has ? "#e0e0f0" : "#3a3a4a";
      if (g.brutal) ctx.fillText(String(wp.key), 345 + (i % 4) * 30, y0 + 26 + Math.floor(i / 4) * 26);
      else ctx.fillText(String(wp.key), 350 + (i % 3) * 40, y0 + 30 + Math.floor(i / 3) * 30);
    });
    ctx.fillStyle = "#a3a3bb"; ctx.font = "13px 'Share Tech Mono', monospace"; ctx.fillText("ARMES", 390, y0 + 78);
    // visage
    ctx.fillStyle = "#171424"; ctx.fillRect(460, y0 + 8, 80, HUD_H - 14);
    drawFace(468, y0 + 14, 4);
    box(550, 150, "ARMURE", `${p.armor}%`, "#00f0ff");
    // cartes
    ctx.fillStyle = "#171424"; ctx.fillRect(710, y0 + 8, 40, HUD_H - 14);
    [["R", "#ff3b4a"], ["B", "#3a7bff"], ["Y", "#fcd40a"]].forEach(([k, c], i) => {
      ctx.fillStyle = p.keys.includes(k) ? c : "#26223a";
      ctx.fillRect(720, y0 + 16 + i * 22, 20, 14);
    });
    // munitions
    ctx.fillStyle = "#171424"; ctx.fillRect(760, y0 + 8, 190, HUD_H - 14);
    ctx.textAlign = "left"; ctx.font = "15px 'Share Tech Mono', monospace";
    const ammoKinds = g.brutal ? ["bullets", "shells", "cells", "rockets"] : ["bullets", "shells", "cells"];
    const step = g.brutal ? 19 : 24;
    ammoKinds.forEach((k, i) => {
      ctx.fillStyle = "#a3a3bb"; ctx.fillText(D.AMMO_NAME[k], 772, y0 + 22 + i * step);
      ctx.fillStyle = "#fcee0a"; ctx.textAlign = "right"; ctx.fillText(`${p.ammo[k] || 0} / ${D.MAX_AMMO[k]}`, 940, y0 + 22 + i * step); ctx.textAlign = "left";
    });
  }

  function drawMap() {
    const cell = Math.min((CW - 80) / g.W, (VH * SCALE - 60) / g.H);
    const ox = (CW - cell * g.W) / 2;
    const oy = (VH * SCALE - cell * g.H) / 2;
    ctx.fillStyle = "rgba(7,6,13,.85)"; ctx.fillRect(0, 0, CW, VH * SCALE);
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const c = g.grid[y][x];
      if (c === ".") continue;
      const door = g.doors.get(`${x},${y}`);
      ctx.fillStyle = door ? ({ R: "#ff3b4a", B: "#3a7bff", Y: "#fcd40a" }[door.lock] || "#fcee0a") : c === "E" ? "#5dffb0" : "#5a4a86";
      ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
    }
    const p = g.player;
    const px = ox + p.x * cell;
    const py = oy + p.y * cell;
    ctx.fillStyle = "#ff2a6d";
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(p.a) * cell, py + Math.sin(p.a) * cell);
    ctx.lineTo(px + Math.cos(p.a + 2.5) * cell * 0.6, py + Math.sin(p.a + 2.5) * cell * 0.6);
    ctx.lineTo(px + Math.cos(p.a - 2.5) * cell * 0.6, py + Math.sin(p.a - 2.5) * cell * 0.6);
    ctx.fill();
    ctx.fillStyle = "#a3a3bb"; ctx.font = "16px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
    ctx.fillText(`${g.level.name} — Tab pour fermer la carte`, CW / 2, 26);
  }

  function draw() {
    if (!g) {
      ctx.fillStyle = "#07060d"; ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = "#ff2a6d"; ctx.font = "700 72px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 24; ctx.fillText("PURGE NÉON", CW / 2, CH / 2 - 30); ctx.shadowBlur = 0;
      ctx.fillStyle = "#a3a3bb"; ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillText("Choisis un niveau ci-dessous", CW / 2, CH / 2 + 30);
      return;
    }
    renderer.render(g, buf);
    vctx.putImageData(img, 0, 0);
    ctx.drawImage(view, 0, 0, VW * SCALE, VH * SCALE);
    // viseur
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillRect(CW / 2 - 1, (VH * SCALE) / 2 - 6, 2, 4); ctx.fillRect(CW / 2 - 1, (VH * SCALE) / 2 + 2, 2, 4);
    ctx.fillRect(CW / 2 - 6, (VH * SCALE) / 2 - 1, 4, 2); ctx.fillRect(CW / 2 + 2, (VH * SCALE) / 2 - 1, 4, 2);
    // flashs
    if (g.flash.dmg > 0) { ctx.fillStyle = `rgba(255,30,60,${Math.min(0.55, g.flash.dmg * 0.6)})`; ctx.fillRect(0, 0, CW, VH * SCALE); }
    if (g.flash.pick > 0) { ctx.fillStyle = `rgba(252,238,10,${g.flash.pick * 0.25})`; ctx.fillRect(0, 0, CW, VH * SCALE); }
    if (g.flash.exec > 0) { ctx.fillStyle = `rgba(200,0,30,${g.flash.exec * 0.35})`; ctx.fillRect(0, 0, CW, VH * SCALE); }
    if (g.brutal && !g.dead && D.canExecute(g)) {
      ctx.fillStyle = "#ff2a6d"; ctx.font = "700 26px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("[E] EXÉCUTER", CW / 2, (VH * SCALE) / 2 + 44);
    }
    if (g.brutal && g.combo >= 2 && g.comboT > 0) {
      ctx.fillStyle = "#fcee0a"; ctx.font = "700 30px Rajdhani, sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "top";
      ctx.fillText(`COMBO ×${g.combo}`, CW - 16, 12);
    }
    if (showMap) drawMap();
    // messages
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.font = "18px 'Share Tech Mono', monospace";
    if (!showMap) g.msgs.forEach((m, i) => { ctx.fillStyle = "#000"; ctx.fillText(m.text, 13, 11 + i * 24); ctx.fillStyle = i ? "#d0d0e0" : "#fcee0a"; ctx.fillText(m.text, 12, 10 + i * 24); });
    if (g.dead) {
      ctx.fillStyle = "rgba(60,0,10,.55)"; ctx.fillRect(0, 0, CW, VH * SCALE);
      ctx.fillStyle = "#ff2a6d"; ctx.font = "700 56px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("TU ES MORT", CW / 2, (VH * SCALE) / 2 - 20);
      ctx.fillStyle = "#e0e0f0"; ctx.font = "18px 'Share Tech Mono', monospace";
      ctx.fillText("E, Espace ou « Utiliser » pour recommencer le niveau", CW / 2, (VH * SCALE) / 2 + 30);
    }
    if (paused && !g.dead) {
      ctx.fillStyle = "rgba(7,6,13,.6)"; ctx.fillRect(0, 0, CW, VH * SCALE);
      ctx.fillStyle = "#fcee0a"; ctx.font = "700 48px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("PAUSE", CW / 2, (VH * SCALE) / 2 - 16);
      ctx.fillStyle = "#e0e0f0"; ctx.font = "18px 'Share Tech Mono', monospace";
      ctx.fillText(matchMedia("(pointer: coarse)").matches ? "Touche « Reprendre » sous l'écran" : "Clique sur l'écran pour reprendre", CW / 2, (VH * SCALE) / 2 + 30);
    }
    drawHud();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (screen === "play" && g && !paused) {
      const evs = D.update(g, readInput(dt), dt);
      if (evs.length) onEvents(evs);
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Panneau sous l'écran ---------- */

  function renderPanel() {
    const st = sv();
    const kids = [];
    if (screen === "play") {
      kids.push(h("div", { class: "dm-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { paused = !paused; if (!paused && !matchMedia("(pointer: coarse)").matches) canvas.requestPointerLock?.(); renderPanel(); } }, paused ? "Reprendre" : "Pause (P)"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { showMap = !showMap; } }, "Carte (Tab)"),
        h("button", { class: "button button-primary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { if (window.confirm("Recommencer le niveau ?")) startLevel(g.idx, carryStart); } }, "Recommencer"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { document.exitPointerLock?.(); screen = "menu"; g = null; renderPanel(); } }, "Quitter")));
      panelEl.replaceChildren(...kids);
      return;
    }
    if (screen === "stats" && stats) {
      const next = stats.idx + 1 < D.LEVELS.length;
      kids.push(h("div", { class: "dm-stats chamfer" },
        h("h3", { class: "subhead" }, `${stats.name} : terminé !`),
        h("ul", { class: "dm-lines" },
          h("li", {}, h("span", {}, "Ennemis éliminés"), h("strong", {}, `${stats.killsPct} % (${stats.kills} / ${stats.killsTotal})`)),
          h("li", {}, h("span", {}, "Objets ramassés"), h("strong", {}, `${stats.itemsPct} %`)),
          h("li", {}, h("span", {}, "Temps"), h("strong", {}, fmtTime(stats.time))),
          stats.brutal ? h("li", {}, h("span", {}, "Mode Brutal"), h("strong", {}, `${stats.execs} exécution${stats.execs > 1 ? "s" : ""} · ${stats.gibbed} pulvérisé${stats.gibbed > 1 ? "s" : ""}`)) : null,
          h("li", {}, h("span", {}, "Récompense"), h("strong", {}, `+${fmtShort(stats.credits)} ¤${stats.blue ? ` · +${stats.blue} ●` : ""}`))),
        h("div", { class: "dm-actions" },
          next ? h("button", { class: "button button-primary", type: "button", onclick: () => startLevel(stats.idx + 1, stats.carry) }, "Niveau suivant (en gardant ton équipement)") : h("p", {}, "Tu as purgé la tour Kagemori. Bravo !"),
          h("button", { class: "button button-secondary", type: "button", onclick: () => { screen = "menu"; g = null; renderPanel(); } }, "Menu"))));
    }
    kids.push(h("div", { class: "dm-levels" }, D.LEVELS.map((lv, i) => {
      const b = st.best[lv.id];
      const open = i < st.unlocked;
      return h("div", { class: `dm-level chamfer${open ? "" : " is-locked"}` },
        h("span", { class: "dm-num" }, `Niveau ${i + 1}`), h("strong", {}, lv.name), h("p", {}, lv.text),
        h("p", { class: "dm-note" }, b ? `✓ ${fmtTime(b.time)} · ennemis ${b.kills} % · objets ${b.items} %` : open ? `1re victoire : ${fmtShort(lv.reward.credits)} ¤ + ${lv.reward.blue} ●` : "🔒 Termine le niveau précédent"),
        h("button", { class: "button button-primary", type: "button", disabled: !open, onclick: () => startLevel(i) }, "Jouer"));
    })));
    kids.push(h("div", { class: "dm-options" },
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran"),
      h("label", {}, h("span", {}, "Difficulté "),
        h("select", { onchange: (e) => { st.skill = Number(e.target.value); save(); } }, D.SKILLS.map((s) => h("option", { value: String(s.id), selected: st.skill === s.id }, s.name)))),
      h("label", {}, h("span", {}, "Sensibilité souris "),
        h("input", { type: "range", min: "0.3", max: "3", step: "0.1", value: String(st.sens), oninput: (e) => { st.sens = Number(e.target.value); save(); } })),
      h("label", {}, h("input", { type: "checkbox", checked: st.sfx, onchange: (e) => { st.sfx = e.target.checked; save(); } }), h("span", {}, " Bruitages")),
      h("label", { class: `dm-brutal${st.brutal ? " is-on" : ""}` }, h("input", { type: "checkbox", checked: st.brutal, onchange: (e) => { st.brutal = e.target.checked; save(); renderPanel(); } }), h("span", {}, " MODE BRUTAL"))));
    if (st.brutal) kids.push(h("div", { class: "dm-brutal-info chamfer" },
      h("strong", {}, "Mode Brutal activé"),
      h("p", {}, "Ennemis plus rapides et plus agressifs, nouveaux modèles (mitrailleur lourd, drone kamikaze, brute), super fusil à pompe et lance-roquettes (touches 6 et 7, ou - et è). ",
        "Un ennemi très affaibli chancelle en clignotant : approche et appuie sur E pour l'exécuter (+15 PV, +10 armure, invulnérable un instant). ",
        "V : coup de pied (repousse et étourdit). Les gros coups pulvérisent. Crédits ×1,3 et +1 ● au premier passage brutal de chaque niveau."),
      st.execs ? h("p", { class: "dm-note" }, `Exécutions au total : ${st.execs}`) : null));
    kids.push(h("p", { class: "dm-note" }, "En Cauchemar néon, chaque premier passage rapporte 1 ● de plus. Les crédits dépendent de la difficulté."));
    panelEl.replaceChildren(...kids);
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      keys.clear();
      mouseFire = false;
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      if (screen === "play") paused = true;
    }
  };
}
