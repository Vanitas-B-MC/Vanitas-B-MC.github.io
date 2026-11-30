// js/ui-hunt-world.js — exploration du monde de « Chasse aux Titans » (vue de dessus, case par case, façon Pokémon).
//
// Le joueur marche sur des cartes reliées entre elles, entre dans les bâtiments, parle aux PNJ, ramasse des objets,
// se fait repérer par les dresseurs et rencontre des créatures sauvages dans les hautes herbes.
// Les combats eux-mêmes restent gérés par ui-hunt.js : ce module ne fait que les déclencher (via `api`).
//
// Commandes : flèches / ZQSD / WASD pour marcher, Maj (ou B maintenu) pour courir, Espace / Entrée / E pour parler,
// Échap pour le menu. Au doigt : la croix et les boutons A / B, ou toucher une case pour y aller.

import {
  TILE, WORLD, DIRS, OUTDOOR_IDS, tileAt, tileWalkable, entityVisible, edgeExit, trainerSees, facingDir,
  trainerTeam, trainerReward, seeded, centerDoorSpot, nurseSpot, validSpot, flySpots, leaderLook
} from "./hunt-world.js";
import {
  renderMapLayer, themeOf, animateWater, grassOverlay, drawChar, drawCapsule, drawSign, drawGate, drawPcGlow, drawLegend,
  makeParticles, drawParticles
} from "./hunt-world-art.js";
import { ZONES, LEADERS, LEGENDS, SPECIES, SPECIES_IDS, TYPES, ITEMS, ITEM_IDS, zoneById, healTeam, teamReady } from "./hunt.js";
import { h, prefersReducedMotion } from "./ui.js";

const VW = 17 * TILE;   // 272 px
const VH = 11 * TILE;   // 176 px
const WALK_MS = 150;
const RUN_MS = 85;
const ENCOUNTER_RATE = 0.1;
const KEY_DIRS = {
  arrowup: "up", arrowdown: "down", arrowleft: "left", arrowright: "right",
  z: "up", w: "up", s: "down", q: "left", a: "left", d: "right"
};
const ACTION_KEYS = new Set([" ", "enter", "e"]);

