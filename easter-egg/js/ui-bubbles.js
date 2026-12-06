// js/ui-bubbles.js — interface de « Bulles Néon » (la logique est dans bubbles.js).
// La carte (canvas) et une barre latérale côte à côte, dimensionnées pour tenir dans l'écran sous l'en-tête :
// boutique de tours, puis panneau d'améliorations quand une tour est sélectionnée (comme dans BTD6).

import * as B from "./bubbles.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";
import * as ART from "./bubbles-art.js";

const STEP = 1 / 60;
const UP_KEYS = [[",", ";"], [".", ":"], ["/", "!"]];
const TAU = Math.PI * 2;

export function createBubblesUI(root, wallet) {
  let active = false, raf = 0, last = 0, acc = 0;
  let g = null;
  let placing = null;          // type de tour en cours de pose
  let sel = null;              // tour sélectionnée
  let aiming = null;           // choix d'un point sur la carte : { kind: "aim" | "lock" | "patrol" | "center", pts }
  let beastMode = null;        // { kind: "move" | "merge", p } : déplacer une bête / choisir le dresseur à rejoindre
  let hoverType = null;        // tour survolée dans la boutique
  let previewMap = null;       // carte survolée dans le menu
  let paused = false;
  let result = null;
  let rewarded = false;
  const mouse = { x: -99, y: -99, in: false };
  const popsAtSave = { n: 0 };

  const sv = () => wallet.data.bubbles;
  const sfx = createSfx(() => sv().sfx !== false);
  const key = () => `${g.mapId}:${g.diff}${g.mode && g.mode !== "standard" ? ":" + g.mode : ""}`;

  /* ---------- Squelette ---------- */

  const canvas = h("canvas", { class: "bn-canvas", tabindex: "0", "aria-label": "Bulles Néon : carte" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = B.W * dpr; canvas.height = B.H * dpr;
  const ctx = canvas.getContext("2d");
  const top = h("div", { class: "bn-top" });
  const abil = h("div", { class: "bn-abil" });
  const body = h("div", { class: "bn-body" });
  const side = h("div", { class: "bn-side" }, h("div", { class: "bn-side-in" }, top, abil, body));
  const layout = h("div", { class: "bn-layout" }, h("div", { class: "bn-stage chamfer" }, canvas), side);
  root.replaceChildren(layout,
    h("details", { class: "bn-help" }, h("summary", {}, "Règles et raccourcis"),
      h("p", {}, "Tower defense façon Bloons TD 6 : des bulles en couches suivent le chemin. Chaque coup retire une couche (rose → jaune → vert → bleu → rouge) ; les grosses se divisent. Le plomb résiste aux tirs tranchants et au froid, les noires aux explosions, les blanches au froid, les zébrées aux deux, et une bulle gelée résiste aux tirs tranchants. Les camouflées ne sont visibles que des tours qui les détectent ; les dirigeables lâchent une pluie de céramiques."),
      h("p", {}, "20 tours en 4 familles, chacune avec 3 chemins de 5 améliorations : deux chemins au plus, et un seul au-delà du palier 2. Seules certaines améliorations donnent une capacité à déclencher, comme dans BTD6."),
      h("p", {}, "Choisis une tour dans la barre latérale puis clique sur la carte (Maj + clic : en poser plusieurs). Raccourcis : Espace : lancer la manche / changer la vitesse · , . / (ou ; : !) : améliorer les chemins 1, 2, 3 · Tab : ciblage · 1 à 9 : capacités · Suppr : vendre · Échap ou clic droit : annuler · P : pause.")));

  /* ---------- Entrées ---------- */

  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * B.W, y: ((e.clientY - r.top) / r.height) * B.H };
  };
  canvas.addEventListener("pointermove", (e) => {
    Object.assign(mouse, toWorld(e), { in: true });
    if (!g) return;
    g.mouse = mouse; g.mouseLast = { x: mouse.x, y: mouse.y };
    if (!result && B.collect(g, mouse.x, mouse.y)) sfx("pickup");   // cristaux des fermes : on passe la souris dessus
  });
  canvas.addEventListener("pointerleave", () => { mouse.in = false; });
  canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); cancel(); });
  canvas.addEventListener("pointerdown", (e) => {
    if (!g || result || e.button !== 0) return;
    const p = toWorld(e);
    Object.assign(mouse, p, { in: true });
    g.mouse = mouse;
    if (!result && B.collect(g, p.x, p.y)) { sfx("pickup"); return; }
    if (!result && !aiming && !placing && B.sellFigure(g, p.x, p.y)) { sfx("pickup"); return; }   // figurine : revendue d'un clic
    if (aiming?.kind === "abpoint") { // météore, missile ultime : sur la bulle choisie
      if (B.useAbility(g, aiming.tower, { key: aiming.key, point: p })) { sfx("super"); aiming = null; renderAll(); }
      else { sfx("empty"); flash("Clique sur une bulle"); }
      return;
    }
    if (aiming?.kind === "abline") { // tapis de bombes : deux points
      aiming.pts.push(p);
      if (aiming.pts.length < 2) { sfx("select"); return; }
      if (B.useAbility(g, aiming.tower, { key: aiming.key, point: aiming.pts[0], point2: aiming.pts[1] })) { sfx("super"); aiming = null; renderAll(); }
      else { aiming.pts = []; sfx("empty"); }
      return;
    }
    if (aiming?.kind === "jet") { // Rotor : réacteur
      if (B.useAbility(g, aiming.tower, { key: aiming.key, point: p })) { sfx("super"); aiming = null; renderAll(); }
      else { sfx("empty"); flash("Choisis un endroit libre sur la terre"); }
      return;
    }
    if (aiming?.kind === "sac" || aiming?.kind === "glove") { // Aurore : sacrifice ; Maître bâtisseur : gant de puissance
      const o = g.towers.find((o) => !o.temp && o !== aiming.tower && Math.hypot(o.x - p.x, o.y - p.y) <= o.r + 4);
      if (o && B.useAbility(g, aiming.tower, { key: aiming.key, target: o })) { sfx("super"); aiming = null; renderAll(); }
      else { sfx("empty"); flash(aiming.kind === "sac" ? "Choisis une tour à portée de l'héroïne" : "Choisis une de tes tours"); }
      return;
    }
    if (aiming?.kind === "item") { // boutique du marchand
      const o = g.towers.find((o) => !o.temp && Math.hypot(o.x - p.x, o.y - p.y) <= o.r + 4);
      if (B.buyItem(g, aiming.tower, aiming.item, { point: p, target: o })) { sfx("pickup"); aiming = null; renderAll(); }
      else { sfx("empty"); flash(ITEM_HELP[aiming.use] || "Endroit impossible"); }
      return;
    }
    if (aiming?.kind === "shift") { // Chevalier noir : téléportation
      if (B.useAbility(g, aiming.tower, { point: p })) { sfx("super"); aiming = null; renderAll(); }
      else { sfx("empty"); flash("Choisis un endroit libre sur la terre, à portée"); }
      return;
    }
    if (aiming?.kind === "carry") { // Chinook : choisir la tour à déplacer
      const o = g.towers.find((o) => !o.temp && Math.hypot(o.x - p.x, o.y - p.y) <= o.r + 4);
      if (B.canCarry(g, aiming.tower, o)) { aiming = { kind: "carry2", tower: aiming.tower, what: o }; sfx("select"); }
      else { sfx("empty"); flash("Choisis une de tes tours terrestres"); }
      return;
    }
    if (aiming?.kind === "carry2") {
      if (B.moveTower(g, aiming.tower, aiming.what, p.x, p.y)) { sfx("select"); aiming = null; renderAll(); }
      else { sfx("empty"); flash("Endroit impossible pour cette tour"); }
      return;
    }
    if (aiming?.kind === "oc") { // surcadençage : choisir la tour à booster
      const to = g.towers.find((o) => !o.temp && o !== aiming.tower && Math.hypot(o.x - p.x, o.y - p.y) <= o.r + 4);
      if (to && Math.hypot(to.x - aiming.tower.x, to.y - aiming.tower.y) <= B.towerStats(g, aiming.tower).range && B.useAbility(g, aiming.tower, { target: to })) { sfx("super"); aiming = null; renderAll(); }
      else { sfx("empty"); flash("Choisis une tour à portée de l'ingénieur"); }
      return;
    }
    if (aiming && sel) {
      const pt = { x: p.x, y: p.y };
      if (aiming.kind === "wall") { if (Math.hypot(pt.x - sel.x, pt.y - sel.y) > B.towerStats(g, sel).range) { sfx("empty"); flash("Le mur doit être à portée du sorcier"); return; } sel.wallPt = pt; }
      if (aiming.kind === "necro") { if (!B.setNecroPt(g, sel, pt.x, pt.y)) { sfx("empty"); flash("Choisis un point du chemin à portée du sorcier"); return; } }
      if (aiming.kind === "aim") sel.aim = pt;
      else if (aiming.kind === "lock") sel.lockPt = pt;
      else if (aiming.kind === "center") sel.center = pt;
      else if (aiming.kind === "patrol") { aiming.pts.push(pt); if (aiming.pts.length < 2) { sfx("select"); renderBody(); return; } sel.patrol = aiming.pts; sel.patrolI = 0; }
      aiming = null; sfx("select"); renderBody(); return;
    }
    if (beastMode && sel) {
      if (beastMode.kind === "move") { if (B.moveBeast(g, sel, beastMode.p, p.x, p.y)) { sfx("select"); beastMode = null; } else { sfx("empty"); flash(beastMode.p === 0 ? "La bête de mer doit rester dans l'eau, à portée" : beastMode.p === 2 ? "Choisis un point du chemin à portée" : "Hors de portée du dresseur"); } }
      else {
        const to = g.towers.find((o) => !o.temp && Math.hypot(o.x - p.x, o.y - p.y) <= o.r + 4);
        if (to && B.mergeBeast(g, sel, to, beastMode.p)) { sfx("power"); beastMode = null; sel = to; }
        else { sfx("empty"); flash("Choisis un dresseur proche avec la même bête, de palier égal ou supérieur"); }
      }
      renderAll(); return;
    }
    if (placing) {
      const t = B.place(g, placing, p.x, p.y);
      if (t) { sfx("select"); if (!e.shiftKey || g.cash < B.towerCost(g, placing)) { placing = null; sel = t; } }
      else sfx("empty");
      renderAll();
      return;
    }
    sel = g.towers.find((t) => !t.temp && Math.hypot(t.x - p.x, t.y - p.y) <= t.r + 4) || null;
    beastMode = null;
    renderAll();
  });

  function cancel() { placing = null; aiming = null; beastMode = null; sel = null; renderAll(); }

  document.addEventListener("keydown", (e) => {
    if (!active || !g || result || e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const up = UP_KEYS.findIndex((ks) => ks.includes(e.key));
    if (up >= 0 && sel) { e.preventDefault(); doUpgrade(sel, up); return; }
    if (k === "Escape") { cancel(); return; }
    if (k === " ") { e.preventDefault(); go(); return; }
    if (k === "Tab" && sel) { e.preventDefault(); const m = B.targetModes(sel.type, sel); if (m.length) { sel.target = m[(m.indexOf(sel.target) + 1) % m.length]; renderBody(); } return; }
    if ((k === "Delete" || k === "Backspace") && sel) { e.preventDefault(); sellSel(); return; }
    if (/^[1-9]$/.test(k)) { const list = B.abilityList(g); const it = list[Number(k) - 1]; if (it) ability(it.t, it.ab.key); e.preventDefault(); return; }
    if (k === "p" || k === "Pause") { paused = !paused; renderTop(); return; }
  });

  function pick(type) {
    if (result) return;
    if (g.cash < B.towerCost(g, type)) { sfx("empty"); return; }
    placing = placing === type ? null : type;
    sel = null; aiming = null;
    renderAll();
    canvas.focus({ preventScroll: true });
  }
  function go() {
    if (!g || result) return;
    if (!g.inRound) { if (B.startRound(g)) sfx("power"); }
    else { const st = sv(); const L = [1, 2, 3, 5, 10]; st.speed = L[(L.indexOf(st.speed) + 1) % L.length]; wallet.saveBubbles(); }
    renderTop();
  }
  function ability(t, key) {
    const list = B.towerAbilities(g, t);
    const ab = list.find((a) => a.key === key) || list[0];
    if (!ab) return;
    if (ab.ready && (ab.id === "overclock" || ab.id === "ultraboost")) { aiming = { kind: "oc", tower: t }; flash("Clique sur la tour à surcadencer (à portée de l'ingénieur)"); return; }
    if (ab.ready && ab.id === "darkshift") { sel = t; aiming = { kind: "shift", tower: t }; renderAll(); return; }
    if (ab.id === "h_shop") { sel = t; aiming = null; renderAll(); body.querySelector(".bn-bazar")?.scrollIntoView({ block: "nearest" }); return; }
    if (ab.ready && ab.id === "h_jet") { sel = t; aiming = { kind: "jet", tower: t, key: ab.key }; renderAll(); return; }
    if (ab.ready && ab.id === "h_sacrifice") { sel = t; aiming = { kind: "sac", tower: t, key: ab.key }; renderAll(); return; }
    if (ab.ready && ab.id === "p_glove") { sel = t; aiming = { kind: "glove", tower: t, key: ab.key }; renderAll(); return; }
    if (ab.ready && ab.aim === "bubble") { sel = t; aiming = { kind: "abpoint", tower: t, key: ab.key }; renderAll(); return; }
    if (ab.ready && ab.aim === "line") { sel = t; aiming = { kind: "abline", tower: t, key: ab.key, pts: [] }; renderAll(); return; }
    if (B.useAbility(g, t, { key: ab.key })) { sfx("super"); renderAbil(); } else if (ab.ready) { sfx("empty"); flash("Pas de cible pour cette capacité"); }
  }
  function sellSel() { if (!sel || g.M?.noSell) return; B.sell(g, sel); sel = null; aiming = null; sfx("pickup"); renderAll(); }
  function doUpgrade(t, p) { if (B.upgrade(g, t, p)) { sfx(t.up[p] === 5 ? "super" : "power"); renderAll(); } else sfx("empty"); }

  function toggleFullscreen() {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    (layout.requestFullscreen || layout.webkitRequestFullscreen)?.call(layout)?.catch?.(() => {});
  }
  document.addEventListener("fullscreenchange", () => { if (active) renderTop(); });
  const showGame = () => requestAnimationFrame(() => layout.scrollIntoView({ block: "start", behavior: "smooth" }));

  /* ---------- Partie ---------- */

  function start(snap) {
    const st = sv();
    const sandbox = !snap && st.mode === "sandbox";
    g = snap ? B.restore(snap) : B.newGame(st.map, st.diff, sandbox, st.rule);
    g.auto = !!st.auto;
    g.mouse = mouse;
    popsAtSave.n = g.pops;
    placing = null; sel = null; result = null; paused = false; aiming = null; rewarded = g.won;
    if (!snap && !sandbox) { st.games++; st.resume = null; wallet.saveBubbles(); }
    renderAll();
    showGame();
    canvas.focus({ preventScroll: true });
  }

  function quit() {
    if (g && !g.sandbox && !g.lost && !g.inRound) { sv().resume = B.snapshot(g); wallet.saveBubbles(); }
    g = null; result = null; placing = null; sel = null; aiming = null;
    renderAll();
  }

  function onRoundEnd() {
    const st = sv();
    if (g.sandbox) return;
    st.pops += g.pops - popsAtSave.n; popsAtSave.n = g.pops;
    st.best[key()] = Math.max(st.best[key()] || 0, g.round);
    st.resume = B.snapshot(g);
    if (g.won && g.round > g.last && g.round % 10 === 0) {
      const c = 400 * g.D.reward * (g.round / 10) + wealthBonus(wallet.credits, 0.001 * g.D.reward);
      wallet.addCredits(c);
      flash(`Mode libre : manche ${g.round} · +${fmtShort(c)} crédits`);
    }
    wallet.saveBubbles();
  }

  function onWin() {
    const st = sv();
    if (rewarded) return;
    rewarded = true;
    const firstDiff = !Object.keys(st.wins).some((k) => k.endsWith(":" + g.diff));
    const firstMap = !st.wins[key()];
    st.wins[key()] = true;
    if (g.perfect) st.perfect[key()] = true;
    const mult = g.D.reward * (g.M?.reward || 1);
    const credits = Math.round(2500 * mult * (firstMap ? 2 : 1) + wealthBonus(wallet.credits, 0.005 * mult));
    const blue = firstDiff ? { easy: 1, normal: 2, hard: 3 }[g.diff] : 0;
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    wallet.saveBubbles();
    result = { win: true, title: "VICTOIRE !", sub: `Manche ${g.round} tenue${g.perfect ? " sans perdre une vie" : ""} · +${fmtShort(credits)} crédits${blue ? ` · +${blue} ● (première victoire en ${g.D.name})` : ""}` };
    sfx("special");
    renderAll();
  }

  function onLose() {
    const st = sv();
    st.pops += g.pops - popsAtSave.n; popsAtSave.n = g.pops;
    st.resume = null;
    wallet.saveBubbles();
    result = { win: false, title: "DÉFAITE", sub: `Les bulles ont percé à la manche ${g.round} · record ici : manche ${st.best[key()] || 0}` };
    sfx("death");
    renderAll();
  }

  let banner = null;
  const flash = (text) => { banner = { text, t: 2.5 }; };

  /* ---------- Boucle ---------- */

  function frame(now) {
    raf = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (g && !paused && !result) {
      acc += dt * (g.inRound || g.bubbles.length || g.sendQ.length ? sv().speed : 1);
      let n = 0, uiDirty = false;
      const sounds = new Set();
      while (acc >= STEP && n < 24) {
        acc -= STEP; n++;
        const ev = B.update(g, STEP);
        for (const e of ev) {
          if (e === "pop") sounds.add("graze");
          else if (e === "moabPop") sounds.add("boom");
          else if (e === "bomb") sounds.add("throw");
          else if (e === "snipe") sounds.add("pistol");
          else if (e === "zap") sounds.add("shot");
          else if (e === "leak") sounds.add("hit");
          else if (e === "roundEnd") { onRoundEnd(); uiDirty = true; flash(`Manche ${g.round} terminée · +${fmt(Math.floor(g.lastBonus))} crédits`); }
          else if (e === "win") onWin();
          else if (e === "lose") { onLose(); break; }
          else if (e === "round") uiDirty = true;
        }
        if (result) break;
      }
      for (const snd of sounds) sfx(snd);
      if (n >= 24) acc = Math.min(acc, STEP * 3);
      if (sel && !g.towers.includes(sel)) { sel = null; uiDirty = true; }
      if (uiDirty) renderAll(); else tick();
    } else acc = 0;
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    draw(dt);
    raf = requestAnimationFrame(frame);
  }

  // Rafraîchissement léger : états des boutons et compteurs (sans reconstruire le DOM)
  let lastSig = "", topSig = "";
  function tick() {
    if (!g) return;
    const abs = B.abilityList(g);
    const sig = `${Math.floor(g.cash)}|${g.lives}|${g.inRound}|${abs.map((x) => x.ab.ready + ":" + Math.ceil(x.ab.cd)).join(",")}|${sel?.pops}|${Math.floor(sel?.bank || 0)}`;
    if (sig === lastSig) return;
    const absChanged = abs.length !== abil.querySelectorAll("button").length;
    lastSig = sig;
    // la barre du haut n'est reconstruite que si elle change vraiment (sinon un clic peut se perdre pendant qu'on la remplace)
    const ts = `${g.inRound}|${g.round}|${!!result}`;
    if (ts !== topSig) { topSig = ts; renderTop(); }
    if (absChanged) renderAbil();
    else abs.forEach(({ ab }, i) => { const b = abil.children[1 + i]; if (!b) return; b.disabled = !ab.ready; b.querySelector(".bn-ab-cd").textContent = ab.ready ? "prêt" : `${Math.ceil(ab.cd)} s`; });
    for (const btn of body.querySelectorAll("[data-cost]")) btn.disabled = g.cash < Number(btn.dataset.cost);
    const pops = body.querySelector(".bn-pops");
    if (pops && sel) pops.textContent = `${fmt(sel.pops)} bulles éclatées`;
    const bank = body.querySelector(".bn-bank");
    if (bank && sel) bank.textContent = `Retirer ₵ ${fmt(Math.floor(sel.bank))}`;
  }

  /* ---------- Dessin ---------- */

  const bgCache = {};
  function background(map) {
    if (bgCache[map.id]) return bgCache[map.id];
    const c = document.createElement("canvas");
    c.width = B.W * dpr; c.height = B.H * dpr;
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    x.fillStyle = map.bg; x.fillRect(0, 0, B.W, B.H);
    x.strokeStyle = "rgba(255,255,255,.035)"; x.lineWidth = 1;
    for (let i = 0; i <= B.W; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, B.H); x.stroke(); }
    for (let j = 0; j <= B.H; j += 40) { x.beginPath(); x.moveTo(0, j); x.lineTo(B.W, j); x.stroke(); }
    for (const [cx, cy, rx, ry] of map.water || []) {
      const gr = x.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      gr.addColorStop(0, "rgba(40,120,220,.55)"); gr.addColorStop(1, "rgba(20,60,140,.45)");
      x.fillStyle = gr; x.strokeStyle = "rgba(127,181,255,.6)"; x.lineWidth = 2;
      x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill(); x.stroke();
      x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.clip();
      x.strokeStyle = "rgba(200,230,255,.18)"; x.lineWidth = 1.5;
      for (let yy = cy - ry + 8; yy < cy + ry; yy += 12) for (let xx = cx - rx; xx < cx + rx; xx += 30) { x.beginPath(); x.arc(xx + ((yy / 12) % 2) * 15, yy, 6, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
      x.restore();
    }
    const pts = map.path;
    const trace = () => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) x.lineTo(p[0], p[1]); };
    x.lineJoin = "round"; x.lineCap = "round";
    x.shadowColor = map.line; x.shadowBlur = 16;
    trace(); x.strokeStyle = map.line; x.lineWidth = B.PATH_HALF * 2 + 4; x.stroke();
    x.shadowBlur = 0;
    trace(); x.strokeStyle = "#07070d"; x.lineWidth = B.PATH_HALF * 2; x.stroke();
    x.setLineDash([6, 10]);
    trace(); x.strokeStyle = "rgba(255,255,255,.08)"; x.lineWidth = 2; x.stroke();
    x.setLineDash([]);
    const end = pts[pts.length - 1];
    x.fillStyle = "rgba(255,42,61,.25)"; x.beginPath(); x.arc(Math.max(20, Math.min(B.W - 20, end[0])), Math.max(20, Math.min(B.H - 20, end[1])), 30, 0, TAU); x.fill();
    return (bgCache[map.id] = c);
  }

  // Effets visibles sur les bulles (comme dans BTD6) : brûlure, acide, électricité, glu, gel, étourdissement,
  // ralentissement, fragilité, bombe collante, dorure.
  function drawStatus(c, b, r) {
    const T = performance.now() / 1000 + (b.id % 17) * 0.37;
    const kinds = new Set((b.dots || []).map((d) => d.kind));
    if (b.gold) { c.strokeStyle = "rgba(255,213,74,.9)"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, r + 2, T * 2, T * 2 + 2); c.stroke(); }
    if (b.glue) {
      const col = b.glue.dot ? (b.glue.every < 0.5 ? "rgba(196,77,255,.65)" : "rgba(125,255,61,.6)") : b.glue.stop ? "rgba(255,213,74,.65)" : "rgba(182,255,61,.55)";
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, -r * 0.15, r * 1.02, r * 0.75, 0, Math.PI, 0); c.fill();
      for (let i = -1; i <= 1; i++) { const len = r * (0.45 + 0.25 * Math.sin(T * 2 + i * 2)); c.beginPath(); c.ellipse(i * r * 0.5, len * 0.4, r * 0.16, len * 0.5, 0, 0, TAU); c.fill(); }
    }
    if (kinds.has("fire")) {
      for (let i = 0; i < 3; i++) {
        const fx = (i - 1) * r * 0.55, h2 = r * (0.8 + 0.35 * Math.sin(T * 14 + i * 2));
        const gr = c.createLinearGradient(fx, -r * 0.2, fx, -r * 0.2 - h2); gr.addColorStop(0, "rgba(255,90,20,.95)"); gr.addColorStop(1, "rgba(255,230,90,0)");
        c.fillStyle = gr; c.beginPath(); c.moveTo(fx - r * 0.3, -r * 0.2); c.quadraticCurveTo(fx, -r * 0.2 - h2 * 1.3, fx + r * 0.3, -r * 0.2); c.fill();
      }
    }
    if (kinds.has("normal")) { // acide
      c.fillStyle = "rgba(125,255,61,.85)";
      for (let i = 0; i < 3; i++) { const yy = ((T * 18 + i * 9) % (r * 1.6)) - r * 0.4; c.beginPath(); c.arc((i - 1) * r * 0.45, yy, r * 0.14 + 0.6, 0, TAU); c.fill(); }
    }
    if (kinds.has("energy")) {
      c.strokeStyle = "rgba(255,79,216,.95)"; c.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) { const a = T * 9 + i * Math.PI; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); c.lineTo(Math.cos(a + 0.4) * r * 0.9, Math.sin(a + 0.4) * r * 0.9); c.lineTo(Math.cos(a + 0.1) * r * 1.3, Math.sin(a + 0.1) * r * 1.3); c.stroke(); }
    }
    if (b.frozen > 0) {
      c.fillStyle = "rgba(190,240,255,.42)"; c.strokeStyle = "rgba(230,250,255,.9)"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-r - 2, -r * 0.6); c.lineTo(-r * 0.4, -r - 2); c.lineTo(r + 2, -r * 0.7); c.lineTo(r + 1, r * 0.8); c.lineTo(r * 0.2, r + 2); c.lineTo(-r - 2, r * 0.6); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.3); c.lineTo(-r * 0.2, -r * 0.7); c.stroke();
    }
    if (b.slowT > 0 && !(b.frozen > 0)) { c.strokeStyle = "rgba(159,243,255,.75)"; c.lineWidth = 1.4; c.setLineDash([2, 3]); c.beginPath(); c.arc(0, 0, r + 3, T, T + TAU); c.stroke(); c.setLineDash([]); }
    if (b.brittle > 0) { c.strokeStyle = "rgba(220,245,255,.95)"; c.lineWidth = 1; c.beginPath(); c.moveTo(-r * 0.7, -r * 0.1); c.lineTo(-r * 0.1, r * 0.2); c.lineTo(r * 0.2, -r * 0.4); c.lineTo(r * 0.7, -r * 0.2); c.moveTo(-r * 0.1, r * 0.2); c.lineTo(0, r * 0.7); c.stroke(); }
    if (b.stun > 0) {
      c.fillStyle = "#fcee0a";
      for (let i = 0; i < 3; i++) { const a = T * 5 + (i * TAU) / 3; c.save(); c.translate(Math.cos(a) * r * 0.9, -r - 3 + Math.sin(a) * 3); c.beginPath(); for (let k = 0; k < 10; k++) { const aa = (k / 10) * TAU - Math.PI / 2, rr = k % 2 ? 1.2 : 3; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } c.fill(); c.restore(); }
    }
    if (b.sticky) { c.fillStyle = "#16161f"; c.beginPath(); c.arc(r * 0.4, -r * 0.5, 4, 0, TAU); c.fill(); c.fillStyle = Math.sin(T * 20) > 0 ? "#ff2a3d" : "#550000"; c.beginPath(); c.arc(r * 0.4, -r * 0.5 - 3, 1.5, 0, TAU); c.fill(); }
  }

  const RAINBOW = ["#ff2a3d", "#ff9a3d", "#fcee0a", "#3ddc68", "#2f8bff", "#b58cff"];
  function drawBubble(c, b) {
    const d = B.BUBBLES[b.type];
    c.save();
    c.translate(b.x, b.y);
    if (d.moab) {
      c.rotate(b.ang || 0);
      const r = d.r;
      c.fillStyle = b.fort ? "#555a66" : d.color;
      c.strokeStyle = b.frozen > 0 ? "#9ff3ff" : "#fff"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 0, r * 1.5, r, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(-r * 1.5, -2, r * 3, 4);
      c.fillStyle = "#fff";
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-r * 1.3, s * r * 0.5); c.lineTo(-r * 1.9, s * r * 1.05); c.lineTo(-r * 1.0, s * r * 0.75); c.fill(); }
      c.rotate(-(b.ang || 0));
      drawStatus(c, b, r * 0.9);
      const w = r * 2.4;
      c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(-w / 2, -r - 12, w, 5);
      c.fillStyle = "#5dffb0"; c.fillRect(-w / 2, -r - 12, (w * b.hp) / b.maxHp, 5);
      c.restore();
      return;
    }
    const r = d.r;
    if (b.type === "rainbow" && c.createConicGradient) { const gr = c.createConicGradient(0, 0, 0); RAINBOW.forEach((col, i) => gr.addColorStop(i / RAINBOW.length, col)); gr.addColorStop(1, RAINBOW[0]); c.fillStyle = gr; }
    else c.fillStyle = b.hitT > 0 ? "#fff" : d.color;
    c.globalAlpha = b.camo ? 0.55 : 1;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    if (b.type === "zebra") { c.save(); c.clip(); c.fillStyle = "#16161f"; for (let i = -2; i <= 2; i++) c.fillRect(i * 5 - 1.5, -r, 3, r * 2); c.restore(); }
    if (b.type === "ceramic") {
      c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = 1.5;
      const cracks = Math.floor((1 - b.hp / (b.maxHp || 1)) * 4);
      for (let i = 0; i < cracks; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * 1.7) * r, Math.sin(i * 1.7) * r); c.stroke(); }
    }
    c.strokeStyle = b.fort ? "#c8ccd6" : b.type === "black" ? "#ff4fd8" : b.type === "white" || b.type === "zebra" ? "#9aa3b8" : "rgba(255,255,255,.55)";
    c.lineWidth = b.fort ? 3 : 1.2;
    if (b.camo) c.setLineDash([3, 3]);
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, TAU); c.fill();
    if (b.regrow) { c.fillStyle = "#5dffb0"; c.font = "bold 10px monospace"; c.textAlign = "center"; c.fillText("+", 0, 4); }
    drawStatus(c, b, r);
    c.restore();
  }

  const colorOf = ART.colorOf;
  // Une tour vue de dessus (nouveau style : l'apparence change avec les améliorations).
  function drawTowerIcon(c, type, x, y, r, ang = -Math.PI / 2, time = 0, up = [0, 0, 0]) {
    if (ART.useNew(type)) ART.drawTowerNew(c, type, x, y, r, ang, time, up);
    else ART.drawTowerOld(c, type, x, y, r, ang, time, Math.max(...up));
  }
  const OWNER_TYPE = { miniheli: "heli", plane: "buccaneer", phoenix: "wizard", phoenix2: "wizard" };
  function drawFlyer(t) {
    const kind = t.temp?.kind || t.type;
    const owner = t.temp ? g.towers.find((o) => o.id === t.temp.owner) : t;
    const type = OWNER_TYPE[kind] || kind;
    const col = t.temp ? t.spec.color : colorOf(t.type);
    const heading = kind === "scrapper" && !(t.moving > 0) ? t.ang : t.heading || 0;   // le véhicule regarde où il roule, puis vers sa cible
    (ART.useNew(type) ? ART.drawFlyerNew : ART.drawFlyerOld)(ctx, kind, t.mx, t.my, heading, g.t, owner?.up || [0, 0, 0], col);
  }

  function drawTower(t) {
    if (t.temp) {
      if (t.mx != null) { drawFlyer(t); return; }
      ctx.save(); ctx.translate(t.x, t.y);
      ctx.fillStyle = "#12121c"; ctx.strokeStyle = t.spec.color; ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
      ctx.rotate(t.ang); ctx.fillStyle = t.spec.color; ctx.fillRect(0, -2, 11, 4);
      ctx.restore();
      if (t.temp.life < 9000 && t.temp.life < 3) { ctx.globalAlpha = 0.5; }
      ctx.globalAlpha = 1;
      return;
    }
    const under = t.type === "sub" && t.target === "submerge";
    if (under) { ctx.globalAlpha = 0.4; ctx.strokeStyle = "rgba(200,230,255,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 3 + (g.t * 8) % 8, 0, TAU); ctx.stroke(); }
    if (t.paragon) { ctx.save(); ctx.translate(t.x, t.y); ctx.scale(1.2, 1.2); drawTowerIcon(ctx, t.type, 0, 0, t.r, t.ang, g.t, t.up); ctx.restore(); ART.drawParagonAura(ctx, t.x, t.y, t.r * 1.2, g.t, t.paragon.degree); }
    else drawTowerIcon(ctx, t.type, t.x, t.y, t.r, t.ang, g.t, t.up);
    ctx.globalAlpha = 1;
    if (t.boosts.length) { ctx.strokeStyle = "#fcee0a"; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(g.t * 10); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    const tag = t.paragon ? `D${t.paragon.degree}` : t.level ? `Niv ${t.level}` : t.up[0] || t.up[1] || t.up[2] ? t.up.join("-") : "";
    if (tag) {
      ctx.fillStyle = "#000"; ctx.fillRect(t.x - 14, t.y + t.r + 2, 28, 9);
      ctx.fillStyle = t.paragon || t.level ? "#ffd54a" : "#fff"; ctx.font = "9px monospace"; ctx.textAlign = "center";
      ctx.fillText(tag, t.x, t.y + t.r + 9.5);
    }
    if (t.mx != null) drawFlyer(t);
  }

  // Les bêtes du dresseur : prédateur marin dans l'eau, dinosaure posé à portée, rapace qui transporte les bulles.
  function drawBeasts(t) {
    if (!t.beasts) return;
    for (let p = 0; p < 3; p++) {
      const st = t.beasts[p], tier = t.up[p];
      if (!st || !tier || t.mergedInto?.[p] != null) continue;
      const pw = B.beastFactor(g, t, p);
      const k = 0.55 + tier * 0.28 + pw * 0.3;
      if (p === 0) {
        let x = st.x, y = st.y, lift = 0;
        if (st.anim > 0) { const l = Math.sin((1 - st.anim / 0.5) * Math.PI); x += (st.tx - st.x) * l; y += (st.ty - st.y) * l; lift = l * 16; }
        else { x += Math.cos(g.t * 1.4 + t.id) * 10; y += Math.sin(g.t * 1.4 + t.id) * 6; }
        ctx.strokeStyle = "rgba(200,230,255,.5)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(st.x, st.y, 10 * k, 5 * k, 0, 0, TAU); ctx.stroke();
        ctx.save(); ctx.translate(x, y - lift);
        ctx.rotate(st.anim > 0 ? Math.atan2(st.ty - st.y, st.tx - st.x) : g.t * 1.4 + t.id + Math.PI / 2);
        ctx.fillStyle = tier >= 4 ? "#2b2f3d" : tier >= 3 ? "#7f8ca3" : tier === 2 ? "#9fb6c8" : "#d1504f"; ctx.strokeStyle = "#e8fbff"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 10 * k, 4 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-2 * k, -3.5 * k); ctx.lineTo(1 * k, -9 * k); ctx.lineTo(4 * k, -3.5 * k); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10 * k, 0); ctx.lineTo(-15 * k, -5 * k); ctx.lineTo(-15 * k, 5 * k); ctx.fill();
        if (tier === 4) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(4 * k, 1.5 * k, 3 * k, 1.5 * k, 0, 0, TAU); ctx.fill(); }
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(7 * k, -1 * k, 1.2 * k, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p === 1) {
        let x = st.x, y = st.y;
        if (st.anim > 0) { const l = Math.sin((1 - st.anim / 0.3) * Math.PI); x += (st.tx - st.x) * 0.4 * l; y += (st.ty - st.y) * 0.4 * l; }
        const face = st.anim > 0 || st.tx ? Math.atan2(st.ty - st.y, st.tx - st.x) : 0;
        ctx.save(); ctx.translate(x, y); ctx.scale(Math.cos(face) < 0 ? -1 : 1, 1);
        ctx.fillStyle = tier >= 4 ? "#3c8a4a" : tier === 3 ? "#b88a3d" : "#8fe37a"; ctx.strokeStyle = "#12121c"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 9 * k, 5.5 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-8 * k, 0); ctx.lineTo(-18 * k, -3 * k); ctx.lineTo(-8 * k, 3 * k); ctx.fill();
        ctx.beginPath(); ctx.ellipse(9 * k, -5 * k, 5.5 * k, 3.5 * k, -0.3, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.fillRect(10 * k, -4 * k, 4 * k, 1.2);
        ctx.fillStyle = "#12121c"; ctx.fillRect(-4 * k, 4 * k, 2.5 * k, 4.5 * k); ctx.fillRect(3 * k, 4 * k, 2.5 * k, 4.5 * k);
        ctx.restore();
      } else {
        const flap = Math.sin(g.t * 14) * 4 * k;
        ctx.save(); ctx.translate(st.x, st.y);
        ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(5, 12, 8 * k, 3 * k, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = tier >= 4 ? "#2b2b33" : tier === 3 ? "#d9a441" : tier === 2 ? "#a07a55" : "#d6d6e0"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-11 * k, -flap); ctx.quadraticCurveTo(-4 * k, -5 * k, 0, 0); ctx.quadraticCurveTo(4 * k, -5 * k, 11 * k, -flap); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 2 * k, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    if (t === sel) {
      if (t.drop && t.up[2]) reticle(t.drop.x, t.drop.y, "#c98a5a");
      ctx.strokeStyle = "rgba(201,138,90,.6)"; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5;
      for (const c of g.towers) if (c.mergedInto && Object.values(c.mergedInto).includes(t.id)) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(t.x, t.y); ctx.stroke(); }
      ctx.setLineDash([]);
    }
  }

  // Portées secondaires : invocations (tourelles de l'ingénieur, mini-hélicos, avions…) et bêtes du dresseur.
  function ring(x, y, r, color) {
    ctx.fillStyle = color.replace("1)", ".07)"); ctx.strokeStyle = color.replace("1)", ".7)"); ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  }
  function drawSubRanges() {
    const shown = new Set();
    if (sel) for (const t of g.towers) if (t.temp?.owner === sel.id) shown.add(t);
    // survol d'une invocation : sa portée, même si son créateur n'est pas sélectionné
    if (mouse.in && !placing) for (const t of g.towers) if (t.temp && Math.hypot((t.mx ?? t.x) - mouse.x, (t.my ?? t.y) - mouse.y) <= (t.r || 9) + 6) shown.add(t);
    for (const t of shown) {
      const R = B.towerStats(g, t).range;
      if (R < 2000) ring(t.mx ?? t.x, t.my ?? t.y, R, "rgba(255,179,71,1)");
    }
    if (sel?.type === "beast") for (let p = 0; p < 3; p++) for (const hd of B.handlerGroup(g, sel, p)) if (hd !== sel) ring(hd.x, hd.y, B.towerStats(g, hd).range, "rgba(201,138,90,1)");
    if (sel?.type === "beast" && sel.beasts) {
      const colors = ["rgba(79,182,255,1)", "rgba(143,227,122,1)", "rgba(201,138,90,1)"];
      for (let p = 0; p < 2; p++) {
        const st = sel.beasts[p], tier = sel.up[p];
        if (!st || !tier || sel.mergedInto?.[p] != null) continue;
        const spec = B.BEASTS[p][tier - 1];
        const R = p === 0 ? spec.reach : spec.radius;
        ring(st.x, st.y, R, colors[p]);
        if (beastMode?.kind === "move" && beastMode.p === p && mouse.in) ring(mouse.x, mouse.y, R, "rgba(252,238,10,1)");
      }
    }
  }

  // Survol d'une tour : son nom et les bonus qu'elle reçoit (village, alchimiste, capacités…).
  function wrapText(text, maxW) {
    const out = []; let line = "";
    for (const w of text.split(" ")) { const tryL = line ? line + " " + w : w; if (ctx.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL; }
    if (line) out.push(line);
    return out;
  }
  function drawHoverInfo() {
    if (!mouse.in || placing || aiming || beastMode || result) return;
    const t = g.towers.find((o) => !o.temp && Math.hypot(o.x - mouse.x, o.y - mouse.y) <= o.r + 3);
    if (!t) return;
    const buffs = B.towerBuffs(g, t);
    ctx.font = "12px monospace"; ctx.textAlign = "left";
    const lines = [[t.paragon ? `${B.PARAGONS[t.type].name} (degré ${t.paragon.degree})` : t.level ? `${B.TOWERS[t.type].name} (niveau ${t.level})` : B.TOWERS[t.type].name + ` (${t.up.join("-")})`, "#fff", true]];
    if (!buffs.length) lines.push(["Aucun bonus", "#8a93a6"]);
    for (const b of buffs) for (const [i, l] of wrapText(`${b.from} : ${b.text}`, 270).entries()) lines.push([(i ? "  " : "• ") + l, "#5dffb0"]);
    const w = Math.min(300, Math.max(...lines.map(([l]) => ctx.measureText(l).width)) + 16), hgt = lines.length * 16 + 8;
    let x = t.x + 22, y = t.y - hgt / 2;
    if (x + w > B.W - 4) x = t.x - 22 - w;
    y = Math.max(30, Math.min(B.H - hgt - 4, y));
    ctx.fillStyle = "rgba(5,5,10,.9)"; ctx.fillRect(x, y, w, hgt);
    ctx.strokeStyle = B.TOWERS[t.type].color; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, hgt - 1);
    lines.forEach(([l, col, bold], i) => { ctx.fillStyle = col; ctx.font = `${bold ? "bold " : ""}12px monospace`; ctx.fillText(l, x + 8, y + 18 + i * 16); });
  }

  // Eau gelée par le Vent arctique, et plateformes du vaisseau amiral.
  function drawIceAndDecks() {
    const ices = g.towers.filter((t) => !t.temp && t.type === "ice" && B.towerStats(g, t).iceWater);
    if (ices.length && g.map.water?.length) {
      ctx.save(); ctx.beginPath();
      for (const [cx, cy, rx, ry] of g.map.water) { ctx.moveTo(cx + rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); }
      ctx.clip();
      for (const t of ices) {
        const R = t.s.range;
        const gr = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, R); gr.addColorStop(0, "rgba(225,248,255,.75)"); gr.addColorStop(1, "rgba(180,230,255,.55)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(t.x, t.y, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1;
        for (let i = 0; i < 9; i++) { const a = i * 0.7 + t.id, r0 = R * 0.2, r1 = R * (0.6 + ((i * 13) % 5) / 10); ctx.beginPath(); ctx.moveTo(t.x + Math.cos(a) * r0, t.y + Math.sin(a) * r0); ctx.lineTo(t.x + Math.cos(a + 0.2) * r1, t.y + Math.sin(a + 0.2) * r1); ctx.stroke(); }
      }
      ctx.restore();
    }
    const deckType = placing && B.DECK_OK.includes(placing) ? placing : aiming?.kind === "carry2" && B.DECK_OK.includes(aiming.what.type) ? aiming.what.type : null;
    for (const ship of g.towers) {
      if (ship.temp || ship.type !== "buccaneer" || !B.towerStats(g, ship).deck) continue;
      B.deckSlots(ship).forEach((q, i) => {
        const used = g.towers.some((o) => o.deck?.ship === ship.id && o.deck.i === i);
        ctx.fillStyle = "#6b4a2a"; ctx.strokeStyle = "#d6a35c"; ctx.lineWidth = 1.5;
        ctx.fillRect(q.x - 14, q.y - 14, 28, 28); ctx.strokeRect(q.x - 14, q.y - 14, 28, 28);
        if (deckType && !used) { ctx.strokeStyle = "rgba(252,238,10,.9)"; ctx.setLineDash([4, 3]); ctx.strokeRect(q.x - 17, q.y - 17, 34, 34); ctx.setLineDash([]); }
      });
    }
  }
  // Cristaux des fermes, à ramasser à la souris.
  function drawCrystals() {
    for (const c of g.crystals || []) {
      const bob = Math.sin(g.t * 4 + c.x) * 2;
      ctx.globalAlpha = c.life < 3 ? 0.4 + 0.6 * Math.abs(Math.sin(g.t * 8)) : 1;
      ctx.fillStyle = "#5dffb0"; ctx.strokeStyle = "#0b3a26"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(c.x, c.y - 9 + bob); ctx.lineTo(c.x + 6, c.y + bob); ctx.lineTo(c.x, c.y + 9 + bob); ctx.lineTo(c.x - 6, c.y + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(c.x - 2, c.y - 4 + bob, 2, 4);
      ctx.globalAlpha = 1;
    }
  }
  // Repères propres à la tour sélectionnée : point des morts-vivants, tours sacrifiées, déplacement, téléportation.
  function drawSelExtras() {
    if (sel?.necroPt) reticle(sel.necroPt.x, sel.necroPt.y, "#c79bff");
    if (sel?.type === "super" && (sel.up[0] === 3 || sel.up[0] === 4) && !B.upgradeBlock(g, sel, 0)) {
      ctx.strokeStyle = "rgba(255,42,61,.85)"; ctx.lineWidth = 2;
      for (const o of B.sacrificeVictims(g, sel)) { ctx.beginPath(); ctx.moveTo(o.x - 8, o.y - 8); ctx.lineTo(o.x + 8, o.y + 8); ctx.moveTo(o.x + 8, o.y - 8); ctx.lineTo(o.x - 8, o.y + 8); ctx.stroke(); }
    }
    if (aiming?.kind === "shift") { const R = B.towerStats(g, aiming.tower).range; ctx.strokeStyle = "rgba(160,90,255,.7)"; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(aiming.tower.x, aiming.tower.y, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (aiming?.kind === "carry2") {
      const o = aiming.what;
      ctx.strokeStyle = "#5dffb0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 5, 0, TAU); ctx.stroke();
      if (mouse.in) { const ok = B.canPlace(g, o.type, mouse.x, mouse.y, o); ctx.strokeStyle = ok ? "rgba(0,240,255,.6)" : "rgba(255,42,61,.6)"; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, B.towerStats(g, o).range, 0, TAU); ctx.stroke(); }
    }
  }

  function spikesAt(n, R) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.3) * 3, Math.sin(a - 0.3) * 3); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a + 0.3) * 3, Math.sin(a + 0.3) * 3); ctx.fill(); } }
  function reticle(x, y, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.moveTo(x, y - 20); ctx.lineTo(x, y + 20); ctx.stroke();
  }

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!g) { drawPreview(dt); return; }
    ctx.drawImage(background(g.map), 0, 0, B.W, B.H);
    drawIceAndDecks();
    // sol : pointes, pièges, flammes, acide
    for (const o of g.ground) {
      if (o.vine) { // lianes épineuses de l'Esprit de la forêt
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang || 0);
        ctx.strokeStyle = "#2f8a3a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, -6); ctx.bezierCurveTo(-4, 6, 4, -8, 12, 5); ctx.stroke();
        ctx.strokeStyle = "#5dd16a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-12, 5); ctx.bezierCurveTo(-3, -7, 5, 7, 12, -5); ctx.stroke();
        ctx.fillStyle = "#c8f5a0"; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 5, 0); ctx.lineTo(i * 5 + 1.5, -4); ctx.lineTo(i * 5 + 3, 0); ctx.fill(); }
        ctx.restore(); continue;
      }
      if (o.kind === "idol") {
        ctx.strokeStyle = "rgba(138,92,255,.35)"; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#3a2a50"; ctx.strokeStyle = "#8a5cff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(o.x, o.y, 6, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ff2a3d"; ctx.fillRect(o.x - 3, o.y - 3, 2, 2); ctx.fillRect(o.x + 1, o.y - 3, 2, 2);
        continue;
      }
      if (o.a?.bladeTrap) { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.storm > 0 ? g.t * 12 : 0); ctx.fillStyle = "#e8fbff"; spikesAt(6, 10); ctx.restore(); ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 1.5; ctx.strokeRect(o.x - 8, o.y - 8, 16, 16); continue; }
      if (o.kind === "zone") {
        const fire = o.a.kind === "fire";
        ctx.fillStyle = fire ? "rgba(255,110,40,.3)" : o.a.decamo ? "rgba(220,240,255,.35)" : o.glueTube ? "rgba(182,255,61,.4)" : "rgba(61,220,104,.3)";
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill();
        if (fire) { // mur de feu : des flammes qui dansent
          const fade = Math.min(1, o.life);
          for (let i = 0; i < 7; i++) {
            const a = i * 2.4 + o.x, rr = o.r * (0.15 + 0.6 * ((i * 37) % 10) / 10);
            const fx = o.x + Math.cos(a) * rr, fy = o.y + Math.sin(a) * rr, hh = 9 + 5 * Math.sin(g.t * 13 + i);
            const gr = ctx.createLinearGradient(fx, fy, fx, fy - hh); gr.addColorStop(0, `rgba(255,80,20,${0.9 * fade})`); gr.addColorStop(1, "rgba(255,230,90,0)");
            ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(fx - 4, fy); ctx.quadraticCurveTo(fx, fy - hh * 1.4, fx + 4, fy); ctx.fill();
          }
        }
      } else if (o.a.trap) {
        ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 2; ctx.strokeRect(o.x - 11, o.y - 11, 22, 22);
        ctx.fillStyle = "rgba(255,179,71,.4)"; ctx.fillRect(o.x - 11, o.y + 11 - (22 * o.fill) / o.a.cap, 22, (22 * o.fill) / o.a.cap);
      } else {
        ctx.fillStyle = o.a.mine ? "#ff9a3d" : o.a.kind === "fire" ? "#ff6e3d" : "#c0c8d8";
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + o.x; ctx.beginPath(); ctx.moveTo(o.x + Math.cos(a) * 7, o.y + Math.sin(a) * 7); ctx.lineTo(o.x + Math.cos(a + 0.3) * 2, o.y + Math.sin(a + 0.3) * 2); ctx.lineTo(o.x + Math.cos(a - 0.3) * 2, o.y + Math.sin(a - 0.3) * 2); ctx.fill(); }
      }
    }
    // portée
    const pr = placing ? B.TOWERS[placing].range : sel && !aiming ? B.towerStats(g, sel).range : 0;
    const flying = sel && sel.mx != null && sel.type !== "ace";   // hélico, broyeur tout-terrain : la portée suit l'engin
    const px = placing ? mouse.x : flying ? sel.mx : sel?.x, py = placing ? mouse.y : flying ? sel.my : sel?.y;
    if (pr && pr < 2000 && (!placing || mouse.in)) {
      const ok = !placing || B.canPlace(g, placing, mouse.x, mouse.y);
      ctx.fillStyle = ok ? "rgba(0,240,255,.08)" : "rgba(255,42,61,.12)";
      ctx.strokeStyle = ok ? "rgba(0,240,255,.5)" : "rgba(255,42,61,.6)";
      ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill(); ctx.stroke();
    }
    drawSubRanges();
    for (const t of g.towers) if (!t.temp || t.mx == null) drawTower(t);
    if (sel) {
      ctx.strokeStyle = "#fcee0a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sel.x, sel.y, sel.r + 4, 0, TAU); ctx.stroke();
      if (sel.wallPt) reticle(sel.wallPt.x, sel.wallPt.y, "#ff6a2a");
      if (sel.type === "dartling" && sel.target === "locked") reticle(sel.lockPt?.x ?? sel.x, sel.lockPt?.y ?? sel.y - 100, "#ff4f4f");
      if (sel.type === "heli") {
        const pts = sel.target === "lock" ? [sel.lockPt || sel] : sel.target === "patrol" ? sel.patrol || [{ x: sel.x - 90, y: sel.y }, { x: sel.x + 90, y: sel.y }] : [];
        pts.forEach((q) => reticle(q.x, q.y, "#5dffb0"));
        if (pts.length === 2) { ctx.strokeStyle = "rgba(93,255,176,.5)"; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke(); ctx.setLineDash([]); }
      }
      if (sel.type === "ace") {
        ctx.strokeStyle = "rgba(127,181,255,.55)"; ctx.setLineDash([5, 6]); ctx.lineWidth = 1.5; ctx.beginPath();
        for (let i = 0; i <= 80; i++) { const q = B.flightPoint(g, sel, (i / 80) * TAU); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
        ctx.stroke(); ctx.setLineDash([]);
        if (sel.target === "centered") { const c = sel.center || { x: B.W / 2, y: B.H / 2 + 13 }; reticle(c.x, c.y, "#7fb5ff"); }
      }
      if (sel.aim) { reticle(sel.aim.x, sel.aim.y, "#ff9a3d"); ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(sel.x, sel.y); ctx.lineTo(sel.aim.x, sel.aim.y); ctx.stroke(); ctx.setLineDash([]); }
    }
    if (aiming && mouse.in) reticle(mouse.x, mouse.y, "#fcee0a");
    for (const t of g.towers) if (t.type === "beast") drawBeasts(t);
    drawCrystals();
    for (const f of g.figures || []) { ctx.fillStyle = "#ffd54a"; ctx.strokeStyle = "#0b0b10"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(f.x, f.y - 6, 4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillRect(f.x - 4, f.y - 2, 8, 9); ctx.strokeRect(f.x - 4, f.y - 2, 8, 9); ctx.fillStyle = "#ffd54a"; ctx.font = "9px monospace"; ctx.textAlign = "center"; ctx.fillText(`₵${fmtShort(Math.floor(f.value * 0.95))}`, f.x, f.y + 18); }
    for (const r of g.rabbits || []) { ctx.fillStyle = "#e8e8f0"; ctx.beginPath(); ctx.ellipse(r.x, r.y, 5, 4, 0, 0, TAU); ctx.fill(); ctx.fillRect(r.x - 3, r.y - 10, 2, 6); ctx.fillRect(r.x + 1, r.y - 10, 2, 6); }
    for (const q of g.totems || []) { ctx.save(); ctx.translate(q.x, q.y); ctx.fillStyle = "#2a1a40"; ctx.strokeStyle = "#ffd54a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, 10); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ffd54a"; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(g.t * 4); ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); ctx.restore(); }
    drawSelExtras();
    ctx.lineWidth = 2;
    for (const b of g.bubbles) if (b.held) { const o = b.held.tw.mx != null ? { x: b.held.tw.mx, y: b.held.tw.my } : b.held.tw; ctx.strokeStyle = "rgba(255,179,71,.6)"; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); }
    for (const b of g.bubbles) if (!B.BUBBLES[b.type].moab) drawBubble(ctx, b);
    for (const b of g.bubbles) if (B.BUBBLES[b.type].moab) drawBubble(ctx, b);
    // projectiles
    const drawP = ART.NEW_PROJECTILES ? ART.drawProjectileNew : ART.drawProjectileOld;
    for (const p of g.projs) drawP(ctx, p, g.t);
    for (const l of g.lobs) ART.drawLob(ctx, l, ART.NEW_PROJECTILES);
    // laser continu du mitrailleur : droit, dans l'axe de la tourelle
    for (const t of g.towers) if (t.laser && g.t < t.laser.until) {
      const o = t.mx != null ? { x: t.mx, y: t.my } : t, L = t.laser.L;
      const ex = o.x + Math.cos(t.ang) * L, ey = o.y + Math.sin(t.ang) * L;
      ART.drawBeam(ctx, o.x + Math.cos(t.ang) * 14, o.y + Math.sin(t.ang) * 14, ex, ey, t.laser.w, t.up[0] >= 5 ? "#ff3d3d" : "#ff4fd8", true);
      if (t.laser.focus) { // point de focalisation de l'accélérateur à plasma
        const R = 10 + Math.sin(g.t * 30) * 2;
        const gr = ctx.createRadialGradient(ex, ey, 1, ex, ey, R * 1.8); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, "rgba(255,79,216,.9)"); gr.addColorStop(1, "rgba(255,79,216,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ex, ey, R * 1.8, 0, TAU); ctx.fill();
      }
    }
    for (const t of g.towers) if (t.temp && t.mx != null) drawTower(t);
    // effets
    for (const f of g.fx) {
      ctx.globalAlpha = Math.min(1, f.t * 4);
      if (f.kind === "pop") { ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, f.r * (1.8 - f.t * 2)), 0, TAU); ctx.stroke(); }
      else if (f.kind === "boom") { ctx.fillStyle = f.color || "rgba(255,154,61,.35)"; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
      else if (f.kind === "pulse") { ctx.strokeStyle = "#9ff3ff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, f.r * (1 - f.t * 2)), 0, TAU); ctx.stroke(); }
      else if (f.kind === "ring") { ctx.strokeStyle = f.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.stroke(); }
      else if (f.kind === "beam") ART.drawBeam(ctx, f.x0, f.y0, f.x1, f.y1, f.w || 2, f.color, ART.NEW_PROJECTILES);
      else if (f.kind === "tracer") {
        ctx.strokeStyle = f.color; ctx.lineWidth = ART.NEW_PROJECTILES ? 1.5 : 2; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
        if (ART.NEW_PROJECTILES) { ctx.fillStyle = "#fff6c0"; ctx.beginPath(); ctx.arc(f.x1, f.y1, 3, 0, TAU); ctx.fill(); ctx.fillStyle = "rgba(255,213,74,.8)"; ctx.beginPath(); ctx.arc(f.x0, f.y0, 4, 0, TAU); ctx.fill(); }
      }
      else if (f.kind === "vine") { ctx.strokeStyle = f.color || "#3ddc68"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.quadraticCurveTo((f.x0 + f.x1) / 2 + 20, (f.y0 + f.y1) / 2 - 20, f.x1, f.y1); ctx.stroke(); }
      else if (f.kind === "zap") { ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.beginPath(); f.pts.forEach(([x, y], i) => { const j = i ? (Math.random() - 0.5) * 6 : 0; i ? ctx.lineTo(x + j, y + j) : ctx.moveTo(x, y); }); ctx.stroke(); }
      else if (f.kind === "block") { ctx.strokeStyle = "#8a93a6"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x - 5, f.y - 5); ctx.lineTo(f.x + 5, f.y + 5); ctx.moveTo(f.x + 5, f.y - 5); ctx.lineTo(f.x - 5, f.y + 5); ctx.stroke(); }
      else if (f.kind === "text") { ctx.fillStyle = f.color; ctx.font = "bold 13px monospace"; ctx.textAlign = "center"; ctx.fillText(f.text, f.x, f.y - (1.2 - f.t) * 20); }
      else if (f.kind === "flash") { ctx.fillStyle = f.color; ctx.globalAlpha = f.t * 0.4; ctx.fillRect(0, 0, B.W, B.H); }
    }
    ctx.globalAlpha = 1;
    if (placing && mouse.in) { ctx.globalAlpha = 0.65; drawTowerIcon(ctx, placing, mouse.x, mouse.y, B.TOWER_R); ctx.globalAlpha = 1; }
    drawHoverInfo();
    // HUD
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(0, 0, B.W, 26);
    ctx.font = "bold 14px monospace"; ctx.textAlign = "left";
    ctx.fillStyle = "#ff4f6a"; ctx.fillText(`♥ ${g.sandbox ? "∞" : fmt(g.lives)}`, 10, 18);
    ctx.fillStyle = "#5dffb0"; ctx.fillText(`₵ ${g.sandbox ? "∞" : fmt(Math.floor(g.cash))}`, 110, 18);
    ctx.fillStyle = "#fcee0a"; ctx.fillText(g.sandbox ? `Bac à sable · manche ${g.round}` : `Manche ${g.round} / ${g.last}${g.round > g.last ? " · mode libre" : ""}${g.mode !== "standard" ? " · " + g.M.name : ""}`, 270, 18);
    ctx.textAlign = "right"; ctx.fillStyle = "#cfd3e6";
    ctx.fillText(`${g.debt > 0 ? `dette ${fmt(g.debt)} · ` : ""}${g.sabotage ? "sabotage · " : ""}${g.inRound ? `×${String(sv().speed).replace(".", ",")}` : "entre deux manches"}${paused ? " · PAUSE" : ""}`, B.W - 10, 18);
    if (banner) {
      ctx.globalAlpha = Math.min(1, banner.t);
      ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(B.W / 2 - 230, 40, 460, 32);
      ctx.fillStyle = "#00f0ff"; ctx.textAlign = "center"; ctx.fillText(banner.text, B.W / 2, 61);
      ctx.globalAlpha = 1;
    }
    if (beastMode) { ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(B.W / 2 - 230, B.H - 50, 460, 30); ctx.fillStyle = "#c98a5a"; ctx.textAlign = "center"; ctx.font = "13px monospace"; ctx.fillText(beastMode.kind === "merge" ? "Clique sur le dresseur qui recevra cette bête" : beastMode.p === 2 ? "Clique sur le chemin pour placer le point de dépôt" : "Clique pour placer la bête", B.W / 2, B.H - 30); }
    else if (aiming) { ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(B.W / 2 - 220, B.H - 50, 440, 30); ctx.fillStyle = "#fcee0a"; ctx.textAlign = "center"; ctx.font = "13px monospace"; ctx.fillText({ aim: "Clique sur la carte pour choisir la cible du mortier", lock: sel?.type === "heli" ? "Clique là où l'hélico doit rester" : "Clique sur le point que la tourelle doit viser", patrol: `Clique sur le point de patrouille ${(aiming.pts?.length || 0) + 1} / 2`, center: "Clique sur le centre de la trajectoire", wall: "Clique là où le mur de feu doit apparaître (à portée)", oc: "Clique sur la tour à surcadencer (à portée de l'ingénieur)", necro: "Clique sur le chemin, là où les morts-vivants apparaissent", shift: "Clique là où le chevalier se téléporte (à sa portée)", carry: "Clique sur la tour que le Chinook doit déplacer", carry2: "Clique sur le nouvel emplacement", jet: "Clique là où Rotor doit se poser", abpoint: "Clique sur la bulle visée", abline: aiming?.pts?.length ? "Clique sur la fin de la ligne de bombardement" : "Clique sur le début de la ligne de bombardement", sac: "Clique sur la tour à sacrifier (à portée)", glove: "Clique sur la tour à surpuissancer", item: ITEM_HELP[aiming.use] }[aiming.kind], B.W / 2, B.H - 30); }
    else if (!g.inRound && !result && g.round === 0) {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(B.W / 2 - 250, B.H - 52, 500, 32);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "13px monospace";
      ctx.fillText("Pose tes tours puis appuie sur Espace pour lancer la manche 1", B.W / 2, B.H - 31);
    }
    if (result) {
      ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(0, 0, B.W, B.H);
      ctx.textAlign = "center";
      ctx.fillStyle = result.win ? "#5dffb0" : "#ff2a3d"; ctx.font = "bold 46px monospace"; ctx.fillText(result.title, B.W / 2, B.H / 2 - 10);
      ctx.fillStyle = "#fff"; ctx.font = "15px monospace"; ctx.fillText(result.sub, B.W / 2, B.H / 2 + 26);
    }
  }

  // Menu : aperçu animé de la carte choisie (ou survolée), avec des bulles qui suivent le chemin.
  const preview = { map: null, path: null, bubbles: [], t: 0, spawn: 0 };
  const PREVIEW_TYPES = ["red", "blue", "green", "yellow", "pink", "black", "white", "zebra", "rainbow", "ceramic", "lead"];
  function drawPreview(dt) {
    const map = B.MAPS.find((m) => m.id === (previewMap || sv().map)) || B.MAPS[0];
    if (preview.map !== map) { preview.map = map; preview.path = B.buildPath(map.path); preview.bubbles = []; preview.spawn = 0; }
    preview.t += dt;
    preview.spawn -= dt;
    if (preview.spawn <= 0) { preview.spawn = 0.35; preview.bubbles.push({ d: 0, type: PREVIEW_TYPES[Math.floor(Math.random() * PREVIEW_TYPES.length)], hp: 1, maxHp: 1 }); }
    ctx.drawImage(background(map), 0, 0, B.W, B.H);
    for (const b of preview.bubbles) {
      b.d += 140 * B.BUBBLES[b.type].speed * dt * 0.6;
      const p = B.posAt(preview.path, b.d);
      b.x = p.x; b.y = p.y;
      drawBubble(ctx, b);
    }
    preview.bubbles = preview.bubbles.filter((b) => b.d < preview.path.total);
    ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(0, B.H - 64, B.W, 64);
    ctx.textAlign = "left"; ctx.fillStyle = map.line; ctx.font = "bold 22px monospace"; ctx.fillText(`Aperçu · ${map.name}`, 18, B.H - 36);
    ctx.fillStyle = "#cfd3e6"; ctx.font = "14px monospace"; ctx.fillText(`${map.desc} · chemin de ${Math.round(preview.path.total / 10) * 10} px`, 18, B.H - 14);
  }

  /* ---------- Barre latérale ---------- */

  const chip = (label, on, onclick, title) => h("button", { class: `bn-chip${on ? " is-on" : ""}`, type: "button", "aria-pressed": on == null ? undefined : String(!!on), title, onclick }, label);

  function renderTop() {
    if (!g) { top.replaceChildren(h("div", { class: "bn-head" }, "Nouvelle partie")); return; }
    const st = sv();
    const fs = !!document.fullscreenElement;
    top.replaceChildren(
      h("div", { class: "bn-row" },
        h("button", { class: "bn-go", type: "button", disabled: !!result || g.inRound, onclick: go, title: "Espace" }, g.inRound ? `Manche ${g.round} en cours` : `▶ Lancer la manche ${g.round + 1}`),
        chip("Auto", g.auto, () => { g.auto = !g.auto; st.auto = g.auto; if (g.auto && !g.inRound) g.autoT = 0.4; wallet.saveBubbles(); renderTop(); }, "Enchaîner les manches automatiquement")),
      h("div", { class: "bn-row bn-speeds", role: "group", "aria-label": "Vitesse" }, h("span", { class: "bn-sub" }, "Vitesse"),
        ...B.SPEEDS.map((v) => chip(`×${String(v).replace(".", ",")}`, st.speed === v, () => { st.speed = v; wallet.saveBubbles(); renderTop(); }, "Espace pendant une manche : vitesse suivante"))),
      h("div", { class: "bn-row bn-row-small" },
        chip(paused ? "Reprendre" : "Pause", paused, () => { paused = !paused; renderTop(); }, "P"),
        chip(`Son ${st.sfx === false ? "off" : "on"}`, null, () => { st.sfx = st.sfx === false; wallet.saveBubbles(); renderTop(); }),
        chip(fs ? "Quitter le plein écran" : "Plein écran", null, toggleFullscreen),
        chip(g.inRound && !g.sandbox ? "Abandonner" : "Menu", null, quit, g.sandbox ? "Le bac à sable n'est pas sauvegardé" : g.inRound ? "La partie reprendra au début de cette manche" : "La partie est sauvegardée")));
  }

  function renderAbil() {
    if (!g) { abil.replaceChildren(); return; }
    const list = B.abilityList(g);
    if (!list.length) { abil.replaceChildren(); return; }
    abil.replaceChildren(h("div", { class: "bn-sub" }, "Capacités"),
      ...list.map(({ t, ab }, i) => h("button", { class: "bn-ab", type: "button", disabled: !ab.ready, title: `${t.paragon ? B.PARAGONS[t.type].name : B.TOWERS[t.type].name} — touche ${i + 1}`, style: `--tc:${colorOf(t.type)}`, onclick: () => ability(t, ab.key) },
        h("span", { class: "bn-key" }, i < 9 ? String(i + 1) : "·"), h("span", { class: "bn-ab-name" }, ab.name), h("span", { class: "bn-ab-cd" }, ab.ready ? "prêt" : ab.spent && ab.cd <= 0 ? "manche suivante" : ab.cd > 0 ? `${Math.ceil(ab.cd)} s` : "…"))));
  }

  function icon(type, size = 40) {
    const c = h("canvas", { class: "bn-icon", width: size * dpr, height: size * dpr, "aria-hidden": "true" });
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    drawTowerIcon(x, type, size / 2, size / 2, size * 0.36, -Math.PI / 4);
    return c;
  }

  function renderSetup() {
    const st = sv();
    const r = st.resume;
    const maps = h("div", { class: "bn-maps" }, ...B.MAPS.map((m) => {
      const c = h("canvas", { class: "bn-thumb", width: 192, height: 108, "aria-hidden": "true" });
      c.getContext("2d").drawImage(background(m), 0, 0, 192, 108);
      const k = `${m.id}:${st.diff}${st.mode !== "sandbox" && st.rule && st.rule !== "standard" ? ":" + st.rule : ""}`;
      const btn = h("button", { class: `bn-map${st.map === m.id ? " is-on" : ""}`, type: "button", "aria-pressed": String(st.map === m.id), onclick: () => { st.map = m.id; wallet.saveBubbles(); renderBody(); } },
        c, h("span", { class: "bn-map-name" }, `${m.name}${st.wins[k] ? " ✓" : ""}`), h("span", { class: "bn-map-rec" }, st.best[k] ? `Record : manche ${st.best[k]}${st.perfect[k] ? " ★" : ""}` : "Jamais jouée"));
      btn.addEventListener("pointerenter", () => { previewMap = m.id; });
      btn.addEventListener("pointerleave", () => { previewMap = null; });
      btn.addEventListener("focus", () => { previewMap = m.id; });
      btn.addEventListener("blur", () => { previewMap = null; });
      return btn;
    }));
    body.replaceChildren(
      h("div", { class: "bn-sub" }, "Carte (survole pour l'aperçu)"), maps,
      h("div", { class: "bn-sub" }, "Mode"),
      h("div", { class: "bn-opts" },
        chip("Classique", st.mode !== "sandbox", () => { st.mode = "classic"; wallet.saveBubbles(); renderBody(); }, "Gagne la partie, puis continue en mode libre"),
        chip("Bac à sable", st.mode === "sandbox", () => { st.mode = "sandbox"; wallet.saveBubbles(); renderBody(); }, "Crédits et vies infinis, envoie les bulles que tu veux. Pas de récompense ni de sauvegarde.")),
      h("p", { class: "bn-note" }, st.mode === "sandbox" ? "Bac à sable : crédits et vies infinis, tu choisis les bulles envoyées et la manche. Pas de récompense." : "Classique : après la victoire (manche 40, 60 ou 80), tu peux continuer en mode libre sans fin."),
      ...(st.mode !== "sandbox" ? [h("div", { class: "bn-sub" }, "Règles (modes de BTD6)"),
        h("div", { class: "bn-opts" }, ...Object.entries(B.MODES).map(([k, m]) => chip(m.name, st.rule === k, () => { st.rule = k; wallet.saveBubbles(); renderBody(); }, `${m.desc}${m.reward > 1 ? ` Récompense ×${String(m.reward).replace(".", ",")}.` : ""}`))),
        h("p", { class: "bn-note" }, `${B.MODES[st.rule]?.desc || ""}${(B.MODES[st.rule]?.reward || 1) > 1 ? ` Récompense ×${String(B.MODES[st.rule].reward).replace(".", ",")}.` : ""}`)] : []),
      h("div", { class: "bn-sub" }, "Difficulté"),
      h("div", { class: "bn-opts" }, ...Object.entries(B.DIFFS).map(([k, d]) => chip(`${d.name} · ${d.last}`, st.diff === k, () => { st.diff = k; wallet.saveBubbles(); renderBody(); }, `${d.lives} vies, tours ×${d.cost}, victoire à la manche ${d.last}`))),
      h("p", { class: "bn-note" }, `${fmt(st.pops)} bulles éclatées en tout.`),
      h("div", { class: "bn-actions" },
        h("button", { class: "button", type: "button", onclick: () => start(null) }, st.mode === "sandbox" ? "Ouvrir le bac à sable" : r ? "Nouvelle partie" : "Lancer la partie"),
        r && st.mode !== "sandbox" ? h("button", { class: "button button-secondary", type: "button", onclick: () => start(r) }, `Reprendre : ${B.MAPS.find((m) => m.id === r.map)?.name} · ${B.DIFFS[r.diff].name}${r.mode && r.mode !== "standard" ? " · " + (B.MODES[r.mode]?.name || "") : ""} · manche ${r.round}`) : null),
      ...(r && st.mode !== "sandbox" ? [h("p", { class: "bn-note" }, "« Nouvelle partie » efface la partie sauvegardée.")] : []));
  }

  function renderShop() {
    const groups = Object.entries(B.CATS).filter(([cat]) => !g.M?.only || g.M.only === cat).map(([cat, label]) => {
      const ids = B.TOWER_ORDER.filter((id) => B.TOWERS[id].cat === cat);
      return [h("div", { class: "bn-sub" }, label), h("div", { class: "bn-shop" }, ...ids.map((type) => {
        const T = B.TOWERS[type];
        const cost = B.towerCost(g, type);
        const btn = h("button", { class: `bn-tower${placing === type ? " is-on" : ""}`, type: "button", "data-cost": cost, disabled: g.cash < cost, title: `${T.name} — ${T.desc}`, style: `--tc:${T.color}`, onclick: () => pick(type) },
          icon(type), h("span", { class: "bn-tcost" }, fmtShort(cost)));
        btn.addEventListener("pointerenter", () => { hoverType = type; renderInfo(); });
        btn.addEventListener("pointerleave", () => { hoverType = null; renderInfo(); });
        return btn;
      }))];
    }).flat();
    const hero = B.heroOf(g);
    const heroes = hero ? [h("div", { class: "bn-sub" }, `Héros : ${B.TOWERS[hero.type].name} (un seul par partie)`)] : [h("div", { class: "bn-sub" }, "Héros (un seul par partie)"), h("div", { class: "bn-shop" }, ...B.HERO_ORDER.map((type) => {
      const T = B.TOWERS[type];
      const cost = B.towerCost(g, type);
      const btn = h("button", { class: `bn-tower${placing === type ? " is-on" : ""}`, type: "button", "data-cost": cost, disabled: !!hero || g.cash < cost, title: `${T.name} — ${T.desc}`, style: `--tc:${T.color}`, onclick: () => pick(type) },
        icon(type), h("span", { class: "bn-tcost" }, fmtShort(cost)));
      btn.addEventListener("pointerenter", () => { hoverType = type; renderInfo(); });
      btn.addEventListener("pointerleave", () => { hoverType = null; renderInfo(); });
      return btn;
    }))];
    body.replaceChildren(...(g.sandbox ? [sandboxPanel()] : []), ...groups, ...heroes, info);
    renderInfo();
  }
  const info = h("div", { class: "bn-info" });
  const sand = { type: "red", count: 20, camo: false, regrow: false, fort: false, round: 1 };
  function sandboxPanel() {
    const sel2 = h("select", { class: "bn-input", "aria-label": "Type de bulle" }, ...Object.entries(B.BUBBLES).map(([k, d]) => h("option", { value: k, selected: sand.type === k ? "" : null }, d.name)));
    sel2.addEventListener("change", () => { sand.type = sel2.value; });
    const cnt = h("input", { class: "bn-input", type: "number", min: "1", max: "500", value: String(sand.count), "aria-label": "Nombre" });
    cnt.addEventListener("change", () => { sand.count = Math.max(1, Math.min(500, Number(cnt.value) || 1)); });
    const rnd = h("input", { class: "bn-input", type: "number", min: "1", max: "999", value: String(g.round + 1), "aria-label": "Manche" });
    const box = (k, label) => { const c = h("input", { type: "checkbox" }); c.checked = sand[k]; c.addEventListener("change", () => { sand[k] = c.checked; }); return h("label", { class: "bn-check" }, c, label); };
    const send = h("button", { class: "bn-chip is-on", type: "button" }, "Envoyer");
    send.addEventListener("click", () => { B.sendBubbles(g, sand.type, sand.count, { camo: sand.camo, regrow: sand.regrow, fort: sand.fort }); sfx("select"); });
    const goR = h("button", { class: "bn-chip", type: "button" }, "Fixer");
    goR.addEventListener("click", () => { B.setNextRound(g, Number(rnd.value) || 1); renderTop(); });
    const clear = h("button", { class: "bn-chip", type: "button" }, "Vider la carte");
    clear.addEventListener("click", () => { B.clearBubbles(g); });
    const recharge = h("button", { class: "bn-chip", type: "button" }, "Recharger les capacités");
    recharge.addEventListener("click", () => { for (const t of g.towers) { t.abilityCD = 0; t.acd = {}; } renderAbil(); });
    return h("div", { class: "bn-sand" },
      h("div", { class: "bn-sub" }, "Bac à sable"),
      h("div", { class: "bn-row" }, sel2, cnt, send),
      h("div", { class: "bn-row" }, box("camo", "camouflées"), box("regrow", "régénérantes"), box("fort", "renforcées")),
      h("div", { class: "bn-row" }, h("span", { class: "bn-note" }, "Prochaine manche"), rnd, goR),
      h("div", { class: "bn-row" }, clear, recharge));
  }
  function renderInfo() {
    const type = hoverType || placing;
    const T = type && B.TOWERS[type];
    info.replaceChildren(...(T
      ? [h("strong", { style: `color:${T.color}` }, `${T.name} · ₵ ${fmt(B.towerCost(g, type))}`), h("span", {}, T.desc), placing ? h("small", {}, "Maj + clic pour en poser plusieurs · Échap pour annuler") : null]
      : [h("span", {}, "Choisis une tour, puis clique sur la carte. Clique sur une tour posée pour l'améliorer.")]).filter(Boolean));
  }

  function renderSel() {
    const t = sel, T = B.TOWERS[t.type], s = B.towerStats(g, t);
    const ab = B.towerAbility(g, t);
    const modes = B.targetModes(t.type, t);
    const main = s.atk.main;
    const flags = [s.camo && "camouflées", main && (main.lead || main.kind !== "sharp" && main.kind !== "cold") && "plomb", main?.black && "noires"].filter(Boolean);
    const statLine = main
      ? `Portée ${s.range > 2000 ? "∞" : Math.round(s.range)} · dégâts ${main.dmg}${main.moab ? ` (+${main.moab} dirigeables)` : ""} · perçage ${main.pierce > 900 ? "∞" : main.pierce}${flags.length ? ` · voit/éclate : ${flags.join(", ")}` : ""}`
      : t.type === "beast" ? `Rayon du dresseur ${Math.round(s.range)} : sert à placer les bêtes et à fusionner` : t.type === "farm" ? `+${fmt(s.income || 0)} crédits / manche${s.lifeIncome ? ` · +${s.lifeIncome} vies` : ""}${s.bank ? ` · coffre ${fmt(Math.floor(t.bank))} / ${fmt(s.bank)}` : ""}` : `Rayon ${Math.round(s.range)} · renforce les tours proches`;
    const paths = T.paths.map(([pname, ups], p) => {
      const tier = t.up[p];
      const next = ups[tier];
      const block = B.upgradeBlock(g, t, p);
      const ok = !block;
      const cost = next ? B.upgradeCost(g, t, p) : 0;
      return h("div", { class: "bn-path" },
        h("div", { class: "bn-path-head" }, h("span", {}, `${pname} `, h("kbd", {}, UP_KEYS[p][0])), h("span", { class: "bn-pips" }, ...[0, 1, 2, 3, 4].map((i) => h("i", { class: i < tier ? "is-on" : "" })))),
        tier ? h("div", { class: "bn-done" }, `✓ ${ups[tier - 1][0]}`) : null,
        next
          ? ok
            ? h("button", { class: "bn-up", type: "button", "data-cost": cost, disabled: g.cash < cost, onclick: () => doUpgrade(t, p) },
                h("span", { class: "bn-up-name" }, next[0], next[2].ability ? h("em", {}, " capacité") : null), h("span", { class: "bn-up-desc" }, next[3] + (next[2].sacrifice ? ` (${B.sacrificeVictims(g, t).length} tour(s) à portée)` : next[2].opolis ? ` (${B.opolisFarms(g, t).length} ferme(s) à portée)` : "")), h("span", { class: "bn-up-cost" }, `₵ ${fmt(cost)}`))
            : h("div", { class: "bn-locked" }, block, h("small", {}, next[0]))
          : h("div", { class: "bn-locked is-max" }, "Maximum"));
    });
    body.replaceChildren(h("div", { class: "bn-sel", style: `--tc:${T.color}` },
      h("div", { class: "bn-sel-head" }, icon(t.type, 36), h("div", {}, h("strong", {}, t.paragon ? B.PARAGONS[t.type].name : T.name), h("span", { class: "bn-pops" }, `${fmt(t.pops)} bulles éclatées`)),
        h("button", { class: "bn-close", type: "button", title: "Fermer (Échap)", "aria-label": "Fermer", onclick: cancel }, "×")),
      h("p", { class: "bn-stats" }, statLine),
      modes.length ? h("div", { class: "bn-opts" }, ...modes.map((m) => chip(B.TARGETS[m], t.target === m, () => { t.target = m; aiming = null; renderBody(); }, "Tab pour changer"))) : null,
      pointButton(t),
      s.bank ? h("button", { class: "bn-chip bn-bank", type: "button", onclick: () => { const v = B.withdraw(g, t); if (v) sfx("pickup"); renderBody(); } }, `Retirer ₵ ${fmt(Math.floor(t.bank))}`) : null,
      ab ? h("p", { class: "bn-note" }, `Capacité${B.towerAbilities(g, t).length > 1 ? "s" : ""} : ${B.towerAbilities(g, t).map((a) => a.name).join(", ")} (barre « Capacités » en haut, touches 1 à 9)`) : null,
      t.type === "beast" ? beastControls(t) : null,
      (() => { const bs = B.towerBuffs(g, t); return bs.length ? h("div", { class: "bn-buffs" }, h("div", { class: "bn-sub" }, "Bonus actifs"), ...bs.map((b) => h("div", {}, h("strong", {}, b.from), ` : ${b.text}`))) : null; })(),
      t.level ? heroPanel(t) : t.paragon ? paragonPanel(t) : h("div", { class: "bn-paths" }, ...paths),
      !t.level && !t.paragon ? paragonOffer(t) : null,
      g.M?.noSell ? h("p", { class: "bn-note" }, "Vente interdite dans ce mode.")
        : h("button", { class: "button button-secondary bn-sell", type: "button", onclick: sellSel }, `Vendre ₵ ${fmt(B.sellValue(g, t))}`)));
  }

  // Bouton pour choisir un point sur la carte, selon la tour et son mode (comme dans BTD6).
  function pointButton(t) {
    const s = B.towerStats(g, t), extra = [];
    if (s.atk.necro?.shot === "walker") { // morts-vivants : comme BTD6 (le plus loin à portée) ou point choisi
      const on = aiming?.kind === "necro";
      extra.push(h("div", { class: "bn-opts" },
        chip("Morts-vivants : auto", !t.necroPt, () => { t.necroPt = null; aiming = null; renderBody(); }, "Comme dans BTD6 : le plus loin possible sur le chemin, à portée"),
        chip(on ? "Clique sur le chemin…" : t.necroPt ? "Déplacer le point" : "Morts-vivants : point choisi", on || !!t.necroPt, () => { aiming = on ? null : { kind: "necro", pts: [] }; renderBody(); canvas.focus({ preventScroll: true }); }, "Tu choisis où ils apparaissent (sur le chemin, à portée)")),
        h("p", { class: "bn-note" }, `Cimetière : ${(t.grave?.[0] || 0) + (t.grave?.[1] || 0)} / 500 bulles`));
    }
    if (s.robo) extra.push(h("div", { class: "bn-sub" }, "Deuxième bras"), h("div", { class: "bn-opts" }, ...["first", "last", "strong", "close"].map((m) => chip(B.TARGETS[m], (t.target2 || "first") === m, () => { t.target2 = m; renderBody(); }))));
    if (s.chinook) {
      const on = aiming?.kind === "carry" || aiming?.kind === "carry2";
      extra.push(chip(on ? "Clique sur la carte…" : t.carryCD > 0 ? `Déplacer une tour (${Math.ceil(t.carryCD)} s)` : "Déplacer une tour", on, () => { if (t.carryCD > 0 && !on) { sfx("empty"); return; } aiming = on ? null : { kind: "carry", tower: t }; renderBody(); canvas.focus({ preventScroll: true }); }, "Le Chinook emporte une de tes tours terrestres ailleurs"));
    }
    if (t.sac) { const L = B.sacrificeLevels(t.sac); extra.push(h("p", { class: "bn-note" }, "Sacrifices : " + Object.entries(t.sac).filter(([, v]) => v > 0).map(([k, v]) => `${B.SAC_CATS[k]} ₵${fmt(v)}${L[k] != null ? ` (niv. ${L[k]})` : " (ignoré)"}`).join(" · "))); }
    if (t.type === "village" && t.opolis) extra.push(h("p", { class: "bn-note" }, `Fermes absorbées : ₵${fmt(t.opolis)}`));
    const base = pointButtonBase(t, s);
    return extra.length ? h("div", {}, base, ...extra) : base;
  }
  function pointButtonBase(t, s) {
    const T = B.TOWERS[t.type];
    const opt = T.aims ? ["aim", "Viser"]
      : t.type === "dartling" && t.target === "locked" ? ["lock", "Choisir le point visé"]
      : t.type === "heli" && t.target === "lock" ? ["lock", "Choisir l'endroit"]
      : t.type === "heli" && t.target === "patrol" ? ["patrol", "Choisir les 2 points"]
      : t.type === "ace" && t.target === "centered" ? ["center", "Choisir le centre"] : null;
    if (s.atk.wall?.shot === "zone") { // mur de feu : automatique (comme BTD6) ou point choisi
      const on = aiming?.kind === "wall";
      return h("div", { class: "bn-opts" },
        chip("Mur : automatique", !t.wallPt, () => { t.wallPt = null; aiming = null; renderBody(); }, "Comme dans BTD6 : sur le chemin le plus proche (avec Magie guidée : selon le ciblage)"),
        chip(on ? "Clique sur la carte…" : t.wallPt ? "Mur : déplacer le point" : "Mur : point choisi", on || !!t.wallPt, () => { aiming = on ? null : { kind: "wall", pts: [] }; renderBody(); canvas.focus({ preventScroll: true }); }, "En plus de BTD6 : tu choisis où le mur apparaît (dans la portée)"));
    }
    if (!opt) return null;
    const on = aiming?.kind === opt[0];
    return chip(on ? (opt[0] === "patrol" ? `Clique sur le point ${aiming.pts.length + 1}…` : "Clique sur la carte…") : opt[1], on, () => { aiming = on ? null : { kind: opt[0], pts: [] }; renderBody(); canvas.focus({ preventScroll: true }); });
  }

  // Héros : niveau, XP, niveau suivant à acheter, liste des niveaux ; boutique du marchand.
  function heroPanel(t) {
    const T = B.TOWERS[t.type], nx = B.heroNext(g, t);
    const prev = B.heroXpTo(t.type, t.level), pct = nx ? Math.max(0, Math.min(100, ((t.xp - prev) / (nx.need - prev)) * 100)) : 100;
    const lv = T.levels.map(([, d], i) => h("li", { class: i + 2 <= t.level ? "is-done" : i + 2 === t.level + 1 ? "is-next" : "" }, h("b", {}, `${i + 2}`), ` ${d}`));
    return h("div", { class: "bn-hero" },
      h("div", { class: "bn-sub" }, `Niveau ${t.level} / 20`),
      h("div", { class: "bn-xp" }, h("i", { style: `width:${pct.toFixed(1)}%` })),
      h("p", { class: "bn-note" }, nx ? `XP ${fmt(Math.floor(t.xp))} / ${fmt(nx.need)} · gagne de l'XP à chaque fin de manche` : "Niveau maximum"),
      nx ? h("button", { class: "bn-up", type: "button", "data-cost": nx.cost, disabled: g.cash < nx.cost, onclick: () => { if (B.buyLevel(g, t)) { sfx("power"); renderAll(); } else sfx("empty"); } },
        h("span", { class: "bn-up-name" }, `Niveau ${nx.level}`), h("span", { class: "bn-up-desc" }, T.levels[nx.level - 2][1]), h("span", { class: "bn-up-cost" }, `₵ ${fmt(nx.cost)}`)) : null,
      t.type === "h_bazar" ? shopPanel(t) : null,
      h("details", { class: "bn-levels" }, h("summary", {}, "Tous les niveaux"), h("ol", {}, ...lv)));
  }
  function shopPanel(t) {
    const items = B.shopItems(g, t);
    return h("div", { class: "bn-bazar" }, h("div", { class: "bn-sub" }, "Boutique"),
      h("p", { class: "bn-note" }, "Achète un objet puis pose-le ; chaque objet a son stock, qui remonte de 1 toutes les quelques manches."),
      ...items.map((it) => h("button", { class: `bn-item${aiming?.kind === "item" && aiming.item === it.id ? " is-on" : ""}`, type: "button", disabled: it.locked || it.banned || it.left <= 0 || g.cash < it.cost, title: it.desc,
        onclick: () => {
          if (it.use === "now") { if (B.buyItem(g, t, it.id)) { sfx("pickup"); renderAll(); } else sfx("empty"); return; }
          aiming = aiming?.kind === "item" && aiming.item === it.id ? null : { kind: "item", tower: t, item: it.id, use: it.use }; renderBody(); canvas.focus({ preventScroll: true });
        } },
        h("span", { class: "bn-up-name" }, it.name), h("span", { class: "bn-up-desc" }, it.locked ? `Débloqué au niveau ${it.lv}` : it.banned ? "Interdit dans ce mode" : `${it.desc} Stock ${it.left}/${it.max}${it.left < it.max ? ` (+1 dans ${it.wait} manche${it.wait > 1 ? "s" : ""})` : ""}.`), h("span", { class: "bn-up-cost" }, `₵ ${fmt(it.cost)}`))));
  }
  const ITEM_HELP = { point: "Clique sur un endroit libre de la carte", path: "Clique sur le chemin", near: "Clique près du chemin (pas dessus)", tower: "Clique sur une de tes tours", sharp: "Clique sur une tour qui lance des projectiles tranchants", dart: "Clique sur un lance-fléchettes de palier 2 au plus", farm: "Clique sur une ferme", range: "Clique à portée du marchand, sur un endroit libre" };
  // Parangon : proposé sur un palier 5 quand les trois sont sur la carte ; curseur de crédits en plus (comme BTD6).
  // Curseur de crédits (comme BTD6) : de la puissance en plus, plafonnée avec les crédits des tours absorbées (60 000).
  let paragonExtra = 0;
  function paragonOffer(t) {
    const c = B.paragonCheck(g, t);
    if (!c) return null;
    if (c.block) return h("div", { class: "bn-paragon" }, h("div", { class: "bn-sub" }, `Parangon : ${c.P.name}`), h("p", { class: "bn-note" }, c.P.desc), h("div", { class: "bn-locked" }, c.block));
    const sl = B.paragonSlider(g, t);
    const affordable = Math.max(0, Math.min(sl.max, Math.floor((g.cash - c.cost) / sl.rate)));
    paragonExtra = Math.min(paragonExtra, sl.max);
    const info = h("p", { class: "bn-note" });
    const btn = h("button", { class: "bn-up", type: "button", onclick: () => { if (B.buyParagon(g, t, paragonExtra)) { paragonExtra = 0; sfx("super"); renderAll(); } else sfx("empty"); } },
      h("span", { class: "bn-up-name" }, `Devenir ${c.P.name}`), h("span", { class: "bn-up-desc" }), h("span", { class: "bn-up-cost" }));
    const refresh = () => {
      const power = B.paragonPower(g, t, paragonExtra), deg = B.paragonDegree(power), cost = c.cost + B.sliderCost(g, paragonExtra);
      info.textContent = `Absorbe toutes tes tours de ce type et les totems. Puissance ${fmt(power)} → degré ${deg}.` + (paragonExtra ? ` Curseur : +${fmt(paragonExtra)} de puissance pour ₵${fmt(B.sliderCost(g, paragonExtra))}.` : "");
      btn.querySelector(".bn-up-desc").textContent = `Degré ${deg}`;
      btn.querySelector(".bn-up-cost").textContent = `₵ ${fmt(cost)}`;
      btn.disabled = g.cash < cost;
    };
    const slider = h("input", { type: "range", class: "bn-slider", min: 0, max: sl.max, step: 100, value: paragonExtra, disabled: !sl.max, "aria-label": "Crédits en plus pour le parangon" });
    slider.addEventListener("input", () => { paragonExtra = Math.min(+slider.value, affordable); slider.value = paragonExtra; refresh(); });
    refresh();
    return h("div", { class: "bn-paragon" },
      h("div", { class: "bn-sub" }, `Parangon : ${c.P.name}`),
      h("p", { class: "bn-note" }, c.P.desc),
      info,
      h("label", { class: "bn-note" }, sl.max ? `Curseur de crédits (jusqu'à +${fmt(sl.max)} de puissance, ₵${sl.rate.toFixed(2)} le point)` : "Curseur de crédits : plafond de 60 000 déjà atteint par les tours absorbées"),
      slider, btn);
  }
  function paragonPanel(t) {
    const P = B.PARAGONS[t.type], D = t.paragon.degree;
    return h("div", { class: "bn-paragon" },
      h("div", { class: "bn-sub" }, `${P.name} · degré ${D} / 100`),
      h("div", { class: "bn-xp" }, h("i", { style: `width:${D}%` })),
      h("p", { class: "bn-note" }, P.desc),
      h("p", { class: "bn-note" }, `Capacités : ${B.towerAbilities(g, t).map((a) => a.name).join(", ") || "aucune"}`),
      h("p", { class: "bn-note" }, `Puissance ${fmt(t.paragon.power)} · dégâts ×${(1 + 0.01 * (D - 1)).toFixed(2)} +${Math.floor((D - 1) / 10)} · cadence ×${(1 + 0.01 * Math.sqrt(50 * D - 50)).toFixed(2)}`));
  }

  function beastControls(t) {
    const rows = [0, 1, 2].filter((p) => t.up[p]).map((p) => {
      const spec = B.BEASTS[p][t.up[p] - 1];
      const [, max] = B.BEAST_POWER[t.up[p] - 1];
      const merged = t.mergedInto?.[p] != null;
      const contrib = g.towers.filter((c) => c.mergedInto?.[p] === t.id).length;
      const on = (kind) => beastMode?.kind === kind && beastMode.p === p;
      return h("div", { class: "bn-beast" },
        h("div", {}, h("strong", {}, spec.name), merged ? " · fusionnée dans un autre dresseur" : ` · puissance ${B.beastPower(g, t, p)} / ${max}${contrib ? ` (${contrib} dresseur${contrib > 1 ? "s" : ""} fusionné${contrib > 1 ? "s" : ""})` : ""}`),
        merged ? null : h("div", { class: "bn-opts" },
          chip(on("move") ? "Clique sur la carte…" : p === 2 ? "Point de dépôt" : "Déplacer la bête", on("move"), () => { beastMode = on("move") ? null : { kind: "move", p }; renderBody(); canvas.focus({ preventScroll: true }); }, p === 2 ? "Où le rapace dépose les bulles qu'il attrape" : p === 0 ? "Dans l'eau, à portée du dresseur" : "À portée du dresseur"),
          chip(on("merge") ? "Clique sur le dresseur…" : "Fusionner dans…", on("merge"), () => { beastMode = on("merge") ? null : { kind: "merge", p }; renderBody(); }, "Donne la puissance de cette bête à un dresseur proche qui a la même bête (palier égal ou supérieur)")));
    });
    return rows.length ? h("div", { class: "bn-beasts" }, h("div", { class: "bn-sub" }, "Bêtes"), ...rows,
      h("p", { class: "bn-note" }, "Chaque palier 5 demande 3 autres dresseurs de palier 4 fusionnés.")) : null;
  }

  function renderResult() {
    body.replaceChildren(
      h("p", { class: "bn-result" }, result.sub),
      h("div", { class: "bn-actions" },
        result.win ? h("button", { class: "button", type: "button", onclick: () => { result = null; renderAll(); } }, "Continuer en mode libre") : null,
        h("button", { class: result.win ? "button button-secondary" : "button", type: "button", onclick: () => { const st = sv(); st.map = g.mapId; st.diff = g.diff; start(null); } }, "Rejouer"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { if (result.win) sv().resume = null; wallet.saveBubbles(); g = null; result = null; renderAll(); } }, "Menu")));
  }

  function renderBody() {
    if (!g) renderSetup();
    else if (result) renderResult();
    else if (sel) renderSel();
    else renderShop();
  }

  function renderAll() { lastSig = ""; topSig = ""; renderTop(); renderAbil(); renderBody(); tick(); }

  renderAll();

  return {
    activate() { active = true; last = 0; renderAll(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (g && !result) paused = true;
      if (g && !g.sandbox && !g.inRound && !g.lost) { sv().resume = B.snapshot(g); wallet.saveBubbles(); }
    },
  };
}
