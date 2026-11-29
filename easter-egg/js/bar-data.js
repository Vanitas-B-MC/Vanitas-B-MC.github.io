// js/bar-data.js — « Le Dernier Verre » : ingrédients, cocktails, clients et histoire (données seulement).
//
// Une commande (order) décrit ce qui convient au client :
//   drink : id d'un cocktail précis · flavor : saveur voulue · type : catégorie voulue · noAlc : sans alcool
//   strong : alcool optionnel poussé à 5 doses ou plus · big : grand format · priciest : le plus cher de la carte
//   any : n'importe quel cocktail réussi · fav : cocktail préféré du client (bonus de lien s'il est servi)
// Dans les dialogues, un texte entre *étoiles* est une description (pas une réplique).

export const INGREDIENTS = [
  { id: "neo", name: "Néonine", color: "#ff5fae", text: "sirop rose, très sucré" },
  { id: "fer", name: "Ferrox", color: "#ff9a3c", text: "extrait orange, amer et épicé" },
  { id: "del", name: "Delta", color: "#4fa8ff", text: "gel bleu, acide" },
  { id: "flu", name: "Flux", color: "#5dffb0", text: "concentré vert, pétillant" },
  { id: "vol", name: "Volt", color: "#b77dff", text: "l'alcool : chaque dose rend le verre plus fort" }
];
export const ING_IDS = INGREDIENTS.map((x) => x.id);
export const MAX_UNITS = 20;

export const FLAVORS = ["sucré", "amer", "acide", "épicé", "pétillant"];
export const TYPES = ["doux", "classique", "fort", "raffiné", "branché", "rugueux"];

// r : doses [neo, fer, del, flu, vol] · opt : Volt facultatif (n'importe quelle quantité) · shake : secoué (sinon remué)
const D = (id, name, r, { opt = false, ice = false, aged = false, shake = false }, flavor, types, price, text) => ({
  id, name, recipe: Object.fromEntries(ING_IDS.map((k, i) => [k, r[i]])), opt, ice, aged, shake, flavor, types, price, text,
  noAlc: !opt && r[4] === 0
});