export function createWorld(api) {
  /* ---------- DOM ---------- */
  const canvas = h("canvas", { class: "tw-canvas", width: String(VW), height: String(VH), "aria-label": "Carte de la région : utilise les flèches pour te déplacer" });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const banner = h("div", { class: "tw-banner", hidden: true });
  const dlgText = h("p", { class: "tw-text" });
  const dlgChoices = h("div", { class: "tw-choices" });
  const dialogEl = h("div", { class: "tw-dialog", hidden: true, onclick: (e) => { if (!e.target.closest("button")) advance(); } }, dlgText, h("span", { class: "tw-more", "aria-hidden": "true" }, "▼"), dlgChoices);
  const menuEl = h("div", { class: "tw-menu chamfer", hidden: true });
  const flash = h("div", { class: "tw-flash" });
  const hud = h("div", { class: "tw-hud" });
  const screen = h("div", { class: "tw-screen" }, canvas, hud, banner, dialogEl, menuEl, flash);

  const padBtn = (label, dir, cls = "") => h("button", { class: `tw-pad-btn ${cls}`, type: "button", "aria-label": label, "data-dir": dir }, { up: "▲", down: "▼", left: "◀", right: "▶" }[dir]);
  const pad = h("div", { class: "tw-pad" },
    h("div", { class: "tw-dpad" }, padBtn("Haut", "up", "is-up"), padBtn("Gauche", "left", "is-left"), padBtn("Droite", "right", "is-right"), padBtn("Bas", "down", "is-down")),
    h("div", { class: "tw-ab" },
      h("button", { class: "tw-pad-btn is-menu", type: "button", "data-btn": "menu" }, "Menu"),
      h("button", { class: "tw-pad-btn is-b", type: "button", "data-btn": "b", "aria-label": "B : courir / retour" }, "B"),
      h("button", { class: "tw-pad-btn is-a", type: "button", "data-btn": "a", "aria-label": "A : parler / valider" }, "A")));
  const fsBtn = h("button", { class: "button button-secondary tt-small tw-fs", type: "button", onclick: toggleFullscreen }, "Plein écran");
  const help = h("p", { class: "hint tw-help" }, "Flèches / ZQSD : marcher · Maj : courir · Espace / E : parler · Échap : menu · ou touche une case pour y aller.");
  const el = h("div", { class: "tw" }, screen, pad, h("div", { class: "tw-bar" }, help, fsBtn));
  // Lecture seule, pratique pour déboguer depuis la console : document.querySelector(".tw").state()
  el.state = () => ({ map: map?.id, x: P.x, y: P.y, d: P.d, mode, moving: !!P.move });

  /* ---------- État ---------- */
  let map = null;
  let layer = null;
  let ents = [];                 // { def, x, y, d, ox, oy, bubble }
  let parts = [];
  const P = { x: 0, y: 0, d: "down", fx: 0, fy: 0, frame: 0, step: 0, move: null };
  let mode = "walk";             // walk | dialog | menu | script | busy
  let held = [];
  let run = false;
  let turnHold = 0;
  let pathQ = null;
  let queue = [];
  let typing = null;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let saveTimer = 0;
  let pendingInteract = null;

  const hunt = () => api.hunt();
  const fast = () => api.fast() || prefersReducedMotion();

  /* =========================================================
     CHARGEMENT D'UNE CARTE
  ========================================================= */

  function load(spot, { announce = true } = {}) {
    map = WORLD[spot.m];
    layer = renderMapLayer(map);
    P.x = spot.x; P.y = spot.y; P.d = spot.d || "down"; P.move = null; P.fx = P.x * TILE; P.fy = P.y * TILE;
    ents = map.ents.map((def) => ({ def, x: def.x, y: def.y, d: def.d || "down", ox: 0, oy: 0, bubble: 0, next: 2000 + Math.random() * 3000 }));
    parts = makeParticles(map.interior ? null : themeOf(map).fx, VW, VH);
    pathQ = null;
    const hd = hunt();
    if (!map.interior && !hd.vis.includes(map.id)) hd.vis.push(map.id);
    if (map.kind === "center" && map.home) hd.ctr = map.home;
    storePos();
    api.save();
    if (announce) showBanner(map.name || "");
    updateHud();
  }

  function storePos() { hunt().w = { m: map.id, x: P.x, y: P.y, d: P.d }; }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { storePos(); api.save(); }, 1200); }

  function showBanner(text) {
    banner.textContent = text;
    banner.hidden = false;
    banner.classList.remove("is-on");
    void banner.offsetWidth;
    banner.classList.add("is-on");
    clearTimeout(showBanner.t);
    showBanner.t = setTimeout(() => { banner.hidden = true; }, 2400);
  }

  function updateHud() {
    const hd = hunt();
    const zone = map?.zone ? zoneById(map.zone) : null;
    hud.replaceChildren(...[
      h("span", {}, map?.name || ""),
      zone ? h("span", { class: "tt-muted" }, ` · créatures niv. ${zone.lv[0]}–${zone.lv[1]}`) : null,
      h("span", { class: "tw-hud-team" }, hd.team.map((m) => h("span", { class: `tt-dot${m.hp <= 0 ? " is-ko" : m.hp < api.maxHp(m) || m.st ? " is-hurt" : ""}` })))].filter(Boolean));
  }

  /* =========================================================
     COLLISIONS (positions « vivantes » : un dresseur qui s'est approché a bougé)
  ========================================================= */

  const shown = (e) => entityVisible(hunt(), e.def);
  const entAt = (x, y) => ents.find((e) => e.x === x && e.y === y && shown(e)) || null;
  const free = (x, y, dir) => tileWalkable(map, x, y, dir) && !entAt(x, y);

  /* =========================================================
     BOUCLE
  ========================================================= */

  function frame(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(50, now - (last || now));
    last = now;
    time += dt;
    update(dt);
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } }

  function currentDir() {
    if (held.length) return held[held.length - 1];
    if (pathQ?.length) return pathQ[0];
    return null;
  }

  function update(dt) {
    // PNJ qui regardent autour d'eux
    for (const e of ents) {
      if (e.bubble > 0) e.bubble -= dt;
      if (!e.def.turn || mode !== "walk") continue;
      e.next -= dt;
      if (e.next <= 0) { e.next = 2000 + Math.random() * 3500; e.d = ["up", "down", "left", "right"][Math.floor(Math.random() * 4)]; }
    }

    if (P.move) {
      const m = P.move;
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      P.fx = (m.fx + (m.tx - m.fx) * k) * TILE;
      P.fy = (m.fy + (m.ty - m.fy) * k) * TILE;
      if (k >= 1) { P.move = null; P.x = m.tx; P.y = m.ty; P.fx = P.x * TILE; P.fy = P.y * TILE; arrive(); }
      return;
    }
    if (mode !== "walk") return;
    const dir = currentDir();
    if (!dir) { turnHold = 0; return; }
    const fromPath = !held.length && pathQ?.length;
    if (!fromPath && dir !== P.d && turnHold <= 0 && held.length) {
      P.d = dir;
      turnHold = 90;
      return;
    }
    if (turnHold > 0 && !fromPath) { turnHold -= dt; if (turnHold > 0) return; }
    if (fromPath) pathQ.shift();
    tryMove(dir, fromPath);
  }

  function tryMove(dir, fromPath = false) {
    P.d = dir;
    const [dx, dy] = DIRS[dir];
    const nx = P.x + dx;
    const ny = P.y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) {
      const out = edgeExit(map, P.x, P.y, dir);
      if (out) { transition(() => load({ m: out.map, x: out.x, y: out.y, d: dir })); }
      return;
    }
    if (!free(nx, ny, dir)) {
      if (fromPath) {
        pathQ = null;
        if (pendingInteract && pendingInteract.x === nx && pendingInteract.y === ny) { pendingInteract = null; interact(); }
      }
      return;
    }
    P.step += 1;
    P.move = { fx: P.x, fy: P.y, tx: nx, ty: ny, t: 0, dur: run && tileAt(map, nx, ny) !== "L" ? RUN_MS : WALK_MS };
  }

  function arrive() {
    const t = tileAt(map, P.x, P.y);
    if (t === "D") {
      const b = map.buildings.find((bb) => bb.door[0] === P.x && bb.door[1] === P.y);
      const room = b && WORLD[b.to];
      if (room) { pathQ = null; transition(() => load({ m: room.id, x: room.entry[0], y: room.entry[1], d: "up" })); }
      return;
    }
    if (t === "m" && map.interior) {
      const o = map.outside;
      pathQ = null;
      transition(() => load({ m: o.map, x: o.x, y: o.y, d: "down" }));
      return;
    }
    saveSoon();
    if (spotted()) return;
    if (t === '"' && map.zone && teamReady(hunt()) && Math.random() < ENCOUNTER_RATE) {
      pathQ = null;
      held = [];
      storePos();
      mode = "busy";
      battleFlash(() => { mode = "walk"; api.onWild(map.zone); });
      return;
    }
    if (pathQ && !pathQ.length) {
      pathQ = null;
      if (pendingInteract) { const tgt = pendingInteract; pendingInteract = null; P.d = facingDir(P.x, P.y, tgt.x, tgt.y); interact(); }
    }
  }

  /* =========================================================
     DRESSEURS : repérage, approche, combat
  ========================================================= */

  function spotted() {
    if (!teamReady(hunt())) return false;
    for (const e of ents) {
      if (e.def.k !== "trainer" || !shown(e) || e.x !== e.def.x || e.y !== e.def.y) continue;
      const dist = trainerSees(map, hunt(), e.def, P.x, P.y);
      if (!dist) continue;
      approach(e, dist);
      return true;
    }
    return false;
  }

  function approach(e, dist) {
    mode = "script";
    held = [];
    pathQ = null;
    e.bubble = 700;
    const [dx, dy] = DIRS[e.d];
    let steps = dist - 1;
    setTimeout(function walk() {
      if (steps <= 0) {
        P.d = facingDir(P.x, P.y, e.x, e.y);
        say([`${e.def.cls} ${e.def.name} : ${e.def.say}`], () => fightTrainer(e));
        return;
      }
      let t = 0;
      const dur = 170;
      const tick = () => {
        t += 16;
        const k = Math.min(1, t / dur);
        e.ox = dx * k * TILE; e.oy = dy * k * TILE;
        if (k < 1) setTimeout(tick, 16);
        else { e.x += dx; e.y += dy; e.ox = 0; e.oy = 0; steps -= 1; walk(); }
      };
      tick();
    }, fast() ? 350 : 700);
  }

  function fightTrainer(e, rematch = false) {
    const def = e.def;
    const rng = rematch ? seeded(`${def.id}-${Date.now()}`) : seeded(def.id);
    const team = trainerTeam(map, def, rng);
    if (rematch) for (const m of team) { m.lv = Math.min(70, m.lv + 2); }
    const reward = Math.round(trainerReward(team) * (rematch ? 0.6 : 1));
    storePos();
    mode = "busy";
    battleFlash(() => {
      mode = "walk";
      api.onTrainer({ team, trainer: { name: `${def.cls} ${def.name}`, title: "", skill: def.gym !== undefined ? 2 : 1, potions: def.gym !== undefined ? 1 : 0, reward }, entId: def.id, zone: map.zone || ZONES[def.gym]?.id });
    });
  }

  /* =========================================================
     INTERACTIONS
  ========================================================= */

  function facing() {
    const [dx, dy] = DIRS[P.d];
    let tx = P.x + dx;
    let ty = P.y + dy;
    let e = entAt(tx, ty);
    if (!e && ["c", "k"].includes(tileAt(map, tx, ty))) { tx += dx; ty += dy; e = entAt(tx, ty); }
    return e;
  }

  function faceToPlayer(e) { e.d = facingDir(e.x, e.y, P.x, P.y); }

  function interact() {
    if (mode !== "walk" || P.move) return;
    const e = facing();
    if (!e) {
      const [dx, dy] = DIRS[P.d];
      const t = tileAt(map, P.x + dx, P.y + dy);
      if (t === "~") say([map.theme === "fonderie" ? "De la lave en fusion… mieux vaut ne pas s'approcher." : "L'eau scintille sous les néons."]);
      else if (t === "x" && map.interior) say(["Des écrans pleins de données que tu ne comprends pas."]);
      else if (t === "S") say([`Une statue. Il est gravé : « ${map.name} ».`]);
      return;
    }
    const d = e.def;
    const hd = hunt();
    if (["npc", "trainer", "nurse", "clerk", "prof", "mom", "council", "leader"].includes(d.k)) faceToPlayer(e);
    switch (d.k) {
      case "sign": say(d.say); break;
      case "gate": say(d.say); break;
      case "npc": {
        const gift = d.gift && !hd.got.includes(d.gift.id) ? d.gift : null;
        say(d.say, gift ? () => { give(gift.item, gift.n, gift.id, gift.say); } : null);
        break;
      }
      case "mom":
        say(d.say, () => { healTeam(hd); api.save(); updateHud(); say(["Tes créatures sont en pleine forme !"]); });
        break;
      case "item": give(d.item, d.n, d.id); break;
      case "trainer":
        if (!hd.beat.includes(d.id)) { say([`${d.cls} ${d.name} : ${d.say}`], () => fightTrainer(e)); break; }
        ask(`${d.cls} ${d.name} : ${d.lose} …Une revanche ?`, [["Oui", () => fightTrainer(e, true)], ["Non", null]]);
        break;
      case "nurse":
        ask("Bienvenue au Centre de soin ! Veux-tu que je soigne tes créatures ?", [["Oui", () => nurseHeal(d)], ["Non", () => say(["À bientôt !"])]]);
        break;
      case "clerk":
        say(["Bienvenue ! Que puis-je pour toi ?"], () => api.onShop());
        break;
      case "pc": say(["Tu allumes le PC… Accès au box de stockage."], () => api.onTab("team")); break;
      case "prof": {
        const n = hd.dex.caught.length;
        if (!hd.team.length && !hd.box.length) say(["Prof. Ada : Ah, te voilà ! Les machines de la ville ont pris vie, et il faut des chasseurs pour les étudier.", "Choisis l'une des trois capsules sur la table. Approche-toi et appuie sur A."]);
        else say([`Prof. Ada : Ton Titadex compte ${n} créature${n > 1 ? "s" : ""} capturée${n > 1 ? "s" : ""} sur ${SPECIES_IDS.length}.`, n < 10 ? "Continue, chaque zone abrite des espèces différentes !" : n < 30 ? "Beau travail ! Les zones lointaines cachent des créatures rares." : "Incroyable… Tu deviens une vraie légende."]);
        break;
      }
      case "starter": {
        const sp = SPECIES[d.species];
        ask(`C'est ${sp.name}, de type ${sp.types.map((t) => TYPES[t].name).join("/")}. ${sp.desc} Tu le choisis ?`, [["Oui", () => {
          const mon = api.onStarter(d.species);
          if (!mon) return;
          updateHud();
          say([`${sp.name} rejoint ton équipe !`, "Prof. Ada : Parfait ! Va vers l'est, aux Ruelles Néon. Marche dans les hautes herbes pour trouver d'autres créatures.", "Et n'oublie pas : les Centres de soin (toit rose) soignent ton équipe gratuitement."]);
        }], ["Non", null]]);
        break;
      }
      case "leader": {
        const L = LEADERS[d.leader];
        const beaten = d.leader < hd.badges;
        if (d.leader > hd.badges) { say([`${L.name} : Reviens quand tu auras battu les Gardiens précédents.`]); break; }
        say([`${L.title} ${L.name} : « ${L.quote} »`], () => ask(beaten ? `Tu as déjà le ${L.badge}. Une revanche (équipe renforcée) ?` : `Défier ${L.name} pour le ${L.badge} ?`, [["Combattre", () => { storePos(); mode = "busy"; battleFlash(() => { mode = "walk"; api.onLeader(d.leader); }); }], ["Plus tard", null]]));
        break;
      }
      case "council":
        if (hd.badges < LEADERS.length) { say(["Garde : Seuls les porteurs des 8 badges peuvent entrer."]); break; }
        ask(hd.champion ? "Garde : Champion, voulez-vous remettre votre titre en jeu face au Conseil ?" : "Garde : Le Conseil, ce sont 5 combats d'affilée sans Centre de soin. Prêt ?", [["Entrer", () => { storePos(); mode = "busy"; battleFlash(() => { mode = "walk"; api.onCouncil(); }); }], ["Pas encore", null]]);
        break;
      case "legend": {
        const def = LEGENDS.find((l) => l.id === d.id);
        const sp = SPECIES[d.id];
        ask(`${sp.name} te fixe sans bouger. L'air vibre autour de lui… L'affronter ?`, [["Oui", () => { storePos(); mode = "busy"; battleFlash(() => { mode = "walk"; api.onLegend(def); }, true); }], ["Non", null]]);
        break;
      }
      default: break;
    }
  }

  function give(item, n, gotId, intro) {
    const hd = hunt();
    hd.bag[item] = (hd.bag[item] || 0) + n;
    if (gotId && !hd.got.includes(gotId)) hd.got.push(gotId);
    api.save();
    say([...(intro ? [intro] : []), `Tu obtiens : ${ITEMS[item].name}${n > 1 ? ` ×${n}` : ""} !`]);
  }

  function nurseHeal(d) {
    const hd = hunt();
    mode = "script";
    setTimeout(() => {
      healTeam(hd);
      if (map.kind === "center" && map.home) hd.ctr = map.home;
      if (map.kind === "ligue") hd.ctr = "plateau";
      api.save();
      updateHud();
      say(["… … Ding ding !", "Tes créatures sont en pleine forme. À bientôt !"]);
    }, fast() ? 300 : 900);
  }

  /* =========================================================
     DIALOGUES
  ========================================================= */

  function say(pages, done = null) {
    queue.push(...pages.map((text, i) => ({ text, done: i === pages.length - 1 ? done : null })));
    if (mode !== "dialog") { mode = "dialog"; showPage(); }
  }

  function ask(text, choices) {
    queue.push({ text, choices });
    if (mode !== "dialog") { mode = "dialog"; showPage(); }
  }

  function showPage() {
    const page = queue[0];
    if (!page) { closeDialog(); return; }
    dialogEl.hidden = false;
    dlgChoices.replaceChildren();
    dialogEl.classList.toggle("has-choices", !!page.choices);
    const full = page.text;
    let i = 0;
    clearInterval(typing);
    dlgText.textContent = "";
    const finish = () => {
      clearInterval(typing);
      typing = null;
      dlgText.textContent = full;
      if (page.choices) {
        dlgChoices.replaceChildren(...page.choices.map(([label, fn], k) => h("button", { class: `button ${k ? "button-secondary" : "button-primary"} tt-small`, type: "button", onclick: (ev) => { ev.stopPropagation(); choose(fn); } }, label)));
        dlgChoices.querySelector("button")?.focus({ preventScroll: true });
      }
    };
    if (fast()) { finish(); return; }
    typing = setInterval(() => { i += 2; dlgText.textContent = full.slice(0, i); if (i >= full.length) finish(); }, 16);
    page.finish = finish;
  }

  function advance() {
    if (mode !== "dialog") return;
    const page = queue[0];
    if (!page) { closeDialog(); return; }
    if (typing) { page.finish?.(); return; }
    if (page.choices) return;
    queue.shift();
    if (queue.length) { showPage(); return; }
    closeDialog();
    page.done?.();
  }

  function choose(fn) {
    queue.shift();
    if (queue.length) showPage();
    else closeDialog();
    fn?.();
  }

  function closeDialog() {
    clearInterval(typing);
    typing = null;
    dialogEl.hidden = true;
    if (mode === "dialog") mode = "walk";
    canvas.focus({ preventScroll: true });
  }

  /* =========================================================
     TRANSITIONS
  ========================================================= */

  function transition(fn) {
    mode = "busy";
    flash.className = "tw-flash is-fade";
    setTimeout(() => {
      fn();
      flash.className = "tw-flash is-fade is-out";
      setTimeout(() => { flash.className = "tw-flash"; if (mode === "busy") mode = "walk"; }, 180);
    }, fast() ? 80 : 180);
  }

  function battleFlash(fn, legend = false) {
    flash.className = `tw-flash is-battle${legend ? " is-legend" : ""}`;
    setTimeout(() => { flash.className = "tw-flash"; fn(); }, fast() ? 250 : 650);
  }

  /* =========================================================
     MENU
  ========================================================= */

  function openMenu(page = "main") {
    if (mode !== "walk" && mode !== "menu") return;
    mode = "menu";
    held = [];
    pathQ = null;
    menuEl.hidden = false;
    const hd = hunt();
    let body;
    if (page === "bag") {
      const ids = ITEM_IDS.filter((id) => (hd.bag[id] || 0) > 0);
      body = [h("p", { class: "tw-menu-title" }, "Sac"),
        ids.length ? h("ul", { class: "tw-bag" }, ids.map((id) => h("li", { title: ITEMS[id].desc }, h("span", {}, ITEMS[id].name), h("strong", {}, `×${hd.bag[id]}`)))) : h("p", { class: "hint" }, "Ton sac est vide."),
        menuBtn("Retour", () => openMenu("main"))];
    } else if (page === "map") {
      body = [h("p", { class: "tw-menu-title" }, "Carte de la région"), regionMap(), h("p", { class: "hint" }, "Taxi volant : touche une zone déjà visitée qui a un Centre de soin."), menuBtn("Retour", () => openMenu("main"))];
    } else {
      body = [
        h("p", { class: "tw-menu-title" }, "Menu"),
        menuBtn(`Équipe (${hd.team.length})`, () => { closeMenu(); api.onTab("team"); }),
        menuBtn(`Titadex (${hd.dex.caught.length})`, () => { closeMenu(); api.onTab("dex"); }),
        menuBtn("Sac", () => openMenu("bag")),
        menuBtn("Carte & taxi volant", () => openMenu("map")),
        menuBtn(`Texte rapide : ${hd.fast ? "oui" : "non"}`, () => { hd.fast = !hd.fast; api.save(); openMenu("main"); }),
        menuBtn("Fermer", closeMenu)
      ];
    }
    menuEl.replaceChildren(...body);
    menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  const menuBtn = (label, fn) => h("button", { class: "tw-menu-btn", type: "button", onclick: fn }, label);
  function closeMenu() { menuEl.hidden = true; if (mode === "menu") mode = "walk"; canvas.focus({ preventScroll: true }); }

  function regionMap() {
    const hd = hunt();
    const fly = flySpots(hd);
    const here = map.interior ? map.outside?.map : map.id;
    const cells = [];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const id = OUTDOOR_IDS.find((m) => WORLD[m].grid[0] === col && WORLD[m].grid[1] === row);
      if (!id) { cells.push(h("span", { class: "tw-region-cell is-empty" })); continue; }
      const m = WORLD[id];
      const seen = hd.vis.includes(id);
      const canFly = fly.includes(id) && id !== here;
      const links = Object.keys(m.exits).map((e) => `link-${e}`).join(" ");
      cells.push(h("button", {
        class: `tw-region-cell ${links}${seen ? " is-seen" : ""}${id === here ? " is-here" : ""}`, type: "button", disabled: !canFly,
        title: seen ? m.name : "???", style: `--rc:${themeOf(m).accent}`,
        onclick: () => { closeMenu(); const spot = centerDoorSpot(id); if (spot) transition(() => load(spot)); }
      }, seen ? m.name : "???"));
    }
    return h("div", { class: "tw-region" }, cells);
  }

  /* =========================================================
     DESSIN
  ========================================================= */

  function camera() {
    const cx = P.fx + 8 - VW / 2;
    const cy = P.fy + 8 - VH / 2;
    const mw = map.w * TILE;
    const mh = map.h * TILE;
    return [
      mw <= VW ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, cx)),
      mh <= VH ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, cy))
    ].map(Math.round);
  }

  function lookOf(def) {
    if (def.k === "leader") { const L = LEADERS[def.leader]; return leaderLook(L.type, TYPES[L.type].color); }
    if (def.look === "gym") { const L = LEADERS[def.gym]; return ["#d9a77a", "#2a2a3a", TYPES[L.type].color, "#24243a", "#ffffff"]; }
    return def.look;
  }

  function draw(dt) {
    const th = themeOf(map);
    const [camX, camY] = camera();
    ctx.fillStyle = "#05030a";
    ctx.fillRect(0, 0, VW, VH);
    ctx.drawImage(layer, -camX, -camY);
    animateWater(ctx, map, camX, camY, VW, VH, time);

    const walking = !!P.move;
    const pFrame = walking ? (P.move.t / P.move.dur < 0.5 ? P.step % 2 : 0) : 0;
    const items = ents.filter(shown).map((e) => ({ y: e.y * TILE + e.oy, e }));
    items.push({ y: P.fy, player: true });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.player) {
        const x = P.fx - camX;
        const y = P.fy - camY;
        drawChar(ctx, "player", P.d, pFrame, x, y, { bob: walking && pFrame ? 1 : 0 });
        const t = tileAt(map, walking ? P.move.tx : P.x, walking ? P.move.ty : P.y);
        if (t === '"' && (!walking || P.move.t / P.move.dur > 0.4)) grassOverlay(ctx, th, x, y, Math.floor(time / 300));
        continue;
      }
      const e = it.e;
      const d = e.def;
      const x = e.x * TILE + e.ox - camX;
      const y = e.y * TILE + e.oy - camY;
      if (x < -32 || y < -32 || x > VW + 16 || y > VH + 32) continue;
      switch (d.k) {
        case "item": drawCapsule(ctx, x, y, time); break;
        case "starter": drawCapsule(ctx, x, y - 4, time, TYPES[SPECIES[d.species].types[0]].color); break;
        case "sign": drawSign(ctx, x, y); break;
        case "gate": drawGate(ctx, x, y, time, d.edge); break;
        case "pc": drawPcGlow(ctx, x, y, time); break;
        case "legend": drawLegend(ctx, d.id, x, y, time); break;
        default: drawChar(ctx, lookOf(d), e.d, (e.ox || e.oy) ? Math.floor(time / 120) % 2 : 0, x, y);
      }
      if (e.bubble > 0) {
        ctx.fillStyle = "#0a0a12"; ctx.fillRect(x + 4, y - 17, 9, 11);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 5, y - 16, 7, 9);
        ctx.fillStyle = "#ff2a6d"; ctx.fillRect(x + 8, y - 15, 2, 4); ctx.fillRect(x + 8, y - 10, 2, 2);
      }
    }
    if (parts.length) drawParticles(ctx, themeOf(map).fx, parts, VW, VH, dt, time);
    if (!map.interior && map.theme === "coeur") { ctx.fillStyle = "rgba(40,0,60,.18)"; ctx.fillRect(0, 0, VW, VH); }
  }

  /* =========================================================
     ENTRÉES
  ========================================================= */

  // On ignore le clavier quand on écrit dans un champ (mais une case à cocher ne bloque pas les déplacements).
  const typingIn = (t) => t instanceof Element && !!t.closest('textarea, select, [contenteditable], input:not([type="checkbox"]):not([type="radio"]):not([type="button"])');

  function onKeyDown(e) {
    if (!visible || !api.isActive() || e.ctrlKey || e.metaKey || e.altKey || typingIn(e.target)) return;
    const key = e.key.toLowerCase();
    if (key === "shift") { run = true; return; }
    if (mode === "dialog") {
      const onBtn = e.target instanceof Element && e.target.closest(".tw-choices button");
      if (ACTION_KEYS.has(key) && !onBtn) { e.preventDefault(); advance(); }
      else if (key === "escape" || key === "x") { e.preventDefault(); const page = queue[0]; if (page?.choices) choose(page.choices[page.choices.length - 1][1]); else advance(); }
      else if (KEY_DIRS[key] && dlgChoices.children.length) {
        e.preventDefault();
        const btns = [...dlgChoices.children];
        const i = btns.indexOf(document.activeElement);
        btns[(i + (["up", "left"].includes(KEY_DIRS[key]) ? -1 : 1) + btns.length) % btns.length].focus();
      }
      return;
    }
    if (mode === "menu") {
      if (key === "escape" || key === "x") { e.preventDefault(); closeMenu(); return; }
      if (KEY_DIRS[key]) {
        e.preventDefault();
        const btns = [...menuEl.querySelectorAll("button:not([disabled])")];
        const i = btns.indexOf(document.activeElement);
        const step = ["up", "left"].includes(KEY_DIRS[key]) ? -1 : 1;
        btns[(i + step + btns.length) % btns.length]?.focus();
      }
      return;
    }
    if (KEY_DIRS[key]) {
      e.preventDefault();
      const d = KEY_DIRS[key];
      pathQ = null;
      if (!held.includes(d)) held.push(d);
      return;
    }
    if (mode !== "walk") return;
    if (ACTION_KEYS.has(key)) {
      if (e.target instanceof Element && e.target.closest("button, a") && !e.target.closest(".tw-screen")) return;
      e.preventDefault();
      interact();
    } else if (key === "escape") { e.preventDefault(); openMenu(); }
  }

  function onKeyUp(e) {
    const key = e.key.toLowerCase();
    if (key === "shift") run = false;
    const d = KEY_DIRS[key];
    if (d) held = held.filter((x) => x !== d);
  }

  // Toucher / cliquer une case : on y va (et on parle à ce qui s'y trouve).
  function onCanvasClick(ev) {
    if (mode === "dialog") { advance(); return; }
    if (mode !== "walk") return;
    const r = canvas.getBoundingClientRect();
    const [camX, camY] = camera();
    const tx = Math.floor(((ev.clientX - r.left) / r.width * VW + camX) / TILE);
    const ty = Math.floor(((ev.clientY - r.top) / r.height * VH + camY) / TILE);
    if (tx === P.x && ty === P.y) return;
    let target = entAt(tx, ty);
    let goal = [tx, ty];
    if (target || !tileWalkable(map, tx, ty, "up")) {
      if (!target && ["c", "k"].includes(tileAt(map, tx, ty))) target = null;
      const adj = Object.values(DIRS).map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => free(x, y, "down") || (x === P.x && y === P.y));
      if (!adj.length) return;
      pendingInteract = target ? { x: tx, y: ty } : null;
      if (adj.some(([x, y]) => x === P.x && y === P.y)) { if (target) { P.d = facingDir(P.x, P.y, tx, ty); pendingInteract = null; interact(); } return; }
      const route = findPath(adj);
      if (route) pathQ = route;
      return;
    }
    pendingInteract = null;
    const route = findPath([goal]);
    if (route) pathQ = route;
  }

  function findPath(goals) {
    const key = (x, y) => `${x},${y}`;
    const goalSet = new Set(goals.map(([x, y]) => key(x, y)));
    const prev = new Map([[key(P.x, P.y), null]]);
    const q = [[P.x, P.y]];
    while (q.length) {
      const [x, y] = q.shift();
      if (goalSet.has(key(x, y))) {
        const out = [];
        let k = key(x, y);
        while (prev.get(k)) { const [d, pk] = prev.get(k); out.unshift(d); k = pk; }
        return out;
      }
      for (const [d, [dx, dy]] of Object.entries(DIRS)) {
        const nx = x + dx, ny = y + dy;
        const k = key(nx, ny);
        if (prev.has(k) || !free(nx, ny, d)) continue;
        const t = tileAt(map, nx, ny);
        if ((t === "D" || t === "m") && !goalSet.has(k)) continue;
        prev.set(k, [d, key(x, y)]);
        q.push([nx, ny]);
      }
      if (prev.size > 900) break;
    }
    return null;
  }

  canvas.tabIndex = 0;
  canvas.addEventListener("click", onCanvasClick);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => { held = []; run = false; });

  // Croix et boutons tactiles (maintenir pour avancer en continu).
  for (const btn of pad.querySelectorAll("[data-dir]")) {
    const d = btn.dataset.dir;
    const down = (e) => { e.preventDefault(); if (mode === "menu" || mode === "dialog") { onKeyDown({ key: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[d], target: btn, preventDefault() {} }); return; } pathQ = null; if (!held.includes(d)) held.push(d); };
    const up = () => { held = held.filter((x) => x !== d); };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  const aBtn = pad.querySelector('[data-btn="a"]');
  const bBtn = pad.querySelector('[data-btn="b"]');
  aBtn.addEventListener("click", () => {
    if (mode === "dialog") { const f = dlgChoices.querySelector("button:focus") || null; if (f) f.click(); else advance(); }
    else if (mode === "menu") document.activeElement?.closest(".tw-menu") && document.activeElement.click();
    else interact();
  });
  bBtn.addEventListener("pointerdown", () => { run = true; });
  bBtn.addEventListener("pointerup", () => { run = false; });
  bBtn.addEventListener("pointerleave", () => { run = false; });
  bBtn.addEventListener("click", () => {
    if (mode === "dialog") { const page = queue[0]; if (page?.choices) choose(page.choices[page.choices.length - 1][1]); else advance(); }
    else if (mode === "menu") closeMenu();
  });
  pad.querySelector('[data-btn="menu"]').addEventListener("click", () => (mode === "menu" ? closeMenu() : openMenu()));

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el.requestFullscreen?.().catch(() => {});
  }
  document.addEventListener("fullscreenchange", () => { el.classList.toggle("is-fullscreen", document.fullscreenElement === el); fsBtn.textContent = document.fullscreenElement === el ? "Quitter le plein écran" : "Plein écran"; });

  /* =========================================================
     API
  ========================================================= */

  return {
    el,
    show() {
      const hd = hunt();
      if (!map) load(validSpot(hd, hd.w));
      else if (!WORLD[map.id]) load(validSpot(hd, null));
      updateHud();
      visible = true;
      startLoop();
      requestAnimationFrame(() => canvas.focus({ preventScroll: true }));
    },
    hide() { visible = false; held = []; run = false; if (raf) cancelAnimationFrame(raf); raf = 0; storePos(); },
    // Après un combat : dresseur battu, défaite (réveil au Centre), Titan capturé…
    afterBattle({ kind, result, entId, leader }) {
      const hd = hunt();
      mode = "walk";
      held = [];
      if (result === "lose") {
        const spot = nurseSpot(hd.ctr);
        load(spot, { announce: false });
        say([spot.m === "ville:maison" ? "Tu rentres en courant à la maison…" : "Tu cours jusqu'au Centre de soin…", spot.m === "ville:maison" ? "Maman : Tout va bien, tes créatures se reposent. Courage !" : "Infirmière : Tes créatures ont été soignées. Ne baisse pas les bras !"]);
        return;
      }
      if (!map) load(validSpot(hd, hd.w));
      if (kind === "trainer" && entId) {
        const e = ents.find((x) => x.def.id === entId);
        const first = !hd.beat.includes(entId);
        if (result === "win" && first) hd.beat.push(entId);
        api.save();
        if (e && result === "win") say([`${e.def.cls} ${e.def.name} : ${e.def.lose}`]);
      } else if (kind === "leader" && result === "win") {
        const L = LEADERS[leader];
        say([`${L.name} : Bien joué. Tu mérites ce badge, et la suite de la route.`]);
      }
      updateHud();
    },
    refresh() { updateHud(); },
    get exploring() { return visible; }
  };
}
