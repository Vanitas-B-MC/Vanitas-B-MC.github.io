// js/city-feed.js — « Piaf », le fil des habitants de la Cité des Âges (à la manière de Chirper dans Cities: Skylines).
//
// Tous les quelques mois, un habitant publie un message. Le sujet dépend de ce qui se passe en ville : famine,
// embouteillages, déchets, impôts, chômage, belle réussite… C'est un conseiller déguisé : lire le fil aide à
// comprendre ce qui ne va pas. Le réseau change de nom selon l'ère (rumeurs, crieur public, gazette, radio, Piaf).

const NETWORKS = ["Rumeurs du village", "Rumeurs du forum", "Crieur public", "Crieur public", "La Gazette", "Radio Cité", "Piaf", "Piaf"];
export const networkName = (era) => NETWORKS[era] || "Piaf";

const AUTHORS = [
  ["Grok", "Oula", "Bru", "Ama", "Tika", "Vieux Hûn", "Naka-qui-court", "Petite Lune", "Ourk le chasseur", "Sève"],
  ["Marcus", "Livia", "Cassius", "Julia", "Titus", "Aurelia", "Philon le scribe", "Décimus", "Sextus le boulanger", "Octavia"],
  ["Jehan", "Mahaut", "Guillaume", "Ysabeau", "frère Anselme", "Perrine la lavandière", "Gautier le forgeron", "dame Aliénor", "Thibaut", "Colin"],
  ["Léonard", "Catherine", "maître Albrecht", "Lucrèce", "Galilée junior", "Bartholomé", "Isabelle la peintre", "Nicolas l'imprimeur", "Laure", "Benvenuto"],
  ["M. Dupont", "Mlle Rose", "Eugène", "Céleste", "l'ingénieur Gustave", "Germaine", "un ouvrier fourbu", "Émile", "la baronne", "Félicien"],
  ["Josiane", "Gérard", "Brigitte", "Jean-Mi", "Mme Lambert", "Patrick du 3e", "Sylvie", "un chauffeur de taxi", "Mamie Odette", "Christian"],
  ["@lea_urbaine", "@ThomasDev", "@MaxLeGamer", "@chloé.vlog", "@papa_cycliste", "@inès_archi", "@Kevin_Ouf", "@noemie.green", "@JulienBzh", "@sarah_startup"],
  ["@V_merc", "@NetrunnerZ", "@chrome_mama", "@Ripper_Joe", "@neon_kat", "@solo_404", "@DataPunk", "@corpo_rat", "@BraindanceQueen", "@nomad_dust"]
];

const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

