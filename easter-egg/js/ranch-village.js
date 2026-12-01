// js/ranch-village.js — extension « Vallée Expanded » de Vallée Néon (inspirée du mod Stardew Valley Expanded).
// Des habitants à apprivoiser (discussions, cadeaux, scènes de cœur), des lieux à explorer autour de la ferme
// et un festival par saison. Tout l'état vit dans r.village (voir ranch.js : freshVillage, nettoyage, nuit).
// Personnages, lieux et festivals sont originaux.

import { itemInfo, addItem, takeFromSlot, isTool, countItem, cropById, FORAGE, SEASONS, skillLevel, gainXp, DAY_END } from "./ranch.js";

export const PTS_PER_HEART = 250;
export const MAX_HEARTS = 10;
export const heartsOf = (pts) => Math.min(MAX_HEARTS, Math.floor(pts / PTS_PER_HEART));

/* ================= Habitants ================= */

// loves / likes / hates : identifiants d'objets ou « cat:catégorie ». Le reste est « neutre ».
// events : scènes débloquées à 2, 5, 8 et 10 cœurs, chacune avec sa récompense.
export const NPCS = [
  {
    id: "mireille", name: "Mireille", role: "Fleuriste du marché", color: "#ff7ab8", bday: [0, 4],
    loves: ["tulipe", "tournesol", "neonfleur", "jonquille", "edelweiss"], likes: ["cat:flower", "cat:fruit", "pois"], hates: ["pierre", "fibre", "cat:res"],
    lines: ["Les tulipes néon s'ouvrent au lever du soleil, tu le savais ?", "Si tu as des fleurs en trop, j'achète tout. Bon, j'admire tout, surtout.", "Les abeilles adorent ta ferme, ça se sent jusqu'au marché.", "L'hiver, je fais pousser des fleurs dans des bocaux de verre. C'est mon petit secret."],
    events: [
      { h: 2, title: "Un bouquet de trop", text: "Mireille te tend un bouquet qu'elle n'a pas réussi à vendre. « Il serait triste au marché. Chez toi, il aura de la place. »", reward: { item: "seed:tulipe", n: 10 } },
      { h: 5, title: "La serre oubliée", text: "Elle t'emmène derrière le marché, devant une vieille serre envahie de lierre. « Ma grand-mère la tenait. Un jour, je la rouvrirai. » Elle te confie ses meilleurs engrais.", reward: { item: "engraisplus", n: 10 } },
      { h: 8, title: "Fleur de minuit", text: "À minuit, une fleur rare s'ouvre sur son balcon. Vous la regardez en silence. Elle t'offre une graine récoltée sur la précédente.", reward: { item: "seed:neonfleur", n: 2 } },
      { h: 10, title: "Le marché en fête", text: "Mireille a peint le nom de ta ferme sur son étal. « Tout le monde demande d'où viennent mes plus belles fleurs. »", reward: { gold: 5000 } },
    ],
  },
  {
    id: "gaspard", name: "Gaspard", role: "Mineur des Hauts-Plateaux", color: "#c08a4a", bday: [1, 9],
    loves: ["or", "rubis", "emeraude", "fromage", "eclat"], likes: ["fer", "cuivre", "cat:gem", "boisdur"], hates: ["cat:flower", "tulipe"],
    lines: ["La roche parle, si on tape au bon endroit.", "Tu as encore de la terre sous les ongles. Bien.", "Un bon fromage et une bonne pioche. Le reste, c'est du bruit.", "Les Hauts-Plateaux ne sont pas pour les touristes."],
    events: [
      { h: 2, title: "Le chemin des Hauts", text: "Gaspard grogne, puis te dessine une carte sur un bout de carton. « Les Hauts-Plateaux. Ne te perds pas, je n'irai pas te chercher. »", reward: { unlock: "hauts" } },
      { h: 5, title: "Le filon caché", text: "Il te montre une veine d'or derrière une cascade. « Je ne l'ai jamais dit à personne. Ne me fais pas regretter. »", reward: { item: "or", n: 12 } },
      { h: 8, title: "La lampe de son père", text: "Gaspard te montre la vieille lampe de mineur de son père, qu'il a réparée. « Elle t'éclairera mieux qu'à moi. »", reward: { item: "rubis", n: 2 } },
      { h: 10, title: "Ami de la roche", text: "Il t'apprend à lire les fissures de la pierre. Tes coups de pioche n'ont jamais été aussi précis.", reward: { xp: ["mine", 1500] } },
    ],
  },
  {
    id: "lou", name: "Lou", role: "Garde forestière", color: "#4ac08a", bday: [2, 3],
    loves: ["myrtille", "canneberge", "girolle", "corail", "champiviolet"], likes: ["cat:forage", "noisette", "mure"], hates: ["mayo", "mayocanard", "cat:gem"],
    lines: ["Si tu entends craquer la nuit en forêt, c'est probablement moi. Probablement.", "La Forêt de l'Ouest change à chaque saison. Il faut y retourner souvent.", "Ne cueille jamais toutes les baies d'un buisson. Laisse-en aux oiseaux.", "Un jour je t'emmènerai au récif. Quand tu seras prêt."],
    events: [
      { h: 2, title: "Traces dans la boue", text: "Lou t'apprend à reconnaître les traces des renards. « Tu as l'œil. La forêt t'aime bien. »", reward: { item: "baieombre", n: 5 } },
      { h: 5, title: "Le sentier du récif", text: "À marée basse, Lou te montre un passage entre les rochers. « Le Récif des Fables. N'y va pas par gros temps. »", reward: { unlock: "recif" } },
      { h: 8, title: "Feu de camp", text: "Autour du feu, Lou raconte la légende de la perle de lune. Au matin, tu en trouves une près de ton sac de couchage.", reward: { item: "perle", n: 1 } },
      { h: 10, title: "Gardiens de la forêt", text: "Lou t'offre son vieux couteau de cueilleuse. « Tu en prendras soin mieux que moi. »", reward: { xp: ["forage", 1500] } },
    ],
  },
  {
    id: "ines", name: "Inès", role: "Vigneronne du domaine Lune-Bleue", color: "#6a7aff", bday: [2, 12],
    loves: ["raisin", "lunebleue", "wine:raisin", "wine:fraise", "chevrotin"], likes: ["cat:fruit", "cat:artisan"], hates: ["navet", "ble", "fibre"],
    lines: ["Le vin, c'est de la patience en bouteille.", "Ma vigne a cent ans. Elle en a vu passer, des fermiers.", "Goûte-moi ça. Non, attends, il faut d'abord le sentir.", "Les raisins sous la lune bleue ont un goût de rêve."],
    events: [
      { h: 2, title: "Visite du domaine", text: "Inès t'ouvre les portes du domaine Lune-Bleue. « Reviens quand tu veux. Les vendanges, c'est mieux à plusieurs. »", reward: { unlock: "vignoble" } },
      { h: 5, title: "La bouture", text: "Elle coupe une bouture de sa plus vieille vigne. « Un raisin qui ne pousse que chez les gens patients. »", reward: { item: "seed:lunebleue", n: 5 } },
      { h: 8, title: "La cave secrète", text: "Dans une cave voûtée, Inès te fait goûter une cuvée oubliée. Elle t'en offre deux bouteilles.", reward: { item: "wine:raisin", n: 2 } },
      { h: 10, title: "Associés", text: "Inès propose d'étiqueter tes bouteilles avec le sceau du domaine. Tes affaires vont décoller.", reward: { gold: 8000 } },
    ],
  },
  {
    id: "theo", name: "Théo", role: "Aventurier, guide du Sommet", color: "#ffb43a", bday: [3, 6],
    loves: ["morille", "givrecristal", "eclat", "edelweiss", "amethyste"], likes: ["cat:gem", "cat:forage", "boisdur"], hates: ["tissu", "laine", "lait"],
    lines: ["Tu as déjà vu le lever du soleil depuis le Sommet ? Non ? Il faut corriger ça.", "Une corde, une gourde, un peu de folie. C'est tout ce qu'il faut.", "Mes chaussures ont plus de kilomètres que ta voiture.", "Là-haut, les étoiles tombent parfois. Littéralement."],
    events: [
      { h: 2, title: "Entraînement", text: "Théo te fait grimper un rocher « pour voir ». Tu y arrives. Il applaudit beaucoup trop fort.", reward: { item: "edelweiss", n: 2 } },
      { h: 5, title: "Corde partagée", text: "Il t'offre une corde d'escalade. « Avec ça, le Sommet de l'Aventurier est à ta portée. Ne regarde pas en bas. »", reward: { unlock: "sommet" } },
      { h: 8, title: "Pluie d'étoiles", text: "Une nuit au Sommet, une étoile filante tombe à quelques mètres. Théo ramasse l'éclat et te le donne.", reward: { item: "eclat", n: 1 } },
      { h: 10, title: "Cordée", text: "Théo grave ton nom à côté du sien sur la croix du Sommet. « Une cordée, c'est pour la vie. »", reward: { blue: 1 } },
    ],
  },
  {
    id: "ada", name: "Ada", role: "Ingénieure, répare les drones agricoles", color: "#00d8ff", bday: [1, 2],
    loves: ["cristalys", "pourpre", "tissu", "perle", "emeraude"], likes: ["cat:gem", "fer", "or"], hates: ["houx", "mure", "cat:forage"],
    lines: ["Ton arroseur fait un bruit bizarre. Je dis ça, je dis rien.", "Un drone qui arrose, c'est bien. Un drone qui récolte, c'est mieux. Un jour.", "J'ai un tournevis pour chaque jour de la semaine.", "Tu as déjà regardé un circuit au microscope ? On dirait une ville."],
    events: [
      { h: 2, title: "Petit réglage", text: "Ada règle tes arroseurs sans demander. « Voilà, ils perdaient 12 % d'eau. »", reward: { item: "arroseur", n: 2 } },
      { h: 5, title: "Le prototype", text: "Elle te montre un arroseur de son invention, encore un peu instable. « Teste-le. S'il explose, ce n'est pas ma faute. »", reward: { item: "arroseur2", n: 2 } },
      { h: 8, title: "L'atelier", text: "Dans son atelier encombré, Ada t'offre un arroseur néon qu'elle a fini de nuit.", reward: { item: "arroseur3", n: 1 } },
      { h: 10, title: "Co-inventeurs", text: "Ada dépose le brevet de l'arroseur sous vos deux noms. Les royalties tombent.", reward: { gold: 6000 } },
    ],
  },
  {
    id: "bastien", name: "Bastien", role: "Chef du bistrot", color: "#ff5a3a", bday: [3, 13],
    loves: ["citrouille", "mayo", "chevrotin", "piment", "patatedouce"], likes: ["cat:veg", "cat:animal", "cat:artisan"], hates: ["cat:res", "cat:gem"],
    lines: ["Un plat, c'est une histoire. Les tiennes ont souvent goût de terre. C'est un compliment.", "Si tu me ramènes des produits frais, je te fais le menu du jour gratuit.", "La patate douce, sous-estimée. Comme moi.", "Mon secret ? Le beurre. Et encore du beurre."],
    events: [
      { h: 2, title: "Le menu du jour", text: "Bastien te sert un plat avec tes propres légumes. Tu repars le ventre plein et les poches aussi.", reward: { item: "fromage", n: 3 } },
      { h: 5, title: "Recette de famille", text: "Il te confie une recette de sa grand-mère, griffonnée sur une serviette. Tes conserves seront meilleures.", reward: { item: "bocal", n: 2 } },
      { h: 8, title: "Soirée privée", text: "Le bistrot est fermé, juste pour vous deux et un feu de cheminée. Bastien t'offre un panier pour la semaine.", reward: { item: "chevrotin", n: 4 } },
      { h: 10, title: "Le plat à ton nom", text: "« La salade du fermier » est désormais à la carte. Les clients en raffolent, et tu touches une part.", reward: { gold: 5000 } },
    ],
  },
  {
    id: "nova", name: "Nova", role: "Astronome de la tour", color: "#b08aff", bday: [0, 11],
    loves: ["ancien", "eclat", "amethyste", "givrecristal", "perle"], likes: ["cat:gem", "cat:flower"], hates: ["oeuf", "lait", "cat:animal"],
    lines: ["Il y a une comète qui passe tous les 76 ans. Je l'attends.", "Tu sais que la lumière des étoiles a des milliers d'années ? On regarde le passé.", "Les gens disent que je suis bizarre. Ils ont raison, c'est reposant.", "Ta ferme se voit depuis ma tour. Elle brille, la nuit."],
    events: [
      { h: 2, title: "Le télescope", text: "Nova te laisse regarder Saturne. Tu restes muet. Elle sourit pour la première fois.", reward: { item: "amethyste", n: 2 } },
      { h: 5, title: "La carte du ciel", text: "Elle t'offre une carte du ciel annotée. « Pour quand tu iras là-haut avec Théo. »", reward: { item: "givrecristal", n: 2 } },
      { h: 8, title: "Fragment céleste", text: "Une météorite est tombée près de la tour. Nova t'en offre un fragment, encore tiède.", reward: { item: "eclat", n: 1 } },
      { h: 10, title: "Une étoile à ton nom", text: "Nova a baptisé une petite étoile du nom de ta ferme. Elle te montre où la chercher.", reward: { blue: 2 } },
    ],
  },
];
export const npcById = (id) => NPCS.find((n) => n.id === id) ?? null;
export const npcState = (r, id) => (r.village.npc[id] ??= { pts: 0, talk: false, gift: false, ev: 0 });

