// js/ui-life.js — interface du simulateur de vie « Néonville » (page secrète personnage.html).
// Colonne de gauche : portrait animé, date, argent, besoins, compétences. À droite : le lieu, ses actions, les trajets
// et le journal. Le personnage est l'avatar kawaii de l'arcade (onglet « Personnage ») : sa garde-robe (ui-avatar.js)
// s'ouvre dans une fenêtre, chez soi pour s'habiller, à la boutique Lumen pour acheter en euros.

import { h } from "./ui.js";
import { drawAvatar } from "./avatar-art.js";
import { LOCATIONS, NEEDS, SKILLS, NPCS, JOBS, RENT } from "./life-data.js";
import {
  SAVE_KEY, freshLife, sanitizeLife, actionsHere, doAction, travel, travelTime, currentEvent, chooseEvent, wait,
  dateText, isNight, friendLevel, daysToRent, npcsHere
} from "./life.js";
import { createAvatarUI } from "./ui-avatar.js";
import { euroPrice, styleOf } from "./life-avatar.js";

export function createLifeUI(root, wallet, life) {
  let shopOpen = false;
  const look = () => wallet.data.avatar.look;
  const style = () => styleOf(look());
  const ctx = () => ({ style: style(), grant: (key) => wallet.avatarGrant(key) });
  const save = life.save;
  const S = () => life.state;

  /* ---------- Structure ---------- */

  const portrait = h("canvas", { class: "life-portrait", role: "img", "aria-label": "Ton personnage" });
  const nameEl = h("h2", { class: "life-name" });
  const dateEl = h("p", { class: "life-date" });
  const moneyEl = h("p", { class: "life-money" });
  const needsEl = h("div", { class: "life-needs" });
  const skillsEl = h("div", { class: "life-skills" });
  const infoEl = h("div", { class: "life-info" });
  const wardrobeBtn = h("button", { class: "button button-secondary", type: "button", onclick: () => openWardrobe(false) }, "Garde-robe");
  const friendsBtn = h("button", { class: "button button-secondary", type: "button", onclick: openFriends }, "Relations");
  let resetArmed = false;
  const resetBtn = h("button", { class: "link-button life-reset", type: "button", onclick: resetLife }, "Recommencer une nouvelle vie");

  const locTitle = h("h1", { class: "life-loc-title" });
  const locText = h("p", { class: "life-loc-text" });
  const eventEl = h("div", { class: "life-event", role: "alert", hidden: true });
  const actionsEl = h("div", { class: "life-actions" });
  const travelEl = h("div", { class: "life-travel" });
  const logEl = h("ol", { class: "life-log", "aria-live": "polite" });
  const startEl = h("div", { class: "life-start", hidden: true });

  root.append(h("div", { class: "life-layout" },
    h("aside", { class: "life-side chamfer" }, portrait, nameEl, dateEl, moneyEl, needsEl,
      h("h3", { class: "life-sub" }, "Compétences"), skillsEl, infoEl,
      h("div", { class: "life-side-actions" }, wardrobeBtn, friendsBtn), resetBtn),
    h("section", { class: "life-main" }, startEl, locTitle, locText, eventEl, actionsEl,
      h("h3", { class: "life-sub" }, "Se déplacer"), travelEl,
      h("h3", { class: "life-sub" }, "Journal"), logEl)));

  // Fenêtres : garde-robe / boutique, relations.
  const wardrobeRoot = h("div", { class: "life-wardrobe-root" });
  const wardrobeTitle = h("h2", { class: "life-dialog-title" });
  const wardrobe = h("dialog", { class: "life-dialog", "aria-labelledby": "wardrobe-title" },
    h("div", { class: "life-dialog-head" }, wardrobeTitle, h("button", { class: "button button-primary", type: "button", onclick: () => wardrobe.close() }, "Fermer")),
    wardrobeRoot);
  wardrobeTitle.id = "wardrobe-title";
  const friendsList = h("div", { class: "life-friends" });
  const friends = h("dialog", { class: "life-dialog life-dialog-small", "aria-labelledby": "friends-title" },
    h("div", { class: "life-dialog-head" }, h("h2", { class: "life-dialog-title", id: "friends-title" }, "Relations"),
      h("button", { class: "button button-primary", type: "button", onclick: () => friends.close() }, "Fermer")),
    friendsList);
  document.body.append(wardrobe, friends);

  const persoUI = createAvatarUI(wardrobeRoot, wallet, {
    euro: { shop: () => shopOpen, money: () => life.purse.money, spend: (n) => life.purse.spend(n), priceOf: euroPrice }
  });
  wardrobe.addEventListener("close", () => { persoUI.deactivate(); shopOpen = false; render(); });

  function openWardrobe(shop) {
    if (!shop && S().loc !== "chambre" && S().started) { flash("Ta garde-robe est chez toi."); return; }
    shopOpen = shop;
    wardrobeTitle.textContent = shop ? "Boutique Lumen" : "Garde-robe";
    wardrobe.showModal();
    persoUI.activate();
  }

  function openFriends() {
    friendsList.replaceChildren();
    for (const [id, n] of Object.entries(NPCS)) {
      const p = S().npcs[id];
      friendsList.append(h("div", { class: "life-friend" },
        h("strong", {}, p.met ? n.name : "???"),
        h("span", { class: "life-friend-level" }, p.met ? friendLevel(p.f) : "Pas encore rencontré·e"),
        bar(p.f, "friend"),
        h("small", {}, n.hint)));
    }
    friends.showModal();
  }

  function resetLife() {
    if (!resetArmed) { resetArmed = true; resetBtn.textContent = "Sûr ? Clique encore pour tout effacer"; setTimeout(() => { resetArmed = false; resetBtn.textContent = "Recommencer une nouvelle vie"; }, 4000); return; }
    resetArmed = false;
    life.reset();
    resetBtn.textContent = "Recommencer une nouvelle vie";
    render();
  }

  const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}` : `${m} min`);
  let flashMsg = "";
  function flash(t) { flashMsg = t; render(); }

  /* ---------- Affichage ---------- */

  function bar(v, kind) {
    return h("span", { class: `life-bar life-bar-${kind}${v < 20 ? " is-low" : ""}`, role: "meter", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(v)) },
      h("span", { class: "life-bar-fill", style: `width:${Math.round(v)}%` }));
  }

  function act(id) {
    if (doAction(S(), id, ctx())) { flashMsg = ""; save(); render(); }
  }

  function renderSide() {
    const s = S();
    nameEl.textContent = s.name || "???";
    dateEl.textContent = dateText(s) + (isNight(s) ? " · nuit" : "");
    moneyEl.textContent = `${Math.floor(s.money)} €` + (s.debt ? ` · dette ${s.debt} €` : "") + ` · loyer de ${RENT} € dans ${daysToRent(s)} j`;
    needsEl.replaceChildren(...NEEDS.map((n) => h("div", { class: "life-need" }, h("span", {}, `${n.icon} ${n.name}`), bar(s.needs[n.id], n.id))));
    skillsEl.replaceChildren(...SKILLS.map((k) => h("div", { class: "life-skill" }, h("span", {}, k.name), h("strong", {}, String(Math.floor(s.skills[k.id]))))));
    const jobs = s.jobs.map((j) => JOBS[j].name).join(", ") || "aucun";
    const last = s.school.grades.at(-1);
    infoEl.replaceChildren(
      h("p", {}, h("strong", {}, "Boulot : "), jobs),
      h("p", {}, h("strong", {}, "Frigo : "), `${s.inv.ingredients} ingrédient(s), ${s.inv.repas} plat(s), ${s.inv.snack} snack(s)`),
      h("p", {}, h("strong", {}, "Style : "), String(style()), last !== undefined ? h("span", {}, ` · dernier examen ${last}/20`) : ""));
    wardrobeBtn.disabled = s.started && s.loc !== "chambre";
    wardrobeBtn.title = wardrobeBtn.disabled ? "Ta garde-robe est chez toi" : "";
  }

  function renderStart() {
    const s = S();
    startEl.hidden = s.started;
    if (s.started) return;
    const input = h("input", { type: "text", maxlength: "20", value: s.name, placeholder: "Veuillez saisir votre nom ici", "aria-label": "Nom de ton personnage", class: "life-input" });
    const hint = h("p", { class: "life-why", role: "status" });
    startEl.replaceChildren(
      h("h1", {}, "Bienvenue à Néonville"),
      h("p", {}, "Tu viens d'emménager seul·e dans un petit studio de Néonville, une ville moderne aux quartiers néon. Lundi, tu commences au Lycée Néon. Il va falloir étudier, trouver un petit boulot pour payer le loyer, manger, dormir… et te faire des amis."),
      h("label", { class: "life-label" }, "Nom ", input), hint,
      h("div", { class: "life-start-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => { s.name = input.value.trim(); save(); openWardrobe(false); } }, "Choisir mon apparence"),
        h("button", { class: "button button-primary", type: "button", onclick: () => {
          const name = input.value.trim();
          if (!name) { hint.textContent = "Écris d'abord le nom de ton personnage."; input.focus(); return; }
          s.name = name; s.started = true;
          s.log.push({ t: "Lun 07:00", text: "Premier jour à Néonville. Le réveil sonne : direction le lycée !", kind: "good" });
          save(); render();
        } }, "Commencer ma nouvelle vie")));
  }

  function renderMain() {
    const s = S();
    const loc = LOCATIONS[s.loc];
    const playing = s.started;
    for (const el of [locTitle, locText, actionsEl, travelEl]) el.hidden = !playing;
    if (!playing) return;
    locTitle.textContent = loc.name;
    const here = npcsHere(s).map((id) => (s.npcs[id].met ? NPCS[id].name : NPCS[id].who));
    locText.textContent = loc.text(s) + (here.length ? ` Tu aperçois : ${here.join(", ")}.` : "") + (flashMsg ? ` — ${flashMsg}` : "");

    // Événement en cours : il faut répondre avant de continuer.
    const ev = currentEvent(s);
    eventEl.hidden = !ev;
    eventEl.replaceChildren();
    if (ev) {
      eventEl.append(h("p", {}, ev.text), h("div", { class: "life-choices" }, ...ev.choices.map((c, i) => h("button", {
        class: "button button-primary", type: "button", disabled: !!(c.when && !c.when(s)),
        onclick: () => { chooseEvent(s, i, ctx()); save(); render(); }
      }, c.label))));
    }

    // Actions, regroupées.
    const groups = new Map();
    for (const a of actionsHere(s, ctx())) {
      if (!groups.has(a.group)) groups.set(a.group, []);
      const meta = [a.time ? dur(a.time) : "", a.cost ? `${a.cost} €` : ""].filter(Boolean).join(" · ");
      const btn = h("button", {
        class: `life-action${a.ok ? "" : " is-off"}`, type: "button", disabled: !a.ok || !!ev, title: a.ok ? "" : a.why,
        onclick: () => (a.shop ? openWardrobe(true) : act(a.id))
      }, h("span", {}, a.label), meta ? h("small", {}, meta) : "", !a.ok && a.why ? h("small", { class: "life-why" }, a.why) : "");
      groups.get(a.group).push(btn);
    }
    groups.set("Temps", [30, 60, 180].map((m) => h("button", { class: "life-action", type: "button", disabled: !!ev, onclick: () => { wait(s, m); save(); render(); } },
      h("span", {}, `Attendre ${m >= 60 ? `${m / 60} h` : `${m} min`}`))));
    actionsEl.replaceChildren(...[...groups].map(([g, btns]) => h("div", { class: "life-group" }, h("h3", { class: "life-sub" }, g), h("div", { class: "life-btns" }, ...btns))));

    // Trajets.
    travelEl.replaceChildren(...Object.entries(LOCATIONS).filter(([id]) => id !== s.loc).map(([id, l]) => h("div", { class: "life-dest" },
      h("strong", {}, l.name),
      h("div", { class: "life-btns" },
        h("button", { class: "life-action", type: "button", disabled: !!ev, onclick: () => { travel(s, id, false); save(); render(); } }, h("span", {}, "À pied"), h("small", {}, `${travelTime(s, id, false)} min`)),
        h("button", { class: "life-action", type: "button", disabled: !!ev || s.money < 2, onclick: () => { travel(s, id, true); save(); render(); } }, h("span", {}, "Bus"), h("small", {}, `${travelTime(s, id, true)} min · 2 €`))))));

    logEl.replaceChildren(...s.log.slice(-14).reverse().map((l) => h("li", { class: `life-log-${l.kind || "info"}` }, h("time", {}, l.t), " ", l.text)));
  }

  // Portrait animé (clignements), sur le fond du lieu.
  const anim = { blink: 0, nextBlink: 0, blinkEnd: 0 };
  function drawSide() {
    const l = look();
    const here = { ...l, bg: (S().started && LOCATIONS[S().loc].bg) || l.bg };
    // Clignement : yeux fermés un instant (sauf si le personnage les a déjà fermés).
    if (anim.blink && l.eyes !== "endormi") here.eyes = "endormi";
    drawAvatar(portrait, here, 6);
  }
  setInterval(() => {
    const now = performance.now();
    let ch = false;
    if (anim.blink && now >= anim.blinkEnd) { anim.blink = 0; ch = true; }
    if (!anim.blink && now >= anim.nextBlink) { anim.blink = 1; anim.blinkEnd = now + 150; anim.nextBlink = now + 2500 + Math.random() * 3500; ch = true; }
    if (ch && !document.hidden) drawSide();
  }, 60);

  function render() {
    renderSide();
    renderStart();
    renderMain();
    drawSide();
  }

  wallet.subscribe(() => { renderSide(); drawSide(); });
  render();
  return { render };
}

// Sauvegarde du simulateur (séparée du portefeuille de l'arcade, où vit le personnage).
export function createLifeSave() {
  let ls = null;
  try { ls = window.localStorage; } catch { ls = null; }
  let raw = null;
  try { raw = JSON.parse(ls?.getItem(SAVE_KEY) || "null"); } catch { raw = null; }
  const box = { state: raw ? sanitizeLife(raw) : freshLife() };
  box.save = () => { try { ls?.setItem(SAVE_KEY, JSON.stringify(box.state)); } catch { /* stockage indisponible */ } };
  box.reset = () => { box.state = freshLife(); box.save(); };
  box.purse = {
    get money() { return box.state.money; },
    spend(n) { if (box.state.money < n) return false; box.state.money -= n; box.save(); return true; }
  };
  return box;
}
