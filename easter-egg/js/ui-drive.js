// js/ui-drive.js — interface de « Néon Drive » (piste et physique dans drive.js).
//
// Rendu pseudo-3D à la OutRun : pour chaque segment devant la voiture, on projette ses deux bords à l'écran
// (perspective : plus c'est loin, plus c'est petit et haut), on décale l'horizontale selon la courbure
// cumulée (virages) et la verticale selon la hauteur (collines), puis on dessine sol, bandes et route du fond
// vers l'avant. Le décor et les voitures sont des images pré-dessinées, agrandies selon la distance.
// Commandes : ← → (ou Q D) pour tourner, ↑ (ou Z) accélérer, ↓ (ou S) freiner, Espace nitro.

import * as D from "./drive.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const W = 960;
const H = 540;

export function createDriveUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  const track = D.buildTrack();
  let rc = null;
  let screen = "menu";        // menu · count · race · end
  let countT = 0;
  let banner = null;          // { text, t, color }
  let result = null;
  let skyOffset = 0;
  let shake = 0;
  const keys = new Set();
  const touch = { left: false, right: false, brake: false, nitro: false };
  let art = null;

  const sv = () => wallet.data.drive;

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "dr-canvas", tabindex: "0", "aria-label": "Néon Drive : écran de course" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tb = (label, key, cls = "") => {
    const b = h("button", { class: `dr-tbtn ${cls}`, type: "button" }, label);
    const set = (v) => (e) => { e.preventDefault(); touch[key] = v; b.classList.toggle("is-on", v); };
    b.addEventListener("pointerdown", set(true));
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, set(false));
    return b;
  };
  const touchEl = h("div", { class: "dr-touch" },
    h("div", { class: "dr-tgroup" }, tb("◀", "left"), tb("▶", "right")),
    h("div", { class: "dr-tgroup" }, tb("Frein", "brake"), tb("Nitro", "nitro", "is-nitro")));
  const stage = h("div", { class: "dr-stage chamfer" }, canvas, touchEl);
  const panelEl = h("div", { class: "dr-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Course de nuit façon OutRun à travers 5 quartiers. Le chrono descend : atteins chaque point de passage pour gagner du temps. ",
      "← → (ou Q D) pour tourner · ↑ (ou Z) accélérer · ↓ (ou S) freiner · Espace : nitro. Les virages serrés te déportent : lâche l'accélérateur ! Sur téléphone, l'accélération est automatique."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

  const KEYS = { arrowleft: "left", q: "left", a: "left", arrowright: "right", d: "right", arrowup: "gas", z: "gas", w: "gas", arrowdown: "brake", s: "brake", " ": "nitro", shift: "nitro" };
  document.addEventListener("keydown", (e) => {
    if (!active || (screen !== "race" && screen !== "count") || e.target.closest?.("input, textarea, select")) return;
    const k = KEYS[e.key.toLowerCase()];
    if (k) { keys.add(k); e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => keys.clear());
  const coarse = () => matchMedia("(pointer: coarse)").matches;
  const input = () => ({
    left: keys.has("left") || touch.left, right: keys.has("right") || touch.right,
    gas: keys.has("gas") || (coarse() && !touch.brake), brake: keys.has("brake") || touch.brake, nitro: keys.has("nitro") || touch.nitro
  });

  /* ---------- Images pré-dessinées ---------- */

  function off(w, hh, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = hh;
    draw(c.getContext("2d"), w, hh);
    return c;
  }
  const R = (c, x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(x, y, w, hh); };

  function makeArt() {
    const A = {};
    A.lamp = off(40, 220, (c) => { R(c, 17, 30, 6, 190, "#2a2440"); R(c, 6, 22, 28, 8, "#3a3450"); c.shadowColor = "#ff2a6d"; c.shadowBlur = 14; R(c, 8, 30, 24, 4, "#ff5fae"); });
    A.building = [0, 1, 2].map((v) => off(240, 560, (c, w, hh) => {
      R(c, 0, 0, w, hh, ["#1a1430", "#141a2e", "#201028"][v]);
      R(c, 0, 0, w, 6, ["#ff2a6d", "#00f0ff", "#b77dff"][v]);
      for (let y = 24; y < hh - 20; y += 22) for (let x = 14; x < w - 14; x += 24) {
        const lit = ((x * 7 + y * 3 + v * 11) % 9) < 3;
        R(c, x, y, 12, 12, lit ? ["#fcee0a", "#bff8ff", "#ff9a3c"][(x + y) % 3] : "#0c0a18");
      }
    }));
    A.sign = ["KAGEMORI", "SYNTHFOOD", "NÉON 24/7", "BRAINDANCE"].map((t, i) => off(260, 200, (c) => {
      R(c, 40, 120, 10, 80, "#2a2440"); R(c, 210, 120, 10, 80, "#2a2440");
      R(c, 0, 0, 260, 124, "#0c0a18");
      const col = ["#ff2a6d", "#5dffb0", "#fcee0a", "#00f0ff"][i];
      c.strokeStyle = col; c.lineWidth = 6; c.shadowColor = col; c.shadowBlur = 16; c.strokeRect(6, 6, 248, 112);
      c.fillStyle = col; c.font = "700 40px Rajdhani, Arial Narrow, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 130, 64);
    }));
    A.holo = off(160, 220, (c) => {
      c.globalAlpha = 0.75; c.shadowColor = "#00f0ff"; c.shadowBlur = 18;
      c.fillStyle = "#00f0ff"; c.beginPath(); c.arc(80, 60, 34, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ff5fae"; c.fillRect(40, 100, 80, 90);
      c.globalAlpha = 1; R(c, 76, 190, 8, 30, "#2a2440");
    });
    A.car_wreck = off(180, 90, (c) => { R(c, 10, 30, 160, 50, "#3a2a2a"); R(c, 40, 10, 90, 30, "#2a1f1f"); R(c, 20, 70, 30, 20, "#111"); R(c, 130, 70, 30, 20, "#111"); c.fillStyle = "#ff9a3c"; c.beginPath(); c.arc(90, 20, 14, 0, Math.PI * 2); c.fill(); });
    A.palm = off(200, 320, (c) => {
      c.strokeStyle = "#3a2414"; c.lineWidth = 14; c.beginPath(); c.moveTo(100, 320); c.quadraticCurveTo(80, 160, 110, 70); c.stroke();
      c.strokeStyle = "#ff2a6d"; c.lineWidth = 8; c.shadowColor = "#ff2a6d"; c.shadowBlur = 10;
      for (const a of [-2.6, -2, -1.3, -0.6, 0, 0.6]) { c.beginPath(); c.moveTo(110, 70); c.quadraticCurveTo(110 + Math.cos(a) * 60, 40 + Math.sin(a) * 20, 110 + Math.cos(a) * 95, 80 + Math.sin(a) * 10 + 30); c.stroke(); }
    });
    A.rock = off(200, 120, (c) => { c.fillStyle = "#4a3020"; c.beginPath(); c.moveTo(0, 120); c.lineTo(30, 40); c.lineTo(90, 10); c.lineTo(160, 30); c.lineTo(200, 120); c.fill(); c.fillStyle = "#6a4a30"; c.beginPath(); c.moveTo(30, 40); c.lineTo(90, 10); c.lineTo(110, 60); c.fill(); });
    A.cactus = off(100, 200, (c) => { R(c, 40, 20, 20, 180, "#2f6a3a"); R(c, 10, 80, 30, 14, "#2f6a3a"); R(c, 10, 50, 14, 40, "#2f6a3a"); R(c, 60, 100, 30, 14, "#2f6a3a"); R(c, 76, 60, 14, 50, "#2f6a3a"); });
    A.pylon = off(160, 340, (c) => { c.strokeStyle = "#7a7a8a"; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 340); c.lineTo(80, 10); c.lineTo(140, 340); c.moveTo(40, 230); c.lineTo(120, 230); c.moveTo(55, 140); c.lineTo(105, 140); c.moveTo(0, 60); c.lineTo(160, 60); c.stroke(); R(c, 76, 4, 8, 8, "#ff2a6d"); });
    A.tower = off(260, 760, (c, w, hh) => {
      R(c, 30, 0, 200, hh, "#0e0c20"); R(c, 30, 0, 200, 8, "#b77dff");
      for (let y = 30; y < hh; y += 18) for (let x = 44; x < 216; x += 18) if (((x + y * 3) % 7) < 2) R(c, x, y, 8, 8, "#e0d0ff");
      c.shadowColor = "#00f0ff"; c.shadowBlur = 12; R(c, 30, 300, 200, 4, "#00f0ff"); R(c, 30, 520, 200, 4, "#ff2a6d");
    });
    A.gate = off(600, 240, (c) => {
      R(c, 0, 40, 30, 200, "#2a2440"); R(c, 570, 40, 30, 200, "#2a2440"); R(c, 0, 0, 600, 70, "#0c0a18");
      c.strokeStyle = "#fcee0a"; c.lineWidth = 6; c.shadowColor = "#fcee0a"; c.shadowBlur = 18; c.strokeRect(6, 6, 588, 58);
      c.fillStyle = "#fcee0a"; c.font = "700 44px Rajdhani, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("POINT DE PASSAGE", 300, 36);
    });
    A.finish = off(600, 240, (c) => {
      R(c, 0, 40, 30, 200, "#2a2440"); R(c, 570, 40, 30, 200, "#2a2440");
      for (let x = 0; x < 600; x += 20) for (let y = 0; y < 70; y += 20) R(c, x, y, 20, 20, ((x + y) / 20) % 2 ? "#ffffff" : "#111111");
      c.fillStyle = "#ff2a6d"; c.font = "700 44px Rajdhani, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ARRIVÉE", 300, 36);
    });
    const carBody = (c, col, tilt = 0, nitro = false) => {
      c.save(); c.translate(80, 45); c.rotate(tilt * 0.04); c.translate(-80, -45);
      R(c, 6, 40, 148, 36, col); R(c, 26, 14, 108, 30, "#14101e"); R(c, 30, 18, 100, 22, "#2a3a5a");
      R(c, 6, 50, 148, 4, "#00000055");
      c.shadowColor = "#ff2a6d"; c.shadowBlur = 12; R(c, 10, 56, 34, 8, "#ff2a3a"); R(c, 116, 56, 34, 8, "#ff2a3a"); c.shadowBlur = 0;
      R(c, 60, 62, 40, 6, "#111"); R(c, 10, 76, 30, 12, "#0a0a0a"); R(c, 120, 76, 30, 12, "#0a0a0a");
      if (nitro) { c.shadowColor = "#00f0ff"; c.shadowBlur = 18; R(c, 64, 70, 10, 14, "#00f0ff"); R(c, 86, 70, 10, 14, "#00f0ff"); }
      c.restore();
    };
    A.player = [-1, 0, 1].map((t) => off(160, 92, (c) => carBody(c, "#fcee0a", t)));
    A.playerNitro = [-1, 0, 1].map((t) => off(160, 92, (c) => carBody(c, "#fcee0a", t, true)));
    A.cars = ["#ff2a6d", "#00f0ff", "#b77dff", "#5dffb0"].map((col) => off(160, 92, (c) => carBody(c, col, 0)));
    // arrière-plans (une ville lointaine et des collines proches par quartier)
    A.bg = D.STAGES.map((st, i) => ({
      far: off(2048, 260, (c, w, hh) => {
        for (let x = 0; x < w; x += 18 + ((x * 7) % 30)) {
          const bh = 60 + ((x * 13 + i * 31) % 180);
          R(c, x, hh - bh, 16 + ((x * 3) % 20), bh, "#0b0718");
          if (((x * 5) % 4) === 0) R(c, x + 4, hh - bh + 10, 3, 3, st.rumble[0]);
        }
      }),
      near: off(2048, 160, (c, w, hh) => {
        c.fillStyle = st.ground[1];
        c.beginPath(); c.moveTo(0, hh);
        for (let x = 0; x <= w; x += 32) c.lineTo(x, hh - 40 - Math.sin(x / 140 + i) * 30 - Math.sin(x / 47) * 10);
        c.lineTo(w, hh); c.fill();
      })
    }));
    return A;
  }

  /* ---------- Projection et dessin ---------- */

  function project(p, camX, camY, camZ) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = p.world.y - camY;
    p.camera.z = p.world.z - camZ;
    p.screen.scale = D.CAM_DEPTH / p.camera.z;
    p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
    p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
    p.screen.w = Math.round((p.screen.scale * D.ROAD_W * W) / 2);
  }

  function poly(x1, y1, x2, y2, x3, y3, x4, y4, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
  }

  function drawSegment(seg, st, fog) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const alt = Math.floor(seg.index / D.RUMBLE) % 2;
    ctx.fillStyle = st.ground[alt];
    ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    const r1 = p1.w / 6;
    const r2 = p2.w / 6;
    poly(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, st.rumble[alt]);
    poly(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, st.rumble[alt]);
    poly(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, st.road[alt]);
    if (alt) {
      const l1 = p1.w / 32;
      const l2 = p2.w / 32;
      for (let lane = 1; lane < D.LANES; lane++) {
        const lx1 = p1.x - p1.w + (p1.w * 2 * lane) / D.LANES;
        const lx2 = p2.x - p2.w + (p2.w * 2 * lane) / D.LANES;
        poly(lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, st.lane);
      }
    }
    if (fog < 1) { ctx.fillStyle = `rgba(10,6,24,${1 - fog})`; ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1); }
  }

  const SPRITE_SIZE = { lamp: 0.13, building: 1.5, sign: 0.85, holo: 0.6, car_wreck: 0.45, palm: 0.7, rock: 0.6, cactus: 0.35, pylon: 0.8, tower: 1.9, gate: 2.5, finish: 2.5 };

  function drawSprite(img, destW, x, y, offX, clipY) {
    const destH = (destW * img.height) / img.width;
    const dx = x + destW * offX;
    const dy = y - destH;
    const clipH = clipY ? Math.max(0, dy + destH - clipY) : 0;
    if (clipH >= destH || destW < 1) return;
    const srcH = img.height - (img.height * clipH) / destH;
    ctx.drawImage(img, 0, 0, img.width, srcH, dx, dy, destW, destH - clipH);
  }

  function spriteImg(sp, seg) {
    const a = art[sp.type];
    return Array.isArray(a) ? a[seg.index % a.length] : a;
  }

  function render() {
    const st = D.STAGES[rc.stage];
    const segs = track.segs;
    const base = D.segAt(track, rc.pos);
    const basePct = (rc.pos % D.SEG) / D.SEG;
    const pSeg = D.segAt(track, rc.pos + D.PLAYER_Z);
    const pPct = ((rc.pos + D.PLAYER_Z) % D.SEG) / D.SEG;
    const playerY = pSeg.p1.world.y + (pSeg.p2.world.y - pSeg.p1.world.y) * pPct;

    // ciel, soleil, arrière-plans
    const sky = ctx.createLinearGradient(0, 0, 0, H / 2);
    sky.addColorStop(0, st.sky[0]); sky.addColorStop(1, st.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.shadowColor = st.sky[2]; ctx.shadowBlur = 40;
    const sunY = H / 2 - 40 - playerY / 400;
    const grad = ctx.createLinearGradient(0, sunY - 90, 0, sunY + 90);
    grad.addColorStop(0, "#fcee0a"); grad.addColorStop(1, st.sky[2]);
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(W / 2 - skyOffset * 200 % W, sunY, 90, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = st.sky[1];
    for (let i = 0; i < 6; i++) ctx.fillRect(0, sunY + 10 + i * 14, W, 3 + i);
    const bg = art.bg[rc.stage];
    const layer = (img, speed, y) => {
      const ox = ((skyOffset * speed * img.width) % img.width + img.width) % img.width;
      ctx.drawImage(img, -ox, y); ctx.drawImage(img, img.width - ox, y);
    };
    layer(bg.far, 0.5, H / 2 - 230 - playerY / 600);
    layer(bg.near, 1, H / 2 - 110 - playerY / 300);

    // route
    let maxy = H;
    let x = 0;
    let dx = -(base.curve * basePct);
    const n = Math.min(D.DRAW, segs.length - base.index - 1);
    for (let i = 0; i < n; i++) {
      const seg = segs[base.index + i];
      seg.fog = Math.min(1, 1 / Math.exp(((i / D.DRAW) ** 2) * 4));
      seg.clip = maxy;
      project(seg.p1, rc.x * D.ROAD_W - x, playerY + D.CAM_H, rc.pos);
      project(seg.p2, rc.x * D.ROAD_W - x - dx, playerY + D.CAM_H, rc.pos);
      x += dx;
      dx += seg.curve;
      if (seg.p1.camera.z <= D.CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      drawSegment(seg, D.STAGES[seg.stage], seg.fog);
      maxy = seg.p2.screen.y;
    }
    // décor et voitures, du fond vers l'avant
    for (let i = n - 1; i > 0; i--) {
      const seg = segs[base.index + i];
      if (seg.p1.camera.z <= D.CAM_DEPTH) continue;
      for (const car of seg.cars) {
        const pct = (car.z % D.SEG) / D.SEG;
        const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
        const cx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct + (scale * car.offset * D.ROAD_W * W) / 2;
        const cy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
        const roadW = (scale * D.ROAD_W * W) / 2;
        drawSprite(art.cars[car.type], roadW * 0.6, cx, cy, -0.5, seg.clip);
      }
      for (const sp of seg.sprites) {
        const img = spriteImg(sp, seg);
        const sw = seg.p1.screen.w * SPRITE_SIZE[sp.type];
        const sx = seg.p1.screen.x + (seg.p1.screen.scale * sp.offset * D.ROAD_W * W) / 2;
        drawSprite(img, sw, sx, seg.p1.screen.y, sp.offset < 0 ? -1 : sp.offset > 0 ? 0 : -0.5, seg.clip);
      }
    }
    // voiture du joueur
    const bounce = rc.speed > 0 ? (Math.random() - 0.5) * 2 * (rc.speed / D.MAX_SPEED) * (rc.offroad ? 3 : 1) : 0;
    const set = rc.nitroOn ? art.playerNitro : art.player;
    const pImg = set[rc.steer + 1];
    const pw = 300;
    ctx.drawImage(pImg, W / 2 - pw / 2, H - 30 - (pw * pImg.height) / pImg.width + bounce, pw, (pw * pImg.height) / pImg.width);
  }

  function drawHud() {
    // chrono
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.font = "700 20px 'Share Tech Mono', monospace";
    ctx.fillStyle = "#e0e0f0"; ctx.fillText("TEMPS", W / 2, 10);
    ctx.font = "700 54px Rajdhani, sans-serif";
    ctx.fillStyle = rc.time < 10 ? (Math.floor(rc.time * 4) % 2 ? "#ff2a6d" : "#ffffff") : "#fcee0a";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.fillText(String(Math.ceil(rc.time)), W / 2, 30);
    ctx.shadowBlur = 0;
    // score, étape
    ctx.textAlign = "left"; ctx.font = "700 18px 'Share Tech Mono', monospace";
    ctx.fillStyle = "#e0e0f0"; ctx.fillText(`SCORE ${fmt(Math.round(rc.score))}`, 18, 14);
    ctx.fillStyle = D.STAGES[rc.stage].rumble[0]; ctx.fillText(`ÉTAPE ${rc.stage + 1}/5 · ${D.STAGES[rc.stage].name.toUpperCase()}`, 18, 38);
    ctx.fillStyle = "#26223a"; ctx.fillRect(18, 64, 220, 8);
    ctx.fillStyle = "#00f0ff"; ctx.fillRect(18, 64, 220 * D.progress(rc), 8);
    for (const cp of track.checkpoints) { ctx.fillStyle = "#fcee0a"; ctx.fillRect(18 + (220 * cp) / track.finish, 62, 2, 12); }
    // vitesse et nitro
    ctx.textAlign = "right";
    ctx.font = "700 44px Rajdhani, sans-serif"; ctx.fillStyle = "#ffffff"; ctx.fillText(String(D.kmh(rc)), W - 70, H - 70);
    ctx.font = "16px 'Share Tech Mono', monospace"; ctx.fillStyle = "#a3a3bb"; ctx.fillText("km/h", W - 18, H - 52);
    ctx.fillStyle = "#26223a"; ctx.fillRect(W - 200, H - 22, 182, 10);
    ctx.fillStyle = rc.nitroOn ? "#ffffff" : rc.nitro > 0.25 ? "#00f0ff" : "#3a6a7a"; ctx.fillRect(W - 200, H - 22, 182 * rc.nitro, 10);
    ctx.fillStyle = "#a3a3bb"; ctx.fillText("NITRO", W - 205, H - 26);
    if (banner && banner.t > 0) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "700 56px Rajdhani, sans-serif"; ctx.fillStyle = banner.color; ctx.shadowColor = banner.color; ctx.shadowBlur = 20;
      ctx.fillText(banner.text, W / 2, H / 2 - 60); ctx.shadowBlur = 0;
    }
    if (screen === "count") {
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 110px Rajdhani, sans-serif";
      ctx.fillStyle = "#fcee0a"; ctx.fillText(countT > 0.5 ? String(Math.ceil(countT - 0.5)) : "GO !", W / 2, H / 2 - 40);
    }
  }

  function drawIdle() {
    ctx.fillStyle = "#07060d"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 80px Rajdhani, sans-serif"; ctx.fillStyle = "#ff2a6d"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 24;
    ctx.fillText("NÉON DRIVE", W / 2, H / 2 - 30); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#a3a3bb"; ctx.fillText("Lance la course sous l'écran", W / 2, H / 2 + 30);
  }

  /* ---------- Course ---------- */

  function start() {
    if (!art) art = makeArt();
    rc = D.newRace(track);
    screen = "count";
    countT = 3.5;
    banner = null;
    result = null;
    keys.clear();
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  function onEvents(ev) {
    for (const e of ev) {
      if (e === "checkpoint") banner = { text: "TEMPS PROLONGÉ !", t: 2.2, color: "#fcee0a" };
      else if (e === "crash") shake = 0.35;
      else if (e === "bump") shake = 0.2;
      else if (e === "finish") end(true);
      else if (e === "timeout") end(false);
    }
  }

  function end(finished) {
    const st = sv();
    const score = Math.round(rc.score);
    st.runs++;
    const first = finished && !st.finishes;
    if (finished) st.finishes++;
    const record = score > st.best;
    st.best = Math.max(st.best, score);
    st.bestStage = Math.max(st.bestStage, rc.stage + (finished ? 2 : 1));
    if (finished && (!st.bestTime || rc.elapsed < st.bestTime)) st.bestTime = rc.elapsed;
    const credits = Math.round(score / 8) + wealthBonus(wallet.credits, Math.min(0.025, 0.004 * (rc.stage + (finished ? 2 : 1))));
    const blue = finished ? (first ? 3 : 1) : 0;
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    wallet.saveDrive();
    result = { finished, score, record, credits, blue, stage: rc.stage, time: rc.elapsed };
    banner = { text: finished ? "ARRIVÉE !" : "TEMPS ÉCOULÉ", t: 99, color: finished ? "#5dffb0" : "#ff2a6d" };
    screen = "end";
    renderPanel();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (!rc) drawIdle();
    else {
      if (screen === "count") { countT -= dt; if (countT <= 0) screen = "race"; }
      if (screen === "race") {
        acc += dt;
        while (acc >= D.STEP) {
          acc -= D.STEP;
          const before = rc.speed;
          const ev = D.update(rc, input(), D.STEP);
          const seg = D.segAt(track, rc.pos + D.PLAYER_Z);
          skyOffset += seg.curve * (rc.speed / D.MAX_SPEED) * 0.0012 + (before - before);
          if (ev.length) onEvents(ev);
          if (screen !== "race") break;
        }
      } else acc = 0;
      if (banner && banner.t < 99) banner.t -= dt;
      shake = Math.max(0, shake - dt);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * 12 * shake, (Math.random() - 0.5) * 12 * shake);
      render();
      ctx.restore();
      drawHud();
    }
    raf = requestAnimationFrame(frame);
  }

  function renderPanel() {
    const st = sv();
    const kids = [];
    if (screen === "end" && result) {
      kids.push(h("div", { class: "dr-end chamfer" },
        h("h3", { class: "subhead" }, result.finished ? "Arrivée !" : `Temps écoulé à l'étape ${result.stage + 1} (${D.STAGES[result.stage].name})`),
        h("p", {}, `Score ${fmt(result.score)}${result.record ? " · nouveau record !" : ""}${result.finished ? ` · temps total ${result.time.toFixed(1)} s` : ""}`),
        h("p", {}, `+${fmtShort(result.credits)} crédits${result.blue ? ` · +${result.blue} ●` : ""}`)));
    }
    kids.push(h("div", { class: "dr-actions" },
      h("button", { class: "button button-primary", type: "button", onclick: start }, screen === "menu" ? "Lancer la course" : "Rejouer"),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    kids.push(h("p", { class: "dr-note" }, st.runs
      ? `Record : ${fmt(st.best)} · arrivées : ${st.finishes}${st.bestTime ? ` · meilleur temps ${st.bestTime.toFixed(1)} s` : ""} · courses : ${st.runs}`
      : "Arriver au bout rapporte 3 ● la première fois, puis 1 ● à chaque arrivée."));
    panelEl.replaceChildren(...kids);
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; keys.clear(); }
  };
}