export const DRINKS = [
  D("sunrise", "Néon Sunrise", [3, 1, 2, 0, 0], { opt: true, ice: true }, "sucré", ["doux", "branché"], 140, "Un dégradé rose et bleu qui rappelle l'aube sur la baie. Le Volt est au choix du client."),
  D("chrome", "Chrome Kiss", [1, 2, 2, 2, 2], { ice: true, shake: true }, "amer", ["classique"], 180, "Le classique des mercenaires de Watson : froid, net, légèrement métallique."),
  D("byte", "Byte Breaker", [0, 3, 1, 1, 5], {}, "épicé", ["fort", "rugueux"], 200, "Brûle la gorge, réveille les implants. Pas pour les débutants."),
  D("lune", "Lune de Silicium", [1, 0, 4, 1, 2], { aged: true }, "acide", ["raffiné"], 220, "Vieilli en fût de céramique. Les ripperdocs l'adorent."),
  D("pluie", "Pluie Acide", [0, 1, 3, 4, 1], { ice: true, shake: true }, "pétillant", ["branché"], 160, "Ça pique, ça mousse, ça brille sous les néons."),
  D("ghost", "Ghost Protocol", [2, 2, 0, 2, 3], { aged: true, shake: true }, "amer", ["raffiné", "fort"], 260, "Le verre des netrunners qui ne veulent pas laisser de trace."),
  D("cendre", "Cendre de Corpo", [0, 4, 1, 0, 4], { aged: true }, "amer", ["rugueux", "fort"], 230, "Fumé, sombre, aussi dur qu'un contrat corporatiste."),
  D("lumiere", "Petite Lumière", [4, 0, 1, 2, 0], { ice: true }, "sucré", ["doux"], 90, "Sans alcool, sucré et pétillant. Pour les longues nuits."),
  D("overdrive", "Overdrive", [1, 4, 0, 2, 3], { ice: true, shake: true }, "épicé", ["fort"], 210, "Comme mettre un turbo dans son système nerveux."),
  D("graisse", "Graisse de Mécano", [0, 3, 2, 1, 0], { opt: true }, "amer", ["rugueux", "classique"], 120, "Ça a la couleur de l'huile moteur. Le goût aussi, un peu. Volt au choix."),
  D("minuit", "Bleu Minuit", [2, 0, 3, 0, 2], { ice: true, aged: true }, "acide", ["classique", "raffiné"], 190, "Une recette d'avant l'Effondrement, servie sur glace."),
  D("memoire", "Mémoire Vive", [2, 1, 1, 3, 0], { opt: true, shake: true }, "pétillant", ["classique"], 150, "Rafraîchissant. On dit qu'il fait remonter les souvenirs. Volt au choix."),
  D("sake", "Saké de Synthèse", [1, 0, 0, 0, 4], { aged: true }, "sucré", ["raffiné"], 170, "Imitation parfaite d'un saké de riz. Personne n'a vu de riz depuis vingt ans."),
  D("dernier", "Le Dernier Verre", [2, 2, 2, 2, 2], { ice: true, aged: true, shake: true }, "épicé", ["raffiné", "fort"], 400, "La signature de la maison. Un peu de tout, beaucoup de caractère."),
  D("jus", "Coup de Jus", [0, 2, 0, 5, 1], { ice: true, shake: true }, "pétillant", ["rugueux"], 130, "Électrique. Littéralement : le Flux crépite sur la langue."),
  D("lait", "Lait de Robot", [2, 0, 0, 1, 0], {}, "sucré", ["doux"], 60, "Blanc, tiède et sucré. Étrangement réconfortant."),
  D("glitch", "Glitch Pop", [3, 0, 1, 3, 1], { ice: true, shake: true }, "pétillant", ["branché", "doux"], 150, "Change de couleur quand on le remue. Parfait pour les streams."),
  D("fumee", "Fumée Rose", [4, 1, 0, 0, 3], { aged: true }, "sucré", ["branché", "fort"], 200, "Doux à l'attaque, traître à la fin."),
  D("requiem", "Requiem", [0, 3, 3, 0, 4], { aged: true, shake: true }, "amer", ["raffiné", "fort"], 280, "On le boit en silence, en pensant à ceux qui ne sont plus là."),
  D("cafe", "Café Noir Néon", [0, 5, 0, 1, 0], {}, "amer", ["classique"], 80, "Pas d'alcool, juste assez de Ferrox pour tenir jusqu'à l'aube."),
  D("sable", "Tempête de Sable", [1, 3, 2, 0, 2], { ice: true, shake: true }, "épicé", ["classique"], 160, "Le cocktail des nomades des Badlands."),
  D("pluie2", "Eau de Pluie", [0, 0, 1, 1, 0], { ice: true }, "acide", ["doux"], 40, "Presque rien. Pour ceux qui veulent juste une raison de rester.")
];
export const drinkById = (id) => DRINKS.find((x) => x.id === id);

/* =====================================================================
   Habitués (portrait dessiné dans bar-art.js à partir de `look`)
===================================================================== */

