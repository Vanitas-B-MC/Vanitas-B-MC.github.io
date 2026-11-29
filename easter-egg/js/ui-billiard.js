// js/ui-billiard.js — interface du « Billard néon » (physique, règles et IA dans billiard.js).
//
// Viser : déplace la souris (ou le doigt) autour de la blanche. Tirer : appuie, tire en arrière pour doser la
// puissance, puis relâche. Au clavier : ← → pour viser (Maj = précis), ↑ ↓ pour la puissance, Espace pour tirer.
// Blanche en main (après une faute de l'adversaire) : clique où tu veux la poser.

import * as B from "./billiard.js";
import { h, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const M = 40;                          // largeur des bandes autour du tapis
const CW = B.TW + 2 * M;
const CH = B.TH + 2 * M;
const COLORS = { 1: "#fcee0a", 2: "#3a7bff", 3: "#ff3b3b", 4: "#a855f7", 5: "#ff8a1f", 6: "#22c55e", 7: "#9f1239", 8: "#111" };
const ballColor = (n) => COLORS[n > 8 ? n - 8 : n];
const PCT = { easy: 0.005, normal: 0.01, hard: 0.02 };

export function createBilliardUI(root, wallet) {
  let active = false;
  let raf = 0;
  let level = "normal";
  let g = null;                     // partie en cours
  let phase = "menu";               // menu · aim · moving · ai · over
  let angle = 0;
  let power = 0.5;
  let charging = null;              // { x, y } point d'appui
  let hover = null;                 // position du pointeur sur le tapis
  let ev = null;                    // événements du coup en cours
  let last = 0;
  let paid = false;

  const sv = () => wallet.data.billiard;

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "bl-canvas", "aria-label": "Table de billard" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CW * dpr; canvas.height = CH * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const hudEl = h("div", { class: "bl-hud chamfer" });
  const msgEl = h("p", { class: "bl-msg", role: "status", "aria-live": "polite" });
  const powerEl = h("div", { class: "bl-power", "aria-hidden": "true" }, h("span"));
  const panelEl = h("div", { class: "bl-panel" });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Billard américain (le 8) contre l'IA. Empoche toutes tes boules (pleines ou rayées, attribuées à la première boule empochée), puis le 8. ",
      "Vise avec la souris, appuie et tire en arrière pour doser la puissance, relâche pour tirer. Clavier : ← → viser (Maj = précis), ↑ ↓ puissance, Espace tirer."),
    hudEl, msgEl,
    h("div", { class: "bl-table chamfer" }, canvas, powerEl),
    panelEl);

  /* ---------- Coordonnées ---------- */

  function toTable(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CW - M, y: ((e.clientY - r.top) / r.height) * CH - M };
  }
  const myTurn = () => g && !g.over && g.turn === 0 && phase === "aim";

  canvas.addEventListener("pointermove", (e) => {
    if (!g) return;
    const p = toTable(e);
    hover = p;
    if (!myTurn()) return;
    if (g.inHand) return;
    if (charging) {
      power = Math.max(0, Math.min(1, Math.hypot(p.x - charging.x, p.y - charging.y) / 240));
    } else {
      const cue = g.balls[0];
      angle = Math.atan2(p.y - cue.y, p.x - cue.x);
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!myTurn()) return;
    const p = toTable(e);
    if (g.inHand) {
      if (B.canPlace(g.balls, p.x, p.y)) { g.balls[0].x = p.x; g.balls[0].y = p.y; g.inHand = false; say("Blanche posée. À toi de viser."); }
      else say("Impossible de poser la blanche ici.");
      return;
    }
    const cue = g.balls[0];
    angle = Math.atan2(p.y - cue.y, p.x - cue.x);
    charging = p;
    power = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointerup", () => {
    if (!charging) return;
    charging = null;
    if (power > 0.03 && myTurn()) take(angle, power);
  });
  canvas.addEventListener("pointercancel", () => { charging = null; });
  canvas.addEventListener("pointerleave", () => { hover = null; });

  document.addEventListener("keydown", (e) => {
    if (!active || !myTurn() || g.inHand || e.target.closest?.("input, textarea, select")) return;
    const fine = e.shiftKey ? 0.003 : 0.03;
    if (e.key === "ArrowLeft") { angle -= fine; e.preventDefault(); }
    else if (e.key === "ArrowRight") { angle += fine; e.preventDefault(); }
    else if (e.key === "ArrowUp") { power = Math.min(1, power + 0.05); e.preventDefault(); }
    else if (e.key === "ArrowDown") { power = Math.max(0.05, power - 0.05); e.preventDefault(); }
    else if (e.key === " ") { e.preventDefault(); take(angle, Math.max(0.05, power)); }
  });

  /* ---------- Partie ---------- */

  function say(t) { msgEl.textContent = t; }

  function start(lv) {
    level = lv;
    g = B.newGame(sv().games % 2 === 0 ? 0 : 1);
    phase = "aim";
    paid = false;
    power = 0.6;
    angle = 0;
    say(g.turn === 0 ? "À toi de casser !" : "L'IA casse.");
    renderPanel();
    if (g.turn === 1) aiTurn();
  }

  function take(a, pw) {
    ev = { firstHit: null, potted: [] };
    B.shoot(g.balls, a, pw);
    phase = "moving";
    renderPanel();
  }

  function aiTurn() {
    phase = "ai";
    say("L'IA réfléchit…");
    setTimeout(() => {
      if (!g || g.over) return;
      const s = B.aiShot(g, level);
      if (g.inHand && s.place) { g.balls[0].x = s.place.x; g.balls[0].y = s.place.y; g.inHand = false; }
      angle = s.angle;
      // petite animation de visée avant le tir
      setTimeout(() => { if (g && !g.over && phase === "ai") take(s.angle, s.power); }, 450);
    }, 500);
  }

  function shotDone() {
    B.resolve(g, ev);
    say(g.msg);
    if (g.over) { finish(); return; }
    phase = "aim";
    power = Math.max(power, 0.3);
    renderPanel();
    if (g.turn === 1) aiTurn();
  }

  function finish() {
    phase = "over";
    const st = sv();
    st.games++;
    if (g.winner === 0) {
      st.wins[level]++;
      st.streak++;
      st.best = Math.max(st.best, st.streak);
      if (!paid) {
        paid = true;
        const L = B.LEVELS[level];
        const credits = L.reward + wealthBonus(wallet.credits, PCT[level]);
        wallet.addCredits(credits);
        if (L.blue) wallet.addBlue(L.blue);
        say(`${g.msg} +${fmtShort(credits)} crédits${L.blue ? ` et +${L.blue} ●` : ""}.`);
      }
    } else {
      st.losses++;
      st.streak = 0;
    }
    wallet.saveBilliard();
    renderPanel();
  }

  /* ---------- Rendu ---------- */

  function drawBall(b, alpha = 1) {
    const x = b.x + M;
    const y = b.y + M;
    ctx.save();
    ctx.globalAlpha = alpha;
    const col = b.n === 0 ? "#f4f6ff" : ballColor(b.n);
    ctx.shadowColor = b.n === 8 ? "#ff2a6d" : col;
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(x, y, B.R, 0, Math.PI * 2);
    ctx.fillStyle = b.n > 8 ? "#f4f6ff" : col;
    ctx.fill();
    ctx.shadowBlur = 0;
    if (b.n > 8) {
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, B.R, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = col; ctx.fillRect(x - B.R, y - B.R * 0.5, B.R * 2, B.R);
      ctx.restore();
    }
    if (b.n > 0) {
      ctx.beginPath(); ctx.arc(x, y, B.R * 0.48, 0, Math.PI * 2); ctx.fillStyle = "#f4f6ff"; ctx.fill();
      ctx.fillStyle = "#111"; ctx.font = "700 9px 'Share Tech Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(b.n), x, y + 0.5);
    }
    ctx.beginPath(); ctx.arc(x - 3.5, y - 3.5, 3, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fill();
    ctx.restore();
  }

  function draw() {
    // bandes
    ctx.fillStyle = "#130f1f"; ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 2; ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 14;
    ctx.strokeRect(6, 6, CW - 12, CH - 12); ctx.shadowBlur = 0;
    // tapis
    const felt = ctx.createRadialGradient(CW / 2, CH / 2, 40, CW / 2, CH / 2, CW / 1.6);
    felt.addColorStop(0, "#0f4b4f"); felt.addColorStop(1, "#06222a");
    ctx.fillStyle = felt; ctx.fillRect(M, M, B.TW, B.TH);
    ctx.strokeStyle = "rgba(0,240,255,.55)"; ctx.lineWidth = 2; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 10;
    ctx.strokeRect(M, M, B.TW, B.TH); ctx.shadowBlur = 0;
    // repères
    ctx.fillStyle = "rgba(255,255,255,.35)";
    for (let i = 1; i < 8; i++) { if (i === 4) continue; ctx.fillRect(M + (B.TW / 8) * i - 1.5, M / 2 - 1.5, 3, 3); ctx.fillRect(M + (B.TW / 8) * i - 1.5, CH - M / 2 - 1.5, 3, 3); }
    for (let i = 1; i < 4; i++) { ctx.fillRect(M / 2 - 1.5, M + (B.TH / 4) * i - 1.5, 3, 3); ctx.fillRect(CW - M / 2 - 1.5, M + (B.TH / 4) * i - 1.5, 3, 3); }
    ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.beginPath(); ctx.moveTo(M + 200, M); ctx.lineTo(M + 200, M + B.TH); ctx.stroke();
    // poches
    for (const p of B.POCKETS) {
      ctx.beginPath(); ctx.arc(p.x + M, p.y + M, p.r - 4, 0, Math.PI * 2);
      ctx.fillStyle = "#000"; ctx.fill();
      ctx.strokeStyle = "rgba(252,238,10,.6)"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (!g) return;
    for (const b of g.balls) if (!b.in && b.n !== 0) drawBall(b);
    const cue = g.balls[0];

    // blanche en main : aperçu sous le pointeur
    if (g.inHand && g.turn === 0 && phase === "aim") {
      if (hover) drawBall({ n: 0, x: hover.x, y: hover.y }, B.canPlace(g.balls, hover.x, hover.y) ? 0.6 : 0.2);
      return;
    }
    if (!cue.in) drawBall(cue);

    // visée et queue
    if ((phase === "aim" && g.turn === 0) || phase === "ai") {
      const gd = B.aimGuide(g.balls, angle);
      if (phase === "aim") {
        ctx.setLineDash([6, 6]); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(cue.x + M, cue.y + M); ctx.lineTo(gd.x + M, gd.y + M); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(gd.x + M, gd.y + M, B.R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.stroke();
        if (gd.ball !== null) {
          ctx.strokeStyle = "rgba(252,238,10,.8)";
          const tb = g.balls.find((b) => b.n === gd.ball);
          ctx.beginPath(); ctx.moveTo(tb.x + M, tb.y + M); ctx.lineTo(tb.x + M + gd.dir.x * 70, tb.y + M + gd.dir.y * 70); ctx.stroke();
        }
      }
      const back = 16 + (charging || phase === "ai" ? power : 0) * 60;
      const sx = cue.x + M - Math.cos(angle) * back;
      const sy = cue.y + M - Math.sin(angle) * back;
      ctx.strokeStyle = "#d9b25a"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - Math.cos(angle) * 300, sy - Math.sin(angle) * 300); ctx.stroke();
      ctx.strokeStyle = "#00f0ff"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - Math.cos(angle) * 10, sy - Math.sin(angle) * 10); ctx.stroke();
      ctx.lineCap = "butt";
    }
  }

  function renderHud() {
    if (!g) { hudEl.replaceChildren(h("p", {}, "Choisis un niveau pour commencer.")); return; }
    const side = (p, label) => {
      const gr = g.groups[p];
      const balls = g.balls.filter((b) => b.n !== 0 && b.n !== 8 && (!gr || B.groupOf(b.n) === gr)).sort((a, b) => a.n - b.n);
      return h("div", { class: `bl-side${g.turn === p && !g.over ? " is-turn" : ""}` },
        h("strong", {}, label), h("small", {}, gr ? B.GROUP_NAME[gr] : "table ouverte"),
        gr ? h("span", { class: "bl-mini" }, balls.map((b) => h("i", { class: `${b.in ? "is-in" : ""}${b.n > 8 ? " is-stripe" : ""}`, style: `--bc:${ballColor(b.n)}`, title: `Boule ${b.n}` }))) : null,
        B.onEight(g, p) ? h("small", { class: "bl-eight" }, "→ au tour du 8") : null);
    };
    hudEl.replaceChildren(side(0, "Toi"), h("p", { class: "bl-vs" }, B.LEVELS[level].name), side(1, "IA"));
  }

  function renderPanel() {
    const st = sv();
    const levels = Object.entries(B.LEVELS).map(([id, L]) => h("button", {
      class: `button ${phase !== "menu" && id === level ? "button-primary" : "button-secondary"}`, type: "button",
      onclick: () => { if (phase === "moving" || phase === "ai") return; if (g && !g.over && !window.confirm("Abandonner la partie en cours ?")) return; if (g && !g.over) { st.games++; st.losses++; st.streak = 0; wallet.saveBilliard(); } start(id); }
    }, `${L.name} · ${fmtShort(L.reward)} ¤${L.blue ? ` + ${L.blue} ●` : ""}`));
    panelEl.replaceChildren(
      h("div", { class: "bl-levels" }, h("span", { class: "bl-label" }, g ? "Nouvelle partie :" : "Choisis l'IA :"), levels),
      h("p", { class: "bl-stats" }, `Victoires : facile ${st.wins.easy} · normal ${st.wins.normal} · difficile ${st.wins.hard} · défaites ${st.losses} · meilleure série ${st.best}`));
    renderHud();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (phase === "moving") {
      const sub = 6;
      let movingNow = false;
      for (let i = 0; i < sub; i++) movingNow = B.step(g.balls, (prefersReducedMotion() ? 2 : 1) * dt / sub, ev) || movingNow;
      if (!movingNow) shotDone();
      renderHud();
    }
    draw();
    powerEl.firstChild.style.width = `${Math.round((charging ? power : phase === "aim" ? power : 0) * 100)}%`;
    raf = requestAnimationFrame(frame);
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; charging = null; }
  };
}
