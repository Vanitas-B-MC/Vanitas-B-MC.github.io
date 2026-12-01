// js/ui-ranch.js — interface de « Vallée Néon » (la logique est dans ranch.js, les dessins dans ranch-art.js).
//
// Vue du dessus qui suit le fermier. Clavier : flèches / ZQSD (ou WASD) pour marcher, Espace ou E pour agir sur la case
// devant soi (maintenir pour charger la houe et l'arrosoir améliorés), 1 à 0 pour choisir un objet, R pour manger.
// Souris / doigt : toucher une case voisine agit dessus ; toucher plus loin y fait marcher le fermier.
// Le temps s'arrête pendant les menus (boutique, expédition…) et quand on quitte le jeu.

import * as R from "./ranch.js";
import * as V from "./ranch-village.js";
import { drawGroundLayer, drawWaterFx, drawSoil, drawCrop, drawObject, drawBuilding, drawFarmer, drawAnimal, iconCanvas, drawPerson, drawTownGroundLayer, drawTownBuilding, drawTownDecor, drawFestivalDeco } from "./ranch-art.js";
import * as Tn from "./ranch-town.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";

const { TILE, MAP_W, MAP_H } = R;
const SPEED = 4.6;               // cases par seconde
const ACT_REPEAT = 290;          // ms entre deux coups quand on maintient l'action
const CHARGE_STEP = 420;         // ms par niveau de charge
const SAVE_EVERY = 4000;

function stat(label, valueEl) { return h("div", {}, h("dt", {}, label), h("dd", {}, valueEl)); }

