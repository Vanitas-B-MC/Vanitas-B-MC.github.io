// js/ui-poker.js — interface de « Main Chromée » (la logique est dans poker.js, les implants dans poker-implants.js).
//
// L'écran change selon la phase de la partie : choix du deck (aucune partie), choix de la manche, manche en cours,
// gains, boutique, paquet booster ouvert, fin de partie. Toute la partie est dans wallet.data.poker.run et sauvegardée
// après chaque action. Le score d'une main est animé carte par carte (clic sur la table pour accélérer).

import * as P from "./poker.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RARITY_FILTERS = [
  { id: "all", name: "Tous" }, { id: 1, name: "Communs" }, { id: 2, name: "Peu communs" }, { id: 3, name: "Rares" },
  { id: 5, name: "Épiques" }, { id: 4, name: "Légendaires" }, { id: 6, name: "Exotiques" }, { id: 7, name: "Bonbons" }, { id: 8, name: "Maudits" }
];
const ORIGIN = (id) => (id.startsWith("cr_") ? "Cryptid" : id.startsWith("v_") ? "Balatro" : "Main Chromée");

export function createPokerUI(root, wallet) {
  let active = false;
  let selected = [];             // ids des cartes sélectionnées
  let busy = false;              // animation en cours : on bloque les actions
  let fast = false;              // clic pendant l'animation : on accélère
  let toast = "";
  let anim = null;               // { cards, scoring, chips, mult, text, hi, held }
  let showHands = false;
  let showDeck = false;
  let showGuide = false;
  let showVouchers = false;
  let deckChoice = "neon";
  let summary = null;            // écran de fin : récompenses déjà versées
  let collection = null;         // { filter, origin, q } : collection ouverte depuis le menu

  const save = () => wallet.savePoker();
  const sv = () => wallet.data.poker;
  const run = () => sv().run;
  const big = (n) => (Math.abs(n) >= 1e63 ? P.fmtNum(n) : fmtShort(n));

  /* ---------- Petits morceaux ---------- */

  function cardEl(c, { onclick, sel = false, dim = false, hi = false, small = false, extra = "" } = {}) {
    const suit = P.SUITS[c.s];
    const stone = P.isStone(c);
    const cls = `pk-card${c.e ? ` e-${c.e}` : ""}${c.ed ? ` ed-${c.ed}` : ""}${sel ? " is-sel" : ""}${dim ? " is-dim" : ""}${hi ? " is-hi" : ""}${small ? " is-small" : ""}${extra}`;
    const bits = [c.e ? P.ENH[c.e].name : "", c.ed ? P.EDITIONS[c.ed].name : "", c.sl ? P.SEALS[c.sl].name : "", c.pb ? `+${c.pb} jetons` : ""].filter(Boolean);
    const label = `${P.cardName(c)}${bits.length ? ` (${bits.join(", ")})` : ""}`;
    const tip = [label, c.e ? P.ENH[c.e].text : "", c.ed ? P.EDITIONS[c.ed].text : "", c.sl ? P.SEALS[c.sl].text : ""].filter(Boolean).join(" — ");
    const kids = [
      stone ? h("span", { class: "pk-rank" }, "▧") : h("span", { class: "pk-rank" }, P.rankLabel(c.r), h("small", {}, P.isWild(c) ? "✱" : suit.sym)),
      h("span", { class: "pk-suit", "aria-hidden": "true" }, stone ? "◼" : P.isWild(c) ? "✱" : suit.sym),
      c.e ? h("span", { class: "pk-enh" }, P.ENH[c.e].name) : null,
      c.sl ? h("span", { class: `pk-seal s-${c.sl}`, "aria-hidden": "true" }) : null
    ];
    const props = { class: cls, style: `--sc:${stone ? "#a9a9b8" : suit.color}`, title: tip, "aria-label": label };
    if (onclick) return h("button", { ...props, type: "button", onclick, "aria-pressed": String(sel) }, kids);
    return h("div", props, kids);
  }

  function badges(j) {
    const out = [];
    if (j.ed) out.push(h("span", { class: `pk-badge ed-${j.ed}`, title: P.EDITIONS[j.ed].text }, P.EDITIONS[j.ed].name));
    if (j.st) for (const k of Object.keys(j.st)) out.push(h("span", { class: `pk-badge st-${k}`, title: P.STICKERS[k].text }, P.STICKERS[k].name + (k === "p" ? ` ${Math.max(0, j.pr ?? 5)}` : "")));
    if (j.abs?.length) out.push(h("span", { class: "pk-badge", title: j.abs.map((id) => P.implantById(id)?.name).join(", ") }, `+${j.abs.length} effet(s)`));
    return out.length ? h("span", { class: "pk-badges" }, out) : null;
  }

  function implantEl(j, k, { shop = false, hi = false, jam = false } = {}) {
    const def = P.implantById(j.id);
    const r = run();
    const value = def.value ? def.value(j, r) : "";
    const text = P.implantText(def, j);
    const off = j.off;
    return h("div", { class: `pk-joker r${def.rarity}${j.ed ? ` ed-${j.ed}` : ""}${hi ? " is-hi" : ""}${jam || off ? " is-jam" : ""}`, title: `${def.name} (${P.RARITY[def.rarity].name}) — ${text}` },
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
      h("span", { class: "pk-jname" }, def.name),
      h("span", { class: "pk-jtext" }, text),
      value ? h("span", { class: "pk-jval" }, value) : null,
      badges(j),
      jam ? h("span", { class: "pk-jval is-bad" }, "désactivé") : null,
      off ? h("span", { class: "pk-jval is-bad" }, j.poss ? "possédé" : "éteint") : null,
      shop ? null : h("span", { class: "pk-jact" },
        h("button", { class: "pk-mini", type: "button", title: "Déplacer à gauche", disabled: busy || k === 0, onclick: () => { P.moveImplant(r, k, -1); save(); render(); } }, "◀"),
        h("button", { class: "pk-mini", type: "button", title: "Déplacer à droite", disabled: busy || k === r.jokers.length - 1, onclick: () => { P.moveImplant(r, k, 1); save(); render(); } }, "▶"),
        h("button", { class: "pk-mini is-sell", type: "button", disabled: busy || j.st?.e, title: j.st?.e ? "Éternel : invendable" : "", onclick: () => {
          if (!window.confirm(`Revendre ${def.name} pour ${P.sellPrice(j)} €$ ?`)) return;
          const n = P.sellImplant(r, k);
          if (n >= 0) say(`${def.name} revendu : +${n} €$`);
          selected = selected.filter((cid) => r.hand.includes(cid));
          save(); render();
        } }, j.st?.e ? "Éternel" : `Vendre ${P.sellPrice(j)}`))
    );
  }

  function consEl(c, k) {
    const r = run();
    const def = P.consById(c.id);
    const usable = !busy && P.canUse(r, c.id, selected);
    const need = P.needText(def);
    return h("div", { class: `pk-cons k-${def.kind}${c.neg ? " ed-neg" : ""}` },
      h("span", { class: "pk-kind" }, `${P.CONS_KIND[def.kind]}${c.neg ? " · Négatif" : ""}${c.u > 1 ? ` · ${c.u} utilisations` : ""}`),
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
      h("span", { class: "pk-jname" }, def.name),
      h("span", { class: "pk-jtext" }, def.text),
      need ? h("span", { class: "pk-jval" }, need) : null,
      h("span", { class: "pk-jact" },
        h("button", { class: "pk-mini is-use", type: "button", disabled: !usable, onclick: () => {
          const msg = P.useCons(r, k, selected);
          if (msg) { selected = selected.filter((cid) => r.hand.includes(cid)); say(msg); save(); render(); }
        } }, "Utiliser"),
        h("button", { class: "pk-mini is-sell", type: "button", disabled: busy, onclick: () => { const n = P.sellCons(r, k); say(`+${n} €$`); save(); render(); } }, `Vendre ${P.consSellPrice(c)}`))
    );
  }

  function say(text) { toast = text; }

  /* ---------- Barre d'infos ---------- */

  function hud() {
    const r = run();
    const blind = P.BLINDS[r.blind];
    const boss = r.blind === 2 ? P.currentBoss(r) : null;
    const inRound = r.phase === "play" || !!anim;      // pendant l'animation, on reste sur la manche
    return h("div", { class: "pk-hud chamfer" },
      h("p", {}, "Mise ", h("strong", {}, `${r.ante}${r.endless ? "" : ` / ${P.FINAL_ANTE}`}`)),
      h("p", {}, inRound ? (boss ? boss.name : blind.name) : "—"),
      h("p", {}, "Objectif ", h("strong", {}, inRound ? big(r.target) : "—")),
      h("p", { class: "pk-hud-score" }, "Score ", h("strong", {}, inRound ? big(shownScore()) : "—")),
      h("p", { class: "pk-hud-hands" }, "Mains ", h("strong", {}, inRound ? r.hands : "—")),
      h("p", { class: "pk-hud-disc" }, "Défausses ", h("strong", {}, inRound ? r.discards : "—")),
      h("p", { class: "pk-hud-money" }, h("strong", {}, `${r.money} €$`))
    );
  }

  function implantsRow() {
    const r = run();
    const jamIndex = anim?.jam ?? -1;
    return h("div", { class: "pk-row" },
      h("div", { class: "pk-zone pk-implants" },
        h("p", { class: "pk-zone-title" }, `Implants ${P.usedSlots(r)} / ${P.maxJokers(r)}`),
        h("div", { class: "pk-jokers" },
          r.jokers.length ? r.jokers.map((j, k) => implantEl(j, k, { hi: anim?.joker === k, jam: jamIndex === k })) : h("p", { class: "pk-empty" }, "Aucun implant : achète-en à la boutique."))),
      h("div", { class: "pk-zone pk-conszone" },
        h("p", { class: "pk-zone-title" }, `Consommables ${P.usedCons(r)} / ${P.consSlots(r)}`),
        h("div", { class: "pk-jokers" },
          r.cons.length ? r.cons.map((c, k) => consEl(c, k)) : h("p", { class: "pk-empty" }, "Patchs, Hacks, Spectres et Codes.")))
    );
  }

  function toolsRow() {
    const r = run();
    return h("div", { class: "pk-tools" },
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showHands), onclick: () => { showHands = !showHands; render(); } }, "Mains de poker"),
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showDeck), onclick: () => { showDeck = !showDeck; render(); } }, `Deck (${r.deck.length})`),
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showGuide), onclick: () => { showGuide = !showGuide; render(); } }, "Guide"),
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showVouchers), onclick: () => { showVouchers = !showVouchers; render(); } }, `Bons d'achat (${r.vouchers.length})`),
      h("button", { class: "button button-secondary pk-small", type: "button", onclick: abandon }, "Abandonner"),
      showVouchers ? ownedVouchers() : null,
      showHands ? handsTable() : null,
      showDeck ? deckView() : null,
      showGuide ? guideView() : null
    );
  }

  function voucherEl(v, extra = null, cls = "") {
    return h("div", { class: `pk-shopitem pk-voucher${cls}`, title: `${v.name} — ${v.text}` },
      h("span", { class: "pk-kind" }, `Bon d'achat · ${v.origin}`),
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, v.icon),
      h("span", { class: "pk-jname" }, v.name),
      h("span", { class: "pk-jtext" }, v.text),
      v.req ? h("span", { class: "pk-jval" }, `Après : ${P.voucherById(v.req).name}`) : null,
      extra);
  }
  function ownedVouchers() {
    const r = run();
    return h("div", { class: "pk-deckview" },
      r.vouchers.length ? h("div", { class: "pk-shopgrid" }, r.vouchers.map((id) => voucherEl(P.voucherById(id))))
        : h("p", { class: "pk-note" }, "Aucun bon d'achat : la boutique en propose un nouveau à chaque mise."));
  }

  function handsTable() {
    const r = run();
    return h("table", { class: "pk-table" },
      h("thead", {}, h("tr", {}, h("th", {}, "Main"), h("th", {}, "Niv."), h("th", {}, "Jetons × multi"), h("th", {}, "Jouée"))),
      h("tbody", {}, [...P.HANDS].reverse().filter((x) => P.handVisible(r, x.id)).map((x) => {
        const b = P.handBase(r, x.id);
        return h("tr", {}, h("td", {}, x.name), h("td", {}, b.level), h("td", {}, `${P.fmtNum(b.chips)} × ${P.fmtNum(b.mult)}`), h("td", {}, r.played[x.id] || 0));
      })),
      h("caption", { class: "pk-note" }, "Des mains secrètes (Full couleur, Quintuple couleur, Rempart, Chaos total, Paire ultime…) apparaissent quand tu les joues."));
  }

  function deckView() {
    const r = run();
    const sorted = [...r.deck].sort((a, b) => P.isStone(a) - P.isStone(b) || a.s - b.s || b.r - a.r);
    const inDraw = new Set(r.phase === "play" ? r.draw : r.deck.map((c) => c.id));
    return h("div", { class: "pk-deckview" },
      h("p", { class: "pk-note" }, r.phase === "play" ? `${r.draw.length} cartes restent dans la pioche (les cartes grisées sont déjà sorties).` : "Tout ton deck :"),
      P.SUITS.map((s) => h("div", { class: "pk-deckline" },
        sorted.filter((c) => c.s === s.id && !P.isStone(c)).map((c) => cardEl(c, { small: true, dim: !inDraw.has(c.id) })))),
      sorted.some(P.isStone) ? h("div", { class: "pk-deckline" }, sorted.filter(P.isStone).map((c) => cardEl(c, { small: true, dim: !inDraw.has(c.id) }))) : null);
  }

  function guideView() {
    const list = (title, obj) => h("div", { class: "pk-guidecol" }, h("h4", {}, title), h("ul", {}, Object.values(obj).map((x) => h("li", {}, h("strong", {}, x.name), ` : ${x.text}`))));
    return h("div", { class: "pk-guide" },
      list("Améliorations", P.ENH), list("Éditions", P.EDITIONS), list("Sceaux", P.SEALS), list("Autocollants", P.STICKERS),
      h("p", { class: "pk-note" }, "Opérateurs : +jetons, +multi, ×multi, ×jetons et ^multi (exposant, venu de Cryptid). Les implants Négatifs ne prennent pas d'emplacement. Le Spectre « L'Âme » donne un implant légendaire, « Passerelle » un exotique."));
  }

  /* ---------- Écrans ---------- */

  function menuView() {
    const st = sv().stats;
    if (collection) return collectionView();
    return h("div", { class: "pk-menu" },
      h("p", { class: "game-rules" },
        "Joue des mains de poker pour atteindre l'objectif de chaque manche. Score = jetons × multi. ",
        `${P.IMPLANTS.length} implants (dont tous les jokers du mod Cryptid), des Patchs, Hacks, Spectres et Codes, des paquets booster, des éditions et des sceaux. `,
        "Bats les 8 boss pour gagner des pièces bleues ; chaque partie rapporte des crédits selon la mise atteinte."),
      h("h3", { class: "subhead" }, "Choisis ton deck"),
      h("div", { class: "pk-decks" }, P.DECKS.map((d) => {
        const owned = sv().decks.includes(d.id);
        return h("div", { class: `pk-deck chamfer${deckChoice === d.id ? " is-sel" : ""}${owned ? "" : " is-locked"}` },
          h("span", { class: "pk-jname" }, d.name),
          h("span", { class: "pk-jtext" }, d.text),
          owned
            ? h("button", { class: "button button-secondary pk-small", type: "button", "aria-pressed": String(deckChoice === d.id), onclick: () => { deckChoice = d.id; render(); } }, deckChoice === d.id ? "Choisi" : "Choisir")
            : h("button", { class: "button button-secondary pk-small", type: "button", disabled: wallet.blue < d.unlock, onclick: () => {
              if (!wallet.spendBlue(d.unlock)) return;
              sv().decks.push(d.id); deckChoice = d.id; save(); render();
            } }, `Débloquer · ${d.unlock} ●`));
      })),
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-primary pk-big", type: "button", onclick: () => {
          if (!sv().decks.includes(deckChoice)) deckChoice = "neon";
          sv().run = P.newRun(deckChoice); summary = null; selected = []; toast = "";
          save(); render();
        } }, "Nouvelle partie"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { collection = { filter: "all", origin: "all", q: "" }; render(); } }, `Collection (${P.IMPLANTS.length} implants)`)),
      st.runs ? h("p", { class: "pk-note" }, `Parties : ${fmt(st.runs)} · victoires : ${fmt(st.wins)} · mise max : ${st.bestAnte} · meilleure main : ${big(st.bestHand)} · boss vaincus : ${fmt(st.bosses)}`) : null
    );
  }

  function collectionView() {
    const c = collection;
    if (c.kind === "vouchers") return vouchersCollection();
    const q = c.q.trim().toLowerCase();
    const list = P.IMPLANTS.filter((d) => (c.filter === "all" || d.rarity === c.filter)
      && (c.origin === "all" || ORIGIN(d.id) === c.origin)
      && (!q || d.name.toLowerCase().includes(q) || P.implantText(d).toLowerCase().includes(q)));
    const chip = (active, label, on) => h("button", { class: `pk-chip${active ? " is-on" : ""}`, type: "button", "aria-pressed": String(active), onclick: on }, label);
    return h("div", { class: "pk-menu" },
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-secondary pk-small", type: "button", onclick: () => { collection = null; render(); } }, "← Retour"),
        h("h3", { class: "subhead" }, `Collection — ${list.length} implant${list.length > 1 ? "s" : ""}`),
        h("button", { class: "button button-secondary pk-small", type: "button", onclick: () => { c.kind = "vouchers"; render(); } }, `Bons d'achat (${P.VOUCHERS.length}) →`)),
      h("div", { class: "pk-filters" }, RARITY_FILTERS.map((f) => chip(c.filter === f.id, f.name, () => { c.filter = f.id; render(); }))),
      h("div", { class: "pk-filters" }, ["all", "Main Chromée", "Balatro", "Cryptid"].map((o) => chip(c.origin === o, o === "all" ? "Toutes origines" : o, () => { c.origin = o; render(); })),
        h("input", { class: "pk-search", type: "search", placeholder: "Chercher un implant…", value: c.q, "aria-label": "Chercher un implant", oninput: (e) => { c.q = e.target.value; renderSoon(e.target); } })),
      h("div", { class: "pk-jokers pk-collection" }, list.map((d) => h("div", { class: `pk-joker r${d.rarity}`, title: `${d.name} — ${P.implantText(d)}` },
        h("span", { class: "pk-kind" }, `${P.RARITY[d.rarity].name} · ${ORIGIN(d.id)}`),
        h("span", { class: "pk-jicon", "aria-hidden": "true" }, d.icon),
        h("span", { class: "pk-jname" }, d.name),
        h("span", { class: "pk-jtext" }, P.implantText(d)),
        h("span", { class: "pk-jval" }, d.rarity === 4 ? "Spectre L'Âme" : d.rarity === 6 ? "Spectre Passerelle" : d.rarity === 8 ? "Maudit" : d.hidden ? "Créé par un autre implant" : `${d.price} €$`))))
    );
  }
  function vouchersCollection() {
    const c = collection;
    // regroupés par lignée : un bon de départ suivi de ses niveaux supérieurs
    const lines = P.VOUCHERS.filter((v) => !v.req).map((v) => {
      const out = [v];
      for (let cur = v; ;) { const nx = P.VOUCHERS.find((w) => w.req === cur.id); if (!nx) break; out.push(nx); cur = nx; }
      return out;
    });
    return h("div", { class: "pk-menu" },
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-secondary pk-small", type: "button", onclick: () => { c.kind = ""; render(); } }, "← Implants"),
        h("h3", { class: "subhead" }, `Bons d'achat — ${P.VOUCHERS.length}`)),
      h("p", { class: "pk-note" }, "Un bon apparaît dans la boutique à chaque mise (10 €$, effet permanent pour la partie). Le niveau suivant d'une lignée n'apparaît qu'après avoir acheté le précédent."),
      h("div", { class: "pk-vlines" }, lines.map((line) => h("div", { class: "pk-vline" }, line.map((v, i) => voucherEl(v, null, ` tier${i + 1}`))))));
  }

  // Recherche : on redessine après la frappe en gardant le focus dans le champ.
  let searchTimer = 0;
  function renderSoon() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      render();
      const input = root.querySelector(".pk-search");
      if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    }, 180);
  }

  function selectView() {
    const r = run();
    return h("div", { class: "pk-blinds" }, P.BLINDS.map((b, i) => {
      const boss = i === 2 ? P.currentBoss(r) : null;
      const state = i < r.blind ? "done" : i === r.blind ? "now" : "later";
      const tag = i < 2 ? P.tagById(r.tags[i]) : null;
      return h("div", { class: `pk-blind chamfer is-${state}${boss ? " is-boss" : ""}` },
        h("span", { class: "pk-bname" }, boss ? boss.name : b.name),
        boss ? h("span", { class: "pk-jtext pk-bosstext" }, boss.text) : null,
        h("span", { class: "pk-btarget" }, `Objectif : ${big(P.targetOf(r, i))}`),
        h("span", { class: "pk-jtext" }, `Récompense : ${b.reward} €$`),
        tag ? h("span", { class: "pk-tag", title: tag.text }, `Passer : ${tag.name} — ${tag.text}`) : null,
        state === "now" ? h("span", { class: "pk-bact" },
          h("button", { class: "button button-primary pk-small", type: "button", onclick: () => { P.startBlind(r); selected = []; toast = ""; save(); render(); } }, "Jouer"),
          i < 2 ? h("button", { class: "button button-secondary pk-small", type: "button", onclick: () => { const msg = P.skipBlind(r); say(`Manche passée : ${msg}`); save(); render(); } }, "Passer") : null)
          : null,
        i === 2 && P.canRerollBoss(r) ? h("button", { class: "button button-secondary pk-small", type: "button", disabled: !P.canAfford(r, 10), onclick: () => {
          if (P.rerollBoss(r)) { say(`Nouveau boss : ${P.currentBoss(r).name}`); save(); render(); }
        } }, "Relancer le boss · 10 €$") : null,
        state === "now" ? null
          : h("span", { class: "pk-jval" }, state === "done" ? "terminée" : "à venir"));
    }));
  }

  // La main du joueur (manche ou paquet ouvert) : clic = sélection.
  function handEl() {
    const r = run();
    const limit = P.selLimit(r);
    const boss = r.phase === "play" && P.bossActive(r) ? P.currentBoss(r) : null;
    const handCards = r.hand.map((id) => P.cardById(r, id)).filter(Boolean);
    return h("div", { class: "pk-hand", style: `--n:${handCards.length}` }, handCards.map((c) => cardEl(c, {
      sel: selected.includes(c.id),
      hi: anim?.held === c.id,
      extra: boss?.debuff?.(c, r) ? " is-dead" : "",
      onclick: busy ? null : () => {
        if (selected.includes(c.id)) selected = selected.filter((x) => x !== c.id);
        else if (selected.length < limit) selected = [...selected, c.id];
        P.cookieClick(r);
        render();
      }
    })).map((el, i) => { el.style.setProperty("--i", String(i - (handCards.length - 1) / 2)); return el; }));
  }

  function playView() {
    const r = run();
    const preview = selected.length && !anim ? P.scoreHand(r, selected) : null;
    const base = preview ? P.handBase(r, preview.type) : null;
    const disp = anim
      ? { name: anim.text, chips: anim.chips, mult: anim.mult }
      : preview
        ? { name: `${P.handById(preview.type).name} · niv. ${base.level}`, chips: base.chips, mult: base.mult }
        : { name: "Sélectionne des cartes", chips: 0, mult: 0 };
    const score = shownScore();
    const progress = Math.min(100, (score / Math.max(1, r.target)) * 100);
    const limit = P.selLimit(r);

    const scorePanel = h("div", { class: "pk-scorebox chamfer" },
      h("p", { class: "pk-handname" }, disp.name),
      h("p", { class: "pk-cm" },
        h("span", { class: "pk-chips" }, big(Math.floor(disp.chips))), h("span", { class: "pk-x" }, "×"),
        h("span", { class: "pk-mult" }, P.fmtNum(disp.mult))),
      h("div", { class: `pk-bar${score >= r.target ? " is-done" : ""}`, role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(r.target), "aria-valuenow": String(score) },
        h("span", { style: `width:${progress}%` })),
      h("p", { class: "pk-note" }, `${big(score)} / ${big(r.target)}${r.last && !anim ? ` · dernière main : ${big(r.last.total)}` : ""}`)
    );

    const table = h("div", { class: "pk-table-zone", onclick: () => { if (busy) fast = true; } },
      anim
        ? anim.cards.map((c) => cardEl(c, { hi: anim.hi === c.id, dim: !anim.scoring.includes(c.id), extra: anim.dead?.includes(c.id) ? " is-dead" : "" }))
        : h("p", { class: "pk-empty" }, preview ? `Aperçu : ${big(preview.total)} points${preview.failed ? " (ne marquera rien)" : ""}` : `Clique sur jusqu'à ${limit} cartes, puis joue-les ou défausse-les.`),
      anim?.float ? h("span", { class: `pk-float k-${anim.float.kind}` }, anim.float.text) : null
    );

    const boss = r.blind === 2 ? P.currentBoss(r) : null;
    const none = !selected.length && P.canPlayNone(r);
    const controls = h("div", { class: "pk-controls" },
      h("button", { class: "button button-primary", type: "button", disabled: busy || (!selected.length && !none) || r.hands <= 0, onclick: play },
        none ? "Jouer le Néant (0 carte)" : `Jouer la main${selected.length ? ` (${selected.length})` : ""}`),
      h("button", { class: "button button-secondary", type: "button", disabled: busy || !selected.length || r.discards <= 0, onclick: () => {
        P.discard(r, selected); selected = []; save(); render();
      } }, `Défausser (${r.discards})`),
      h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { P.setSort(r, "rank"); save(); render(); } }, "Trier : rang"),
      h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { P.setSort(r, "suit"); save(); render(); } }, "Trier : couleur"),
      selected.length ? h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { selected = []; render(); } }, "Tout désélectionner") : null
    );

    const bossLine = boss ? `${boss.name} : ${boss.text}${r.bossOff ? " (désactivé)" : r.bossDelay > 0 ? " (en sommeil pour l'instant)" : ""}` : "";
    return h("div", { class: "pk-play" },
      boss ? h("p", { class: "pk-bossline" }, bossLine) : null,
      h("div", { class: "pk-playtop" }, scorePanel, table),
      handEl(),
      controls,
      h("p", { class: "pk-note" }, `Pioche : ${r.draw.length} cartes · ${limit} cartes sélectionnables · ${P.handSizeOf(r)} cartes en main`)
    );
  }

  function cashView() {
    const r = run();
    const c = r.cash;
    return h("div", { class: "pk-cash chamfer" },
      h("h3", { class: "subhead" }, c.saved ? "Sauvé de justesse !" : "Manche gagnée"),
      h("ul", { class: "pk-lines" }, c.lines.map((l) => h("li", {}, h("span", {}, l.label), h("strong", { class: l.n < 0 ? "is-bad" : "" }, `${l.n >= 0 ? "+" : ""}${l.n} €$`)))),
      c.lost.length ? h("p", { class: "pk-note is-bad" }, `Disparu : ${c.lost.join(", ")}`) : null,
      h("button", { class: "button button-primary pk-big", type: "button", onclick: () => { P.collect(r); toast = ""; save(); render(); } }, `Encaisser ${c.total} €$`)
    );
  }

  function shopItem(it, i) {
    const r = run();
    if (it.sold) return h("div", { class: "pk-shopitem is-sold" }, "Vendu");
    const isImp = it.kind === "implant";
    const def = isImp ? P.implantById(it.id) : P.consById(it.id);
    const label = isImp ? `Implant ${P.RARITY[def.rarity].short}` : P.CONS_KIND[def.kind];
    const canKeep = P.storeItem && r.jokers.some((j) => j.id === "cr_buttercup" && !j.off && !(j.store || []).length);
    return h("div", { class: `pk-shopitem k-${isImp ? "implant" : def.kind}${isImp ? ` r${def.rarity}` : ""}${it.ed ? ` ed-${it.ed}` : ""}` },
      h("span", { class: "pk-kind" }, label),
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
      h("span", { class: "pk-jname" }, def.name),
      h("span", { class: "pk-jtext" }, isImp ? P.implantText(def) : def.text),
      isImp ? badges(it) : null,
      h("button", { class: "button button-primary pk-small", type: "button", disabled: !P.canAfford(r, P.shopCost(r, it.price)), onclick: () => {
        const err = P.buy(r, i); say(err || `${def.name} acheté.`); save(); render();
      } }, it.price ? `Acheter · ${P.shopCost(r, it.price)} €$` : "Gratuit !"),
      canKeep ? h("button", { class: "pk-mini", type: "button", onclick: () => { P.storeItem(r, i); say(`${def.name} gardé par le Potimarron.`); save(); render(); } }, "Garder (Potimarron)") : null);
  }

  function shopView() {
    const r = run();
    const s = r.shop;
    const cost = P.rerollCost(r);
    const cardEls = s.cards.map((card, ci) => !card || card.sold
      ? h("div", { class: "pk-shopitem is-sold" }, "Vendu")
      : h("div", { class: "pk-shopitem k-card" },
        h("span", { class: "pk-kind" }, "Carte à ajouter au deck"),
        cardEl(card),
        h("span", { class: "pk-jtext" }, [card.e ? P.ENH[card.e].text : "", card.ed ? `${P.EDITIONS[card.ed].name} : ${P.EDITIONS[card.ed].text}` : "", card.sl ? P.SEALS[card.sl].name : ""].filter(Boolean).join(" · ") || "Carte simple"),
        h("button", { class: "button button-primary pk-small", type: "button", disabled: !P.canAfford(r, P.shopCost(r, card.price)), onclick: () => { const err = P.buy(r, `card:${ci}`); say(err || "Carte ajoutée à ton deck."); save(); render(); } }, `Acheter · ${P.shopCost(r, card.price)} €$`)));
    return h("div", { class: "pk-shop" },
      h("h3", { class: "subhead" }, "Boutique du fixer"),
      h("div", { class: "pk-shopgrid" },
        s.items.map(shopItem),
        cardEls),
      r.vStock.length ? h("h4", { class: "pk-subtitle" }, "Bons d'achat") : null,
      h("div", { class: "pk-shopgrid" }, r.vStock.map((v, i) => {
        const def = P.voucherById(v.id);
        const price = P.shopCost(r, def.price, "voucher");
        return voucherEl(def, h("button", { class: "button button-primary pk-small", type: "button", disabled: !P.canAfford(r, price), onclick: () => {
          const err = P.buyVoucher(r, i); say(err || `${def.name} activé pour toute la partie !`); save(); render();
        } }, `Acheter · ${price} €$`));
      })),
      s.packs.length ? h("h4", { class: "pk-subtitle" }, "Paquets booster") : null,
      h("div", { class: "pk-shopgrid" }, s.packs.map((p, i) => p.sold
        ? h("div", { class: "pk-shopitem pk-pack is-sold" }, "Ouvert")
        : h("div", { class: `pk-shopitem pk-pack p-${p.kind}` },
          h("span", { class: "pk-kind" }, p.mega ? "Méga paquet" : "Paquet"),
          h("span", { class: "pk-jicon", "aria-hidden": "true" }, P.PACKS[p.kind].icon),
          h("span", { class: "pk-jname" }, P.PACKS[p.kind].name),
          h("span", { class: "pk-jtext" }, P.packText(p)),
          h("button", { class: "button button-primary pk-small", type: "button", disabled: !P.canAfford(r, P.shopCost(r, p.price)), onclick: () => { const err = P.buy(r, `pack:${i}`); selected = []; say(err || ""); save(); render(); } }, `Ouvrir · ${P.shopCost(r, p.price)} €$`)))),
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-secondary", type: "button", disabled: !r.freeRerolls && !P.canAfford(r, cost), onclick: () => { if (P.reroll(r)) { toast = ""; save(); render(); } } },
          r.freeRerolls ? `Relancer (gratuit ×${r.freeRerolls})` : cost ? `Relancer · ${cost} €$` : "Relancer (gratuit)"),
        h("button", { class: "button button-primary", type: "button", onclick: () => { P.leaveShop(r); toast = ""; save(); render(); } }, "Manche suivante →"))
    );
  }

  function packView() {
    const r = run();
    const p = r.pack;
    const opt = (o, i) => {
      if (o.taken) return h("div", { class: "pk-shopitem is-sold" }, "Pris");
      let inner;
      let need = "";
      if (o.kind === "card") inner = [h("span", { class: "pk-kind" }, "Carte"), cardEl(o.card), h("span", { class: "pk-jtext" }, [o.card.e ? P.ENH[o.card.e].name : "", o.card.ed ? P.EDITIONS[o.card.ed].name : "", o.card.sl ? P.SEALS[o.card.sl].name : ""].filter(Boolean).join(" · ") || "Carte simple")];
      else if (o.kind === "implant") {
        const d = P.implantById(o.id);
        inner = [h("span", { class: "pk-kind" }, `Implant ${P.RARITY[d.rarity].short}`), h("span", { class: "pk-jicon" }, d.icon), h("span", { class: "pk-jname" }, d.name), h("span", { class: "pk-jtext" }, P.implantText(d)), badges(o)];
      } else {
        const d = P.consById(o.id);
        need = P.needText(d);
        inner = [h("span", { class: "pk-kind" }, P.CONS_KIND[d.kind]), h("span", { class: "pk-jicon" }, d.icon), h("span", { class: "pk-jname" }, d.name), h("span", { class: "pk-jtext" }, d.text), need ? h("span", { class: "pk-jval" }, need) : null];
      }
      const d = o.kind === "implant" ? P.implantById(o.id) : null;
      return h("div", { class: `pk-shopitem k-${o.kind === "card" ? "card" : o.kind}${d ? ` r${d.rarity}` : ""}` }, inner,
        h("button", { class: "button button-primary pk-small", type: "button", onclick: () => {
          const res = P.choosePack(r, i, selected);
          say(res.err || res.msg);
          selected = selected.filter((cid) => r.hand.includes(cid));
          save(); render();
        } }, o.kind === "card" || o.kind === "implant" ? "Prendre" : "Utiliser"));
    };
    return h("div", { class: "pk-shop" },
      h("h3", { class: "subhead" }, `${P.PACKS[p.kind].name} — encore ${p.picks} choix`),
      h("div", { class: "pk-shopgrid" }, p.opts.map(opt)),
      r.hand.length ? h("p", { class: "pk-note" }, "Sélectionne des cartes de cette main pour les Hacks, Spectres et Codes qui en ont besoin.") : null,
      r.hand.length ? handEl() : null,
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { P.skipPack(r); selected = []; toast = ""; save(); render(); } }, "Passer le reste du paquet")));
  }

  // Fin de partie : récompenses versées une seule fois, statistiques mises à jour, partie effacée.
  function finish() {
    const r = run();
    const rw = P.runRewards(r);
    const st = sv().stats;
    st.runs += 1;
    if (rw.won) st.wins += 1;
    st.bestAnte = Math.max(st.bestAnte, rw.ante);
    st.bestHand = Math.min(1e300, Math.max(st.bestHand, r.stats.bestHand));
    st.bosses += r.stats.bosses;
    const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
    summary = { ...rw, credits, best: r.stats.bestHand, bestType: r.stats.bestType, hands: r.stats.hands, deck: r.deckId, jokers: r.jokers.map((j) => j.id) };
    sv().run = null;
    selected = [];
    wallet.addCredits(credits);
    if (rw.blue) wallet.addBlue(rw.blue);
    save();
  }

  function overView() {
    const r = run();
    if (r) {
      const won = r.phase === "won";
      if (won) {
        return h("div", { class: "pk-cash chamfer" },
          h("h3", { class: "subhead" }, "Victoire : les 8 boss sont tombés !"),
          h("p", {}, "Tu peux encaisser maintenant, ou continuer en mode sans fin (les objectifs grimpent très vite). Chaque mise de plus rapporte une pièce bleue en fin de partie."),
          h("div", { class: "pk-controls" },
            h("button", { class: "button button-primary", type: "button", onclick: () => { finish(); render(); } }, "Encaisser et terminer"),
            h("button", { class: "button button-secondary", type: "button", onclick: () => { P.continueEndless(r); save(); render(); } }, "Continuer (sans fin)")));
      }
      finish();
    }
    const s = summary;
    return h("div", { class: "pk-cash chamfer" },
      h("h3", { class: "subhead" }, s.won ? "Partie terminée — victoire" : "Partie terminée"),
      h("ul", { class: "pk-lines" },
        h("li", {}, h("span", {}, "Mise atteinte"), h("strong", {}, String(s.ante))),
        h("li", {}, h("span", {}, "Meilleure main"), h("strong", {}, `${big(s.best)}${s.bestType ? ` (${P.handById(s.bestType).name})` : ""}`)),
        h("li", {}, h("span", {}, "Mains jouées"), h("strong", {}, fmt(s.hands))),
        h("li", {}, h("span", {}, "Crédits gagnés"), h("strong", {}, `+${fmtShort(s.credits)} ¤`)),
        s.blue ? h("li", {}, h("span", {}, "Pièces bleues"), h("strong", {}, `+${s.blue} ●`)) : null),
      s.jokers.length ? h("p", { class: "pk-note" }, `Implants : ${s.jokers.map((id) => P.implantById(id)?.name).filter(Boolean).join(", ")}`) : null,
      h("button", { class: "button button-primary pk-big", type: "button", onclick: () => { summary = null; render(); } }, "Retour au choix du deck"));
  }

  function abandon() {
    const r = run();
    if (!r || busy) return;
    if (!window.confirm("Abandonner la partie ? Tu touches quand même les crédits de la mise atteinte.")) return;
    r.phase = "over";
    render();
  }

  /* ---------- Jouer une main (animée) ---------- */

  // Score affiché : pendant l'animation, celui d'avant la main ; le total de la main s'ajoute à la fin.
  const shownScore = () => (anim ? anim.score : run().score);

  async function play() {
    const r = run();
    if (busy || (!selected.length && !P.canPlayNone(r))) return;
    const ids = selected.slice(0, P.selLimit(r));
    // copie des cartes avant la main (le verre peut se briser, des cartes peuvent changer)
    const cards = ids.map((id) => ({ ...P.cardById(r, id) }));
    const order = P.evaluate(cards, { four: P.hasFour(r), run: r }).scoring.map((c) => c.id);
    const pos = (c) => (order.includes(c.id) ? order.indexOf(c.id) : 99);
    cards.sort((a, b) => pos(a) - pos(b));        // cartes comptées d'abord, dans l'ordre du score
    selected = [];
    const scoreBefore = r.score;
    const res = P.playHand(r, ids);
    if (!res) return;
    save();
    busy = true;
    fast = prefersReducedMotion() || res.events.length > 160;
    // La manche peut déjà être gagnée (ou perdue) côté logique : l'écran reste sur la table jusqu'à la fin de l'animation.
    anim = { cards, scoring: res.scoring, dead: res.dead, jam: res.jammed, chips: 0, mult: 0, text: "", score: scoreBefore };
    for (const e of res.events) {
      anim.chips = e.chips;
      anim.mult = e.mult;
      if (e.kind === "base") anim.text = e.text;
      anim.hi = e.card ?? null;
      anim.held = e.held ?? null;
      anim.joker = e.joker ?? null;
      anim.float = e.kind === "base" ? null : { kind: e.kind, text: e.text };
      if (active && !fast) render();
      if (!fast) await sleep(e.kind === "base" ? 450 : Math.max(70, 260 - res.events.length * 4));
    }
    anim.chips = res.chips; anim.mult = res.mult;
    anim.hi = null; anim.held = null; anim.joker = null;
    anim.float = { kind: "total", text: big(res.total) };
    anim.score = scoreBefore + res.total;
    if (active) render();
    if (!fast) await sleep(700);
    // Objectif atteint (ou manche perdue) : on le montre un instant avant de passer à l'écran suivant.
    if (r.phase !== "play") {
      anim.float = r.phase === "cash" ? { kind: "total", text: res.saved ? "Sauvé de justesse !" : "Objectif atteint !" } : { kind: "dead", text: "Plus de mains…" };
      if (active) render();
      await sleep(fast && prefersReducedMotion() ? 400 : 1000);
    }
    if (res.broken.length) say(`${res.broken.length} carte${res.broken.length > 1 ? "s" : ""} de verre brisée${res.broken.length > 1 ? "s" : ""} !`);
    else if (res.destroyed.length) say(`${res.destroyed.length} carte${res.destroyed.length > 1 ? "s" : ""} détruite${res.destroyed.length > 1 ? "s" : ""}.`);
    else if (res.money) say(`${res.money > 0 ? "+" : ""}${res.money} €$`);
    else toast = "";
    anim = null;
    busy = false;
    render();
  }

  /* ---------- Rendu ---------- */

  function render() {
    if (!active) return;
    lastSig = signature();
    const r = run();
    let body;
    if (!r) body = summary ? overView() : menuView();
    else if (!anim && (r.phase === "over" || r.phase === "won")) body = overView();
    else {
      // pendant l'animation d'une main, on garde la table affichée même si la manche est déjà finie
      const phase = anim ? "play" : r.phase;
      const view = { select: selectView, play: playView, cash: cashView, shop: shopView, pack: packView }[phase]();
      body = h("div", { class: "pk-game" }, hud(), implantsRow(), view, toolsRow());
    }
    root.replaceChildren(
      h("div", { class: "pk-root" },
        toast ? h("p", { class: "pk-toast", role: "status" }, toast) : h("p", { class: "pk-toast is-empty", role: "status" }),
        body));
  }

  // Le portefeuille change 4 fois par seconde (gain passif du Clicker) : on ne redessine que si ce qui est affiché
  // a changé. Sans ça, tout l'écran était recréé en permanence et les boutons « clignotaient » sous la souris.
  let lastSig = "";
  const signature = () => (run() ? `run:${JSON.stringify(run()).length}:${run().phase}` : `menu:${wallet.blue}:${sv().decks.length}:${!!summary}:${!!collection}`);
  wallet.subscribe(() => {
    if (!active || busy) return;
    const sig = signature();
    if (sig !== lastSig) render();
  });
  document.addEventListener("keydown", (e) => {
    const r = run();
    if (!active || busy || !r || r.phase !== "play" || e.target.closest?.("input, textarea")) return;
    if (e.key === "Enter" && selected.length) { e.preventDefault(); play(); }
  });

  return {
    activate() { active = true; render(); },
    deactivate() { active = false; fast = true; }
  };
}