export const CHARACTERS = {
  nyx: {
    name: "Nyx", role: "netrunneuse", color: "#b77dff", fav: "sunrise", likes: { flavor: "sucré", type: "doux" },
    look: { skin: "#e8c3a8", hair: "#7b4dff", hairStyle: "bob", eyes: "#00f0ff", coat: "#1b1630", accent: "#00f0ff", visor: true }
  },
  brick: {
    name: "Brick", role: "mercenaire", color: "#ff9a3c", fav: "byte", likes: { type: "fort" },
    look: { skin: "#9a6a4f", hair: "#2a2a2a", hairStyle: "shaved", eyes: "#ffb347", coat: "#3a2e24", accent: "#c0c6d0", scar: true, chromeArm: true, big: true }
  },
  sato: {
    name: "Dre Sato", role: "ripperdoc", color: "#5dffb0", fav: "lune", likes: { type: "raffiné" },
    look: { skin: "#f0d2b8", hair: "#c9c9d6", hairStyle: "bun", eyes: "#3a3a4a", coat: "#e9edf2", accent: "#5dffb0", monocle: true }
  },
  pixel: {
    name: "Pixel", role: "streameuse BD", color: "#ff5fae", fav: "glitch", likes: { flavor: "pétillant", type: "branché" },
    look: { skin: "#ffd9c4", hair: "#ff5fae", hairStyle: "twin", eyes: "#5dffb0", coat: "#2a1640", accent: "#fcee0a", holo: true }
  },
  vasco: {
    name: "Vasco", role: "chauffeur de taxi", color: "#fcee0a", fav: "chrome", likes: { type: "classique" },
    look: { skin: "#d9a982", hair: "#e6e6e6", hairStyle: "cap", eyes: "#5a3a2a", coat: "#2f4a3a", accent: "#fcee0a", mustache: true }
  },
  k7: {
    name: "K-7", role: "androïde de sécurité", color: "#7fb8ff", fav: "lait", likes: { noAlc: true },
    look: { skin: "#dfe6f0", hair: "#dfe6f0", hairStyle: "none", eyes: "#ff2a6d", coat: "#2b3550", accent: "#7fb8ff", android: true }
  },
  jun: {
    name: "Jun", role: "la patronne", color: "#ff2a6d",
    look: { skin: "#e2b493", hair: "#111111", hairStyle: "long", eyes: "#ff2a6d", coat: "#401020", accent: "#ff2a6d", earrings: true }
  }
};
export const REGULARS = ["nyx", "brick", "sato", "pixel", "vasco", "k7"];

/* =====================================================================
   Histoire : 8 nuits. Chaque visite : qui, répliques d'arrivée, commande, réaction réussie / ratée.
   aff : lien gagné avec le client si la commande est réussie (+1 de plus pour son cocktail préféré).
===================================================================== */

