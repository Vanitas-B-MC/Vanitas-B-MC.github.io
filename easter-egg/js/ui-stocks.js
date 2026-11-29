// js/ui-stocks.js — interface de la « Bourse de Night City » (la logique est dans stocks.js).
//
// L'écran est construit une seule fois ; à chaque mouvement du marché (toutes les 3 s) on ne met à jour que les
// textes et les graphiques. Les boutons ne sont jamais recréés : pas de clignotement sous la souris.

import * as S from "./stocks.js";
import { h, fmtShort, themeColor } from "./ui.js";

const CW = 680;
const CH = 260;
const MULT = { k: 1e3, m: 1e6, b: 1e9, t: 1e12, qa: 1e15, qi: 1e18, sx: 1e21, sp: 1e24, oc: 1e27, no: 1e30, dc: 1e33, ud: 1e36, dd: 1e39 };

// « 1500 », « 2,5 M », « 10qa » → nombre (null si invalide).
export function parseAmount(text) {
  const m = String(text).trim().toLowerCase().replace(/\s/g, "").match(/^(\d+(?:[.,]\d+)?)([a-z]*)$/);
  if (!m) return null;
  const k = m[2] ? MULT[m[2]] : 1;
  if (!k) return null;
  return Math.floor(Number(m[1].replace(",", ".")) * k);
}