export function createRanchUI(root, wallet) {
  const S = () => wallet.data.ranch;
  let active = false;
  let rafId = 0;
  let lastFrame = 0;
  let sel = 0;
  let tab = "bag";
  let modal = null;
  let modalData = null;
  let shopTab = "seeds";
  let moveFrom = -1;               // slot à déplacer (mode « Déplacer »)
  const keys = new Set();
  let path = null;
  let charge = null;               // { start, x, y }
  let actionHeld = false;
  let actTarget = null;            // case fixée par un clic
  let nextAct = 0;
  let swing = 0;
  let walk = 0;
  let mouseTile = null;
  const npcs = {};                 // village : id → { x, y, path, hidden, goHide, spot, face, walk }
  let npcSnap = true;              // replacer tout le monde à sa place (entrée au village, nouveau jour)
  let useMouse = false;
  let floaters = [];
  let particles = [];
  let drops = [];
  const animalPos = [];
  let dirty = true;
  let needSave = false;
  let lastSave = 0;
  let lastHud = 0;
  let lastLate = 0;
  let zoom = 2;
  let cam = { x: 0, y: 0 };
  let viewW = 320, viewH = 200;
  const iconCache = new Map();

  /* ================= Squelette ================= */

  const board = h("canvas", { class: "rv-canvas", "aria-label": "La ferme, vue du dessus", tabindex: "0" });
  const ctx = board.getContext("2d");
  const toast = h("p", { class: "game-toast rv-toast", "aria-live": "polite" });
  const modalEl = h("div", { class: "rv-modal", hidden: true, role: "dialog", "aria-modal": "false" });
  const stage = h("div", { class: "game-stage rv-stage" }, board, toast, modalEl);

  const dateEl = h("strong", {});
  const clockEl = h("strong", {});
  const weatherEl = h("strong", {});
  const goldEl = h("strong", { class: "rv-gold" });
  const waterEl = h("strong", {});
  const energyFill = h("span", { class: "sv-bar-fill rv-energy" });
  const energyText = h("span", { class: "sv-bar-text" });
  const hotbar = h("div", { class: "rv-hotbar", role: "toolbar", "aria-label": "Barre d'objets" });
  const slotEls = Array.from({ length: 12 }, (_, i) => {
    const img = h("span", { class: "rv-slot-icon" });
    const count = h("span", { class: "rv-slot-n" });
    const key = h("span", { class: "rv-slot-key" }, i < 9 ? String(i + 1) : i === 9 ? "0" : i === 10 ? "-" : "=");
    const b = h("button", { class: "rv-slot", type: "button", onclick: () => selectSlot(i) }, img, count, key);
    hotbar.append(b);
    return { b, img, count, last: "" };
  });

  const actionButton = h("button", { class: "button button-primary rv-act", type: "button" }, "Action");
  const eatButton = h("button", { class: "button button-secondary rv-eat", type: "button", onclick: () => eat() }, "Manger");
  const fsButton = h("button", { class: "map-button rv-fs", type: "button", onclick: () => toggleFullscreen() }, "⛶ Plein écran");
  fsButton.hidden = !document.fullscreenEnabled;

  const tabs = [["bag", "Sac"], ["village", "Village"], ["craft", "Artisanat"], ["skills", "Compétences"], ["ach", "Succès"], ["help", "Aide"]];
  const tabBar = h("div", { class: "td-maps rv-tabs", role: "tablist" }, tabs.map(([id, label]) =>
    h("button", { class: "map-button", type: "button", role: "tab", "data-tab": id, onclick: () => { tab = id; moveFrom = -1; dirty = true; renderSide(true); } }, label)));
  const sideBody = h("div", { class: "rv-side-body" });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Ta propre ferme, façon Stardew Valley. Dégage le terrain, laboure, plante, arrose chaque jour et récolte ; mets tes produits dans la caisse d'expédition, ils sont payés pendant la nuit. ",
      "Quatre saisons de 14 jours : chaque graine a la sienne. Construis le poulailler et la grange, améliore tes outils avec du minerai de la carrière, fabrique arroseurs et machines, et répare la serre pour cultiver toute l'année. ",
      "Chaque nuit, l'or gagné rapporte aussi des crédits à l'arcade, et les succès donnent des pièces bleues. ",
      "Onglet Village : 8 habitants à apprivoiser, des lieux à explorer et un festival par saison."),
    h("div", { class: "sv-layout rv-layout" },
      h("div", { class: "sv-main" },
        h("dl", { class: "td-stats rv-topbar" },
          stat("Date", dateEl), stat("Heure", clockEl), stat("Météo", weatherEl), stat("Or", goldEl), stat("Arrosoir", waterEl)),
        h("div", { class: "sv-board-wrap chamfer rv-wrap" }, stage),
        h("div", { class: "sv-bars" }, h("div", { class: "sv-bar", role: "img", "aria-label": "Énergie" }, energyFill, energyText)),
        hotbar,
        h("div", { class: "rv-controls" }, actionButton, eatButton, fsButton)),
      h("aside", { class: "sv-side rv-side" }, tabBar, sideBody))
  );

  /* ================= Utilitaires ================= */

  function iconURL(id, tier = 0) {
    const key = `${id}|${tier}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const url = iconCanvas(id, tier).toDataURL();
    iconCache.set(key, url);
    return url;
  }
  const tierOf = (id) => (R.UPGRADABLE_TOOLS.includes(id) ? S().tools[id] : 0);
  function icon(id, cls = "rv-icon") {
    const img = h("img", { class: cls, alt: "", src: iconURL(id, tierOf(id)), width: "32", height: "32" });
    return img;
  }
  function itemName(s) {
    const info = R.itemInfo(s.id);
    if (!info) return "?";
    const tier = R.UPGRADABLE_TOOLS.includes(s.id) && S().tools[s.id] ? ` ${R.TOOL_TIERS[S().tools[s.id]]}` : "";
    return `${info.name}${tier}${s.q ? ` (${R.QUALITY[s.q]})` : ""}`;
  }

  let toastTimer = 0;
  function say(text, tone = "") {
    if (!text) return;
    toast.textContent = text;
    toast.dataset.tone = tone;
    toast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-on"), 2600);
  }

  function award(achIds) {
    for (const id of achIds ?? []) {
      const a = R.ACHIEVEMENTS.find((k) => k.id === id);
      if (!a) continue;
      wallet.addBlue(a.blue);
      say(`Succès : ${a.name} ! +${a.blue} pièce${a.blue > 1 ? "s" : ""} bleue${a.blue > 1 ? "s" : ""}`, "win");
    }
  }

  function save(force = false) {
    if (!force && !needSave) return;
    needSave = false;
    lastSave = performance.now();
    wallet.saveRanch();
  }
  const touched = () => { dirty = true; needSave = true; };

  function selectSlot(i) {
    if (i >= S().bag) return;
    if (moveFrom >= 0 && moveFrom !== i) {
      const inv = S().inv;
      [inv[moveFrom], inv[i]] = [inv[i], inv[moveFrom]];
      moveFrom = -1;
      touched();
    }
    sel = i;
    dirty = true;
    renderSide(true);
  }

  /* ================= Plein écran, taille du canvas ================= */

  const fsTarget = () => root.querySelector(".rv-wrap");
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else fsTarget()?.requestFullscreen?.().catch(() => {});
  }
  document.addEventListener("fullscreenchange", () => {
    const on = document.fullscreenElement === fsTarget();
    fsButton.textContent = on ? "✕ Quitter le plein écran" : "⛶ Plein écran";
    fsTarget()?.classList.toggle("is-fullscreen", on);
    resize();
  });

  function resize() {
    const w = board.clientWidth || 640;
    const hh = board.clientHeight || 400;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    board.width = Math.round(w * dpr);
    board.height = Math.round(hh * dpr);
    const tiles = w < 520 ? 11 : w < 800 ? 16 : 21;
    zoom = board.width / (tiles * TILE);
    viewW = board.width / zoom;
    viewH = board.height / zoom;
  }
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(board);
  window.addEventListener("resize", resize);

  /* ================= Déplacement ================= */

  // La carte où se trouve le fermier : la ferme ou le village.
  const inTownNow = (r) => r.loc === "town";
  const mapW = (r) => (inTownNow(r) ? Tn.TOWN_W : MAP_W);
  const mapH = (r) => (inTownNow(r) ? Tn.TOWN_H : MAP_H);
  const inCur = (r, x, y) => x >= 0 && y >= 0 && x < mapW(r) && y < mapH(r);
  const solidAt = (r, x, y) => (inTownNow(r) ? Tn.townSolid(x, y) : R.isSolid(r, x, y));

  function blocked(r, x, y) {
    const x0 = Math.floor(x - 0.3), x1 = Math.floor(x + 0.3);
    const y0 = Math.floor(y - 0.35), y1 = Math.floor(y - 0.02);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidAt(r, tx, ty)) return true;
    return false;
  }

  function findPath(r, gx, gy) {
    const sx = Math.floor(r.px), sy = Math.floor(r.py);
    const MW = mapW(r), MH = mapH(r);
    const id = (x, y) => y * MW + x;
    const goals = new Set();
    if (!solidAt(r, gx, gy)) goals.add(id(gx, gy));
    else for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (inCur(r, gx + dx, gy + dy) && !solidAt(r, gx + dx, gy + dy)) goals.add(id(gx + dx, gy + dy));
    if (!goals.size) return null;
    const prev = new Int32Array(MW * MH).fill(-2);
    const start = id(sx, sy);
    prev[start] = -1;
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      if (goals.has(cur)) {
        const out = [];
        for (let c = cur; c !== -1 && c !== start; c = prev[c]) out.push({ x: c % MW, y: Math.floor(c / MW) });
        return out.reverse();
      }
      const cx = cur % MW, cy = Math.floor(cur / MW);
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!inCur(r, nx, ny)) continue;
        const n = id(nx, ny);
        if (prev[n] !== -2 || solidAt(r, nx, ny)) continue;
        prev[n] = cur;
        queue.push(n);
      }
    }
    return null;
  }

  function move(r, dt) {
    if (modal || charge) return false;
    let dx = 0, dy = 0;
    if (keys.has("left")) dx -= 1;
    if (keys.has("right")) dx += 1;
    if (keys.has("up")) dy -= 1;
    if (keys.has("down")) dy += 1;
    if (dx || dy) path = null;
    else if (path && path.length) {
      const p = path[0];
      const tx = p.x + 0.5, ty = p.y + 0.6;
      const ddx = tx - r.px, ddy = ty - r.py;
      const dist = Math.hypot(ddx, ddy);
      if (dist < 0.08) { r.px = tx; r.py = ty; path.shift(); if (!path.length) path = null; return true; }
      dx = ddx / dist; dy = ddy / dist;
    } else return false;
    const len = Math.hypot(dx, dy) || 1;
    const speed = (r.energy <= 0 ? 2.6 : SPEED) * dt;
    const mx = (dx / len) * speed, my = (dy / len) * speed;
    let moved = false;
    if (mx && !blocked(r, r.px + mx, r.py)) { r.px += mx; moved = true; }
    if (my && !blocked(r, r.px, r.py + my)) { r.py += my; moved = true; }
    if (path && !moved) path = null;
    if (Math.abs(dx) > Math.abs(dy)) r.face = dx > 0 ? 1 : 3;
    else if (dy) r.face = dy > 0 ? 2 : 0;
    return moved;
  }

  // Bord est du chemin de la ferme → village ; bord ouest du village → ferme.
  function checkTravel(r) {
    if (!inTownNow(r) && r.px > MAP_W - 0.75 && Math.abs(r.py - 7.6) < 1) {
      r.loc = "town"; r.px = Tn.TOWN_ENTRY.x + 0.2; r.py = Tn.TOWN_ENTRY.y; r.face = 1; path = null; npcSnap = true;
      say("Bienvenue au village !", "win"); touched(); renderSide(true);
    } else if (inTownNow(r) && r.px < 0.45) {
      r.loc = "farm"; r.px = Tn.FARM_EXIT.x; r.py = Tn.FARM_EXIT.y; r.face = 3; path = null;
      say("Retour à la ferme.", ""); touched(); renderSide(true);
    }
  }

  /* ================= Habitants du village ================= */

  const NPC_SPEED = 2.1;   // cases par seconde
  function updateNpcs(r, dt) {
    const fest = !!V.festivalToday(r);
    for (const n of V.NPCS) {
      const tgt = Tn.npcTarget(n.id, r.time, fest);
      let s = npcs[n.id];
      if (!s || npcSnap) {
        s = npcs[n.id] = { x: tgt.x + 0.5, y: tgt.y + 0.6, path: null, hidden: tgt.hidden, goHide: false, spot: tgt.spot, face: 2, walk: 0 };
        continue;
      }
      if (s.spot !== tgt.spot) {
        s.spot = tgt.spot;
        if (s.hidden && tgt.hidden) { s.x = tgt.x + 0.5; s.y = tgt.y + 0.6; s.path = null; }
        else { s.hidden = false; s.path = Tn.townPath(Math.floor(s.x), Math.floor(s.y), tgt.x, tgt.y) ?? []; s.goHide = tgt.hidden; }
      }
      if (s.path && s.path.length) {
        const p = s.path[0];
        const tx = p.x + 0.5, ty = p.y + 0.6;
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
        const step = NPC_SPEED * dt;
        if (d <= step) { s.x = tx; s.y = ty; s.path.shift(); }
        else { s.x += (dx / d) * step; s.y += (dy / d) * step; }
        s.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        s.walk += dt * 14;
      } else {
        if (s.path) { s.path = null; if (s.goHide) { s.hidden = true; s.goHide = false; } }
        s.walk = 0;
        // regarde le fermier s'il est tout près
        if (inTownNow(r) && Math.hypot(r.px - s.x, r.py - s.y) < 2.2) { const dx = r.px - s.x, dy = r.py - s.y; s.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
        else s.face = 2;
      }
    }
    npcSnap = false;
  }
  function npcAt(x, y) {
    let best = null, bd = 0.9;
    for (const n of V.NPCS) {
      const s = npcs[n.id];
      if (!s || s.hidden) continue;
      const d = Math.hypot(s.x - (x + 0.5), s.y - (y + 0.6));
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  const npcWhere = (r, id) => {
    const tgt = Tn.npcTarget(id, r.time, !!V.festivalToday(r));
    return Tn.PLACE_TEXT[tgt.spot] ?? "au village";
  };

  // Action dans le village : habitants, portes, panneaux.
  function actTown(r, x, y) {
    const npc = npcAt(x, y);
    if (npc) { openModal("npc", { id: npc.id }); return; }
    const b = Tn.townDoorAt(x, y) ?? Tn.townBuildingAt(x, y);
    if (b) {
      if (b.id === "marche") { if (R.shopOpen(r)) openModal("shop", { id: "shop" }); else say("Le marché est fermé (ouvert de 8 h à 20 h).", "lose"); return; }
      if (b.id === "mairie") { openModal("town", { title: b.name, text: b.text, cal: true }); return; }
      const owner = b.owner ? V.npcById(b.owner) : null;
      const home = owner && Tn.npcTarget(owner.id, r.time, !!V.festivalToday(r)).spot === "home";
      openModal("town", { title: b.name, text: b.text + (owner ? (home ? ` ${owner.name} est à l'intérieur… frappe plus tard, quand ${owner.name} sortira.` : ` ${owner.name} est ${npcWhere(r, owner.id)}.`) : "") });
      return;
    }
    const d = Tn.townDecorAt(x, y);
    if (d?.t === "panneau") { openModal("town", { title: "Panneau d'affichage", text: "Les dates de la saison :", cal: true }); return; }
    if (d?.t === "poteau") { say("← La ferme", ""); return; }
    if (d?.t === "fontaine") { say("L'eau de la fontaine scintille de reflets roses.", ""); return; }
    if (R.isTool(r.inv[sel]?.id)) say("Range tes outils, on est au village !", "");
  }

  /* ================= Animaux ================= */

  function syncAnimals(r, dt, now) {
    animalPos.length = Math.min(animalPos.length, r.animals.length);
    r.animals.forEach((a, k) => {
      const b = R.buildingById(R.animalById(a.kind).home);
      const p = b.pen;
      const box = { x0: p.x + 1.4, x1: p.x + p.w - 1.4, y0: p.y + 1.6, y1: p.y + p.h - 1.2 };
      let s = animalPos[k];
      if (!s || s.kind !== a.kind) {
        s = animalPos[k] = { kind: a.kind, x: box.x0 + Math.random() * (box.x1 - box.x0), y: box.y0 + Math.random() * (box.y1 - box.y0), tx: 0, ty: 0, wait: Math.random() * 2, flip: false };
        s.tx = s.x; s.ty = s.y;
      }
      if (s.wait > 0) { s.wait -= dt; return; }
      const dx = s.tx - s.x, dy = s.ty - s.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.05) {
        s.wait = 1 + Math.random() * 4;
        s.tx = box.x0 + Math.random() * (box.x1 - box.x0);
        s.ty = box.y0 + Math.random() * (box.y1 - box.y0);
        return;
      }
      const v = (a.kind === "poule" || a.kind === "canard" ? 1 : 0.6) * dt;
      s.x += (dx / d) * Math.min(v, d);
      s.y += (dy / d) * Math.min(v, d);
      s.flip = dx < 0;
    });
  }

  function animalNear(x, y) {
    let best = -1, bd = 1.0;
    animalPos.forEach((s, k) => {
      const d = Math.hypot(s.x - (x + 0.5), s.y - (y + 0.6));
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }

  /* ================= Actions ================= */

  const reach = (r, x, y) => Math.max(Math.abs(x - Math.floor(r.px)), Math.abs(y - Math.floor(r.py))) <= 1;
  const frontTile = (r) => { const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][r.face]; return { x: Math.floor(r.px) + dx, y: Math.floor(r.py) + dy }; };

  function targetTile(r) {
    if (actTarget) return actTarget;
    if (useMouse && mouseTile && reach(r, mouseTile.x, mouseTile.y)) return mouseTile;
    if (inTownNow(r)) {                                       // au village : viser l'habitant le plus proche devant soi
      const f = frontTile(r);
      for (const t of [f, { x: Math.floor(r.px), y: Math.floor(r.py) }]) if (npcAt(t.x, t.y)) return t;
      return f;
    }
    return R.frontTile(r);
  }

  function faceTo(r, x, y) {
    const dx = x - Math.floor(r.px), dy = y - Math.floor(r.py);
    if (!dx && !dy) return;
    if (Math.abs(dx) >= Math.abs(dy)) r.face = dx > 0 ? 1 : 3;
    else r.face = dy > 0 ? 2 : 0;
  }

  function special(r, x, y) {
    const o = r.obj[R.idx(x, y)];
    return !!R.buildingAt(x, y) || !!R.cropStage(r, R.idx(x, y))?.ready || (o && (o.t === "forage" || R.MACHINES.includes(o.t)))
      || animalNear(x, y) >= 0 || ((R.groundAt(x, y) === R.G.GHDOOR || R.groundAt(x, y) === R.G.GHWALL) && !r.built.greenhouse);
  }

  function pressAction() {
    if (modal) return;
    const r = S();
    const t = targetTile(r);
    faceTo(r, t.x, t.y);
    if (inTownNow(r)) { actTown(r, t.x, t.y); return; }
    if (R.chargeable(r, sel) && !special(r, t.x, t.y)) {
      charge = { start: performance.now(), x: t.x, y: t.y };
      return;
    }
    act(t.x, t.y, 0);
    actionHeld = true;
    nextAct = performance.now() + ACT_REPEAT * 1.4;
  }

  function releaseAction() {
    actionHeld = false;
    actTarget = null;
    if (!charge) return;
    const r = S();
    const power = Math.min(r.tools[r.inv[sel]?.id] ?? 0, Math.floor((performance.now() - charge.start) / CHARGE_STEP));
    const { x, y } = charge;
    charge = null;
    act(x, y, power);
  }

  function act(x, y, power) {
    const r = S();
    if (modal) return;
    if (inTownNow(r)) return;
    const k = animalNear(x, y);
    let res;
    if (k >= 0) res = R.petAnimal(r, k);
    else res = R.interact(r, sel, x, y, power);
    handle(res, x, y);
  }

  function handle(res, x, y) {
    const r = S();
    if (res.msg) say(res.msg, res.ok ? "" : "lose");
    for (const g of res.gains) {
      const info = g.id === "foin" ? { name: "Foin" } : R.itemInfo(g.id);
      floaters.push({ x: x * TILE + 8, y: y * TILE, text: `+${g.n} ${info?.name ?? ""}${g.q ? " ★" : ""}`, color: g.q >= 2 ? "#ffd23a" : g.q === 1 ? "#dde4ee" : "#fff", life: 1.4 });
    }
    for (const lv of res.levels) say(`${R.SKILLS[lv.skill].name} : niveau ${lv.lvl} !`, "win");
    for (const f of res.fx) burst(f);
    award(res.ach);
    const id = r.inv[sel]?.id;
    if (res.ok && id && R.isTool(id)) swing = 0.22;
    if (res.open) openModal(res.open, { id: res.building });
    touched();
  }

  function burst(f) {
    if (prefersReducedMotion()) return;
    const colors = { dirt: "#7a4a22", water: "#6ab0ff", chip: f.color ?? "#ccc", leaf: "#5ac04a", splash: "#8ac8ff", harvest: f.color ?? "#fff", fall: "#3a9a4a", seed: "#d8c088", fert: "#c8a060", ship: "#ffd23a" };
    const n = f.kind === "fall" ? 14 : f.kind === "harvest" ? 10 : 6;
    for (let k = 0; k < n; k++) {
      particles.push({ x: f.x * TILE + 8 + (Math.random() - 0.5) * 8, y: f.y * TILE + 8 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, life: 0.5 + Math.random() * 0.4, color: colors[f.kind] ?? "#fff", sparkle: f.kind === "harvest" });
    }
  }

  function eat() {
    const r = S();
    const s = r.inv[sel];
    if (!s) return;
    const e = R.eatSlot(r, sel);
    if (!e) { say("Ça ne se mange pas.", "lose"); return; }
    say(`Miam ! +${e} énergie.`, "win");
    touched();
  }

  /* ================= Fenêtres (boutique, expédition…) ================= */

  function openModal(type, data = null) {
    const r = S();
    if (type === "shop" && !R.shopOpen(r)) { say("Le kiosque est fermé (ouvert de 8 h à 20 h).", "lose"); return; }
    modal = type;
    modalData = data;
    keys.clear();
    charge = null;
    actionHeld = false;
    path = null;
    renderModal();
    modalEl.hidden = false;
    modalEl.querySelector("button")?.focus({ preventScroll: true });
  }
  function closeModal() {
    if (modal === "report") { modalData = null; }
    modal = null;
    modalEl.hidden = true;
    modalEl.replaceChildren();
    board.focus({ preventScroll: true });
    dirty = true;
  }

  const closeBtn = (label = "Fermer") => h("button", { class: "button button-secondary", type: "button", onclick: closeModal }, label);
  const costText = (entry) => {
    const parts = [];
    if (entry.price) parts.push(entry.currency === "blue" ? `${entry.price} pièce${entry.price > 1 ? "s" : ""} bleue${entry.price > 1 ? "s" : ""}` : `${fmt(entry.price)} or`);
    for (const [id, n] of Object.entries(entry.cost ?? {})) parts.push(`${n} ${R.itemInfo(id).name.toLowerCase()}`);
    return parts.join(" + ");
  };

  function renderModal() {
    const r = S();
    const head = (title, sub) => [h("p", { class: "rv-modal-title" }, title), sub ? h("p", { class: "rv-modal-sub" }, sub) : null];
    let body = [];

    if (modal === "sleep") {
      const late = r.time >= R.MIDNIGHT;
      body = [...head("Aller au lit ?", `Il est ${R.clockText(r.time)}. La journée se termine : la caisse d'expédition (${fmt(R.binValue(r))} or) sera payée, les cultures arrosées pousseront.${late ? " Tu t'es couché tard : tu auras moins d'énergie demain." : ""}`),
        h("div", { class: "rv-modal-actions" },
          h("button", { class: "button button-primary", type: "button", onclick: () => doSleep(false) }, "Dormir"),
          closeBtn("Pas encore"))];
    }

    else if (modal === "report") {
      const rep = modalData;
      const list = h("ul", { class: "rv-list" });
      for (const s of rep.shipped) list.append(h("li", {}, icon(s.id), h("span", {}, `${s.n} × ${itemName(s)}`), h("em", {}, `${fmt(R.sellPrice(s.id, s.q) * s.n)} or`)));
      if (!rep.shipped.length) list.append(h("li", { class: "rv-empty" }, "Rien n'a été expédié."));
      body = [...head(rep.passedOut ? "Tu t'es évanoui de fatigue…" : "Bonne nuit !", `${R.dateText(r)} — ${R.WEATHER[r.weather].icon} ${R.WEATHER[r.weather].name} · demain : ${R.WEATHER[r.tomorrow].icon} ${R.WEATHER[r.tomorrow].name}`),
        h("p", { class: "rv-modal-sub" }, "Expédié hier :"), list,
        h("p", { class: "rv-total" }, `Total : +${fmt(rep.gold)} or${rep.credits ? ` · +${fmtShort(rep.credits)} crédits d'arcade` : ""}`),
        rep.lost ? h("p", { class: "rv-warn" }, `Quelqu'un t'a ramené chez toi… et s'est servi : −${fmt(rep.lost)} or.`) : null,
        ...rep.events.map((e) => h("p", { class: "rv-event" }, e)),
        h("div", { class: "rv-modal-actions" }, h("button", { class: "button button-primary", type: "button", onclick: closeModal }, "Commencer la journée"))];
    }

    else if (modal === "ship") {
      const list = h("ul", { class: "rv-list" });
      r.inv.slice(0, r.bag).forEach((s, i) => {
        if (!s || R.isTool(s.id) || R.sellPrice(s.id, s.q) <= 0) return;
        list.append(h("li", {}, icon(s.id), h("span", {}, `${s.n} × ${itemName(s)}`), h("em", {}, `${fmt(R.sellPrice(s.id, s.q))} or pièce`),
          h("button", { class: "button button-secondary rv-mini", type: "button", onclick: () => { R.shipSlot(r, i, 1); touched(); renderModal(); } }, "1"),
          h("button", { class: "button button-secondary rv-mini", type: "button", onclick: () => { R.shipSlot(r, i); touched(); renderModal(); } }, "Tout")));
      });
      if (!list.children.length) list.append(h("li", { class: "rv-empty" }, "Rien à expédier dans ton sac."));
      const bin = h("ul", { class: "rv-list rv-bin" });
      for (const s of r.bin) bin.append(h("li", {}, icon(s.id), h("span", {}, `${s.n} × ${itemName(s)}`), h("em", {}, `${fmt(R.sellPrice(s.id, s.q) * s.n)} or`)));
      body = [...head("Caisse d'expédition", "Ce que tu mets ici est vendu pendant la nuit."), list,
        h("p", { class: "rv-modal-sub" }, `Dans la caisse : ${fmt(R.binValue(r))} or`), bin,
        h("div", { class: "rv-modal-actions" },
          h("button", { class: "button button-secondary", type: "button", disabled: !r.bin.length, onclick: () => { if (!R.unshipLast(r)) say("Pas de place dans le sac.", "lose"); touched(); renderModal(); } }, "Reprendre le dernier"),
          closeBtn())];
    }

    else if (modal === "board") {
      const rq = r.request;
      const info = rq ? R.itemInfo(rq.id) : null;
      const have = rq ? R.countItem(r, rq.id) : 0;
      body = [...head("Panneau des demandes", "Une nouvelle demande chaque matin.")];
      if (rq && info) {
        body.push(h("div", { class: "rv-request" }, icon(rq.id, "rv-icon rv-icon-big"),
          h("div", {}, h("p", {}, `On cherche : ${rq.n} × ${info.name}`), h("p", { class: "rv-modal-sub" }, `Récompense : ${fmt(rq.reward)} or · tu en as ${have}`))));
        if (rq.done) body.push(h("p", { class: "rv-event" }, "Demande remplie. Merci ! Reviens demain."));
      }
      body.push(h("div", { class: "rv-modal-actions" },
        h("button", { class: "button button-primary", type: "button", disabled: !rq || rq.done || have < rq.n, onclick: () => { const res = R.deliverRequest(r); say(res.msg, res.ok ? "win" : "lose"); award(res.ach); touched(); renderModal(); } }, "Livrer"),
        closeBtn()));
    }

    else if (modal === "npc") {
      const npc = V.npcById(modalData.id);
      const st = V.npcState(r, npc.id);
      const ev = V.nextEvent(r, npc);
      const held = r.inv[sel];
      const giftable = held && !R.isTool(held.id);
      const known = st.pts >= V.PTS_PER_HEART * 2;
      const t = giftable ? V.taste(npc, held.id) : null;
      body = [
        h("div", { class: "rv-talk" }, portrait(npc, true),
          h("div", {},
            h("p", { class: "rv-modal-title" }, npc.name),
            h("p", { class: "rv-modal-sub" }, `${npc.role}${V.isBirthday(r, npc) ? " · c'est son anniversaire ! 🎂" : ""}`),
            h("div", { class: "rv-npcs" }, h("div", { class: "rv-shop-text" }, heartsRow(st.pts))),
            known ? h("p", { class: "rv-modal-sub" }, `Adore : ${V.lovedItemsKnown(npc).join(", ")}`) : null)),
        h("div", { class: "rv-modal-actions" },
          ev ? h("button", { class: "button button-primary", type: "button", onclick: () => villageResult(V.playEvent(r, npc.id), npc.name, npc) }, `♥ Scène (${ev.h} cœurs)`) : null,
          h("button", { class: "button button-primary", type: "button", onclick: () => villageResult(V.talk(r, npc.id), npc.name, npc) }, st.talk ? "Reparler" : "Parler"),
          h("button", { class: `button button-secondary${t && known ? ` rv-taste-${t}` : ""}`, type: "button", disabled: st.gift || !giftable,
            onclick: () => villageResult(V.giveGift(r, npc.id, sel), npc.name, npc) },
            st.gift ? "Cadeau offert ✓" : giftable ? `Offrir : ${R.itemInfo(held.id).name}` : "Offrir (sélectionne un objet)"),
          closeBtn())];
    }
    else if (modal === "town") {
      const cal = modalData.cal ? V.seasonCalendar(r.season) : null;
      body = [
        ...head(modalData.title, modalData.text),
        cal ? h("ul", { class: "rv-cal" }, ...cal.map((c) => h("li", { class: c.day === r.day ? "is-today" : c.day < r.day ? "is-past" : "" }, h("b", { style: `color:${c.color}` }, String(c.day)), " ", c.text))) : null,
        h("div", { class: "rv-modal-actions" }, closeBtn())];
    }
    else if (modal === "talk") {
      const d = modalData;
      const gains = d.gains?.length ? h("ul", { class: "rv-list rv-gains" }, ...d.gains.map((g) => h("li", {}, icon(g.id), h("span", {}, `${g.n} × ${R.itemInfo(g.id)?.name ?? g.id}${g.q ? " ★" : ""}`)))) : null;
      const who = d.npc?.name ?? "";
      const tasteTxt = { love: `${who} adore ça !`, like: `Ça plaît à ${who}.`, neutral: "", dislike: `Pas vraiment le truc de ${who}.`, hate: `${who} déteste ça.` }[d.taste] ?? "";
      body = [
        h("div", { class: "rv-talk" }, d.npc ? portrait(d.npc, true) : h("span", { class: "rv-npc-face is-big", style: "--c:#ffd23a" }, "★"),
          h("div", {},
            h("p", { class: "rv-modal-title" }, d.scene ? `${d.title} · ${d.scene.title}` : d.title),
            d.scene ? h("p", { class: "rv-modal-sub" }, `Scène à ${d.scene.h} cœurs`) : null,
            h("p", { class: "rv-talk-text" }, d.scene ? d.scene.text : d.text ? (d.npc ? `« ${d.text} »` : d.text) : ""),
            tasteTxt ? h("p", { class: `rv-modal-sub rv-taste-${d.taste}` }, tasteTxt) : null,
            d.scene ? h("p", { class: "rv-modal-sub" }, `Récompense : ${V.rewardText(d.scene.reward)}`) : null,
            d.msg ? h("p", { class: "rv-modal-sub" }, d.msg) : null)),
        gains,
        h("div", { class: "rv-modal-actions" }, closeBtn("Continuer"))];
    }
    else if (modal === "shop") {
      const tabsShop = [["seeds", "Graines"], ["supplies", "Fournitures"], ["tools", "Outils"], ["build", "Bâtiments"], ["animals", "Animaux"]];
      const bar = h("div", { class: "td-maps" }, tabsShop.map(([id, label]) => h("button", { class: `map-button${shopTab === id ? " is-active" : ""}`, type: "button", onclick: () => { shopTab = id; renderModal(); } }, label)));
      const list = h("ul", { class: "rv-list rv-shop" });
      for (const e of R.shopItems(r).filter((x) => x.tab === shopTab)) list.append(shopRow(r, e));
      if (!list.children.length) list.append(h("li", { class: "rv-empty" }, shopTab === "tools" ? "Tous tes outils sont au maximum !" : "Rien pour l'instant."));
      body = [...head("Kiosque de Robin", `Tu as ${fmt(r.gold)} or · ${fmt(wallet.blue)} pièce${wallet.blue > 1 ? "s" : ""} bleue${wallet.blue > 1 ? "s" : ""}. ${R.SEASONS[r.season]} : graines de saison.`), bar, list,
        h("div", { class: "rv-modal-actions" }, closeBtn())];
    }

    else if (modal === "build") {
      const target = modalData?.id ?? null;
      const entries = R.shopItems(r).filter((e) => e.tab === "build" && (!target || e.build === target));
      const list = h("ul", { class: "rv-list rv-shop" }, entries.map((e) => shopRow(r, e)));
      body = [...head("Chantier", "Robin peut construire ici. Il faut de l'or et des matériaux."), list,
        h("div", { class: "rv-modal-actions" }, closeBtn())];
    }

    else if (modal === "animals") {
      const home = modalData?.id ?? "coop";
      const mine = r.animals.map((a, k) => ({ a, k })).filter(({ a }) => R.animalById(a.kind).home === home);
      const list = h("ul", { class: "rv-list" });
      for (const { a } of mine) {
        const kind = R.animalById(a.kind);
        const hearts = Math.round(a.mood / 51);
        list.append(h("li", {}, h("span", { class: "rv-hearts", "aria-label": `${hearts} cœurs sur 5` }, "♥".repeat(hearts) + "♡".repeat(5 - hearts)),
          h("span", {}, `${a.name} — ${kind.name}`), h("em", {}, a.ready ? `${R.itemInfo(kind.product).name} à ramasser` : a.petted ? "caressé·e aujourd'hui" : "à caresser")));
      }
      if (!mine.length) list.append(h("li", { class: "rv-empty" }, "Aucun animal : achète-en au kiosque de Robin."));
      body = [...head(home === "coop" ? "Poulailler" : "Grange", `${mine.length} / ${R.HOUSE_CAP[home]} animaux · silo : ${r.hay} / ${R.HAY_CAP} foin. Caresse-les chaque jour et ramasse leurs produits dans l'enclos. Beau temps (hors hiver) : ils broutent ; sinon ils mangent du foin.`), list,
        h("div", { class: "rv-modal-actions" }, closeBtn())];
    }

    modalEl.replaceChildren(h("div", { class: "rv-modal-inner chamfer" }, ...body.filter(Boolean)));
  }

  function shopRow(r, e) {
    const name = e.label ?? R.itemInfo(e.item)?.name ?? "?";
    const iconId = e.item ?? (e.tool ? e.tool : e.animal ? (R.animalById(e.animal).product) : e.hay ? "fibre" : e.bag ? "laine" : "bois");
    let desc = "";
    if (e.item?.startsWith("seed:")) {
      const c = R.cropById(e.item.slice(5));
      desc = `${c.days} jours${c.regrow ? `, repousse en ${c.regrow}` : ""} · vente ${c.sell} or${c.yield > 1 ? ` ×${c.yield}` : ""} · ${c.seasons.map((k) => R.SEASONS[k]).join(", ")}${e.offSeason ? " (serre)" : ""}`;
    } else if (e.tool) desc = { hoe: "Maintiens l'action pour labourer plusieurs cases.", can: `Plus d'eau (${R.canCapacity(r.tools.can + 1)}) et arrosage de zone en maintenant.`, axe: "Coupe les arbres en moins de coups.", pick: "Casse les rochers et minerais plus vite." }[e.tool];
    else if (e.animal) { const a = R.animalById(e.animal); desc = `${R.itemInfo(a.product).name} ${a.every === 1 ? "chaque jour" : `tous les ${a.every} jours`}${e.locked ? ` · il faut ${a.home === "coop" ? "le poulailler" : "la grange"}` : e.full ? " · bâtiment plein" : ""}`; }
    else if (e.build === "greenhouse") desc = "Tout pousse en toute saison à l'intérieur (8 × 4 cases).";
    else if (e.build) desc = e.build === "coop" ? "Poules et canards (6 places) + silo à foin." : "Vaches, chèvres et moutons (6 places) + silo à foin.";
    else if (e.n) desc = `Lot de ${e.n}.`;
    if (e.item === "seed:ancien") desc = "Fruit rare : 14 jours puis repousse toutes les 7 nuits, vente 550 or. Printemps, été, automne.";
    const buyTimes = (times) => {
      let res = { ok: false, msg: "" };
      let done = 0;
      for (let k = 0; k < times; k++) {
        res = R.buy(r, e, { blueBalance: wallet.blue, spendBlue: (n) => wallet.spendBlue(n) });
        award(res.ach);
        if (!res.ok) break;
        done += 1;
      }
      say(done > 1 ? `Acheté ×${done}.` : res.ok || !done ? res.msg : `Acheté ×${done}.`, done ? "win" : "lose");
      touched();
      save(true);
      if (modal === "build" && done) closeModal(); else renderModal();
    };
    const bulk = e.item && e.currency === "gold" && !e.n;
    return h("li", {}, icon(iconId), h("div", { class: "rv-shop-text" }, h("strong", {}, name), h("span", {}, desc)),
      h("em", { class: e.currency === "blue" ? "rv-blue" : "" }, costText(e)),
      h("button", { class: "button button-secondary rv-mini", type: "button", disabled: !!(e.locked || e.full), onclick: () => buyTimes(1) }, "Acheter"),
      bulk ? h("button", { class: "button button-secondary rv-mini", type: "button", onclick: () => buyTimes(10) }, "×10") : null);
  }

  function doSleep(passedOut) {
    const r = S();
    const rep = R.sleep(r, { passedOut, balance: wallet.credits });
    rep.passedOut = passedOut;
    npcSnap = true;
    if (rep.credits) wallet.addCredits(rep.credits);
    award(rep.ach);
    path = null;
    floaters = [];
    touched();
    save(true);
    modal = null;
    openModal("report", rep);
  }

  /* ================= Panneau latéral ================= */

  let sideKey = "";
  function renderSide(force = false) {
    const r = S();
    tabBar.querySelectorAll("button").forEach((b) => { b.classList.toggle("is-active", b.dataset.tab === tab); b.setAttribute("aria-selected", String(b.dataset.tab === tab)); });
    const key = `${tab}|${sel}|${moveFrom}|${JSON.stringify(r.inv)}|${r.bag}|${JSON.stringify(r.xp)}|${r.ach.length}|${JSON.stringify(r.tools)}${tab === "village" ? `|${r.loc}|${JSON.stringify(r.village)}|${r.day}|${r.season}|${Math.floor(r.time / 30)}|${Math.round(r.energy)}` : ""}`;
    if (!force && key === sideKey) return;
    sideKey = key;
    const out = [];

    if (tab === "bag") {
      const grid = h("div", { class: "rv-bag" });
      for (let i = 0; i < 36; i++) {
        const s = r.inv[i];
        const locked = i >= r.bag;
        grid.append(h("button", { class: `rv-bag-slot${i === sel ? " is-sel" : ""}${i === moveFrom ? " is-move" : ""}${locked ? " is-locked" : ""}`, type: "button", disabled: locked,
          title: s ? itemName(s) : locked ? "Agrandis ton sac au kiosque" : "Vide", onclick: () => selectSlot(i) },
          s ? icon(s.id) : null, s && s.n > 1 ? h("span", { class: "rv-slot-n" }, String(s.n)) : null, s?.q ? h("span", { class: `rv-q rv-q${s.q}` }, "★") : null));
      }
      out.push(h("p", { class: "rv-side-note" }, `Sac : ${r.inv.slice(0, r.bag).filter(Boolean).length} / ${r.bag}. Les 12 premières cases forment la barre rapide.`), grid);
      const s = r.inv[sel];
      if (s) {
        const info = R.itemInfo(s.id);
        const e = R.itemEnergy(s.id, s.q);
        const price = R.sellPrice(s.id, s.q);
        out.push(h("div", { class: "rv-detail" },
          h("p", { class: "rv-detail-name" }, itemName(s)),
          h("p", { class: "rv-detail-sub" }, [price ? `Vente : ${fmt(price)} or` : null, e ? `Énergie : +${e}` : null, info.cat === "tool" ? toolHelp(s.id) : null, info.cat === "place" ? "À poser sur une case libre." : null, info.cat === "seed" ? seedHelp(info.crop) : null].filter(Boolean).join(" · ")),
          h("div", { class: "rv-detail-actions" },
            e ? h("button", { class: "button button-secondary rv-mini", type: "button", onclick: eat }, "Manger (R)") : null,
            h("button", { class: "button button-secondary rv-mini", type: "button", onclick: () => { moveFrom = moveFrom === sel ? -1 : sel; renderSide(true); } }, moveFrom === sel ? "Annuler" : "Déplacer"),
            !R.isTool(s.id) ? h("button", { class: "button button-secondary rv-mini", type: "button", onclick: () => { if (window.confirm(`Jeter ${s.n} × ${info.name} ?`)) { r.inv[sel] = null; touched(); renderSide(true); } } }, "Jeter") : null)));
        if (moveFrom >= 0) out.push(h("p", { class: "rv-side-note" }, "Choisis la case où le mettre."));
      }
    }

    else if (tab === "village") {
      out.push(...villageTab(r));
    }

    else if (tab === "craft") {
      const lvl = R.skillLevel(r, "farm");
      out.push(h("p", { class: "rv-side-note" }, `Les recettes se débloquent avec le niveau d'agriculture (tu es niveau ${lvl}).`));
      const list = h("ul", { class: "rv-list rv-craft" });
      for (const rec of R.RECIPES) {
        const open = R.recipeUnlocked(r, rec);
        const cost = Object.entries(rec.cost).map(([id, n]) => `${n} ${R.itemInfo(id).name.toLowerCase()} (${R.countItem(r, id)})`).join(", ");
        list.append(h("li", { class: open ? "" : "is-locked" }, icon(rec.id),
          h("div", { class: "rv-shop-text" }, h("strong", {}, `${R.itemInfo(rec.id).name}${rec.out > 1 ? ` ×${rec.out}` : ""}`), h("span", {}, open ? `${rec.desc} Coût : ${cost}.` : `Agriculture niveau ${rec.lvl}.`)),
          h("button", { class: "button button-secondary rv-mini", type: "button", disabled: !R.canCraft(r, rec), onclick: () => { if (R.craft(r, rec)) { say(`Fabriqué : ${R.itemInfo(rec.id).name}.`, "win"); touched(); renderSide(true); } } }, "Fabriquer")));
      }
      out.push(list);
    }

    else if (tab === "skills") {
      for (const [id, sk] of Object.entries(R.SKILLS)) {
        const xp = r.xp[id];
        const lvl = R.levelOf(xp);
        const lo = lvl ? R.XP_LEVELS[lvl - 1] : 0;
        const hi = R.XP_LEVELS[lvl] ?? lo;
        const pct = lvl >= 10 ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100);
        out.push(h("div", { class: "rv-skill" },
          h("p", { class: "rv-detail-name" }, `${sk.name} — niveau ${lvl}`),
          h("div", { class: "sv-bar" }, h("span", { class: "sv-bar-fill sv-xp", style: `width:${pct}%` }), h("span", { class: "sv-bar-text" }, lvl >= 10 ? "Maximum" : `${fmt(xp)} / ${fmt(hi)} XP`)),
          h("p", { class: "rv-detail-sub" }, sk.desc)));
      }
      const tools = R.UPGRADABLE_TOOLS.map((t) => `${R.itemInfo(t).name} ${R.TOOL_TIERS[r.tools[t]]}`).join(" · ");
      out.push(h("h3", { class: "subhead" }, "Outils"), h("p", { class: "rv-detail-sub" }, tools));
      out.push(h("h3", { class: "subhead" }, "Statistiques"), h("dl", { class: "td-stats rv-stats" },
        stat("Jours", h("strong", {}, fmt(r.stats.days))), stat("Récoltes", h("strong", {}, fmt(r.stats.harvests))),
        stat("Or expédié", h("strong", {}, fmtShort(r.stats.shipped))), stat("Meilleure nuit", h("strong", {}, fmtShort(r.stats.best))),
        stat("Objets différents", h("strong", {}, `${r.stats.ids.length} / 30`)), stat("Demandes", h("strong", {}, fmt(r.stats.requests)))));
    }

    else if (tab === "ach") {
      const list = h("ul", { class: "rv-list" });
      for (const a of R.ACHIEVEMENTS) {
        const done = r.ach.includes(a.id);
        list.append(h("li", { class: done ? "is-done" : "" }, h("span", { class: "rv-ach-mark" }, done ? "✔" : "○"),
          h("div", { class: "rv-shop-text" }, h("strong", {}, a.name), h("span", {}, a.desc)), h("em", { class: "rv-blue" }, `+${a.blue} ◆`)));
      }
      out.push(list);
    }

    else if (tab === "help") {
      out.push(h("ul", { class: "game-help rv-help" },
        h("li", {}, h("kbd", {}, "ZQSD"), " / ", h("kbd", {}, "WASD"), " / flèches : marcher"),
        h("li", {}, h("kbd", {}, "Espace"), " ou ", h("kbd", {}, "E"), " : agir devant soi (maintenir = coups répétés, ou charge de la houe / l'arrosoir améliorés)"),
        h("li", {}, h("kbd", {}, "1"), "…", h("kbd", {}, "0"), h("kbd", {}, "-"), h("kbd", {}, "="), " ou molette : choisir l'objet · ", h("kbd", {}, "R"), " : manger"),
        h("li", {}, "Souris ou doigt : touche une case voisine pour agir dessus, plus loin pour y marcher."),
        h("li", {}, "La caisse d'expédition est payée la nuit. Le kiosque ouvre de 8 h à 20 h."),
        h("li", {}, "Va au lit (la porte de la maison) avant 2 h, sinon tu t'évanouis et perds un peu d'or."),
        h("li", {}, "Pluie et neige arrosent pour toi. Hors saison, les cultures fanent (sauf dans la serre)."),
        h("li", {}, "Minerais : dans la carrière à l'est. Le fer apparaît au niveau 2 de minage, l'or au niveau 5."),
        h("li", {}, "Le village : suis le chemin jusqu'au bord est de la ferme. Les habitants se déplacent selon l'heure ; mets-toi devant l'un d'eux et appuie sur Espace pour lui parler.")));
    }
    sideBody.replaceChildren(...out);
  }

  /* ================= Village (extension « Vallée Expanded ») ================= */

  const portrait = (npc, big = false) => h("span", { class: `rv-npc-face${big ? " is-big" : ""}`, style: `--c:${npc.color}` }, npc.name[0]);
  const heartsRow = (pts) => {
    const n = V.heartsOf(pts);
    const part = (pts % V.PTS_PER_HEART) / V.PTS_PER_HEART;
    return h("span", { class: "rv-hearts", title: `${n} cœur${n > 1 ? "s" : ""} sur 10 (${pts} points)` },
      ...Array.from({ length: 10 }, (_, i) => h("span", { class: i < n ? "is-full" : i === n && part > 0 ? "is-part" : "" }, "♥")));
  };

  function villageResult(res, title, npc) {
    const r = S();
    award(res.ach);
    if (res.blue) { wallet.addBlue(res.blue); say(`+${res.blue} pièce${res.blue > 1 ? "s" : ""} bleue${res.blue > 1 ? "s" : ""} !`, "win"); }
    if (res.msg && !res.text && !res.scene) say(res.msg, res.ok ? "win" : "lose");
    if (res.ok && (res.text || res.scene || res.gains.length)) openModal("talk", { title, npc, text: res.text, scene: res.scene, gains: res.gains, msg: res.msg, taste: res.taste });
    touched();
    renderSide(true);
    void r;
  }

  function villageTab(r) {
    const out = [];
    const fest = V.festivalToday(r);
    if (fest) {
      const done = V.festDone(r, fest);
      const open = r.time >= V.FEST_OPEN && r.time <= V.FEST_CLOSE;
      out.push(h("div", { class: "rv-fest chamfer" },
        h("p", { class: "rv-detail-name" }, `🎉 Aujourd'hui : ${fest.name}`),
        h("p", { class: "rv-detail-sub" }, `${fest.desc} ${fest.help}`),
        h("button", { class: "button button-primary rv-mini", type: "button", disabled: done || !open || !inTownNow(r),
          onclick: () => villageResult(V.attendFestival(r, sel), fest.name, null) },
          done ? "Déjà fait" : !open ? "De 9 h à 22 h" : inTownNow(r) ? "Participer (4 h)" : "Va sur la place du village")));
    }
    out.push(h("p", { class: "rv-side-note" }, inTownNow(r)
      ? "Tu es au village. Approche-toi d'un habitant et appuie sur Espace (ou touche-le) pour lui parler ou lui offrir l'objet sélectionné. Sortie vers la ferme : à l'ouest."
      : "Le village est au bout du chemin, à l'est de la ferme. Parle aux habitants chaque jour et offre-leur l'objet sélectionné (1 cadeau par jour, ×3 le jour de leur anniversaire). Les cœurs débloquent des scènes et de nouveaux lieux."));
    const list = h("ul", { class: "rv-list rv-npcs" });
    const held = r.inv[sel];
    for (const npc of V.NPCS) {
      const st = V.npcState(r, npc.id);
      const ev = V.nextEvent(r, npc);
      const bday = V.isBirthday(r, npc);
      const t = held && !R.isTool(held.id) ? V.taste(npc, held.id) : null;
      const known = st.pts >= V.PTS_PER_HEART * 2;          // ses goûts sont connus à partir de 2 cœurs
      list.append(h("li", { class: bday ? "is-bday" : "" }, portrait(npc),
        h("div", { class: "rv-shop-text" },
          h("strong", {}, npc.name, bday ? " 🎂" : ""), h("span", {}, npc.role), heartsRow(st.pts),
          h("span", { class: "rv-npc-hint" }, known ? `Adore : ${V.lovedItemsKnown(npc).join(", ")}` : `Anniversaire : ${R.SEASONS[npc.bday[0]].toLowerCase()} ${npc.bday[1]}`)),
        h("div", { class: "rv-npc-acts" },
          h("span", { class: "rv-npc-where" }, `📍 ${npcWhere(r, npc.id)}`),
          h("span", { class: "rv-npc-done" }, `${st.talk ? "💬✓" : "💬"} ${st.gift ? "🎁✓" : "🎁"}`),
          ev ? h("span", { class: "rv-npc-ev" }, "♥ scène dispo") : null)));
      void t;
    }
    out.push(list);
    // expéditions
    out.push(h("h3", { class: "subhead" }, "Lieux de la vallée"),
      h("p", { class: "rv-side-note" }, `Une expédition prend 2 h et de l'énergie (une fois par jour et par lieu, départ avant 22 h). Énergie : ${Math.round(r.energy)}.`));
    const zl = h("ul", { class: "rv-list rv-zones" });
    for (const z of V.ZONES) {
      const open = V.zoneOpen(r, z);
      const went = r.village.today.includes(z.id);
      zl.append(h("li", { class: open ? "" : "is-locked" },
        h("span", { class: "rv-zone-mark" }, open ? "⛰" : "🔒"),
        h("div", { class: "rv-shop-text" }, h("strong", {}, z.name), h("span", {}, open ? `${z.desc} (−${z.energy} énergie)` : `Accès : ${V.zoneLockText(z)}.`)),
        h("button", { class: "button button-secondary rv-mini", type: "button", disabled: !open || went || r.time > V.TRIP_LATEST || r.energy < z.energy,
          onclick: () => { const res = V.explore(r, z.id); if (!res.ok) { say(res.msg, "lose"); return; } villageResult(res, z.name, null); } }, went ? "Fait" : "Partir")));
    }
    out.push(zl);
    // calendrier
    const cal = V.seasonCalendar(r.season);
    out.push(h("h3", { class: "subhead" }, `Calendrier : ${R.SEASONS[r.season].toLowerCase()}`),
      h("ul", { class: "rv-cal" }, ...cal.map((c) => h("li", { class: c.day === r.day ? "is-today" : c.day < r.day ? "is-past" : "" },
        h("b", { style: `color:${c.color}` }, String(c.day)), " ", c.text))));
    return out;
  }

  const toolHelp = (id) => ({
    hoe: "Laboure l'herbe.", can: "Arrose la terre ; se remplit au puits ou à l'étang.", axe: "Coupe branches, arbres et souches ; reprend les objets posés.",
    pick: "Casse pierres et minerais ; reprend les objets posés.", scythe: "Coupe les mauvaises herbes, l'herbe haute (foin) et récolte."
  }[id]);
  const seedHelp = (cropId) => { const c = R.cropById(cropId); return `${c.days} jours · ${c.seasons.map((k) => R.SEASONS[k]).join(", ")}${c.regrow ? ` · repousse en ${c.regrow}` : ""}`; };

  /* ================= Barre du haut et barre rapide ================= */

  function renderHud() {
    const r = S();
    dateEl.textContent = R.dateText(r);
    clockEl.textContent = R.clockText(r.time);
    clockEl.classList.toggle("is-late", r.time >= R.MIDNIGHT);
    weatherEl.textContent = `${R.WEATHER[r.weather].icon} → ${R.WEATHER[r.tomorrow].icon}`;
    weatherEl.title = `Aujourd'hui : ${R.WEATHER[r.weather].name} · demain : ${R.WEATHER[r.tomorrow].name}`;
    goldEl.textContent = fmtShort(r.gold);
    goldEl.title = `${fmt(r.gold)} or`;
    waterEl.textContent = `${r.water} / ${R.canCapacity(r.tools.can)}`;
    const e = Math.max(0, r.energy);
    energyFill.style.width = `${(e / R.MAX_ENERGY) * 100}%`;
    energyFill.classList.toggle("is-low", r.energy < 20);
    energyText.textContent = r.energy <= 0 ? "Épuisé : va dormir ou mange quelque chose" : `Énergie ${Math.round(e)} / ${R.MAX_ENERGY}`;
    for (let i = 0; i < 12; i++) {
      const s = r.inv[i];
      const v = slotEls[i];
      const key = `${s?.id}|${s?.n}|${s?.q}|${i === sel}|${i < r.bag}|${s ? tierOf(s.id) : 0}`;
      if (v.last === key) continue;
      v.last = key;
      v.b.classList.toggle("is-sel", i === sel);
      v.b.disabled = i >= r.bag;
      v.b.title = s ? itemName(s) : "Vide";
      v.img.replaceChildren(...(s ? [icon(s.id)] : []));
      v.count.textContent = s && s.n > 1 ? String(s.n) : "";
      v.b.dataset.q = s?.q ? String(s.q) : "";
    }
    const s = r.inv[sel];
    eatButton.disabled = !s || !R.itemEnergy(s.id, s.q);
  }

  /* ================= Dessin ================= */

  // Teinte de la lumière selon l'heure (multipliée sur toute l'image) : aube dorée, plein jour, coucher orangé, nuit bleue.
  const LIGHT_KEYS = [[360, [255, 206, 165]], [450, [255, 246, 232]], [540, [255, 255, 255]], [1000, [255, 255, 255]], [1080, [255, 214, 160]], [1150, [240, 150, 130]], [1210, [130, 110, 190]], [1290, [66, 68, 140]], [1560, [48, 50, 112]]];
  function lightAt(t, weather) {
    let c = LIGHT_KEYS[LIGHT_KEYS.length - 1][1];
    for (let k = 0; k < LIGHT_KEYS.length - 1; k++) {
      const [t0, a] = LIGHT_KEYS[k], [t1, b] = LIGHT_KEYS[k + 1];
      if (t >= t0 && t <= t1) { const f = (t - t0) / (t1 - t0); c = a.map((v, i) => v + (b[i] - v) * f); break; }
    }
    const w = weather === "rain" ? [205, 210, 228] : weather === "storm" ? [170, 176, 205] : weather === "snow" ? [236, 240, 252] : [255, 255, 255];
    return c.map((v, i) => Math.round((v * w[i]) / 255));
  }

  let ambient = [];
  const clouds = Array.from({ length: 4 }, (_, k) => ({ x: Math.random() * MAP_W * TILE, y: (k + 0.5) * (MAP_H * TILE) / 4, r: 60 + Math.random() * 50 }));

  function updateAmbient(r, dt, now) {
    const night = r.time >= 20 * 60 || r.time < 6 * 60 + 30;
    const want = prefersReducedMotion() ? 0 : night && (r.season === 0 || r.season === 1) && r.weather === "sun" ? 26
      : !night && r.weather === "sun" && r.season !== 3 ? 9 : 0;
    while (ambient.length < want) {
      const kind = night ? "firefly" : r.season === 2 ? "leaf" : r.season === 0 && Math.random() < 0.6 ? "petal" : "butterfly";
      ambient.push({ kind, x: cam.x + Math.random() * viewW, y: cam.y + Math.random() * viewH, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 6, ph: Math.random() * 6, life: 6 + Math.random() * 10, c: ["#ffd23a", "#ff9ad0", "#9ad4ff", "#ffffff"][Math.floor(Math.random() * 4)] });
    }
    if (ambient.length > want) ambient.length = want;
    for (const p of ambient) {
      p.ph += dt; p.life -= dt;
      if (p.kind === "leaf" || p.kind === "petal") { p.x += (8 + Math.sin(p.ph * 1.7) * 10) * dt; p.y += (9 + Math.cos(p.ph) * 3) * dt; }
      else if (p.kind === "butterfly") { p.x += (p.vx + Math.sin(p.ph * 2) * 8) * dt; p.y += (p.vy + Math.cos(p.ph * 3) * 6) * dt; }
      else { p.x += Math.sin(p.ph * 0.8) * 6 * dt; p.y += Math.cos(p.ph * 0.6) * 4 * dt; }
      if (p.life <= 0 || p.x < cam.x - 30 || p.x > cam.x + viewW + 30 || p.y < cam.y - 30 || p.y > cam.y + viewH + 30) { p.x = cam.x + Math.random() * viewW; p.y = cam.y + (p.kind === "leaf" || p.kind === "petal" ? -10 : Math.random() * viewH); p.life = 6 + Math.random() * 10; }
    }
    for (const c of clouds) { c.x += 6 * dt; if (c.x - c.r > MAP_W * TILE) c.x = -c.r; }
  }

  function drawAmbient(ctx2, now) {
    for (const p of ambient) {
      if (p.kind === "firefly") continue;
      ctx2.save(); ctx2.translate(p.x, p.y);
      if (p.kind === "leaf") { ctx2.rotate(p.ph * 2); ctx2.fillStyle = ["#e8842a", "#c85a1e", "#f6b844"][Math.floor(p.ph * 10) % 3]; ctx2.beginPath(); ctx2.ellipse(0, 0, 2.2, 1, 0, 0, 7); ctx2.fill(); }
      else if (p.kind === "petal") { ctx2.rotate(p.ph * 3); ctx2.fillStyle = "#ffc4e0"; ctx2.beginPath(); ctx2.ellipse(0, 0, 1.5, 0.8, 0, 0, 7); ctx2.fill(); }
      else { const w = Math.abs(Math.sin(p.ph * 14)) * 2.2 + 0.4; ctx2.fillStyle = p.c; ctx2.beginPath(); ctx2.ellipse(-w / 2, 0, w / 2, 1.6, 0, 0, 7); ctx2.ellipse(w / 2, 0, w / 2, 1.6, 0, 0, 7); ctx2.fill(); ctx2.fillStyle = "#2a1a1a"; ctx2.fillRect(-0.3, -1.2, 0.6, 2.4); }
      ctx2.restore();
    }
  }

  function draw(now) {
    const r = S();
    const W = board.width, H = board.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0a0a12";
    ctx.fillRect(0, 0, W, H);

    const MW = mapW(r), MH = mapH(r);
    cam.x = Math.max(0, Math.min(MW * TILE - viewW, r.px * TILE - viewW / 2));
    cam.y = Math.max(0, Math.min(MH * TILE - viewH, r.py * TILE - 6 - viewH / 2));
    if (viewW > MW * TILE) cam.x = (MW * TILE - viewW) / 2;
    const ox = Math.round(cam.x * zoom), oy = Math.round(cam.y * zoom);
    ctx.setTransform(zoom, 0, 0, zoom, -ox, -oy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1), x1 = Math.min(MAP_W - 1, Math.ceil((cam.x + viewW) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1), y1 = Math.min(MAP_H - 1, Math.ceil((cam.y + viewH) / TILE) + 2);

    if (inTownNow(r)) { drawTown(r, now); return; }

    // Sol pré-rendu, reflets de l'eau, terre labourée.
    drawGroundLayer(ctx, r.season, r.built.greenhouse, zoom, { x: cam.x - 2, y: cam.y - 2, w: viewW + 4, h: viewH + 4 });
    drawWaterFx(ctx, x0, y0, x1, y1, now, r.season);
    const hasSoil = (x, y) => !!r.soil[R.idx(x, y)];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const soil = r.soil[R.idx(x, y)];
      if (soil) drawSoil(ctx, x, y, soil, r.season, hasSoil);
    }

    // Case visée (sous les objets).
    if (!modal) {
      const t = charge ? { x: charge.x, y: charge.y } : targetTile(r);
      const lvl = charge ? Math.min(r.tools[r.inv[sel]?.id] ?? 0, Math.floor((now - charge.start) / CHARGE_STEP)) : 0;
      const pulse = 0.55 + 0.25 * Math.sin(now / 180);
      for (const p of R.toolArea(t.x, t.y, r.face, lvl)) {
        ctx.fillStyle = `rgba(255,255,255,${0.12 * pulse})`;
        ctx.beginPath(); ctx.roundRect(p.x * TILE + 0.8, p.y * TILE + 0.8, TILE - 1.6, TILE - 1.6, 2.5); ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = "rgba(28,18,34,.55)"; ctx.stroke();
        ctx.lineWidth = 0.7; ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.4 * pulse})`; ctx.stroke();
      }
    }

    // Ombres des nuages (beau temps, en journée).
    if (r.weather === "sun" && r.time < 19 * 60) {
      for (const c of clouds) {
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
        g.addColorStop(0, "rgba(20,30,60,.13)"); g.addColorStop(1, "rgba(20,30,60,0)");
        ctx.fillStyle = g; ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      }
    }

    // Objets triés par leur base (les plus bas passent devant).
    const sprites = [];
    for (let y = y0; y <= Math.min(MAP_H - 1, y1 + 3); y++) for (let x = x0; x <= x1; x++) {
      const i = R.idx(x, y);
      const o = r.obj[i];
      if (o) sprites.push({ y: (y + 1) * TILE - (o.t === "weed" || o.t === "grass" || o.t === "branch" || o.t === "forage" ? 4 : 1), draw: () => drawObject(ctx, x, y, o, r.season, now, { morning: r.time < R.DAY_START + 40 }) });
      const c = r.crops[i];
      if (c) { const st = R.cropStage(r, i); sprites.push({ y: (y + 1) * TILE - 3, draw: () => drawCrop(ctx, x, y, c.c, st.stage, c.dead, now) }); }
    }
    const night = r.time >= 19 * 60 + 30;
    const state = { binCount: r.bin.length, requestOpen: r.request && !r.request.done, shopOpen: R.shopOpen(r) };
    for (const b of R.BUILDINGS) {
      if (b.x * TILE > cam.x + viewW + 32 || (b.x + b.w) * TILE < cam.x - 32 || b.y * TILE > cam.y + viewH + 64 || (b.y + b.h) * TILE < cam.y - 40) continue;
      sprites.push({ y: (b.y + b.h) * TILE, draw: () => drawBuilding(ctx, b, { ...state, built: r.built[b.id] }, r.season, now, night) });
    }
    r.animals.forEach((a, k) => {
      const s = animalPos[k];
      if (s) sprites.push({ y: s.y * TILE, draw: () => drawAnimal(ctx, a.kind, s.x * TILE, s.y * TILE, s.flip, now + k * 333, a.ready) });
    });
    sprites.push({ y: 7 * TILE, draw: () => drawTownDecor(ctx, { t: "poteau", x: 45, y: 6, label: "VILLAGE", dir: 1 }, r.season, now, night, false) });
    const toolId = r.inv[sel] && R.isTool(r.inv[sel].id) ? r.inv[sel].id : null;
    sprites.push({ y: r.py * TILE, draw: () => drawFarmer(ctx, r.px * TILE, r.py * TILE, r.face, walk, swing > 0 ? 1 - swing / 0.22 : 0, toolId, toolId ? tierOf(toolId) : 0) });
    sprites.sort((a, b) => a.y - b.y);
    for (const s of sprites) s.draw();

    if (charge) {
      const max = r.tools[r.inv[sel]?.id] ?? 0;
      const lvl = Math.min(max, Math.floor((now - charge.start) / CHARGE_STEP));
      const pct = Math.min(1, (now - charge.start) / (CHARGE_STEP * Math.max(1, max)));
      ctx.fillStyle = "rgba(28,18,34,.85)"; ctx.beginPath(); ctx.roundRect(r.px * TILE - 11, r.py * TILE - 36, 22, 5, 2); ctx.fill();
      ctx.fillStyle = lvl >= max ? "#fcee0a" : "#00f0ff"; ctx.beginPath(); ctx.roundRect(r.px * TILE - 10, r.py * TILE - 35, 20 * pct, 3, 1.5); ctx.fill();
    }
    if (path && path.length) {
      const p = path[path.length - 1];
      const k = 0.6 + 0.4 * Math.sin(now / 160);
      ctx.strokeStyle = `rgba(0,240,255,${k})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(p.x * TILE + 8, p.y * TILE + 10, 4 + k, 2 + k * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.sparkle && Math.random() < 0.5 ? "#fff" : p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.sparkle ? 0.8 : 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawAmbient(ctx, now);

    drawScreenFx(r, now, ox, oy, false);
  }

  // Le village : sol, bâtiments, décor, habitants et fermier triés par profondeur.
  function drawTown(r, now) {
    const W = board.width, H = board.height;
    const ox = Math.round(cam.x * zoom), oy = Math.round(cam.y * zoom);
    const night = r.time >= 19 * 60 + 30;
    const fest = !!V.festivalToday(r) && r.time >= 9 * 60 && r.time < 22 * 60;
    drawTownGroundLayer(ctx, r.season, zoom, { x: cam.x - 2, y: cam.y - 2, w: viewW + 4, h: viewH + 4 });
    if (!modal) {
      const t = targetTile(r);
      const who = npcAt(t.x, t.y);
      if (who || Tn.townDoorAt(t.x, t.y)) {
        const pulse = 0.55 + 0.25 * Math.sin(now / 180);
        ctx.fillStyle = `rgba(255,255,255,${0.12 * pulse})`; ctx.beginPath(); ctx.roundRect(t.x * TILE + 0.8, t.y * TILE + 0.8, TILE - 1.6, TILE - 1.6, 2.5); ctx.fill();
        ctx.lineWidth = 0.7; ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.4 * pulse})`; ctx.stroke();
      }
    }
    const sprites = [];
    const vis = (x, y, w = 1, h = 1) => !(x * TILE > cam.x + viewW + 48 || (x + w) * TILE < cam.x - 48 || y * TILE > cam.y + viewH + 80 || (y + h) * TILE < cam.y - 60);
    for (const b of Tn.TOWN_BUILDINGS) if (vis(b.x, b.y, b.w, b.h)) sprites.push({ y: (b.y + b.h) * TILE, draw: () => drawTownBuilding(ctx, b, r.season, now, night) });
    for (const d of Tn.TOWN_DECOR) if (vis(d.x, d.y, d.w ?? 1, d.h ?? 1)) sprites.push({ y: (d.y + (d.h ?? 1)) * TILE - (d.t === "banc" || d.t === "massif" || d.t === "feu" ? 6 : 1), draw: () => drawTownDecor(ctx, d, r.season, now, night, fest) });
    for (const n of V.NPCS) {
      const s = npcs[n.id];
      if (!s || s.hidden || !vis(s.x - 1, s.y - 2, 2, 3)) continue;
      sprites.push({ y: s.y * TILE, draw: () => {
        drawPerson(ctx, n.id, Tn.LOOKS[n.id], s.x * TILE, s.y * TILE, s.face, s.walk);
        const near = Math.hypot(r.px - s.x, r.py - s.y) < 2.6;
        const ev = V.nextEvent(r, n), bday = V.isBirthday(r, n);
        const bob = Math.sin(now / 250) * 1.2;
        if (ev || bday) {
          const bx = s.x * TILE, by = s.y * TILE - (near ? 42 : 34) + bob;
          ctx.fillStyle = "rgba(28,18,34,.9)"; ctx.beginPath(); ctx.arc(bx, by, 4.6, 0, 7); ctx.fill();
          ctx.fillStyle = ev ? "#ff5a8a" : "#ffd23a"; ctx.font = "700 7px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ev ? "♥" : "★", bx, by + 0.4);
        }
        if (near) {
          ctx.font = "700 6px Rajdhani, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(28,18,34,.95)"; ctx.lineWidth = 2; ctx.strokeText(n.name, s.x * TILE, s.y * TILE - 31);
          ctx.fillStyle = n.color; ctx.fillText(n.name, s.x * TILE, s.y * TILE - 31);
        }
      } });
    }
    sprites.push({ y: r.py * TILE, draw: () => drawFarmer(ctx, r.px * TILE, r.py * TILE, r.face, walk, 0, null, 0) });
    sprites.sort((a, b) => a.y - b.y);
    for (const s of sprites) s.draw();
    if (fest) drawFestivalDeco(ctx, now);
    if (path && path.length) {
      const p = path[path.length - 1];
      const k = 0.6 + 0.4 * Math.sin(now / 160);
      ctx.strokeStyle = `rgba(0,240,255,${k})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(p.x * TILE + 8, p.y * TILE + 10, 4 + k, 2 + k * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawAmbient(ctx, now);
    drawScreenFx(r, now, ox, oy, true);
  }

  function drawScreenFx(r, now, ox, oy, town) {
    const W = board.width, H = board.height;
    // Écran : pluie / neige, lumière du moment, sources de lumière, vignette.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (r.weather === "rain" || r.weather === "storm" || r.weather === "snow") {
      const snow = r.weather === "snow";
      ctx.strokeStyle = "rgba(190,215,255,.5)";
      ctx.fillStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = Math.max(1, zoom * 0.45);
      ctx.beginPath();
      for (const d of drops) {
        if (snow) { ctx.moveTo(d.x * W + zoom, d.y * H); ctx.arc(d.x * W, d.y * H, zoom * (0.5 + d.w * 0.12), 0, Math.PI * 2); }
        else { ctx.moveTo(d.x * W, d.y * H); ctx.lineTo(d.x * W - 2.5 * zoom, d.y * H + 8 * zoom); }
      }
      if (snow) ctx.fill(); else ctx.stroke();
      if (!snow) { ctx.fillStyle = "rgba(200,225,255,.5)"; for (const d of drops) if (d.y > 0.2 && (d.w * 7 + now / 90) % 9 < 0.6) { ctx.beginPath(); ctx.ellipse(d.x * W, d.y * H + 9 * zoom, 2 * zoom, 0.7 * zoom, 0, 0, 7); ctx.fill(); } }
    }

    const tint = lightAt(r.time, r.weather);
    if (tint.some((v) => v < 254)) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgb(${tint.join(",")})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
    const dark = 1 - (tint[0] + tint[1] + tint[2]) / 765;
    if (dark > 0.2) {
      const k = Math.min(1, (dark - 0.2) / 0.5);
      ctx.globalCompositeOperation = "lighter";
      const glow = (wx, wy, rad, c, a) => {
        const sx = wx * zoom - ox, sy = wy * zoom - oy;
        if (sx < -rad * zoom || sy < -rad * zoom || sx > W + rad * zoom || sy > H + rad * zoom) return;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad * zoom);
        g.addColorStop(0, `rgba(${c},${a * k})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.fillRect(sx - rad * zoom, sy - rad * zoom, rad * 2 * zoom, rad * 2 * zoom);
      };
      if (town) {
        for (const d of Tn.TOWN_DECOR) if (d.t === "lampe") glow(d.x * TILE + 8, d.y * TILE - 12, 34, "255,220,140", 0.5);
        for (const b of Tn.TOWN_BUILDINGS) glow((b.x + b.w / 2) * TILE, (b.y + b.h * 0.6) * TILE, 30, "255,190,90", 0.3);
        glow(37 * TILE + 8, 18 * TILE + 6, 30, "255,140,60", 0.5);
        glow(22 * TILE, 17 * TILE, 40, "255,43,214", 0.18);
      } else {
      const hx = 5 * TILE, hy = 2 * TILE;
      glow(hx + 21, hy + 40, 34, "255,190,90", 0.42); glow(hx + 73, hy + 40, 34, "255,190,90", 0.42); glow(hx + 48, hy + 8, 18, "255,190,90", 0.3);
      glow(hx + 58, hy + 36, 22, "255,200,110", 0.35);
      glow(42 * TILE, 2.6 * TILE, 50, "255,43,214", 0.22); glow(42 * TILE, 3 * TILE, 30, "0,240,255", 0.2);
      if (r.built.coop) glow(26 * TILE + 16, 22 * TILE + 22, 22, "255,200,110", 0.3);
      if (r.built.barn) glow(37 * TILE + 16, 21 * TILE + 22, 22, "255,200,110", 0.3);
      }
      glow(r.px * TILE, r.py * TILE - 8, 46, "255,220,150", 0.32);
      for (const p of ambient) if (p.kind === "firefly") { const b = 0.5 + 0.5 * Math.sin(p.ph * 4); glow(p.x, p.y, 7, "190,255,120", 0.9 * b); }
      ctx.globalCompositeOperation = "source-over";
      for (const p of ambient) if (p.kind === "firefly") { ctx.fillStyle = "rgba(230,255,180,.9)"; ctx.beginPath(); ctx.arc(p.x * zoom - ox, p.y * zoom - oy, zoom * 0.55, 0, 7); ctx.fill(); }
    }
    if (r.weather === "storm" && Math.sin(now / 1700) > 0.995) { ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillRect(0, 0, W, H); }
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(10,6,20,0)"); vg.addColorStop(1, `rgba(10,6,20,${0.28 + dark * 0.3})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    // Petits textes flottants (au-dessus de tout, non teintés).
    ctx.setTransform(zoom, 0, 0, zoom, -ox, -oy);
    ctx.font = "700 7px Rajdhani, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.strokeStyle = "rgba(28,18,34,.95)"; ctx.lineWidth = 2.2; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  /* ================= Boucle ================= */

  function frame(now) {
    rafId = 0;
    if (!active) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const r = S();

    if (!modal) {
      r.time = Math.min(R.DAY_END, r.time + (dt * 1000) / R.REAL_MS_PER_MIN);
      if (r.time >= R.DAY_END) { doSleep(true); }
      else if (r.time >= R.MIDNIGHT && now - lastLate > 60000) { lastLate = now; say("Il est tard… rentre dormir avant 2 h !", "lose"); }
      const moved = move(r, dt);
      walk = moved ? walk + dt * 14 : 0;
      checkTravel(r);
      updateNpcs(r, dt);
      if (actionHeld && !charge && now >= nextAct) { const t = targetTile(r); faceTo(r, t.x, t.y); act(t.x, t.y, 0); nextAct = now + ACT_REPEAT; }
    }
    swing = Math.max(0, swing - dt);
    syncAnimals(r, dt, now);
    updateAmbient(r, dt, now);

    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.life -= dt; }
    particles = particles.filter((p) => p.life > 0);
    for (const f of floaters) { f.y -= 14 * dt; f.life -= dt; }
    floaters = floaters.filter((f) => f.life > 0);
    if (r.weather !== "sun") {
      const snow = r.weather === "snow";
      while (drops.length < (snow ? 90 : 140)) drops.push({ x: Math.random() * 1.1, y: Math.random(), v: snow ? 0.08 + Math.random() * 0.06 : 1.2 + Math.random() * 0.5, w: Math.random() * 6 });
      for (const d of drops) { d.y += d.v * dt; d.x += snow ? Math.sin(now / 900 + d.w) * 0.0006 : -0.25 * d.v * dt; if (d.y > 1) { d.y = -0.05; d.x = Math.random() * 1.1; } }
    } else drops = [];

    draw(now);
    if (now - lastHud > 150) { lastHud = now; renderHud(); if (dirty) { dirty = false; renderSide(); } }
    if (needSave && now - lastSave > SAVE_EVERY) save();
    rafId = window.requestAnimationFrame(frame);
  }

  /* ================= Entrées ================= */

  const KEYMAP = { arrowup: "up", z: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", q: "left", a: "left", arrowright: "right", d: "right" };
  const typing = (e) => e.target instanceof HTMLElement && (e.target.closest("input, textarea, select") || e.target.isContentEditable);

  window.addEventListener("keydown", (e) => {
    if (!active || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (modal) { if (k === "escape") { e.preventDefault(); closeModal(); } return; }
    if (KEYMAP[k]) { e.preventDefault(); keys.add(KEYMAP[k]); useMouse = false; return; }
    if (k === " " || k === "e") {
      e.preventDefault();
      if (!e.repeat && !actionHeld && !charge) { useMouse = false; pressAction(); }
      return;
    }
    if (/^[0-9]$/.test(k)) { e.preventDefault(); selectSlot(k === "0" ? 9 : Number(k) - 1); return; }
    if (k === "-" || k === ")") { selectSlot(10); return; }
    if (k === "=") { selectSlot(11); return; }
    if (k === "r") { e.preventDefault(); eat(); }
  });
  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (KEYMAP[k]) keys.delete(KEYMAP[k]);
    if (k === " " || k === "e") { if (active && !typing(e)) e.preventDefault(); releaseAction(); }
  });
  window.addEventListener("blur", () => { keys.clear(); releaseAction(); });

  function tileFromEvent(e) {
    const rect = board.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (board.width / rect.width);
    const sy = (e.clientY - rect.top) * (board.height / rect.height);
    const wx = (sx + Math.round(cam.x * zoom)) / zoom, wy = (sy + Math.round(cam.y * zoom)) / zoom;
    return { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) };
  }
  board.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { mouseTile = tileFromEvent(e); useMouse = true; } });
  board.addEventListener("pointerleave", () => { mouseTile = null; });
  board.addEventListener("pointerdown", (e) => {
    if (!active || modal || e.button > 0) return;
    e.preventDefault();
    board.focus({ preventScroll: true });
    const r = S();
    const t = tileFromEvent(e);
    if (!inCur(r, t.x, t.y)) return;
    mouseTile = t;
    if (inTownNow(r) && !reach(r, t.x, t.y) && npcAt(t.x, t.y)) { const n = npcAt(t.x, t.y); const s = npcs[n.id]; path = findPath(r, Math.floor(s.x), Math.floor(s.y)); return; }
    if (reach(r, t.x, t.y)) {
      try { board.setPointerCapture(e.pointerId); } catch { /* sans importance */ }
      path = null;
      actTarget = t;
      pressAction();
    } else {
      path = findPath(r, t.x, t.y);
      if (!path) say("On ne peut pas aller là.", "lose");
    }
  });
  const up = () => { if (actionHeld || charge) releaseAction(); };
  board.addEventListener("pointerup", up);
  board.addEventListener("pointercancel", up);
  board.addEventListener("contextmenu", (e) => e.preventDefault());
  board.addEventListener("wheel", (e) => {
    if (!active || modal) return;
    e.preventDefault();
    const r = S();
    const n = Math.min(12, r.bag);
    selectSlot(((sel + (e.deltaY > 0 ? 1 : -1)) % n + n) % n);
  }, { passive: false });

  actionButton.addEventListener("pointerdown", (e) => { e.preventDefault(); useMouse = false; pressAction(); });
  actionButton.addEventListener("pointerup", releaseAction);
  actionButton.addEventListener("pointercancel", releaseAction);
  actionButton.addEventListener("pointerleave", () => { if (actionHeld || charge) releaseAction(); });
  actionButton.addEventListener("click", (e) => { if (e.detail === 0) { pressAction(); releaseAction(); } });

  window.addEventListener("pagehide", () => save(true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) { keys.clear(); save(true); } });
  wallet.subscribe(() => { if (active && modal === "shop") { /* le solde de pièces bleues peut changer */ } });

  resize();
  renderHud();
  renderSide(true);

  return {
    activate() {
      active = true;
      resize();
      renderHud();
      renderSide(true);
      lastFrame = performance.now();
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(frame);
    },
    deactivate() {
      if (!active) return;
      active = false;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      keys.clear();
      charge = null;
      actionHeld = false;
      if (modal) closeModal();
      save(true);
    }
  };
}
