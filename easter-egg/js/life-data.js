// js/life-data.js — contenu du simulateur de vie « Néonville » : lieux, actions, boulots, personnages, événements.
// Pour ajouter du contenu, il suffit de compléter ces listes (life.js s'occupe des règles).
//   Une action : { id, label, group, time (minutes), cost (€), energy (énergie minimale), when(S) → true ou raison, do(S, A) }
//   A (outils) : A.need("mood", 5), A.skill("sport", 2), A.money(10), A.item("repas", -1), A.friend("lina", 3), A.say("texte"),
//                A.chance(0.3), A.check("charisme", 40) (jet de compétence), A.flag("clé").

export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const RENT = 140;   // loyer hebdomadaire, prélevé dans la nuit de dimanche à lundi

export const NEEDS = [
  { id: "energy", name: "Énergie", icon: "⚡" },
  { id: "food", name: "Satiété", icon: "🍙" },
  { id: "mood", name: "Humeur", icon: "♥" },
  { id: "hygiene", name: "Hygiène", icon: "✿" }
];
export const SKILLS = [
  { id: "etudes", name: "Études" },
  { id: "sport", name: "Sport" },
  { id: "charisme", name: "Charisme" },
  { id: "piratage", name: "Piratage" },
  { id: "cuisine", name: "Cuisine" },
  { id: "art", name: "Art" }
];

const wd = (S) => (S.day - 1) % 7;
const weekend = (S) => wd(S) >= 5;
const at = (S, a, b) => (a <= b ? S.min >= a * 60 && S.min < b * 60 : S.min >= a * 60 || S.min < b * 60);
const open = (a, b) => (S) => at(S, a, b) || `Ouvert de ${a} h à ${b % 24} h`;
const onceToday = (S, key, max = 1) => (S.done[`${key}:${S.day}`] || 0) < max;
const markToday = (S, key) => { S.done[`${key}:${S.day}`] = (S.done[`${key}:${S.day}`] || 0) + 1; };

/* ---------- Lieux ---------- */
// zone : sert à calculer la durée des trajets. bg : fond du personnage (fonds de avatar-art.js).

