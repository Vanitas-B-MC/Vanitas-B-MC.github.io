// js/stocks.js — « Bourse de Night City » : marché d'actions fictives des corpos, logique pure (aucun accès au DOM).
//
// Les cours bougent toutes les 3 secondes (marche aléatoire avec rappel vers une tendance de fond) et des
// nouvelles tombent régulièrement (scandale, contrat, krach…) en faisant bondir ou chuter une corpo, un secteur
// ou tout le marché. On investit des crédits de l'arcade : le nombre d'actions est un nombre à virgule, donc
// on peut placer 100 crédits comme 10 Qa. Chaque achat ou vente coûte 0,5 % de frais.
// Quand on revient, le marché rattrape le temps passé (30 minutes au plus).

export const TICK = 3000;              // ms entre deux mouvements
export const HISTORY = 200;            // points gardés par corpo (10 minutes)
export const FEE = 0.005;
export const MAX_CATCHUP = 600;        // ticks rattrapés au maximum (30 minutes)

export const CORPS = [
  { id: "kgm", ticker: "KGM", name: "Kagemori Corp", sector: "sécurité", color: "#ff2a6d", base: 420, vol: 0.010, text: "Sécurité privée, drones et prisons. La plus vieille corpo de la ville." },
  { id: "nrl", ticker: "NRL", name: "NeuroLink Dynamics", sector: "implants", color: "#5dffb0", base: 180, vol: 0.016, text: "Implants neuronaux grand public. Très sensible aux scandales médicaux." },
  { id: "hel", ticker: "HEL", name: "Helion Énergie", sector: "énergie", color: "#fcee0a", base: 95, vol: 0.008, text: "Centrales à fusion et réseau électrique. Lente mais solide." },
  { id: "vtg", ticker: "VTG", name: "VitaGène", sector: "implants", color: "#7fb8ff", base: 260, vol: 0.014, text: "Biotech et organes synthétiques. Partenaire des cliniques de la Cité Haute." },
  { id: "mil", ticker: "MTR", name: "Militron Arms", sector: "armes", color: "#ff9a3c", base: 310, vol: 0.013, text: "Armes intelligentes et blindages. Adore les guerres de gangs." },
  { id: "dth", ticker: "DTH", name: "DataHaven", sector: "données", color: "#00f0ff", base: 140, vol: 0.018, text: "Hébergement et courtage de données. Cible préférée des netrunners." },
  { id: "snf", ticker: "SNF", name: "SynthFood", sector: "alimentation", color: "#c77dff", base: 55, vol: 0.007, text: "Nourriture synthétique pour 80 % de la ville. Ennuyeux et rentable." },
  { id: "stf", ticker: "STF", name: "Stellar Fret", sector: "transport", color: "#e2e8f0", base: 75, vol: 0.020, text: "Fret orbital et taxis autonomes. Très volatil." }
];
export const CORP_IDS = CORPS.map((c) => c.id);
export const corpById = (id) => CORPS.find((c) => c.id === id);

// Nouvelles : cible = une corpo ("corp"), un secteur ("sector") ou tout le marché ("all"). m = effet [min, max].
const NEWS = [
  { kind: "corp", up: true, m: [1.06, 1.18], t: ["{n} décroche un contrat géant avec la mairie.", "Résultats record pour {n}.", "{n} rachète un concurrent pour une bouchée de pain.", "Un nouvel implant de {n} fait un carton.", "Les analystes adorent {n} cette semaine."] },
  { kind: "corp", up: false, m: [0.82, 0.94], t: ["Scandale chez {n} : des documents internes fuitent sur le Net.", "Le PDG de {n} disparaît dans des circonstances troubles.", "{n} rappelle des milliers de produits défectueux.", "Des netrunners piratent les serveurs de {n}.", "Grève générale dans les usines de {n}."] },
  { kind: "corp", up: true, m: [1.25, 1.45], rare: true, t: ["{n} annonce une percée technologique historique !", "Rumeur de fusion géante autour de {n} !"] },
  { kind: "corp", up: false, m: [0.6, 0.75], rare: true, t: ["Enquête fédérale : les comptes de {n} sont gelés !", "Catastrophe dans une installation de {n} !"] },
  { kind: "sector", up: true, m: [1.05, 1.14], t: ["Le secteur {s} profite d'une nouvelle loi favorable.", "Forte demande dans le secteur {s}."] },
  { kind: "sector", up: false, m: [0.86, 0.95], t: ["Nouvelles taxes sur le secteur {s}.", "Le secteur {s} inquiète les investisseurs."] },
  { kind: "all", up: true, m: [1.04, 1.1], t: ["Euphorie à la Bourse de Night City !", "La banque centrale baisse ses taux."] },
  { kind: "all", up: false, m: [0.85, 0.93], rare: true, t: ["Krach ! La panique gagne toute la Bourse.", "Une IA voyou perturbe les marchés."] }
];

