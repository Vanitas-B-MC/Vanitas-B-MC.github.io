// js/ui-golf.js — interface du « Mini-golf néon » (trous et physique dans golf.js).
//
// Tirer : appuie n'importe où sur le terrain et tire en arrière (comme un lance-pierre), puis relâche.
// Clavier : ← → pour viser (Maj = précis), ↑ ↓ pour la puissance, Espace pour tirer.

import * as G from "./golf.js";
import { h, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

export function createGolfUI(root, wallet) {
  let active = false;
  let raf = 0;
  let round = null;
  let phase = "menu";           // menu · aim · rolling · holed · done
  let angle = 0;
  let power = 0.4;
  let drag = null;              // point d'appui du lance-pierre
  let time = 0;                 // temps du trou (blocs mobiles)
  let last = 0;
  let trail = [];
  let flash = "";
  let summary = null;

  const sv = () => wallet.data.golf;
  const hole = () => G.HOLES[round.hole];

  const canvas = h("canvas", { class: "gf-canvas", "aria-label": "Terrain de mini-golf" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = G.W * dpr; canvas.height = G.H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const hudEl = h("div", { class: "gf-hud chamfer" });
  const msgEl = h("p", { class: "gf-msg", role: "status", "aria-live": "polite" });
  const powerEl = h("div", { class: "bl-power", "aria-hidden": "true" }, h("span"));
  const panelEl = h("div", { class: "gf-panel" });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "9 trous au néon : murs, plots, sable, eau (+1 coup), tapis roulants, portails et portes mobiles. ",
      "Appuie sur le terrain et tire en arrière comme un lance-pierre, puis relâche. Clavier : ← → viser (Maj = précis), ↑ ↓ puissance, Espace tirer."),
    hudEl, msgEl,
    h("div", { class: "gf-field chamfer" }, canvas, powerEl),
    panelEl);

  /* ---------- Contrôles ---------- */

  const toField = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * G.W, y: ((e.clientY - r.top) / r.height) * G.H };
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (phase !== "aim") return;
    drag = toField(e);
    power = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (phase !== "aim" || !drag) return;
    const p = toField(e);
    const dx = drag.x - p.x;
    const dy = drag.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) angle = Math.atan2(dy, dx);
    power = Math.min(1, d / 220);
  });
  canvas.addEventListener("pointerup", () => {
    if (!drag) return;
    drag = null;
    if (phase === "aim" && power > 0.03) shoot();
  });
  canvas.addEventListener("pointercancel", () => { drag = null; });
  document.addEventListener("keydown", (e) => {
    if (!active || phase !== "aim" || e.target.closest?.("input, textarea, select")) return;
    const fine = e.shiftKey ? 0.004 : 0.04;
    if (e.key === "ArrowLeft") { angle -= fine; e.preventDefault(); }
    else if (e.key === "ArrowRight") { angle += fine; e.preventDefault(); }
    else if (e.key === "ArrowUp") { power = Math.min(1, power + 0.04); e.preventDefault(); }
    else if (e.key === "ArrowDown") { power = Math.max(0.04, power - 0.04); e.preventDefault(); }
    else if (e.key === " ") { e.preventDefault(); shoot(); }
  });

  /* ---------- Partie ---------- */

  function start() {
    round = G.newRound();
    summary = null;
    beginHole();
  }

  function beginHole() {
    phase = "aim";
    time = 0;
    trail = [];
    flash = "";
    const ho = hole();
    angle = Math.atan2(ho.cup[1] - ho.start[1], ho.cup[0] - ho.start[0]);
    power = 0.4;
    msgEl.textContent = `Trou ${round.hole + 1} — ${ho.name} · par ${ho.par}`;
    renderPanel();
  }

  function shoot() {
    G.hit(round, angle, Math.max(0.04, power));
    phase = "rolling";
    trail = [];
    renderHud();
  }

  function settle(event) {
    const ho = hole();
    const n = round.strokes[round.hole];
    if (event === "cup") {
      if (n === 1) round.aces++;
      flash = G.scoreName(n, ho.par);
      msgEl.textContent = `${flash} (${n} coup${n > 1 ? "s" : ""})`;
      phase = "holed";
      renderPanel();
      return;
    }
    if (event === "water" || event === "out") {
      G.penalty(round);
      msgEl.textContent = event === "water" ? "Plouf ! +1 coup." : "Hors du terrain ! +1 coup.";
    }
    if (round.strokes[round.hole] >= G.MAX_STROKES) {
      round.strokes[round.hole] = G.MAX_STROKES;
      flash = "Trop de coups";
      msgEl.textContent = `${G.MAX_STROKES} coups : on passe au trou suivant.`;
      phase = "holed";
      renderPanel();
      return;
    }
    phase = "aim";
    const b = round.ball;
    angle = Math.atan2(ho.cup[1] - b.y, ho.cup[0] - b.x);
    renderHud();
  }

  function next() {
    const st = sv();
    const i = round.hole;
    const n = round.strokes[i];
    if (!st.bestHoles[i] || n < st.bestHoles[i]) st.bestHoles[i] = n;
    if (G.nextHole(round)) { wallet.saveGolf(); beginHole(); return; }
    // fin du parcours
    const rw = G.roundRewards(round);
    st.rounds++;
    st.aces += round.aces;
    const record = !st.best || rw.total < st.best;
    if (record) st.best = rw.total;
    const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
    wallet.addCredits(credits);
    if (rw.blue) wallet.addBlue(rw.blue);
    wallet.saveGolf();
    summary = { ...rw, credits, record };
    phase = "done";
    msgEl.textContent = `Parcours terminé en ${rw.total} coups (${rw.diff > 0 ? "+" : ""}${rw.diff} par rapport au par).`;
    renderPanel();
  }

  /* ---------- Dessin ---------- */

  function draw(t) {
    ctx.fillStyle = "#07060d"; ctx.fillRect(0, 0, G.W, G.H);
    // grille de fond
    ctx.strokeStyle = "rgba(255,42,109,.07)"; ctx.lineWidth = 1;
    for (let x = 0; x < G.W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, G.H); ctx.stroke(); }
    for (let y = 0; y < G.H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(G.W, y); ctx.stroke(); }
    if (!round) return;
    const ho = hole();

    // gazon (intérieur des contours fermés)
    ctx.fillStyle = "#0b2a24";
    for (const w of ho.walls) {
      if (w.length < 5) continue;
      ctx.beginPath(); w.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    }
    // sable, eau, tapis
    for (const [x, y, w, hh] of ho.sand || []) {
      ctx.fillStyle = "#6b5a2e"; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = "rgba(255,230,160,.25)";
      for (let i = 0; i < 40; i++) ctx.fillRect(x + ((i * 37) % w), y + ((i * 53) % hh), 2, 2);
    }
    for (const [x, y, w, hh] of ho.water || []) {
      ctx.fillStyle = "#0a3a7a"; ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = "rgba(120,200,255,.45)";
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let xx = x; xx <= x + w; xx += 8) ctx.lineTo(xx, y + 18 + k * (hh / 4) + Math.sin(xx / 14 + t * 2 + k) * 3);
        ctx.stroke();
      }
    }
    for (const [x, y, w, hh, ax, ay] of ho.boost || []) {
      ctx.fillStyle = "rgba(93,255,176,.10)"; ctx.fillRect(x, y, w, hh);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
      ctx.fillStyle = "rgba(93,255,176,.45)";
      const dir = Math.atan2(ay, ax);
      const off = ((t * 60) % 40) * Math.sign(ax || ay);
      for (let yy = y + 20; yy < y + hh; yy += 40) for (let xx = x - 40; xx < x + w + 40; xx += 40) {
        ctx.save(); ctx.translate(xx + off, yy); ctx.rotate(dir);
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
    // portails
    for (const [ax, ay, bx, by] of ho.portals || []) {
      for (const [px, py, col] of [[ax, ay, "#c77dff"], [bx, by, "#ff5fae"]]) {
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, py, 14 + Math.sin(t * 4) * 1.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 7, t * 3, t * 3 + 4); ctx.stroke(); ctx.restore();
      }
    }
    // trou et drapeau
    const [cx, cy] = ho.cup;
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(cx, cy, G.CUP_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(252,238,10,.7)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 42); ctx.stroke();
    ctx.fillStyle = "#ff2a6d"; ctx.beginPath(); ctx.moveTo(cx, cy - 42); ctx.lineTo(cx + 22 + Math.sin(t * 5) * 2, cy - 35); ctx.lineTo(cx, cy - 28); ctx.fill();
    // plots
    for (const [bx, by, br] of ho.bumpers || []) {
      ctx.save(); ctx.shadowColor = "#ff2a6d"; ctx.shadowBlur = 16;
      ctx.fillStyle = "#2a0a18"; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ff2a6d"; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    }
    // murs (y compris blocs mobiles)
    ctx.save(); ctx.strokeStyle = "#00f0ff"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 12;
    for (const [[x1, y1], [x2, y2]] of G.segments({ ...ho, movers: [] }, time)) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.restore();
    for (const [x, y, w, hh, dx, dy, period] of ho.movers || []) {
      const k = Math.sin((time / period) * Math.PI * 2);
      ctx.save(); ctx.shadowColor = "#fcee0a"; ctx.shadowBlur = 12; ctx.fillStyle = "#fcee0a";
      ctx.fillRect(x + dx * k, y + dy * k, w, hh); ctx.restore();
    }

    // traînée et balle
    trail.forEach((p, i) => { ctx.fillStyle = `rgba(255,255,255,${(i / trail.length) * 0.35})`; ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2); ctx.fill(); });
    const b = round.ball;
    if (phase !== "holed" || flash === "Trop de coups") {
      ctx.save(); ctx.shadowColor = "#fff"; ctx.shadowBlur = 12; ctx.fillStyle = "#f4f6ff";
      ctx.beginPath(); ctx.arc(b.x, b.y, G.BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // visée
    if (phase === "aim") {
      const len = 40 + power * 160;
      ctx.save();
      ctx.setLineDash([5, 6]); ctx.strokeStyle = `rgba(252,238,10,${0.4 + power * 0.6})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + Math.cos(angle) * len, b.y + Math.sin(angle) * len); ctx.stroke();
      ctx.setLineDash([]);
      const ex = b.x + Math.cos(angle) * len;
      const ey = b.y + Math.sin(angle) * len;
      ctx.fillStyle = "#fcee0a"; ctx.beginPath();
      ctx.moveTo(ex + Math.cos(angle) * 8, ey + Math.sin(angle) * 8);
      ctx.lineTo(ex + Math.cos(angle + 2.5) * 8, ey + Math.sin(angle + 2.5) * 8);
      ctx.lineTo(ex + Math.cos(angle - 2.5) * 8, ey + Math.sin(angle - 2.5) * 8); ctx.fill();
      ctx.restore();
    }
    if (flash && phase === "holed") {
      ctx.save(); ctx.font = "700 46px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "#fcee0a"; ctx.shadowBlur = 20; ctx.fillStyle = "#fcee0a"; ctx.fillText(flash, G.W / 2, G.H / 2); ctx.restore();
    }
  }

  /* ---------- Panneaux ---------- */

  function renderHud() {
    if (!round) { hudEl.replaceChildren(h("p", {}, "Un parcours de 9 trous, par ", h("strong", {}, String(G.TOTAL_PAR)), ".")); return; }
    const ho = hole();
    const total = G.totalStrokes(round);
    const par = G.parSoFar(round);
    hudEl.replaceChildren(
      h("p", {}, "Trou ", h("strong", {}, `${round.hole + 1} / ${G.HOLES.length}`)),
      h("p", {}, "Par ", h("strong", {}, String(ho.par))),
      h("p", {}, "Coups ", h("strong", {}, String(round.strokes[round.hole]))),
      h("p", {}, "Total ", h("strong", {}, `${total} (${total - par >= 0 ? "+" : ""}${total - par})`)));
  }

  function card() {
    const st = sv();
    return h("table", { class: "gf-card" },
      h("thead", {}, h("tr", {}, h("th", {}, "Trou"), G.HOLES.map((_, i) => h("th", {}, String(i + 1))), h("th", {}, "Total"))),
      h("tbody", {},
        h("tr", {}, h("th", {}, "Par"), G.HOLES.map((ho) => h("td", {}, String(ho.par))), h("td", {}, String(G.TOTAL_PAR))),
        round ? h("tr", {}, h("th", {}, "Toi"), round.strokes.map((n, i) => {
          const p = G.HOLES[i].par;
          return h("td", { class: !n || i > round.hole || (i === round.hole && phase !== "holed" && phase !== "done") ? "" : n < p ? "is-under" : n > p ? "is-over" : "is-par" }, n ? String(n) : "·");
        }), h("td", {}, String(G.totalStrokes(round)))) : null,
        h("tr", {}, h("th", {}, "Record"), st.bestHoles.map((n) => h("td", {}, n ? String(n) : "·")), h("td", {}, st.best ? String(st.best) : "·"))));
  }

  function renderPanel() {
    renderHud();
    const kids = [card()];
    if (phase === "holed") kids.push(h("button", { class: "button button-primary", type: "button", onclick: next }, round.hole + 1 < G.HOLES.length ? "Trou suivant →" : "Voir le résultat"));
    if (phase === "done" && summary) kids.push(h("div", { class: "gf-summary" },
      h("p", {}, `${summary.total} coups · ${summary.diff > 0 ? "+" : ""}${summary.diff}${summary.record ? " · nouveau record !" : ""}`),
      h("p", {}, `+${fmtShort(summary.credits)} crédits${summary.blue ? ` · +${summary.blue} ●` : ""}`)));
    if (phase === "menu" || phase === "done") kids.push(h("button", { class: "button button-primary", type: "button", onclick: start }, phase === "done" ? "Rejouer le parcours" : "Commencer le parcours"));
    else kids.push(h("button", { class: "button button-secondary", type: "button", onclick: () => { if (window.confirm("Recommencer le parcours depuis le trou 1 ?")) start(); } }, "Recommencer"));
    kids.push(h("p", { class: "bl-stats" }, `Parcours joués : ${sv().rounds} · trous en un : ${sv().aces} · récompense : 1 ● sous le par, 1 de plus à −4, 1 par trou en un (3 max)`));
    panelEl.replaceChildren(...kids);
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    time += dt;
    if (phase === "rolling") {
      const sub = 12;
      for (let i = 0; i < sub; i++) {
        const e = G.step(hole(), round.ball, (prefersReducedMotion() ? 1.5 : 1) * dt / sub, time);
        if (e) { settle(e); break; }
        if (G.stopped(round.ball)) { settle(null); break; }
      }
      trail.push([round.ball.x, round.ball.y]);
      if (trail.length > 24) trail.shift();
    }
    draw(now / 1000);
    powerEl.firstChild.style.width = `${Math.round((phase === "aim" ? power : 0) * 100)}%`;
    raf = requestAnimationFrame(frame);
  }

  renderPanel();

  return {
    activate() { active = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; drag = null; }
  };
}
