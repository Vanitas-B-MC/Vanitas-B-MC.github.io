// js/life.js — moteur du simulateur de vie « Néonville » (page secrète personnage.html).
// Logique pure (aucun accès à la page) : état, passage du temps, besoins, argent, compétences, boulots, amitiés, événements.
// Les lieux, actions, PNJ et événements sont décrits dans life-data.js.

import { LOCATIONS, JOBS, NPCS, EVENTS, SKILLS, NEEDS, RENT, WEEKDAYS } from "./life-data.js";

export const SAVE_KEY = "mc-neonville-v1";
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/* ---------- État ---------- */

export function freshLife(name = "") {
  return {
    v: 1, name: name || "", started: false,
    day: 1, min: 7 * 60,                       // jour 1 = lundi ; minutes depuis minuit
    money: 120, debt: 0,
    needs: { energy: 85, food: 70, mood: 70, hygiene: 75 },
    skills: Object.fromEntries(SKILLS.map((s) => [s.id, 0])),
    loc: "chambre", asleep: false,
    inv: { ingredients: 2, repas: 1, snack: 2 },
    jobs: [],                                  // boulots obtenus
    worked: {},                                // heures travaillées par boulot
    npcs: Object.fromEntries(Object.keys(NPCS).map((id) => [id, { f: 0, met: false, today: 0, milestones: [] }])),
    school: { week: [], grades: [], examDone: false, absences: 0 },
    flags: {}, done: {},                       // « done » : compteurs par jour (ex. une seule cantine)
    event: null,                               // événement en attente de choix
    log: [],
    stats: { worked: 0, earned: 0, studied: 0, events: 0 }
  };
}

export function sanitizeLife(raw) {
  const S = freshLife();
  if (!raw || typeof raw !== "object" || raw.v !== 1) return S;
  const num = (v, d, a = -1e9, b = 1e12) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
  S.name = typeof raw.name === "string" ? raw.name.slice(0, 20) : S.name;
  S.started = !!raw.started;
  S.day = num(raw.day, 1, 1, 1e6); S.min = num(raw.min, 420, 0, 1439);
  S.money = num(raw.money, 120, 0); S.debt = num(raw.debt, 0, 0);
  for (const k of Object.keys(S.needs)) S.needs[k] = num(raw.needs?.[k], S.needs[k], 0, 100);
  for (const k of Object.keys(S.skills)) S.skills[k] = num(raw.skills?.[k], 0, 0, 100);
  S.loc = LOCATIONS[raw.loc] ? raw.loc : "chambre";
  for (const k of Object.keys(S.inv)) S.inv[k] = num(raw.inv?.[k], S.inv[k], 0, 99);
  S.jobs = Array.isArray(raw.jobs) ? raw.jobs.filter((j) => JOBS[j]) : [];
  S.worked = raw.worked && typeof raw.worked === "object" ? raw.worked : {};
  for (const id of Object.keys(S.npcs)) {
    const r = raw.npcs?.[id];
    if (r) Object.assign(S.npcs[id], { f: num(r.f, 0, 0, 100), met: !!r.met, today: num(r.today, 0, 0, 100), milestones: Array.isArray(r.milestones) ? r.milestones : [] });
  }
  if (raw.school) Object.assign(S.school, { week: Array.isArray(raw.school.week) ? raw.school.week : [], grades: Array.isArray(raw.school.grades) ? raw.school.grades.slice(-20) : [], examDone: !!raw.school.examDone, absences: num(raw.school.absences, 0, 0) });
  S.flags = raw.flags && typeof raw.flags === "object" ? raw.flags : {};
  S.done = raw.done && typeof raw.done === "object" ? raw.done : {};
  S.log = Array.isArray(raw.log) ? raw.log.slice(-40) : [];
  S.stats = { ...S.stats, ...(raw.stats || {}) };
  S.event = null;
  return S;
}

/* ---------- Lecture ---------- */

export const weekday = (S) => (S.day - 1) % 7;                    // 0 = lundi … 6 = dimanche
export const isWeekend = (S) => weekday(S) >= 5;
export const hour = (S) => S.min / 60;
export const clock = (S) => `${String(Math.floor(S.min / 60)).padStart(2, "0")}:${String(S.min % 60).padStart(2, "0")}`;
export const dateText = (S) => `Jour ${S.day} · ${WEEKDAYS[weekday(S)]} · ${clock(S)}`;
export const isNight = (S) => S.min >= 22 * 60 || S.min < 6 * 60;
export const between = (S, a, b) => (a <= b ? S.min >= a * 60 && S.min < b * 60 : S.min >= a * 60 || S.min < b * 60);
export const friendLevel = (f) => (f >= 80 ? "Meilleur·e ami·e" : f >= 55 ? "Ami·e proche" : f >= 30 ? "Ami·e" : f >= 10 ? "Connaissance" : "Inconnu·e");
export const daysToRent = (S) => 7 - weekday(S);
// Style : plus la tenue est rare, plus il est haut (sert au charisme et aux pourboires). Calculé par la page.
export const styleBonus = (style) => 1 + Math.min(0.5, style / 200);

