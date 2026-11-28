// js/ui-garden.js — interface de « Potager Néon » (défense de couloirs façon Plants vs. Zombies 2).
// Écrans : carte des mondes (+ améliorations, almanach) → choix des plantes → partie → résultat.
// La logique est dans garden.js ; les dessins dans garden-art.js.

import * as G from "./garden.js";
import { W, H, BX, BY, CW, CH, cellX, rowY, xPx, renderBackground, drawPlant, plantIcon, drawEnemy, enemyIcon, drawProj, drawSun, drawDrop, drawMower, drawTomb, drawFx } from "./garden-art.js";
import { h, fmt, fmtShort, prefersReducedMotion, scrollToPlay } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const SEED = "🌱";

// Les icônes de plantes sont dessinées une fois puis réutilisées comme images (la barre se redessine souvent).
const iconCache = new Map();
function icon(id, size) {
  const key = `${id}|${size}`;
  if (!iconCache.has(key)) iconCache.set(key, plantIcon(id, size).toDataURL());
  return h("img", { class: "gd-ico", src: iconCache.get(key), width: String(size), height: String(size), alt: "" });
}
const STAR = "★";

export function createGardenUI(root, wallet) {
  const save = () => wallet.data.garden || (wallet.data.garden = G.freshGarden());
  const persist = () => wallet.saveGarden();

  let screen = "map";            // map | select | play
  let tab = "worlds";            // worlds | shop | almanac
  let worldTab = 0;
  let active = false;
  let def = null;                // niveau choisi
  let chosen = [];
  let game = null;
  let result = null;
  let notice = "";

  const wrap = h("div", { class: "gd" });
  root.append(wrap);
  wrap.state = () => game;   // lecture depuis la console (débogage) : document.querySelector(".gd").state()
  const fill = (...nodes) => wrap.replaceChildren(...nodes.flat().filter(Boolean));

  /* =========================================================
     CARTE DES MONDES
  ========================================================= */

  function renderMap() {
    stopLoop();
    const s = save();
    const stars = G.totalStars(s);
    const maxStars = G.WORLDS.length * G.LEVELS_PER_WORLD * 3;
    const tabs = [["worlds", "Mondes"], ["shop", "Améliorations"], ["almanac", "Almanach"]];
    fill(
      h("div", { class: "gd-head chamfer" },
        h("p", { class: "gd-lead" }, "Défends ton potager sur les toits : pose des plantes, récolte les photons qui tombent du ciel, et donne du Nitro aux plantes pour déclencher leur super-pouvoir. Les rôdeurs ne doivent pas atteindre la maison !"),
        h("div", { class: "gd-stats" },
          h("span", {}, h("b", { class: "gd-seed" }, `${SEED} ${fmt(s.seeds)}`), " graines"),
          h("span", {}, h("b", { class: "gd-star" }, `${STAR} ${stars}`), ` / ${maxStars} étoiles`),
          h("span", {}, `${s.unlocked.length} / ${G.PLANT_IDS.length} plantes`),
          s.best ? h("span", {}, `Zone sans fin : ${s.best} vagues`) : null)),
      h("div", { class: "tt-tabs", role: "tablist" }, tabs.map(([id, label]) =>
        h("button", { class: `tt-tab${tab === id ? " is-active" : ""}`, type: "button", role: "tab", "aria-selected": String(tab === id), onclick: () => { tab = id; notice = ""; renderMap(); } }, label))),
      notice ? h("p", { class: "tt-notice", role: "status" }, notice) : null,
      tab === "worlds" ? renderWorlds() : tab === "shop" ? renderShop() : renderAlmanac());
  }

  function renderWorlds() {
    const s = save();
    const worldOpen = (w) => G.levelOpen(s, w, 0);
    const w = worldTab;
    const world = G.WORLDS[w];
    return h("div", { class: "gd-worlds" },
      h("div", { class: "gd-world-tabs" }, G.WORLDS.map((wd, k) =>
        h("button", { class: `gd-world-tab${k === w ? " is-active" : ""}`, type: "button", style: `--wc:${wd.color}`, disabled: !worldOpen(k), onclick: () => { worldTab = k; renderMap(); } },
          h("span", {}, worldOpen(k) ? wd.name : "🔒 ???"),
          h("small", {}, `${STAR} ${Array.from({ length: G.LEVELS_PER_WORLD }, (_, i) => s.stars[G.levelKey(k, i)] || 0).reduce((a, b) => a + b, 0)} / ${G.LEVELS_PER_WORLD * 3}`)))),
      h("section", { class: "gd-world chamfer", style: `--wc:${world.color}` },
        h("h3", { class: "subhead" }, world.name),
        h("p", { class: "gd-world-desc" }, world.desc),
        h("ol", { class: "gd-levels" }, Array.from({ length: G.LEVELS_PER_WORLD }, (_, i) => {
          const open = G.levelOpen(s, w, i);
          const st = s.stars[G.levelKey(w, i)] || 0;
          const type = world.types[i];
          const unlock = world.unlock[i];
          return h("li", {},
            h("button", { class: `gd-level${st ? " is-done" : ""}${type === "boss" ? " is-boss" : ""}`, type: "button", disabled: !open, onclick: () => openLevel(G.levelDef(w, i)) },
              h("span", { class: "gd-level-n" }, type === "boss" ? "☠" : String(i + 1)),
              h("span", { class: "gd-level-type" }, { normal: "", last: "Dernier rempart", belt: "Tapis roulant", boss: "Boss" }[type]),
              h("span", { class: "gd-level-stars", "aria-label": `${st} étoile(s)` }, [0, 1, 2].map((k) => h("span", { class: k < st ? "is-on" : "" }, STAR))),
              unlock && !s.unlocked.includes(unlock) ? h("span", { class: "gd-level-gift" }, `🎁 ${G.PLANTS[unlock].name}`) : null));
        }))),
      h("section", { class: "gd-endless chamfer" },
        h("div", {}, h("h3", { class: "subhead" }, "Zone sans fin"), h("p", { class: "hint" }, G.endlessOpen(s) ? `Des vagues infinies, de plus en plus dures. Record : ${s.best} vagues. Rapporte des crédits selon le nombre de vagues tenues.` : "Se débloque en battant le boss du Toit-terrasse.")),
        h("button", { class: "button button-primary", type: "button", disabled: !G.endlessOpen(s), onclick: () => openLevel(G.endlessDef()) }, "Jouer")));
  }

  function renderShop() {
    const s = save();
    const buy = (cost, fn, label) => h("button", { class: "button button-secondary tt-small", type: "button", disabled: s.seeds < cost, onclick: () => { if (s.seeds < cost) return; s.seeds -= cost; fn(); persist(); notice = label; renderMap(); } }, `${SEED} ${cost}`);
    const rows = [
      ["Emplacement de plante", `Emporte ${s.slots + 1} plantes au lieu de ${s.slots}.`, s.slots >= 8 ? null : buy(G.SLOT_COSTS[s.slots - 6], () => { s.slots += 1; }, "Nouvel emplacement !"), `${s.slots} / 8`],
      ["Réserve de photons", "+25 photons au début de chaque niveau.", s.sunUp >= G.SUN_UP_MAX ? null : buy(G.sunUpCost(s.sunUp), () => { s.sunUp += 1; }, "Réserve augmentée."), `+${s.sunUp * 25}`],
      ["Nitro de départ", "Commence chaque niveau avec 1 Nitro de plus.", s.nitroUp >= G.NITRO_UP_MAX ? null : buy(G.nitroUpCost(s.nitroUp), () => { s.nitroUp += 1; }, "Nitro de départ +1."), `${s.nitroUp} / ${G.NITRO_UP_MAX}`],
      ["Aimant à photons", "Ramasse tout seul les photons et le Nitro.", s.magnet ? null : buy(G.MAGNET_COST, () => { s.magnet = true; }, "Aimant installé !"), s.magnet ? "Installé" : "—"]
    ];
    const premium = G.PLANT_IDS.filter((id) => G.PLANTS[id].premium);
    return h("div", { class: "gd-shop" },
      h("p", { class: "game-rules" }, `Les graines ${SEED} se gagnent en finissant des niveaux (plus à la première victoire et pour chaque nouvelle étoile) et dans la Zone sans fin.`),
      h("ul", { class: "gd-upgrades" }, rows.map(([name, desc, btn, state]) =>
        h("li", { class: "chamfer" }, h("div", {}, h("strong", {}, name), h("p", { class: "hint" }, desc)), h("span", { class: "gd-up-state" }, state), btn || h("span", { class: "tt-muted" }, "Max")))),
      h("h3", { class: "subhead" }, "Niveaux des plantes"),
      h("p", { class: "hint" }, "Chaque niveau : +15 % de dégâts et de PV (production un peu plus rapide pour les Héliofleurs)."),
      h("ul", { class: "gd-plant-ups" }, s.unlocked.map((id) => {
        const lvl = G.plantLevel(s, id);
        const cost = G.levelCost(lvl);
        return h("li", { class: "chamfer" }, icon(id, 48), h("div", {}, h("strong", {}, G.PLANTS[id].name), h("div", { class: "gd-pips" }, Array.from({ length: G.LEVEL_MAX }, (_, k) => h("span", { class: k < lvl ? "is-on" : "" })))),
          lvl >= G.LEVEL_MAX ? h("span", { class: "tt-muted" }, "Max") : buy(cost, () => { s.lvl[id] = lvl + 1; }, `${G.PLANTS[id].name} passe niveau ${lvl + 1} !`));
      })),
      h("h3", { class: "subhead" }, "Plantes premium (pièces bleues)"),
      h("ul", { class: "gd-plant-ups" }, premium.map((id) => {
        const P = G.PLANTS[id];
        const owned = s.unlocked.includes(id);
        return h("li", { class: "chamfer" }, icon(id, 48), h("div", {}, h("strong", {}, P.name), h("p", { class: "hint" }, P.desc)),
          owned ? h("span", { class: "tt-muted" }, "Possédée") : h("button", { class: "button button-secondary tt-small", type: "button", disabled: wallet.blue < P.premium, onclick: () => { if (!wallet.spendBlue(P.premium)) return; s.unlocked.push(id); persist(); notice = `${P.name} rejoint ton potager !`; renderMap(); } }, `${P.premium} pièces bleues`));
      })));
  }

  function renderAlmanac() {
    const s = save();
    return h("div", { class: "gd-almanac" },
      h("h3", { class: "subhead" }, "Plantes"),
      h("ul", { class: "gd-alm-grid" }, G.PLANT_IDS.map((id) => {
        const P = G.PLANTS[id];
        const known = s.unlocked.includes(id);
        return h("li", { class: `chamfer${known ? "" : " is-locked"}` }, known ? icon(id, 64) : h("span", { class: "gd-q" }, "?"),
          h("div", {}, h("strong", {}, known ? P.name : "???"),
            known ? h("p", { class: "gd-meta" }, `${P.cost} photons · recharge ${P.cd} s · ${P.hp} PV`) : null,
            h("p", { class: "hint" }, known ? P.desc : "Pas encore débloquée."),
            known && P.boost !== "—" ? h("p", { class: "gd-boost" }, `Nitro : ${P.boost}`) : null));
      })),
      h("h3", { class: "subhead" }, "Rôdeurs"),
      h("ul", { class: "gd-alm-grid" }, G.ENEMY_IDS.map((id) => {
        const E = G.ENEMIES[id];
        const known = s.seen.includes(id);
        return h("li", { class: `chamfer${known ? "" : " is-locked"}` }, known ? enemyIcon(id, 64) : h("span", { class: "gd-q" }, "?"),
          h("div", {}, h("strong", {}, known ? E.name : "???"),
            known ? h("p", { class: "gd-meta" }, `${E.hp + (E.armor || 0) + (E.shield || 0)} PV · vitesse ${E.speed}`) : null,
            h("p", { class: "hint" }, known ? E.desc : "Pas encore rencontré.")));
      })));
  }

  /* =========================================================
     CHOIX DES PLANTES
  ========================================================= */

  function openLevel(d) {
    def = d;
    const s = save();
    chosen = (s.last.length ? s.last : G.STARTER_PLANTS).filter((id) => s.unlocked.includes(id)).slice(0, s.slots);
    if (!chosen.length) chosen = s.unlocked.slice(0, s.slots);
    screen = "select";
    renderSelect();
  }

  function renderSelect() {
    const s = save();
    const enemies = d => [...new Set(d.type === "endless" ? d.pool : d.boss ? [...d.pool, "boss"] : d.waves.flatMap((w) => w.list))];
    const toggle = (id) => {
      if (chosen.includes(id)) chosen = chosen.filter((x) => x !== id);
      else if (chosen.length < s.slots) chosen.push(id);
      renderSelect();
    };
    const info = [];
    if (def.type === "last") info.push("Dernier rempart : pas de photons du ciel. Tu as une grosse réserve pour tout préparer, puis tu lances les vagues quand tu es prêt.");
    if (def.belt) info.push("Tapis roulant : les plantes arrivent toutes seules sur le tapis, gratuitement. Pas besoin de choisir.");
    if (def.boss) info.push("Boss : le Méga-Rôdeur change de ligne, invoque des renforts et tire des missiles sur tes plantes. Abats-le pour gagner.");
    if (def.tombs.length) info.push("Des bornes de pierre bloquent les tirs droits (les tirs en cloche passent). Tempêtes de sable : certains rôdeurs surgissent au milieu.");
    if (Object.keys(def.tiles).length) info.push("Dalles d'énergie : un Nitro sur une plante posée sur ◆ ou ● profite à toutes les plantes du même symbole.");
    if (def.lanes.length < 5) info.push(`Seulement ${def.lanes.length === 1 ? "une ligne" : "trois lignes"} de terrain dans ce niveau.`);
    fill(
      h("div", { class: "gd-select" },
        h("div", { class: "gd-select-head chamfer" },
          h("div", {},
            h("h3", { class: "subhead" }, def.name),
            info.map((t) => h("p", { class: "hint" }, t)),
            def.challenge ? h("p", { class: "gd-chal" }, `${STAR} ${STAR} ${STAR} : gagner · sans faucheuse · ${G.challengeText(def.challenge)}`) : null),
          h("div", { class: "gd-foes" }, h("span", { class: "gd-meta" }, "Rôdeurs attendus"), h("div", {}, enemies(def).map((id) => h("span", { class: "gd-foe", title: G.ENEMIES[id].name }, enemyIcon(id, 44)))))),
        def.belt ? null : h("div", { class: "gd-slots" }, Array.from({ length: s.slots }, (_, k) => {
          const id = chosen[k];
          return h("button", { class: `gd-slot${id ? " is-full" : ""}`, type: "button", disabled: !id, onclick: () => id && toggle(id) }, id ? icon(id, 46) : null, id ? h("span", {}, G.PLANTS[id].cost) : null);
        })),
        def.belt ? null : h("ul", { class: "gd-pick" }, s.unlocked.map((id) => {
          const P = G.PLANTS[id];
          const on = chosen.includes(id);
          return h("li", {}, h("button", { class: `gd-pick-card${on ? " is-on" : ""}`, type: "button", "aria-pressed": String(on), title: P.desc, onclick: () => toggle(id) },
            icon(id, 56), h("strong", {}, P.name), h("span", { class: "gd-cost" }, `☀ ${P.cost}`), G.plantLevel(s, id) > 1 ? h("span", { class: "gd-lvl" }, `Niv. ${G.plantLevel(s, id)}`) : null));
        })),
        h("div", { class: "gd-select-actions" },
          h("button", { class: "button button-secondary", type: "button", onclick: () => { screen = "map"; renderMap(); } }, "◀ Retour"),
          h("button", { class: "button button-primary", type: "button", disabled: !def.belt && !chosen.length, onclick: start }, "C'est parti !"))));
  }

  /* =========================================================
     PARTIE
  ========================================================= */

  const canvas = h("canvas", { class: "gd-canvas", width: String(W), height: String(H), "aria-label": "Terrain de jeu" });
  const ctx = canvas.getContext("2d");
  let bg = null;
  let sel = null;                // { kind: "card"|"belt"|"shovel"|"nitro", id, i }
  let hover = null;              // { r, c, x, y } en px canvas
  let paused = false;
  let speed = 1;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let banner = null;
  const bar = h("div", { class: "gd-bar" });
  const sunEl = h("div", { class: "gd-sun" });
  const cardsEl = h("div", { class: "gd-cards" });
  const tools = h("div", { class: "gd-tools" });
  const prog = h("div", { class: "gd-prog" });
  const bannerEl = h("div", { class: "gd-banner", hidden: true });
  const overlay = h("div", { class: "gd-overlay", hidden: true });
  const stage = h("div", { class: "gd-stage" }, canvas, bannerEl, overlay);

  function start() {
    const s = save();
    if (!def.belt) { s.last = chosen.slice(); persist(); }
    game = G.createGame(def, s, def.belt ? [] : chosen);
    bg = renderBackground(def);
    sel = null; paused = false; result = null; speed = 1; acc = 0;
    screen = "play";
    fill(h("div", { class: "gd-play" }, bar, stage, prog, h("p", { class: "hint gd-help" }, "Clique une plante puis une case. Touche les photons pour les ramasser. Raccourcis : 1-8 plantes · X pelle · N Nitro · Espace pause · Échap annuler.")));
    overlay.hidden = true;
    buildBar();
    if (def.type === "last") showBanner("Prépare ta défense, puis lance les vagues !", 0);
    else showBanner(def.boss ? "Le boss approche…" : "Prépare-toi !", 2.2);
    startLoop();
    scrollToPlay(bar);
    if (!window.matchMedia("(max-width: 760px)").matches) {
      // la barre du portefeuille reste collée en haut de l'écran : on s'arrête juste en dessous
      const sticky = document.getElementById("wallet-bar");
      const offset = sticky && getComputedStyle(sticky).position === "sticky" ? sticky.getBoundingClientRect().bottom + 8 : 8;
      window.scrollTo({ top: Math.max(0, bar.getBoundingClientRect().top + window.scrollY - offset), behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  }

  function buildBar() {
    bar.replaceChildren(sunEl, cardsEl, tools);
    renderBar(true);
  }

  let lastBarKey = "";
  function renderBar(force = false) {
    const g = game;
    const key = [Math.floor(g.sun), g.nitro, sel?.kind, sel?.id, sel?.i, paused, speed, g.belt?.join(","), g.cards.map((k) => (k.cd > 0 ? Math.ceil(k.cd * 4) : 0) + (g.sun >= G.PLANTS[k.id].cost ? "y" : "n")).join(""), g.ready].join("|");
    if (!force && key === lastBarKey) return;
    lastBarKey = key;
    sunEl.replaceChildren(h("span", { class: "gd-sun-ico", "aria-hidden": "true" }, "☀"), h("strong", {}, def.belt ? "—" : fmt(Math.floor(g.sun))));
    if (g.belt) {
      cardsEl.replaceChildren(h("div", { class: "gd-belt" }, g.belt.map((id, i) => cardBtn(id, { belt: i }))));
    } else {
      cardsEl.replaceChildren(...g.cards.map((k, i) => cardBtn(k.id, { card: k, index: i })));
    }
    tools.replaceChildren(...[
      h("button", { class: `gd-tool${sel?.kind === "nitro" ? " is-sel" : ""}`, type: "button", disabled: g.nitro <= 0, title: "Nitro : choisis-le puis touche une plante (N)", onclick: () => select({ kind: "nitro" }) }, h("span", { class: "gd-nitro" }, "N"), ` ×${g.nitro}`),
      h("button", { class: `gd-tool${sel?.kind === "shovel" ? " is-sel" : ""}`, type: "button", title: "Pelle : retire une plante (X)", onclick: () => select({ kind: "shovel" }) }, "⛏"),
      !g.ready ? h("button", { class: "button button-primary tt-small", type: "button", onclick: () => { G.startLastStand(g); showBanner("Ils arrivent !", 2); } }, "Prêt !") : null,
      h("button", { class: "gd-tool", type: "button", title: "Vitesse", onclick: () => { speed = speed === 1 ? 2 : 1; renderBar(true); } }, speed === 2 ? "▶▶ ×2" : "▶ ×1"),
      h("button", { class: "gd-tool", type: "button", title: "Pause (Espace)", onclick: togglePause }, paused ? "▶" : "❚❚"),
      document.fullscreenEnabled ? h("button", { class: "gd-tool", type: "button", title: "Plein écran (sur téléphone, tourne-le en paysage)", onclick: toggleFullscreen }, "⛶") : null,
      h("button", { class: "gd-tool", type: "button", title: "Abandonner", onclick: () => { paused = true; askQuit(); } }, "✕")].filter(Boolean));
  }

  function cardBtn(id, { card = null, index = 0, belt = -1 }) {
    const P = G.PLANTS[id];
    const isBelt = belt >= 0;
    const ready = isBelt || (card.cd <= 0 && game.sun >= P.cost);
    const cdPct = card && card.cd > 0 ? (card.cd / P.cd) * 100 : 0;
    const selected = isBelt ? sel?.kind === "belt" && sel.i === belt : sel?.kind === "card" && sel.id === id;
    return h("button", {
      class: `gd-card${ready ? "" : " is-off"}${selected ? " is-sel" : ""}`, type: "button", title: `${P.name} — ${P.desc}`,
      style: `--cd:${cdPct}%`, onclick: () => select(isBelt ? { kind: "belt", id, i: belt } : { kind: "card", id })
    }, icon(id, 44), isBelt ? null : h("span", { class: "gd-card-cost" }, P.cost), isBelt ? null : h("span", { class: "gd-card-key" }, String(index + 1)));
  }

  function select(s) {
    if (!game || game.over) return;
    if (sel && sel.kind === s.kind && sel.id === s.id && sel.i === s.i) sel = null;
    else sel = s;
    renderBar(true);
  }

  function toggleFullscreen() {
    const el = wrap.querySelector(".gd-play");
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    el?.requestFullscreen?.().then(() => window.screen?.orientation?.lock?.("landscape").catch(() => {})).catch(() => {});
  }

  function togglePause() { if (game && !game.over) { paused = !paused; renderBar(true); if (!paused) overlay.hidden = true; } }

  function askQuit() {
    overlay.hidden = false;
    overlay.replaceChildren(h("div", { class: "gd-dialog chamfer" },
      h("h3", { class: "subhead" }, "Abandonner le niveau ?"),
      h("p", { class: "hint" }, "La partie en cours sera perdue."),
      h("div", { class: "gd-select-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { overlay.hidden = true; paused = false; renderBar(true); } }, "Continuer"),
        h("button", { class: "button button-primary", type: "button", onclick: () => { stopLoop(); game = null; screen = "map"; renderMap(); } }, "Abandonner"))));
  }

  function showBanner(text, dur = 2.5) {
    banner = { text, until: dur ? performance.now() + dur * 1000 : Infinity };
    bannerEl.textContent = text;
    bannerEl.hidden = false;
    bannerEl.classList.remove("is-on");
    void bannerEl.offsetWidth;
    bannerEl.classList.add("is-on");
  }

  /* ---------- Boucle ---------- */

  function startLoop() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function frame(now) {
    raf = 0;
    if (!active || screen !== "play" || !game) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (!paused && !game.over) {
      acc += dt * speed;
      const STEP = 1 / 60;
      let n = 0;
      while (acc >= STEP && n < 12) { G.step(game, STEP); acc -= STEP; n++; }
      handleEvents();
    }
    if (banner && now > banner.until) { bannerEl.hidden = true; banner = null; }
    draw();
    renderBar();
    renderProgress();
    if (game.over && !result) finish();
    raf = requestAnimationFrame(frame);
  }

  function handleEvents() {
    for (const ev of game.ev) {
      if (ev.k === "flag") showBanner(ev.last ? "Dernière vague !" : "Une grosse vague approche !", 2.6);
      else if (ev.k === "storm") showBanner("Tempête de sable !", 2);
      else if (ev.k === "boss") showBanner("Le Méga-Rôdeur arrive !", 2.6);
      else if (ev.k === "mower") showBanner("Faucheuse !", 1.2);
    }
    game.ev.length = 0;
  }

  function renderProgress() {
    const g = game;
    const pct = Math.round(G.waveProgress(g) * 100);
    const key = `${pct}|${g.wave}`;
    if (prog.dataset.key === key) return;
    prog.dataset.key = key;
    const label = def.boss ? (g.boss ? `Boss : ${Math.max(0, Math.round(g.boss.hp))} PV` : "Le boss arrive…")
      : def.type === "endless" ? `Vague ${Math.max(0, g.wave + 1)}` : `Vague ${Math.max(0, g.wave + 1)} / ${def.waves.length}`;
    const flags = def.waves.map((wv, i) => (wv.flag ? h("span", { class: "gd-flag", style: `left:${((i + 1) / def.waves.length) * 100}%` }, "⚑") : null));
    prog.replaceChildren(...[h("span", { class: "gd-prog-label" }, `${def.name} · ${label}`),
      def.type === "endless" ? null : h("div", { class: `gd-prog-bar${def.boss ? " is-boss" : ""}` }, h("span", { style: `width:${pct}%` }), flags)].filter(Boolean));
  }

  /* ---------- Dessin ---------- */

  function draw() {
    const g = game;
    const t = g.t;
    ctx.drawImage(bg, 0, 0);
    for (let r = 0; r < G.ROWS; r++) {
      if (g.mowers[r] && def.lanes.includes(r)) drawMower(ctx, r);
      for (let c = 0; c < G.COLS; c++) if (g.tombs[r][c]) drawTomb(ctx, r, c, g.tombs[r][c]);
    }
    // aperçu de la case visée
    if (hover && sel && !g.over) {
      const { r, c } = hover;
      if (r >= 0 && r < G.ROWS && c >= 0 && c < G.COLS) {
        let ok = true;
        if (sel.kind === "card") ok = !G.canPlant(g, sel.id, r, c);
        else if (sel.kind === "belt") ok = !G.canPlant(g, sel.id, r, c, true);
        else ok = !!g.plants[r][c];
        ctx.fillStyle = ok ? "rgba(255,255,255,.18)" : "rgba(255,42,109,.18)";
        ctx.fillRect(cellX(c), rowY(r), CW, CH);
        if (ok && (sel.kind === "card" || sel.kind === "belt")) { ctx.globalAlpha = 0.45; drawPlant(ctx, sel.id, cellX(c) + CW / 2, rowY(r) + CH - 8, t); ctx.globalAlpha = 1; }
      }
    }
    // plantes et rôdeurs, ligne par ligne (de haut en bas)
    for (let r = 0; r < G.ROWS; r++) {
      for (let c = 0; c < G.COLS; c++) { const p = g.plants[r][c]; if (p) drawPlant(ctx, p.id, cellX(c) + CW / 2, rowY(r) + CH - 8, t, p); }
      const list = g.enemies.filter((e) => e.r === r).sort((a, b) => b.x - a.x);
      for (const e of list) drawEnemy(ctx, e, t);
    }
    for (const sw of g.sweeps) drawMower(ctx, sw.r, sw.x);
    for (const pr of g.projs) drawProj(ctx, pr, t);
    for (const f of g.fx) drawFx(ctx, f, t);
    for (const d of g.drops) drawDrop(ctx, d, t);
    for (const s of g.suns) drawSun(ctx, s, t);
    if (paused && !g.over) {
      ctx.fillStyle = "rgba(5,3,10,.55)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fcee0a"; ctx.font = "bold 44px sans-serif"; ctx.textAlign = "center"; ctx.fillText("PAUSE", W / 2, H / 2);
    }
  }

  /* ---------- Clics sur le terrain ---------- */

  function toCanvas(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * W;
    const y = ((ev.clientY - rect.top) / rect.height) * H;
    return { x, y, c: Math.floor((x - BX) / CW), r: Math.floor((y - BY) / CH) };
  }

  function pickupAt(x, y, radius = 34) {
    const g = game;
    let took = false;
    for (const s of g.suns) {
      if (s.t > g.t) continue;
      const sx = xPx(s.x), sy = BY + s.y * CH + 30;
      if (Math.hypot(sx - x, sy - y) < radius) took = G.collectSun(g, s) || took;
    }
    for (const d of g.drops) {
      const dx = xPx(d.x), dy = rowY(d.r) + CH - 30;
      if (Math.hypot(dx - x, dy - y) < radius) took = G.collectDrop(g, d) || took;
    }
    return took;
  }

  canvas.addEventListener("pointerdown", (ev) => {
    if (!game || game.over || paused) return;
    const p = toCanvas(ev);
    if (pickupAt(p.x, p.y, ev.pointerType === "mouse" ? 34 : 46)) return;
    const { r, c } = p;
    if (r < 0 || r >= G.ROWS || c < 0 || c >= G.COLS || !sel) return;
    let ok = false;
    if (sel.kind === "card") ok = G.plant(game, sel.id, r, c);
    else if (sel.kind === "belt") ok = G.plant(game, sel.id, r, c, sel.i);
    else if (sel.kind === "shovel") ok = G.shovel(game, r, c);
    else if (sel.kind === "nitro") ok = G.useNitro(game, r, c);
    if (ok) { sel = null; renderBar(true); }
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!game) return;
    hover = toCanvas(ev);
    if (ev.pointerType === "mouse" && !paused && !game.over) pickupAt(hover.x, hover.y, 24);   // survoler un photon le ramasse
  });
  canvas.addEventListener("pointerleave", () => { hover = null; });

  document.addEventListener("keydown", (ev) => {
    if (!active || screen !== "play" || !game || game.over) return;
    if (ev.target instanceof Element && ev.target.closest("input, textarea, select")) return;
    const k = ev.key.toLowerCase();
    if (/^[1-8]$/.test(k)) {
      const i = Number(k) - 1;
      if (game.belt) { if (game.belt[i]) select({ kind: "belt", id: game.belt[i], i }); }
      else if (game.cards[i]) select({ kind: "card", id: game.cards[i].id });
      ev.preventDefault();
    } else if (k === "x") { select({ kind: "shovel" }); ev.preventDefault(); }
    else if (k === "n") { if (game.nitro > 0) select({ kind: "nitro" }); ev.preventDefault(); }
    else if (k === " ") { togglePause(); ev.preventDefault(); }
    else if (k === "escape") { sel = null; renderBar(true); }
  });

  /* ---------- Fin de niveau ---------- */

  function finish() {
    const g = game;
    const s = save();
    const info = G.finishLevel(s, g);
    let credits = 0;
    if (info.endless || info.win) {
      credits = Math.round(info.creditBase + wealthBonus(wallet.credits, info.creditPct));
      if (credits > 0) wallet.addCredits(credits);
    }
    persist();
    result = info;
    const next = info.win && def.i >= 0 ? (def.i + 1 < G.LEVELS_PER_WORLD ? [def.w, def.i + 1] : def.w + 1 < G.WORLDS.length ? [def.w + 1, 0] : null) : null;
    const title = info.endless ? `${info.waves} vague${info.waves > 1 ? "s" : ""} tenue${info.waves > 1 ? "s" : ""}` : info.win ? "Victoire !" : "Les rôdeurs ont mangé ton cerveau…";
    overlay.hidden = false;
    overlay.replaceChildren(h("div", { class: `gd-dialog chamfer ${info.win || info.endless ? "is-win" : "is-lose"}` },
      h("h3", { class: "gd-result-title" }, title),
      info.win ? h("div", { class: "gd-result-stars" }, info.starList.map((on, k) => h("span", { class: on ? "is-on" : "", title: ["Gagner", "Sans faucheuse", def.challenge ? G.challengeText(def.challenge) : ""][k] }, STAR))) : null,
      info.win ? h("ul", { class: "gd-result-list" },
        h("li", {}, `${info.starList[1] ? "✓" : "✗"} Aucune faucheuse utilisée`),
        def.challenge ? h("li", {}, `${info.starList[2] ? "✓" : "✗"} ${G.challengeText(def.challenge)}`) : null) : null,
      info.record ? h("p", { class: "gd-chal" }, "Nouveau record !") : null,
      info.unlock ? h("div", { class: "gd-unlock" }, icon(info.unlock, 72), h("div", {}, h("strong", {}, "Nouvelle plante !"), h("p", {}, G.PLANTS[info.unlock].name), h("p", { class: "hint" }, G.PLANTS[info.unlock].desc))) : null,
      (info.win || info.endless) ? h("p", { class: "gd-rewards" }, `+${fmt(info.seeds)} ${SEED} graines`, credits ? ` · +${fmtShort(credits)} crédits` : "") : h("p", { class: "hint" }, "Astuce : plus d'Héliofleurs au début, des murs devant, et garde le Nitro pour les grosses vagues."),
      h("div", { class: "gd-select-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { stopLoop(); game = null; screen = "map"; renderMap(); } }, "Carte"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { screen = "select"; stopLoop(); renderSelect(); } }, "Rejouer"),
        next && G.levelOpen(s, ...next) ? h("button", { class: "button button-primary", type: "button", onclick: () => { stopLoop(); if (next[1] === 0) worldTab = next[0]; openLevel(G.levelDef(...next)); } }, "Niveau suivant") : null)));
    overlay.querySelector(".button-primary, .button")?.focus({ preventScroll: true });
  }

  /* =========================================================
     ACTIVATION
  ========================================================= */

  function render() {
    if (screen === "play" && game) { startLoop(); return; }
    if (screen === "select") { renderSelect(); return; }
    renderMap();
  }

  renderMap();

  return {
    activate() { active = true; render(); },
    deactivate() {
      active = false;
      if (screen === "play" && game && !game.over) { paused = true; renderBar(true); }
      stopLoop();
    }
  };
}
