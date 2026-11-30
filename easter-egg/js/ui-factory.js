// js/ui-factory.js — interface d'« Usine Néon » (la logique est dans factory.js).
// Le sol et les filons sont dessinés une seule fois dans une grande image (16 px par case), puis agrandis
// selon le zoom ; les bâtiments et les objets sur les tapis sont dessinés à chaque image, seulement ceux
// qui sont à l'écran. Les icônes des objets sont générées au canvas, une fois, et servent aussi dans les panneaux.
//
// Souris : clic gauche = poser le bâtiment choisi (on peut glisser pour poser une ligne de tapis), ou piocher
// un filon, ou sélectionner une machine · clic droit = démonter · molette = zoom.
// Clavier : ZQSD / WASD / flèches pour déplacer la vue · R pour tourner · Échap pour lâcher l'outil ·
// 1 à 9 (ou & é " ' ( - è _ ç) pour choisir un bâtiment.

import * as F from "./factory.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const BASE = 16;              // pixels par case dans l'image du sol
const ARROWS = ["→", "↓", "←", "↑"];
const AZERTY = ["&", "é", "\"", "'", "(", "-", "è", "_", "ç"];

export function createFactoryUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let f = null;
  let groundImg = null;
  let zoom = 28;
  const cam = { x: F.MW / 2, y: F.MH / 2 };
  let tool = null;              // type de bâtiment en main
  let dir = 0;
  let hover = null;             // { x, y } case sous la souris
  let selected = null;          // bâtiment sélectionné
  let drag = null;              // { mode: "place"|"remove"|"mine"|"pan", ... }
  let saveT = 0;
  let sideT = 0;
  let mineT = 0;
  let toast = null;
  let panelSig = "";
  let confirmNew = false;
  const keys = new Set();
  const icons = {};

  const sv = () => wallet.data.factory;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "uf-canvas", tabindex: "0", "aria-label": "Usine Néon : carte de l'usine" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const toolbar = h("div", { class: "uf-toolbar", role: "toolbar", "aria-label": "Bâtiments" });
  const stage = h("div", { class: "uf-stage chamfer" }, canvas, toolbar);
  const side = h("div", { class: "uf-side" });
  const footer = h("div", { class: "uf-footer" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Jeu d'automatisation façon Factorio. Pose des foreuses sur les filons, relie-les par des tapis, des bras et des fours, puis des assembleurs. Tout ce qui entre dans le QG rejoint ton stock. ",
      "Clic gauche : poser (glisse pour une ligne de tapis), piocher un filon ou choisir une machine · clic droit : démonter · R : tourner · Échap : lâcher l'outil · ZQSD ou flèches : déplacer la vue · molette : zoom · 1-9 ou & é \" ' ( : bâtiments. ",
      "Un bras prend ce qui est derrière lui et le pose devant. Les foreuses versent directement dans un four ou sur un tapis placé devant leur sortie (flèche)."),
    h("div", { class: "uf-layout" }, stage, side), footer);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }

  /* ---------- Icônes des objets ---------- */

  function drawIcon(x, id, s) {
    const c = F.ITEMS[id]?.color || "#fff";
    const m = s / 32;
    x.save(); x.scale(m, m);
    x.lineJoin = "round";
    const rock = (col) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(6, 22); x.lineTo(10, 9); x.lineTo(20, 6); x.lineTo(27, 14); x.lineTo(25, 25); x.lineTo(12, 27); x.closePath(); x.fill();
      x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(12, 11, 5, 4); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(17, 19, 6, 4);
    };
    const plate = (col) => { x.fillStyle = col; x.fillRect(5, 9, 22, 14); x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(5, 9, 22, 3); x.strokeStyle = "rgba(0,0,0,.4)"; x.strokeRect(5.5, 9.5, 21, 13); };
    const vial = (col) => {
      x.fillStyle = "#ddd"; x.fillRect(12, 3, 8, 5);
      x.fillStyle = col; x.beginPath(); x.moveTo(12, 8); x.lineTo(20, 8); x.lineTo(27, 26); x.lineTo(5, 26); x.closePath(); x.fill();
      x.fillStyle = "rgba(255,255,255,.4)"; x.fillRect(10, 18, 4, 5);
    };
    switch (id) {
      case "ore_fe": case "ore_cu": rock(c); break;
      case "ore_si": x.fillStyle = c; for (let i = 0; i < 14; i++) x.fillRect(6 + ((i * 7) % 20), 8 + ((i * 11) % 18), 4, 4); break;
      case "plate_fe": case "plate_cu": plate(c); break;
      case "wafer": x.fillStyle = c; x.beginPath(); x.arc(16, 16, 11, 0, Math.PI * 2); x.fill(); x.strokeStyle = "#8ab4ff"; x.lineWidth = 1; for (let i = 8; i < 26; i += 4) { x.beginPath(); x.moveTo(i, 8); x.lineTo(i, 24); x.stroke(); } break;
      case "gear":
        x.fillStyle = c; x.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const r = i % 2 ? 9 : 13; x.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); }
        x.closePath(); x.fill(); x.fillStyle = "#222"; x.beginPath(); x.arc(16, 16, 4, 0, Math.PI * 2); x.fill(); break;
      case "wire": x.strokeStyle = c; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(16, 10 + i * 4, 9, 3, 0, 0, Math.PI * 2); x.stroke(); } break;
      case "circuit": x.fillStyle = c; x.fillRect(5, 7, 22, 18); x.strokeStyle = "#fcee0a"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(8, 12); x.lineTo(16, 12); x.lineTo(16, 20); x.lineTo(24, 20); x.stroke(); x.fillStyle = "#222"; x.fillRect(18, 9, 6, 6); break;
      case "chip": case "cpu":
        x.fillStyle = c; x.fillRect(8, 8, 16, 16); x.fillStyle = "#bbb";
        for (let i = 0; i < 4; i++) { x.fillRect(10 + i * 4, 4, 2, 4); x.fillRect(10 + i * 4, 24, 2, 4); x.fillRect(4, 10 + i * 4, 4, 2); x.fillRect(24, 10 + i * 4, 4, 2); }
        if (id === "cpu") { x.fillStyle = "#fff"; x.fillRect(13, 13, 6, 6); } break;
      case "sci_a": case "sci_b": vial(c); break;
      case "implant":
        x.fillStyle = c; x.beginPath(); x.ellipse(13, 15, 8, 10, 0, 0, Math.PI * 2); x.ellipse(20, 15, 8, 10, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "#00f0ff"; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 6); x.lineTo(16, 26); x.moveTo(10, 14); x.lineTo(22, 18); x.stroke(); break;
      case "belt": case "belt2": x.fillStyle = "#222"; x.fillRect(3, 9, 26, 14); x.strokeStyle = c; x.lineWidth = 2.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(7 + i * 7, 11); x.lineTo(12 + i * 7, 16); x.lineTo(7 + i * 7, 21); x.stroke(); } break;
      case "inserter": case "inserter2": x.fillStyle = "#333"; x.fillRect(10, 22, 12, 6); x.strokeStyle = c; x.lineWidth = 3.5; x.beginPath(); x.moveTo(16, 24); x.lineTo(10, 12); x.lineTo(22, 6); x.stroke(); break;
      case "drill": case "drill2": x.fillStyle = "#4a4030"; x.fillRect(5, 5, 22, 18); x.fillStyle = c; x.beginPath(); x.moveTo(11, 23); x.lineTo(21, 23); x.lineTo(16, 30); x.closePath(); x.fill(); break;
      case "furnace": x.fillStyle = "#3a3440"; x.fillRect(5, 5, 22, 22); x.fillStyle = c; x.fillRect(10, 15, 12, 8); break;
      case "assembler": x.fillStyle = "#1c2a3a"; x.fillRect(4, 4, 24, 24); x.strokeStyle = c; x.lineWidth = 2; x.strokeRect(5, 5, 22, 22); x.fillStyle = c; x.beginPath(); x.arc(16, 16, 5, 0, Math.PI * 2); x.fill(); break;
      case "chest": x.fillStyle = c; x.fillRect(5, 9, 22, 17); x.fillStyle = "#5a4028"; x.fillRect(5, 15, 22, 2); x.fillStyle = "#fcee0a"; x.fillRect(14, 13, 4, 6); break;
      // extensions K2 / SE
      case "ore_rm": case "vulcanite": case "cryonite": case "iridium": rock(c); if (id !== "ore_rm") { x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(19, 12, 3, 3); } break;
      case "naquium": rock(c); x.fillStyle = "#c0a0ff"; x.fillRect(11, 17, 4, 4); x.fillRect(20, 10, 3, 3); break;
      case "ore_im": case "imersite":
        x.fillStyle = c;
        for (const [px, py, hh] of [[10, 26, 16], [17, 27, 22], [24, 26, 13]]) { x.beginPath(); x.moveTo(px - 4, py); x.lineTo(px, py - hh); x.lineTo(px + 4, py); x.closePath(); x.fill(); }
        if (id === "ore_im") { x.fillStyle = "#3a2a3a"; x.fillRect(4, 25, 24, 4); }
        break;
      case "steel": case "plate_rm": plate(c); if (id === "steel") { x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(5, 15, 22, 2); } break;
      case "adv": x.fillStyle = c; x.fillRect(5, 7, 22, 18); x.strokeStyle = "#00f0ff"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(8, 11); x.lineTo(16, 11); x.lineTo(16, 21); x.lineTo(24, 21); x.moveTo(8, 18); x.lineTo(12, 18); x.stroke(); x.fillStyle = "#111"; x.fillRect(18, 9, 7, 7); x.fillStyle = "#fcee0a"; x.fillRect(20, 11, 3, 3); break;
      case "sci_c": case "sci_s": vial(c); if (id === "sci_s") { x.fillStyle = "#ff2a6d"; x.fillRect(14, 16, 4, 4); } break;
      case "fuel": x.fillStyle = "#444"; x.fillRect(9, 6, 14, 22); x.fillStyle = c; x.fillRect(10, 12, 12, 14); x.fillStyle = "#222"; x.fillRect(13, 3, 6, 4); break;
      case "rocket_part": x.fillStyle = c; x.fillRect(9, 6, 14, 20); x.fillStyle = "#ff2a6d"; x.fillRect(9, 12, 14, 3); x.fillStyle = "#555"; x.fillRect(7, 24, 18, 4); break;
      case "satellite": x.fillStyle = "#2a6dff"; x.fillRect(2, 12, 9, 8); x.fillRect(21, 12, 9, 8); x.fillStyle = "#ccc"; x.fillRect(11, 10, 10, 12); x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 10); x.lineTo(16, 4); x.stroke(); break;
      case "capsule": x.fillStyle = "#aaa"; x.beginPath(); x.moveTo(16, 4); x.lineTo(26, 26); x.lineTo(6, 26); x.closePath(); x.fill(); x.fillStyle = c; x.fillRect(9, 18, 14, 4); break;
      case "hull": x.fillStyle = c; x.beginPath(); x.moveTo(3, 20); x.lineTo(10, 9); x.lineTo(29, 9); x.lineTo(24, 23); x.closePath(); x.fill(); x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(10, 15, 14, 2); break;
      case "thruster": x.fillStyle = "#555"; x.fillRect(10, 4, 12, 14); x.fillStyle = "#333"; x.beginPath(); x.moveTo(8, 18); x.lineTo(24, 18); x.lineTo(27, 24); x.lineTo(5, 24); x.closePath(); x.fill(); x.fillStyle = c; x.fillRect(10, 24, 12, 5); break;
      case "core": x.fillStyle = "#222"; x.beginPath(); x.arc(16, 16, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(16, 16, 8, 0, Math.PI * 2); x.fill(); x.fillStyle = "#e0d0ff"; x.beginPath(); x.arc(16, 16, 3, 0, Math.PI * 2); x.fill(); break;
      case "ship": x.fillStyle = "#c8d0e0"; x.beginPath(); x.moveTo(29, 16); x.lineTo(8, 6); x.lineTo(12, 16); x.lineTo(8, 26); x.closePath(); x.fill(); x.fillStyle = c; x.fillRect(3, 14, 8, 4); x.fillStyle = "#00f0ff"; x.fillRect(17, 14, 5, 4); break;
      case "belt3": x.fillStyle = "#222"; x.fillRect(3, 9, 26, 14); x.strokeStyle = c; x.lineWidth = 2.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(7 + i * 7, 11); x.lineTo(12 + i * 7, 16); x.lineTo(7 + i * 7, 21); x.stroke(); } break;
      case "furnace2": x.fillStyle = "#2a2240"; x.fillRect(5, 5, 22, 22); x.fillStyle = c; x.fillRect(10, 15, 12, 8); x.strokeStyle = c; x.strokeRect(5.5, 5.5, 21, 21); break;
      case "assembler2": x.fillStyle = "#24163a"; x.fillRect(4, 4, 24, 24); x.strokeStyle = c; x.lineWidth = 2; x.strokeRect(5, 5, 22, 22); x.strokeRect(9, 9, 14, 14); x.fillStyle = c; x.beginPath(); x.arc(16, 16, 4, 0, Math.PI * 2); x.fill(); break;
      case "silo": x.fillStyle = "#2a2d38"; x.fillRect(3, 3, 26, 26); x.fillStyle = "#111"; x.beginPath(); x.arc(16, 16, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = "#e0e8ff"; x.fillRect(14, 8, 4, 14); x.fillStyle = "#ff2a6d"; x.fillRect(14, 8, 4, 3); break;
      default: x.fillStyle = c; x.fillRect(8, 8, 16, 16);
    }
    x.restore();
  }

  function makeIcons() {
    for (const id of Object.keys(F.ITEMS)) {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      drawIcon(c.getContext("2d"), id, 64);
      icons[id] = { canvas: c, url: c.toDataURL() };
    }
  }
  const iconImg = (id, cls = "uf-icon") => h("img", { class: cls, src: icons[id]?.url || "", alt: "", width: 24, height: 24 });

  /* ---------- Sol pré-dessiné ---------- */

  function buildGround() {
    const c = document.createElement("canvas");
    c.width = F.MW * BASE; c.height = F.MH * BASE;
    const x = c.getContext("2d");
    x.fillStyle = "#14121c"; x.fillRect(0, 0, c.width, c.height);
    let seed = f.seed % 100000;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let ty = 0; ty < F.MH; ty++) for (let tx = 0; tx < F.MW; tx++) {
      x.fillStyle = (tx + ty) % 2 ? "#16141f" : "#13111b";
      x.fillRect(tx * BASE, ty * BASE, BASE, BASE);
      const o = F.ORES[f.ore[ty * F.MW + tx]];
      if (o) {
        const col = F.ITEMS[o].color;
        x.fillStyle = col; x.globalAlpha = 0.18; x.fillRect(tx * BASE, ty * BASE, BASE, BASE);
        x.globalAlpha = 0.85;
        for (let k = 0; k < 4; k++) x.fillRect(tx * BASE + 2 + r() * 10, ty * BASE + 2 + r() * 10, 3, 3);
        x.globalAlpha = 1;
      }
    }
    x.strokeStyle = "rgba(255,255,255,.035)"; x.lineWidth = 1;
    for (let tx = 0; tx <= F.MW; tx++) { x.beginPath(); x.moveTo(tx * BASE + 0.5, 0); x.lineTo(tx * BASE + 0.5, c.height); x.stroke(); }
    for (let ty = 0; ty <= F.MH; ty++) { x.beginPath(); x.moveTo(0, ty * BASE + 0.5); x.lineTo(c.width, ty * BASE + 0.5); x.stroke(); }
    groundImg = c;
  }

  /* ---------- Caméra ---------- */

  const sx = (tx) => (tx - cam.x) * zoom + W / 2;
  const sy = (ty) => (ty - cam.y) * zoom + H / 2;
  function tileAt(e) {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
    const px = (e.clientX - r.left - ox) / scale, py = (e.clientY - r.top - oy) / scale;
    return { x: Math.floor((px - W / 2) / zoom + cam.x), y: Math.floor((py - H / 2) / zoom + cam.y), px, py };
  }
  function clampCam() {
    cam.x = Math.max(W / 2 / zoom - 2, Math.min(F.MW - W / 2 / zoom + 2, cam.x));
    cam.y = Math.max(H / 2 / zoom - 2, Math.min(F.MH - H / 2 / zoom + 2, cam.y));
  }

  /* ---------- Dessin ---------- */

  function arrow(cx, cy, d, size, col) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((d * Math.PI) / 2);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.6, -size * 0.7); ctx.lineTo(-size * 0.6, size * 0.7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawItem(id, x, y, size) {
    const ic = icons[id];
    if (ic) ctx.drawImage(ic.canvas, x - size / 2, y - size / 2, size, size);
  }

  function drawEntity(e, t) {
    const x = sx(e.x), y = sy(e.y), s = e.size * zoom, z = zoom;
    switch (e.kind) {
      case "belt": {
        ctx.fillStyle = "#24222c"; ctx.fillRect(x + 1, y + 1, z - 2, z - 2);
        ctx.save(); ctx.translate(x + z / 2, y + z / 2); ctx.rotate((e.dir * Math.PI) / 2);
        ctx.beginPath(); ctx.rect(-z / 2 + 1, -z / 2 + 2, z - 2, z - 4); ctx.clip();
        ctx.strokeStyle = e.type === "belt3" ? "#00f0ff" : e.type === "belt2" ? "#ff7a3d" : "#c9b800"; ctx.lineWidth = Math.max(1, z / 14);
        const off = ((t * F.BUILD[e.type].speed) % 1) * z / 2;
        for (let k = -2; k < 3; k++) {
          const cx = k * z / 2 + off;
          ctx.beginPath(); ctx.moveTo(cx - z * 0.12, -z * 0.28); ctx.lineTo(cx + z * 0.08, 0); ctx.lineTo(cx - z * 0.12, z * 0.28); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case "inserter": {
        ctx.fillStyle = "#2a2834"; ctx.fillRect(x + z * 0.25, y + z * 0.25, z * 0.5, z * 0.5);
        const col = e.type === "inserter2" ? "#00f0ff" : "#fcee0a";
        const a = (e.dir * Math.PI) / 2;
        // le bras va de l'arrière (anim = 0) vers l'avant (anim = 1 juste après avoir posé)
        const k = e.hold ? 0 : e.anim;
        const ang = a + Math.PI - k * Math.PI;
        const cx = x + z / 2, cy = y + z / 2;
        const tx = cx + Math.cos(ang) * z * 0.62, ty = cy + Math.sin(ang) * z * 0.62;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, z / 7); ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
        if (e.hold) drawItem(e.hold, tx, ty, z * 0.45);
        arrow(cx + DXs(e.dir) * z * 0.34, cy + DYs(e.dir) * z * 0.34, e.dir, z * 0.12, col);
        break;
      }
      case "drill": {
        ctx.fillStyle = "#3a3226"; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = e.type === "drill2" ? "#ff7a3d" : "#c0a060"; ctx.lineWidth = 2; ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
        ctx.save(); ctx.translate(x + s / 2, y + s / 2); ctx.rotate(e.oreType && !e.buf ? t * 4 : 0);
        ctx.fillStyle = "#8a8070";
        for (let k = 0; k < 3; k++) { ctx.rotate((Math.PI * 2) / 3); ctx.fillRect(0, -z * 0.12, z * 0.6, z * 0.24); }
        ctx.restore();
        if (e.oreType) drawItem(e.oreType, x + s / 2, y + s / 2, z * 0.5);
        else { ctx.fillStyle = "#ff2a6d"; ctx.font = `700 ${z * 0.5}px Rajdhani`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", x + s / 2, y + s / 2); }
        const [ox, oy] = F.drillOut(e);
        arrow(sx(ox) + z / 2 - F.DX[e.dir] * z * 0.55, sy(oy) + z / 2 - F.DY[e.dir] * z * 0.55, e.dir, z * 0.2, "#fcee0a");
        break;
      }
      case "furnace": {
        ctx.fillStyle = e.type === "furnace2" ? "#2a2240" : "#2e2a36"; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        if (e.type === "furnace2") { ctx.strokeStyle = "#b06aff"; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, s - 6, s - 6); }
        ctx.fillStyle = e.on ? `rgba(255,${120 + Math.sin(t * 9) * 30},40,.9)` : "#1a1820";
        ctx.fillRect(x + s * 0.25, y + s * 0.45, s * 0.5, s * 0.35);
        if (e.on) { ctx.shadowColor = "#ff7a3d"; ctx.shadowBlur = 14; ctx.fillRect(x + s * 0.3, y + s * 0.5, s * 0.4, s * 0.2); ctx.shadowBlur = 0; }
        if (e.inItem) drawItem(e.inItem, x + s * 0.3, y + s * 0.25, z * 0.5);
        if (e.outN) drawItem(e.outItem, x + s * 0.7, y + s * 0.25, z * 0.5);
        if (e.on) { ctx.fillStyle = "#5dffb0"; ctx.fillRect(x + 4, y + s - 6, (s - 8) * e.prog, 3); }
        break;
      }
      case "assembler": {
        ctx.fillStyle = e.type === "assembler2" ? "#24163a" : "#172230"; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = e.type === "assembler2" ? "#d02aff" : "#00f0ff"; ctx.globalAlpha = e.on ? 1 : 0.4; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, s - 6, s - 6); ctx.globalAlpha = 1;
        if (e.recipe) {
          const out = Object.keys(F.RECIPES[e.recipe].out)[0];
          drawItem(out, x + s / 2, y + s / 2, z * 1.3);
          if (e.on) { ctx.fillStyle = "#5dffb0"; ctx.fillRect(x + 6, y + s - 8, (s - 12) * e.prog, 4); }
          if (e.outN) { ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.max(9, z * 0.4)}px 'Share Tech Mono', monospace`; ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillText(String(e.outN), x + s - 5, y + 5); }
        } else { ctx.fillStyle = "#fcee0a"; ctx.font = `700 ${z * 0.5}px Rajdhani`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", x + s / 2, y + s / 2); }
        break;
      }
      case "chest": {
        ctx.fillStyle = "#6a4a2a"; ctx.fillRect(x + z * 0.12, y + z * 0.2, z * 0.76, z * 0.66);
        ctx.fillStyle = "#3a2818"; ctx.fillRect(x + z * 0.12, y + z * 0.42, z * 0.76, z * 0.06);
        ctx.fillStyle = "#fcee0a"; ctx.fillRect(x + z * 0.45, y + z * 0.36, z * 0.1, z * 0.16);
        break;
      }
      case "silo": {
        ctx.fillStyle = "#1c1e28"; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = "#fcee0a"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.strokeRect(x + 4, y + 4, s - 8, s - 8); ctx.setLineDash([]);
        const cx = x + s / 2, cy = y + s / 2;
        ctx.fillStyle = "#0a0a10"; ctx.beginPath(); ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2); ctx.fill();
        // anneau : avancement des pièces de fusée
        ctx.strokeStyle = "#5dffb0"; ctx.lineWidth = Math.max(2, z * 0.14);
        ctx.beginPath(); ctx.arc(cx, cy, s * 0.36, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * e.parts) / F.ROCKET_PARTS); ctx.stroke();
        if (e.payload) drawItem(e.payload, x + s - z * 0.6, y + z * 0.6, z * 0.7);
        // fusée (monte pendant le lancement)
        if (e.parts > 0 || e.launchT > 0) {
          const k = e.launchT > 0 ? (F.LAUNCH_TIME - e.launchT) / F.LAUNCH_TIME : 0;
          const lift = k * k * H * 1.2;
          const rh = s * 0.55 * (e.launchT > 0 ? 1 : 0.35 + 0.65 * (e.parts / F.ROCKET_PARTS));
          const rw = s * 0.14;
          const by = cy + s * 0.25 - lift;
          if (e.launchT > 0) {
            ctx.fillStyle = `rgba(255,${150 + Math.random() * 80},60,.9)`; ctx.shadowColor = "#ff9a3c"; ctx.shadowBlur = 20;
            ctx.beginPath(); ctx.moveTo(cx - rw * 0.6, by); ctx.lineTo(cx + rw * 0.6, by); ctx.lineTo(cx, by + rw * (3 + Math.random() * 2)); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
          }
          ctx.fillStyle = "#e0e8ff"; ctx.fillRect(cx - rw / 2, by - rh, rw, rh);
          ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.moveTo(cx - rw / 2, by - rh); ctx.lineTo(cx + rw / 2, by - rh); ctx.lineTo(cx, by - rh - rw); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = "#fff"; ctx.font = `${Math.max(9, z * 0.38)}px 'Share Tech Mono', monospace`; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        ctx.fillText(`${e.parts}/${F.ROCKET_PARTS}`, x + 6, y + s - 4);
        break;
      }
      case "hq": {
        ctx.fillStyle = "#1a0f24"; ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 3; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 16; ctx.strokeRect(x + 4, y + 4, s - 8, s - 8); ctx.shadowBlur = 0;
        ctx.fillStyle = "#ff2a6d"; ctx.font = `italic 700 ${z * 1.1}px Rajdhani, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("QG", x + s / 2, y + s / 2 - z * 0.3);
        ctx.font = `${Math.max(9, z * 0.38)}px 'Share Tech Mono', monospace`; ctx.fillStyle = "#fff";
        ctx.fillText(`${f.delivered}/${F.GOAL}`, x + s / 2, y + s / 2 + z * 0.6);
        break;
      }
    }
  }
  const DXs = (d) => F.DX[d];
  const DYs = (d) => F.DY[d];

  function drawBeltItems(e) {
    const z = zoom;
    for (const it of e.items) {
      const p = it.pos - 0.5;
      const cx = sx(e.x) + z / 2 + F.DX[e.dir] * p * z;
      const cy = sy(e.y) + z / 2 + F.DY[e.dir] * p * z;
      drawItem(it.item, cx, cy, z * 0.46);
    }
  }

  function render(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#08070c"; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(groundImg, sx(0), sy(0), F.MW * zoom, F.MH * zoom);
    ctx.imageSmoothingEnabled = true;
    const x0 = Math.floor(cam.x - W / 2 / zoom) - 3, x1 = Math.ceil(cam.x + W / 2 / zoom) + 1;
    const y0 = Math.floor(cam.y - H / 2 / zoom) - 3, y1 = Math.ceil(cam.y + H / 2 / zoom) + 1;
    const vis = [];
    for (const e of f.ents.values()) if (e.x + e.size >= x0 && e.x <= x1 && e.y + e.size >= y0 && e.y <= y1) vis.push(e);
    for (const e of vis) if (e.kind === "belt") drawEntity(e, t);
    for (const e of vis) if (e.kind === "belt") drawBeltItems(e);
    for (const e of vis) if (e.kind !== "belt" && e.kind !== "inserter") drawEntity(e, t);
    for (const e of vis) if (e.kind === "inserter") drawEntity(e, t);

    // sélection
    if (selected && f.ents.has(selected.id)) {
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect(sx(selected.x) + 1, sy(selected.y) + 1, selected.size * zoom - 2, selected.size * zoom - 2);
      ctx.setLineDash([]);
    }
    // fantôme du bâtiment en main
    if (hover && tool) {
      const B = F.BUILD[tool];
      const gx = hover.x - Math.floor((B.size - 1) / 2), gy = hover.y - Math.floor((B.size - 1) / 2);
      const ok = F.canPlace(f, tool, gx, gy) && (f.inv[tool] || 0) > 0;
      ctx.fillStyle = ok ? "rgba(93,255,176,.18)" : "rgba(255,42,109,.25)";
      ctx.strokeStyle = ok ? "#5dffb0" : "#ff2a6d"; ctx.lineWidth = 2;
      ctx.fillRect(sx(gx), sy(gy), B.size * zoom, B.size * zoom);
      ctx.strokeRect(sx(gx) + 1, sy(gy) + 1, B.size * zoom - 2, B.size * zoom - 2);
      if (B.kind !== "chest" && B.kind !== "furnace" && B.kind !== "assembler") {
        if (B.kind === "drill") { const [ox, oy] = F.drillOut({ x: gx, y: gy, size: B.size, dir }); arrow(sx(ox) + zoom / 2, sy(oy) + zoom / 2, dir, zoom * 0.25, "#fcee0a"); }
        else arrow(sx(gx) + zoom / 2, sy(gy) + zoom / 2, dir, zoom * 0.3, "#fff");
      }
    } else if (hover) {
      ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1;
      ctx.strokeRect(sx(hover.x) + 0.5, sy(hover.y) + 0.5, zoom - 1, zoom - 1);
    }
    drawHud();
  }

  function drawHud() {
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    const space = f.won && f.techs.has("neuro");
    ctx.fillStyle = "rgba(8,7,12,.75)"; ctx.fillRect(10, 10, 330, space ? 76 : 52);
    ctx.font = "700 18px Rajdhani, sans-serif"; ctx.fillStyle = "#ff5cc8";
    ctx.fillText(f.won ? "OBJECTIF ATTEINT : projet Neural terminé !" : `Implants livrés au QG : ${f.delivered} / ${F.GOAL}`, 18, 14);
    ctx.fillStyle = "#222"; ctx.fillRect(18, 40, 314, 8);
    ctx.fillStyle = "#ff5cc8"; ctx.fillRect(18, 40, 314 * Math.min(1, f.delivered / F.GOAL), 8);
    if (space) {
      // extension K2 + SE : étapes vers le vaisseau à distorsion
      const steps = ["k2_metal", "k2_elec", "se_rocket", "se_astro", "se_deep"].filter((t) => f.techs.has(t)).length + (f.spaceWon ? 1 : 0);
      ctx.fillStyle = "#00f0ff"; ctx.font = "700 15px Rajdhani, sans-serif";
      ctx.fillText(f.spaceWon ? "EXTENSION : le vaisseau à distorsion a quitté le système !" : `Extension K2 + SE : ${steps} / 6 · vise l'étoile lointaine`, 18, 56);
      ctx.fillStyle = "#222"; ctx.fillRect(18, 74, 314, 5);
      ctx.fillStyle = "#00f0ff"; ctx.fillRect(18, 74, (314 * steps) / 6, 5);
    }
    // file de fabrication
    if (f.queue.length) {
      const q = f.queue[0];
      const R = F.RECIPES[q.id];
      ctx.fillStyle = "rgba(8,7,12,.75)"; ctx.fillRect(W - 230, 10, 220, 40);
      drawItem(Object.keys(R.out)[0], W - 210, 30, 26);
      ctx.fillStyle = "#fff"; ctx.font = "13px 'Share Tech Mono', monospace";
      ctx.fillText(`Fabrication… (${f.queue.length})`, W - 190, 15);
      ctx.fillStyle = "#222"; ctx.fillRect(W - 190, 33, 170, 6);
      ctx.fillStyle = "#00f0ff"; ctx.fillRect(W - 190, 33, 170 * (1 - q.left / R.time), 6);
    }
    // infobulle de la case survolée
    if (hover) {
      const e = F.entityAt(f, hover.x, hover.y);
      const o = F.ORES[f.ore[hover.y * F.MW + hover.x]];
      const txt = e ? `${e.kind === "hq" ? "QG" : F.ITEMS[e.type].name}${e.kind === "assembler" && e.recipe ? " · " + F.ITEMS[Object.keys(F.RECIPES[e.recipe].out)[0]].name : ""}` : o ? `${F.ITEMS[o].name} (clic pour piocher)` : "";
      if (txt) {
        ctx.font = "14px 'Share Tech Mono', monospace";
        const w = ctx.measureText(txt).width + 16;
        ctx.fillStyle = "rgba(8,7,12,.8)"; ctx.fillRect(10, H - 34, w, 24);
        ctx.fillStyle = "#fff"; ctx.fillText(txt, 18, H - 29);
      }
    }
    if (tool) {
      const txt = `${F.ITEMS[tool].name} ${ARROWS[dir]} · R tourner · Échap lâcher`;
      ctx.font = "14px 'Share Tech Mono', monospace"; ctx.textAlign = "right";
      const w = ctx.measureText(txt).width + 16;
      ctx.fillStyle = "rgba(8,7,12,.8)"; ctx.fillRect(W - 10 - w, H - 34, w, 24);
      ctx.fillStyle = "#fcee0a"; ctx.fillText(txt, W - 18, H - 29);
    }
    if (toast && toast.t > 0) {
      ctx.font = "700 20px Rajdhani, sans-serif"; ctx.textAlign = "center";
      const w = ctx.measureText(toast.text).width + 30;
      ctx.globalAlpha = Math.min(1, toast.t);
      ctx.fillStyle = "rgba(8,7,12,.85)"; ctx.fillRect(W / 2 - w / 2, 74, w, 34);
      ctx.fillStyle = toast.color || "#5dffb0"; ctx.fillText(toast.text, W / 2, 81);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- Actions de la souris ---------- */

  function placeAt(tx, ty) {
    const B = F.BUILD[tool];
    const gx = tx - Math.floor((B.size - 1) / 2), gy = ty - Math.floor((B.size - 1) / 2);
    if (!(f.inv[tool] > 0)) { say(`Plus de ${F.ITEMS[tool].name.toLowerCase()} : fabrique-en dans le panneau.`, "#ff2a6d"); return false; }
    const e = F.place(f, tool, gx, gy, dir);
    if (e) { sfx("select"); refreshSide(true); }
    return !!e;
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture?.(e.pointerId);
    const p = tileAt(e);
    hover = p;
    if (e.button === 2) { drag = { mode: "remove" }; removeAt(p.x, p.y); return; }
    if (e.button === 1) { drag = { mode: "pan", px: p.px, py: p.py, cx: cam.x, cy: cam.y }; return; }
    if (tool) {
      drag = { mode: "place", last: { x: p.x, y: p.y } };
      placeAt(p.x, p.y);
      return;
    }
    const ent = F.entityAt(f, p.x, p.y);
    if (ent) { selected = ent; refreshSide(true); drag = null; return; }
    if (F.ORES[f.ore[p.y * F.MW + p.x]]) { drag = { mode: "mine" }; mineT = 0; mine(p.x, p.y); return; }
    selected = null; refreshSide(true);
    drag = { mode: "pan", px: p.px, py: p.py, cx: cam.x, cy: cam.y };
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = tileAt(e);
    hover = p.x >= 0 && p.y >= 0 && p.x < F.MW && p.y < F.MH ? p : null;
    if (!drag) return;
    if (drag.mode === "pan") { cam.x = drag.cx - (p.px - drag.px) / zoom; cam.y = drag.cy - (p.py - drag.py) / zoom; clampCam(); }
    else if (drag.mode === "remove") removeAt(p.x, p.y);
    else if (drag.mode === "place" && (p.x !== drag.last.x || p.y !== drag.last.y)) {
      // en glissant, les tapis et les bras s'orientent dans le sens du geste
      const dx = p.x - drag.last.x, dy = p.y - drag.last.y;
      if (F.BUILD[tool].size === 1 && Math.abs(dx) + Math.abs(dy) === 1) {
        const nd = dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3;
        const prev = F.entityAt(f, drag.last.x, drag.last.y);
        if (prev && prev.type === tool && F.BUILD[tool].kind === "belt") prev.dir = nd;
        dir = nd;
      }
      drag.last = { x: p.x, y: p.y };
      if (F.BUILD[tool].size === 1) placeAt(p.x, p.y);
    }
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => { hover = null; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const p = tileAt(e);
    const before = { x: (p.px - W / 2) / zoom + cam.x, y: (p.py - H / 2) / zoom + cam.y };
    zoom = Math.max(12, Math.min(56, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    cam.x = before.x - (p.px - W / 2) / zoom; cam.y = before.y - (p.py - H / 2) / zoom;
    clampCam();
  }, { passive: false });

  function removeAt(tx, ty) {
    const e = F.entityAt(f, tx, ty);
    if (!e || e.kind === "hq") return;
    if (selected === e) selected = null;
    if (F.removeAt(f, tx, ty)) { sfx("pickup"); refreshSide(true); }
  }
  function mine(tx, ty) {
    const o = F.mineHand(f, tx, ty);
    if (o) { sfx("punch"); refreshSide(); }
  }

  /* ---------- Clavier ---------- */

  document.addEventListener("keydown", (e) => {
    if (!active || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    const moveKeys = { z: "up", w: "up", arrowup: "up", s: "down", arrowdown: "down", q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
    if (moveKeys[k]) { keys.add(moveKeys[k]); e.preventDefault(); return; }
    if (k === "r") {
      e.preventDefault();
      if (tool) dir = (dir + 1) % 4;
      else if (hover && F.rotateAt(f, hover.x, hover.y)) sfx("select");
      return;
    }
    if (k === "escape") { tool = null; selected = null; renderToolbar(); refreshSide(true); return; }
    // rangée du haut : chiffres en QWERTY, & é " ' ( … en AZERTY
    let idx = -1;
    if (/^Digit[1-9]$/.test(e.code)) idx = Number(e.code.slice(5)) - 1;
    else if (AZERTY.includes(e.key)) idx = AZERTY.indexOf(e.key);
    if (idx >= 0) {
      const list = toolList();
      if (list[idx]) { e.preventDefault(); pickTool(list[idx]); }
    }
  });
  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    const map = { z: "up", w: "up", arrowup: "up", s: "down", arrowdown: "down", q: "left", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
    if (map[k]) keys.delete(map[k]);
  });
  window.addEventListener("blur", () => keys.clear());

  /* ---------- Barre des bâtiments ---------- */

  const toolList = () => F.PLACEABLE.filter((t) => F.unlocked(f, t));
  function pickTool(t) {
    tool = tool === t ? null : t;
    selected = null;
    renderToolbar();
    refreshSide(true);
    canvas.focus({ preventScroll: true });
  }
  function renderToolbar() {
    if (!f) { toolbar.replaceChildren(); return; }
    toolbar.replaceChildren(...toolList().map((t, i) => h("button", {
      class: `uf-tool${tool === t ? " is-on" : ""}`, type: "button", title: `${F.ITEMS[t].name} (${i + 1})`, onclick: () => pickTool(t),
    }, iconImg(t), h("span", { class: "uf-tool-n" }, String(f.inv[t] || 0)), h("span", { class: "uf-tool-k" }, String(i + 1)))),
    h("button", { class: "uf-tool uf-tool-text", type: "button", title: "Tourner (R)", onclick: () => { dir = (dir + 1) % 4; } }, `↻ ${ARROWS[dir]}`));
  }

  /* ---------- Panneau de droite ---------- */

  function costLine(obj) {
    return h("span", { class: "uf-cost" }, ...Object.entries(obj).map(([k, v]) => h("span", { class: `uf-cost-i${(f.inv[k] || 0) >= v ? "" : " is-miss"}`, title: F.ITEMS[k].name }, iconImg(k, "uf-icon-s"), `${v}`)));
  }

  function selectedBox() {
    const e = selected;
    if (!e || !f.ents.has(e.id)) return null;
    const kids = [h("h3", { class: "uf-h" }, e.kind === "hq" ? "QG" : F.ITEMS[e.type].name)];
    const contents = (label, list) => h("p", { class: "uf-line" }, `${label} : `, ...(list.length ? list.map(([k, v]) => h("span", { class: "uf-cost-i" }, iconImg(k, "uf-icon-s"), String(v))) : ["vide"]));
    if (e.kind === "hq") kids.push(h("p", { class: "uf-line" }, "Tout ce qui entre ici va dans ton stock. Livre-y les implants neuraux."));
    if (e.kind === "drill") kids.push(h("p", { class: "uf-line" }, e.oreType ? `Extrait : ${F.ITEMS[e.oreType].name} (1 toutes les ${F.BUILD[e.type].period} s). Sortie : la flèche jaune.` : "Pas de minerai sous cette foreuse."));
    if (e.kind === "furnace") {
      kids.push(contents("Entrée", e.inItem ? [[e.inItem, e.inN]] : []), contents("Sortie", e.outN ? [[e.outItem, e.outN]] : []));
    }
    if (e.kind === "assembler") {
      kids.push(h("div", { class: "uf-recipes" }, ...F.MACHINE_RECIPES.filter((r) => F.unlocked(f, r)).map((r) => {
        const out = Object.keys(F.RECIPES[r].out)[0];
        return h("button", { class: `uf-recipe${e.recipe === r ? " is-on" : ""}`, type: "button", title: F.ITEMS[out].name, onclick: () => { F.setRecipe(f, e, r); refreshSide(true); } }, iconImg(out));
      })));
      if (e.recipe) {
        const R = F.RECIPES[e.recipe];
        kids.push(h("p", { class: "uf-line" }, "Recette : ", costLine(R.in), ` → ${F.ITEMS[Object.keys(R.out)[0]].name} (${R.time} s)`));
        kids.push(contents("Contenu", Object.entries(e.inv).filter(([, v]) => v > 0)), contents("Produit", e.outN ? [[Object.keys(R.out)[0], e.outN]] : []));
      } else kids.push(h("p", { class: "uf-line" }, "Choisis ce que cet assembleur fabrique."));
    }
    if (e.kind === "chest") kids.push(contents("Contenu", Object.entries(e.inv)));
    if (e.kind === "furnace") kids.push(h("p", { class: "uf-line" }, `Vitesse ×${F.BUILD[e.type].speed}. `, f.techs.has("k2_metal") ? "Accepte aussi les plaques de fer (5 → 1 acier), les métaux rares et l'imersite." : ""));
    if (e.kind === "silo") {
      const d = F.destById(e.dest);
      kids.push(h("p", { class: "uf-line" }, `Pièces de fusée : ${e.parts} / ${F.ROCKET_PARTS} · charge utile : ${e.payload ? F.ITEMS[e.payload].name : `aucune (il faut : ${F.ITEMS[d.payload].name.toLowerCase()})`}`));
      kids.push(h("p", { class: "uf-line" }, e.launchT > 0 ? `🚀 Lancement en cours… ${Math.ceil(e.launchT)} s` : "La fusée décolle toute seule dès qu'elle est complète et chargée. Des bras peuvent la remplir."));
      kids.push(h("div", { class: "uf-dests" }, ...F.DESTS.map((dd) => {
        const open = F.destOpen(f, dd);
        return h("button", { class: `uf-dest${e.dest === dd.id ? " is-on" : ""}${dd.final ? " is-final" : ""}`, type: "button", disabled: !open || e.launchT > 0,
          title: open ? dd.text : `Nécessite : ${F.TECHS.find((t) => t.id === dd.tech).name}`,
          onclick: () => { F.setDest(f, e, dd.id); refreshSide(true); } },
          iconImg(dd.payload, "uf-icon-s"), h("span", {}, dd.name), f.launches[dd.id] ? h("small", {}, ` ×${f.launches[dd.id]}`) : null,
          open ? null : h("small", {}, " 🔒"));
      })));
      kids.push(h("p", { class: "uf-line" }, d.text));
    }
    if (e.kind === "inserter") kids.push(h("p", { class: "uf-line" }, `Prend derrière, pose devant (${ARROWS[e.dir]}). Un cycle toutes les ${F.BUILD[e.type].period} s.`));
    if (e.kind === "belt") kids.push(h("p", { class: "uf-line" }, `Vers ${ARROWS[e.dir]} · ${F.BUILD[e.type].speed} cases/s.`));
    const actions = [];
    if (e.kind === "silo") actions.push(h("button", { class: "button button-primary", type: "button", disabled: e.launchT > 0, onclick: () => { const n = F.loadSilo(f, e); if (n) sfx("pickup"); else say("Rien à charger : fabrique des pièces de fusée et la charge utile.", "#ff2a6d"); refreshSide(true); } }, "Charger depuis le stock"));
    if (["furnace", "assembler", "chest", "drill"].includes(e.kind)) actions.push(h("button", { class: "button button-secondary", type: "button", onclick: () => { F.collect(f, e); sfx("pickup"); refreshSide(true); } }, "Tout récupérer"));
    if (e.kind !== "hq" && e.kind !== "chest" && e.kind !== "silo") actions.push(h("button", { class: "button button-secondary", type: "button", onclick: () => { F.rotateAt(f, e.x, e.y); refreshSide(true); } }, "Tourner (R)"));
    if (e.kind !== "hq") actions.push(h("button", { class: "button button-secondary", type: "button", onclick: () => { removeAt(e.x, e.y); } }, "Démonter"));
    kids.push(h("div", { class: "uf-actions" }, ...actions));
    return h("section", { class: "uf-box chamfer" }, ...kids);
  }

  function sideSignature() {
    const sel = selected && f.ents.has(selected.id) ? JSON.stringify([selected.id, selected.recipe, selected.inv, selected.outN, selected.inN, selected.dir, selected.oreType, selected.parts, selected.payload, selected.dest, Math.ceil(selected.launchT || 0)]) : "";
    return JSON.stringify([f.inv, [...f.techs], f.queue.length, sel, tool]);
  }

  function refreshSide(force = false) {
    if (!f) return;
    const sig = sideSignature();
    if (!force && sig === panelSig) return;
    panelSig = sig;
    renderToolbar();
    const stock = Object.entries(f.inv).filter(([, v]) => v > 0).sort((a, b) => Object.keys(F.ITEMS).indexOf(a[0]) - Object.keys(F.ITEMS).indexOf(b[0]));
    const craftable = Object.keys(F.RECIPES).filter((r) => F.unlocked(f, r));
    side.replaceChildren(...[
      selectedBox(),
      h("section", { class: "uf-box chamfer" },
        h("h3", { class: "uf-h" }, "Stock"),
        h("div", { class: "uf-stock" }, ...(stock.length ? stock.map(([k, v]) => h("span", { class: "uf-stock-i", title: F.ITEMS[k].name }, iconImg(k), h("span", {}, fmtShort(v)))) : [h("span", { class: "uf-line" }, "Vide")]))),
      h("section", { class: "uf-box chamfer" },
        h("h3", { class: "uf-h" }, "Fabriquer à la main"),
        h("div", { class: "uf-craft" }, ...craftable.map((r) => {
          const R = F.RECIPES[r];
          const out = Object.keys(R.out)[0];
          const ok = F.canCraft(f, r);
          return h("div", { class: `uf-craft-row${ok ? "" : " is-off"}` },
            iconImg(out), h("span", { class: "uf-craft-name" }, `${F.ITEMS[out].name}${R.out[out] > 1 ? ` ×${R.out[out]}` : ""}`), costLine(R.in),
            h("button", { class: "uf-mini", type: "button", disabled: !ok, onclick: () => { F.craft(f, r, 1); refreshSide(true); } }, "+1"),
            h("button", { class: "uf-mini", type: "button", disabled: !F.canCraft(f, r, 5), onclick: () => { F.craft(f, r, 5); refreshSide(true); } }, "+5"));
        })),
        f.queue.length ? h("button", { class: "uf-mini uf-cancel", type: "button", onclick: () => { F.cancelQueue(f); refreshSide(true); } }, `Annuler la file (${f.queue.length})`) : null),
      h("section", { class: "uf-box chamfer" },
        h("h3", { class: "uf-h" }, "Recherche"),
        ...F.TECHS.map((T) => {
          const done = f.techs.has(T.id);
          const avail = T.req.every((r) => f.techs.has(r));
          return h("div", { class: `uf-tech${done ? " is-done" : avail ? "" : " is-locked"}` },
            h("div", { class: "uf-tech-head" }, h("strong", {}, T.name), T.mod ? h("span", { class: `uf-mod uf-mod-${T.mod.toLowerCase()}` }, T.mod) : null, done ? h("span", { class: "uf-ok" }, "✓") : null),
            h("p", { class: "uf-line" }, avail ? T.text : `Nécessite : ${T.req.map((r) => F.TECHS.find((x) => x.id === r).name).join(", ")}`),
            done ? null : h("div", { class: "uf-tech-foot" }, costLine(T.cost),
              h("button", { class: "uf-mini", type: "button", disabled: !F.canResearch(f, T.id), onclick: () => { if (F.research(f, T.id)) refreshSide(true); } }, "Rechercher")));
        })),
    ].filter(Boolean));
  }

  function renderFooter() {
    const st = sv();
    footer.replaceChildren(
      h("div", { class: "uf-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { save(); say("Usine sauvegardée"); } }, "Sauvegarder"),
        h("button", { class: `button ${confirmNew ? "button-primary" : "button-secondary"}`, type: "button", onclick: () => {
          if (!confirmNew) { confirmNew = true; renderFooter(); setTimeout(() => { confirmNew = false; if (active) renderFooter(); }, 4000); return; }
          confirmNew = false; newGame(); } }, confirmNew ? "Confirmer : tout effacer ?" : "Nouvelle carte"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveFactory(); renderFooter(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
        h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, "Plein écran")),
      h("p", { class: "uf-note" },
        `Recherches terminées : ${st.techsDone} · objectif atteint ${st.wins} fois · record : ${st.best} implants · fusées lancées : ${st.launches}${st.spaceWins ? ` · vaisseaux partis : ${st.spaceWins}` : ""}. `,
        "Chaque recherche rapporte des crédits et 1 ● la première fois ; finir le projet Neural rapporte 5 ●. ",
        "Ensuite, l'extension façon Krastorio 2 + Space Exploration s'ouvre dans la recherche : acier, métaux rares, imersite, silo à fusée et expéditions spatiales, jusqu'au vaisseau à distorsion (10 ●). L'usine continue de tourner seulement quand l'onglet est ouvert."));
  }

  function say(text, color) { toast = { text, t: 2.5, color }; }

  /* ---------- Partie ---------- */

  function newGame() {
    f = F.newFactory();
    cam.x = F.MW / 2; cam.y = F.MH / 2;
    tool = null; selected = null;
    buildGround();
    save();
    refreshSide(true);
    renderFooter();
    say("Nouvelle carte : trouve les filons autour du QG !");
  }

  function load() {
    const s = sv().save;
    try { f = s ? F.loadFactory(s) : null; } catch { f = null; }
    if (!f) { newGame(); return; }
    buildGround();
    refreshSide(true);
    renderFooter();
  }

  function save() {
    if (!f) return;
    const st = sv();
    st.save = F.serialize(f);
    st.best = Math.max(st.best, f.delivered);
    wallet.saveFactory();
  }

  function onEvents(ev) {
    for (const e of ev) {
      if (e.type === "tech") {
        const st = sv();
        const T = F.TECHS.find((t) => t.id === e.id);
        sfx("spell");
        if (!st.rewarded.includes(e.id)) {
          st.rewarded.push(e.id);
          st.techsDone++;
          const i = F.TECHS.indexOf(T);
          const credits = 2000 * (i + 1) + wealthBonus(wallet.credits, 0.004 * (i + 1));
          wallet.addCredits(credits);
          wallet.addBlue(1);
          say(`Recherche « ${T.name} » terminée · +${fmtShort(credits)} crédits · +1 ●`);
        } else say(`Recherche « ${T.name} » terminée`);
        save();
        renderFooter();
      } else if (e.type === "win") {
        const st = sv();
        const first = !st.wins;
        st.wins++;
        const credits = wealthBonus(wallet.credits, 0.03) + 20000;
        wallet.addCredits(credits);
        wallet.addBlue(first ? 5 : 1);
        say(`Projet Neural terminé ! +${fmtShort(credits)} crédits · +${first ? 5 : 1} ●${first ? " · carte « L'Ingénieure en chef » débloquée" : ""}`, "#ff5cc8");
        sfx("super");
        save();
        renderFooter();
      } else if (e.type === "liftoff") {
        sfx("bomb");
        say(`🚀 Décollage vers ${F.destById(e.dest).name} !`, "#fcee0a");
      } else if (e.type === "launch") {
        const st = sv();
        st.launches++;
        const d = F.destById(e.dest);
        if (!d.final) say(`Capsule de retour (${d.name}) : ${Object.entries(d.loot).map(([k, v]) => `+${v} ${F.ITEMS[k].name.toLowerCase()}`).join(", ")}`, "#00f0ff");
        sfx("power");
        save();
        renderFooter();
      } else if (e.type === "spacewin") {
        const st = sv();
        const first = !st.spaceWins;
        st.spaceWins++;
        const credits = wealthBonus(wallet.credits, 0.06) + 100000;
        wallet.addCredits(credits);
        wallet.addBlue(first ? 10 : 2);
        say(`Le vaisseau à distorsion a quitté le système ! +${fmtShort(credits)} crédits · +${first ? 10 : 2} ●`, "#ff2a6d");
        sfx("super");
        save();
        renderFooter();
      } else if (e.type === "crafted") sfx("select");
    }
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (f) {
      // déplacement de la vue au clavier
      const sp = (600 / zoom) * dt;
      if (keys.has("left")) cam.x -= sp;
      if (keys.has("right")) cam.x += sp;
      if (keys.has("up")) cam.y -= sp;
      if (keys.has("down")) cam.y += sp;
      clampCam();
      // piocher en maintenant le clic
      if (drag?.mode === "mine" && hover) { mineT += dt; if (mineT >= 0.35) { mineT = 0; mine(hover.x, hover.y); } }
      acc += dt;
      let n = 0;
      while (acc >= F.STEP && n < 8) { acc -= F.STEP; n++; const ev = F.update(f); if (ev.length) onEvents(ev); }
      if (n >= 8) acc = 0;
      if (toast) toast.t -= dt;
      saveT += dt;
      if (saveT > 20) { saveT = 0; save(); }
      render(now / 1000);
      sideT += dt;
      if (sideT > 0.25) { sideT = 0; refreshSide(); }
    }
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener("pagehide", () => { if (f) save(); });

  return {
    activate() {
      active = true; last = 0;
      if (!icons.gear) makeIcons();
      if (!f) load(); else { refreshSide(true); renderFooter(); }
      if (!raf) raf = requestAnimationFrame(frame);
    },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; keys.clear(); drag = null; save(); },
  };
}