/* ---------- Écriture ---------- */

function say(S, text, kind = "info") {
  S.log.push({ t: `${WEEKDAYS[weekday(S)].slice(0, 3)} ${clock(S)}`, text, kind });
  if (S.log.length > 40) S.log.splice(0, S.log.length - 40);
}

// Outils donnés aux actions et aux événements.
function api(S, ctx = {}) {
  const A = {
    S,
    need(id, n) { S.needs[id] = clamp(S.needs[id] + n); },
    skill(id, n) {
      const before = Math.floor(S.skills[id]);
      // Plus la compétence est haute, plus elle monte lentement.
      const gain = 0.55 * n * (id === "charisme" ? styleBonus(ctx.style || 0) : 1) * (1 - S.skills[id] / 125);
      S.skills[id] = clamp(S.skills[id] + gain);
      const after = Math.floor(S.skills[id]);
      if (Math.floor(after / 10) > Math.floor(before / 10)) say(S, `${SKILLS.find((s) => s.id === id).name} passe au niveau ${Math.floor(after / 10)} !`, "good");
    },
    money(n) {
      if (n > 0) { S.money += n; S.stats.earned += n; }
      else S.money = Math.max(0, S.money + n);
    },
    pay(n) { if (S.money < n) return false; S.money -= n; return true; },
    item(id, n) { S.inv[id] = Math.max(0, (S.inv[id] || 0) + n); },
    friend(id, n) {
      const p = S.npcs[id];
      p.met = true;
      const room = Math.max(0, 5 - p.today);                      // au plus 5 points d'amitié par jour et par personne
      const g = Math.max(0, Math.min(room, n));
      p.f = clamp(p.f + g); p.today += g;
      checkMilestones(S, id, A);
    },
    flag(k, v = true) { S.flags[k] = v; },
    sleepFor(m) { advance(S, m, { sleeping: true }); },
    say: (text, kind) => say(S, text, kind),
    rand: (a, b) => a + Math.random() * (b - a),
    chance: (p) => Math.random() < p,
    check: (skill, diff) => S.skills[skill] + Math.random() * 40 >= diff,   // jet de compétence
    style: ctx.style || 0,
    grant: ctx.grant || (() => {})
  };
  return A;
}

function checkMilestones(S, id, A) {
  const p = S.npcs[id], npc = NPCS[id];
  for (const m of npc.milestones || []) {
    if (p.f >= m.at && !p.milestones.includes(m.at)) {
      p.milestones.push(m.at);
      say(S, `${npc.name} : ${m.text}`, "friend");
      m.reward?.(A);
    }
  }
}

// Fait passer le temps : besoins, loyer, changement de jour.
export function advance(S, minutes, { sleeping = false } = {}) {
  let left = minutes;
  while (left > 0) {
    const step = Math.min(left, 60 - (S.min % 60) || 60);
    const h = step / 60;
    if (sleeping) { S.needs.energy = clamp(S.needs.energy + 13 * h); S.needs.food = clamp(S.needs.food - 2.2 * h); S.needs.hygiene = clamp(S.needs.hygiene - 1 * h); }
    else {
      S.needs.energy = clamp(S.needs.energy - 4.2 * h);
      S.needs.food = clamp(S.needs.food - 5 * h);
      S.needs.hygiene = clamp(S.needs.hygiene - 2.2 * h);
      // L'humeur baisse quand un besoin est au plus bas, remonte doucement sinon.
      const low = ["energy", "food", "hygiene"].filter((k) => S.needs[k] < 20).length;
      S.needs.mood = clamp(S.needs.mood + (low ? -3.5 * low * h : S.needs.mood < 55 ? 0.8 * h : 0));
    }
    S.min += step;
    left -= step;
    if (S.min >= 1440) newDay(S);
  }
}

