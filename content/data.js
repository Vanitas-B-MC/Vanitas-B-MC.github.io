// content/data.js — TOUT le contenu du portfolio se modifie ici.
// Le fichier js/main.js lit ces données et construit la page.

export const portfolio = {
  name: "Mathieu",
  fullName: "Mathieu Contamin",

  github: "https://github.com/Vanitas-B-MC",
  githubHandle: "Vanitas-B-MC",
  email: "mathieu.contamin@ellabts.com",
  cv: "assets/CV-Mathieu-Contamin.pdf",

  hero: {
    tagline: "Développeur · Étudiant en BTS SIO option SLAM",
    description:
      "Développeur passionné par la création et le développement de projets numériques."
  },

  // Fiche affichée à côté de l'accueil
  profile: [
    { label: "Nom", value: "Mathieu Contamin" },
    { label: "Rôle", value: "Développeur" },
    { label: "Formation", value: "BTS SIO · option SLAM" },
    { label: "Niveau", value: "2e année" },
    { label: "Zone", value: "Auvergne-Rhône-Alpes" }
  ],

  about: {
    paragraphs: [
      "Je m'appelle Mathieu Contamin, j'ai 19 ans et je suis développeur en Auvergne-Rhône-Alpes. J'aime explorer de nouvelles idées, apprendre et concevoir des projets informatiques.",
      "Mon bac dans le domaine de la santé et du social m'a sensibilisé aux besoins concrets des utilisateurs, un atout pour concevoir des applications métiers adaptées.",
      "Ce portfolio présente mon parcours et mes réalisations."
    ],

    seeking: "",

    interests: ["Monster Hunter", "Terraria", "Cyberpunk 2077", "Factorio", "Satisfactory", "Project Zomboid", "Kenshi", "BTD6", "Balatro", "Risk of Rain 2", "Elden Ring", "Ultrakill", "Skyrim", "Palworld", "Garry's Mod", "Spore", "TABS", "Dead Cells", "Clair Obscur: Expedition 33"]
  },

  timeline: [
    {
      period: "Actuellement",
      title: "BTS SIO — option SLAM, 2e année",
      text: "Services Informatiques aux Organisations · Solutions Logicielles et Applications Métiers"
    },
    {
      period: "Avant",
      title: "Baccalauréat ST2S",
      text: "Sciences et Technologies de la Santé et du Social"
    }
  ],

  skills: ["C#", "HTML", "CSS", "JavaScript", "PHP", "SQL", "Python", "Kotlin", "Git / GitHub", "GitHub Desktop"],

  // ne pas oublier
  // category : "pro" (Projet professionnel : stage, entreprise) | "formation" (Projet de formation) | "perso" (Projet personnel)
  //            Un texte libre marche aussi, mais il ne profite pas des filtres ni des couleurs.
  // status : "completed" | "in-progress" (optionnel)
  // image  : chemin d'une capture dans assets/ (optionnel), ex : "assets/scrabble.webp"
  // tags   : technologies du projet (optionnel), ex : ["C#", "WinForms"]
  projects: [
    {
      name: "Scrabble 2J",
      description: "Un projet de jeu de Scrabble pour deux joueurs.",
      category: "formation",
      status: "completed",
      tags: ["C#"],
      image: "assets/scrabble.webp",
      github: "https://github.com/Vanitas-B-MC/PRJ_Scrabble2J"
    },
    {
      name: "MULTIBURO",
      description: "Projet réalisé dans le cadre de ma formation.",
      category: "formation",
      tags: ["PHP", "HTML5", "CSS3", "JavaScript"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/MULTIBURO"
    },
    {
      name: "La Gourmetise",
      description: "Application web et mobile pour le concours de la meilleure boulangerie : une API Symfony, un site en React, une appli Android en Kotlin et une base MySQL. Projet mené en méthode agile.",
      category: "formation",
      status: "in-progress",
      tags: ["Symfony", "PHP", "React", "Kotlin", "MySQL"],
      image: "assets/LogoGourmetise.webp",
      github: "https://github.com/Vanitas-B-MC/Gourmetise"
    },
    {
      name: "Kakera.",
      description: "Jeu de cartes à collectionner de personnages d'anime, façon Kyara : packs à thème, raretés selon la popularité sur AniList, garantie Mythique, collection numérotée, albums et profil. Données de l'API GraphQL d'AniList (une requête par ouverture, même pour 10 packs).",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "GraphQL", "API AniList", "Web Audio", "HTML5", "CSS3"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/Kakera",
      site: "https://vanitas-b-mc.github.io/Kakera/"
    },
    {
      name: "Atelier de builds",
      description: "Planificateur de builds pour Monster Hunter Wilds : arme, armures, talisman et joyaux, total des talents et bonus de set, calculateur de dégâts attaque par attaque (mode démon, munitions, fioles), recherche automatique de builds selon les talents voulus et partage par lien. Données de l'API wilds.mhdb.io, thème Wilds ou néon.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "API REST", "HTML5", "CSS3"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/Atelier-Wilds",
      site: "https://vanitas-b-mc.github.io/Atelier-Wilds/"
    },
    {
      name: "Guilde des Chasseurs",
      description: "Jeu de gestion idle : recrute des chasseurs (4 classes, 4 raretés), envoie-les traquer des monstres dans 10 zones et fais grandir ta guilde avec améliorations, renommée, héritages et succès. Progression hors ligne et sauvegarde locale exportable.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "HTML5", "CSS3", "LocalStorage"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/guilde-chasseurs",
      site: "https://vanitas-b-mc.github.io/guilde-chasseurs/"
    },
    {
      name: "Folio",
      description: "Générateur de portfolios : un éditeur avec aperçu en direct (ordinateur et mobile), deux thèmes au choix (Minimal élégant et Pastel kawaii) avec plusieurs palettes, et l'export d'un site prêt pour GitHub Pages en .zip, créé directement dans le navigateur sans bibliothèque.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "HTML5", "CSS3", "Générateur de sites"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/portfolio-creator",
      site: "https://vanitas-b-mc.github.io/portfolio-creator/"
    },
    {
      name: "PolyEazi",
      description: "Jeu de survie en 3D low poly dans le navigateur : vagues d'ennemis, boss toutes les 5 vagues, 12 améliorations à choisir entre les vagues et record à battre. Le rendu passe par un moteur 3D écrit à la main en WebGL (matrices, formes générées, éclairage, brouillard), sans aucune bibliothèque.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "WebGL", "GLSL", "3D", "HTML5", "CSS3"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/PolyEazi",
      site: "https://vanitas-b-mc.github.io/PolyEazi/"
    },
    {
      name: "BRUME",
      description: "Jeu d'horreur et d'exploration en 3D façon PlayStation 1 : échappe-toi d'une école abandonnée dans la brume, traqué par le Guetteur, une silhouette qui t'observe depuis les coins et se cache quand tu la regardes. Moteur WebGL fait main (240 lignes, textures affines, lampe torche), textures et sons générés par le code.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "WebGL", "GLSL", "Web Audio", "IA"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/brume",
      site: "https://vanitas-b-mc.github.io/brume/"
    },
    {
      name: "ABYSSE",
      description: "Jeu d'exploration sous-marine en 3D en monde ouvert : pilote un sous-marin dans un océan bioluminescent de 4 km, récolte des ressources dans 6 biomes, améliore ton engin et descends jusqu'au fond de la Grande Fosse. Au-delà du Grand Vide, la Zone morte abrite des Colosses translucides et un Titan de 2 km. Faune vivante (bancs de poissons, poissons-lanternes, pieuvre géante, léviathans), moteur WebGL fait main, monde et sons générés par le code.",
      category: "perso",
      status: "in-progress",
      tags: ["JavaScript", "WebGL", "GLSL", "Web Audio", "IA"],
      image: "",
      github: "https://github.com/Vanitas-B-MC/Abyss",
      site: "https://vanitas-b-mc.github.io/Abyss/"
    }
    // Modèle pour ton projet de stage (enlève les // et remplis) :
    // ,{
    //   name: "Nom du projet",
    //   description: "Ce que tu as fait pendant le stage, pour quelle entreprise, avec quelles technos.",
    //   category: "pro",
    //   status: "in-progress",
    //   tags: ["…"],
    //   image: "",
    //   github: "",
    //   site: ""   // lien « Voir le site » (facultatif)
    // }
  ]
};
