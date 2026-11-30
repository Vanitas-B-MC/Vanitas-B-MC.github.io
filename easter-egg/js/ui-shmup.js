// js/ui-shmup.js — interface d'« Essaim » (la logique est dans shmup.js).
// L'aire de jeu (420 × 520) est à gauche du canvas, les compteurs à droite, comme dans les Touhou.
// Les balles sont pré-dessinées une fois par forme et par couleur (avec leur halo), puis simplement copiées :
// c'est ce qui permet d'en afficher des centaines sans ralentir.
// Commandes : flèches / ZQSD / WASD pour bouger, Maj : mode concentré, X, B ou Espace : bombe, P ou Échap : pause.
// Sur téléphone : glisser le doigt n'importe où pour déplacer le vaisseau (tir automatique).

import * as S from "./shmup.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const FX = 40;
const FY = 10;
const COLORS = ["#ff2a6d", "#00f0ff", "#5dffb0", "#fcee0a"];

export function createShmupUI(root, wallet) {
  let active = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let g = null;
  let screen = "menu";          // menu · play · pause · over · won
  let diff = "normal";
  let result = null;
  let scroll = 0;
  let shake = 0;
  let spellFlash = 0;
  let offX = 0;
  let offY = 0;
  const keys = new Set();
  const touch = { dx: 0, dy: 0, id: null, lx: 0, ly: 0, bomb: false, focus: false };
  let sprites = null;

  const sv = () => wallet.data.shmup;
  const sfx = createSfx(() => sv().sfx !== false);

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "es-canvas", tabindex: "0", "aria-label": "Essaim : écran de jeu" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const tbtn = (label, key) => {
    const b = h("button", { class: "es-tbtn", type: "button" }, label);
    const set = (v) => (e) => { e.preventDefault(); touch[key] = v; b.classList.toggle("is-on", v); };
    b.addEventListener("pointerdown", set(true));
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, set(false));
    return b;
  };
  const touchEl = h("div", { class: "es-touch" }, tbtn("Concentré", "focus"), tbtn("Bombe", "bomb"));
  const stage = h("div", { class: "es-stage chamfer" }, canvas, touchEl);
  const panelEl = h("div", { class: "es-panel" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Shoot'em up à pluie de balles façon Touhou. Ton vaisseau ne meurt que si une balle touche son tout petit cœur : frôler les balles rapporte des points. ",
      "Flèches, ZQSD ou WASD pour bouger · Maj : mode concentré (lent et précis, le cœur devient visible) · X, B ou Espace : bombe (efface l'écran) · P : pause. Le tir est automatique. ",
      "Monte en haut de l'écran pour aspirer les objets. Chaque boss lance des « programmes » : réussis-les sans mourir ni bomber pour un gros bonus. Sur téléphone, fais glisser ton doigt sur l'écran."),
    stage, panelEl);

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage)?.catch?.(() => {});
    canvas.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderPanel(); });

  /* ---------- Entrées ---------- */

  const KEYS = { arrowleft: "left", q: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", z: "up", w: "up", arrowdown: "down", s: "down", shift: "focus", x: "bomb", b: "bomb", " ": "bomb" };
  document.addEventListener("keydown", (e) => {
    if (!active || e.target.closest?.("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if ((k === "p" || k === "escape") && (screen === "play" || screen === "pause")) {
      e.preventDefault();
      screen = screen === "play" ? "pause" : "play";
      keys.clear();
      renderPanel();
      return;
    }
    if (screen !== "play") return;
    if (KEYS[k]) { keys.add(KEYS[k]); e.preventDefault(); }
  });
  document.addEventListener("keyup", (e) => { const k = KEYS[e.key.toLowerCase()]; if (k) keys.delete(k); });
  window.addEventListener("blur", () => { keys.clear(); if (screen === "play") { screen = "pause"; renderPanel(); } });

  // glisser le doigt : déplacement relatif (le vaisseau ne se cache pas sous le doigt)
  const scaleOf = () => { const r = canvas.getBoundingClientRect(); return Math.min(r.width / W, r.height / H) || 1; };
  canvas.addEventListener("pointerdown", (e) => {
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "mouse") return;
    touch.id = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY;
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== touch.id) return;
    const s = scaleOf() / 1.3;
    touch.dx += (e.clientX - touch.lx) / s; touch.dy += (e.clientY - touch.ly) / s;
    touch.lx = e.clientX; touch.ly = e.clientY;
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, (e) => { if (e.pointerId === touch.id) touch.id = null; });

  function input() {
    const i = {
      left: keys.has("left"), right: keys.has("right"), up: keys.has("up"), down: keys.has("down"),
      focus: keys.has("focus") || touch.focus, bomb: keys.has("bomb") || touch.bomb,
      touchDx: touch.dx, touchDy: touch.dy,
    };
    touch.dx = 0; touch.dy = 0;
    return i;
  }

  /* ---------- Sprites des balles ---------- */

  function makeSprites() {
    const out = {};
    const mk = (w, hgt, draw) => { const c = document.createElement("canvas"); c.width = w * 2; c.height = hgt * 2; const x = c.getContext("2d"); x.scale(2, 2); draw(x); return { c, w, h: hgt }; };
    COLORS.forEach((col, ci) => {
      out[`orb${ci}`] = mk(18, 18, (x) => {
        const gr = x.createRadialGradient(9, 9, 1, 9, 9, 9);
        gr.addColorStop(0, "#fff"); gr.addColorStop(0.35, "#fff"); gr.addColorStop(0.5, col); gr.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = gr; x.beginPath(); x.arc(9, 9, 9, 0, Math.PI * 2); x.fill();
      });
      out[`big${ci}`] = mk(34, 34, (x) => {
        const gr = x.createRadialGradient(17, 17, 2, 17, 17, 17);
        gr.addColorStop(0, "#fff"); gr.addColorStop(0.45, "#fff"); gr.addColorStop(0.6, col); gr.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = gr; x.beginPath(); x.arc(17, 17, 17, 0, Math.PI * 2); x.fill();
      });
      out[`rice${ci}`] = mk(18, 10, (x) => {
        x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 4;
        x.beginPath(); x.ellipse(9, 5, 7, 3.6, 0, 0, Math.PI * 2); x.fill();
        x.shadowBlur = 0; x.fillStyle = "#fff"; x.beginPath(); x.ellipse(9, 5, 4.5, 1.7, 0, 0, Math.PI * 2); x.fill();
      });
      out[`kunai${ci}`] = mk(18, 10, (x) => {
        x.fillStyle = col; x.beginPath(); x.moveTo(17, 5); x.lineTo(5, 1); x.lineTo(1, 5); x.lineTo(5, 9); x.closePath(); x.fill();
        x.fillStyle = "#fff"; x.fillRect(5, 4, 9, 2);
      });
      out[`star${ci}`] = mk(16, 16, (x) => {
        x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 4; x.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7.5; const a = (i * Math.PI) / 5 - Math.PI / 2; x.lineTo(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); }
        x.closePath(); x.fill(); x.shadowBlur = 0; x.fillStyle = "#fff"; x.beginPath(); x.arc(8, 8, 2, 0, Math.PI * 2); x.fill();
      });
    });
    return out;
  }

  /* ---------- Dessin ---------- */

  function drawBackground() {
    const st = S.STAGES[g.stage];
    const [bg, c1, c2] = st.colors;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S.FW, S.FH);
    // grille en perspective qui défile
    ctx.strokeStyle = c1; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
    const hz = 80;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(S.FW / 2 + i * 12, hz); ctx.lineTo(S.FW / 2 + i * 90, S.FH); ctx.stroke(); }
    for (let i = 0; i < 14; i++) {
      const k = ((i + (scroll / 40) % 1) / 14);
      const y = hz + (S.FH - hz) * k * k;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.FW, y); ctx.stroke();
    }
    // lumières de la ville qui défilent
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 40; i++) {
      const x = (i * 97) % S.FW;
      const y = ((i * 131 + scroll * (0.6 + (i % 3) * 0.3)) % (S.FH + 40)) - 20;
      ctx.fillStyle = i % 2 ? c1 : c2;
      ctx.fillRect(x, y, 2, 2 + (i % 4) * 3);
    }
    ctx.globalAlpha = 1;
    // pendant un programme : fond assombri avec des hexagones
    if (g.boss && g.boss.phases[g.boss.pi]?.spell && g.boss.enter <= 0) {
      ctx.fillStyle = "rgba(10,0,20,.55)"; ctx.fillRect(0, 0, S.FW, S.FH);
      ctx.strokeStyle = c1; ctx.globalAlpha = 0.15;
      const t = g.t;
      for (let yy = -1; yy < 12; yy++) for (let xx = -1; xx < 10; xx++) {
        const cx = xx * 52 + (yy % 2) * 26, cy = yy * 45 + ((t * 30) % 90);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + t * 0.2; ctx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); }
        ctx.closePath(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawShip(p) {
    if (p.deadT > 0) return;
    if (p.inv > 0 && Math.floor(g.t * 20) % 2) ctx.globalAlpha = 0.4;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = "#e8f6ff"; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 10); ctx.lineTo(3, 6); ctx.lineTo(0, 12); ctx.lineTo(-3, 6); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ff2a6d"; ctx.fillRect(-1.5, -6, 3, 6);
    // flamme
    ctx.fillStyle = `rgba(0,240,255,${0.5 + Math.random() * 0.5})`;
    ctx.beginPath(); ctx.moveTo(-3, 11); ctx.lineTo(0, 18 + Math.random() * 5); ctx.lineTo(3, 11); ctx.fill();
    // options (petits drones qui tirent)
    const pw = Math.min(4, Math.floor(p.power));
    for (let i = 0; i < pw; i++) {
      const side = i % 2 ? 1 : -1, rank = Math.floor(i / 2) + 1;
      const ox = p.focus ? side * (8 + rank * 6) : side * (14 + rank * 12);
      ctx.fillStyle = "#fcee0a";
      ctx.beginPath(); ctx.arc(ox, 2 + rank * 3, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (p.focus) {
      // cercle de concentration et point d'impact
      ctx.rotate(g.t * 2);
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    const col = COLORS[e.color];
    ctx.save(); ctx.translate(e.x, e.y);
    if (e.kind === "turret") {
      ctx.rotate(g.t);
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.fillStyle = "#14121f"; ctx.shadowColor = col; ctx.shadowBlur = 10;
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; ctx.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      const s = e.kind === "wing" ? 1.4 : 1;
      ctx.scale(s, s);
      const flap = Math.sin(g.t * 14 + e.x) * 3;
      ctx.fillStyle = col; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(-9, -2 + flap * 0.3, 8, 3 + flap * 0.3, -0.4, 0, Math.PI * 2); ctx.ellipse(9, -2 + flap * 0.3, 8, 3 + flap * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#1a1828"; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(-1.5, -1.5, 3, 3);
    }
    ctx.restore();
  }

  function drawBoss(b) {
    const col = COLORS[[0, 1, 3][g.stage]];
    ctx.save(); ctx.translate(b.x, b.y);
    // anneaux qui tournent
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.rotate(g.t * (k % 2 ? -1 : 1) * (0.6 + k * 0.4));
      ctx.strokeStyle = k === 1 ? "#fff" : col; ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      ctx.setLineDash([10 + k * 6, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 26 + k * 14, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = "#0e0c18"; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(18, 0); ctx.lineTo(0, 22); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 5 + Math.sin(g.t * 6) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // têtes de l'Hydre
    if (b.heads) for (let k = 0; k < 3; k++) {
      const a = b.phaseT * 1.2 + (k * Math.PI * 2) / 3;
      ctx.fillStyle = COLORS[k]; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 80, b.y + Math.sin(a) * 50, 8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBullets() {
    for (const b of g.bullets) {
      const sp = sprites[`${b.type}${b.color}`];
      if (b.type === "orb" || b.type === "big") {
        ctx.drawImage(sp.c, b.x - sp.w / 2, b.y - sp.h / 2, sp.w, sp.h);
      } else {
        const a = b.type === "star" ? g.t * 4 + b.x * 0.01 : Math.atan2(b.vy, b.vx);
        const c = Math.cos(a), s = Math.sin(a);
        ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, (FX + offX + b.x) * dpr, (FY + offY + b.y) * dpr);
        ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, (FX + offX) * dpr, (FY + offY) * dpr);
  }

  function drawItems() {
    for (const it of g.items) {
      if (it.type === "s") { ctx.fillStyle = "#5dffb0"; ctx.fillRect(it.x - 1.5, it.y - 1.5, 3, 3); continue; }
      const big = it.type === "P";
      const sz = big ? 12 : it.type === "p" ? 7 : 9;
      ctx.fillStyle = it.type === "pt" ? "#2a6dff" : "#ff2a6d";
      ctx.fillRect(it.x - sz / 2, it.y - sz / 2, sz, sz);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(it.x - sz / 2 + 0.5, it.y - sz / 2 + 0.5, sz - 1, sz - 1);
      if (big || it.type === "pt") {
        ctx.fillStyle = "#fff"; ctx.font = "700 9px 'Share Tech Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(big ? "P" : "◆", it.x, it.y + 0.5);
      }
    }
  }

  function drawFx() {
    for (const f of g.fx) {
      if (f.kind === "pop") { ctx.globalAlpha = f.t * 4; ctx.strokeStyle = COLORS[f.color] || "#fff"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(f.x, f.y, (0.25 - f.t) * 40 + 2, 0, Math.PI * 2); ctx.stroke(); }
      else if (f.kind === "boom") {
        const k = 1 - f.t / (f.small ? 0.4 : 1.2);
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, k * (f.small ? 26 : 90), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#fcee0a"; ctx.globalAlpha = (1 - k) * 0.5; ctx.beginPath(); ctx.arc(f.x, f.y, k * (f.small ? 16 : 60), 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === "bombwave") {
        const k = 1 - f.t;
        ctx.globalAlpha = f.t; ctx.strokeStyle = "#5dffb0"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(f.x, f.y, k * 520, 0, Math.PI * 2); ctx.stroke();
      } else if (f.kind === "text" || f.kind === "num") {
        ctx.globalAlpha = Math.min(1, f.t * 2);
        ctx.fillStyle = f.kind === "num" ? "#9cf" : "#fcee0a";
        ctx.font = f.kind === "num" ? "11px 'Share Tech Mono', monospace" : "700 22px Rajdhani, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(f.text, f.x, f.y - (f.kind === "num" ? (0.5 - f.t) * 30 : 0));
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFieldOverlay() {
    const b = g.boss;
    if (b && b.enter <= 0) {
      const ph = b.phases[b.pi];
      // barre de vie et étoiles = programmes restants
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(6, 6, S.FW - 60, 6);
      ctx.fillStyle = ph.survival ? "#fcee0a" : "#ff2a6d";
      ctx.fillRect(6, 6, (S.FW - 60) * (ph.survival ? 1 - b.phaseT / ph.time : Math.max(0, b.hp / b.maxHp)), 6);
      const left = b.phases.slice(b.pi + 1).filter((x) => x.spell).length;
      ctx.fillStyle = "#fff"; ctx.font = "12px 'Share Tech Mono', monospace"; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText(`${b.name}${left ? "  " + "★".repeat(left) : ""}`, 8, 16);
      ctx.textAlign = "right"; ctx.font = "700 20px Rajdhani, sans-serif";
      const tl = Math.max(0, ph.time - b.phaseT);
      ctx.fillStyle = tl < 10 ? "#ff2a6d" : "#fff";
      ctx.fillText(tl.toFixed(tl < 10 ? 1 : 0), S.FW - 8, 2);
      if (ph.spell) {
        const k = Math.min(1, b.phaseT * 2);
        ctx.font = "700 15px Rajdhani, sans-serif"; ctx.textAlign = "right";
        ctx.fillStyle = "rgba(10,0,20,.7)";
        const tw = ctx.measureText(ph.spell).width + 16;
        const y = 30 + (1 - k) * 200;
        ctx.fillRect(S.FW - tw - 4, y, tw, 22);
        ctx.fillStyle = b.capture ? "#fcee0a" : "#888";
        ctx.fillText(ph.spell, S.FW - 12, y + 3);
      }
    }
    if (g.stageBanner > 0 && g.state === "stage") {
      ctx.globalAlpha = Math.min(1, g.stageBanner);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "700 30px Rajdhani, sans-serif";
      ctx.fillText(S.STAGES[g.stage].name, S.FW / 2, S.FH / 2 - 40);
      ctx.globalAlpha = 1;
    }
    if (g.state === "clear") {
      ctx.fillStyle = "#5dffb0"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 34px Rajdhani, sans-serif";
      ctx.fillText("NIVEAU TERMINÉ", S.FW / 2, S.FH / 2 - 40);
    }
    if (screen === "pause" || screen === "over" || screen === "won") {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(0, 0, S.FW, S.FH);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 44px Rajdhani, sans-serif";
      ctx.fillStyle = screen === "won" ? "#5dffb0" : screen === "over" ? "#ff2a6d" : "#fff";
      ctx.fillText(screen === "pause" ? "PAUSE" : screen === "won" ? "VICTOIRE" : "FIN DE PARTIE", S.FW / 2, S.FH / 2 - 20);
      ctx.font = "15px 'Share Tech Mono', monospace"; ctx.fillStyle = "#ddd";
      ctx.fillText(screen === "pause" ? "P ou Échap pour reprendre" : `Score ${fmt(g.score)}`, S.FW / 2, S.FH / 2 + 22);
    }
  }

  function drawSide() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x0 = FX + S.FW + 30;
    ctx.fillStyle = "#08070e"; ctx.fillRect(FX + S.FW, 0, W - FX - S.FW, H);
    ctx.fillRect(0, 0, FX, H); ctx.fillRect(0, FY + S.FH, W, H);
    ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 2; ctx.strokeRect(FX - 1, FY - 1, S.FW + 2, S.FH + 2);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = "italic 700 54px Rajdhani, sans-serif"; ctx.fillStyle = "#ff2a6d"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 16;
    ctx.fillText("ESSAIM", x0, 70); ctx.shadowBlur = 0;
    ctx.font = "14px 'Share Tech Mono', monospace"; ctx.fillStyle = "#8f8fb0";
    ctx.fillText(`${S.DIFFS[g.diff].name.toUpperCase()}${g.practice ? " · ENTRAÎNEMENT" : ""}`, x0 + 2, 94);
    const row = (label, val, y, col = "#fff") => {
      ctx.font = "15px 'Share Tech Mono', monospace"; ctx.fillStyle = "#8f8fb0"; ctx.fillText(label, x0, y);
      ctx.font = "700 24px Rajdhani, sans-serif"; ctx.fillStyle = col; ctx.fillText(val, x0 + 130, y + 1);
    };
    row("Record", fmt(Math.max(sv().best[g.diff] || 0, g.practice ? 0 : g.score)), 150, "#a3a3bb");
    row("Score", fmt(g.score), 185, "#fcee0a");
    row("Vies", "★".repeat(Math.max(0, g.p.lives)) || "—", 240, "#ff2a6d");
    row("Bombes", "◆".repeat(g.p.bombs) || "—", 275, "#5dffb0");
    row("Puissance", `${Math.min(4, g.p.power).toFixed(2)} / 4.00`, 330, "#ff7a3d");
    row("Frôlements", fmt(g.graze), 365, "#00f0ff");
    row("Programmes", `${g.captures} / ${g.spells}`, 400, "#b98cff");
    ctx.font = "15px 'Share Tech Mono', monospace"; ctx.fillStyle = "#8f8fb0";
    ctx.fillText(S.STAGES[g.stage].name, x0, 460);
    ctx.fillText("Maj : concentré · X / Espace : bombe · P : pause", x0, 490);
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    offX = 0; offY = 0;
    if (shake > 0 && !prefersReducedMotion()) { offX = (Math.random() - 0.5) * 10 * shake; offY = (Math.random() - 0.5) * 10 * shake; }
    ctx.setTransform(dpr, 0, 0, dpr, (FX + offX) * dpr, (FY + offY) * dpr);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, S.FW, S.FH); ctx.clip();
    drawBackground();
    drawItems();
    for (const e of g.enemies) drawEnemy(e);
    if (g.boss) drawBoss(g.boss);
    // tirs du joueur
    ctx.fillStyle = "rgba(200,240,255,.75)";
    for (const s of g.shots) ctx.fillRect(s.x - (s.opt ? 1.5 : 2), s.y - 8, s.opt ? 3 : 4, 14);
    drawShip(g.p);
    drawBullets();
    drawFx();
    if (spellFlash > 0) { ctx.fillStyle = `rgba(255,255,255,${spellFlash * 0.5})`; ctx.fillRect(0, 0, S.FW, S.FH); }
    drawFieldOverlay();
    ctx.restore();
    drawSide();
  }

  function drawIdle() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#07050d"; ctx.fillRect(0, 0, W, H);
    if (!sprites) sprites = makeSprites();
    // une fleur de balles décorative
    const t = performance.now() / 1000;
    for (let i = 0; i < 120; i++) {
      const a = i * 0.52 + t * 0.3;
      const r = (i * 3.1 + t * 40) % 300;
      const sp = sprites[`orb${i % 4}`];
      ctx.globalAlpha = 1 - r / 300;
      ctx.drawImage(sp.c, W / 2 + Math.cos(a) * r - 9, H / 2 + Math.sin(a) * r * 0.6 - 9, 18, 18);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "italic 700 96px Rajdhani, sans-serif"; ctx.fillStyle = "#fff"; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 30;
    ctx.fillText("ESSAIM", W / 2, H / 2 - 20); ctx.shadowBlur = 0;
    ctx.font = "18px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0";
    ctx.fillText("Lance une partie sous l'écran", W / 2, H / 2 + 50);
  }

  /* ---------- Partie ---------- */

  function start(stageIdx = 0, practice = false) {
    if (!sprites) sprites = makeSprites();
    g = S.newGame(diff, stageIdx, practice);
    screen = "play";
    result = null;
    keys.clear();
    renderPanel();
    canvas.focus({ preventScroll: true });
  }

  const SOUND = { shot: null, graze: "graze", item: "power", kill: "hit", boom: "boom", bomb: "bomb", spell: "spell", capture: "pickup", death: "death", bossIn: "spell", extend: "pickup" };
  let shotTick = 0;

  function onEvents(ev) {
    for (const e of ev) {
      if (e === "shot") { if (++shotTick % 3 === 0) sfx("shot"); continue; }
      if (SOUND[e]) sfx(SOUND[e]);
      if (e === "bomb") shake = 0.6;
      if (e === "death") shake = 0.5;
      if (e === "spell") spellFlash = 1;
      if (e === "bossDown") { shake = 0.8; sfx("boom"); }
      if (e === "gameover" || e === "win") end(e === "win");
    }
  }

  function end(won) {
    const st = sv();
    st.games++;
    st.captures += g.captures;
    let blue = 0;
    let firstWin = false;
    if (!g.practice) {
      for (const s of g.clears) if (!st.firstStage[s]) { st.firstStage[s] = true; blue++; }
      st.stageMax = Math.max(st.stageMax, g.clears.length);
      if (won) { firstWin = !st.clears; st.clears++; blue += firstWin ? 3 : 1; }
    }
    const record = !g.practice && g.score > (st.best[g.diff] || 0);
    if (!g.practice) st.best[g.diff] = Math.max(st.best[g.diff] || 0, g.score);
    const credits = Math.round(g.score / (g.practice ? 1200 : 300)) + (won ? wealthBonus(wallet.credits, 0.02) : g.clears.length ? wealthBonus(wallet.credits, 0.004 * g.clears.length) : 0);
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    wallet.saveShmup();
    result = { won, score: g.score, record, credits, blue, firstWin, clears: g.clears.length, captures: g.captures, spells: g.spells, practice: g.practice };
    screen = won ? "won" : "over";
    renderPanel();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!g) drawIdle();
    else {
      if (screen === "play") {
        acc += dt;
        let steps = 0;
        while (acc >= S.STEP && steps < 4) {
          acc -= S.STEP; steps++;
          const ev = S.update(g, input());
          if (ev.length) onEvents(ev);
          if (screen !== "play") break;
        }
        if (steps >= 4) acc = 0;
        scroll += dt * (prefersReducedMotion() ? 20 : 60);
      } else acc = 0;
      shake = Math.max(0, shake - dt);
      spellFlash = Math.max(0, spellFlash - dt * 2);
      render();
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Panneau ---------- */

  function renderPanel() {
    const st = sv();
    const kids = [];
    if ((screen === "won" || screen === "over") && result) {
      kids.push(h("div", { class: "es-end chamfer" },
        h("h3", { class: "subhead" }, result.won ? (result.practice ? "Niveau terminé (entraînement)" : "L'Essaim est vaincu !") : `Fin de partie après ${result.clears} niveau${result.clears > 1 ? "x" : ""}`),
        h("p", {}, `Score ${fmt(result.score)}${result.record ? " · nouveau record !" : ""} · programmes réussis ${result.captures} / ${result.spells}`),
        h("p", {}, `+${fmtShort(result.credits)} crédits${result.blue ? ` · +${result.blue} ●` : ""}${result.firstWin ? " · carte « La Reine de l'Essaim » débloquée dans Duel Néon" : ""}`)));
    }
    const diffs = h("div", { class: "es-diffs", role: "group", "aria-label": "Difficulté" },
      ...Object.entries(S.DIFFS).map(([k, d]) => h("button", { class: `button ${k === diff ? "button-primary" : "button-secondary"}`, type: "button", onclick: () => { diff = k; renderPanel(); } }, d.name)));
    kids.push(diffs);
    kids.push(h("div", { class: "es-actions" },
      h("button", { class: "button button-primary", type: "button", onclick: () => start(0, false) }, g ? "Nouvelle partie" : "Lancer la partie"),
      ...S.STAGES.map((s, i) => h("button", { class: "button button-secondary", type: "button", disabled: i > st.stageMax, title: i > st.stageMax ? "Atteins ce niveau en partie complète pour l'entraîner" : "", onclick: () => start(i, true) }, `Entraînement ${i + 1}`)),
      screen === "pause" ? h("button", { class: "button button-secondary", type: "button", onclick: () => { screen = "play"; renderPanel(); canvas.focus(); } }, "Reprendre") : null,
      h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveShmup(); renderPanel(); } }, `Son : ${st.sfx === false ? "off" : "on"}`),
      h("button", { class: "button button-secondary", type: "button", onclick: toggleFullscreen }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran")));
    const bests = Object.entries(S.DIFFS).map(([k, d]) => `${d.name} ${st.best[k] ? fmt(st.best[k]) : "—"}`).join(" · ");
    kids.push(h("p", { class: "es-note" },
      `Records : ${bests}. Victoires : ${st.clears} · programmes réussis : ${fmt(st.captures)}. `,
      "Battre un boss pour la première fois : 1 ●, finir le jeu : 3 ● la première fois puis 1 ●. L'entraînement rapporte peu."));
    panelEl.replaceChildren(...kids.filter(Boolean));
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; renderPanel(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false; if (raf) cancelAnimationFrame(raf); raf = 0; keys.clear();
      if (screen === "play") screen = "pause";
    },
  };
}
