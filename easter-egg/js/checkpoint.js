// js/checkpoint.js — « Poste-frontière 7 » (façon Papers, Please), logique pure (aucun accès au DOM).
//
// Tu tiens le poste de contrôle entre les bas quartiers et la Cité Haute. Chaque jour, le Ministère du Passage
// ajoute une règle. Pour chaque voyageur : lire ses documents, éventuellement l'interroger et scanner ses implants,
// puis ADMETTRE, REFUSER ou (à partir du jour 6) DÉTENIR. Une erreur = un avertissement (2 gratuits par jour),
// puis une amende. Le salaire du soir paie le loyer, la nourriture, le chauffage et les médicaments de ta famille.
//
// Les voyageurs sont générés au début de la journée et sauvegardés tels quels (wallet.data.checkpoint).

import { randomLook } from "./bar-art.js";

/* ---------- Hasard ---------- */

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    let t = (s = (s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Données ---------- */

export const RESIDENT = "Cité Haute";
export const DISTRICTS = ["Cité Haute", "Watson", "Kabuki", "Heywood", "Santo Domingo", "Westbrook", "Badlands", "Pacifica"];
export const BANNED = "Pacifica";
export const MOTIVES = ["travail", "visite", "transit"];

const FIRST = ["Aiko", "Bastien", "Céline", "Dario", "Elena", "Farid", "Gwen", "Hugo", "Inès", "Jax", "Kenji", "Lena", "Malik", "Nadia", "Oscar", "Paz", "Quentin", "Rosa", "Sven", "Tara", "Ugo", "Vera", "Wei", "Yara", "Zoé", "Marco", "Lina", "Rafael", "Sofia", "Théo"];
const LAST = ["Arakawa", "Bellamy", "Castillo", "Dubois", "Eriksen", "Fontaine", "Garcia", "Haddad", "Ivanova", "Jansen", "Kowalski", "Laurent", "Moreau", "Nakamura", "Okafor", "Petit", "Quispe", "Rossi", "Silva", "Tanaka", "Ueda", "Volkov", "Weber", "Xu", "Yilmaz", "Zhang", "Mercier", "Novak", "Ortega", "Reyes"];

// Sceaux : les vrais (dans le manuel) et des imitations qui leur ressemblent.
export const SEALS = [
  { id: "mairie", text: "MAIRIE", sym: "◈", color: "#00f0ff", valid: true },
  { id: "kagemori", text: "KAGEMORI", sym: "✦", color: "#ff2a6d", valid: true },
  { id: "neurolink", text: "NEUROLINK", sym: "⬡", color: "#5dffb0", valid: true },
  { id: "mairie-f", text: "MAIRIE", sym: "◇", color: "#00f0ff", valid: false },
  { id: "kagemori-f", text: "KAGEMORI", sym: "✦", color: "#ff9a3c", valid: false },
  { id: "neurolink-f", text: "NEUROLNK", sym: "⬡", color: "#5dffb0", valid: false }
];
export const sealById = (id) => SEALS.find((s) => s.id === id);

export const CIVIL_IMPLANTS = ["Optiques v2", "Bras renforcé", "Lien neural", "Cœur synthétique", "Sous-derme", "Oreille amplifiée", "Jambes sauteuses", "Foie filtrant"];
export const MILITARY_IMPLANTS = ["Lames rétractiles", "Canon de poignet", "Blindage militaire", "Accélérateur synaptique"];
export const CORPOS = ["Kagemori", "NeuroLink", "Helion"];

/* ---------- Dates (en jours) ---------- */

const EPOCH = Date.UTC(2077, 10, 2) / 86400000;      // 2 novembre 2077 = jour 1
export const today = (day) => EPOCH + day - 1;
export function fmtDate(n) {
  const d = new Date(n * 86400000);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}
const ageOn = (dob, day) => Math.floor((today(day) - dob) / 365.25);

/* ---------- Règles par jour ---------- */

// Le jour n applique toutes les règles des jours ≤ n. Après le jour 7 : toutes les règles.
export const RULES = [
  { day: 1, key: "id", text: "Tout voyageur présente une carte d'identité valide (non expirée).",
    news: "Ouverture du Poste-frontière 7. Aujourd'hui, seuls les résidents de la Cité Haute peuvent entrer." },
  { day: 1, key: "residents", text: "Jour 1 uniquement : seuls les résidents de la Cité Haute sont admis." },
  { day: 2, key: "permit", text: "Les non-résidents doivent présenter un permis d'entrée valide : même nom et même n° d'identité que la carte, non expiré.",
    news: "Les non-résidents sont désormais admis avec un permis d'entrée." },
  { day: 3, key: "seal", text: "Le permis d'entrée doit porter un sceau officiel (voir les sceaux du manuel).",
    news: "Des faux permis circulent. Vérifiez les sceaux. Quarantaine à Pacifica." },
  { day: 3, key: "banned", text: "Quarantaine : personne venant de Pacifica n'est admis." },
  { day: 3, key: "photo", text: "La photo de la carte doit correspondre au visage du voyageur." },
  { day: 4, key: "implants", text: "Tout voyageur ayant des implants doit présenter un certificat d'implants à jour. Scannez en cas de doute : un implant non déclaré = refus.",
    news: "Le scanner d'implants est installé. Les implants militaires sont interdits dans la Cité Haute." },
  { day: 4, key: "military", text: "Implants militaires interdits : Lames rétractiles, Canon de poignet, Blindage militaire, Accélérateur synaptique." },
  { day: 5, key: "work", text: "Motif « travail » : un permis de travail valide est obligatoire, au même nom.",
    news: "Contrôle des travailleurs. Interrogez les voyageurs : le motif annoncé doit correspondre au permis." },
  { day: 5, key: "said", text: "Le motif annoncé à l'oral doit être celui du permis d'entrée." },
  { day: 6, key: "wanted", text: "Les personnes recherchées doivent être DÉTENUES (voir la liste du jour).",
    news: "Avis de recherche. Les employés corpo peuvent entrer avec un badge à la place du permis." },
  { day: 6, key: "badge", text: "Un badge corpo valide (même nom, non expiré) remplace le permis d'entrée." },
  { day: 7, key: "dob", text: "Les dates de naissance doivent être identiques sur tous les documents. Mineurs (moins de 18 ans) refusés.",
    news: "Fraude aux identités : vérifiez les dates de naissance." }
];
export const activeRules = (day) => RULES.filter((r) => r.day <= Math.min(day, 7) && !(r.key === "residents" && day > 1));
const has = (day, key) => activeRules(day).some((r) => r.key === key);
export const dayNews = (day) => (day <= 7 ? RULES.find((r) => r.day === day && r.news).news : "Toutes les règles restent en vigueur. Restez vigilant.");

/* ---------- Voyageurs ---------- */

// verdict : "admit" | "deny" | "detain" ; reason : texte expliqué au joueur en cas d'erreur.
function genTraveller(day, rng) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const rint = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const t0 = today(day);
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  const dob = t0 - rint(19, 78) * 365 - rint(0, 364);
  const resident = day === 1 ? rng() < 0.6 : rng() < 0.3;
  const district = resident ? RESIDENT : pick(DISTRICTS.filter((d) => d !== RESIDENT && d !== BANNED));
  const idNo = `${pick(["NC", "WT", "KB", "HY"])}-${rint(1000, 9999)}-${rint(10, 99)}`;
  const look = rint(1, 1e6);
  const motif = pick(MOTIVES);
  const t = {
    name, dob, district, idNo, idExp: t0 + rint(30, 2000), look, photo: look,
    permit: null, work: null, badge: null, cert: null, implants: [], said: { motif, dur: rint(1, 14) },
    wanted: false, bribe: 0, verdict: "admit", reason: ""
  };
  if (day === 1 && !resident) { t.verdict = "deny"; t.reason = "Jour 1 : seuls les résidents de la Cité Haute sont admis."; return t; }

  if (!resident && has(day, "permit")) {
    if (has(day, "badge") && rng() < 0.25) t.badge = { name, corp: pick(CORPOS), exp: t0 + rint(5, 400) };
    else t.permit = { name, idNo, motif, dur: t.said.dur, exp: t0 + rint(2, 60), seal: pick(SEALS.filter((s) => s.valid)).id };
    if (t.permit && motif === "travail" && has(day, "work")) t.work = { name, exp: t0 + rint(5, 300), field: pick(["Construction", "Entretien", "Livraison", "Santé", "Sécurité"]) };
  }
  if (has(day, "implants") && rng() < 0.55) {
    const n = rint(1, 2);
    while (t.implants.length < n) { const im = pick(CIVIL_IMPLANTS); if (!t.implants.includes(im)) t.implants.push(im); }
    t.cert = { name, dob, implants: [...t.implants], exp: t0 + rint(10, 500) };
  }

  // Un voyageur sur deux environ a un problème (parmi les règles du jour).
  if (rng() < 0.5) {
    const flaws = [];
    const add = (key, w = 1) => { for (let i = 0; i < w; i++) flaws.push(key); };
    add("idExpired");
    if (t.permit) { add("nameMismatch"); add("idNoMismatch"); add("permitExpired"); }
    if (!resident && has(day, "permit")) add("noPermit");
    if (t.permit && has(day, "seal")) add("badSeal", 2);
    if (has(day, "banned")) add("banned");
    if (has(day, "photo")) add("photo", 2);
    if (has(day, "implants")) { add("undeclared", 2); add("forbidden", 2); }
    if (t.permit && t.permit.motif === "travail" && has(day, "work")) add("noWork", 2);
    if (t.permit && has(day, "said")) add("saidMismatch", 2);
    if (has(day, "wanted")) add("wanted", 2);
    if (t.badge) add("badgeExpired", 2);
    if (has(day, "dob") && (t.cert || t.permit)) add("dobMismatch", 2);
    if (has(day, "dob")) add("minor");
    applyFlaw(t, pick(flaws), day, rng);
  }
  if (t.verdict !== "admit" && t.verdict !== "detain" && rng() < 0.15) t.bribe = rint(2, 6) * 10;
  return t;
}

function applyFlaw(t, flaw, day, rng) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const rint = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const t0 = today(day);
  const deny = (reason) => { t.verdict = "deny"; t.reason = reason; };
  switch (flaw) {
    case "idExpired": t.idExp = t0 - rint(1, 300); deny("La carte d'identité est expirée."); break;
    case "nameMismatch": { const [f, l] = t.name.split(" "); t.permit.name = `${f} ${pick(LAST.filter((x) => x !== l))}`; deny("Le nom du permis d'entrée ne correspond pas à la carte d'identité."); break; }
    case "idNoMismatch": t.permit.idNo = t.idNo.replace(/\d(?=\d-)/, (d) => String((Number(d) + rint(1, 8)) % 10)); deny("Le n° d'identité du permis ne correspond pas à la carte."); break;
    case "permitExpired": t.permit.exp = t0 - rint(1, 40); deny("Le permis d'entrée est expiré."); break;
    case "noPermit": t.permit = null; t.work = null; t.badge = null; deny("Non-résident sans permis d'entrée (ni badge corpo)."); break;
    case "badSeal": t.permit.seal = pick(SEALS.filter((s) => !s.valid)).id; deny("Le sceau du permis est un faux (forme, couleur ou texte différent du manuel)."); break;
    case "banned": t.district = BANNED; if (!t.permit && !t.badge && t.district !== RESIDENT && has(day, "permit")) t.permit = { name: t.name, idNo: t.idNo, motif: t.said.motif, dur: t.said.dur, exp: t0 + 20, seal: "mairie" }; deny("Le voyageur vient de Pacifica, en quarantaine."); break;
    case "photo": {
      // une autre tête, nettement différente (au moins 2 traits sur peau, cheveux, coiffure, yeux)
      const a = randomLook(t.look);
      let p = rint(1, 1e6);
      for (let k = 0; k < 50; k++) {
        const b = randomLook(p);
        if (["skin", "hair", "hairStyle", "eyes"].filter((x) => a[x] !== b[x]).length >= 2) break;
        p = rint(1, 1e6);
      }
      t.photo = p; deny("La photo de la carte ne correspond pas au visage du voyageur."); break; }
    case "undeclared": {
      const extra = pick(CIVIL_IMPLANTS.filter((x) => !t.implants.includes(x)));
      t.implants.push(extra);
      if (!t.cert || rng() < 0.4) t.cert = rng() < 0.5 ? null : { name: t.name, dob: t.dob, implants: t.implants.filter((x) => x !== extra), exp: t0 + 100 };
      deny(t.cert ? `Implant non déclaré : ${extra} (visible au scanner).` : "Le voyageur a des implants mais aucun certificat d'implants.");
      break;
    }
    case "forbidden": { const mil = pick(MILITARY_IMPLANTS); t.implants.push(mil); if (rng() < 0.5) { t.cert = t.cert || { name: t.name, dob: t.dob, implants: [], exp: t0 + 100 }; t.cert.implants = [...t.implants]; } deny(`Implant militaire interdit : ${mil}.`); break; }
    case "noWork": t.work = null; deny("Motif « travail » sans permis de travail."); break;
    case "saidMismatch": t.said.motif = pick(MOTIVES.filter((m) => m !== t.permit.motif)); deny(`Il annonce venir pour « ${t.said.motif} », mais le permis indique « ${t.permit.motif} ».`); break;
    case "wanted": t.wanted = true; t.verdict = "detain"; t.reason = "Cette personne est sur la liste des recherchés : il fallait la détenir."; break;
    case "badgeExpired": t.badge.exp = t0 - rint(1, 60); deny("Le badge corpo est expiré."); break;
    case "dobMismatch": { const doc = t.cert || t.permit; doc.dobAlt = t.dob + rint(1, 3) * (rng() < 0.5 ? 365 : 31); deny("Les dates de naissance ne correspondent pas entre les documents."); break; }
    case "minor": t.dob = t0 - rint(13, 17) * 365 - rint(0, 300); if (t.cert) t.cert.dob = t.dob; deny("Le voyageur est mineur (moins de 18 ans)."); break;
  }
}