// Préférence pour un objet : "love" | "like" | "neutral" | "dislike" | "hate"
export function taste(npc, id) {
  const info = itemInfo(id);
  if (!info) return "neutral";
  const match = (list) => list.some((x) => x === id || (x.startsWith("cat:") && x.slice(4) === info.cat));
  if (npc.loves.includes(id)) return "love";
  if (npc.hates.includes(id)) return "hate";
  if (match(npc.hates)) return "dislike";
  if (match(npc.likes)) return "like";
  return "neutral";
}
const TASTE_PTS = { love: 80, like: 45, neutral: 20, dislike: -20, hate: -40 };
const TASTE_TXT = {
  love: ["C'est… exactement ce que je voulais. Merci !", "Tu me connais vraiment bien.", "Oh ! Mon préféré !"],
  like: ["Merci, c'est gentil !", "Ça me fait plaisir.", "Tu as bon goût."],
  neutral: ["Merci.", "Oh, pour moi ?", "C'est sympa."],
  dislike: ["Euh… merci, je suppose.", "Ce n'est pas trop mon truc.", "Hmm."],
  hate: ["Sérieusement ?", "Garde ça pour toi, la prochaine fois.", "Je vais faire comme si je n'avais rien vu."],
};
export const isBirthday = (r, npc) => npc.bday[0] === r.season && npc.bday[1] === r.day;

