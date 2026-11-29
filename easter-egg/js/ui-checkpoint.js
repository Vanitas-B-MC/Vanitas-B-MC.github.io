// js/ui-checkpoint.js — interface du « Poste-frontière 7 » (la logique est dans checkpoint.js).
//
// Trois écrans : le briefing du matin (nouvelle règle), le poste (voyageur, documents, manuel, tampons)
// et le soir (salaire, dépenses de la famille). Les portraits réutilisent le dessin des clients du bar.

import * as C from "./checkpoint.js";
import { drawPerson, randomLook } from "./bar-art.js";
import { h, fmt, fmtShort, prefersReducedMotion } from "./ui.js";
import { wealthBonus } from "./rewards.js";

const BW = 320;
const BH = 240;

export function createCheckpointUI(root, wallet) {
  let active = false;
  let raf = 0;
  let asked = false;          // le voyageur a été interrogé
  let scanned = false;        // ses implants ont été scannés
  let feedback = null;        // résultat de la dernière décision
  let tab = "rules";          // onglet du manuel
  let lastEvents = null;      // ce qui est arrivé à la famille hier soir
  let reward = null;          // récompenses de la journée (versées une fois)
  let choices = { food: true, heat: true, meds: [], hospital: [] };
  let lastSig = "";

  const s = () => wallet.data.checkpoint;
  const save = () => wallet.saveCheckpoint();

  /* ---------- Cabine (canvas animé) ---------- */

  const booth = h("canvas", { class: "cp-booth", "aria-hidden": "true" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  booth.width = BW * dpr; booth.height = BH * dpr;
  const bctx = booth.getContext("2d");
  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  function drawBooth(t) {
    const c = bctx;
    const g = c.createLinearGradient(0, 0, 0, BH);
    g.addColorStop(0, "#1a1424"); g.addColorStop(1, "#0a0810");
    c.fillStyle = g; c.fillRect(0, 0, BW, BH);
    // file d'attente floue derrière
    c.fillStyle = "rgba(120,110,150,.18)";
    for (let i = 0; i < 5; i++) { const x = 20 + i * 62; c.beginPath(); c.arc(x, 92, 14, 0, Math.PI * 2); c.fill(); c.fillRect(x - 18, 106, 36, 60); }
    // lampadaire et pluie
    c.strokeStyle = "rgba(160,190,255,.18)";
    for (let i = 0; i < 40; i++) { const x = (i * 37) % BW; const y = ((i * 53 + t * 120) % BH); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 8); c.stroke(); }
    const tr = C.current(s());
    if (tr) {
      c.save(); c.scale(0.9, 0.9);
      drawPerson(c, BW / 1.8, 40, randomLook(tr.look), t, "");
      c.restore();
    }
    // vitre et guichet
    c.fillStyle = "rgba(150,220,255,.06)"; c.fillRect(0, 0, BW, BH);
    c.strokeStyle = "#3a3450"; c.lineWidth = 8; c.strokeRect(4, 4, BW - 8, BH - 8);
    c.fillStyle = "#2a2440"; c.fillRect(0, BH - 34, BW, 34);
    c.fillStyle = "#fcee0a"; c.font = "12px 'Share Tech Mono', monospace"; c.textAlign = "center";
    c.fillText(`POSTE-FRONTIÈRE 7 · ${C.fmtDate(C.today(s().day))}`, BW / 2, BH - 13);
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    drawBooth(prefersReducedMotion() ? 1 : now / 1000);
    raf = requestAnimationFrame(frame);
  }

  // Petite photo (carte d'identité, liste des recherchés).
  function photo(seed, w = 84, hgt = 96) {
    const cv = h("canvas", { class: "cp-photo", width: String(w * 2), height: String(hgt * 2), "aria-hidden": "true" });
    const c = cv.getContext("2d");
    c.scale(2, 2);
    c.fillStyle = "#c9d3e0"; c.fillRect(0, 0, w, hgt);
    c.save(); c.scale(0.5, 0.5);
    drawPerson(c, w, 8, randomLook(seed), 1, "");
    c.restore();
    return cv;
  }

  /* ---------- Documents ---------- */

  const field = (label, value, extra = "") => h("div", { class: `cp-field${extra}` }, h("span", {}, label), h("strong", {}, value));

  function seal(id) {
    const sl = C.sealById(id);
    return h("span", { class: "cp-seal", style: `--sl:${sl.color}` }, h("b", {}, sl.sym), sl.text);
  }

  function docs(tr) {
    const st = s();
    const list = [];
    list.push(h("article", { class: "cp-doc d-id" },
      h("p", { class: "cp-dtitle" }, "CARTE D'IDENTITÉ · NIGHT CITY"),
      h("div", { class: "cp-idgrid" }, photo(tr.photo),
        h("div", {}, field("Nom", tr.name), field("Né(e) le", C.fmtDate(tr.dob)), field("District", tr.district), field("N°", tr.idNo), field("Expire le", C.fmtDate(tr.idExp))))));
    if (tr.permit) {
      const p = tr.permit;
      list.push(h("article", { class: "cp-doc d-permit" },
        h("p", { class: "cp-dtitle" }, "PERMIS D'ENTRÉE · CITÉ HAUTE"),
        field("Nom", p.name), field("N° d'identité", p.idNo),
        C.hasRule(st.day, "dob") ? field("Né(e) le", C.fmtDate(p.dobAlt ?? tr.dob)) : null,
        field("Motif", p.motif), field("Durée", `${p.dur} jour${p.dur > 1 ? "s" : ""}`), field("Expire le", C.fmtDate(p.exp)),
        seal(p.seal)));
    }
    if (tr.work) list.push(h("article", { class: "cp-doc d-work" },
      h("p", { class: "cp-dtitle" }, "PERMIS DE TRAVAIL"), field("Nom", tr.work.name), field("Domaine", tr.work.field), field("Expire le", C.fmtDate(tr.work.exp))));
    if (tr.badge) list.push(h("article", { class: "cp-doc d-badge" },
      h("p", { class: "cp-dtitle" }, `BADGE CORPO · ${tr.badge.corp.toUpperCase()}`), field("Nom", tr.badge.name), field("Expire le", C.fmtDate(tr.badge.exp))));
    if (tr.cert) list.push(h("article", { class: "cp-doc d-cert" },
      h("p", { class: "cp-dtitle" }, "CERTIFICAT D'IMPLANTS"), field("Nom", tr.cert.name), field("Né(e) le", C.fmtDate(tr.cert.dobAlt ?? tr.cert.dob)),
      field("Implants déclarés", tr.cert.implants.length ? tr.cert.implants.join(", ") : "aucun")));
    return list;
  }

  /* ---------- Manuel ---------- */

  function manual() {
    const st = s();
    const tabs = [["rules", "Règlement"], ["seals", "Sceaux"], ["implants", "Implants"], ["districts", "Districts"]];
    if (C.canDetain(st.day)) tabs.push(["wanted", "Recherchés"]);
    let body;
    if (tab === "rules") body = h("ol", { class: "cp-rules" }, C.activeRules(st.day).map((r) => h("li", { class: r.day === st.day ? "is-new" : "" }, r.text)));
    else if (tab === "seals") body = h("div", { class: "cp-seals" }, h("p", { class: "cp-note" }, "Seuls ces sceaux sont officiels (forme, couleur et texte) :"), C.SEALS.filter((x) => x.valid).map((x) => seal(x.id)));
    else if (tab === "implants") body = h("div", {}, h("p", { class: "cp-note" }, "Implants civils (autorisés s'ils sont déclarés) :"), h("p", {}, C.CIVIL_IMPLANTS.join(" · ")),
      h("p", { class: "cp-note" }, "Implants militaires (interdits) :"), h("p", { class: "cp-bad" }, C.MILITARY_IMPLANTS.join(" · ")));
    else if (tab === "districts") body = h("div", {}, h("p", { class: "cp-note" }, `Date du jour : ${C.fmtDate(C.today(st.day))}`),
      h("ul", { class: "cp-districts" }, C.DISTRICTS.map((d) => h("li", { class: d === C.BANNED && C.hasRule(st.day, "banned") ? "cp-bad" : d === C.RESIDENT ? "cp-good" : "" },
        d, d === C.RESIDENT ? " (résidents)" : d === C.BANNED && C.hasRule(st.day, "banned") ? " (quarantaine)" : ""))));
    else body = h("div", { class: "cp-wanted" }, st.wanted.map((w) => h("figure", {}, photo(w.look, 64, 74), h("figcaption", {}, w.name))));
    return h("section", { class: "cp-manual chamfer", "aria-label": "Manuel du contrôleur" },
      h("div", { class: "cp-tabs", role: "tablist" }, tabs.map(([id, label]) => h("button", { class: `cp-tab${tab === id ? " is-on" : ""}`, type: "button", role: "tab", "aria-selected": String(tab === id), onclick: () => { tab = id; render(); } }, label))),
      body);
  }

  /* ---------- Écrans ---------- */

  function hud() {
    const st = s();
    return h("div", { class: "cp-hud chamfer" },
      h("p", {}, "Jour ", h("strong", {}, String(st.day))),
      h("p", {}, h("strong", {}, C.fmtDate(C.today(st.day)))),
      st.step === "work" ? h("p", {}, "Voyageur ", h("strong", {}, `${Math.min(st.idx + 1, st.queue.length)} / ${st.queue.length}`)) : null,
      st.step === "work" ? h("p", {}, "Avertissements ", h("strong", { class: st.today.warnings >= 2 ? "cp-bad" : "" }, `${st.today.warnings} / 2`)) : null,
      h("p", { class: "cp-money" }, h("strong", { class: st.money < 0 ? "cp-bad" : "" }, `${st.money} €$`)));
  }

  function familyList() {
    const st = s();
    return h("ul", { class: "cp-family" }, C.FAMILY.map((f) => h("li", { class: `is-${st.family[f.id].replace("ô", "o")}` }, h("span", {}, f.name), h("strong", {}, C.famLabel(st.family[f.id])))));
  }

  function briefView() {
    const st = s();
    const newRules = C.RULES.filter((r) => r.day === st.day);
    return h("div", { class: "cp-brief chamfer" },
      h("p", { class: "cp-ministry" }, "MINISTÈRE DU PASSAGE — BULLETIN DU JOUR"),
      h("h3", { class: "subhead" }, `Jour ${st.day} · ${C.fmtDate(C.today(st.day))}`),
      h("p", { class: "cp-news" }, C.dayNews(st.day)),
      st.day <= 7 ? h("ul", { class: "cp-rules" }, newRules.map((r) => h("li", { class: "is-new" }, r.text))) : null,
      lastEvents?.length ? h("div", { class: "cp-events" }, h("p", { class: "cp-note" }, "Hier soir :"), lastEvents.map((e) => h("p", {}, e))) : null,
      h("h4", {}, "Ta famille"), familyList(),
      h("button", { class: "button button-primary", type: "button", onclick: () => {
        C.startDay(st); feedback = null; asked = false; scanned = false; tab = "rules"; lastEvents = null; reward = null; save(); render();
      } }, "Ouvrir le poste"));
  }

  function workView() {
    const st = s();
    const tr = C.current(st);
    const lines = [];
    lines.push(h("p", {}, h("em", {}, "Toi : "), "Papiers, s'il vous plaît."));
    if (asked) {
      lines.push(h("p", {}, h("em", {}, "Toi : "), "Motif et durée du séjour ?"));
      lines.push(h("p", {}, h("em", {}, `${tr.name.split(" ")[0]} : `), `Je viens pour ${{ travail: "travailler", visite: "une visite", transit: "un transit" }[tr.said.motif]}, ${tr.said.dur} jour${tr.said.dur > 1 ? "s" : ""}.`));
      if (tr.bribe) lines.push(h("p", { class: "cp-bribe" }, `*Il glisse ${tr.bribe} €$ sous la vitre.* « Personne n'a besoin de savoir… »`));
    }
    if (scanned) lines.push(h("p", { class: "cp-scan" }, "SCANNER : ", tr.implants.length
      ? tr.implants.map((im, i) => h("span", { class: C.MILITARY_IMPLANTS.includes(im) ? "cp-bad" : "" }, `${i ? ", " : ""}${im}`))
      : "aucun implant détecté."));

    const decide = (choice, opts) => {
      const res = C.decide(st, choice, opts);
      if (!res) return;
      feedback = res; asked = false; scanned = false;
      if (st.step === "end") giveRewards();
      save(); render();
    };
    const fb = feedback ? h("p", { class: `cp-feedback ${feedback.correct ? "is-ok" : "is-bad"}`, role: "status" },
      feedback.correct
        ? `${feedback.name} : bien vu. +${feedback.pay} €$`
        : `${feedback.warning ? "AVERTISSEMENT" : `AMENDE −${feedback.fine} €$`} — ${feedback.reason}${feedback.pay ? ` (pot-de-vin : +${feedback.pay} €$)` : ""}`) : null;

    return h("div", { class: "cp-work" },
      fb,
      h("div", { class: "cp-layout" },
        h("div", { class: "cp-left" },
          h("div", { class: "cp-boothwrap chamfer" }, booth),
          h("div", { class: "cp-talk chamfer", "aria-live": "polite" }, lines),
          h("div", { class: "cp-actions" },
            h("button", { class: "button button-secondary", type: "button", disabled: asked, onclick: () => { asked = true; render(); } }, "Interroger"),
            C.hasRule(st.day, "implants") ? h("button", { class: "button button-secondary", type: "button", disabled: scanned, onclick: () => { scanned = true; render(); } }, "Scanner les implants") : null)),
        h("div", { class: "cp-right" },
          h("div", { class: "cp-desk" }, docs(tr)),
          manual())),
      h("div", { class: "cp-stamps" },
        h("button", { class: "cp-stamp is-admit", type: "button", onclick: () => decide("admit") }, "ADMIS"),
        h("button", { class: "cp-stamp is-deny", type: "button", onclick: () => decide("deny") }, "REFUSÉ"),
        C.canDetain(st.day) ? h("button", { class: "cp-stamp is-detain", type: "button", onclick: () => decide("detain") }, "DÉTENIR") : null,
        tr.bribe && asked ? h("button", { class: "cp-stamp is-bribe", type: "button", onclick: () => decide("admit", { bribe: true }) }, `Prendre ${tr.bribe} €$ et laisser passer`) : null),
      st.log.length ? h("p", { class: "cp-note" }, st.log.slice(0, 4).join(" · ")) : null);
  }

  function giveRewards() {
    const st = s();
    if (st.today.rewarded) return;
    const rw = C.dayRewards(st);
    const credits = rw.credits + wealthBonus(wallet.credits, rw.pct);
    st.today.rewarded = true;
    reward = { ...rw, credits };
    wallet.addCredits(credits);
    if (rw.blue) wallet.addBlue(rw.blue);
  }

  function endView() {
    const st = s();
    const t = st.today;
    const sick = C.FAMILY.filter((f) => ["malade", "malade2"].includes(st.family[f.id]));
    const hosp = C.FAMILY.filter((f) => st.family[f.id] === "hôpital");
    choices.meds = choices.meds.filter((id) => sick.some((f) => f.id === id));
    choices.hospital = choices.hospital.filter((id) => hosp.some((f) => f.id === id));
    const total = C.COSTS.rent + (choices.food ? C.COSTS.food : 0) + (choices.heat ? C.COSTS.heat : 0) + choices.meds.length * C.COSTS.meds + choices.hospital.length * C.COSTS.hospital;
    const check = (label, cost, on, toggle) => h("label", { class: "cp-check" },
      h("input", { type: "checkbox", checked: on, onchange: toggle }), h("span", {}, label), h("strong", {}, `${cost} €$`));
    return h("div", { class: "cp-end chamfer" },
      h("h3", { class: "subhead" }, `Fin du jour ${st.day}`),
      h("ul", { class: "cp-lines" },
        h("li", {}, h("span", {}, "Voyageurs bien traités"), h("strong", {}, `${t.ok} / ${t.ok + t.bad}`)),
        h("li", {}, h("span", {}, "Salaire"), h("strong", {}, `+${t.earned - t.bribes} €$`)),
        t.bribes ? h("li", {}, h("span", {}, "Pots-de-vin"), h("strong", {}, `+${t.bribes} €$`)) : null,
        t.fines ? h("li", {}, h("span", {}, "Amendes"), h("strong", { class: "cp-bad" }, `−${t.fines} €$`)) : null,
        reward ? h("li", {}, h("span", {}, "Crédits pour l'arcade"), h("strong", {}, `+${fmtShort(reward.credits)} ¤`)) : null,
        reward?.blue ? h("li", {}, h("span", {}, "Journée parfaite"), h("strong", {}, `+${reward.blue} ●`)) : null),
      h("h4", {}, "Ta famille"), familyList(),
      h("h4", {}, "Dépenses du soir"),
      h("div", { class: "cp-checks" },
        h("label", { class: "cp-check" }, h("input", { type: "checkbox", checked: true, disabled: true }), h("span", {}, "Loyer (obligatoire)"), h("strong", {}, `${C.COSTS.rent} €$`)),
        check("Nourriture", C.COSTS.food, choices.food, () => { choices.food = !choices.food; render(); }),
        check("Chauffage", C.COSTS.heat, choices.heat, () => { choices.heat = !choices.heat; render(); }),
        sick.map((f) => check(`Médicaments : ${f.name}`, C.COSTS.meds, choices.meds.includes(f.id), () => {
          choices.meds = choices.meds.includes(f.id) ? choices.meds.filter((x) => x !== f.id) : [...choices.meds, f.id]; render();
        })),
        hosp.map((f) => check(`Sortie d'hôpital : ${f.name}`, C.COSTS.hospital, choices.hospital.includes(f.id), () => {
          choices.hospital = choices.hospital.includes(f.id) ? choices.hospital.filter((x) => x !== f.id) : [...choices.hospital, f.id]; render();
        }))),
      h("p", { class: `cp-note${st.money - total < 0 ? " cp-bad" : ""}` }, `Total : ${total} €$ · il te restera ${st.money - total} €$${st.money - total < 0 ? " (dette)" : ""}`),
      h("p", { class: "cp-note" }, "Sans nourriture, ta famille a faim puis tombe malade. Sans chauffage, quelqu'un peut tomber malade. Un malade non soigné finit à l'hôpital."),
      h("button", { class: "button button-primary", type: "button", onclick: () => {
        const res = C.endDay(st, choices);
        lastEvents = res?.events || [];
        feedback = null; reward = null;
        choices = { food: true, heat: true, meds: [], hospital: [] };
        save(); render();
      } }, "Rentrer à la maison"));
  }

  /* ---------- Rendu ---------- */

  function render() {
    if (!active) return;
    const st = s();
    lastSig = `${st.day}:${st.step}:${st.idx}:${st.money}`;
    const view = st.step === "brief" ? briefView() : st.step === "work" ? workView() : endView();
    root.replaceChildren(
      h("p", { class: "game-rules" },
        "Tu contrôles l'entrée de la Cité Haute. Compare les documents au règlement du manuel (il change chaque jour), interroge, scanne, puis tamponne. ",
        "2 erreurs par jour sont tolérées, ensuite chaque erreur coûte une amende. Ton salaire fait vivre ta famille."),
      hud(), view);
  }

  wallet.subscribe(() => {
    if (!active) return;
    const st = s();
    if (`${st.day}:${st.step}:${st.idx}:${st.money}` !== lastSig) render();
  });

  return {
    activate() { active = true; render(); if (!raf) raf = requestAnimationFrame(frame); },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  };
}