/* ---------- Famille et dépenses ---------- */

export const FAMILY = [{ id: "mira", name: "Mira, ta sœur" }, { id: "papa", name: "Papa" }];
export const COSTS = { rent: 20, food: 15, heat: 10, meds: 25, hospital: 50 };
export const PAY = 10;            // par voyageur bien traité
export const DETAIN_BONUS = 15;
export const FINE = 10;           // amende après 2 avertissements

/* ---------- Sauvegarde ---------- */

export function freshCheckpoint() {
  return {
    day: 1, step: "brief", queue: [], idx: 0, money: 30, wanted: [], seed: 1,
    family: Object.fromEntries(FAMILY.map((f) => [f.id, "ok"])),
    today: { ok: 0, bad: 0, earned: 0, fines: 0, warnings: 0, bribes: 0, detained: 0, rewarded: false },
    log: [], stats: { days: 0, ok: 0, bad: 0, bestDay: 0, perfect: 0, detained: 0 }
  };
}

const int = (v, d = 0) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : d; };
const FAM_STATES = ["ok", "faim", "malade", "malade2", "hôpital"];

export function sanitizeCheckpoint(raw) {
  const s = freshCheckpoint();
  if (!raw || typeof raw !== "object") return s;
  s.day = Math.max(1, int(raw.day, 1));
  s.step = ["brief", "work", "end"].includes(raw.step) ? raw.step : "brief";
  s.money = int(raw.money, 30);
  s.seed = int(raw.seed, 1) >>> 0;
  s.idx = Math.max(0, int(raw.idx));
  if (Array.isArray(raw.queue)) s.queue = raw.queue.filter((t) => t && typeof t.name === "string" && ["admit", "deny", "detain"].includes(t.verdict)).slice(0, 30);
  if (Array.isArray(raw.wanted)) s.wanted = raw.wanted.filter((w) => w && typeof w.name === "string").slice(0, 5);
  for (const f of FAMILY) s.family[f.id] = FAM_STATES.includes(raw.family?.[f.id]) ? raw.family[f.id] : "ok";
  for (const k of Object.keys(s.today)) s.today[k] = typeof s.today[k] === "boolean" ? !!raw.today?.[k] : Math.max(0, int(raw.today?.[k]));
  for (const k of Object.keys(s.stats)) s.stats[k] = Math.max(0, int(raw.stats?.[k]));
  if (Array.isArray(raw.log)) s.log = raw.log.filter((x) => typeof x === "string").slice(0, 12);
  if (s.step === "work" && !s.queue.length) s.step = "brief";
  if (s.idx > s.queue.length) s.idx = s.queue.length;
  return s;
}