const pick = (rng, a) => a[Math.floor(rng() * a.length)];
const res0 = () => ({ ok: false, msg: "", gains: [], ach: [], scene: null, text: "" });

function addPts(r, npc, n, res) {
  const st = npcState(r, npc.id);
  const before = heartsOf(st.pts);
  st.pts = Math.max(0, Math.min(MAX_HEARTS * PTS_PER_HEART, st.pts + n));
  const after = heartsOf(st.pts);
  if (after > before) res.msg = `${npc.name} : ${after} cœur${after > 1 ? "s" : ""} !`;
  checkVillageAch(r, res);
}
function checkVillageAch(r, res) {
  const hearts = NPCS.map((n) => heartsOf(npcState(r, n.id).pts));
  if (hearts.some((h) => h >= 10)) unlock(r, res, "ami");
  if (hearts.filter((h) => h >= 6).length >= 5) unlock(r, res, "village");
}
function unlock(r, res, id) { if (!r.ach.includes(id)) { r.ach.push(id); res.ach.push(id); } }

// Prochaine scène de cœur disponible (non vue) pour cet habitant.
export function nextEvent(r, npc) {
  const st = npcState(r, npc.id);
  return npc.events.find((e) => e.h > st.ev && heartsOf(st.pts) >= e.h) ?? null;
}

