// js/ui-perso.js — page secrète « Personnage » : aperçu (corps + portrait animés), boutique par emplacement, couleurs, hasard, export PNG.
// Les dessins sont dans perso-art.js, les prix et la sauvegarde dans avatar.js / wallet.js.

import { drawAvatar, drawPortrait, render, GRADIENTS, GRAD_MODES, loadAvatarAssets, assetsReady, lookReady, loadLook, loadSlot, SKINS, COLORS, EYE_COLORS } from "./perso-art.js";
import { CATALOG, RARITIES, SLOTS, itemsOf, owns, reqOf, isFree, lookKey } from "./perso.js";
import { h, fmtShort } from "./ui.js";

const PALETTES = { colors: { list: COLORS, prefix: "color" }, skins: { list: SKINS, prefix: "skin" }, eyes: { list: EYE_COLORS, prefix: "eye" } };
const BIG = 4;     // agrandissement de l'aperçu (corps ≈ 664 px de haut)
const SMALL = 1;   // vignettes : dessinées à taille réelle puis agrandies en CSS
// Emplacements dont la vignette montre le portrait (gros plan) plutôt que le corps entier.
const PORTRAIT_SLOTS = new Set(["hair", "eyes", "mouth", "head", "face"]);

// store : sauvegarde du personnage (perso-store.js) ; opts.shop() : vrai si on est dans la boutique (achats possibles).
export function createPersoUI(root, wallet, store, opts = {}) {
  const inShop = () => !!opts.shop?.();
  let slot = SLOTS[0].id;
  let preview = null;      // { k, value, key } : élément non possédé essayé sur l'aperçu
  let active = false;
  let lastSig = "";
  let notice = "";
  // Animation de repos : clignement des yeux de temps en temps (la respiration est désactivée).
  const anim = { frame: 0, blink: 0, nextBreath: 0, nextBlink: 0, blinkEnd: 0, timer: 0 };
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const av = () => store.state;
  const data = () => wallet.data;
  // Les prix sont en euros de Néonville (voir perso-store.js) ; pas de prix = gratuit, exploit ou tenue de travail.
  const canAfford = (it) => store.canAfford(it);
  const priceText = (it) => `${fmtShort(store.priceOf(it))} €`;
  const has = (key) => owns(av(), data(), key);

  /* ---------- Structure ---------- */

  const bigCanvas = h("canvas", { class: "av-canvas", role: "img", "aria-label": "Aperçu de ton personnage en pied" });
  const portraitCanvas = h("canvas", { class: "av-portrait", role: "img", "aria-label": "Portrait de ton personnage" });
  const previewBar = h("div", { class: "av-preview-bar", hidden: true });
  const balancesEl = h("p", { class: "av-balances" });
  const collectionEl = h("p", { class: "av-collection" });
  const noticeEl = h("p", { class: "av-notice", role: "status" });
  const tabsEl = h("div", { class: "av-tabs", role: "tablist", "aria-label": "Emplacements" });
  const gridEl = h("div", { class: "av-grid" });
  const paletteTitle = h("h3", { class: "subhead av-subhead", hidden: true }, "Couleur");
  const paletteEl = h("div", { class: "av-palette" });

  const randomBtn = h("button", { class: "button button-secondary", type: "button", onclick: randomize }, "Hasard");
  const pngBtn = h("button", { class: "button button-secondary", type: "button", onclick: downloadPNG }, "Télécharger en PNG");

  root.append(h("div", { class: "av-layout" },
    h("div", { class: "av-stage chamfer" },
      h("div", { class: "av-frame" }, bigCanvas, portraitCanvas),
      previewBar,
      h("div", { class: "av-actions" }, randomBtn, pngBtn),
      balancesEl, collectionEl, noticeEl),
    h("div", { class: "av-shop" }, tabsEl, gridEl, paletteTitle, paletteEl)));

  for (const s of SLOTS) {
    tabsEl.append(h("button", {
      class: "av-tab", type: "button", role: "tab", "data-slot": s.id,
      onclick: () => { slot = s.id; preview = null; notice = ""; render(true); }
    }, s.name));
  }

  /* ---------- Actions ---------- */

  // Un haut ou un bas retire l'ensemble porté (qui les cachait).
  const outfitOff = (k) => ((k === "top" || k === "bottom") && av().look.outfit !== "aucun" ? { outfit: "aucun" } : {});

  function equip(k, value) {
    preview = null;
    notice = "";
    const extra = outfitOff(k);
    if (extra.outfit) store.equipMany({ [k]: value, ...extra });
    else store.equip(k, value);   // la sauvegarde redessine tout (abonnement plus bas)
    render(true);
  }

  function buy(it, k) {
    if (!inShop()) { notice = "Les vêtements s'achètent à la boutique Lumen (centre commercial)."; render(true); return; }
    if (!store.buy(it.key)) { notice = "Pas assez d'argent."; render(true); return; }
    notice = `${it.name} débloqué !`;
    store.equipMany({ [k]: it.id, ...outfitOff(k) });
    preview = null;
    render(true);
  }

  // Clic sur un élément : on l'équipe s'il est possédé, sinon on l'essaie sur l'aperçu.
  function pick(it, k) {
    if (has(it.key)) { equip(k, it.id); return; }
    preview = preview?.key === it.key ? null : { k, value: it.id, key: it.key };
    notice = "";
    render(true);
  }

  function randomize() {
    const changes = {};
    const choose = (list) => list[Math.floor(Math.random() * list.length)];
    for (const s of SLOTS) {
      if (!s.paletteOnly) {
        const mine = itemsOf(s.id).filter((it) => has(it.key));
        if (mine.length) changes[s.id] = choose(mine).id;
      }
      if (s.palette) {
        const pal = PALETTES[s.palette];
        const mine = pal.list.filter((c) => has(`${pal.prefix}:${c.id}`));
        if (mine.length) changes[s.color || s.id] = choose(mine).id;
      }
    }
    // Moins d'accessoires partout à la fois : la moitié du temps, pas d'accessoire sur la tête ou le visage.
    if (Math.random() < 0.5) changes.head = "aucun";
    if (Math.random() < 0.6) changes.face = "aucun";
    preview = null;
    store.equipMany(changes);
    render(true);
  }

  function downloadPNG() {
    // Corps et portrait côte à côte, agrandis ×4.
    const S = 4, gap = 8;
    const b = render(av().look, "body"), p = render(av().look, "portrait");
    const c = document.createElement("canvas");
    c.width = (b.w + p.w) * S + gap; c.height = Math.max(b.h, p.h) * S;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    [[b, 0], [p, b.w * S + gap]].forEach(([V, x]) => {
      const t = document.createElement("canvas"); t.width = V.w; t.height = V.h;
      t.getContext("2d").putImageData(new ImageData(V.buf, V.w, V.h), 0, 0);
      ctx.drawImage(t, x, 0, V.w * S, V.h * S);
    });
    const a = document.createElement("a");
    a.download = "mon-oc.png";
    a.href = c.toDataURL("image/png");
    a.click();
  }

  /* ---------- Affichage ---------- */

  const currentLook = () => (preview ? { ...av().look, ...outfitOff(preview.k), [preview.k]: preview.value } : av().look);

  function rarityBadge(it) {
    return h("span", { class: `av-rarity av-r-${it.rarity}` }, RARITIES[it.rarity].name);
  }

  // Bouton / état sous une vignette ou une pastille.
  function statusOf(it, k, equipped) {
    if (equipped) return h("span", { class: "av-state av-equipped" }, "Équipé");
    if (has(it.key)) return h("span", { class: "av-state" }, isFree(it) ? "Gratuit" : "Possédé");
    if (it.req) return h("span", { class: "av-state av-locked", title: reqOf(it).text }, `🔒 ${reqOf(it).progress(data())}`);
    if (it.job) return h("span", { class: "av-state av-locked", title: "Donnée par un employeur" }, "🔒 Tenue de travail");
    if (!inShop()) return h("span", { class: "av-state" }, `${priceText(it)} · en boutique`);
    return h("button", {
      class: "button button-primary av-buy", type: "button", disabled: !canAfford(it),
      onclick: (e) => { e.stopPropagation(); buy(it, k); }
    }, priceText(it));
  }

  function renderPreviewBar() {
    previewBar.replaceChildren();
    previewBar.hidden = !preview;
    if (!preview) return;
    const it = CATALOG.get(preview.key);
    const k = preview.k;
    previewBar.append(
      h("span", {}, "Essai : ", h("strong", {}, it.name), " ", rarityBadge(it)),
      it.req
        ? h("span", { class: "av-req" }, `🔒 ${reqOf(it).text} (${reqOf(it).progress(data())})`)
        : it.job ? h("span", { class: "av-req" }, "🔒 Donnée quand on est embauché·e")
        : !inShop() ? h("span", { class: "av-req" }, `${priceText(it)} · à acheter à la boutique Lumen`)
        : h("button", { class: "button button-primary av-buy", type: "button", disabled: !canAfford(it), onclick: () => buy(it, k) }, `Acheter · ${priceText(it)}`),
      h("button", { class: "link-button", type: "button", onclick: () => { preview = null; render(true); } }, "Annuler"));
  }

  const slotsLoaded = new Set();
  function renderGrid() {
    const s = SLOTS.find((x) => x.id === slot);
    // Les vignettes de cet onglet ont besoin de leurs images : chargées à la première ouverture.
    if (!slotsLoaded.has(slot)) {
      const want = slot;
      loadSlot(want).then(() => { slotsLoaded.add(want); if (active && slot === want) render(true); }, () => {});
    }
    gridEl.replaceChildren();
    gridEl.hidden = !!s.paletteOnly;
    if (!s.paletteOnly) {
      const items = itemsOf(slot).sort((a, b) => RARITIES[a.rarity].rank - RARITIES[b.rarity].rank);
      for (const it of items) {
        const equipped = av().look[slot] === it.id;
        const pv = PORTRAIT_SLOTS.has(slot);
        const thumb = h("canvas", { class: `av-thumb${pv ? " av-thumb-portrait" : ""}`, "aria-hidden": "true" });
        (pv ? drawPortrait : drawAvatar)(thumb, { ...av().look, ...outfitOff(slot), [slot]: it.id }, SMALL);
        const card = h("div", {
          class: `av-card av-r-${it.rarity}${equipped ? " is-equipped" : ""}${preview?.key === it.key ? " is-preview" : ""}${has(it.key) ? "" : " is-locked"}`,
          role: "button", tabindex: "0", "aria-pressed": String(equipped),
          title: it.req ? reqOf(it).text : it.name,
          onclick: () => pick(it, slot),
          onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(it, slot); } }
        }, thumb, h("span", { class: "av-name" }, it.name), rarityBadge(it), statusOf(it, slot, equipped));
        gridEl.append(card);
      }
    }

    // Couleurs de l'emplacement.
    paletteEl.replaceChildren();
    paletteTitle.hidden = !s.palette;
    if (!s.palette) return;
    paletteTitle.textContent = s.paletteOnly ? "Teinte" : "Couleur";
    const pal = PALETTES[s.palette];
    const swatches = (k, target) => {
      for (const c of pal.list) {
        const it = CATALOG.get(`${pal.prefix}:${c.id}`);
        const equipped = av().look[k] === c.id;
        const sw = h("div", {
          class: `av-swatch av-r-${it.rarity}${equipped ? " is-equipped" : ""}${preview?.key === it.key && preview?.k === k ? " is-preview" : ""}${has(it.key) ? "" : " is-locked"}`,
          role: "button", tabindex: "0", "aria-pressed": String(equipped), title: it.name,
          onclick: () => pick(it, k),
          onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(it, k); } }
        },
        h("span", { class: "av-dot", style: `background: linear-gradient(135deg, ${c.c[2] || c.c[0]} 0 30%, ${c.c[0]} 30% 70%, ${c.c[1]} 70%)` }),
        h("span", { class: "av-name" }, it.name),
        statusOf(it, k, equipped));
        target.append(sw);
      }
    };
    swatches(s.color || s.id, paletteEl);

    // Dégradé : style de fondu + 2e couleur.
    const g = GRADIENTS[s.id];
    if (!g) return;
    const mode = av().look[g.mode] || "aucun";
    const chips = h("div", { class: "av-grad-modes", role: "group", "aria-label": "Style de dégradé" });
    for (const [id, m] of Object.entries(GRAD_MODES)) {
      if (m.eyesOnly && s.id !== "eyes") continue;
      const on = mode === id;
      chips.append(h("button", { class: `av-tab av-chip${on ? " is-active" : ""}`, type: "button", "aria-pressed": String(on), onclick: () => equip(g.mode, id) }, m.name));
    }
    paletteEl.append(h("h3", { class: "subhead av-subhead av-grad-title" }, "Dégradé"), chips);
    if (mode !== "aucun") {
      paletteEl.append(h("h3", { class: "subhead av-subhead av-grad-title" }, mode === "hetero" ? "Couleur de l'œil droit" : "2e couleur"));
      const second = h("div", { class: "av-palette av-palette-2" });
      swatches(g.color2, second);
      paletteEl.append(second);
    }
  }

  function renderInfo() {
    balancesEl.replaceChildren(h("span", { class: "av-bal av-bal-credits" }, `${fmtShort(store.money())} €`),
      h("span", { class: "av-bal" }, `Style ${store.style()}`), h("span", { class: "av-bal" }, inShop() ? "Boutique Lumen" : "Garde-robe"));
    const all = [...CATALOG.values()];
    const got = all.filter((it) => has(it.key)).length;
    collectionEl.textContent = `Collection : ${got} / ${all.length}`;
    noticeEl.textContent = notice;
  }

  // Ce qui change l'affichage de la boutique (sans les soldes exacts, qui bougent sans arrêt avec le Clicker).
  function signature() {
    const items = slot === "skin" ? [] : itemsOf(slot);
    const s = SLOTS.find((x) => x.id === slot);
    const pal = s.palette ? PALETTES[s.palette].list.map((c) => CATALOG.get(`${PALETTES[s.palette].prefix}:${c.id}`)) : [];
    const flags = [...items, ...pal].map((it) => (has(it.key) ? 2 : canAfford(it) ? 1 : 0)).join("") + inShop();
    return JSON.stringify([av(), flags, preview?.key, slot]);
  }

  function drawStage() {
    const look = currentLook();
    if (!lookReady(look)) loadLook(look).then(() => { if (active) drawStage(); }, () => {});
    drawAvatar(bigCanvas, currentLook(), BIG, anim.frame, anim.blink);
    drawPortrait(portraitCanvas, currentLook(), BIG, anim.frame, anim.blink);
  }

  function tick() {
    const now = performance.now();
    let changed = false;
    // Pas de respiration : le corps bouge mais pas les vêtements dessinés, ça décalait certains habits.
    if (anim.blink && now >= anim.blinkEnd) { anim.blink = 0; changed = true; }
    if (!anim.blink && now >= anim.nextBlink) { anim.blink = 1; anim.blinkEnd = now + 150; anim.nextBlink = now + 2500 + Math.random() * 3500; changed = true; }
    if (changed) drawStage();
  }

  function render(force = false) {
    if (!active) return;
    if (!assetsReady()) {
      noticeEl.textContent = "Chargement du personnage…";
      loadAvatarAssets().then(() => render(true), () => { noticeEl.textContent = "Impossible de charger les images du personnage."; });
      return;
    }
    renderInfo();
    const sig = signature();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    for (const b of tabsEl.children) {
      const on = b.dataset.slot === slot;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    }
    drawStage();
    renderPreviewBar();
    renderGrid();
  }

  store.subscribe(() => render());

  return {
    activate() {
      active = true;
      render(true);
      if (!reduced && !anim.timer) anim.timer = setInterval(() => { if (assetsReady()) tick(); }, 60);
    },
    deactivate() { active = false; preview = null; clearInterval(anim.timer); anim.timer = 0; }
  };
}
