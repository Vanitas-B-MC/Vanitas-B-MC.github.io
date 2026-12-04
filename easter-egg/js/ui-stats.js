// js/ui-stats.js — onglet « Statistiques » de l'arcade : temps de jeu, ouvertures, gains par jeu, temps par jour.
// Les chiffres sont comptés par arcade.js (temps passé sur un jeu, onglet visible) et wallet.js (crédits et pièces bleues
// gagnés pendant qu'un jeu est affiché ; le minage passif revient au Mineur de données). Données : wallet.data.stats.
// Les noms des jeux sont lus sur les cartes du hub, pour ne pas dupliquer la liste.

import { h, fmt, fmtShort } from "./ui.js";

const HIDDEN = new Set(["avatar", "stats"]);   // pas des jeux

export function fmtDuration(sec) {
  sec = Math.floor(sec || 0);
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60), hrs = Math.floor(m / 60);
  if (hrs < 1) return `${m} min`;
  return `${hrs} h ${String(m % 60).padStart(2, "0")}`;
}

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function createStatsUI(root, wallet) {
  let active = false;
  let timer = 0;
  let sortKey = "play";
  let sortDir = -1;
  let confirmReset = false;

  const games = () => [...document.querySelectorAll('#hub a.game-card[href^="#"]')]
    .map((a) => ({ id: a.getAttribute("href").slice(1), name: a.querySelector(".card-name")?.textContent.trim() || a.getAttribute("href").slice(1) }))
    .filter((g) => !HIDDEN.has(g.id));

  const body = h("div", { class: "st-body" });
  root.replaceChildren(
    h("p", { class: "game-rules" }, "Ton temps de jeu, tes jeux préférés et ce que chacun t'a rapporté. Le temps n'est compté que quand l'onglet est visible ; les crédits et pièces bleues sont attribués au jeu affiché au moment du gain (le minage passif revient au Mineur de données)."),
    body);

  function tile(label, value, sub) {
    return h("div", { class: "st-tile chamfer" }, h("span", { class: "st-tile-label" }, label), h("strong", { class: "st-tile-value" }, value), sub ? h("small", {}, sub) : null);
  }

  // Barres des 14 derniers jours (SVG).
  function daysChart(st) {
    const days = [];
    const d = new Date();
    for (let i = 13; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); days.push(x); }
    const vals = days.map((x) => st.days[dayKey(x)] || 0);
    const max = Math.max(60, ...vals);
    const W = 640, H = 170, pad = 26, bw = (W - pad * 2) / 14;
    const bars = vals.map((v, i) => {
      const bh = Math.max(v ? 3 : 1, (v / max) * (H - 54));
      const x = pad + i * bw + 4, y = H - 28 - bh;
      const day = days[i];
      const label = day.toLocaleDateString("fr-FR", { weekday: "short" }).slice(0, 2);
      return `<g><title>${day.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${fmtDuration(v)}</title>
        <rect x="${x}" y="${y}" width="${bw - 8}" height="${bh}" class="${i === 13 ? "st-bar st-bar-today" : "st-bar"}"/>
        ${v ? `<text x="${x + (bw - 8) / 2}" y="${y - 5}" class="st-bar-val">${fmtDuration(v).replace(" min", "m").replace(" s", "s")}</text>` : ""}
        <text x="${x + (bw - 8) / 2}" y="${H - 10}" class="st-bar-day">${label}${i === 13 ? "*" : ""}</text></g>`;
    }).join("");
    const box = h("div", { class: "st-chart chamfer" }, h("h3", { class: "subhead" }, "14 derniers jours"));
    const holder = document.createElement("div");
    holder.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Temps de jeu par jour sur les 14 derniers jours">${bars}<line x1="${pad}" y1="${H - 28}" x2="${W - pad}" y2="${H - 28}" class="st-axis"/></svg>`;
    box.append(holder.firstElementChild, h("p", { class: "st-note" }, "* aujourd'hui"));
    return box;
  }

  function topChart(rows) {
    const top = rows.filter((r) => r.play > 0).sort((a, b) => b.play - a.play).slice(0, 8);
    const box = h("div", { class: "st-top chamfer" }, h("h3", { class: "subhead" }, "Jeux les plus joués"));
    if (!top.length) { box.append(h("p", { class: "st-note" }, "Joue un peu : les statistiques apparaîtront ici.")); return box; }
    const max = top[0].play;
    box.append(h("ol", { class: "st-toplist" }, ...top.map((r) => h("li", {},
      h("a", { href: `#${r.id}`, class: "st-top-name" }, r.name),
      h("span", { class: "st-top-bar", style: `--w:${Math.max(3, (r.play / max) * 100)}%` }),
      h("span", { class: "st-top-time" }, fmtDuration(r.play))))));
    return box;
  }

  function table(rows) {
    const cols = [["name", "Jeu"], ["play", "Temps"], ["opens", "Ouvertures"], ["earned", "Crédits gagnés"], ["blue", "● gagnées"], ["last", "Dernière fois"]];
    const sorted = [...rows].sort((a, b) => {
      const va = a[sortKey], vb = b[sortKey];
      return (typeof va === "string" ? va.localeCompare(vb, "fr") : (va || 0) - (vb || 0)) * sortDir;
    });
    const head = h("tr", {}, ...cols.map(([k, label]) => {
      const btn = h("button", { class: "st-sort", type: "button" }, label + (sortKey === k ? (sortDir < 0 ? " ▾" : " ▴") : ""));
      btn.addEventListener("click", () => { if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = k === "name" ? 1 : -1; } render(); });
      return h("th", { scope: "col", "aria-sort": sortKey === k ? (sortDir < 0 ? "descending" : "ascending") : "none" }, btn);
    }));
    const lines = sorted.map((r) => h("tr", { class: r.play ? "" : "st-unplayed" },
      h("th", { scope: "row" }, h("a", { href: `#${r.id}` }, r.name)),
      h("td", {}, r.play ? fmtDuration(r.play) : "—"),
      h("td", {}, r.opens ? fmt(r.opens) : "—"),
      h("td", {}, r.earned ? fmtShort(r.earned) : "—"),
      h("td", {}, r.blue ? fmt(r.blue) : "—"),
      h("td", {}, r.last ? new Date(r.last).toLocaleDateString("fr-FR") : "jamais")));
    return h("div", { class: "st-table-wrap chamfer" }, h("h3", { class: "subhead" }, "Tous les jeux"),
      h("div", { class: "st-scroll" }, h("table", { class: "st-table" }, h("thead", {}, head), h("tbody", {}, ...lines))));
  }

  function render() {
    const st = wallet.data.stats;
    const rows = games().map((g) => ({ ...g, play: st.play[g.id] || 0, opens: st.opens[g.id] || 0, earned: st.earned[g.id] || 0, blue: st.blue[g.id] || 0, last: st.last[g.id] || 0 }));
    const total = rows.reduce((s, r) => s + r.play, 0);
    const tried = rows.filter((r) => r.opens > 0 || r.play > 0).length;
    const fav = [...rows].sort((a, b) => b.play - a.play)[0];
    const earned = rows.reduce((s, r) => s + r.earned, 0);
    const best = [...rows].sort((a, b) => b.earned - a.earned)[0];
    const todayT = st.days[dayKey(new Date())] || 0;
    const reset = h("button", { class: `button ${confirmReset ? "button-primary" : "button-secondary"}`, type: "button" }, confirmReset ? "Confirmer la remise à zéro" : "Remettre les statistiques à zéro");
    reset.addEventListener("click", () => {
      if (!confirmReset) { confirmReset = true; render(); setTimeout(() => { confirmReset = false; if (active) render(); }, 4000); return; }
      confirmReset = false;
      wallet.resetStats();
      render();
    });
    body.replaceChildren(
      h("div", { class: "st-tiles" },
        tile("Temps de jeu total", fmtDuration(total), `depuis le ${new Date(st.since).toLocaleDateString("fr-FR")}`),
        tile("Aujourd'hui", fmtDuration(todayT)),
        tile("Jeux essayés", `${tried} / ${rows.length}`, tried < rows.length ? `${rows.length - tried} à découvrir` : "tous !"),
        tile("Jeu préféré", fav && fav.play ? fav.name : "—", fav && fav.play ? fmtDuration(fav.play) : null),
        tile("Crédits gagnés", fmtShort(earned), best && best.earned ? `surtout grâce à ${best.name}` : null)),
      h("div", { class: "st-charts" }, daysChart(st), topChart(rows)),
      table(rows),
      h("div", { class: "st-actions" }, reset));
  }

  return {
    activate() { active = true; render(); timer = setInterval(() => { if (!document.hidden && !body.contains(document.activeElement)) render(); }, 5000); },
    deactivate() { active = false; clearInterval(timer); },
  };
}