export const STORY = [
  { // Nuit 1
    open: ["*Le Dernier Verre, Kabuki. Il pleut depuis trois jours.*", "Premier soir derrière le comptoir ? Pas de panique. La carte est dans le carnet, le mixeur fait le reste.", "Écoute bien ce qu'ils veulent. Ici, on sert des gens, pas des commandes."],
    visits: [
      { who: "vasco", intro: ["Salut, petit. Nouvelle tête derrière le bar ?", "Je conduis un taxi depuis trente ans. Le dernier taxi à volant de tout le quartier.", "Sers-moi un Chrome Kiss. Comme à l'époque."],
        order: { drink: "chrome" }, ok: ["*Il goûte, ferme les yeux.* Ah… exactement comme ça.", "Tu iras loin, toi."], bad: ["Hm. C'est pas vraiment un Chrome Kiss, ça.", "Bah. Ça mouille quand même."] },
      { who: "nyx", intro: ["*Une fille en sweat trempé s'effondre sur un tabouret, ses lunettes clignotent encore.*", "Seize heures de plongée dans le Net. Mes yeux fondent.", "Un truc sucré. N'importe quoi, mais sucré."],
        order: { flavor: "sucré" }, ok: ["*Elle boit d'un trait.* Ok. Je reviens à la vie.", "Je m'appelle Nyx. Je repasserai."], bad: ["Ça, c'est… pas sucré. Pas du tout.", "Laisse tomber, je bois quand même."] },
      { who: "brick", intro: ["*Le tabouret grince sous un type immense. Son bras droit est en chrome brut.*", "Brick. Mercenaire. Je cherche pas la conversation.", "Donne-moi un truc fort."],
        order: { type: "fort" }, ok: ["*Il hoche la tête, une fois.* Ça ira.", "T'es moins inutile que le précédent."], bad: ["C'est de la limonade, ça ?", "*Il pose le verre sans le finir.*"] }
    ],
    close: ["Pas mal pour une première nuit.", "Vasco vient tous les soirs depuis l'ouverture. Nyx, c'est nouveau. Et Brick… Brick ne parle à personne. Il t'a parlé.", "Rentre dormir. Demain, ça recommence."]
  },
  { // Nuit 2
    open: ["Ce soir, la Dre Sato devrait passer. Elle tient la clinique d'en face.", "Elle a recousu la moitié du quartier, souvent sans se faire payer. Sois à la hauteur."],
    visits: [
      { who: "sato", intro: ["*Une femme aux cheveux gris s'assoit, retire ses gants chirurgicaux.*", "Trois greffes de rétine et un bras arraché par un drone de livraison. Une soirée calme.", "Quelque chose de raffiné, je vous prie. J'ai assez vu de sang pour ce soir."],
        order: { type: "raffiné" }, ok: ["*Elle fait tourner le verre dans la lumière.* Équilibré. Précis. Vous avez la main d'un chirurgien.", "Je suis la Dre Sato. Ma clinique est juste en face."], bad: ["Hm. Ce n'est pas mauvais. Juste… sans finesse.", "Ce n'est rien. Je bois pour oublier, pas pour savourer."] },
      { who: "pixel", intro: ["*Une fille aux couettes roses débarque, une caméra flottante à l'épaule.*", "Salut le chat ! On est en DIRECT du bar le plus glauque de Kabuki !", "Barman, sers-moi le truc le plus branché que t'as. Faut que ça brille à l'écran."],
        order: { type: "branché" }, ok: ["OOOH ! Regardez-moi ces couleurs, le chat !", "*Elle te fait un clin d'œil.* Pixel. Retiens bien ce nom."], bad: ["Euh… c'est marron. Le chat trouve ça marron.", "Bon, on va dire que c'est rétro."] },
      { who: "nyx", intro: ["Re-moi. Ma corpo m'a filé une mission en urgence. Encore.", "Je dois rester réveillée, mais je déteste l'alcool en mission.", "Un truc sans alcool. Sucré si possible."],
        order: { noAlc: true }, ok: ["Parfait. Mes réflexes te remercient.", "Si je meurs en plongée ce soir, je te lègue mes lunettes."], bad: ["Il y a de l'alcool, là-dedans. Je le sens d'ici.", "Super, je vais plonger bourrée."] },
      { who: "vasco", intro: ["Une Mémoire Vive, petit. Sans Volt : je conduis encore cette nuit."],
        order: { drink: "memoire", noAlc: true }, ok: ["Merci. Les clients aiment pas quand le taxi sent le Volt.", "Remarque, les clients se font rares."], bad: ["C'est pas une Mémoire Vive sans alcool, ça.", "Je vais pas pouvoir conduire avec ça."] }
    ],
    close: ["Pixel a eu trois mille spectateurs ce soir. Le bar n'en a jamais eu autant.", "Ne t'y habitue pas trop : les modes, ça passe."]
  },
  { // Nuit 3
    open: ["Il paraît qu'une nouvelle unité de sécurité patrouille dans la rue. Un androïde.", "S'il entre, sers-le comme les autres."],
    visits: [
      { who: "k7", intro: ["*La porte s'ouvre. Un androïde au visage lisse s'arrête au milieu de la salle.*", "Bonsoir. Je suis l'unité K-7. Patrouille du secteur 4.", "J'ai observé que les humains entrent ici pour… se sentir mieux. Je souhaite essayer.", "Je ne peux pas consommer d'alcool. Mes circuits le refusent."],
        order: { noAlc: true }, ok: ["*Ses yeux passent du rouge au bleu.* Analyse… agréable. Le mot est « agréable ».", "Je reviendrai. Si cela est permis."], bad: ["Erreur : présence d'éthanol détectée.", "*Il repose le verre avec une précision mécanique.*"] },
      { who: "brick", intro: ["*Brick s'assoit lourdement. Il a une égratignure fraîche sur la joue.*", "Contrat raté. Le client a payé moitié prix.", "Mets-moi un Byte Breaker. En grand."],
        order: { drink: "byte", big: true }, ok: ["*Il boit la moitié d'un coup.* Ouais. Ça, c'est un verre.", "Tu sais garder ta langue. C'est rare, ici."], bad: ["C'est pas ce que j'ai demandé.", "*Il te fixe longtemps, puis boit quand même.*"] },
      { who: "sato", intro: ["Bonsoir. Un mercenaire est venu me voir ce matin pour son bras. Le grand, là.", "Il a refusé que je le paie, il a laissé des eurodollars sur la table et il est parti.", "Surprenez-moi, ce soir."],
        order: { any: true }, ok: ["Intéressant choix. Merci.", "Les gens d'ici valent mieux que ce que la ville fait d'eux."], bad: ["Hm. Une surprise ratée reste une surprise.", "*Elle sourit à peine.*"] }
    ],
    close: ["Un androïde dans mon bar. On aura tout vu.", "Tu sais ce qu'il m'a dit en partant ? « Merci pour la nuit. » Personne ne dit ça."]
  },
  { // Nuit 4
    open: ["Mauvaise nouvelle : la société Delamain Next veut remplacer tous les taxis du quartier par des véhicules autonomes.", "Vasco ne va pas bien. Sois gentil avec lui."],
    visits: [
      { who: "vasco", intro: ["*Vasco ne retire pas sa casquette. Il fixe le comptoir.*", "Trente ans, petit. Trente ans à connaître chaque rue, chaque raccourci, chaque client.", "Et une IA fera mieux que moi dès lundi.", "Sers-moi quelque chose de classique. Quelque chose qui ne change pas."],
        order: { type: "classique" }, ok: ["*Il boit lentement.* Merci. Au moins ici, rien ne change.", "Tu sais quoi ? J'irai pas à la casse sans me battre."], bad: ["Même ça, ça change. Bon.", "*Il paie et s'en va sans finir.*"] },
      { who: "pixel", intro: ["Le chaaaat ! Le bar est devenu un lieu culte !", "Mais j'ai besoin de contenu, là. Mes abonnés veulent du sensationnel.", "Sers-moi un truc pétillant et dis un truc dramatique à la caméra !"],
        order: { flavor: "pétillant" }, ok: ["*La caméra zoome sur le verre qui crépite.* Magnifique !", "T'es une star, tu le sais ça ?"], bad: ["Ça pétille pas du tout… Coupez !", "On refera la prise."] },
      { who: "nyx", intro: ["*Nyx est pâle. Ses mains tremblent.*", "Ma corpo… J'ai trouvé un truc dans leurs serveurs. Ils fichent tout le quartier. Les dossiers médicaux de la clinique de Sato, aussi.", "Je sais pas quoi faire. Un truc fort, s'il te plaît. Juste ce soir."],
        order: { type: "fort" }, ok: ["*Elle tousse, puis rit nerveusement.* Ça brûle. C'est bien.", "Merci de pas poser de questions."], bad: ["C'est pas fort, ça… mais merci quand même.", "*Elle repart vite, capuche sur la tête.*"] },
      { who: "k7", intro: ["Bonsoir. Mes registres indiquent que vous m'avez servi un Lait de Robot la dernière fois.", "Non. Je ne m'en souviens pas, en fait. Je voudrais quelque chose de doux."],
        order: { type: "doux", noAlc: true }, ok: ["Doux. Oui. C'est ainsi que je voulais me sentir.", "Est-il normal de vouloir des choses, pour une unité comme moi ?"], bad: ["Ce n'est pas doux. Ou il y a de l'alcool. Ou les deux.", "Je vais noter cet échec dans mon rapport."] }
    ],
    close: ["Nyx a peur. Ça se voyait.", "Si sa corpo fiche la clinique de Sato, c'est tout le quartier qui va trinquer. Garde les yeux ouverts."]
  },
  { // Nuit 5
    open: ["Brick a demandé à te parler. Seul.", "C'est la première fois qu'il demande quelque chose à quelqu'un."],
    visits: [
      { who: "brick", intro: ["*Brick pose une photo sur le comptoir. Une petite fille avec des couettes.*", "Ma fille. Elle a neuf ans. Elle vit à Heywood avec sa mère.", "Un dernier contrat, et je raccroche. Assez d'eddies pour lui payer une école.", "Sers-moi mon verre, celui que tu me fais toujours."],
        order: { drink: "byte" }, ok: ["*Il range la photo avec précaution.* Tu te souviens. Merci.", "Si je reviens pas… dis à Jun que je lui dois rien."], bad: ["C'est pas mon verre.", "*Il range la photo sans un mot.*"] },
      { who: "sato", intro: ["Ils sont venus aujourd'hui. Une clinique corpo : ils veulent racheter la mienne.", "Si je refuse, ils feront fermer le quartier aux livraisons de médicaments.", "Le plus cher que vous ayez. Ce soir, je ne compte pas."],
        order: { priciest: true }, ok: ["*Elle lève le verre.* À la médecine qu'on ne vend pas.", "Je ne signerai pas."], bad: ["Ce n'est pas le plus cher. Vous me ménagez ?", "Peu importe. Je ne signerai pas."] },
      { who: "pixel", intro: ["*Pixel n'allume pas sa caméra.*", "Mon stream sur le bar… une corpo médicale m'a proposé de l'argent pour filmer la clinique de Sato. En caméra cachée.", "J'ai dit que j'allais réfléchir. Donne-moi un truc sucré, je dois réfléchir."],
        order: { flavor: "sucré" }, ok: ["C'est bon. Trop bon pour une traîtresse.", "Je vais refuser. Je crois. Ouais. Je vais refuser."], bad: ["Pas sucré. La vie est déjà assez amère.", "Je sais plus quoi faire."] }
    ],
    close: ["Tout le monde tourne autour de la clinique de Sato.", "Si on ne fait rien, ce quartier va se faire avaler. Et nous avec."]
  },
  { // Nuit 6
    open: ["Nyx a disparu depuis deux jours. Son appartement a été vidé.", "Si elle passe, ne dis à personne qu'elle est là."],
    visits: [
      { who: "nyx", intro: ["*La porte de service s'ouvre. Nyx, capuche baissée, se glisse au fond du bar.*", "Ils savent que j'ai copié les fichiers. Je suis grillée.", "J'ai tout envoyé à Pixel. Elle va le diffuser ce soir.", "Un dernier Néon Sunrise. Sans Volt : je dois garder la tête claire."],
        order: { drink: "sunrise", noAlc: true }, ok: ["*Elle sourit pour la première fois depuis longtemps.* Comme la première fois.", "Merci. Pour tout."], bad: ["Ce n'est pas tout à fait ça… mais ça ira.", "*Elle disparaît par la porte de service.*"] },
      { who: "k7", intro: ["Bonsoir. J'ai reçu l'ordre d'arrêter une netrunneuse nommée Nyx.", "Mes capteurs indiquent qu'elle était ici il y a vingt minutes.", "Je… n'ai pas envie d'obéir. Est-ce un dysfonctionnement ?", "Servez-moi quelque chose. N'importe quoi. Je dois réfléchir."],
        order: { noAlc: true }, ok: ["*Il reste silencieux longtemps.* Je n'ai rien vu ce soir.", "Je crois que c'est ce qu'on appelle un choix."], bad: ["Éthanol détecté. Je ne peux pas réfléchir correctement.", "Je… vais faire mon rapport."] },
      { who: "vasco", intro: ["J'ai un plan, petit. Delamain veut mes rues ? Je vais leur montrer.", "Ce soir, je fais sortir quelqu'un du quartier. Ta copine en sweat. Personne connaît les rues comme moi.", "Un Chrome Kiss. Pour le courage."],
        order: { drink: "chrome" }, ok: ["*Il remet sa casquette droite.* Allez. Une dernière course.", "Le vieux Vasco a encore du jus."], bad: ["Pas un Chrome Kiss… mauvais présage.", "J'y vais quand même."] }
    ],
    close: ["Pixel a diffusé les fichiers. Deux millions de vues en une heure.", "La corpo de Nyx est en train de brûler sur tous les réseaux.", "Et Vasco n'est pas encore rentré."]
  },
  { // Nuit 7
    open: ["Vasco a fait passer Nyx de l'autre côté de la baie. Il a semé trois drones.", "Brick est parti pour son dernier contrat. On n'a pas de nouvelles."],
    visits: [
      { who: "pixel", intro: ["*Pixel entre, la caméra éteinte, les yeux rouges.*", "J'ai refusé l'argent de la corpo. Et j'ai diffusé les fichiers de Nyx.", "Je suis bannie de trois plateformes. Mais le quartier me remercie.", "Sers-moi mon verre. Celui qui change de couleur."],
        order: { drink: "glitch" }, ok: ["*Le verre passe du rose au vert.* Comme moi, en fait.", "Je crois que c'est la première fois que je fais un truc qui compte."], bad: ["C'est pas mon verre, ça…", "Pas grave. Ce soir, rien n'est grave."] },
      { who: "sato", intro: ["La clinique corpo a retiré son offre. Le scandale les a fait reculer.", "Et ce matin, un androïde de sécurité est venu me demander de réparer… son cœur. Il n'en a pas.", "Je lui ai donné un rendez-vous tout de même.", "Quelque chose d'acide. Pour garder les idées claires."],
        order: { flavor: "acide" }, ok: ["Parfait. Comme toujours.", "Ce quartier tient debout grâce à des gens comme vous."], bad: ["Ce n'est pas acide. Mais je suis trop heureuse pour m'en soucier.", "*Elle rit doucement.*"] },
      { who: "brick", intro: ["*Brick entre en boitant. Son bras chrome est arraché à moitié.*", "Le contrat… c'était la clinique de Sato. Les corpos voulaient que je la fasse brûler.", "J'ai refusé. Ils ont pas aimé.", "Un truc fort. En grand. J'ai pas de quoi payer une école, maintenant."],
        order: { type: "fort", big: true }, ok: ["*Il boit, longuement.* Ça va aller. Sato va me réparer le bras. Gratuitement, elle a dit.", "Je trouverai un autre moyen pour la petite."], bad: ["Pas assez fort. Ou pas assez grand.", "*Il grimace en se tenant le bras.*"] }
    ],
    close: ["Tu vois ? Un bar, c'est pas grand-chose. Mais c'est là que tout s'est joué.", "Demain soir, c'est la dernière nuit avant les vacances. Tout le monde sera là."]
  },
  { // Nuit 8
    open: ["Dernière nuit avant la fermeture d'hiver.", "J'ai l'impression que ce soir, tout le monde a quelque chose à te dire."],
    visits: [
      { who: "k7", intro: ["Bonsoir. J'ai démissionné de la sécurité du secteur 4.", "La Dre Sato m'embauche comme assistant. Elle dit que mes mains ne tremblent jamais.", "Je voudrais fêter cela. Avec mon verre habituel."],
        order: { drink: "lait" }, ok: ["*Ses yeux restent bleus toute la soirée.*", "Merci. Vous avez été ma première… amitié ? C'est le mot ?"], bad: ["Ce n'est pas mon verre habituel. Mais je suis content quand même.", "Content. Encore un mot nouveau."] },
      { who: "vasco", intro: ["Delamain a reculé, petit. Trop de mauvaise presse après l'histoire de la clinique.", "Je garde mon taxi. Et j'ai trois nouveaux clients réguliers : Nyx m'a fait de la pub.", "Sers-moi le verre de la maison. Le Dernier Verre."],
        order: { drink: "dernier" }, ok: ["*Il lève son verre vers toi.* Au dernier taxi à volant de Night City.", "Et au meilleur barman du quartier."], bad: ["C'est pas tout à fait ça. Mais c'est l'intention qui compte.", "À la tienne, petit."] },
      { who: "nyx", intro: ["*Un message holographique apparaît sur le comptoir. C'est Nyx.*", "Je suis de l'autre côté de la baie. En sécurité. Vasco conduit comme un fou.", "Je t'envoie de quoi payer un verre pour Brick. Le plus cher. Il le mérite."],
        order: { priciest: true }, ok: ["*Brick regarde le verre, puis le message, sans rien dire. Il sourit.*", "Merci, Nyx. Merci, petit."], bad: ["*Brick hausse les épaules.* C'est l'intention qui compte.", "Elle s'en sortira, la gamine."] }
    ],
    close: ["Huit nuits. Un quartier sauvé, une corpo par terre, un androïde avec un cœur.", "Tu sais ce que je pense ? Tu fais partie des meubles, maintenant.", "Le bar reste ouvert, si tu veux continuer à servir. Les habitués reviendront."]
  }
];