// Chaque sujet : poids selon la situation, puis des messages (par groupe d'ères : 0 = anciens temps, 1 = modernes).
const TOPICS = [
  { k: "famine", w: (S) => (S.res.food <= 0 ? 12 : 0), msgs: [
    ["Mon ventre gargouille plus fort que le tonnerre. Il faut chasser !", "Encore une journée sans pain. Quelqu'un construit des fermes ?", "On mange des racines bouillies depuis trois lunes…"],
    ["Rayons vides au supermarché. Sérieusement ?! #famine", "J'ai faim. Je répète : J'AI FAIM. Le maire, tu dors ?", "Le frigo est vide, le resto est vide, la ville est vide de bouffe."]] },
  { k: "taxes", w: (S) => (S.tax >= 13 ? 8 : 0), msgs: [
    ["Le collecteur d'impôts est encore passé. Il ne me reste que ma tunique.", "{tax} % d'impôts ! Même les rats paient moins que nous.", "On paie, on paie… et on n'a toujours pas de puits."],
    ["{tax} % d'impôts ?! Je déménage dans la ville d'à côté.", "Ma fiche de paie fond plus vite qu'une glace en été. Merci les impôts.", "Prochaine manif : contre les impôts. Qui vient ?"]] },
  { k: "lowtax", w: (S) => (S.tax <= 4 ? 4 : 0), msgs: [
    ["Presque pas d'impôts cette année ! Le chef est généreux.", "Avec les impôts si bas, je m'achète une deuxième chèvre."],
    ["Impôts au ras du sol, je kiffe. Pourvu que ça dure !", "Si bas les impôts… mais qui paie les routes, du coup ?"]] },
  { k: "jam", w: (S, W) => (W.jam > 0.25 ? 10 * W.jam + 3 : 0), msgs: [
    ["Impossible de traverser la place, il y a des charrettes partout !", "Une heure pour faire trois rues. Il faut élargir les chemins.", "Les bœufs sont coincés, les marchands s'énervent, c'est le chaos."],
    ["Bouchon monstre sur l'avenue. Il faudrait des transports en commun ! #trafic", "2 h pour aller au boulot. Je vais finir par dormir dans ma voiture.", "Il y a plus de voitures que d'habitants. Vivement le tram !"]] },
  { k: "trash", w: (S, W) => (W.trashOver > 0 ? 9 : 0), msgs: [
    ["Ça sent mauvais derrière les huttes. Il faudrait un endroit pour les ordures.", "Les tas d'ordures montent jusqu'aux fenêtres. Une décharge, vite !"],
    ["Les poubelles débordent dans ma rue. Ça pue ! #déchets", "Les rats font la fête dans les sacs-poubelles. Il faut un incinérateur."]] },
  { k: "unemp", w: (S, W) => (W.unemp > 0.15 && W.workers > 30 ? 8 : 0), msgs: [
    ["Je cherche du travail. Je sais tailler la pierre, et même chanter.", "Trop de bras, pas assez d'ouvrage. Ouvrez des ateliers !"],
    ["CV envoyé à toutes les entreprises de la ville. Zéro réponse.", "Chômage, jour 87. Quelqu'un ouvre une zone industrielle ?"]] },
  { k: "housing", w: (S, W) => (W.demand.r > 60 ? 6 : 0), msgs: [
    ["Ma famille dort à huit dans une seule hutte. Il faut construire !", "Les nouveaux arrivants campent à l'entrée du village."],
    ["Les loyers explosent, il n'y a plus un seul logement libre.", "Visite d'un appart : 40 candidats pour un studio de 12 m². Construisez !"]] },
  { k: "shops", w: (S, W) => (W.demand.c > 60 && S.era >= 1 ? 6 : 0), msgs: [
    ["Il faut marcher jusqu'à l'autre bout de la ville pour acheter du sel.", "Pas un seul marchand dans notre quartier…"],
    ["Pas une boutique à moins de 20 minutes. Zonez du commercial !", "Je rêve d'une boulangerie en bas de chez moi."]] },
  { k: "pollution", w: (S, W) => (W.polHome > 1.5 ? 7 : 0), msgs: [
    ["La fumée des ateliers noircit mon linge.", "On ne voit plus le ciel à cause des cheminées."],
    ["Mon fils tousse depuis qu'ils ont ouvert l'usine d'à côté. #pollution", "On respire du goudron. Plantez des arbres, faites des parcs !"]] },
  { k: "energy", w: (S, W) => (S.era >= 4 && W.energy.ratio < 0.95 ? 9 : 0), msgs: [
    [],
    ["Encore une coupure de courant ! Mon dîner est froid.", "Le wifi a sauté pendant mon match. JE NE PARDONNE PAS.", "Lumières qui clignotent, ascenseurs en panne… Il faut des centrales !"]] },
  { k: "crime", w: (S, W) => (W.crime > 0.2 ? 6 : 0), msgs: [
    ["On m'a volé ma bourse au marché. Où est la garde ?", "Des brigands rôdent la nuit. Une tour de garde nous protégerait."],
    ["Ma voiture a été fracturée. Encore. Il faut plus de police ici.", "Je ne sors plus le soir dans mon quartier."]] },
  { k: "happy", w: (S, W) => (W.happy >= 75 ? 6 : 0), msgs: [
    ["Quelle belle saison ! Les enfants rient et le feu est chaud.", "Je n'échangerais ce village pour rien au monde.", "Les récoltes sont bonnes et les voisins gentils. Que demander de plus ?"],
    ["Franchement, cette ville est la meilleure. #fierté", "Café en terrasse, soleil, parc à côté. La belle vie.", "Le maire assure. Je vote pour lui à vie."]] },
  { k: "angry", w: (S, W) => (W.happy < 40 ? 8 : 0), msgs: [
    ["Le chef ne nous écoute plus. Il est temps qu'il parte.", "Tout va mal ici. Je pense à partir vers les collines."],
    ["Cette ville est un désastre. Je fais mes cartons.", "Mairie, si tu me lis : on n'en peut plus. #colère"]] },
  { k: "winter", w: (S) => ((S.month % 12 === 0 || S.month % 12 === 1) && S.era < 7 ? 3 : 0), msgs: [
    ["Il neige ! Les enfants font des bonshommes, les anciens se plaignent du froid.", "Hiver rude : on garde les réserves de grain bien au chaud."],
    ["Il neige !!! ❄️ Bataille de boules de neige au parc à 15 h.", "Les routes sont glissantes, roulez doucement."]] },
  { k: "tourists", w: (S, W) => (W.tourists > 50 ? 3 : 0), msgs: [
    ["Des voyageurs venus de loin admirent nos monuments.", "Un étranger m'a acheté trois poteries. Vive les visiteurs !"],
    ["Encore des touristes qui bloquent le trottoir pour des selfies…", "{tourists} touristes ce mois-ci ! Mon resto est plein."]] },
  { k: "fun", w: () => 2, msgs: [
    ["J'ai vu un mammouth dans la forêt. Enfin, je crois.", "Ce soir, histoires autour du feu. Apportez des noix.", "Mon voisin prétend avoir inventé la roue. Encore."],
    ["Quelqu'un a vu mon chat ? Il est roux et il s'appelle Pixel.", "Nouveau record perso au parc : 10 km ! 🏃", "Pizza ananas : pour ou contre ? Débat."]] },
  { k: "cyber", w: (S) => (S.era === 7 ? 4 : 0), msgs: [
    [],
    ["Nouveaux implants oculaires installés. Je vois les pubs même les yeux fermés.", "Les corpos ont encore racheté un quartier. Classique.", "Quelqu'un a un bon charcudoc ? Mon bras chromé fait un bruit bizarre.", "Wake up, choom. On a une ville à brûler… ou à construire."]] },
  { k: "digital", w: (S) => (S.era === 6 ? 3 : 0), msgs: [
    [],
    ["Ma startup lève des fonds ! On fait des NFT de pigeons.", "Télétravail depuis la plage aménagée. La belle vie.", "Le data center fait chauffer tout le quartier, pratique en hiver."]] }
];

export function makePost(S, W, r = Math.random) {
  const modern = S.era >= 4 ? 1 : 0;
  // on calcule une pollution « vécue » une fois pour tous les messages
  let pol = 0, n = 0;
  for (const b of S.b) if (b.t === "house") { pol += W.pol[b.y * 44 + b.x] || 0; n++; }
  W.polHome = n ? pol / n : 0;
  const options = TOPICS.map((t) => [t, t.w(S, W)]).filter(([t, w]) => w > 0 && t.msgs[modern].length);
  if (!options.length) return null;
  let roll = r() * options.reduce((a, [, w]) => a + w, 0);
  let topic = options[0][0];
  for (const [t, w] of options) { if ((roll -= w) < 0) { topic = t; break; } }
  const text = fill(pick(topic.msgs[modern], r), { tax: S.tax, tourists: Math.round(W.tourists) });
  return { w: pick(AUTHORS[S.era], r), t: text, k: topic.k };
}
