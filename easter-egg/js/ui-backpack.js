// js/ui-backpack.js — interface de « Sac de Contrebande » (logique dans backpack.js, objets dans backpack-data.js).
//
// Écrans : choix de la classe → boutique + sacs (glisser-déposer, R ou clic droit pour tourner) → combat rejoué → fin.
// Glisser un objet : souris ou doigt. Un clic (sans glisser) affiche ses détails, avec les boutons Tourner / Ranger / Vendre.

import * as B from "./backpack.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const STAT_KEYS = ["block", "toxine", "brulure", "regen", "overclock", "gel", "chance", "epines", "ram", "armure"];
const nf = (n) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");

export function createBackpackUI(root, wallet) {
  let active = false;
  let selUid = null;          // objet sélectionné (panneau d'info)
  let toast = "";
  let drag = null;            // glisser-déposer en cours
  let battle = null;          // rediffusion d'un combat { rec, mine, rival, t, speed, done, outcome }
  let rafId = 0;
  let summary = null;         // écran de fin (récompenses versées)
  let clsChoice = "solo";

  const sv = () => wallet.data.backpack;
  const run = () => sv().run;
  const save = () => wallet.saveBackpack();
  const say = (t) => { toast = t; };

  /* ---------- Petits morceaux ---------- */

  function weaponLine(w) {
    if (!w) return "";
    return `⚔ ${w.dmg[0]}-${w.dmg[1]} · ⏱ ${nf(w.cd)} s · ⚡ ${nf(w.st)} · 🎯 ${Math.round(w.acc * 100)} %${w.crit ? ` · ✦ ${Math.round(w.crit * 100)} %` : ""}`;
  }

  // Mini-grille montrant la forme d'un objet.
  function shapeEl(id, rot = 0, cell = 10) {
    const s = B.sizeOf(id, rot);
    const set = new Set(B.cellsOf(id, rot).map(([x, y]) => `${x},${y}`));
    const cells = [];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) cells.push(h("i", { class: set.has(`${x},${y}`) ? "on" : "" }));
    return h("span", { class: "bk-shape", style: `grid-template-columns:repeat(${s.w},${cell}px);grid-auto-rows:${cell}px` }, cells);
  }

  // Bloc d'un objet (dans la grille, la réserve ou un combat). cell en px via la variable CSS --c.
  function itemBlock(o, { onBoard = false, flash = false, extra = "" } = {}) {
    const def = B.itemById(o.id);
    const s = B.sizeOf(o.id, o.rot || 0);
    const cells = B.cellsOf(o.id, o.rot || 0).map(([x, y]) => h("i", { style: `left:calc(${x} * var(--c));top:calc(${y} * var(--c))` }));
    const style = `--rc:${B.RARITY[def.rarity].color};width:calc(${s.w} * var(--c));height:calc(${s.h} * var(--c))${onBoard ? `;left:calc(${o.x} * var(--c));top:calc(${o.y} * var(--c))` : ""}`;
    return h("div", {
      class: `bk-item${def.bag ? " is-bag" : ""}${selUid === o.uid ? " is-sel" : ""}${flash ? " is-flash" : ""}${extra}`,
      style, "data-uid": String(o.uid), title: `${def.name} — ${def.text}`
    }, cells, h("span", { class: "bk-icon", "aria-hidden": "true" }, def.icon));
  }

  /* ---------- Plateau ---------- */

  function boardEl(b, { interactive = false, flashes = null } = {}) {
    const grid = [];
    for (let y = 0; y < B.BOARD_H; y++) for (let x = 0; x < B.BOARD_W; x++) grid.push(h("span", { class: "bk-cell" }));
    const bagEls = b.bags.map((bag) => itemBlock(bag, { onBoard: true }));
    const itemEls = b.items.map((it) => itemBlock(it, { onBoard: true, flash: flashes?.has(it.uid) }));
    const board = h("div", { class: `bk-board${interactive ? " is-edit" : ""}` }, h("div", { class: "bk-grid" }, grid), bagEls, itemEls);
    if (interactive) board.addEventListener("pointerdown", onPointerDown);
    return board;
  }

  /* ---------- Glisser-déposer ---------- */

  function cellPx(board) { return board.getBoundingClientRect().width / B.BOARD_W; }

  function onPointerDown(e) {
    if (e.button === 2) return;
    const el = e.target.closest(".bk-item");
    if (!el) return;
    const uid = Number(el.dataset.uid);
    const f = B.findObj(run(), uid);
    if (!f) return;
    e.preventDefault();
    const board = root.querySelector(".bk-board.is-edit");
    const c = board ? cellPx(board) : 40;
    const r = el.getBoundingClientRect();
    // case de l'objet sous le pointeur (pour garder la prise)
    const off = [Math.floor((e.clientX - r.left) / (r.width / B.sizeOf(f.o.id, f.o.rot || 0).w)), Math.floor((e.clientY - r.top) / (r.height / B.sizeOf(f.o.id, f.o.rot || 0).h))];
    drag = { uid, id: f.o.id, rot: f.o.rot || 0, off, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, c, px: e.clientX, py: e.clientY };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  }

  function makeGhost() {
    const ghost = itemBlock({ uid: -1, id: drag.id, rot: drag.rot }, { extra: " is-ghost" });
    ghost.style.setProperty("--c", `${drag.c}px`);
    document.body.append(ghost);
    drag.ghost = ghost;
    positionGhost();
  }
  function positionGhost() {
    if (!drag?.ghost) return;
    drag.ghost.style.left = `${drag.px - (drag.off[0] + 0.5) * drag.c}px`;
    drag.ghost.style.top = `${drag.py - (drag.off[1] + 0.5) * drag.c}px`;
    const t = target();
    drag.ghost.classList.toggle("is-ok", !!t?.ok);
    drag.ghost.classList.toggle("is-bad", !!t && !t.ok);
  }
  // Où l'objet tomberait-il ?
  function target() {
    const board = root.querySelector(".bk-board.is-edit");
    if (!board || !drag) return null;
    const r = board.getBoundingClientRect();
    const c = r.width / B.BOARD_W;
    const x = Math.floor((drag.px - r.left) / c) - drag.off[0];
    const y = Math.floor((drag.py - r.top) / c) - drag.off[1];
    if (drag.px < r.left || drag.py < r.top || drag.px > r.right || drag.py > r.bottom) return null;
    const f = B.findObj(run(), drag.uid);
    const def = B.itemById(drag.id);
    const exclude = f && ((def.bag && f.list === "bags") || (!def.bag && f.list === "items")) ? drag.uid : null;
    return { x, y, ok: B.canPlace(run(), drag.id, x, y, drag.rot, exclude) };
  }
  function onPointerMove(e) {
    if (!drag) return;
    drag.px = e.clientX; drag.py = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) { drag.moved = true; makeGhost(); }
    positionGhost();
  }
  function rotateDrag() {
    if (!drag) return;
    drag.rot = (drag.rot + 1) & 3;
    const s = B.sizeOf(drag.id, drag.rot);
    drag.off = [Math.min(drag.off[1], s.w - 1), Math.min(drag.off[0], s.h - 1)];
    drag.ghost?.remove();
    if (drag.moved) makeGhost();
  }
  function endDrag() {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    drag?.ghost?.remove();
    drag = null;
  }
  function onPointerUp(e) {
    if (!drag) return;
    const r = run();
    if (!drag.moved) { selUid = drag.uid === selUid ? null : drag.uid; endDrag(); render(); return; }
    drag.px = e.clientX; drag.py = e.clientY;
    const t = target();
    const under = document.elementFromPoint(e.clientX, e.clientY);
    let err = null;
    if (t) err = B.place(r, drag.uid, t.x, t.y, drag.rot);
    else if (under?.closest(".bk-sell")) { const def = B.itemById(drag.id); err = B.sell(r, drag.uid); if (!err) say(`${def.name} vendu : +${B.sellPrice(drag.id)} €$`); }
    else if (under?.closest(".bk-stash")) B.toStash(r, drag.uid);
    say(err || (t ? "" : toast));
    selUid = drag.uid;
    endDrag();
    save();
    render();
  }
  root.addEventListener("contextmenu", (e) => { if (drag) { e.preventDefault(); rotateDrag(); } });
  document.addEventListener("keydown", (e) => {
    if (!active || e.target.closest?.("input, textarea")) return;
    if ((e.key === "r" || e.key === "R") && drag) { e.preventDefault(); rotateDrag(); positionGhost(); }
    else if ((e.key === "r" || e.key === "R") && selUid !== null && run()?.phase === "shop" && !battle) { e.preventDefault(); rotateSelected(); }
  });

  function rotateSelected() {
    const r = run();
    const f = B.findObj(r, selUid);
    if (!f) return;
    const rot = ((f.o.rot || 0) + 1) & 3;
    if (f.list === "stash") { f.o.rot = rot; save(); render(); return; }
    const err = B.place(r, selUid, f.o.x, f.o.y, rot);
    say(err || "");
    save(); render();
  }

  /* ---------- Écrans ---------- */

  function menuView() {
    const st = sv().stats;
    return h("div", { class: "bk-menu" },
      h("p", { class: "game-rules" },
        "Autobattler façon Backpack Battles : achète des objets, range-les dans tes sacs (glisse-les, R ou clic droit pour tourner), puis le combat se joue tout seul. ",
        "Les objets qui se touchent se renforcent (pierre à aiguiser contre une lame, lunette contre un pistolet…) et certains fusionnent après le combat. ",
        `${B.WINS_NEEDED} victoires pour gagner, ${B.LIVES} défaites et c'est fini.`),
      h("h3", { class: "subhead" }, "Choisis ta classe"),
      h("div", { class: "bk-classes" }, B.CLASSES.map((c) => h("button", {
        class: `bk-class chamfer${clsChoice === c.id ? " is-sel" : ""}`, type: "button", style: `--cc:${c.color}`, "aria-pressed": String(clsChoice === c.id),
        onclick: () => { clsChoice = c.id; render(); }
      }, h("span", { class: "bk-cicon" }, c.icon), h("strong", {}, c.name), h("span", {}, c.text),
      h("em", {}, `Départ : ${B.itemById(c.start).name}`), st.byClass[c.id] ? h("small", {}, `Victoires : ${st.byClass[c.id]}`) : null))),
      h("div", { class: "bk-controls" },
        h("button", { class: "button button-primary", type: "button", onclick: () => { sv().run = B.newRun(clsChoice); summary = null; selUid = null; toast = ""; save(); render(); } }, "Nouvelle partie")),
      st.runs ? h("p", { class: "bk-note" }, `Parties : ${fmt(st.runs)} · victoires finales : ${fmt(st.victories)} (dont ${fmt(st.perfect)} sans défaite) · record : ${st.bestWins} victoires · combats gagnés : ${fmt(st.won)} / ${fmt(st.fights)}`) : null);
  }

  function hud() {
    const r = run();
    const c = B.classById(r.cls);
    return h("div", { class: "bk-hud chamfer" },
      h("p", {}, h("span", { style: `color:${c.color}` }, `${c.icon} ${c.name}`)),
      h("p", {}, "Manche ", h("strong", {}, String(r.round))),
      h("p", {}, "Victoires ", h("strong", { class: "bk-wins" }, `${"★".repeat(r.wins)}${"☆".repeat(B.WINS_NEEDED - r.wins)}`)),
      h("p", {}, "Vies ", h("strong", { class: "bk-lives" }, `${"♥".repeat(r.lives)}${"♡".repeat(B.LIVES - r.lives)}`)),
      h("p", { class: "bk-gold" }, h("strong", {}, `${r.gold} €$`)));
  }

  function shopView() {
    const r = run();
    const slots = r.shop.slots.map((s, i) => {
      if (s.sold) return h("div", { class: "bk-slot is-sold" }, "Vendu");
      const def = B.itemById(s.id);
      return h("div", { class: `bk-slot${s.locked ? " is-locked" : ""}`, style: `--rc:${B.RARITY[def.rarity].color}`, title: def.text },
        h("span", { class: "bk-rar" }, `${B.RARITY[def.rarity].name}${def.cls ? ` · ${B.classById(def.cls).name}` : ""}${def.bag ? " · Sac" : ""}`),
        h("span", { class: "bk-sicon", "aria-hidden": "true" }, def.icon),
        h("strong", {}, def.name),
        shapeEl(s.id),
        def.w ? h("span", { class: "bk-wl" }, weaponLine(def.w)) : null,
        h("span", { class: "bk-text" }, def.text),
        h("span", { class: "bk-sact" },
          h("button", { class: "button button-primary bk-small", type: "button", disabled: r.gold < s.price, onclick: () => { const err = B.buy(r, i); say(err || `${def.name} acheté.`); save(); render(); } },
            s.sale ? `${s.price} €$ (soldé)` : `${s.price} €$`),
          h("button", { class: `bk-mini${s.locked ? " is-on" : ""}`, type: "button", title: "Garder pour la prochaine boutique", "aria-pressed": String(s.locked), onclick: () => { B.toggleLock(r, i); save(); render(); } }, s.locked ? "🔒" : "🔓")));
    });
    const cost = B.rerollCost(r);
    return h("div", { class: "bk-shop" },
      h("div", { class: "bk-shopgrid" }, slots),
      h("div", { class: "bk-controls" },
        h("button", { class: "button button-secondary", type: "button", disabled: r.gold < cost, onclick: () => { const err = B.reroll(r); say(err || ""); save(); render(); } }, `Relancer · ${cost} €$`),
        h("button", { class: "button button-primary", type: "button", onclick: startFight }, "Combattre ! ⚔")));
  }

  function infoPanel() {
    const r = run();
    const f = selUid !== null ? B.findObj(r, selUid) : null;
    if (!f) return h("div", { class: "bk-info" }, h("p", { class: "bk-note" }, "Clique sur un objet pour voir ses détails. Glisse-le pour le déplacer ; R ou clic droit pendant le glisser pour le tourner."));
    const def = B.itemById(f.o.id);
    const inst = f.list === "items" ? B.computeInsts(r).find((x) => x.uid === selUid) : null;
    const w = inst?.w || def.w;
    const recipes = B.RECIPES.filter((rc) => rc.a === def.id || rc.b === def.id);
    return h("div", { class: "bk-info", style: `--rc:${B.RARITY[def.rarity].color}` },
      h("p", { class: "bk-iname" }, `${def.icon} ${def.name}`),
      h("p", { class: "bk-rar" }, `${B.RARITY[def.rarity].name} · ${def.tags.join(", ")}`),
      w ? h("p", { class: "bk-wl" }, weaponLine(w)) : null,
      inst && inst.speed !== 1 ? h("p", { class: "bk-wl" }, `Vitesse ×${nf(inst.speed)}`) : null,
      inst?.life ? h("p", { class: "bk-wl" }, `Vol de vie ${Math.round(inst.life * 100)} %`) : null,
      h("p", {}, def.text),
      recipes.length ? h("ul", { class: "bk-recipes" }, recipes.map((rc) => h("li", {}, `Collé à ${B.itemById(rc.a === def.id ? rc.b : rc.a).name} → ${B.itemById(rc.out).icon} ${B.itemById(rc.out).name}`))) : null,
      h("div", { class: "bk-controls" },
        h("button", { class: "bk-mini", type: "button", onclick: rotateSelected }, "⟳ Tourner (R)"),
        f.list !== "stash" ? h("button", { class: "bk-mini", type: "button", onclick: () => { B.toStash(r, selUid); save(); render(); } }, "Ranger dans la réserve") : null,
        h("button", { class: "bk-mini is-sell", type: "button", onclick: () => { const err = B.sell(r, selUid); say(err || `${def.name} vendu : +${B.sellPrice(def.id)} €$`); if (!err) selUid = null; save(); render(); } }, `Vendre ${B.sellPrice(def.id)} €$`)));
  }

  function editView() {
    const r = run();
    return h("div", { class: "bk-edit" },
      shopView(),
      h("div", { class: "bk-workbench" },
        h("div", { class: "bk-boardwrap" }, boardEl(r, { interactive: true })),
        h("div", { class: "bk-side" },
          infoPanel(),
          h("div", { class: "bk-stash" },
            h("p", { class: "bk-zone" }, `Réserve (${r.stash.length}) — les objets ici ne combattent pas`),
            (() => { const z = h("div", { class: "bk-stashlist" }, r.stash.map((o) => itemBlock(o))); z.addEventListener("pointerdown", onPointerDown); return z; })()),
          h("div", { class: "bk-sell" }, "Glisse ici pour vendre (moitié prix)"))),
      r.log.length ? h("p", { class: "bk-note" }, `Derniers combats : ${r.log.slice(-6).map((l) => `${l.result === "win" ? "✓" : l.result === "loss" ? "✗" : "="} ${l.rival}`).join(" · ")}`) : null);
  }

  /* ---------- Combat ---------- */

  function startFight() {
    const r = run();
    if (!r.items.some((it) => B.itemById(it.id).w || B.itemById(it.id).every)) {
      if (!window.confirm("Tu n'as aucune arme ni objet offensif posé. Combattre quand même ?")) return;
    }
    const mine = { bags: structuredClone(r.bags), items: structuredClone(r.items) };
    const out = B.fight(r);
    if (!out) return;
    save();
    selUid = null;
    battle = { rec: out.battle, mine, rival: out.rival, t: 0, speed: prefersReducedMotion() ? 8 : 1, done: false, out, last: performance.now(), shown: 0, floats: [] };
    render();
    tick();
  }

  function tick() {
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame((now) => {
      if (!battle || battle.done || !active) return;
      const dt = Math.min(0.1, (now - battle.last) / 1000);
      battle.last = now;
      battle.t = Math.min(battle.rec.duration, battle.t + dt * battle.speed);
      if (battle.t >= battle.rec.duration) battle.done = true;
      updateBattle();
      if (!battle.done) tick(); else render();
    });
  }

  function fighterPanel(sideIdx, name, b, cls) {
    const c = B.classById(cls);
    return h("div", { class: `bk-fighter s${sideIdx}`, "data-side": sideIdx ? "b" : "a" },
      h("p", { class: "bk-fname" }, h("span", { style: `color:${c.color}` }, c.icon), ` ${name}`),
      h("div", { class: "bk-bar hp" }, h("span", {}), h("em", {})),
      h("div", { class: "bk-bar st" }, h("span", {}), h("em", {})),
      h("div", { class: "bk-statuses" }),
      h("div", { class: "bk-boardwrap is-small" }, boardEl(b)));
  }

  function battleView() {
    const r = run();
    const out = battle.out;
    const done = battle.done;
    const res = out.result;
    return h("div", { class: "bk-battle" },
      h("div", { class: "bk-arena" },
        fighterPanel(0, "Toi", battle.mine, r?.cls || "solo"),
        h("div", { class: "bk-vs" }, h("span", { class: "bk-time" }, "0,0 s"), "VS"),
        fighterPanel(1, battle.rival.name, battle.rival, battle.rival.cls)),
      done
        ? h("div", { class: `bk-result chamfer r-${res}` },
          h("p", { class: "bk-rtitle" }, res === "win" ? "Victoire !" : res === "loss" ? "Défaite…" : "Égalité"),
          h("p", {}, `${battle.rival.name} · combat de ${nf(out.battle.duration)} s · ${fmt(out.battle.dealt)} dégâts infligés`),
          out.gold ? h("p", {}, `+${out.gold} €$ pour la prochaine boutique`) : null,
          out.crafted.length ? h("p", { class: "bk-craft" }, `Fusion : ${out.crafted.map((id) => `${B.itemById(id).icon} ${B.itemById(id).name}`).join(", ")} !`) : null,
          h("button", { class: "button button-primary", type: "button", onclick: () => { battle = null; render(); } }, run()?.phase === "shop" ? "Retour à la boutique" : "Voir le bilan"))
        : h("div", { class: "bk-controls" },
          [1, 2, 4].map((s) => h("button", { class: `bk-mini${battle.speed === s ? " is-on" : ""}`, type: "button", onclick: () => { battle.speed = s; render(); tick(); } }, `×${s}`)),
          h("button", { class: "button button-secondary bk-small", type: "button", onclick: () => { battle.t = battle.rec.duration; battle.done = true; render(); } }, "Passer")));
  }

  // Met à jour les barres, statuts et éclairs pendant la rediffusion (sans tout redessiner).
  function updateBattle() {
    const rec = battle.rec;
    const fi = Math.min(rec.frames.length - 1, Math.floor(battle.t / 0.1 + 1e-6));
    const fr = rec.frames[fi];
    const tEl = root.querySelector(".bk-time");
    if (tEl) tEl.textContent = `${nf(battle.t)} s`;
    for (const [i, side] of [[0, "a"], [1, "b"]]) {
      const panel = root.querySelector(`.bk-fighter[data-side="${side}"]`);
      if (!panel) continue;
      const [hp, max, st, stmax, ...sts] = fr[i];
      panel.querySelector(".hp span").style.width = `${Math.max(0, hp / max) * 100}%`;
      panel.querySelector(".hp em").textContent = `${hp} / ${max} PV`;
      panel.querySelector(".st span").style.width = `${(st / stmax) * 100}%`;
      panel.querySelector(".st em").textContent = `Endurance ${nf(st)}`;
      panel.querySelector(".bk-statuses").replaceChildren(...STAT_KEYS.map((k, j) => (sts[j] ? h("span", { class: "bk-st", style: `--sc:${B.STATUS_INFO[k].color}`, title: B.STATUS_INFO[k].name }, `${B.STATUS_INFO[k].icon} ${sts[j]}`) : null)).filter(Boolean));
    }
    // événements : éclair sur l'objet et texte flottant
    while (battle.shown < rec.events.length && rec.events[battle.shown].t <= battle.t) {
      const e = rec.events[battle.shown++];
      if (battle.speed > 4) continue;
      const panelSide = e.kind === "dmg" || e.kind === "blocked" ? e.s : e.s;
      const panel = root.querySelector(`.bk-fighter[data-side="${panelSide}"]`);
      if (!panel) continue;
      if (e.uid) {
        const attackerPanel = e.kind === "dmg" ? root.querySelector(`.bk-fighter[data-side="${e.s === "a" ? "b" : "a"}"]`) : panel;
        const el = attackerPanel?.querySelector(`.bk-item[data-uid="${e.uid}"]`);
        if (el) { el.classList.remove("is-flash"); void el.offsetWidth; el.classList.add("is-flash"); }
      }
      if (["dmg", "heal", "crit", "miss", "trigger", "info"].includes(e.kind) || e.kind === "blocked") {
        const fl = h("span", { class: `bk-float k-${e.kind}`, style: `left:${20 + Math.random() * 60}%` }, e.text);
        panel.querySelector(".bk-boardwrap").append(fl);
        setTimeout(() => fl.remove(), 900);
      }
    }
  }

  /* ---------- Fin de partie ---------- */

  function finish() {
    const r = run();
    const rw = B.runRewards(r);
    const st = sv().stats;
    st.runs += 1;
    st.bestWins = Math.max(st.bestWins, r.wins);
    st.fights += r.log.length;
    st.won += r.log.filter((l) => l.result === "win").length;
    if (rw.won) { st.victories += 1; st.byClass[r.cls] = (st.byClass[r.cls] || 0) + 1; }
    if (rw.perfect) st.perfect += 1;
    const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
    summary = { ...rw, credits, cls: r.cls, round: r.round, items: r.items.map((it) => it.id) };
    sv().run = null;
    wallet.addCredits(credits);
    if (rw.blue) wallet.addBlue(rw.blue);
    save();
  }

  function endView() {
    if (run()) finish();
    const s = summary;
    return h("div", { class: "bk-result chamfer r-" + (s.won ? "win" : "loss") },
      h("p", { class: "bk-rtitle" }, s.won ? (s.perfect ? "Victoire parfaite !" : "Victoire : 10 combats gagnés !") : "Plus de vies…"),
      h("p", {}, `${B.classById(s.cls).icon} ${B.classById(s.cls).name} · ${s.wins} victoire${s.wins > 1 ? "s" : ""} · manche ${s.round}`),
      h("p", {}, `+${fmtShort(s.credits)} crédits${s.blue ? ` · +${s.blue} pièce${s.blue > 1 ? "s" : ""} bleue${s.blue > 1 ? "s" : ""}` : ""}`),
      s.items.length ? h("p", { class: "bk-note" }, `Ton sac : ${s.items.map((id) => B.itemById(id).icon).join(" ")}`) : null,
      h("button", { class: "button button-primary", type: "button", onclick: () => { summary = null; render(); } }, "Rejouer"));
  }

  /* ---------- Rendu ---------- */

  function render() {
    if (!active) return;
    const r = run();
    let body;
    if (battle) body = h("div", {}, r ? hud() : null, battleView());
    else if (!r) body = summary ? endView() : menuView();
    else if (r.phase !== "shop") body = endView();
    else body = h("div", {}, hud(), editView(),
      h("div", { class: "bk-controls" }, h("button", { class: "button button-secondary bk-small", type: "button", onclick: () => {
        if (!window.confirm("Abandonner la partie ? Tu touches les crédits des victoires déjà obtenues.")) return;
        r.phase = "over"; render();
      } }, "Abandonner")));
    root.replaceChildren(h("div", { class: "bk-root" }, h("p", { class: `bk-toast${toast ? "" : " is-empty"}`, role: "status" }, toast), body));
    if (battle) { updateBattle(); if (!battle.done) tick(); }
  }

  return {
    activate() { active = true; render(); },
    deactivate() { active = false; cancelAnimationFrame(rafId); endDrag(); }
  };
}