/* ---------- Journée ---------- */

export const queueSize = (day) => 6 + Math.min(day, 6);

// Commence la journée : génère la file de voyageurs (et la liste des recherchés à partir du jour 6).
export function startDay(s, seed = (Math.random() * 2 ** 32) >>> 0) {
  if (s.step !== "brief") return false;
  s.seed = seed >>> 0;
  const rng = makeRng(s.seed);
  s.queue = Array.from({ length: queueSize(s.day) }, () => genTraveller(s.day, rng));
  s.wanted = s.queue.filter((t) => t.wanted).map((t) => ({ name: t.name, look: t.look }));
  // un ou deux faux recherchés (qui ne passeront pas) pour que la liste ne donne pas la réponse
  if (has(s.day, "wanted")) {
    for (let i = 0; i < 2; i++) {
      const g = genTraveller(s.day, rng);
      s.wanted.push({ name: g.name, look: g.look });
    }
    s.wanted.sort((a, b) => a.name.localeCompare(b.name));
  }
  s.idx = 0;
  s.step = "work";
  s.today = { ok: 0, bad: 0, earned: 0, fines: 0, warnings: 0, bribes: 0, detained: 0, rewarded: false };
  s.log = [];
  return true;
}

export const current = (s) => (s.step === "work" ? s.queue[s.idx] || null : null);
export const canDetain = (day) => has(day, "wanted");
export const hasRule = has;