function newDay(S) {
  S.min -= 1440;
  const wasWeekday = weekday(S) < 5;
  // Cours manqués (un jour de semaine sans aucun cours suivi).
  if (wasWeekday && !(S.done[`cours:${S.day}`] > 0)) { S.school.absences++; say(S, "Tu as séché les cours aujourd'hui.", "bad"); }
  S.day += 1;
  for (const p of Object.values(S.npcs)) p.today = 0;
  for (const k of Object.keys(S.done)) if (!k.endsWith(`:${S.day}`) && !k.startsWith("week")) delete S.done[k];
  // Lundi : nouvelle semaine. Le loyer tombe dans la nuit de dimanche à lundi.
  if (weekday(S) === 0) {
    if (S.money >= RENT + S.debt) { S.money -= RENT + S.debt; say(S, `Loyer payé : ${RENT + S.debt} €.`, "info"); S.debt = 0; }
    else {
      S.debt += RENT - S.money; S.money = 0;
      S.needs.mood = clamp(S.needs.mood - 15);
      say(S, `Loyer impayé ! Dette envers la propriétaire : ${S.debt} €.`, "bad");
    }
    S.school.examDone = false;
    for (const k of Object.keys(S.done)) if (k.startsWith("week")) delete S.done[k];
  }
}

/* ---------- Actions ---------- */

// Actions possibles au lieu actuel : [{ id, label, time, cost, ok, why, group }].
export function actionsHere(S, ctx = {}) {
  const loc = LOCATIONS[S.loc];
  const list = [];
  const A = api(S, ctx);
  for (const a of loc.actions || []) {
    if (a.show && !a.show(S, A)) continue;
    const why = a.when ? a.when(S, A) : true;
    const cost = typeof a.cost === "function" ? a.cost(S, A) : a.cost || 0;
    const ok = why === true && S.money >= cost && (!a.energy || S.needs.energy >= a.energy);
    list.push({ ...a, cost, ok, why: why !== true ? why : S.money < cost ? "Pas assez d'argent" : a.energy && S.needs.energy < a.energy ? "Trop fatigué·e" : "" });
  }
  // Boulots du lieu.
  for (const [id, job] of Object.entries(JOBS)) {
    if (job.loc !== S.loc) continue;
    if (!S.jobs.includes(id)) {
      const reqOk = Object.entries(job.req || {}).every(([k, v]) => S.skills[k] >= v);
      list.push({ id: `postuler:${id}`, group: "Travail", label: `Postuler : ${job.name}`, time: 30, cost: 0, ok: reqOk && between(S, ...job.hours),
        why: !reqOk ? `Demande ${Object.entries(job.req).map(([k, v]) => `${SKILLS.find((s) => s.id === k).name} ${v}`).join(", ")}` : `Ouvert de ${job.hours[0]} h à ${job.hours[1] % 24} h`, job: id });
    } else {
      for (const hrs of [2, 4]) {
        const ok = between(S, ...job.hours) && between({ min: (S.min + hrs * 60 - 1) % 1440 }, ...job.hours) && S.needs.energy >= 10 * hrs / 2;
        list.push({ id: `travail:${id}:${hrs}`, group: "Travail", label: `Travailler ${hrs} h (${job.name})`, time: hrs * 60, cost: 0, ok,
          why: S.needs.energy < 10 * hrs / 2 ? "Trop fatigué·e" : `Horaires : ${job.hours[0]} h – ${job.hours[1] % 24} h`, job: id, hrs });
      }
    }
  }
  // Personnes présentes.
  for (const id of npcsHere(S)) {
    const n = NPCS[id], p = S.npcs[id];
    list.push({ id: `parler:${id}`, group: "Personnes", label: p.met ? `Discuter avec ${n.name}` : `Aborder ${n.who}`, time: 20, cost: 0, ok: S.needs.energy >= 5, why: "Trop fatigué·e", npc: id });
    if (p.f >= 30) list.push({ id: `sortir:${id}`, group: "Personnes", label: `Passer du temps avec ${n.name}`, time: 90, cost: 8, ok: S.money >= 8 && S.needs.energy >= 15, why: S.money < 8 ? "Pas assez d'argent" : "Trop fatigué·e", npc: id });
  }
  return list;
}

export const npcsHere = (S) => Object.entries(NPCS).filter(([, n]) => n.where(S)).map(([id]) => id);