export function talk(r, id, rng = Math.random) {
  const npc = npcById(id);
  const res = res0();
  if (!npc) return res;
  const st = npcState(r, id);
  res.ok = true;
  if (isBirthday(r, npc) && !st.talk) res.text = `C'est mon anniversaire aujourd'hui ! Tu y as pensé ?`;
  else res.text = pick(rng, npc.lines);
  if (!st.talk) { st.talk = true; addPts(r, npc, 20, res); }
  return res;
}

// Offre l'objet du slot à l'habitant (une fois par jour, ×3 le jour de son anniversaire).
export function giveGift(r, id, slot, rng = Math.random) {
  const npc = npcById(id);
  const res = res0();
  const s = r.inv[slot];
  if (!npc) return res;
  const st = npcState(r, id);
  if (st.gift) { res.msg = `Tu as déjà fait un cadeau à ${npc.name} aujourd'hui.`; return res; }
  if (!s) { res.msg = "Choisis d'abord un objet dans ta barre (le cadeau est l'objet sélectionné)."; return res; }
  if (isTool(s.id)) { res.msg = "Tu ne vas quand même pas offrir tes outils !"; return res; }
  const t = taste(npc, s.id);
  const bday = isBirthday(r, npc);
  const q = s.q || 0;
  let pts = TASTE_PTS[t];
  if (pts > 0) pts = Math.round(pts * (1 + 0.1 * q) * (bday ? 3 : 1));
  takeFromSlot(r, slot, 1);
  st.gift = true;
  res.ok = true;
  res.taste = t;
  res.text = (bday && pts > 0 ? "Pour mon anniversaire ? " : "") + pick(rng, TASTE_TXT[t]);
  addPts(r, npc, pts, res);
  return res;
}