// Épilogue (fin de la nuit 8) : une phrase par habitué selon le lien tissé.
export const EPILOGUE = {
  nyx: ["Nyx t'envoie une carte postale de l'autre côté de la baie, de temps en temps.", "Nyx a recommencé sa vie ailleurs. Elle t'écrit chaque mois et signe « ta première cliente »."],
  brick: ["Brick a trouvé un travail de vigile. Il passe moins souvent.", "Brick paie maintenant l'école de sa fille. Il t'a présenté à elle : elle t'appelle « le barman magique »."],
  sato: ["La clinique de Sato tient toujours debout.", "Sato a accroché une photo du bar dans sa salle d'attente, avec écrit : « Ordonnance : un verre au Dernier Verre »."],
  pixel: ["Pixel a changé de plateforme. Elle stream toujours un peu le bar.", "Pixel est devenue journaliste indépendante. Son premier reportage commence par ton comptoir."],
  vasco: ["Vasco conduit toujours son taxi.", "Vasco a lancé une coopérative de chauffeurs humains. Le bar est son quartier général."],
  k7: ["K-7 assiste Sato à la clinique.", "K-7 a choisi un nom : « Kai ». Il dit que c'est toi qui l'as aidé à le trouver."]
};

/* ---------- Service libre (après la nuit 8, ou en attendant) ---------- */