const pct = (x) => `${x >= 0 ? "+" : ""}${(x * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`;
const price = (p) => (p >= 1000 ? fmtShort(p) : p.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export function createStocksUI(root, wallet) {
  let active = false;
  let timer = 0;
  let sel = S.CORP_IDS[0];
  let message = "";

  const m = () => wallet.data.market;
  const save = () => wallet.saveMarket();

  /* ---------- Squelette ---------- */

  const tickerEl = h("div", { class: "st-ticker", "aria-hidden": "true" }, h("div", { class: "st-ticker-track" }));
  const sumEl = h("div", { class: "st-summary chamfer" });
  const msgEl = h("p", { class: "st-msg", role: "status", "aria-live": "polite" });

  const rows = new Map();
  const listEl = h("div", { class: "st-list", role: "listbox", "aria-label": "Corpos cotées" });
  for (const c of S.CORPS) {
    const spark = h("canvas", { class: "st-spark", width: "180", height: "48", "aria-hidden": "true" });
    const priceEl = h("strong", { class: "st-price" });
    const chgEl = h("span", { class: "st-chg" });
    const ownEl = h("span", { class: "st-own" });
    const btn = h("button", { class: "st-row", type: "button", role: "option", style: `--cc:${c.color}`, onclick: () => { sel = c.id; message = ""; update(true); } },
      h("span", { class: "st-tick" }, c.ticker), h("span", { class: "st-name" }, c.name, h("small", {}, c.sector)), spark, priceEl, chgEl, ownEl);
    rows.set(c.id, { btn, spark, priceEl, chgEl, ownEl });
    listEl.append(btn);
  }

  const chart = h("canvas", { class: "st-chart", "aria-hidden": "true" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  chart.width = CW * dpr; chart.height = CH * dpr;
  const cctx = chart.getContext("2d");
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const titleEl = h("h3", { class: "st-title" });
  const descEl = h("p", { class: "st-desc" });
  const posEl = h("div", { class: "st-pos" });
  const amountEl = h("input", { class: "bet-input st-amount", type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "ex. 5000, 2,5 M, 10 Qa", "aria-label": "Montant à investir en crédits" });
  const buyBtn = h("button", { class: "button button-primary", type: "button", onclick: onBuy }, "Acheter");
  const pctBtns = [0.01, 0.1, 0.25, 0.5, 1].map((f) => h("button", { class: "chip chip-ghost", type: "button", onclick: () => { amountEl.value = String(Math.floor(wallet.credits * f)); update(); } }, f === 1 ? "Tout" : `${f * 100} %`));
  const sellBtns = [0.25, 0.5, 1].map((f) => h("button", { class: "button button-secondary", type: "button", onclick: () => onSell(f) }, f === 1 ? "Tout vendre" : `Vendre ${f * 100} %`));
  const newsEl = h("ul", { class: "st-news" });
  const tipBtn = h("button", { class: "button button-secondary", type: "button", onclick: onTip }, "Tuyau du fixer · 1 ●");
  const tipEl = h("p", { class: "st-tip" });
  const nextEl = h("p", { class: "st-note" });

  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Investis tes crédits dans les corpos de Night City. Les cours bougent toutes les 3 secondes et les nouvelles font bondir ou chuter les actions. ",
      "Achète bas, vends haut : chaque ordre coûte 0,5 % de frais. Le marché continue (30 minutes au plus) quand tu n'es pas là."),
    tickerEl, sumEl, msgEl,
    h("div", { class: "st-layout" },
      listEl,
      h("section", { class: "st-detail chamfer" },
        titleEl, descEl,
        h("div", { class: "st-chartwrap" }, chart, h("p", { class: "st-note st-chartnote" }, "10 dernières minutes")),
        posEl,
        h("div", { class: "st-order" },
          h("label", { class: "bet-field" }, h("span", {}, "Montant à investir"), amountEl),
          h("div", { class: "chips" }, pctBtns),
          h("div", { class: "st-btns" }, buyBtn, sellBtns)))),
    h("section", { class: "st-newsbox chamfer" },
      h("h3", { class: "subhead" }, "Fil d'actualité"),
      nextEl, h("div", { class: "st-btns" }, tipBtn), tipEl, newsEl)
  );
  amountEl.addEventListener("input", () => update());
  amountEl.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onBuy(); } });

  /* ---------- Ordres ---------- */

  function onBuy() {
    const amount = parseAmount(amountEl.value);
    if (!amount || amount < 1) { message = "Saisis un montant (par exemple 5000, 2,5 M ou 10 Qa)."; update(); return; }
    if (amount > wallet.credits) { message = "Tu n'as pas assez de crédits."; update(); return; }
    if (!wallet.spendCredits(amount)) return;
    const shares = S.buy(m(), sel, amount);
    message = `Acheté : ${shares.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} action${shares >= 2 ? "s" : ""} ${S.corpById(sel).ticker} pour ${fmtShort(amount)} crédits.`;
    save();
    update(true);
  }

  function onSell(f) {
    const res = S.sell(m(), sel, f);
    if (!res.credits && !res.gain) return;
    wallet.addCredits(res.credits);
    message = `Vendu : +${fmtShort(res.credits)} crédits (${res.gain >= 0 ? "gain" : "perte"} de ${fmtShort(Math.abs(res.gain))}).`;
    save();
    update(true);
  }

  function onTip() {
    if (m().tip || !wallet.spendBlue(1)) return;
    S.buyTip(m());
    save();
    update(true);
  }

  /* ---------- Dessin ---------- */

  function drawLine(ctx, w, hgt, data, color, pad = 4, fill = true) {
    ctx.clearRect(0, 0, w, hgt);
    if (data.length < 2) return { min: 0, max: 0 };
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    const x = (i) => pad + (i / (data.length - 1)) * (w - pad * 2);
    const y = (v) => pad + (1 - (v - min) / span) * (hgt - pad * 2);
    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    if (fill) {
      ctx.lineTo(x(data.length - 1), hgt); ctx.lineTo(x(0), hgt); ctx.closePath();
      ctx.globalAlpha = 0.12; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
    }
    return { min, max, x, y };
  }

  function drawChart() {
    const data = m().hist[sel];
    const up = data[data.length - 1] >= data[0];
    const color = up ? "#5dffb0" : themeColor("--pink", "#ff2a6d");
    cctx.clearRect(0, 0, CW, CH);
    const pad = { l: 8, r: 64, t: 12, b: 12 };
    cctx.save();
    cctx.translate(pad.l, pad.t);
    const w = CW - pad.l - pad.r;
    const hh = CH - pad.t - pad.b;
    const info = drawLine(cctx, w, hh, data, color, 2);
    cctx.restore();
    // repères
    cctx.font = "11px 'Share Tech Mono', monospace";
    cctx.fillStyle = "#a3a3bb"; cctx.textAlign = "left"; cctx.textBaseline = "middle";
    for (let i = 0; i <= 4; i++) {
      const v = info.min + ((info.max - info.min) * (4 - i)) / 4;
      const yy = pad.t + (i / 4) * hh;
      cctx.strokeStyle = "rgba(255,255,255,.06)"; cctx.beginPath(); cctx.moveTo(pad.l, yy); cctx.lineTo(CW - pad.r, yy); cctx.stroke();
      cctx.fillText(price(v), CW - pad.r + 6, yy);
    }
    // prix d'achat moyen
    const pos = S.position(m(), sel);
    if (pos.n > 0) {
      const avg = pos.cost / pos.n;
      if (avg >= info.min && avg <= info.max) {
        const yy = pad.t + (1 - (avg - info.min) / (info.max - info.min || 1)) * hh;
        cctx.setLineDash([4, 4]); cctx.strokeStyle = "#fcee0a"; cctx.beginPath(); cctx.moveTo(pad.l, yy); cctx.lineTo(CW - pad.r, yy); cctx.stroke(); cctx.setLineDash([]);
        cctx.fillStyle = "#fcee0a"; cctx.textAlign = "right"; cctx.fillText("ton prix", CW - pad.r - 4, yy + (yy < 24 ? 9 : -8)); cctx.textAlign = "left";
      }
    }
  }

  /* ---------- Mise à jour ---------- */

  function update(full = false) {
    if (!active) return;
    const mk = m();
    const value = S.portfolioValue(mk);
    const cost = S.portfolioCost(mk);
    sumEl.replaceChildren(
      h("p", {}, "Crédits ", h("strong", {}, fmtShort(wallet.credits))),
      h("p", {}, "Portefeuille ", h("strong", {}, fmtShort(value))),
      h("p", {}, "Latent ", h("strong", { class: value - cost >= 0 ? "is-up" : "is-down" }, `${value - cost >= 0 ? "+" : "−"}${fmtShort(Math.abs(value - cost))}`)),
      h("p", {}, "Réalisé ", h("strong", { class: mk.stats.realized >= 0 ? "is-up" : "is-down" }, `${mk.stats.realized >= 0 ? "+" : "−"}${fmtShort(Math.abs(mk.stats.realized))}`)));
    msgEl.textContent = message;

    for (const c of S.CORPS) {
      const r = rows.get(c.id);
      const ch = S.change(mk, c.id);
      r.priceEl.textContent = price(mk.prices[c.id]);
      r.chgEl.textContent = pct(ch);
      r.chgEl.className = `st-chg ${ch >= 0 ? "is-up" : "is-down"}`;
      const pv = S.posValue(mk, c.id);
      r.ownEl.textContent = pv > 0 ? `détenu : ${fmtShort(pv)}` : "";
      r.btn.classList.toggle("is-sel", c.id === sel);
      r.btn.setAttribute("aria-selected", String(c.id === sel));
      const sctx = r.spark.getContext("2d");
      drawLine(sctx, 180, 48, mk.hist[c.id].slice(-60), ch >= 0 ? "#5dffb0" : "#ff2a6d", 3, false);
    }

    const c = S.corpById(sel);
    titleEl.textContent = `${c.name} (${c.ticker}) · ${price(mk.prices[sel])}`;
    titleEl.style.color = c.color;
    descEl.textContent = `${c.text} Secteur : ${c.sector}.`;
    const pos = S.position(mk, sel);
    const pv = S.posValue(mk, sel);
    posEl.replaceChildren(pos.n > 0
      ? h("p", {}, `Tu détiens ${pos.n.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} actions · valeur ${fmtShort(pv)} · payé ${fmtShort(pos.cost)} · `,
        h("strong", { class: pv - pos.cost >= 0 ? "is-up" : "is-down" }, `${pv - pos.cost >= 0 ? "+" : "−"}${fmtShort(Math.abs(pv - pos.cost))} (${pct(pos.cost ? pv / pos.cost - 1 : 0)})`))
      : h("p", { class: "st-note" }, "Tu n'as pas d'actions de cette corpo."));
    for (const b of sellBtns) b.disabled = !(pos.n > 0);
    const amount = parseAmount(amountEl.value);
    buyBtn.disabled = !amount || amount > wallet.credits;
    buyBtn.textContent = amount ? `Acheter pour ${fmtShort(amount)}` : "Acheter";
    drawChart();

    nextEl.textContent = `Prochaine nouvelle dans ${S.secondsToNews(mk)} s environ.`;
    tipBtn.disabled = !!mk.tip || wallet.blue < 1;
    tipEl.textContent = mk.tip ? mk.tip.text : "";
    if (full || newsEl.childElementCount !== Math.min(8, mk.news.length) || newsEl.dataset.first !== String(mk.news[0]?.t)) {
      newsEl.dataset.first = String(mk.news[0]?.t);
      newsEl.replaceChildren(...mk.news.slice(0, 8).map((n) => h("li", { class: n.up ? "is-up" : "is-down" },
        h("b", {}, n.up ? "▲" : "▼"), ` ${n.text} `, h("small", {}, n.ids.map((id) => S.corpById(id).ticker).join(", ")))));
      const track = tickerEl.firstChild;
      track.textContent = mk.news.length ? mk.news.slice(0, 6).map((n) => `${n.up ? "▲" : "▼"} ${n.text}`).join("   ///   ") : "Ouverture de la séance…";
    }
  }

  function tick() {
    const n = S.advance(m());
    if (n) save();
    update();
  }

  wallet.subscribe(() => {
    // le portefeuille change 4 fois par seconde (Clicker) : seulement les montants, sans rien recréer
    if (!active) return;
    const amount = parseAmount(amountEl.value);
    buyBtn.disabled = !amount || amount > wallet.credits;
    tipBtn.disabled = !!m().tip || wallet.blue < 1;
  });

  return {
    activate() {
      active = true;
      tick();
      update(true);
      if (!timer) timer = setInterval(tick, 1000);
    },
    deactivate() {
      active = false;
      clearInterval(timer);
      timer = 0;
    }
  };
}