// Exécute une action. ctx : { style, grant(key) } fournis par la page. Renvoie true si elle a eu lieu.
export function doAction(S, actionId, ctx = {}) {
  if (S.event) return false;
  const act = actionsHere(S, ctx).find((a) => a.id === actionId);
  if (!act || !act.ok) return false;
  const A = api(S, ctx);
  if (act.cost) A.pay(act.cost);

  if (act.job && actionId.startsWith("postuler:")) {
    advance(S, act.time);
    S.jobs.push(act.job);
    const job = JOBS[act.job];
    say(S, `Embauché·e : ${job.name} ! ${job.hello}`, "good");
    if (job.outfit) { ctx.grant?.(job.outfit); say(S, "On t'a donné ta tenue de travail (dans ta garde-robe).", "good"); }
  } else if (act.job) {
    const job = JOBS[act.job];
    advance(S, act.time);
    const skill = S.skills[job.skill] || 0;
    const pay = Math.round(act.hrs * job.pay * (1 + skill / 120) + (job.tips ? A.rand(0, job.tips * act.hrs) * styleBonus(ctx.style || 0) : 0));
    A.money(pay);
    A.need("energy", -6 * act.hrs); A.need("mood", -1.5 * act.hrs); A.need("hygiene", -2 * act.hrs);
    A.skill(job.skill, 1.4 * act.hrs);
    S.worked[act.job] = (S.worked[act.job] || 0) + act.hrs;
    S.stats.worked += act.hrs;
    say(S, `${job.name} : ${act.hrs} h de travail, ${pay} € gagnés.`, "money");
  } else if (act.npc && actionId.startsWith("parler:")) {
    const n = NPCS[act.npc], p = S.npcs[act.npc];
    advance(S, act.time);
    const first = !p.met;
    const g = 2 + Math.round(S.skills.charisme / 25) + (A.chance(0.3) ? 1 : 0);
    A.friend(act.npc, g);
    A.need("mood", 3); A.skill("charisme", 0.8);
    const lines = first ? [n.intro] : n.talk;
    say(S, `${n.name} : « ${lines[Math.floor(Math.random() * lines.length)]} »`, "friend");
  } else if (act.npc && actionId.startsWith("sortir:")) {
    const n = NPCS[act.npc];
    advance(S, act.time);
    A.friend(act.npc, 6); A.need("mood", 12); A.need("energy", -6); A.skill("charisme", 1.5);
    say(S, `Tu passes un bon moment avec ${n.name}. ${n.hangout}`, "friend");
  } else {
    act.do(S, A, act);
    if (!act.sleep) advance(S, act.time);
  }
  maybeEvent(S, act, ctx);
  return true;
}

// Se déplacer : à pied (gratuit) ou en bus (plus rapide).
export function travel(S, to, byBus = false) {
  if (S.event || !LOCATIONS[to] || to === S.loc) return false;
  const dist = Math.abs((LOCATIONS[to].zone || 0) - (LOCATIONS[S.loc].zone || 0)) + 1;
  const minutes = byBus ? 5 + 3 * dist : 10 + 8 * dist;
  if (byBus && !api(S).pay(2)) return false;
  advance(S, minutes);
  S.loc = to;
  say(S, `Tu vas ${LOCATIONS[to].to} (${minutes} min${byBus ? ", bus 2 €" : ""}).`);
  maybeEvent(S, { id: "travel" }, {}, 0.1);
  return true;
}
export const travelTime = (S, to, byBus) => { const dist = Math.abs((LOCATIONS[to].zone || 0) - (LOCATIONS[S.loc].zone || 0)) + 1; return byBus ? 5 + 3 * dist : 10 + 8 * dist; };

/* ---------- Événements ---------- */

function maybeEvent(S, act, ctx, base = 0.14) {
  if (S.event || act.noEvent) return;
  if (Math.random() > base) return;
  const pool = EVENTS.filter((e) => (!e.loc || e.loc === S.loc || (Array.isArray(e.loc) && e.loc.includes(S.loc))) && (!e.when || e.when(S)) && !(e.once && S.flags[`ev:${e.id}`]));
  if (!pool.length) return;
  const total = pool.reduce((a, e) => a + (e.weight || 1), 0);
  let r = Math.random() * total;
  const ev = pool.find((e) => (r -= e.weight || 1) < 0) || pool[0];
  S.event = { id: ev.id };
  S.stats.events++;
  if (ev.once) S.flags[`ev:${ev.id}`] = true;
}

export const currentEvent = (S) => (S.event ? EVENTS.find((e) => e.id === S.event.id) : null);

export function chooseEvent(S, index, ctx = {}) {
  const ev = currentEvent(S);
  if (!ev) return false;
  const ch = ev.choices[index];
  if (!ch || (ch.when && !ch.when(S))) return false;
  S.event = null;
  const A = api(S, ctx);
  const text = ch.do(S, A);
  if (text) say(S, text, ch.kind || "event");
  advance(S, ch.time || 5);
  return true;
}

// Attendre sans rien faire.
export function wait(S, minutes) {
  if (S.event) return false;
  advance(S, minutes);
  return true;
}