/* ---------- Hasard ---------- */

function gauss(rng) {
  let u = 0;
  while (!u) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/* ---------- Sauvegarde ---------- */

export function freshMarket(now = Date.now(), rng = Math.random) {
  const m = {
    t: now, prices: {}, trend: {}, open: {}, hist: {}, hold: {}, news: [], next: null, tip: null,
    stats: { trades: 0, realized: 0, invested: 0, best: 0, tips: 0 }
  };
  for (const c of CORPS) {
    const p = c.base * (0.85 + rng() * 0.3);
    m.prices[c.id] = p; m.trend[c.id] = c.base; m.open[c.id] = p; m.hist[c.id] = [p];
  }
  scheduleNext(m, rng);
  // un peu d'historique pour que les graphiques ne soient pas vides
  for (let i = 0; i < 60; i++) step(m, rng);
  for (const c of CORPS) m.open[c.id] = m.hist[c.id][0];
  return m;
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export function sanitizeMarket(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object" || !raw.prices) return freshMarket(now);
  const m = freshMarket(now);
  m.t = Math.min(now, num(raw.t, now));
  for (const c of CORPS) {
    const p = num(raw.prices?.[c.id]);
    if (p > 0) m.prices[c.id] = p;
    const tr = num(raw.trend?.[c.id]);
    if (tr > 0) m.trend[c.id] = tr;
    const o = num(raw.open?.[c.id]);
    if (o > 0) m.open[c.id] = o;
    if (Array.isArray(raw.hist?.[c.id])) m.hist[c.id] = raw.hist[c.id].map(Number).filter((x) => x > 0).slice(-HISTORY);
    if (!m.hist[c.id].length) m.hist[c.id] = [m.prices[c.id]];
    const h = raw.hold?.[c.id];
    if (h && num(h.n) > 0) m.hold[c.id] = { n: num(h.n), cost: Math.max(0, num(h.cost)) };
  }
  if (Array.isArray(raw.news)) m.news = raw.news.filter((x) => x && typeof x.text === "string").slice(0, 30);
  if (raw.next && typeof raw.next === "object" && num(raw.next.in) > 0) m.next = raw.next;
  if (raw.tip && typeof raw.tip === "object") m.tip = raw.tip;
  for (const k of Object.keys(m.stats)) m.stats[k] = num(raw.stats?.[k]);
  return m;
}

/* ---------- Simulation ---------- */

// Prépare la prochaine nouvelle (dans 12 à 30 ticks) : elle est connue d'avance, ce qui permet au fixer de la souffler.
function scheduleNext(m, rng) {
  const pool = NEWS.filter((n) => !n.rare || rng() < 0.25);
  const n = pool[Math.floor(rng() * pool.length)];
  const corp = CORPS[Math.floor(rng() * CORPS.length)];
  const sectors = [...new Set(CORPS.map((c) => c.sector))];
  const sector = sectors[Math.floor(rng() * sectors.length)];
  const mult = n.m[0] + rng() * (n.m[1] - n.m[0]);
  const text = n.t[Math.floor(rng() * n.t.length)].replace("{n}", corp.name).replace("{s}", sector);
  m.next = { in: 12 + Math.floor(rng() * 19), kind: n.kind, corp: corp.id, sector, mult, up: n.up, text };
}

function applyNews(m, n) {
  const targets = n.kind === "all" ? CORPS : n.kind === "sector" ? CORPS.filter((c) => c.sector === n.sector) : [corpById(n.corp)];
  for (const c of targets) {
    const f = n.kind === "corp" ? n.mult : 1 + (n.mult - 1) * (0.6 + Math.random() * 0.8);
    m.prices[c.id] *= f;
    m.trend[c.id] *= 1 + (f - 1) * 0.5;            // la moitié du choc devient durable
  }
  m.news.unshift({ text: n.text, up: n.up, ids: targets.map((c) => c.id), pct: Math.round((n.mult - 1) * 1000) / 10, t: m.t });
  m.news.length = Math.min(m.news.length, 30);
}

// Un mouvement de marché.
function step(m, rng) {
  for (const c of CORPS) {
    const p = m.prices[c.id];
    m.trend[c.id] *= 1 + 0.00002 + c.vol * 0.02 * gauss(rng);   // tendance de fond : légère croissance
    const pull = 0.01 * Math.log(m.trend[c.id] / p);              // rappel vers la tendance
    const next = p * Math.exp(pull + c.vol * gauss(rng) - (c.vol * c.vol) / 2);   // − σ²/2 : pas de biais à la hausse
    m.prices[c.id] = Math.max(0.5, next);
    const h = m.hist[c.id];
    h.push(m.prices[c.id]);
    if (h.length > HISTORY) h.splice(0, h.length - HISTORY);
  }
  if (m.next) {
    m.next.in -= 1;
    if (m.next.in <= 0) {
      applyNews(m, m.next);
      if (m.tip) m.tip = null;
      scheduleNext(m, rng);
    }
  }
}

// Fait avancer le marché jusqu'à `now`. Renvoie le nombre de mouvements joués.
export function advance(m, now = Date.now(), rng = Math.random) {
  let n = Math.floor((now - m.t) / TICK);
  if (n <= 0) return 0;
  const capped = n > MAX_CATCHUP;
  n = Math.min(n, MAX_CATCHUP);
  for (let i = 0; i < n; i++) step(m, rng);
  m.t = capped ? now : m.t + n * TICK;
  return n;
}

/* ---------- Ordres ---------- */

export const position = (m, id) => m.hold[id] || { n: 0, cost: 0 };
export const posValue = (m, id) => position(m, id).n * m.prices[id];
export const portfolioValue = (m) => CORP_IDS.reduce((a, id) => a + posValue(m, id), 0);
export const portfolioCost = (m) => CORP_IDS.reduce((a, id) => a + position(m, id).cost, 0);
export const change = (m, id, back = HISTORY) => {
  const h = m.hist[id];
  const from = h[Math.max(0, h.length - 1 - back)];
  return from ? m.prices[id] / from - 1 : 0;
};

// Achète pour `amount` crédits (déjà retirés du portefeuille par l'interface). Renvoie le nombre d'actions.
export function buy(m, id, amount) {
  if (!corpById(id) || !(amount > 0)) return 0;
  const shares = (amount * (1 - FEE)) / m.prices[id];
  const pos = m.hold[id] || { n: 0, cost: 0 };
  pos.n += shares;
  pos.cost += amount;
  m.hold[id] = pos;
  m.stats.trades++;
  m.stats.invested += amount;
  return shares;
}

// Vend une fraction (0 à 1) de la position. Renvoie les crédits rendus (frais déduits) et le gain réalisé.
export function sell(m, id, fraction = 1) {
  const pos = m.hold[id];
  if (!pos || !(fraction > 0)) return { credits: 0, gain: 0 };
  const f = Math.min(1, fraction);
  const credits = pos.n * f * m.prices[id] * (1 - FEE);
  const cost = pos.cost * f;
  const gain = credits - cost;
  pos.n *= 1 - f;
  pos.cost -= cost;
  if (f >= 1 || pos.n * m.prices[id] < 1e-9) delete m.hold[id];
  m.stats.trades++;
  m.stats.realized += gain;
  m.stats.best = Math.max(m.stats.best, gain);
  return { credits: Math.floor(credits), gain };
}

// Tuyau du fixer (contre une pièce bleue) : révèle la prochaine nouvelle avant qu'elle tombe.
export function buyTip(m) {
  if (!m.next || m.tip) return null;
  const n = m.next;
  const target = n.kind === "all" ? "tout le marché" : n.kind === "sector" ? `le secteur ${n.sector}` : corpById(n.corp).name;
  m.tip = { text: `Un fixer te glisse : « Dans moins de ${Math.ceil((n.in * TICK) / 1000)} secondes, ${target} va ${n.up ? "monter" : "chuter"}. »` };
  m.stats.tips++;
  return m.tip;
}

export const secondsToNews = (m) => (m.next ? Math.ceil((m.next.in * TICK) / 1000) : 0);