// Décision du joueur. bribe : le joueur accepte le pot-de-vin (le voyageur passe).
// Renvoie { correct, verdict, reason, pay, fine, warning }.
export function decide(s, choice, { bribe = false } = {}) {
  const t = current(s);
  if (!t || !["admit", "deny", "detain"].includes(choice)) return null;
  if (choice === "detain" && !canDetain(s.day)) return null;
  if (bribe) choice = "admit";
  const correct = choice === t.verdict;
  let pay = 0;
  let fine = 0;
  let warning = false;
  if (correct) {
    pay = PAY + (choice === "detain" ? DETAIN_BONUS : 0);
    s.today.ok++;
    if (choice === "detain") s.today.detained++;
  } else {
    s.today.bad++;
    if (s.today.warnings < 2) { s.today.warnings++; warning = true; } else { fine = FINE; s.today.fines += FINE; }
  }
  if (bribe && t.bribe) { pay += t.bribe; s.today.bribes += t.bribe; }
  s.money += pay - fine;
  s.today.earned += pay;
  const res = { correct, verdict: t.verdict, chosen: choice, reason: correct ? "" : wrongReason(t, choice), pay, fine, warning, name: t.name };
  s.log.unshift(`${t.name} : ${correct ? "✓" : "✗"} ${{ admit: "admis", deny: "refusé", detain: "détenu" }[choice]}`);
  s.log.length = Math.min(s.log.length, 12);
  s.idx++;
  if (s.idx >= s.queue.length) s.step = "end";
  return res;
}