// Regarde la scène de cœur suivante et donne sa récompense.
export function playEvent(r, id) {
  const npc = npcById(id);
  const res = res0();
  const ev = npc && nextEvent(r, npc);
  if (!ev) return res;
  const st = npcState(r, id);
  st.ev = ev.h;
  res.ok = true;
  res.scene = ev;
  const rw = ev.reward;
  if (rw.item) { const left = addItem(r, rw.item, 0, rw.n ?? 1); res.gains.push({ id: rw.item, n: (rw.n ?? 1) - left }); if (left) res.msg = "Ton sac est plein : une partie du cadeau est perdue."; }
  if (rw.gold) r.gold += rw.gold;
  if (rw.unlock && !r.village.seen.includes(`open:${rw.unlock}`)) r.village.seen.push(`open:${rw.unlock}`);
  if (rw.xp) gainXp(r, rw.xp[0], rw.xp[1]);
  res.blue = rw.blue ?? 0;
  return res;
}
export function rewardText(rw) {
  if (rw.item) return `${rw.n ?? 1} × ${itemInfo(rw.item)?.name ?? rw.item}`;
  if (rw.gold) return `${rw.gold} or`;
  if (rw.unlock) return `nouveau lieu : ${zoneById(rw.unlock).name}`;
  if (rw.xp) return `beaucoup d'expérience (${rw.xp[0] === "mine" ? "minage" : rw.xp[0] === "forage" ? "foresterie" : "agriculture"})`;
  if (rw.blue) return `${rw.blue} pièce${rw.blue > 1 ? "s" : ""} bleue${rw.blue > 1 ? "s" : ""}`;
  return "";
}

/* ================= Lieux de la vallée (expéditions) ================= */

