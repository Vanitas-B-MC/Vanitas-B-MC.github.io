// js/ui-poker.js — interface de « Main Chromée » (la logique est dans poker.js).
//
// L'écran change selon la phase de la partie : choix du deck (aucune partie), choix de la manche, manche en cours,
// gains, boutique, fin de partie. Toute la partie est dans wallet.data.poker.run et sauvegardée après chaque action.
// Le score d'une main est animé carte par carte (clic sur la table pour accélérer).

import * as P from "./poker.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createPokerUI(root, wallet) {
  let active = false;
  let selected = [];             // ids des cartes sélectionnées
  let busy = false;              // animation en cours : on bloque les actions
  let fast = false;              // clic pendant l'animation : on accélère
  let toast = "";
  let anim = null;               // { cards, scoring, chips, mult, text, hi, held }
  let showHands = false;
  let showDeck = false;
  let deckChoice = "neon";
  let summary = null;            // écran de fin : récompenses déjà versées

  const save = () => wallet.savePoker();
  const sv = () => wallet.data.poker;
  const run = () => sv().run;

  /* ---------- Petits morceaux ---------- */

  function cardEl(c, { onclick, sel = false, dim = false, hi = false, small = false, extra = "" } = {}) {
    const suit = P.SUITS[c.s];
    const cls = `pk-card${c.e ? ` e-${c.e}` : ""}${sel ? " is-sel" : ""}${dim ? " is-dim" : ""}${hi ? " is-hi" : ""}${small ? " is-small" : ""}${extra}`;
    const label = `${P.cardName(c)}${c.e ? ` (${P.ENH[c.e].name})` : ""}`;
    const kids = [
      h("span", { class: "pk-rank" }, P.rankLabel(c.r), h("small", {}, suit.sym)),
      h("span", { class: "pk-suit", "aria-hidden": "true" }, suit.sym),
      c.e ? h("span", { class: "pk-enh" }, P.ENH[c.e].name) : null
    ];
    const props = { class: cls, style: `--sc:${suit.color}`, title: c.e ? `${label} — ${P.ENH[c.e].text}` : label, "aria-label": label };
    if (onclick) return h("button", { ...props, type: "button", onclick, "aria-pressed": String(sel) }, kids);
    return h("div", props, kids);
  }

  function implantEl(j, k, { shop = false, hi = false, jam = false } = {}) {
    const def = P.implantById(j.id);
    const r = run();
    const value = def.value ? def.value(j) : "";
    return h("div", { class: `pk-joker r${def.rarity}${hi ? " is-hi" : ""}${jam ? " is-jam" : ""}`, title: `${def.name} — ${def.text}` },
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
      h("span", { class: "pk-jname" }, def.name),
      h("span", { class: "pk-jtext" }, def.text),
      value ? h("span", { class: "pk-jval" }, value) : null,
      jam ? h("span", { class: "pk-jval is-bad" }, "désactivé") : null,
      shop ? null : h("span", { class: "pk-jact" },
        h("button", { class: "pk-mini", type: "button", title: "Déplacer à gauche", disabled: busy || k === 0, onclick: () => { P.moveImplant(r, k, -1); save(); render(); } }, "◀"),
        h("button", { class: "pk-mini", type: "button", title: "Déplacer à droite", disabled: busy || k === r.jokers.length - 1, onclick: () => { P.moveImplant(r, k, 1); save(); render(); } }, "▶"),
        h("button", { class: "pk-mini is-sell", type: "button", disabled: busy, onclick: () => {
          if (!window.confirm(`Revendre ${def.name} pour ${P.sellPrice(j)} €$ ?`)) return;
          const n = P.sellImplant(r, k); say(`${def.name} revendu : +${n} €$`); save(); render();
        } }, `Vendre ${P.sellPrice(j)}`))
    );
  }

  function consEl(id, k) {
    const r = run();
    const def = P.consById(id);
    const usable = !busy && P.canUse(r, id, selected);
    const need = def.kind === "hack" && def.sel[0] > 0
      ? `Sélectionne ${def.sel[0] === def.sel[1] ? def.sel[0] : `${def.sel[0]} à ${def.sel[1]}`} carte${def.sel[1] > 1 ? "s" : ""} pendant une manche`
      : "";
    return h("div", { class: `pk-cons k-${def.kind}` },
      h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
      h("span", { class: "pk-jname" }, def.name),
      h("span", { class: "pk-jtext" }, def.text),
      need ? h("span", { class: "pk-jval" }, need) : null,
      h("span", { class: "pk-jact" },
        h("button", { class: "pk-mini is-use", type: "button", disabled: !usable, onclick: () => {
          const msg = P.useCons(r, k, selected);
          if (msg) { selected = selected.filter((cid) => r.hand.includes(cid)); say(msg); save(); render(); }
        } }, "Utiliser"),
        h("button", { class: "pk-mini is-sell", type: "button", disabled: busy, onclick: () => { P.sellCons(r, k); save(); render(); } }, "Vendre 1"))
    );
  }

  function say(text) { toast = text; }

  /* ---------- Barre d'infos ---------- */

  function hud() {
    const r = run();
    const blind = P.BLINDS[r.blind];
    const boss = r.blind === 2 ? P.currentBoss(r) : null;
    const inRound = r.phase === "play";
    return h("div", { class: "pk-hud chamfer" },
      h("p", {}, "Mise ", h("strong", {}, `${r.ante}${r.endless ? "" : ` / ${P.FINAL_ANTE}`}`)),
      h("p", {}, inRound ? (boss ? boss.name : blind.name) : "—"),
      h("p", {}, "Objectif ", h("strong", {}, inRound ? fmtShort(r.target) : "—")),
      h("p", { class: "pk-hud-score" }, "Score ", h("strong", {}, inRound ? fmtShort(r.score) : "—")),
      h("p", { class: "pk-hud-hands" }, "Mains ", h("strong", {}, inRound ? r.hands : "—")),
      h("p", { class: "pk-hud-disc" }, "Défausses ", h("strong", {}, inRound ? r.discards : "—")),
      h("p", { class: "pk-hud-money" }, h("strong", {}, `${r.money} €$`))
    );
  }

  function implantsRow() {
    const r = run();
    const max = P.maxJokers(r);
    const jamIndex = anim?.jam ?? -1;
    return h("div", { class: "pk-row" },
      h("div", { class: "pk-zone pk-implants" },
        h("p", { class: "pk-zone-title" }, `Implants ${r.jokers.length} / ${max}`),
        h("div", { class: "pk-jokers" },
          r.jokers.length ? r.jokers.map((j, k) => implantEl(j, k, { hi: anim?.joker === k, jam: jamIndex === k })) : h("p", { class: "pk-empty" }, "Aucun implant : achète-en à la boutique."))),
      h("div", { class: "pk-zone pk-conszone" },
        h("p", { class: "pk-zone-title" }, `Consommables ${r.cons.length} / ${P.MAX_CONS}`),
        h("div", { class: "pk-jokers" },
          r.cons.length ? r.cons.map((id, k) => consEl(id, k)) : h("p", { class: "pk-empty" }, "Patchs et Hacks de la boutique.")))
    );
  }

  function toolsRow() {
    const r = run();
    return h("div", { class: "pk-tools" },
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showHands), onclick: () => { showHands = !showHands; render(); } }, "Mains de poker"),
      h("button", { class: "button button-secondary pk-small", type: "button", "aria-expanded": String(showDeck), onclick: () => { showDeck = !showDeck; render(); } }, `Deck (${r.deck.length})`),
      h("button", { class: "button button-secondary pk-small", type: "button", onclick: abandon }, "Abandonner"),
      showHands ? handsTable() : null,
      showDeck ? deckView() : null
    );
  }

  function handsTable() {
    const r = run();
    return h("table", { class: "pk-table" },
      h("thead", {}, h("tr", {}, h("th", {}, "Main"), h("th", {}, "Niv."), h("th", {}, "Jetons × multi"), h("th", {}, "Jouée"))),
      h("tbody", {}, [...P.HANDS].reverse().map((x) => {
        const b = P.handBase(r, x.id);
        return h("tr", {}, h("td", {}, x.name), h("td", {}, b.level), h("td", {}, `${b.chips} × ${b.mult}`), h("td", {}, r.played[x.id] || 0));
      })));
  }

  function deckView() {
    const r = run();
    const sorted = [...r.deck].sort((a, b) => a.s - b.s || b.r - a.r);
    const inDraw = new Set(r.phase === "play" ? r.draw : r.deck.map((c) => c.id));
    return h("div", { class: "pk-deckview" },
      h("p", { class: "pk-note" }, r.phase === "play" ? `${r.draw.length} cartes restent dans la pioche (les cartes grisées sont déjà sorties).` : "Tout ton deck :"),
      P.SUITS.map((s) => h("div", { class: "pk-deckline" },
        sorted.filter((c) => c.s === s.id).map((c) => cardEl(c, { small: true, dim: !inDraw.has(c.id) })))));
  }

  /* ---------- Écrans ---------- */

  function menuView() {
    const st = sv().stats;
    return h("div", { class: "pk-menu" },
      h("p", { class: "game-rules" },
        "Joue des mains de poker (jusqu'à 5 cartes) pour atteindre l'objectif de chaque manche. Score = jetons × multi. ",
        "Les implants changent les règles, les Patchs font monter tes mains de niveau, les Hacks modifient tes cartes. ",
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
      h("button", { class: "button button-primary pk-big", type: "button", onclick: () => {
        if (!sv().decks.includes(deckChoice)) deckChoice = "neon";
        sv().run = P.newRun(deckChoice); summary = null; selected = []; toast = "";
        save(); render();
      } }, "Nouvelle partie"),
      st.runs ? h("p", { class: "pk-note" }, `Parties : ${fmt(st.runs)} · victoires : ${fmt(st.wins)} · mise max : ${st.bestAnte} · meilleure main : ${fmtShort(st.bestHand)} · boss vaincus : ${fmt(st.bosses)}`) : null
    );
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
        h("span", { class: "pk-btarget" }, `Objectif : ${fmt(P.targetOf(r, i))}`),
        h("span", { class: "pk-jtext" }, `Récompense : ${b.reward} €$`),
        tag ? h("span", { class: "pk-tag", title: tag.text }, `Passer : ${tag.name} — ${tag.text}`) : null,
        state === "now" ? h("span", { class: "pk-bact" },
          h("button", { class: "button button-primary pk-small", type: "button", onclick: () => { P.startBlind(r); selected = []; toast = ""; save(); render(); } }, "Jouer"),
          i < 2 ? h("button", { class: "button button-secondary pk-small", type: "button", onclick: () => { const msg = P.skipBlind(r); say(`Manche passée : ${msg}`); save(); render(); } }, "Passer") : null)
          : h("span", { class: "pk-jval" }, state === "done" ? "terminée" : "à venir"));
    }));
  }

  function playView() {
    const r = run();
    const preview = selected.length ? P.scoreHand(r, selected) : null;
    const base = preview ? P.handBase(r, preview.type) : null;
    const disp = anim
      ? { name: anim.text, chips: anim.chips, mult: anim.mult }
      : preview
        ? { name: `${P.handById(preview.type).name} · niv. ${base.level}`, chips: base.chips, mult: base.mult }
        : { name: "Sélectionne des cartes", chips: 0, mult: 0 };
    const fmtM = (m) => (Math.round(m * 100) / 100).toLocaleString("fr-FR");
    const progress = Math.min(100, (r.score / r.target) * 100);

    const scorePanel = h("div", { class: "pk-scorebox chamfer" },
      h("p", { class: "pk-handname" }, disp.name),
      h("p", { class: "pk-cm" },
        h("span", { class: "pk-chips" }, fmtShort(Math.floor(disp.chips))), h("span", { class: "pk-x" }, "×"),
        h("span", { class: "pk-mult" }, fmtM(disp.mult))),
      h("div", { class: "pk-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(r.target), "aria-valuenow": String(r.score) },
        h("span", { style: `width:${progress}%` })),
      h("p", { class: "pk-note" }, `${fmt(r.score)} / ${fmt(r.target)}${r.last && !anim ? ` · dernière main : ${fmt(r.last.total)}` : ""}`)
    );

    const table = h("div", { class: "pk-table-zone", onclick: () => { if (busy) fast = true; } },
      anim
        ? anim.cards.map((c) => cardEl(c, { hi: anim.hi === c.id, dim: !anim.scoring.includes(c.id), extra: anim.dead?.includes(c.id) ? " is-dead" : "" }))
        : h("p", { class: "pk-empty" }, preview && !anim ? `Aperçu : ${fmt(preview.total)} points${preview.failed ? " (ne marquera rien)" : ""}` : "Clique sur jusqu'à 5 cartes, puis joue-les ou défausse-les."),
      anim?.float ? h("span", { class: `pk-float k-${anim.float.kind}` }, anim.float.text) : null
    );

    const boss = r.blind === 2 ? P.currentBoss(r) : null;
    const handCards = r.hand.map((id) => P.cardById(r, id));
    const hand = h("div", { class: "pk-hand", style: `--n:${handCards.length}` }, handCards.map((c, i) => cardEl(c, {
      sel: selected.includes(c.id),
      hi: anim?.held === c.id,
      extra: boss?.debuff?.(c) ? " is-dead" : "",
      onclick: busy ? null : () => {
        if (selected.includes(c.id)) selected = selected.filter((x) => x !== c.id);
        else if (selected.length < 5) selected = [...selected, c.id];
        render();
      }
    })).map((el, i) => { el.style.setProperty("--i", String(i - (handCards.length - 1) / 2)); return el; }));

    const controls = h("div", { class: "pk-controls" },
      h("button", { class: "button button-primary", type: "button", disabled: busy || !selected.length || r.hands <= 0, onclick: play }, `Jouer la main${selected.length ? ` (${selected.length})` : ""}`),
      h("button", { class: "button button-secondary", type: "button", disabled: busy || !selected.length || r.discards <= 0, onclick: () => {
        P.discard(r, selected); selected = []; save(); render();
      } }, `Défausser (${r.discards})`),
      h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { P.setSort(r, "rank"); save(); render(); } }, "Trier : rang"),
      h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { P.setSort(r, "suit"); save(); render(); } }, "Trier : couleur"),
      selected.length ? h("button", { class: "button button-secondary pk-small", type: "button", disabled: busy, onclick: () => { selected = []; render(); } }, "Tout désélectionner") : null
    );

    return h("div", { class: "pk-play" },
      boss ? h("p", { class: "pk-bossline" }, `${boss.name} : ${boss.text}`) : null,
      h("div", { class: "pk-playtop" }, scorePanel, table),
      hand,
      controls,
      h("p", { class: "pk-note" }, `Pioche : ${r.draw.length} cartes`)
    );
  }

  function cashView() {
    const r = run();
    const c = r.cash;
    return h("div", { class: "pk-cash chamfer" },
      h("h3", { class: "subhead" }, c.saved ? "Sauvé par la Bouée de secours !" : "Manche gagnée"),
      h("ul", { class: "pk-lines" }, c.lines.map((l) => h("li", {}, h("span", {}, l.label), h("strong", {}, `+${l.n} €$`)))),
      c.lost.length ? h("p", { class: "pk-note is-bad" }, `Grillé : ${c.lost.join(", ")}`) : null,
      h("button", { class: "button button-primary pk-big", type: "button", onclick: () => { P.collect(r); toast = ""; save(); render(); } }, `Encaisser ${c.total} €$`)
    );
  }

  function shopView() {
    const r = run();
    const s = r.shop;
    const item = (it, i) => {
      if (it.sold) return h("div", { class: "pk-shopitem is-sold" }, "Vendu");
      const def = it.kind === "implant" ? P.implantById(it.id) : P.consById(it.id);
      const label = it.kind === "implant" ? ["", "Implant commun", "Implant peu commun", "Implant rare"][def.rarity] : it.kind === "patch" ? "Patch" : "Hack";
      return h("div", { class: `pk-shopitem k-${it.kind}${it.kind === "implant" ? ` r${def.rarity}` : ""}` },
        h("span", { class: "pk-kind" }, label),
        h("span", { class: "pk-jicon", "aria-hidden": "true" }, def.icon),
        h("span", { class: "pk-jname" }, def.name),
        h("span", { class: "pk-jtext" }, def.text),
        h("button", { class: "button button-primary pk-small", type: "button", disabled: r.money < it.price, onclick: () => {
          const err = P.buy(r, i); say(err || `${def.name} acheté.`); save(); render();
        } }, it.price ? `Acheter · ${it.price} €$` : "Gratuit !"));
    };
    const card = s.card;
    return h("div", { class: "pk-shop" },
      h("h3", { class: "subhead" }, "Boutique du fixer"),
      h("div", { class: "pk-shopgrid" },
        s.items.map(item),
        card.sold
          ? h("div", { class: "pk-shopitem is-sold" }, "Vendu")
          : h("div", { class: "pk-shopitem k-card" },
            h("span", { class: "pk-kind" }, "Carte à ajouter au deck"),
            cardEl(card),
            h("span", { class: "pk-jtext" }, P.ENH[card.e].text),
            h("button", { class: "button button-primary pk-small", type: "button", disabled: r.money < card.price, onclick: () => { const err = P.buy(r, "card"); say(err || "Carte ajoutée à ton deck."); save(); render(); } }, `Acheter · ${card.price} €$`))),
      h("div", { class: "pk-controls" },
        h("button", { class: "button button-secondary", type: "button", disabled: !r.freeRerolls && r.money < s.reroll, onclick: () => { if (P.reroll(r)) { toast = ""; save(); render(); } } },
          r.freeRerolls ? `Relancer (gratuit ×${r.freeRerolls})` : `Relancer · ${s.reroll} €$`),
        h("button", { class: "button button-primary", type: "button", onclick: () => { P.leaveShop(r); toast = ""; save(); render(); } }, "Manche suivante →"))
    );
  }

  // Fin de partie : récompenses versées une seule fois, statistiques mises à jour, partie effacée.
  function finish() {
    const r = run();
    const rw = P.runRewards(r);
    const st = sv().stats;
    st.runs += 1;
    if (rw.won) st.wins += 1;
    st.bestAnte = Math.max(st.bestAnte, rw.ante);
    st.bestHand = Math.max(st.bestHand, r.stats.bestHand);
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
        h("li", {}, h("span", {}, "Meilleure main"), h("strong", {}, `${fmt(s.best)}${s.bestType ? ` (${P.handById(s.bestType).name})` : ""}`)),
        h("li", {}, h("span", {}, "Mains jouées"), h("strong", {}, fmt(s.hands))),
        h("li", {}, h("span", {}, "Crédits gagnés"), h("strong", {}, `+${fmtShort(s.credits)} ¤`)),
        s.blue ? h("li", {}, h("span", {}, "Pièces bleues"), h("strong", {}, `+${s.blue} ●`)) : null),
      s.jokers.length ? h("p", { class: "pk-note" }, `Implants : ${s.jokers.map((id) => P.implantById(id).name).join(", ")}`) : null,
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

  async function play() {
    const r = run();
    if (busy || !selected.length) return;
    const ids = selected.slice(0, 5);
    // copie des cartes avant la main (le verre peut se briser)
    const cards = ids.map((id) => ({ ...P.cardById(r, id) }));
    const order = P.evaluate(cards, { four: P.hasFour(r) }).scoring.map((c) => c.id);
    const pos = (c) => (order.includes(c.id) ? order.indexOf(c.id) : 99);
    cards.sort((a, b) => pos(a) - pos(b));        // cartes comptées d'abord, dans l'ordre du score
    selected = [];
    const res = P.playHand(r, ids);
    if (!res) return;
    save();
    busy = true;
    fast = prefersReducedMotion();
    anim = { cards, scoring: res.scoring, dead: res.dead, jam: res.jammed, chips: 0, mult: 0, text: "" };
    for (const e of res.events) {
      anim.chips = e.chips;
      anim.mult = e.mult;
      if (e.kind === "base") anim.text = e.text;
      anim.hi = e.card ?? null;
      anim.held = e.held ?? null;
      anim.joker = e.joker ?? null;
      anim.float = e.kind === "base" ? null : { kind: e.kind, text: e.text };
      if (active) render();
      if (!fast) await sleep(e.kind === "base" ? 450 : Math.max(110, 260 - res.events.length * 4));
    }
    anim.hi = null; anim.held = null; anim.joker = null;
    anim.float = { kind: "total", text: `${fmt(res.total)}` };
    if (active) render();
    if (!fast) await sleep(700);
    if (res.broken.length) say(`${res.broken.length} carte${res.broken.length > 1 ? "s" : ""} de verre brisée${res.broken.length > 1 ? "s" : ""} !`);
    else if (res.money) say(`+${res.money} €$`);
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
    else if (r.phase === "over" || r.phase === "won") body = overView();
    else {
      const view = { select: selectView, play: playView, cash: cashView, shop: shopView }[r.phase]();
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
  const signature = () => (run() ? `run:${JSON.stringify(run()).length}:${run().phase}` : `menu:${wallet.blue}:${sv().decks.length}:${!!summary}`);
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