export const FREE_LINES = {
  nyx: ["Grosse plongée ce soir. Pas de corpo, juste du freelance.", "Le Net est calme. Trop calme."],
  brick: ["Nuit tranquille.", "Le boulot de vigile, c'est surtout attendre."],
  sato: ["Une seule urgence ce soir. Un luxe.", "K-7 a recousu sa première arcade sourcilière. Proprement."],
  pixel: ["Nouveau format : « un verre, une histoire ». Le chat adore.", "Je suis en pause, pas de caméra."],
  vasco: ["Douze courses ce soir. Les gens veulent un humain au volant.", "Il pleut. Bon pour les affaires."],
  k7: ["Bonsoir. J'ai appris une blague. Je vous la raconterai quand je l'aurai comprise.", "La Dre Sato dit que je dois me reposer. Je ne sais pas comment."]
};

// Nouveaux visages du service libre (portraits tirés au hasard).
export const PASSERS = [
  { name: "Une corpo pressée", lines: ["Vite, je n'ai que dix minutes."] },
  { name: "Un nomade", lines: ["Je repars dans les Badlands à l'aube."] },
  { name: "Une joueuse de saxo", lines: ["Le club d'à côté m'a encore payée en tickets boisson."] },
  { name: "Un livreur", lines: ["Trois drones m'ont doublé aujourd'hui. Trois."] },
  { name: "Une ancienne militaire", lines: ["Les vétérans ont un bar à eux, mais je préfère ici."] },
  { name: "Un touriste perdu", lines: ["C'est ici, le célèbre bar des streams de Pixel ?"] }
];

// Améliorations du bar (achetées avec l'argent du bar, visibles dans la salle).
export const UPGRADES = [
  { id: "plants", name: "Plantes synthétiques", price: 300, tips: 0.05, text: "+5 % de pourboires. Elles ne meurent jamais." },
  { id: "jukebox", name: "Jukebox rétro", price: 600, tips: 0.1, text: "+10 % de pourboires. De la synthwave toute la nuit." },
  { id: "notebook", name: "Carnet de l'habitué", price: 500, tips: 0, text: "Dans le carnet, les cocktails qui conviennent à la commande en cours sont surlignés." },
  { id: "cat", name: "Chat robot", price: 900, tips: 0.05, text: "+5 % de pourboires. Il ronronne en Wi-Fi." },
  { id: "sign", name: "Enseigne néon", price: 1200, tips: 0, priceBonus: 0.1, text: "+10 % sur le prix des cocktails : le bar fait plus chic." },
  { id: "holo", name: "Écran holo", price: 2000, tips: 0.15, text: "+15 % de pourboires. Il passe les vieux streams de Pixel." }
];
export const UPGRADE_IDS = UPGRADES.map((x) => x.id);