// Chaque expédition prend 2 h et de l'énergie, une fois par jour et par lieu.
// loot : [id, min, max, chance] ; "forage" = cueillette de saison, "seed" = graines de saison.
export const ZONES = [
  { id: "foret", name: "Forêt de l'Ouest", desc: "Bois dur, fougères et champignons, et la cueillette de la saison.", open: null, energy: 12,
    loot: [["boisdur", 2, 5, 1], ["fibre", 4, 10, 1], ["forage", 2, 3, 1], ["fougere", 1, 2, 0.6], ["champiviolet", 1, 1, 0.25], ["baieombre", 1, 3, 0.4]], xp: ["forage", 30] },
  { id: "hauts", name: "Hauts-Plateaux", desc: "Minerais et premières gemmes. Gaspard en connaît le chemin.", open: "gaspard", energy: 18,
    loot: [["fer", 3, 6, 1], ["cuivre", 2, 5, 0.8], ["or", 1, 3, 0.5], ["pierre", 5, 10, 1], ["amethyste", 1, 1, 0.35], ["emeraude", 1, 1, 0.12], ["rubis", 1, 1, 0.12]], xp: ["mine", 40] },
  { id: "vignoble", name: "Vignoble Lune-Bleue", desc: "Aider Inès aux vendanges : raisins, graines et parfois une bouteille.", open: "ines", energy: 14,
    loot: [["raisin", 3, 6, 1], ["seed", 3, 6, 0.8], ["wine:raisin", 1, 1, 0.3], ["lunebleue", 1, 2, 0.2]], xp: ["farm", 35] },
  { id: "recif", name: "Récif des Fables", desc: "Corail, algues et peut-être une perle de lune. Lou t'y conduira.", open: "lou", energy: 16,
    loot: [["corail", 2, 4, 1], ["fibre", 3, 6, 0.7], ["perle", 1, 1, 0.12], ["baieombre", 1, 2, 0.3]], xp: ["forage", 40] },
  { id: "sommet", name: "Sommet de l'Aventurier", desc: "Le plus dur : edelweiss, gemmes rares et éclats d'étoile. Théo y guide.", open: "theo", energy: 25,
    loot: [["edelweiss", 1, 3, 0.9], ["amethyste", 1, 2, 0.5], ["emeraude", 1, 1, 0.25], ["rubis", 1, 1, 0.25], ["eclat", 1, 1, 0.1], ["boisdur", 2, 4, 0.6]], xp: ["mine", 60] },
];
export const zoneById = (id) => ZONES.find((z) => z.id === id) ?? null;
export const zoneOpen = (r, z) => !z.open || r.village.seen.includes(`open:${z.id}`);
export const zoneLockText = (z) => { const n = NPCS.find((x) => x.events.some((e) => e.reward.unlock === z.id)); const e = n?.events.find((x) => x.reward.unlock === z.id); return n ? `${n.name} : ${e.h} cœurs` : ""; };
export const TRIP_MIN = 120;
export const TRIP_LATEST = 22 * 60;

export function explore(r, zid, rng = Math.random) {
  const z = zoneById(zid);
  const res = res0();
  if (!z) return res;
  if (!zoneOpen(r, z)) { res.msg = `Ce lieu n'est pas encore accessible (${zoneLockText(z)}).`; return res; }
  if (r.village.today.includes(zid)) { res.msg = "Tu y es déjà allé aujourd'hui. Reviens demain."; return res; }
  if (r.time > TRIP_LATEST) { res.msg = "Il est trop tard pour partir en expédition."; return res; }
  if (r.energy < z.energy) { res.msg = `Tu es trop fatigué (il faut ${z.energy} d'énergie).`; return res; }
  r.energy -= z.energy;
  r.time = Math.min(DAY_END - 10, r.time + TRIP_MIN);
  r.village.today.push(zid);
  r.village.trips += 1;
  const lv = skillLevel(r, z.xp[0]);
  const bonus = 1 + lv * 0.05;
  let lost = 0;
  for (const [id, a, b, ch] of z.loot) {
    if (rng() > Math.min(1, ch * (ch < 1 ? bonus : 1))) continue;
    let item = id;
    if (id === "forage") { const list = FORAGE.filter((f) => f.season === r.season); item = pick(rng, list).id; }
    if (id === "seed") { const crops = ["raisin", "fraise", "myrtille", "canneberge", "melon", "pasteque"].map(cropById).filter((c) => c && c.seasons.includes(r.season)); item = `seed:${(crops.length ? pick(rng, crops) : cropById("raisin")).id}`; }
    const n = a + Math.floor(rng() * (b - a + 1));
    const q = itemInfo(item)?.cat === "forage" || itemInfo(item)?.cat === "fruit" ? (rng() < 0.1 + lv * 0.03 ? 2 : rng() < 0.3 ? 1 : 0) : 0;
    const left = addItem(r, item, q, n);
    if (n - left > 0) res.gains.push({ id: item, n: n - left, q });
    lost += left;
  }
  gainXp(r, z.xp[0], z.xp[1]);
  if (!r.village.seen.includes(`went:${zid}`)) r.village.seen.push(`went:${zid}`);
  if (ZONES.every((x) => r.village.seen.includes(`went:${x.id}`))) unlock(r, res, "explore");
  res.ok = true;
  res.msg = lost ? "Ton sac est plein : tu as dû laisser des trouvailles sur place." : `Retour de ${z.name}.`;
  return res;
}