function wrongReason(t, choice) {
  if (t.verdict === "admit") return `Tout était en règle : ${choice === "detain" ? "il ne fallait pas le détenir" : "il fallait l'admettre"}.`;
  return t.reason;
}

// Fin de journée : dépenses choisies. choices = { food, heat, meds: [ids], hospital: [ids] }.
// Renvoie la liste des lignes de dépense et ce qui arrive à la famille.
export function endDay(s, choices = {}) {
  if (s.step !== "end") return null;
  const lines = [{ label: "Loyer", n: -COSTS.rent }];
  if (choices.food) lines.push({ label: "Nourriture", n: -COSTS.food });
  if (choices.heat) lines.push({ label: "Chauffage", n: -COSTS.heat });
  const meds = (choices.meds || []).filter((id) => ["malade", "malade2"].includes(s.family[id]));
  const hosp = (choices.hospital || []).filter((id) => s.family[id] === "hôpital");
  for (const id of meds) lines.push({ label: `Médicaments (${FAMILY.find((f) => f.id === id).name})`, n: -COSTS.meds });
  for (const id of hosp) lines.push({ label: `Sortie d'hôpital (${FAMILY.find((f) => f.id === id).name})`, n: -COSTS.hospital });
  const spent = lines.reduce((a, l) => a + l.n, 0);
  s.money += spent;

  const rng = makeRng(s.seed ^ 0x9e3779b9);
  const events = [];
  for (const f of FAMILY) {
    let st = s.family[f.id];
    const before = st;
    if (hosp.includes(f.id)) st = "ok";
    else if (meds.includes(f.id)) st = "ok";
    else if (st === "malade") st = "malade2";
    else if (st === "malade2") st = "hôpital";
    if (st === "ok" || st === "faim") {
      if (!choices.food) st = st === "faim" ? "malade" : "faim";
      else st = "ok";
      if (st === "ok" && !choices.heat && rng() < 0.35) st = "malade";
    }
    s.family[f.id] = st;
    if (st !== before) events.push(`${f.name} : ${famLabel(st)}`);
  }

  const t = s.today;
  s.stats.days++;
  s.stats.ok += t.ok; s.stats.bad += t.bad; s.stats.detained += t.detained;
  s.stats.bestDay = Math.max(s.stats.bestDay, t.ok);
  if (t.bad === 0) s.stats.perfect++;
  s.day++;
  s.step = "brief";
  s.queue = [];
  s.idx = 0;
  return { lines, spent, events };
}

export const famLabel = (st) => ({ ok: "en forme", faim: "a faim", malade: "malade", malade2: "très malade", "hôpital": "à l'hôpital" }[st]);

// Récompenses de la journée pour l'arcade.
export function dayRewards(s) {
  const t = s.today;
  const perfect = t.bad === 0 && t.ok > 0;
  return {
    credits: 30 * t.ok + 20 * t.detained,
    pct: Math.min(0.03, 0.002 * t.ok),
    blue: (perfect ? 1 : 0) + (s.day === 7 && perfect ? 2 : 0),
    perfect
  };
}

// Calcul de l'âge (pour l'affichage).
export const age = (dob, day) => ageOn(dob, day);
