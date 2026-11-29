// js/ui-gwent.js — interface de « Duel Néon » (règles et IA dans gwent.js, cartes dans gwent-data.js).
//
// Écrans : accueil (adversaires, collection, paquets, cartes gagnées dans l'arcade), construction du deck, match.
// Le match en cours est sauvegardé après chaque coup (wallet.data.gwent.match).

import * as G from "./gwent.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const AB = { spy: "Espion", medic: "Médecin", muster: "Rassemblement", bond: "Lien", morale: "Moral", horn: "Cor", draw: "Pioche", gamble: "Quitte ou double" };
const rowIcon = (row) => (row === "agile" ? "⚔/➹" : row === null ? "✦" : G.ROWS[row].icon);

export function createGwentUI(root, wallet) {
  let active = false;
  let screen = "home";          // home · deck · match
  let sel = null;               // { idx, need } carte de la main en attente d'un choix
  let info = null;              // id de la carte affichée dans le panneau d'info
  let aiTimer = 0;
  let result = null;            // fin de match : récompenses
  let packShown = null;         // cartes du dernier paquet ouvert
  let filter = "all";
  let lastBlue = -1;

  const sv = () => wallet.data.gwent;
  const save = () => wallet.saveGwent();
  const match = () => sv().match;

  /* ---------- Cartes ---------- */

  function cardFace(id, { big = false, powerVal = null, onclick = null, cls = "", count = null } = {}) {
    const d = G.cardById(id);
    const p = powerVal ?? d.str;
    const delta = powerVal === null || d.hero ? "" : p > d.str ? " is-up" : p < d.str ? " is-down" : "";
    const kids = [
      h("span", { class: `gw-str${delta}` }, d.kind === "special" ? "✦" : String(p)),
      h("span", { class: "gw-cname" }, d.name),
      big ? h("span", { class: "gw-ctext" }, d.text) : null,
      h("span", { class: "gw-cfoot" }, h("span", {}, rowIcon(d.row)), h("span", {}, d.hero ? "Héros" : d.ab ? AB[d.ab] : d.kind === "special" ? "Spéciale" : "")),
      count !== null ? h("span", { class: "gw-count" }, `×${count}`) : null
    ];
    const props = { class: `gw-card r${d.rarity}${d.hero ? " is-hero" : ""}${d.kind === "special" ? " is-special" : ""}${big ? " is-big" : ""}${cls}`, title: `${d.name} — ${d.text}` };
    if (onclick) return h("button", { ...props, type: "button", onclick }, kids);
    return h("div", props, kids);
  }

  /* ---------- Accueil ---------- */

  function claimable() {
    const d = wallet.data;
    return G.UNLOCKS.filter((u) => !sv().claimed.includes(u.id) && u.test(d));
  }

  function homeView() {
    const s = sv();
    const errs = G.deckErrors(s.deck);
    const toClaim = claimable();
    return h("div", { class: "gw-home" },
      h("p", { class: "game-rules" },
        "Jeu de cartes façon Gwent : 3 rangées (Mêlée ⚔, Distance ➹, Hack ⌁), 10 cartes en main pour tout le match, 2 vies. ",
        "Pose une carte par tour ou passe ; quand les deux ont passé, la plus grosse force gagne la manche. Garde des cartes pour la suite ! ",
        "Les héros de l'arcade (Brick, Nyx, le Dieu-Machine…) se gagnent en jouant aux autres jeux."),
      s.match ? h("div", { class: "gw-resume chamfer" }, h("p", {}, `Match en cours contre ${G.OPPONENTS.find((o) => o.id === s.match.opp).name}.`),
        h("button", { class: "button button-primary", type: "button", onclick: () => { screen = "match"; render(); kickAi(); } }, "Reprendre"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { if (!window.confirm("Abandonner ce match (compté comme une défaite) ?")) return; s.match = null; s.losses++; save(); render(); } }, "Abandonner")) : null,
      h("h3", { class: "subhead" }, "Adversaires"),
      h("ol", { class: "gw-ladder" }, G.OPPONENTS.map((o, i) => {
        const open = G.opponentOpen(s, i);
        const beaten = s.beaten.includes(o.id);
        return h("li", { class: `gw-opp chamfer${open ? "" : " is-locked"}`, style: `--oc:${o.color}` },
          h("strong", {}, o.name), h("small", {}, o.title),
          h("span", { class: "gw-oppmeta" }, beaten ? "✓ battu" : open ? `1re victoire : +${i === G.OPPONENTS.length - 1 ? 3 : 1} ●` : "🔒 bats le précédent"),
          h("button", { class: "button button-primary gw-small", type: "button", disabled: !open || errs.length || !!s.match, onclick: () => startMatch(i) }, "Défier"));
      })),
      errs.length ? h("p", { class: "gw-warn" }, `Ton deck doit avoir ${errs.join(", ")}.`) : null,
      h("div", { class: "gw-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { screen = "deck"; render(); } }, `Construire mon deck (${s.deck.length} cartes)`),
        h("button", { class: "button button-secondary", type: "button", disabled: wallet.blue < G.PACK_PRICE, onclick: buyPack }, `Paquet de ${G.PACK_SIZE} cartes · ${G.PACK_PRICE} ●`)),
      packShown ? h("div", { class: "gw-pack" }, h("p", { class: "gw-note" }, "Dans le paquet :"), h("div", { class: "gw-cards" }, packShown.map((id) => cardFace(id, { big: true })))) : null,
      h("h3", { class: "subhead" }, "Cartes à gagner dans l'arcade"),
      toClaim.length ? h("p", { class: "gw-claim" }, `${toClaim.length} carte${toClaim.length > 1 ? "s" : ""} à récupérer !`,
        h("button", { class: "button button-primary gw-small", type: "button", onclick: claimAll }, "Récupérer")) : null,
      h("ul", { class: "gw-unlocks" }, G.UNLOCKS.map((u) => {
        const got = s.claimed.includes(u.id);
        const ready = !got && u.test(wallet.data);
        return h("li", { class: got ? "is-got" : ready ? "is-ready" : "" }, cardFace(u.id), h("span", {}, got ? "✓ obtenue" : ready ? "Prête à récupérer" : u.how));
      })),
      h("p", { class: "gw-note" }, `Victoires : ${fmt(s.wins)} · défaites : ${fmt(s.losses)} · cartes possédées : ${Object.values(s.coll).reduce((a, n) => a + n, 0)}`));
  }

  function claimAll() {
    const s = sv();
    for (const u of claimable()) { s.claimed.push(u.id); s.coll[u.id] = (s.coll[u.id] || 0) + 1; }
    save(); render();
  }

  function buyPack() {
    const s = sv();
    if (!wallet.spendBlue(G.PACK_PRICE)) return;
    packShown = G.openPack();
    for (const id of packShown) s.coll[id] = Math.min(9, (s.coll[id] || 0) + 1);
    save(); render();
  }

  /* ---------- Deck ---------- */

  function deckView() {
    const s = sv();
    const inDeck = {};
    for (const id of s.deck) inDeck[id] = (inDeck[id] || 0) + 1;
    const ids = G.CARDS.map((c) => c.id).filter((id) => s.coll[id] && (filter === "all" || (filter === "special" ? G.cardById(id).kind === "special" : G.cardById(id).row === Number(filter) || ((filter === "0" || filter === "1") && G.cardById(id).row === "agile"))));
    const errs = G.deckErrors(s.deck);
    const sum = s.deck.reduce((a, id) => a + G.cardById(id).str, 0);
    return h("div", { class: "gw-deck" },
      h("div", { class: "gw-actions" },
        h("button", { class: "button button-primary", type: "button", onclick: () => { screen = "home"; save(); render(); } }, "← Retour"),
        h("span", { class: `gw-deckinfo${errs.length ? " is-bad" : ""}` }, `${s.deck.length} cartes · force totale ${sum} · ${errs.length ? errs.join(", ") : "deck valide"}`)),
      h("div", { class: "gw-filters" }, [["all", "Toutes"], ["0", "⚔ Mêlée"], ["1", "➹ Distance"], ["2", "⌁ Hack"], ["special", "✦ Spéciales"]].map(([id, l]) =>
        h("button", { class: `br-chip${filter === id ? " is-on" : ""}`, type: "button", onclick: () => { filter = id; render(); } }, l))),
      h("p", { class: "gw-note" }, "Clique sur une carte de ta collection pour l'ajouter, sur une carte du deck pour la retirer."),
      h("div", { class: "gw-split" },
        h("section", {}, h("h3", { class: "subhead" }, "Collection"),
          h("div", { class: "gw-cards" }, ids.map((id) => {
            const left = s.coll[id] - (inDeck[id] || 0);
            return cardFace(id, { count: left, cls: left ? "" : " is-off", onclick: left ? () => { s.deck.push(id); render(); } : null });
          }))),
        h("section", {}, h("h3", { class: "subhead" }, "Ton deck"),
          h("div", { class: "gw-cards" }, Object.keys(inDeck).sort((a, b) => G.cardById(b).str - G.cardById(a).str).map((id) =>
            cardFace(id, { count: inDeck[id], onclick: () => { s.deck.splice(s.deck.lastIndexOf(id), 1); render(); } }))))));
  }

  /* ---------- Match ---------- */

  function startMatch(i) {
    const s = sv();
    const st = G.newMatch(s.deck, G.OPPONENTS[i].deck, (Math.random() * 2 ** 32) >>> 0);
    st.opp = G.OPPONENTS[i].id;
    st.oppIdx = i;
    s.match = st;
    result = null; sel = null; info = null;
    screen = "match";
    save(); render();
  }

  function after() {
    const st = match();
    sel = null;
    if (st.over) { finishMatch(); return; }
    save();
    render();
    kickAi();
  }

  function kickAi() {
    const st = match();
    if (!st || st.over || st.phase !== "play" || st.turn !== 1 || aiTimer) return;
    aiTimer = setTimeout(() => {
      aiTimer = 0;
      const m = match();
      if (!m || m.over || m.turn !== 1 || !active) return;
      const mv = G.aiMove(m, 1);
      if (mv.type === "pass" || !G.play(m, 1, mv.idx, mv.opts)) G.pass(m, 1);
      after();
    }, 750);
  }

  function finishMatch() {
    const s = sv();
    const st = match();
    const i = st.oppIdx;
    if (st.winner === 0) {
      const rw = G.winReward(s, i);
      const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
      s.wins++;
      if (!s.beaten.includes(st.opp)) s.beaten.push(st.opp);
      if (rw.card) s.coll[rw.card] = Math.min(9, (s.coll[rw.card] || 0) + 1);
      wallet.addCredits(credits);
      if (rw.blue) wallet.addBlue(rw.blue);
      result = { win: true, credits, blue: rw.blue, card: rw.card, scores: st.scores, opp: st.opp };
    } else {
      s.losses++;
      result = { win: false, draw: st.winner === -1, scores: st.scores, opp: st.opp };
    }
    s.match = null;
    save();
    render();
  }

  function rowEl(st, side, r) {
    const pl = st.p[side];
    const selecting = side === 0 && sel && sel.need === "row" && rowAllowed(r);
    const kids = [
      h("span", { class: "gw-rowhead" }, h("b", {}, G.ROWS[r].icon), h("strong", {}, String(G.rowScore(st, side, r))),
        pl.horns[r] ? h("i", { title: "Overclock : force doublée" }, "×2") : null,
        st.weather[r] ? h("i", { class: "is-weather", title: "Météo : unités à 1" }, "☁") : null),
      h("div", { class: "gw-rowcards" }, pl.rows[r].map((x) => {
        const canDecoy = side === 0 && sel?.need === "decoy" && !x.decoy && !G.cardById(x.id).hero;
        return cardFace(x.id, { powerVal: G.power(st, side, r, x), cls: `${x.decoy ? " is-decoy" : ""}${canDecoy ? " is-target" : ""}`,
          onclick: canDecoy ? () => { G.play(st, 0, sel.idx, { target: { r, uid: x.uid } }); after(); } : () => { info = x.id; render(); } });
      }))
    ];
    if (selecting) return h("button", { class: `gw-row is-target${r === 2 ? " is-hack" : ""}`, type: "button", onclick: () => { G.play(st, 0, sel.idx, { row: r }); after(); } }, kids);
    return h("div", { class: `gw-row${side === 1 ? " is-opp" : ""}` }, kids);
  }

  function rowAllowed(r) {
    const st = match();
    const d = G.cardById(st.p[0].hand[sel.idx]);
    if (d.special === "horn") return !st.p[0].horns[r];
    return r === 0 || r === 1;
  }

  function sideBar(st, side) {
    const pl = st.p[side];
    const opp = G.OPPONENTS.find((o) => o.id === st.opp);
    return h("div", { class: `gw-bar${st.turn === side && !st.over && st.phase === "play" ? " is-turn" : ""}` },
      h("strong", { style: side === 1 ? `color:${opp.color}` : "" }, side === 0 ? "Toi" : opp.name),
      h("span", { class: "gw-lives", "aria-label": `${st.lives[side]} vie(s)` }, "◆".repeat(st.lives[side]) + "◇".repeat(2 - st.lives[side])),
      h("span", {}, `Main ${pl.hand.length}`), h("span", {}, `Deck ${pl.deck.length}`),
      h("span", { class: "gw-total" }, String(G.total(st, side))),
      st.passed[side] ? h("span", { class: "gw-passed" }, "A PASSÉ") : null);
  }

  function matchView() {
    const st = match();
    if (!st) return resultView();
    const myTurn = st.phase === "play" && st.turn === 0 && !st.passed[0] && !st.over;
    const hand = st.p[0].hand;
    const medic = sel?.need === "medic" ? G.medicTargets(st, 0) : null;
    const infoId = info ?? (sel ? hand[sel.idx] : null);
    return h("div", { class: "gw-match" },
      h("div", { class: "gw-board chamfer" },
        sideBar(st, 1),
        [2, 1, 0].map((r) => rowEl(st, 1, r)),
        h("div", { class: "gw-weather" }, st.weather.some(Boolean) ? `Météo : ${["Smog (Mêlée)", "Pluie acide (Distance)", "Blackout (Hack)"].filter((_, i) => st.weather[i]).join(" · ")}` : `Manche ${st.round}`),
        [0, 1, 2].map((r) => rowEl(st, 0, r)),
        sideBar(st, 0)),
      st.phase === "mulligan"
        ? h("div", { class: "gw-banner" }, `Tu peux changer encore ${st.mulligans} carte${st.mulligans > 1 ? "s" : ""} : clique sur une carte de ta main.`,
          h("button", { class: "button button-primary gw-small", type: "button", onclick: () => { G.endMulligan(st); after(); } }, "Commencer le match"))
        : h("div", { class: "gw-banner" },
          st.over ? "" : myTurn ? (sel ? (sel.need === "row" ? "Choisis une rangée (en surbrillance)." : sel.need === "decoy" ? "Choisis l'unité à reprendre." : "Choisis l'unité à ramener.") : "À toi : pose une carte ou passe.") : st.turn === 1 ? "L'adversaire réfléchit…" : "Tu as passé.",
          sel ? h("button", { class: "button button-secondary gw-small", type: "button", onclick: () => { sel = null; render(); } }, "Annuler") : null,
          myTurn && !sel ? h("button", { class: "button button-secondary gw-small", type: "button", onclick: () => {
            if (G.total(st, 0) <= G.total(st, 1) && st.p[0].hand.length && !window.confirm("Tu es derrière (ou à égalité) : passer maintenant te fera perdre la manche. Passer quand même ?")) return;
            G.pass(st, 0); after();
          } }, "Passer") : null),
      medic ? h("div", { class: "gw-medic" }, h("p", { class: "gw-note" }, "Défausse :"), h("div", { class: "gw-cards" }, medic.map((m) =>
        cardFace(m.id, { onclick: () => { G.play(st, 0, sel.idx, { target: m.i }); after(); } })))) : null,
      h("div", { class: "gw-hand" }, hand.map((id, i) => cardFace(id, {
        cls: sel?.idx === i ? " is-sel" : "",
        onclick: () => {
          info = null;
          if (st.phase === "mulligan") { if (G.mulligan(st, i)) { save(); render(); } return; }
          if (!myTurn) { info = id; render(); return; }
          const need = G.needs(st, 0, id);
          if (!need) { G.play(st, 0, i); after(); return; }
          sel = sel?.idx === i ? null : { idx: i, need };
          render();
        }
      }))),
      h("div", { class: "gw-side" },
        infoId ? cardFace(infoId, { big: true }) : h("p", { class: "gw-note" }, "Clique une carte du plateau pour lire son effet."),
        h("ol", { class: "gw-log" }, st.log.slice(0, 8).map((l) => h("li", {}, l)))));
  }

  function resultView() {
    const r = result;
    if (!r) { screen = "home"; return homeView(); }
    const opp = G.OPPONENTS.find((o) => o.id === r.opp);
    return h("div", { class: "gw-result chamfer" },
      h("h3", { class: "subhead" }, r.win ? `Victoire contre ${opp.name} !` : r.draw ? "Match nul" : `Défaite contre ${opp.name}`),
      h("p", {}, `Manches : ${r.scores.map(([a, b]) => `${a}–${b}`).join(" · ")}`),
      r.win ? h("p", {}, `+${fmtShort(r.credits)} crédits${r.blue ? ` · +${r.blue} ●` : ""}`) : null,
      r.win && r.card ? h("div", {}, h("p", { class: "gw-note" }, "Carte gagnée :"), cardFace(r.card, { big: true })) : null,
      h("button", { class: "button button-primary", type: "button", onclick: () => { result = null; screen = "home"; render(); } }, "Continuer"));
  }

  /* ---------- Rendu ---------- */

  function render() {
    if (!active) return;
    lastBlue = wallet.blue;
    const view = screen === "deck" ? deckView() : screen === "match" ? matchView() : homeView();
    root.replaceChildren(h("div", { class: "gw-root" }, view));
  }

  wallet.subscribe(() => {
    // seulement l'accueil dépend du portefeuille (bouton du paquet) : pas de rendu à chaque gain du Clicker
    if (active && screen === "home" && wallet.blue !== lastBlue) render();
  });

  return {
    activate() { active = true; if (match() && screen === "home") screen = "home"; render(); kickAi(); },
    deactivate() { active = false; clearTimeout(aiTimer); aiTimer = 0; }
  };
}