/* ================= Festivals ================= */

export const FESTIVALS = [
  { season: 0, day: 6, id: "fleurs", name: "Fête des fleurs néon", desc: "Danse sur la place, stands de graines et toute la vallée réunie.",
    help: "Tout le monde est là : +30 d'amitié avec chaque habitant, et Mireille t'offre des graines rares." },
  { season: 1, day: 10, id: "luau", name: "Luau des lucioles", desc: "Chacun verse un ingrédient dans la grande marmite. Le maire goûte.",
    help: "Choisis un ingrédient : plus il est précieux (et de qualité), plus la vallée t'apprécie." },
  { season: 2, day: 8, id: "foire", name: "Foire de la vallée", desc: "Le grand concours d'étals : variété et qualité de ce que tu apportes.",
    help: "Ton étal est noté d'après ton sac : variété des catégories, qualité et valeur des produits." },
  { season: 3, day: 12, id: "lanternes", name: "Nuit des lanternes", desc: "Échange de cadeaux secret sous les lanternes.",
    help: "Un habitant tiré au sort reçoit ton objet sélectionné (cadeau doublé) et t'offre quelque chose." },
];
export const festivalToday = (r) => FESTIVALS.find((f) => f.season === r.season && f.day === r.day) ?? null;
const festKey = (r, f) => `${r.year}-${f.id}`;
export const festDone = (r, f) => r.village.fest.includes(festKey(r, f));
export const FEST_OPEN = 9 * 60, FEST_CLOSE = 22 * 60, FEST_MIN = 240;

function festCommon(r, f, res) {
  r.village.fest.push(festKey(r, f));
  r.time = Math.min(DAY_END - 10, Math.max(r.time, FEST_OPEN) + FEST_MIN);
  const kinds = new Set(r.village.fest.map((k) => k.split("-")[1]));
  if (FESTIVALS.every((x) => kinds.has(x.id))) unlock(r, res, "fete");
  res.ok = true;
}

