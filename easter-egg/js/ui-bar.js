// js/ui-bar.js — interface du « Dernier Verre » (la logique est dans bar.js, les dessins dans bar-art.js).
//
// En haut : la salle (canvas animé) et la boîte de dialogue (clic ou Entrée pour continuer).
// En bas : le mixeur et le carnet de recettes. Le mixeur ne sert que quand un client attend sa commande.
// Fin de nuit : la caisse, les récompenses pour l'arcade, les liens avec les habitués et les améliorations du bar.

import * as B from "./bar.js";
import { EPILOGUE } from "./bar-data.js";
import { W, H, drawScene, mixColor, randomLook } from "./bar-art.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

export function createBarUI(root, wallet) {
  let active = false;
  let raf = 0;
  let mix = B.emptyMix();
  let prepared = null;            // résultat de B.identify() après « Remuer » / « Secouer »
  let filter = "";                // filtre du carnet : "" · saveur · type · "noalc"
  let lastReward = null;

  const s = () => wallet.data.bar;
  const save = () => wallet.saveBar();

  /* ---------- Squelette (créé une fois) ---------- */

  const canvas = h("canvas", { class: "br-canvas", "aria-hidden": "true" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const hudEl = h("div", { class: "br-hud chamfer" });
  const speakerEl = h("span", { class: "br-speaker" });
  const textEl = h("span", { class: "br-text" });
  const nextEl = h("span", { class: "br-next", "aria-hidden": "true" }, "▸");
  const dialogEl = h("button", { class: "br-dialog chamfer", type: "button", onclick: onDialog }, speakerEl, textEl, nextEl);
  const liveEl = h("p", { class: "visually-hidden", role: "status", "aria-live": "polite" });
  const benchEl = h("div", { class: "br-bench" });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Tu es barman au Dernier Verre, dans le quartier de Kabuki. Écoute les clients, devine ce qu'ils veulent, puis prépare le cocktail : ",
      "doses des 5 ingrédients, glaçons, vieilli, puis remuer ou secouer. Le carnet donne toutes les recettes. ",
      "Un « grand format » = toutes les doses ×2. Un cocktail réussi rapporte son prix et un pourboire."),
    hudEl,
    h("div", { class: "br-stage chamfer" }, canvas, dialogEl),
    liveEl,
    benchEl
  );

  /* ---------- Dialogue ---------- */

  function visitInfo(v) {
    if (!v) return null;
    if (v.who) return { name: B.CHARACTERS[v.who].name, color: B.CHARACTERS[v.who].color, look: B.CHARACTERS[v.who].look };
    return { name: v.passer || "Client", color: "#d0d0d8", look: randomLook(v.look || 1) };
  }

  // Réplique affichée : { who, color, text, narr }
  function currentLine() {
    const st = s();
    const jun = B.CHARACTERS.jun;
    if (st.step === "open") return { who: jun.name, color: jun.color, text: B.openLines(st)[st.line] };
    if (st.step === "close") return { who: jun.name, color: jun.color, text: B.closeLines(st)[st.line] };
    if (st.step === "summary") return { who: "", text: "Fin de la nuit." };
    const v = B.currentVisit(st);
    const info = visitInfo(v);
    if (st.step === "intro") return { who: info.name, color: info.color, text: v.intro[st.line] };
    if (st.step === "order") return { who: info.name, color: info.color, text: v.intro[v.intro.length - 1], order: true };
    return { who: info.name, color: info.color, text: B.reactLines(st, v)[st.line] };
  }

  function renderDialog() {
    const line = currentLine();
    const narr = line.text?.startsWith("*") && line.text.endsWith("*");
    speakerEl.textContent = narr ? "" : line.who;
    speakerEl.style.color = line.color || "";
    textEl.textContent = narr ? line.text.slice(1, -1) : line.text;
    textEl.classList.toggle("is-narr", narr);
    dialogEl.classList.toggle("is-order", !!line.order);
    nextEl.textContent = line.order ? "Prépare la commande ↓" : "▸";
    dialogEl.disabled = !!line.order || s().step === "summary";
    liveEl.textContent = `${narr ? "" : `${line.who} : `}${textEl.textContent}`;
  }

  function onDialog() {
    const st = s();
    if (st.step === "order" || st.step === "summary") return;
    const step = B.advance(st);
    if (step === "summary") giveRewards();
    if (step === "order") { mix = B.emptyMix(); prepared = null; }
    save();
    render();
  }

  // Récompenses de la nuit pour l'arcade : versées une seule fois.
  function giveRewards() {
    const st = s();
    if (st.tonight.rewarded) return;
    const rw = B.nightRewards(st);
    const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
    st.tonight.rewarded = true;
    lastReward = { ...rw, credits };
    wallet.addCredits(credits);
    if (rw.blue) wallet.addBlue(rw.blue);
  }

  /* ---------- Infos ---------- */

  function renderHud() {
    const st = s();
    const visits = B.nightVisits(st);
    const hour = 20 + Math.min(8, Math.round((st.visit / Math.max(1, visits.length)) * 8));
    hudEl.replaceChildren(
      h("p", {}, `Nuit ${st.night}`, h("small", {}, B.isStory(st) ? ` · histoire ${st.night}/${B.STORY_NIGHTS}` : " · service libre")),
      h("p", {}, "Heure ", h("strong", {}, `${String(hour % 24).padStart(2, "0")}:00`)),
      h("p", {}, "Clients ", h("strong", {}, `${Math.min(st.visit + (st.step === "react" ? 1 : 0), visits.length)} / ${visits.length}`)),
      h("p", {}, "Réussis ", h("strong", {}, `${st.tonight.ok} / ${st.tonight.served}`)),
      h("p", { class: "br-money" }, "Caisse ", h("strong", {}, `${fmt(st.money)} €$`))
    );
  }

  /* ---------- Mixeur ---------- */

  const glassStyle = () => `--gc:${mixColor(mix)}`;

  function mixer() {
    const st = s();
    const ordering = st.step === "order";
    const total = B.mixTotal(mix);
    const set = (k, v) => { mix[k] = Math.max(0, Math.min(B.MAX_UNITS, v)); prepared = null; render(); };
    const rows = B.INGREDIENTS.map((ing) => h("div", { class: "br-ing", style: `--ic:${ing.color}` },
      h("button", { class: "br-ingname", type: "button", disabled: !ordering || total >= B.MAX_UNITS, title: ing.text, onclick: () => set(ing.id, mix[ing.id] + 1) }, ing.name),
      h("button", { class: "br-step", type: "button", "aria-label": `Retirer une dose de ${ing.name}`, disabled: !ordering || !mix[ing.id], onclick: () => set(ing.id, mix[ing.id] - 1) }, "−"),
      h("span", { class: "br-count" }, String(mix[ing.id])),
      h("button", { class: "br-step", type: "button", "aria-label": `Ajouter une dose de ${ing.name}`, disabled: !ordering || total >= B.MAX_UNITS, onclick: () => set(ing.id, mix[ing.id] + 1) }, "+"),
      h("span", { class: "br-pips", "aria-hidden": "true" }, Array.from({ length: Math.min(10, mix[ing.id]) }, () => h("i")))));

    const toggle = (k, label) => h("button", { class: `br-toggle${mix[k] ? " is-on" : ""}`, type: "button", "aria-pressed": String(mix[k]), disabled: !ordering, onclick: () => { mix[k] = !mix[k]; prepared = null; render(); } }, label);
    const prep = (shake) => { mix.shake = shake; prepared = B.identify(mix); render(); };

    let result = null;
    if (prepared) {
      const d = prepared.drink ? B.drinkById(prepared.drink) : null;
      result = h("div", { class: "br-result" },
        h("span", { class: "br-glass", style: glassStyle(), "aria-hidden": "true" }),
        h("p", {}, d ? h("strong", {}, `${d.name}${prepared.big ? " — grand format" : ""}`) : h("strong", { class: "is-bad" }, "Mélange inconnu"),
          d ? ` · ${prepared.alc ? `${prepared.alc} dose${prepared.alc > 1 ? "s" : ""} de Volt` : "sans alcool"}` : " · le client ne va pas aimer"),
        h("div", { class: "br-actions" },
          h("button", { class: "button button-primary", type: "button", onclick: serve }, "Servir"),
          h("button", { class: "button button-secondary", type: "button", onclick: () => { prepared = null; render(); } }, "Ajuster")));
    }

    return h("section", { class: "br-panel br-mixer chamfer", "aria-label": "Mixeur" },
      h("h3", { class: "subhead" }, "Mixeur"),
      ordering ? null : h("p", { class: "br-note" }, "Le mixeur s'active quand un client passe commande."),
      rows,
      h("p", { class: `br-total${total > B.MAX_UNITS ? " is-bad" : ""}` }, `${total} / ${B.MAX_UNITS} doses`),
      h("div", { class: "br-actions" },
        toggle("ice", "Glaçons"),
        toggle("aged", "Vieilli"),
        h("button", { class: "br-toggle", type: "button", disabled: !ordering || !total || total * 2 > B.MAX_UNITS, onclick: () => { for (const k of B.ING_IDS) mix[k] *= 2; prepared = null; render(); } }, "×2 (grand)"),
        h("button", { class: "br-toggle", type: "button", disabled: !ordering || !total, onclick: () => { mix = B.emptyMix(); prepared = null; render(); } }, "Vider")),
      prepared ? result : h("div", { class: "br-actions" },
        h("button", { class: "button button-primary", type: "button", disabled: !ordering || !total, onclick: () => prep(false) }, "Remuer"),
        h("button", { class: "button button-primary", type: "button", disabled: !ordering || !total, onclick: () => prep(true) }, "Secouer"))
    );
  }

  function serve() {
    const st = s();
    const res = B.serve(st, mix);
    if (!res) return;
    mix = B.emptyMix();
    prepared = null;
    save();
    render();
    dialogEl.focus({ preventScroll: true });
  }

  /* ---------- Carnet de recettes ---------- */

  function book() {
    const st = s();
    const ordering = st.step === "order";
    const v = ordering ? B.currentVisit(st) : null;
    const hint = ordering && st.upgrades.includes("notebook") ? new Set(B.matching(v.order)) : null;
    const filters = [["", "Tous"], ...B.FLAVORS.map((f) => [f, f]), ...B.TYPES.map((t) => [t, t]), ["noalc", "sans alcool"]];
    const list = B.DRINKS.filter((d) => !filter || d.flavor === filter || d.types.includes(filter) || (filter === "noalc" && (d.noAlc || d.opt)));
    return h("section", { class: "br-panel br-book chamfer", "aria-label": "Carnet de recettes" },
      h("h3", { class: "subhead" }, "Carnet de recettes"),
      h("div", { class: "br-filters", role: "group", "aria-label": "Filtrer les cocktails" },
        filters.map(([id, label]) => h("button", { class: `br-chip${filter === id ? " is-on" : ""}`, type: "button", "aria-pressed": String(filter === id), onclick: () => { filter = id; render(); } }, label))),
      hint ? h("p", { class: "br-note" }, "Carnet de l'habitué : les cocktails qui conviennent sont surlignés.") : null,
      h("ul", { class: "br-drinks" }, list.map((d) => h("li", { class: `br-drink${hint?.has(d.id) ? " is-hint" : ""}` },
        h("p", { class: "br-dname" }, h("strong", {}, d.name), h("span", { class: "br-price" }, `${d.price} €$`)),
        h("p", { class: "br-tags" }, h("span", { class: "br-flavor" }, d.flavor), d.types.map((t) => h("span", {}, t)), d.noAlc ? h("span", {}, "sans alcool") : null),
        h("p", { class: "br-recipe" },
          B.INGREDIENTS.filter((ing) => d.recipe[ing.id] || (ing.id === "vol" && d.opt)).map((ing) => h("span", { style: `--ic:${ing.color}` },
            `${ing.name} ${ing.id === "vol" && d.opt ? "au choix" : `×${d.recipe[ing.id]}`}`)),
          h("em", {}, [d.ice ? "glaçons" : "sans glaçons", d.aged ? "vieilli" : null, d.shake ? "secoué" : "remué"].filter(Boolean).join(" · "))),
        h("p", { class: "br-desc" }, d.text),
        h("button", { class: "br-chip", type: "button", disabled: !ordering, onclick: () => { mix = B.recipeMix(d); prepared = null; render(); } }, "Mettre la recette au mixeur")
      ))));
  }

  /* ---------- Fin de nuit ---------- */

  function summary() {
    const st = s();
    const t = st.tonight;
    const rw = lastReward || { ...B.nightRewards(st), credits: null };
    const finale = st.night === B.STORY_NIGHTS && B.isStory(st);
    return h("section", { class: "br-panel br-summary chamfer" },
      h("h3", { class: "subhead" }, `Caisse de la nuit ${st.night}`),
      h("ul", { class: "br-lines" },
        h("li", {}, h("span", {}, "Cocktails réussis"), h("strong", {}, `${t.ok} / ${t.served}`)),
        h("li", {}, h("span", {}, "Recette (pourboires compris)"), h("strong", {}, `+${fmt(t.earned)} €$`)),
        h("li", {}, h("span", {}, "Dont pourboires"), h("strong", {}, `${fmt(t.tips)} €$`)),
        rw.credits !== null ? h("li", {}, h("span", {}, "Crédits pour l'arcade"), h("strong", {}, `+${fmtShort(rw.credits)} ¤`)) : null,
        rw.blue ? h("li", {}, h("span", {}, rw.finale ? "Histoire terminée !" : "Service parfait"), h("strong", {}, `+${rw.blue} ●`)) : null),
      finale ? h("div", { class: "br-epilogue" },
        h("h4", {}, "Épilogue"),
        B.REGULARS.map((id) => h("p", {}, h("strong", { style: `color:${B.CHARACTERS[id].color}` }, `${B.CHARACTERS[id].name} — `), EPILOGUE[id][B.goodEnding(st, id) ? 1 : 0]))) : null,
      h("h4", {}, "Habitués"),
      h("ul", { class: "br-regulars" }, B.REGULARS.map((id) => {
        const c = B.CHARACTERS[id];
        const n = B.affHearts(st.aff[id] || 0);
        return h("li", { title: `${c.name}, ${c.role}${st.favs[id] ? ` — cocktail préféré : ${B.drinkById(c.fav).name}` : ""}` },
          h("span", { style: `color:${c.color}` }, c.name), h("span", { class: "br-hearts", "aria-label": `${n} cœur${n > 1 ? "s" : ""} sur 3` }, "♥".repeat(n) + "♡".repeat(3 - n)),
          st.favs[id] ? h("small", {}, B.drinkById(c.fav).name) : h("small", {}, "préféré : ?"));
      })),
      h("h4", {}, "Améliorer le bar"),
      h("div", { class: "br-upgrades" }, B.UPGRADES.map((u) => {
        const owned = st.upgrades.includes(u.id);
        return h("div", { class: `br-upgrade${owned ? " is-owned" : ""}` },
          h("strong", {}, u.name), h("span", {}, u.text),
          owned ? h("em", {}, "Installé") : h("button", { class: "button button-secondary", type: "button", disabled: st.money < u.price, onclick: () => { if (B.buyUpgrade(st, u.id)) { save(); render(); } } }, `${fmt(u.price)} €$`));
      })),
      h("div", { class: "br-actions" },
        h("button", { class: "button button-primary", type: "button", onclick: () => { B.nextNight(st); lastReward = null; save(); render(); dialogEl.focus({ preventScroll: true }); } },
          finale ? "Continuer en service libre" : "Nuit suivante"),
        st.storyDone || finale ? h("button", { class: "button button-secondary", type: "button", onclick: () => {
          if (!window.confirm("Rejouer l'histoire depuis la nuit 1 ? Ton argent et tes améliorations sont gardés, les liens avec les habitués repartent de zéro.")) return;
          B.nextNight(st); B.replayStory(st); lastReward = null; save(); render();
        } }, "Rejouer l'histoire") : null)
    );
  }

  /* ---------- Rendu ---------- */

  function render() {
    if (!active) return;
    renderHud();
    renderDialog();
    benchEl.replaceChildren(...(s().step === "summary" ? [summary()] : [mixer(), book()]));
  }

  function sceneOpts() {
    const st = s();
    const v = ["intro", "order", "react"].includes(st.step) ? B.currentVisit(st) : null;
    const showJun = ["open", "close"].includes(st.step);
    const info = v ? visitInfo(v) : showJun ? { look: B.CHARACTERS.jun.look } : null;
    const r = st.step === "react" ? st.result : null;
    let glass = null;
    if (r?.drink) { const d = B.drinkById(r.drink); glass = { color: mixColor(B.recipeMix(d, { big: r.big })), big: r.big, ice: d.ice }; }
    else if (st.step === "order" && B.mixTotal(mix)) glass = { color: mixColor(mix), big: B.mixTotal(mix) > 10, ice: mix.ice };
    return { upgrades: st.upgrades, look: info?.look || null, mood: r ? (r.ok ? "ok" : "bad") : "", glass, night: st.night };
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    drawScene(ctx, prefersReducedMotion() ? 0 : now / 1000, sceneOpts());
    raf = requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", (e) => {
    if (!active || e.key !== "Enter" || e.target.closest?.("button, input, textarea, a")) return;
    if (["order", "summary"].includes(s().step)) return;
    e.preventDefault();
    onDialog();
  });
  // Le portefeuille change 4 fois par seconde (gain passif du Clicker) : on ne redessine que si la partie du bar a changé
  // (par exemple dans un autre onglet).
  let lastSig = "";
  wallet.subscribe(() => {
    if (!active) return;
    const st = s();
    const sig = `${st.night}:${st.step}:${st.line}:${st.visit}:${st.money}:${st.upgrades.length}`;
    if (sig !== lastSig) { lastSig = sig; render(); }
  });

  return {
    activate() {
      active = true;
      render();
      if (!raf) raf = requestAnimationFrame(frame);
    },
    deactivate() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
