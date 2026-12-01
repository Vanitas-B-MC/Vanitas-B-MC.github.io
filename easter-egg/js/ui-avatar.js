// js/ui-avatar.js — onglet « Personnage » : aperçu du personnage, boutique par emplacement, couleurs, hasard, export PNG.
// Les dessins sont dans avatar-art.js, les prix et la sauvegarde dans avatar.js / wallet.js.

import { drawAvatar, SKINS, COLORS, EYE_COLORS } from "./avatar-art.js";
import { CATALOG, CURRENCIES, RARITIES, SLOTS, itemsOf, owns, reqOf, isFree, lookKey } from "./avatar.js";
import { h, fmtShort } from "./ui.js";

const PALETTES = { colors: { list: COLORS, prefix: "color" }, skins: { list: SKINS, prefix: "skin" }, eyes: { list: EYE_COLORS, prefix: "eye" } };
const BIG = 7;     // agrandissement de l'aperçu principal
const SMALL = 2;   // agrandissement des vignettes

// opts.euro (page Néonville) : { shop() → booléen, money() → €, spend(n) → booléen, priceOf(it) → € ou null }.
// Les éléments se paient alors en euros, et seulement à la boutique (shop() vrai) ; ailleurs on ne fait que s'habiller.
export function createAvatarUI(root, wallet, opts = {}) {
  const euro = opts.euro || null;
  let slot = SLOTS[0].id;
  let preview = null;      // { k, value, key } : élément non possédé essayé sur l'aperçu
  let active = false;
  let lastSig = "";
  let notice = "";

  const av = () => wallet.data.avatar;
  const data = () => wallet.data;
  const balance = (cur) => (cur === "souls" ? data().dungeon.souls : data()[cur]);
  const euroPrice = (it) => (euro ? euro.priceOf(it) : null);
  const canAfford = (it) => (euro ? euro.shop() && euroPrice(it) !== null && euro.money() >= euroPrice(it)
    : !!it.price && balance(it.price.cur) >= it.price.n);
  const priceText = (it) => (euro ? `${euroPrice(it)} €` : `${fmtShort(it.price.n)} ${CURRENCIES[it.price.cur].icon}`);
  const has = (key) => owns(av(), data(), key);

  /* ---------- Structure ---------- */

  const bigCanvas = h("canvas", { class: "av-canvas", role: "img", "aria-label": "Aperçu de ton personnage" });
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
      h("div", { class: "av-frame" }, bigCanvas),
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

  function equip(k, value) {
    preview = null;
    notice = "";
    wallet.avatarEquip(k, value);   // la sauvegarde redessine tout (abonnement plus bas)
    render(true);
  }

  function buy(it, k) {
    const ok = euro
      ? euro.shop() && euroPrice(it) !== null && euro.spend(euroPrice(it)) && wallet.avatarGrant(it.key)
      : wallet.avatarBuy(it.key);
    if (!ok) { notice = euro ? "Pas assez d'euros." : "Pas assez de " + CURRENCIES[it.price.cur].name + "."; render(true); return; }
    notice = `${it.name} débloqué !`;
    wallet.avatarEquip(k, it.id);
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
    wallet.avatarEquipMany(changes);
    render(true);
  }

  function downloadPNG() {
    const c = document.createElement("canvas");
    drawAvatar(c, av().look, 10);
    const a = document.createElement("a");
    a.download = "mon-personnage.png";
    a.href = c.toDataURL("image/png");
    a.click();
  }

  /* ---------- Affichage ---------- */

  const currentLook = () => (preview ? { ...av().look, [preview.k]: preview.value } : av().look);

  function rarityBadge(it) {
    return h("span", { class: `av-rarity av-r-${it.rarity}` }, RARITIES[it.rarity].name);
  }

  // Bouton / état sous une vignette ou une pastille.
  function statusOf(it, k, equipped) {
    if (equipped) return h("span", { class: "av-state av-equipped" }, "Équipé");
    if (has(it.key)) return h("span", { class: "av-state" }, isFree(it) ? "Gratuit" : "Possédé");
    if (it.req) return h("span", { class: "av-state av-locked", title: reqOf(it).text }, `🔒 ${reqOf(it).progress(data())}`);
    if (euro && !euro.shop()) return h("span", { class: "av-state av-locked", title: "À acheter à la boutique Lumen" }, `${priceText(it)} · boutique`);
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
        : euro && !euro.shop()
          ? h("span", { class: "av-req" }, `En vente à la boutique Lumen · ${priceText(it)}`)
          : h("button", { class: "button button-primary av-buy", type: "button", disabled: !canAfford(it), onclick: () => buy(it, k) }, `Acheter · ${priceText(it)}`),
      h("button", { class: "link-button", type: "button", onclick: () => { preview = null; render(true); } }, "Annuler"));
  }

  function renderGrid() {
    const s = SLOTS.find((x) => x.id === slot);
    gridEl.replaceChildren();
    gridEl.hidden = !!s.paletteOnly;
    if (!s.paletteOnly) {
      const items = itemsOf(slot).sort((a, b) => RARITIES[a.rarity].rank - RARITIES[b.rarity].rank);
      for (const it of items) {
        const equipped = av().look[slot] === it.id;
        const thumb = h("canvas", { class: "av-thumb", "aria-hidden": "true" });
        drawAvatar(thumb, { ...av().look, [slot]: it.id }, SMALL);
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
    const k = s.color || s.id;
    for (const c of pal.list) {
      const it = CATALOG.get(`${pal.prefix}:${c.id}`);
      const equipped = av().look[k] === c.id;
      const sw = h("div", {
        class: `av-swatch av-r-${it.rarity}${equipped ? " is-equipped" : ""}${preview?.key === it.key ? " is-preview" : ""}${has(it.key) ? "" : " is-locked"}`,
        role: "button", tabindex: "0", "aria-pressed": String(equipped), title: it.name,
        onclick: () => pick(it, k),
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(it, k); } }
      },
      h("span", { class: "av-dot", style: `background: linear-gradient(135deg, ${c.c[2] || c.c[0]} 0 30%, ${c.c[0]} 30% 70%, ${c.c[1]} 70%)` }),
      h("span", { class: "av-name" }, it.name),
      statusOf(it, k, equipped));
      paletteEl.append(sw);
    }
  }

  function renderInfo() {
    if (euro) balancesEl.replaceChildren(h("span", { class: "av-bal av-bal-euro" }, `${Math.floor(euro.money())} €`, h("span", { class: "visually-hidden" }, " en poche")));
    else balancesEl.replaceChildren(...Object.entries(CURRENCIES).map(([cur, c]) =>
      h("span", { class: `av-bal av-bal-${cur}` }, `${c.icon} ${fmtShort(balance(cur))}`, h("span", { class: "visually-hidden" }, ` ${c.name}`))));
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
    const flags = [...items, ...pal].map((it) => (has(it.key) ? 2 : canAfford(it) ? 1 : 0)).join("");
    return JSON.stringify([av(), flags, preview?.key, slot, euro ? euro.shop() : 0]);
  }

  function render(force = false) {
    if (!active) return;
    renderInfo();
    const sig = signature();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    for (const b of tabsEl.children) {
      const on = b.dataset.slot === slot;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    }
    drawAvatar(bigCanvas, currentLook(), BIG);
    renderPreviewBar();
    renderGrid();
  }

  wallet.subscribe(() => render());

  return {
    activate() { active = true; render(true); },
    deactivate() { active = false; preview = null; }
  };
}