// Participe au festival du jour. `slot` : objet choisi (luau, lanternes).
export function attendFestival(r, slot, rng = Math.random) {
  const f = festivalToday(r);
  const res = res0();
  if (!f) { res.msg = "Pas de festival aujourd'hui."; return res; }
  if (festDone(r, f)) { res.msg = "Tu as déjà participé à ce festival."; return res; }
  if (r.time < FEST_OPEN || r.time > FEST_CLOSE) { res.msg = "Le festival a lieu de 9 h à 22 h."; return res; }
  if (f.id === "fleurs") {
    for (const n of NPCS) addPts(r, n, 30, res);
    const left = addItem(r, "seed:neonfleur", 0, 2);
    if (left < 2) res.gains.push({ id: "seed:neonfleur", n: 2 - left });
    addItem(r, "seed:asperge", 0, 10); res.gains.push({ id: "seed:asperge", n: 10 });
    res.text = "Tu danses jusqu'au soir. Mireille glisse deux graines de fleur néon dans ta poche, et le marchand te fait goûter ses asperges.";
  } else if (f.id === "luau") {
    const s = r.inv[slot];
    if (!s || isTool(s.id) || !itemInfo(s.id)?.price) { res.msg = "Sélectionne dans ta barre l'ingrédient à verser dans la marmite."; return res; }
    const val = (itemInfo(s.id).price || 0) * [1, 1.25, 1.5, 2][s.q || 0];
    takeFromSlot(r, slot, 1);
    const pts = val >= 400 ? 80 : val >= 200 ? 50 : val >= 80 ? 25 : val >= 20 ? 5 : -20;
    for (const n of NPCS) addPts(r, n, pts, res);
    res.text = pts >= 80 ? "Le maire goûte… et lève les bras au ciel. « C'est la meilleure soupe depuis des années ! »"
      : pts >= 50 ? "« Délicieux ! » La foule applaudit."
      : pts >= 25 ? "« Pas mal du tout. » Quelques sourires."
      : pts >= 5 ? "« Hmm. C'est… une soupe. »"
      : "Le maire grimace. Un silence gêné s'installe.";
    res.text += ` (${pts >= 0 ? "+" : ""}${pts} d'amitié avec chaque habitant)`;
  } else if (f.id === "foire") {
    const bag = r.inv.slice(0, r.bag).filter((s) => s && !isTool(s.id) && itemInfo(s.id)?.price);
    const cats = new Set(bag.map((s) => itemInfo(s.id).cat));
    const best = bag.map((s) => 1 + (s.q || 0) + ((itemInfo(s.id).price || 0) >= 200 ? 1 : 0)).sort((a, b) => b - a).slice(0, 9);
    const score = best.reduce((a, b) => a + b, 0) + cats.size * 3;
    const rank = score >= 50 ? 1 : score >= 35 ? 2 : score >= 20 ? 3 : 0;
    const gold = [300, 3000, 1500, 800][rank];
    r.gold += gold;
    if (rank === 1) for (const n of NPCS) addPts(r, n, 20, res);
    res.text = `Ton étal obtient ${score} points : ${rank ? `${rank}${rank === 1 ? "re" : "e"} place` : "pas de podium cette année"}. Prix : ${gold} or.${rank === 1 ? " Toute la vallée en parle (+20 d'amitié)." : ""} (Variété : ${cats.size} catégories.)`;
  } else if (f.id === "lanternes") {
    const s = r.inv[slot];
    const npc = NPCS[Math.floor(rng() * NPCS.length)];
    let txt = `Ton cadeau secret est pour ${npc.name}. `;
    if (s && !isTool(s.id) && itemInfo(s.id)?.price) {
      const t = taste(npc, s.id);
      takeFromSlot(r, slot, 1);
      addPts(r, npc, TASTE_PTS[t] * 2, res);
      txt += t === "love" || t === "like" ? "Ses yeux brillent sous les lanternes. " : t === "neutral" ? "Un sourire poli. " : "Petit moment de gêne. ";
    } else txt += "Tu n'avais rien préparé… ";
    const gifts = [["eclat", 1], ["perle", 1], ["rubis", 1], ["seed:ancien", 1], ["givrecristal", 3]];
    const [gid, gn] = gifts[Math.floor(rng() * gifts.length)];
    addItem(r, gid, 0, gn); res.gains.push({ id: gid, n: gn });
    res.text = txt + `De son côté, quelqu'un t'a offert : ${gn} × ${itemInfo(gid).name}.`;
  }
  festCommon(r, f, res);
  return res;
}

// Liste des dates de la saison (anniversaires et festivals) pour le calendrier.
export function seasonCalendar(season) {
  const out = [];
  for (const n of NPCS) if (n.bday[0] === season) out.push({ day: n.bday[1], text: `Anniversaire de ${n.name}`, color: n.color });
  for (const f of FESTIVALS) if (f.season === season) out.push({ day: f.day, text: f.name, color: "#ffd23a", fest: true });
  return out.sort((a, b) => a.day - b.day);
}
export const seasonName = (s) => SEASONS[s];
export const lovedItemsKnown = (npc) => npc.loves.slice(0, 3).map((id) => itemInfo(id)?.name ?? id);
export const giftHint = (r, npc) => countItem(r, npc.loves[0]) > 0;