export const LOCATIONS = {
  chambre: {
    name: "Ton appartement", to: "chez toi", zone: 0, bg: "nuit",
    text: (S) => at(S, 22, 6) ? "Un petit studio sous les toits. Les néons de la ville clignotent derrière la fenêtre." : "Ton petit studio : un lit, un bureau, une plaque de cuisson et une penderie qui déborde.",
    actions: [
      { id: "dormir", group: "Repos", label: "Dormir jusqu'au matin", time: 0, sleep: true, noEvent: true,
        when: (S) => at(S, 20, 4) || S.needs.energy < 25 || "Pas encore l'heure (après 20 h)",
        do: (S, A) => {
          // Dort jusqu'à 7 h (ou 9 h le week-end).
          const wakeDay = S.min >= 12 * 60 ? (wd(S) + 1) % 7 : wd(S);
          const wake = (wakeDay >= 5 ? 9 : 7) * 60;
          let mins = (wake - S.min + 1440) % 1440 || 480;
          A.sleepFor(mins);
          A.need("mood", 6);
          A.say("Tu dors d'une traite. Bonjour !", "info");
        } },
      { id: "sieste", group: "Repos", label: "Faire une sieste (1 h)", time: 60, do: (S, A) => { A.need("energy", 12); A.need("mood", 2); } },
      { id: "douche", group: "Repos", label: "Prendre une douche", time: 15, do: (S, A) => { A.need("hygiene", 60); A.need("mood", 3); } },
      { id: "cuisiner", group: "Repas", label: "Cuisiner un bon plat", time: 40, when: (S) => S.inv.ingredients > 0 || "Plus d'ingrédients (supermarché)",
        do: (S, A) => { A.item("ingredients", -1); A.need("food", 45 + S.skills.cuisine / 3); A.need("mood", 4 + S.skills.cuisine / 10); A.skill("cuisine", 2.5); } },
      { id: "repas", group: "Repas", label: "Manger un plat tout prêt", time: 10, when: (S) => S.inv.repas > 0 || "Aucun plat (supermarché)",
        do: (S, A) => { A.item("repas", -1); A.need("food", 40); } },
      { id: "snack", group: "Repas", label: "Grignoter un snack", time: 5, when: (S) => S.inv.snack > 0 || "Plus de snacks",
        do: (S, A) => { A.item("snack", -1); A.need("food", 12); A.need("mood", 2); } },
      { id: "reviser", group: "Activités", label: "Réviser (1 h)", time: 60, energy: 10,
        do: (S, A) => { A.skill("etudes", 1.7); A.need("energy", -4); A.need("mood", -2); S.stats.studied++; } },
      { id: "dessiner", group: "Activités", label: "Dessiner / jouer de la guitare (1 h)", time: 60, energy: 8,
        do: (S, A) => { A.skill("art", 2.2); A.need("mood", 5); } },
      { id: "coder", group: "Activités", label: "S'entraîner au piratage (1 h)", time: 60, energy: 10,
        do: (S, A) => { A.skill("piratage", 2); A.need("energy", -3); } },
      { id: "jeux", group: "Activités", label: "Jouer aux jeux vidéo (1 h)", time: 60, do: (S, A) => { A.need("mood", 9); A.need("energy", -2); } },
      { id: "pompes", group: "Activités", label: "Faire des pompes (30 min)", time: 30, energy: 10, do: (S, A) => { A.skill("sport", 1.2); A.need("hygiene", -6); } }
    ]
  },
  rue: {
    name: "Avenue Néon", to: "sur l'avenue Néon", zone: 1, bg: "ville",
    text: (S) => at(S, 20, 6) ? "L'avenue s'illumine : écrans géants, odeur de nouilles sautées et trottinettes qui filent." : "La grande avenue relie tous les quartiers. Les écrans publicitaires vantent le dernier implant à la mode.",
    actions: [
      { id: "flaner", group: "Activités", label: "Flâner (30 min)", time: 30, do: (S, A) => { A.need("mood", 4); } },
      { id: "musicien", group: "Activités", label: "Jouer de la musique dans la rue (1 h)", time: 60, energy: 10, when: (S) => S.skills.art >= 10 || "Demande Art 10",
        do: (S, A) => { const g = Math.round(A.rand(2, 6) + S.skills.art / 6); A.money(g); A.skill("art", 1.2); A.say(`Les passants te donnent ${g} €.`, "money"); } },
      { id: "kebab", group: "Repas", label: "Manger des nouilles au stand (6 €)", time: 20, cost: 6, do: (S, A) => { A.need("food", 40); A.need("mood", 3); } }
    ]
  },
  lycee: {
    name: "Lycée Néon", to: "au lycée", zone: 2, bg: "ciel",
    text: (S) => weekend(S) ? "Le lycée est fermé le week-end. Seule la cour reste ouverte." : at(S, 8, 17) ? "Couloirs pleins, sonneries, odeur de craie et de café de la salle des profs." : "Le lycée est désert à cette heure.",
    actions: [
      { id: "cours", group: "École", label: "Assister au cours (1 h)", time: 60, energy: 8,
        when: (S) => (!weekend(S) && at(S, 8, 16) && !at(S, 12, 13)) || "Cours en semaine de 8 h à 16 h (pause de midi)",
        do: (S, A) => { A.skill("etudes", 1.7 + S.needs.mood / 120); A.need("energy", -5); A.need("mood", -1); markToday(S, "cours"); S.stats.studied++; } },
      { id: "cantine", group: "Repas", label: "Déjeuner à la cantine (3 €)", time: 40, cost: 3,
        when: (S) => (!weekend(S) && at(S, 12, 14) && onceToday(S, "cantine")) || "En semaine de 12 h à 14 h",
        do: (S, A) => { markToday(S, "cantine"); A.need("food", 45); A.need("mood", 2); } },
      { id: "biblio", group: "École", label: "Étudier à la bibliothèque (1 h)", time: 60, energy: 8, when: (S) => (!weekend(S) && at(S, 8, 18)) || "En semaine de 8 h à 18 h",
        do: (S, A) => { A.skill("etudes", 2.1); A.need("energy", -3); S.stats.studied++; } },
      { id: "club-sport", group: "Clubs", label: "Club de sport (1 h 30)", time: 90, energy: 15, when: (S) => (!weekend(S) && at(S, 16, 18)) || "En semaine de 16 h à 18 h",
        do: (S, A) => { A.skill("sport", 3.4); A.need("hygiene", -20); A.need("mood", 4); A.need("energy", -8); } },
      { id: "club-art", group: "Clubs", label: "Club d'art (1 h 30)", time: 90, when: (S) => (!weekend(S) && at(S, 16, 18)) || "En semaine de 16 h à 18 h",
        do: (S, A) => { A.skill("art", 3.4); A.need("mood", 6); } },
      { id: "club-info", group: "Clubs", label: "Club informatique (1 h 30)", time: 90, when: (S) => (!weekend(S) && at(S, 16, 18)) || "En semaine de 16 h à 18 h",
        do: (S, A) => { A.skill("piratage", 3); A.skill("etudes", 0.8); } },
      { id: "examen", group: "École", label: "Passer l'examen de la semaine", time: 60, energy: 10,
        when: (S) => (wd(S) === 4 && at(S, 13, 16) && !S.school.examDone) || "Le vendredi de 13 h à 16 h",
        do: (S, A) => {
          S.school.examDone = true;
          const score = Math.round(Math.max(0, Math.min(20, 4 + S.skills.etudes / 6 + A.rand(-2.5, 2.5) + (S.flags.roux ? 1.5 : 0) - Math.max(0, S.school.absences - 1) * 0.6)));
          S.school.grades.push(score); S.school.absences = 0;
          const bourse = score >= 16 ? 60 : score >= 12 ? 35 : score >= 10 ? 15 : 0;
          if (bourse) A.money(bourse);
          A.need("mood", score >= 10 ? 8 : -10);
          A.say(`Examen : ${score}/20.${bourse ? ` Ta bourse d'excellence te verse ${bourse} €.` : " Pas de bourse cette semaine…"}`, score >= 10 ? "good" : "bad");
        } }
    ]
  },
  cafe: {
    name: "Café Kawa", to: "au café Kawa", zone: 1, bg: "arcade",
    text: () => "Un café cosy plein de plantes et de lampes dépareillées. Ça sent le chocolat chaud et les pâtisseries.",
    actions: [
      { id: "cafe-boire", group: "Repas", label: "Boire un café", time: 15, cost: (S) => (S.flags.kenji ? 2 : 4), when: open(7, 20),
        do: (S, A) => { A.need("energy", 14); A.need("mood", 3); } },
      { id: "cafe-manger", group: "Repas", label: "Manger un sandwich", time: 25, cost: (S) => (S.flags.kenji ? 5 : 8), when: open(7, 20),
        do: (S, A) => { A.need("food", 42); A.need("mood", 3); } },
      { id: "cafe-devoirs", group: "Activités", label: "Faire ses devoirs au calme (1 h)", time: 60, cost: 4, energy: 8, when: open(7, 20),
        do: (S, A) => { A.skill("etudes", 2.4); A.need("mood", 1); A.need("energy", 4); } }
    ]
  },
  centre: {
    name: "Centre commercial Lumen", to: "au centre commercial", zone: 2, bg: "synthwave",
    text: () => "Trois étages de boutiques, une fontaine holographique et une salle d'arcade qui clignote au dernier étage.",
    actions: [
      { id: "boutique", group: "Boutiques", label: "Boutique de vêtements Lumen", time: 0, shop: true, noEvent: true, when: open(10, 20), do: () => {} },
      { id: "course-ing", group: "Supermarché", label: "Acheter des ingrédients (6 €)", time: 10, cost: 6, when: open(8, 22), do: (S, A) => { A.item("ingredients", 1); } },
      { id: "course-repas", group: "Supermarché", label: "Acheter un plat tout prêt (5 €)", time: 10, cost: 5, when: open(8, 22), do: (S, A) => { A.item("repas", 1); } },
      { id: "course-snack", group: "Supermarché", label: "Acheter des snacks (2 €)", time: 5, cost: 2, when: open(8, 22), do: (S, A) => { A.item("snack", 2); } },
      { id: "arcade", group: "Loisirs", label: "Salle d'arcade (1 h, 5 €)", time: 60, cost: 5, when: open(10, 23),
        do: (S, A) => { A.need("mood", 12); A.skill("piratage", 0.4); if (A.chance(0.12)) { A.money(15); A.say("Tu bats le record de la borne et gagnes 15 € de bons !", "money"); } } },
      { id: "cinema", group: "Loisirs", label: "Aller au cinéma (2 h, 9 €)", time: 120, cost: 9, when: open(13, 23), do: (S, A) => { A.need("mood", 18); } }
    ]
  },
  parc: {
    name: "Parc des Lucioles", to: "au parc", zone: 1, bg: "sakura",
    text: (S) => at(S, 21, 6) ? "Le parc est sombre ; les lucioles artificielles éclairent faiblement les allées." : "Pelouses, étang aux canards, joggeurs et un kiosque où joue parfois un groupe.",
    actions: [
      { id: "courir", group: "Activités", label: "Courir (1 h)", time: 60, energy: 15, do: (S, A) => { A.skill("sport", 3); A.need("hygiene", -18); A.need("mood", 5); A.need("energy", -6); } },
      { id: "detente", group: "Activités", label: "Se détendre sur l'herbe (30 min)", time: 30, do: (S, A) => { A.need("mood", 8); A.need("energy", 3); } },
      { id: "canards", group: "Activités", label: "Nourrir les canards (1 snack)", time: 15, when: (S) => S.inv.snack > 0 || "Il te faut un snack",
        do: (S, A) => { A.item("snack", -1); A.need("mood", 7); } },
      { id: "dessin-parc", group: "Activités", label: "Dessiner le paysage (1 h)", time: 60, when: (S) => !at(S, 21, 6) || "Trop sombre",
        do: (S, A) => { A.skill("art", 2.8); A.need("mood", 6); } }
    ]
  },
  gym: {
    name: "Salle Pulse", to: "à la salle de sport", zone: 2, bg: "matrix",
    text: () => "Machines, tapis, musique à fond et une coach qui encourage tout le monde.",
    actions: [
      { id: "muscu", group: "Activités", label: "S'entraîner (1 h)", time: 60, energy: 15, cost: (S) => (S.flags.maya ? 0 : 5), when: open(6, 22),
        do: (S, A) => { A.skill("sport", 4); A.need("hygiene", -22); A.need("energy", -8); A.need("mood", 4); } },
      { id: "douche-gym", group: "Repos", label: "Prendre une douche", time: 15, when: open(6, 22), do: (S, A) => { A.need("hygiene", 55); } },
      { id: "smoothie", group: "Repas", label: "Smoothie protéiné (5 €)", time: 10, cost: 5, when: open(6, 22), do: (S, A) => { A.need("food", 20); A.need("energy", 8); } }
    ]
  },
  plage: {
    name: "Plage du Port", to: "à la plage", zone: 4, bg: "ciel",
    text: () => "Sable blanc, vagues tranquilles et la silhouette des tours de Néonville au loin.",
    actions: [
      { id: "baignade", group: "Activités", label: "Se baigner (1 h)", time: 60, energy: 10, when: open(8, 20), do: (S, A) => { A.skill("sport", 2.2); A.need("mood", 12); A.need("hygiene", 10); } },
      { id: "bronzer", group: "Activités", label: "Lézarder au soleil (1 h)", time: 60, when: open(9, 19), do: (S, A) => { A.need("mood", 10); A.need("energy", 5); } },
      { id: "coquillages", group: "Activités", label: "Chercher des coquillages (30 min)", time: 30,
        do: (S, A) => { A.need("mood", 4); if (A.chance(0.15)) { A.money(12); A.say("Tu trouves un vieux bracelet que tu revends 12 € à un brocanteur.", "money"); } } },
      { id: "glace", group: "Repas", label: "Manger une glace (3 €)", time: 10, cost: 3, when: open(10, 20), do: (S, A) => { A.need("food", 10); A.need("mood", 6); } }
    ]
  },
  quartier: {
    name: "Quartier des Lanternes", to: "au quartier des Lanternes", zone: 3, bg: "ville",
    text: (S) => at(S, 19, 3) ? "Ruelles étroites, lanternes rouges, enseignes holographiques et bars à jus bondés." : "Le quartier dort le jour : rideaux baissés, chats sur les toits.",
    actions: [
      { id: "bar-jus", group: "Loisirs", label: "Bar à jus (5 €)", time: 30, cost: 5, when: open(17, 2), do: (S, A) => { A.need("mood", 8); A.need("food", 10); A.skill("charisme", 0.6); } },
      { id: "karaoke", group: "Loisirs", label: "Karaoké (1 h, 6 €)", time: 60, cost: 6, when: open(19, 2), do: (S, A) => { A.need("mood", 14); A.skill("charisme", 1.6); A.skill("art", 0.8); } },
      { id: "brocante", group: "Loisirs", label: "Fouiller la brocante électronique (30 min)", time: 30, when: open(10, 22),
        do: (S, A) => { A.skill("piratage", 1); if (A.chance(0.2)) { A.money(20); A.say("Tu répares une vieille console et la revends 20 €.", "money"); } } }
    ]
  }
};

/* ---------- Boulots ---------- */
// req : compétences demandées ; pay : € de l'heure (augmente avec la compétence) ; tips : pourboires possibles (× style).

export const JOBS = {
  cafe: { name: "Serveur·se au café Kawa", loc: "cafe", hours: [8, 20], pay: 8, tips: 3, skill: "charisme", req: {}, outfit: "top:uniforme", hello: "Kenji te montre la machine à café." },
  livreur: { name: "Livreur·se à vélo", loc: "rue", hours: [10, 23], pay: 9, tips: 2, skill: "sport", req: { sport: 10 }, outfit: "head:casquette", hello: "Voici ton sac isotherme et ton vélo." },
  boutique: { name: "Vendeur·se chez Lumen", loc: "centre", hours: [10, 20], pay: 11, tips: 0, skill: "charisme", req: { charisme: 18 }, hello: "Badge, sourire, et c'est parti." },
  coach: { name: "Assistant·e coach", loc: "gym", hours: [7, 21], pay: 13, tips: 0, skill: "sport", req: { sport: 35 }, outfit: "top:sweat", hello: "Maya te confie le cours du soir." },
  tuteur: { name: "Tuteur·rice au lycée", loc: "lycee", hours: [16, 19], pay: 14, tips: 0, skill: "etudes", req: { etudes: 40 }, hello: "Mme Roux te présente tes premiers élèves." },
  netrunner: { name: "Netrunner freelance", loc: "quartier", hours: [19, 3], pay: 22, tips: 6, skill: "piratage", req: { piratage: 30 }, hello: "Victor te passe un deck reconditionné. « Pas de bêtises. »" }
};

/* ---------- Personnages ---------- */
// where(S) : présent ou non ; milestones : paliers d'amitié avec une petite récompense.

export const NPCS = {
  lina: {
    hint: "Au lycée en semaine, au parc le week-end après-midi.",
    name: "Lina", who: "une élève aux écouteurs violets", where: (S) => (S.loc === "lycee" && !weekend(S) && at(S, 8, 17)) || (S.loc === "parc" && weekend(S) && at(S, 14, 19)),
    intro: "Salut ! T'es nouveau·elle ? Moi c'est Lina. Je te préviens, les cours de Roux, c'est du sport.",
    talk: ["T'as vu le dernier épisode de Neon Hearts ?", "Je bloque sur les maths, tu me sauves ?", "On devrait monter un groupe de musique, sérieux.", "Le distributeur de la cafèt' m'a encore volé une pièce."],
    hangout: "Vous refaites le monde en mangeant des bonbons acidulés.",
    milestones: [
      { at: 25, text: "« On révise ensemble ce soir ? » Vous bossez deux heures et tu comprends enfin le chapitre.", reward: (A) => A.skill("etudes", 4) },
      { at: 55, text: "« Tiens, je t'ai fait une playlist. » Ton humeur remonte en flèche.", reward: (A) => A.need("mood", 25) },
      { at: 80, text: "« T'es ma meilleure amie, tu le sais ça ? » Elle t'offre un porte-clés en forme de chat.", reward: (A) => A.need("mood", 30) }
    ]
  },
  kenji: {
    hint: "Au café Kawa, de 7 h à 20 h.",
    name: "Kenji", who: "le barista tatoué", where: (S) => S.loc === "cafe" && at(S, 7, 20),
    intro: "Bienvenue au Kawa ! Premier café ? Je te fais mon mélange maison.",
    talk: ["Le secret, c'est de chauffer le lait à 65 degrés. Pas un de plus.", "Un client m'a demandé un latte au wasabi. J'ai refusé.", "Si tu cherches un job, on manque toujours de monde le week-end."],
    hangout: "Il t'apprend à faire un cœur dans la mousse de lait.",
    milestones: [
      { at: 30, text: "« Pour toi, ce sera le tarif copain. » Les cafés et sandwichs du Kawa te coûtent moins cher.", reward: (A) => A.flag("kenji") },
      { at: 60, text: "Il te confie sa recette de cookies. Tu progresses en cuisine.", reward: (A) => A.skill("cuisine", 8) }
    ]
  },
  maya: {
    hint: "À la salle Pulse le matin, au parc à l'aube.",
    name: "Maya", who: "la coach au sifflet", where: (S) => (S.loc === "gym" && at(S, 7, 13)) || (S.loc === "parc" && at(S, 6, 9)),
    intro: "Toi, tu as besoin de bouger. Allez, dix squats, et on discute après !",
    talk: ["L'échauffement, c'est pas optionnel !", "Bois de l'eau. Plus que ça.", "Le corps suit, c'est la tête qui lâche en premier."],
    hangout: "Vous courez ensemble autour de l'étang. Elle ne transpire même pas.",
    milestones: [
      { at: 30, text: "« Je t'offre l'abonnement, t'es motivé·e. » L'entraînement à la salle Pulse devient gratuit.", reward: (A) => A.flag("maya") },
      { at: 60, text: "Elle te prépare un programme sur mesure.", reward: (A) => A.skill("sport", 8) }
    ]
  },
  victor: {
    hint: "Au quartier des Lanternes, la nuit.",
    name: "Victor", who: "un netrunner à capuche", where: (S) => S.loc === "quartier" && at(S, 20, 3),
    intro: "… T'as l'air de quelqu'un qui pose trop de questions. Ça me plaît.",
    talk: ["Ne clique jamais sur un lien qui promet des eddies gratuits.", "Le réseau de la ville a plus de trous qu'une passoire.", "La glace noire, c'est pas une légende."],
    hangout: "Il te montre comment contourner un pare-feu d'entraînement.",
    milestones: [
      { at: 20, text: "Il t'apprend les bases sur un vieux deck.", reward: (A) => A.skill("piratage", 8) },
      { at: 50, text: "« Tu tiens la route. » Il te recommande auprès de ses clients.", reward: (A) => A.skill("piratage", 6) }
    ]
  },
  roux: {
    hint: "Au lycée en semaine.",
    name: "Mme Roux", who: "la professeure principale", where: (S) => S.loc === "lycee" && !weekend(S) && at(S, 8, 18),
    intro: "Ah, la nouvelle recrue. J'attends beaucoup de toi, ne me déçois pas.",
    talk: ["La rigueur, c'est 90 % du travail.", "Tu as lu le chapitre 4 ? Non ? C'est bien ce que je pensais.", "Le tutorat après les cours rapporte un peu, si tu as le niveau."],
    hangout: "Elle te prête un livre de sa bibliothèque personnelle.",
    milestones: [
      { at: 30, text: "« Tu progresses. » Elle te donne des fiches de révision : +1,5 point aux examens.", reward: (A) => A.flag("roux") },
      { at: 60, text: "Elle t'écrit une lettre de recommandation élogieuse.", reward: (A) => A.need("mood", 20) }
    ]
  },
  zoe: {
    hint: "À la plage l'après-midi, parfois au parc.",
    name: "Zoé", who: "une artiste aux mains pleines de peinture", where: (S) => (S.loc === "plage" && at(S, 12, 18)) || (S.loc === "parc" && wd(S) % 2 === 0 && at(S, 10, 16)),
    intro: "Oh, ne bouge pas, la lumière est parfaite sur ton visage ! … Pardon. Salut, moi c'est Zoé.",
    talk: ["Les nuages de Néonville sont légèrement roses. À cause des néons.", "Je peins les gens qui me sourient. Tu veux poser ?", "L'art, c'est regarder longtemps."],
    hangout: "Vous dessinez côte à côte jusqu'au coucher du soleil.",
    milestones: [
      { at: 30, text: "Elle t'apprend à mélanger les couleurs.", reward: (A) => A.skill("art", 8) },
      { at: 60, text: "Elle expose ton portrait dans une galerie du quartier. Tu en es tout·e fier·e.", reward: (A) => { A.need("mood", 25); A.money(30); } }
    ]
  }
};

/* ---------- Événements aléatoires ---------- */
// loc : lieu(x) où il peut arriver (absent = partout) ; when(S) : condition ; once : une seule fois par partie.
// choices : [{ label, when?, do(S, A) → texte du journal }]

export const EVENTS = [
  { id: "piece", text: "Quelque chose brille sur le trottoir…", choices: [
    { label: "Ramasser", do: (S, A) => { const g = Math.round(A.rand(2, 10)); A.money(g); return `Un billet de ${g} € ! Ta journée s'améliore.`; } },
    { label: "Laisser", do: (S, A) => { A.need("mood", 1); return "Tu continues ton chemin, l'âme en paix."; } }] },
  { id: "pluie", text: "Une averse soudaine s'abat sur la ville.", when: (S) => S.loc !== "chambre", choices: [
    { label: "Courir se mettre à l'abri", do: (S, A) => { A.need("energy", -4); return "Tu arrives essoufflé·e mais presque sec·che."; } },
    { label: "Danser sous la pluie", do: (S, A) => { A.need("mood", 8); A.need("hygiene", -10); return "Trempé·e, mais tellement heureux·se."; } }] },
  { id: "chat", text: "Un chaton miaule sous une voiture et te regarde avec de grands yeux.", loc: ["rue", "quartier", "parc"], choices: [
    { label: "Lui donner un snack", when: (S) => S.inv.snack > 0, do: (S, A) => { A.item("snack", -1); A.need("mood", 10); A.flag("chat"); return "Il ronronne et te suit un moment. Adorable."; } },
    { label: "Le caresser", do: (S, A) => { A.need("mood", 5); return "Il se frotte contre ta main avant de filer."; } }] },
  { id: "pickpocket", text: "Quelqu'un te bouscule dans la foule… et ta poche te paraît plus légère.", loc: ["rue", "centre", "quartier"], when: (S) => S.money >= 10, choices: [
    { label: "Le poursuivre", do: (S, A) => { if (A.check("sport", 45)) { A.skill("sport", 1); return "Tu le rattrapes et récupères ton argent. Bien joué !"; } const l = Math.min(S.money, Math.round(A.rand(5, 15))); A.money(-l); return `Il est trop rapide. Tu perds ${l} €.`; } },
    { label: "Le raisonner", do: (S, A) => { if (A.check("charisme", 45)) { A.skill("charisme", 1); return "Il te rend ton portefeuille, gêné, et s'excuse."; } const l = Math.min(S.money, Math.round(A.rand(5, 15))); A.money(-l); return `Il éclate de rire et disparaît. ${l} € en moins.`; } }] },
  { id: "flyer", text: "On te tend un flyer pour une soirée karaoké au quartier des Lanternes.", loc: ["rue", "lycee"], choices: [
    { label: "Le garder", do: (S, A) => { A.need("mood", 2); return "Peut-être ce soir ?"; } }] },
  { id: "devoir-surprise", text: "Interrogation surprise !", loc: "lycee", when: (S) => wd(S) < 5 && at(S, 8, 16), choices: [
    { label: "Faire de son mieux", do: (S, A) => { if (A.check("etudes", 40)) { A.need("mood", 6); return "Facile ! Tu termines en avance."; } A.need("mood", -6); return "Aïe… il va falloir réviser."; } }] },
  { id: "lina-dejeuner", text: "Lina te fait signe de venir t'asseoir à sa table.", loc: "lycee", when: (S) => wd(S) < 5 && at(S, 11, 14), choices: [
    { label: "La rejoindre", do: (S, A) => { A.friend("lina", 5); A.need("mood", 5); return "Vous parlez de tout et de rien. Le temps file."; } },
    { label: "Décliner poliment", do: () => "Tu as d'autres choses à faire." }] },
  { id: "client-genereux", text: "Un client en costume te glisse un gros pourboire.", loc: ["cafe", "centre"], when: (S) => S.jobs.length > 0, choices: [
    { label: "Le remercier", do: (S, A) => { const g = Math.round(5 + A.style / 10); A.money(g); return `+${g} € ! « Joli style », dit-il.`; } }] },
  { id: "panne-courant", text: "Coupure de courant dans tout l'immeuble !", loc: "chambre", when: (S) => at(S, 18, 23), choices: [
    { label: "Allumer des bougies et dessiner", do: (S, A) => { A.skill("art", 2); A.need("mood", 4); return "Une soirée étrangement paisible."; } },
    { label: "Dormir plus tôt", do: (S, A) => { A.need("energy", 10); return "Tu te couches en avance. Pas plus mal."; } }] },
  { id: "voisine", text: "Ta voisine, Mme Lefèvre, frappe : elle a besoin d'aide pour porter ses courses.", loc: "chambre", when: (S) => at(S, 9, 20), choices: [
    { label: "L'aider (30 min)", do: (S, A) => { A.need("energy", -5); A.item("repas", 1); A.need("mood", 6); return "Pour te remercier, elle te donne un plat maison."; } },
    { label: "Faire semblant de ne pas être là", do: (S, A) => { A.need("mood", -3); return "Un peu de culpabilité…"; } }] },
  { id: "concert-parc", text: "Un groupe joue dans le kiosque du parc.", loc: "parc", when: (S) => at(S, 15, 21), choices: [
    { label: "Écouter", do: (S, A) => { A.need("mood", 10); return "La musique te met de bonne humeur."; } },
    { label: "Proposer de jouer avec eux", when: (S) => S.skills.art >= 20, do: (S, A) => { A.skill("art", 2); A.skill("charisme", 2); A.money(10); return "Ils adorent ! On te donne 10 € du chapeau."; } }] },
  { id: "dauphin", text: "Des dauphins sautent au large !", loc: "plage", once: true, choices: [
    { label: "Les regarder", do: (S, A) => { A.need("mood", 20); return "Un moment magique que tu n'oublieras pas."; } }] },
  { id: "hack-defi", text: "Un message s'affiche sur ton téléphone : « Résous ce puzzle et gagne 25 €. »", when: (S) => S.skills.piratage >= 15, choices: [
    { label: "Relever le défi", do: (S, A) => { if (A.check("piratage", 50)) { A.money(25); A.skill("piratage", 2); return "Puzzle cassé en 4 minutes. 25 € virés !"; } A.need("mood", -4); return "Le puzzle te résiste. Frustrant."; } },
    { label: "Ignorer (c'est louche)", do: (S, A) => { A.skill("piratage", 0.5); return "Sage décision. C'était probablement une arnaque."; } }] },
  { id: "rhume", text: "Tu te sens patraque… un petit rhume.", when: (S) => S.needs.energy < 30, choices: [
    { label: "Se reposer", do: (S, A) => { A.need("energy", -8); A.need("mood", -4); return "Mouchoirs et tisane. Ça ira mieux demain."; } }] },
  { id: "promo", text: "Promotion éclair au supermarché : deux ingrédients pour le prix d'un !", loc: "centre", choices: [
    { label: "En profiter (6 €)", when: (S) => S.money >= 6, do: (S, A) => { A.money(-6); A.item("ingredients", 2); return "Le frigo se remplit."; } },
    { label: "Passer son chemin", do: () => "Pas besoin aujourd'hui." }] },
  { id: "selfie", text: "Une influenceuse te demande de poser pour une photo « look du jour ».", loc: ["rue", "centre", "plage"], when: () => true, choices: [
    { label: "Prendre la pose", do: (S, A) => { if (A.style >= 40) { A.skill("charisme", 3); A.need("mood", 10); return "La photo cartonne ! Ton style fait des émules."; } A.need("mood", 2); return "Elle trouve ton look « sympa ». Mouais."; } }] },
  { id: "velo", text: "Ton pneu crève en pleine livraison.", loc: "rue", when: (S) => S.jobs.includes("livreur"), choices: [
    { label: "Réparer (5 €)", when: (S) => S.money >= 5, do: (S, A) => { A.money(-5); return "Réparé en dix minutes."; } },
    { label: "Finir à pied", do: (S, A) => { A.need("energy", -10); A.skill("sport", 1.5); return "Tes mollets s'en souviendront."; } }] },
  { id: "glace-noire", text: "Pendant une mission, une glace noire t'attaque !", loc: "quartier", when: (S) => S.jobs.includes("netrunner") && at(S, 19, 3), choices: [
    { label: "Se déconnecter vite", do: (S, A) => { A.need("energy", -10); return "Déconnexion d'urgence. Mal de tête garanti."; } },
    { label: "Contre-attaquer", do: (S, A) => { if (A.check("piratage", 70)) { A.money(40); A.skill("piratage", 3); return "Tu la contournes et récupères une prime de 40 € !"; } A.need("energy", -18); A.need("mood", -8); return "Elle te met KO pour la soirée."; } }] },
  { id: "anniv", text: "C'est l'anniversaire de Lina ! Elle a invité toute la classe au parc.", once: true, when: (S) => S.npcs.lina.f >= 20 && wd(S) === 5, choices: [
    { label: "Y aller avec un cadeau (10 €)", when: (S) => S.money >= 10, do: (S, A) => { A.money(-10); A.friend("lina", 12); A.need("mood", 15); return "Elle est ravie de ton cadeau. Super après-midi."; } },
    { label: "Y aller les mains vides", do: (S, A) => { A.friend("lina", 4); A.need("mood", 8); return "Tu t'amuses quand même beaucoup."; } }] }
];
