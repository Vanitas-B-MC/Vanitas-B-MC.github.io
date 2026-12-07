# Easter eggs du portfolio

> ⚠️ **Ce fichier divulgue tous les secrets du site.** Si tu veux les trouver toi-même, arrête-toi ici.

Le portfolio cache des codes secrets, des thèmes de couleur, des effets, une **salle d'arcade de 43 jeux** et un **jeu d'action caché**. Tout est fait en JavaScript natif et dessiné au canvas, sans bibliothèque ni image externe (sauf quelques icônes).

---

## Sommaire

1. [Comment ça marche](#1-comment-ça-marche)
2. [Liste des codes secrets](#2-liste-des-codes-secrets)
3. [Les thèmes de couleur](#3-les-thèmes-de-couleur)
4. [Les effets spéciaux](#4-les-effets-spéciaux)
5. [L'arcade (« awesome »)](#5-larcade--awesome-)
6. [Crypte Néon (« supersecret »)](#6-crypte-néon--supersecret-)
7. [Sauvegarde de la progression](#7-sauvegarde-de-la-progression)
8. [Fichiers et fonctionnement technique](#8-fichiers-et-fonctionnement-technique)
9. [Ajouter un easter egg](#9-ajouter-un-easter-egg)

---

## 1. Comment ça marche

Il suffit de **taper un code au clavier** n'importe où sur le site : sur la page d'accueil, sur la page Veille ou dans l'arcade. Il n'y a aucun champ à remplir, les lettres sont simplement « écoutées ».

- Rien ne s'affiche pendant qu'on tape : le code se déclenche dès que la dernière lettre est tapée.
- Majuscules et minuscules sont acceptées, quelle que soit la disposition du clavier (AZERTY, QWERTY…).
- Les codes ne réagissent pas quand on écrit dans un champ (par exemple la recherche de la page Veille).
- Il faut un clavier : sur téléphone, les codes ne marchent qu'avec un clavier branché. Le secret du code-barres (voir plus bas) marche au toucher.

## 2. Liste des codes secrets

| Code | Effet |
| --- | --- |
| `awesome` | Ouvre la salle d'arcade cachée (`easter-egg/arcade.html`) |
| `supersecret` | Ouvre la 2e page cachée : le jeu d'action **Crypte Néon** (`easter-egg/supersecret.html`) |
| `badapple` | Ouvre **Bad Apple en ASCII** (`easter-egg/badapple.html`), depuis le portfolio, la veille ou l'arcade |
| `edgerunner` | Thème **Edgerunners** (rouge et vert) |
| `neon` | Thème **Neon** (rose électrique et cyan) |
| `blackwall` | Thème **Blackwall** (noir, rouge sang, ambre) avec alerte NetWatch |
| `arasaka` | Thème **Arasaka** (noir, blanc clinique, vermillon) |
| `militech` | Thème **Militech** (vert olive, HUD militaire) |
| `afterlife` | Thème **Afterlife** (turquoise et vert pâle, comme le bar du jeu) |
| `braindance` | Thème **Braindance** (bleu glacé, point « REC ») |
| `dogtown` | Thème **Dogtown** (orange poussière et sarcelle) |
| `chatquipue` | Thème **Chat qui pue** : une private joke, avec un chat en pixel-art |
| `wilds` | Thème **Wilds** (olive, or et parchemin, façon *Monster Hunter Wilds*) avec une tempête de sable en fond |
| `terraria` | Thème **Terraria** : nuit étoilée, sol en pixels, panneaux d'inventaire bleus |
| `eldenring` | Thème **Elden Ring** : noir et or, lueur de l'Arbre-Monde, alerte « Site de grâce découvert » |
| `balatro` | Thème **Balatro** : tourbillon de couleurs, gros boutons arrondis, cartes qui brillent au survol |
| `deadcells` | Thème **Dead Cells** : cachots bleu nuit, braises orange, cadres en pixel art |
| `cyberpsychosis` (ou `cyberpsycho`) | La page se disloque pendant quelques secondes |
| `terminal` | Ouvre un **faux terminal Linux** par-dessus la page (voir plus bas) |
| ↑ ↑ ↓ ↓ ← → ← → B A | **Code Konami** : la page passe en mode 8 bits pendant 30 s, avec 30 vies (voir plus bas) |
| `secrets` | Ouvre le **tableau des secrets trouvés** (voir plus bas) |
| `neige` | Coupe ou relance la **neige néon**, qui tombe toute seule sur le site du 1er décembre au 6 janvier |
| `capri` | Fait apparaître l'**engramme de Capri**, une fois qu'on l'a réveillée dans le terminal |
| Console du navigateur (F12) | Un **logo ASCII du Blackwall** et une fonction `blackwall()` à taper |
| *5 clics sur le code-barres* | La fiche de profil change d'identité pendant 5 secondes |

## 3. Les thèmes de couleur

Chaque thème recolore **tout le site** (portfolio, page Veille et arcade) en remplaçant les variables de couleur CSS. Tous sont inspirés de l'univers de **Cyberpunk 2077**, sauf **Chat qui pue** (une private joke) et les thèmes de jeux favoris : **Wilds** (*Monster Hunter Wilds*), **Terraria**, **Elden Ring**, **Balatro** et **Dead Cells**.

- **Retaper le même code désactive le thème** et on revient aux couleurs d'origine (jaune et cyan).
- **Un seul thème est actif à la fois** : taper un autre code remplace le précédent.
- Le thème choisi est **mémorisé** : il reste actif quand on change de page ou qu'on revient plus tard.
- La plupart des thèmes affichent une **courte alerte** à l'activation (par exemple « > netwatch : brèche détectée » pour Blackwall) et un message en bas de l'écran.
- **Dans l'arcade**, chaque thème a **sa propre musique** originale, générée en direct (sans fichier audio) :

| Thème | Ambiance | Musique dans l'arcade |
| --- | --- | --- |
| Edgerunners | Rouge et vert de l'anime *Cyberpunk: Edgerunners* | Lent et mélancolique (16 mesures) |
| Neon | Rose électrique, cyan glacé, violet profond, grille lumineuse | Rapide, brillant et dansant |
| Blackwall | Noir de vide, rouge sang, ambre | Sombre et industriel, avec une « brèche » où la musique se déchire |
| Arasaka | Noir, blanc clinique, vermillon, kanji en filigrane | Taiko et koto |
| Militech | Vert olive, HUD de visière | Marche militaire et cuivres |
| Afterlife | Turquoise, vert-jaune pâle, enseigne blanche | Piano électrique, basse chaude, saxophone |
| Braindance | Bleu glacé, point REC | Arpèges et souvenirs qui « bégaient » |
| Dogtown | Orange poussière, sarcelle | Basse sale, claps, cordes pincées du désert |
| Chat qui pue | Vert néon, un chat en pixel-art qui veille sur le fond avec ses volutes d'odeur | Chiptune avec des miaulements |
| Wilds | Menus olive translucides, texte crème et or, barre de sélection vert-lime, cartes de projet en parchemin au survol, sable qui file en fond | Orchestral et héroïque : vent, taiko, cordes, cuivres |
| Terraria | Ciel de nuit étoilé avec la lune, sol en blocs de pixels en bas de l'écran, panneaux d'inventaire bleus, textes à contour noir | Chiptune joyeux d'aventure |
| Elden Ring | Noir profond, lueur dorée de l'Arbre-Monde, particules d'or qui tombent, titres à empattements et filets dorés | Lent et solennel : orgue, harpe, chœur |
| Balatro | Tourbillon rouge, bleu et sarcelle qui tourne, gros boutons arrondis à ombre épaisse, cartes de projet qui se penchent et brillent | Lounge hypnotique, basse qui groove |
| Dead Cells | Cachots bleu nuit, barreaux, torche, braises et cellules qui montent, cadres pixel à double bord | Rapide et nerveux : cordes, basse, batterie |

## 4. Les effets spéciaux

### Le code-barres de la fiche de profil

Sur la page d'accueil, il faut **cliquer (ou toucher) 5 fois de suite** sur le code-barres de la fiche de profil. Un glitch se produit et la fiche affiche une autre identité pendant 5 secondes, celle de **« Vanitas B. Blade », mercenaire edgerunner**, avec la phrase *« Who's Ready For Tomorrow »*. Puis un nouveau glitch remet tout en ordre.

### Cyberpsychose

Le code `cyberpsychosis` fait se disloquer la page de plus en plus pendant environ 6 secondes : décalages, séparation rouge/cyan, caractères qui se corrompent. Une alerte affiche la « part d'humanité » qui chute (« implants en surcharge », « contrôle moteur perdu »…), puis la synchronisation se rétablit.
**Échap** ou un clic arrête l'effet tout de suite. Si « réduire les animations » est activé dans le système, seule l'alerte s'affiche, sans secousses.


### Le tableau des secrets (« secrets »)

`easter-egg/js/secrets.js` liste les **32 secrets** du site (pages cachées, thèmes, effets, terminal). Chaque easter egg y appelle `markSecret("id")` quand on le découvre : une notification « Secret trouvé · 7 / 27 » s'affiche et la découverte est gardée dans le navigateur (`localStorage`, clé `mc-secrets`). Taper `secrets` n'importe où ouvre le tableau ; la commande `secrets` du terminal affiche la même liste. Les secrets pas encore trouvés restent masqués avec un indice. Tout trouver débloque le succès « Netrunner légendaire ».

Pour ajouter un secret : une ligne dans la liste `SECRETS`, puis un appel à `markSecret("id")` là où il se déclenche.

### La neige néon (« neige »)

`easter-egg/js/snow.js` fait tomber de la neige sur tout le site du 1er décembre au 6 janvier. Les flocons (points lumineux et flocons à six branches) prennent les couleurs du thème actif, dérivent avec un léger vent et s'écartent du curseur. Dans l'arcade, elle ne tombe que sur l'accueil, pas pendant qu'on joue. Taper `neige` la coupe ou la relance (le choix est mémorisé) ; hors saison, ça la lance pour la visite. Elle ne s'affiche pas du tout si le visiteur a demandé de réduire les animations.

### La console et Capri

- **Console** (dans `secret-code.js`) : ouvrir la console (F12) affiche un logo ASCII du Blackwall en rouge et un avertissement de NetWatch. Taper `blackwall()` fait apparaître un œil derrière le mur et un voile rouge sur la page.
- **Engramme de Capri** (`easter-egg/js/capri-ghost.js`, clin d'œil à *Edgerunners 2*) : elle n'existe sur le site qu'une fois réveillée dans le terminal (`./capri.eng` dans `/root`). Ensuite, de temps en temps (au plus une fois par session), une fenêtre rose apparaît en bas à gauche et Capri commente la page où l'on est ; son visage cligne des yeux, glitche et bouge quand elle parle. « Répondre » la fait parler un peu plus. Taper `capri` la fait venir tout de suite. `kill capri` dans le terminal la supprime du site, jusqu'au prochain réveil. Les textes sont originaux.

### Le code Konami (↑ ↑ ↓ ↓ ← → ← → B A)

Clin d'œil au jeu qui l'a rendu célèbre, où il donnait 30 vies (`easter-egg/js/konami.js`, chargé seulement quand on tape le code). Il marche sur toutes les pages, page 404 comprise.

- Toute la page est **pixelisée** (un filtre SVG appliqué au contenu), avec des lignes de balayage façon vieil écran.
- Un HUD affiche **« 1UP VIES ×30 »** et perd une vie par seconde. Les 5 dernières clignotent et font « bip ».
- Un petit bonhomme en pixel art court et saute en bas de l'écran.
- Un jingle chiptune joue au début, et un « GAME OVER » termine l'effet au bout de 30 secondes. Échap l'arrête tout de suite, retaper le code redonne 30 vies.
- Avec le réglage « réduire les animations », le bonhomme reste immobile.

### Le terminal (« terminal »)

Taper `terminal` sur le portfolio, la page Veille ou l'arcade ouvre **NET//SH**, un faux terminal Linux par-dessus la page (`easter-egg/js/terminal.js`, chargé seulement quand on tape le code). Échap, `exit` ou la croix le ferment.

- **Les vraies infos du portfolio** : `whoami`, `neofetch`, `projets`, `competences`, `contact`, `cv`, et `veille`, qui affiche les derniers articles de `content/veille.json`. Tout est lu dans `content/data.js` : modifier le portfolio met aussi le terminal à jour.
- **Un faux système de fichiers** : `ls` (et `ls -a` pour les fichiers cachés), `cd`, `pwd`, `cat`, `tree`.
- **Des commandes utiles** : `theme <nom>` / `theme off` (la liste des thèmes est masquée, il faut connaître leur nom), `open portfolio|veille|github|cv`, `date`, `echo`, `history`, `clear`.
- **Pour le fun** : `hack` (un faux piratage qui rate), `matrix` (pluie de code), `chat`, et quelques réponses cachées (`rm -rf /`, `vim`, `ping`…).
- **Une chasse au trésor** : `~/secrets` contient des indices chiffrés (`decode` pour le base64, `rot13`) qui mènent aux trois pages secrètes. Un `.bash_history` et un journal NetWatch cachés donnent le mot de passe de `sudo su`, qui ouvre `/root` et son drapeau.
- **Dans `/root`** (attention, spoilers) : un avis de NetWatch interdit d'ouvrir `blackwall/` et de lancer `capri.eng`. Entrer dans `blackwall/` déclenche une intrusion (fenêtre rouge qui tremble, texte corrompu) : ce qui vit derrière le mur t'éjecte de root et laisse le thème Blackwall sur le site. `./capri.eng` réveille Capri, l'IA d'*Edgerunners 2* : elle prend le terminal (invite `capri@night-city`, fenêtre rose) et commente tes commandes jusqu'à ce que tu la chasses (`exit` deux fois ou `kill capri`). Et si tu emmènes Capri jusqu'au Blackwall, les deux IA ont une petite conversation… avec un succès secret à la clé. Tous les textes sont originaux.
- **Confort** : Tab complète les commandes et les fichiers, ↑ / ↓ parcourent l'historique (mémorisé), Ctrl + C interrompt, Ctrl + L efface l'écran.
## 5. L'arcade (« awesome »)

Taper `awesome` ouvre **`easter-egg/arcade.html`** : une salle d'arcade de **43 jeux**, avec un portefeuille commun, des succès et une **musique synthwave générée en direct** (bouton « Musique », coupée au départ).

### Les monnaies

| Monnaie | Comment l'obtenir | À quoi elle sert |
| --- | --- | --- |
| **Crédits** | Mineur de données (clicker), Pare-feu, Survivor Arena, Breach Protocol, Démineur, jeux de mise… | Blackjack, Plinko, Crash, Machine à sous, Courses d'IA, déblocage des tours, cartes et héros du Pare-feu, personnages de Survivor Arena |
| **Pièces bleues** | Data Snake (pièce rare), Tetris (1 toutes les 6 lignes), longues parties de Survivor Arena, piratages complets, succès de la ferme, bestiaire de la pêche | Roulette, surcadençage des bâtiments du Clicker, graine de fruit ancien, canne néon quantique |
| **Trophées ✦** | Chasse aux Titans uniquement (dresseurs, Gardiens, captures) | Objets, modules de capture et Atelier des capacités du RPG |
| **Âmes** | Donjon | Améliorations permanentes, classes, armes et ultimes du Donjon |
| **Noyaux ◈** | Survivor Arena uniquement (temps survécu, élites, boss, voleur, caisses) | Implants permanents de Survivor Arena |
| **Graines 🌱** | Potager Néon uniquement (niveaux gagnés, nouvelles étoiles, Zone sans fin) | Améliorations et niveaux des plantes de Potager Néon |
| **Éclats ❖** | Grimoire Néon uniquement (étages gravis, élites, boss, victoire, bonus d'Ascension) | Améliorations permanentes et héros de Grimoire Néon |
| **€$ (Main Chromée)** | Main Chromée uniquement, le temps d'une partie (manches gagnées, intérêts, implants) | Implants, Patchs, Hacks et cartes de la boutique du fixer |
| **€$ (Le Dernier Verre)** | Le Dernier Verre uniquement (prix des cocktails et pourboires) | Améliorations du bar |
| **€$ (Poste-frontière 7)** | Poste-frontière 7 uniquement (salaire, pots-de-vin) | Loyer, nourriture, chauffage et médicaments de la famille |
| **Or** | Vallée Néon (ventes de la ferme) | Graines, outils, bâtiments et animaux de la ferme |
| **Perles** | Grand Bleu (vente des poissons) | Cannes, appâts, accessoires et lieux de pêche |
| **Ressources de la cité** | Cité des Âges (nourriture, bois, pierre, métal, or, savoir) | Bâtiments, routes et passage aux ères suivantes |

Le **gain passif du Clicker** continue de tourner pendant qu'on joue aux autres jeux (et même arcade fermée si l'arbre du formatage le permet). Les gros montants s'affichent en abrégé (K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc, Ud…) jusqu'à 1e66.
Plusieurs jeux donnent des récompenses **proportionnelles à ta fortune**, pour que les gains restent intéressants même quand on est très riche.

### Les 43 jeux

| # | Jeu | Type | En bref |
| --- | --- | --- | --- |
| 01 | **Data Snake** | Arcade | Le Snake classique. Une pièce bleue rare apparaît parfois. |
| 02 | **Blackjack** | Cartes | Battre le croupier sans dépasser 21. Mise en crédits, montant libre. |
| 03 | **Roulette** | Casino | Roulette européenne, mise en pièces bleues (numéro, couleur…). |
| 04 | **Mineur de données** | Clicker | Façon Cookie Clicker, monnaie propre (les **données**, aussi versées en crédits) : noyau à cliquer, 20 bâtiments (achat/revente ×1/×10/×100), 290 améliorations (dont des implants de clic), paquets dorés (Frénésie, Coup de chance, Frénésie de clic, Surcharge), 143 succès qui renforcent les chats-bots, 3 **mini-jeux** (Cyberdeck à programmes, Panthéon des IA, Bourse noire), surcadençage en pièces bleues, **formatage** (prestige + arbre permanent de 13 nœuds, dont le minage hors ligne). Source principale de crédits. |
| 05 | **Tetris** | Arcade | Une pièce bleue toutes les 6 lignes. |
| 06 | **Pare-feu** | Tower defense | 14 cartes, 24 tours et 5 héros à débloquer en crédits, améliorations propres à chaque tour (niveau 5 « ultime »), tours Beacon (boost) et Data Miner (revenu), frappe orbitale. |
| 07 | **Survivor Arena** | Action | Façon *Vampire Survivors* : voir le détail plus bas. |
| 08 | **Breach Protocol** | Réflexion | Le mini-jeu de piratage de Cyberpunk 2077 : enchaîner les codes de la matrice avant la fin du temps. |
| 09 | **Chasse aux Titans** | RPG | Façon *Pokémon* : voir le détail plus bas. |
| 10 | **Donjon** | Roguelite | Façon *The Binding of Isaac* : voir le détail plus bas. |
| 11 | **Plinko** | Casino | 24 cases, mise libre, 3 niveaux de risque, jusqu'à ×20 000 sur les bords. |
| 12 | **Vallée Néon** | Ferme | Façon *Stardew Valley* : voir le détail plus bas. |
| 13 | **Grand Bleu** | Pêche | Un vrai jeu de pêche avec bestiaire : voir le détail plus bas. |
| 14 | **Courses d'IA** | Paris | 6 robots, des cotes calculées sur des milliers de courses simulées. Pari sur la victoire ou le podium. |
| 15 | **Démineur** | Réflexion | 3 difficultés, records de temps, gains en crédits. |
| 16 | **Crash** | Casino | Un multiplicateur grimpe puis s'effondre : encaisser à temps (ou fixer un encaissement automatique). |
| 17 | **Machine à sous** | Casino | 5 rouleaux sans lignes : 3 symboles identiques sur des rouleaux côte à côte gagnent, où qu'ils soient. Wilds, et trois ✸ pour des tours gratuits à gains doublés. |
| 18 | **Cité des Âges** | City builder | Voir le détail plus bas. |
| 19 | **Grimoire Néon** | Deckbuilder | Roguelite à cartes façon *Slay the Spire* : voir le détail plus bas. |
| 20 | **Potager Néon** | Défense de couloirs | Façon *Plants vs. Zombies 2* : voir le détail plus bas. |
| 21 | **Main Chromée** | Roguelike de poker | Façon *Balatro* : voir le détail plus bas. |
| 22 | **Le Dernier Verre** | Barman / histoire | Façon *VA-11 Hall-A* : voir le détail plus bas. |
| 23 | **Poste-frontière 7** | Contrôle de documents | Façon *Papers, Please* : voir le détail plus bas. |
| 24 | **Bourse de Night City** | Bourse | Investis tes crédits dans 8 corpos : voir le détail plus bas. |
| 25 | **Billard néon** | Billard | Le 8 contre une IA : voir le détail plus bas. |
| 26 | **Mini-golf néon** | Mini-golf | 9 trous au néon : voir le détail plus bas. |
| 27 | **Duel Néon** | Jeu de cartes | Façon *Gwent* : voir le détail plus bas. |
| 28 | **Ascension** | Platformer | Façon *Celeste* : voir le détail plus bas. |
| 29 | **Purge Néon** | FPS | Façon *Doom* : voir le détail plus bas. |
| 30 | **Néon Drive** | Course | Façon *OutRun* : voir le détail plus bas. |
| 31 | **Profondeurs** | Survie | Façon *Terraria* : voir le détail plus bas. |
| 32 | **Ronin Néon** | Action | Façon *Hotline Miami* : voir le détail plus bas. |
| 33 | **Essaim** | Shoot'em up | Façon *Touhou* : voir le détail plus bas. |
| 34 | **Mode Combat** | Combat | Façon *Street Fighter* : voir le détail plus bas. |
| 35 | **Usine Néon** | Automatisation | Façon *Factorio* : voir le détail plus bas. |
| 36 | **Lunette** | Tir de précision | Voir le détail plus bas. |
| 37 | **Le Puits** | Roguelike ASCII | Façon *NetHack* : voir le détail plus bas. |
| 38 | **Sac de Contrebande** | Autobattler d'inventaire | Façon *Backpack Battles* : range tes objets dans tes sacs, le combat se joue tout seul. |
| 39 | **La Légende des Éclats** | Aventure + Randomizer | Façon *A Link to the Past* et son Randomizer : voir le détail plus bas. |
| 40 | **Coupe-Circuit** | Infiltration | Façon *Intravenous* : voir le détail plus bas. |
| 41 | **Barrage Néon** | Artillerie au tour par tour | Façon *Worms* : voir le détail plus bas. |
| 42 | **Bulles Néon** | Tower defense à bulles | Façon *Bloons TD* : voir le détail plus bas. |
| 43 | **Studio Néon** | Musique | Piano, accordéon, batterie et cordes jouables, enregistreur 4 pistes, défis de rythme : voir le détail plus bas. |

### Survivor Arena (en détail)

Façon *Vampire Survivors*, entièrement au canvas (`js/survivors.js` pour la logique, `js/ui-survivors.js` pour l'affichage).

- **Grande carte qui défile** (caméra centrée sur le joueur), obstacles, caisses de ravitaillement à briser, flèches au bord de l'écran vers les boss, coffres et élites. Plein écran sur PC.
- **19 armes** (niveau 1 à 8) : blaster, lames orbitales, onde de choc, foudre, missiles, météores, traînée de feu, rayon rotatif, singularité, disque boomerang, fusil à pompe, lame mono-filament, drone, mines, champ cryo, railgun, scies ricochet, fiole toxique, arc Tesla. **6 emplacements**.
- **16 modules passifs** (niveau 1 à 5) : dégâts, cadence, zone, durée, projectiles, vitesse, PV, régénération, aimant, critiques, armure, expérience, chance, vitesse des projectiles, vol de vie, avidité. **6 emplacements**.
- **Évolutions** : une arme au niveau 8 + le bon module → elle évolue en ouvrant un coffre (Gatling plasma, Halo d'acier, Pulsar, Tempête ionique, Apocalypse, Prisme, Horizon des événements, Murasama, Réseau Tesla…).
- **Synergies et fusions** : les armes vont par paires (11 paires). Posséder les deux active une **synergie** (bonus). Les deux au niveau 8 → elles **fusionnent** en une arme ultime avec ses propres graphismes (choix « Mythique » à la montée de niveau, ou dans un coffre), ce qui libère un emplacement : Annihilateur, Maelström de lames, Tempête de plasma, Bombardement orbital, Napalm toxique, Satellites laser, Supernova glaciale, Bombe à singularité, Lame fantôme, Fusil Tesla, Danse des mille lames.
- **Montée de niveau** : 3 choix (4 avec l'implant), raretés Rare / Épique / Légendaire qui donnent plusieurs niveaux d'un coup, relancer, passer, bannir.
- **24 ennemis** aux comportements différents (tireurs, chargeurs, kamikazes, médics qui soignent, bastions qui protègent, spectres intangibles, sauteurs qui se téléportent, snipers, poseurs de mines, ruches, golems…), des **élites** à affixes (Rapide, Blindé, Vampirique, Explosif, Géant, Invocateur) qui lâchent un coffre.
- **9 boss** à patterns, un toutes les 2 minutes : Virus, Overlord, Juggernaut, Hydre (se divise), Sentinelle (lasers), Reine de l'essaim, Netrunner fantôme (leurres), Titan mécanique, puis **le Blackwall à 20:00** (4 phases). Le vaincre lance le mode infini.
- **Événements** : ruées, encerclements, tempêtes d'essaims, meutes d'élites, voleur de données à attraper. Objets : soin, aimant, bombe, horloge, noyaux, coffres.
- **17 personnages** : les 5 historiques (crédits) et 12 nouveaux à débloquer par des **défis**. Chacun a son arme de départ et son **ultime** (Espace ou bouton) chargé en éliminant des ennemis.
- **5 cartes** (Ruelles néon, Datacenter, Désert toxique, Station gelée, Le Noyau), débloquées en survivant 10 minutes sur la précédente, et **6 niveaux de Surtension** (difficulté et récompenses en hausse).
- **21 implants permanents** payés en **noyaux**, un **codex** des ennemis et des armes, des statistiques globales, et un écran de fin avec les dégâts par arme.
- **Récompenses** : crédits (+ un pourcentage de ta fortune), une pièce bleue toutes les 2 minutes, et des noyaux.

### Potager Néon (en détail)

Défense de couloirs façon *Plants vs. Zombies 2*, avec des plantes et des rôdeurs originaux (`js/garden.js` pour les données et le moteur, `js/garden-art.js` pour les dessins au canvas, `js/ui-garden.js` pour l'interface).

- **Le principe** : un terrain de 5 lignes × 9 cases. On pose des plantes avec des photons (qui tombent du ciel ou que produisent les Héliofleurs) ; les rôdeurs arrivent par la droite, vague après vague. Une faucheuse par ligne sauve la mise une fois, ensuite c'est perdu.
- **19 plantes** : producteurs, tireurs (droits, cryo, doubles), murs, mines, bombes, mâchoire, corps à corps, catapultes (tirs en cloche qui passent les boucliers), roseau tesla, souche plasma (×2 dégâts aux tirs qui la traversent), ronces, laser, melons… dont 2 plantes premium achetées avec des pièces bleues. Chaque plante a un **pouvoir Nitro** (l'équivalent du « plant food ») : on ramasse le Nitro sur les rôdeurs lumineux.
- **15 rôdeurs** : à cône, à bidon, coureur, sauteur, porte-bouclier, fouisseur (ressort derrière les plantes), colosse (écrase les plantes et lance un diablotin), soigneur, bombe-sur-pattes, hacker (désactive les plantes), drone volant… et le **Méga-Rôdeur**, boss de chaque monde (change de ligne, invoque des renforts, tire des missiles).
- **4 mondes de 8 niveaux** avec chacun sa particularité : Toit-terrasse (tutoriel sur 1 puis 3 lignes), Désert de silice (bornes qui bloquent les tirs, tempêtes de sable), Usine Volt (niveaux au tapis roulant), Datacentre (dalles d'énergie qui partagent le Nitro, drones). Types de niveaux : normal, Dernier rempart (grosse réserve de photons, on lance les vagues quand on est prêt), tapis roulant, boss.
- **3 étoiles par niveau** : gagner, ne pas utiliser de faucheuse, et un défi (photons dépensés, aucune plante perdue, nombre de plantes maximum…). Les premières victoires débloquent de nouvelles plantes.
- **Améliorations** (graines 🌱) : 7e et 8e emplacement de plante, réserve de photons, Nitro de départ, aimant à photons, et 5 niveaux pour chaque plante. **Almanach** de toutes les plantes et des rôdeurs rencontrés. **Zone sans fin** après le premier boss.
- Les victoires rapportent aussi des **crédits** (plus à la première victoire, en partie proportionnels à ta fortune). Commandes : clic / toucher, raccourcis 1-8 (plantes), X (pelle), N (Nitro), Espace (pause) ; vitesse ×2 et plein écran.

### Grimoire Néon (en détail)

Un roguelite deckbuilder façon *Slay the Spire*, dans un univers qui mélange dieux anciens et cyberpunk (`js/deck.js` pour la logique, `js/deck-art.js` pour les portraits des ennemis, `js/ui-deck.js` pour l'interface).

- **3 héros** avec leur deck de départ, leur relique et leurs cartes : le **Rōnin du Réseau** (Force, bouclier, épines), la **Technomancienne** (Brûlure, Gel, sorts de zone) et le **Spectre** (Virus, cartes à coût nul, lames de données). Le premier est offert, les deux autres se débloquent avec des éclats.
- **98 cartes** (attaques, compétences, pouvoirs ; communes, peu communes, rares), toutes améliorables, plus des malédictions. Énergie (3 par tour), pioche de 5 cartes, défausse, cartes épuisées.
- **Combats au tour par tour** : les ennemis annoncent leur prochaine action (attaque et dégâts, protection, renfort, malus…). Effets : Force, Dextérité, Vulnérable, Affaibli, Fragile, Virus, Brûlure, Gel, Épines, Régénération, Rituel.
- **3 actes** (Catacombes néon, Tour corporative céleste, Cœur du Réseau divin) avec chacun une **carte à embranchements** : combats, élites, événements, marchands, feux de camp, trésors, puis un **boss** (l'Archon de cristal, la Directrice Séraphine, le Dieu-Machine). 32 ennemis en tout.
- **37 reliques** (dont des reliques de boss puissantes avec un défaut), **10 stims** utilisables en combat, **10 événements** à choix, une boutique (cartes, reliques, stims, retrait de carte), des feux de camp (repos ou amélioration).
- **Méta-progression** : chaque partie rapporte des **éclats ❖** (selon les étages, élites et boss), qui achètent 10 améliorations permanentes (PV, or de départ, stims, relique de départ, relances, nouvelles cartes débloquées, chance de rares, réductions…). Gagner une partie débloque l'**Ascension** suivante (10 niveaux de difficulté, +10 % d'éclats par niveau).
- **Récompenses dans l'arcade** : 2 pièces bleues par boss vaincu (+5 pour une victoire).
- La partie est **sauvegardée à chaque action** : on peut quitter et reprendre plus tard, même en plein combat.
- Commandes : clic sur une carte puis sur l'ennemi visé ; au clavier, 1 à 9 et 0 pour choisir une carte, E pour finir le tour, Échap pour annuler.

### Main Chromée (en détail)

Un roguelike de poker façon *Balatro*, avec tout le contenu joker du mod **Cryptid** (`js/poker.js` pour la logique, `js/poker-implants.js` pour les implants, `js/ui-poker.js` pour l'interface, `css/poker.css`).

- On joue des mains de poker pour atteindre l'objectif de chaque manche. **Score = jetons × multi** : la main donne des jetons et un multi de base, chaque carte comptée ajoute ses jetons et les effets de son amélioration, de son édition et de son sceau, puis les implants s'appliquent de gauche à droite. Opérateurs : +jetons, +multi, ×multi, ×jetons et **^multi** (Cryptid).
- **17 mains**, dont les secrètes : Quintuple, Full couleur, Quintuple couleur et celles de Cryptid (Rempart, Chaos total, Paire ultime, Néant, Le Deck entier).
- **8 mises** de 3 manches, 13 boss (dont la Blackwall et le Noyau Corpo). Passer une manche donne un badge. Après la mise 8 : mode sans fin.
- **311 implants** : les 42 d'origine, 44 jokers classiques de Balatro (dont les légendaires Canio, Triboulet, Yorick, Chicot et Perkeo) et les **225 jokers de Cryptid** (communs → exotiques, implants M autour du Duo, bonbons, maudits, Code…). Raretés : commun, peu commun, rare, épique, légendaire (Spectre L'Âme), exotique (Spectre Passerelle), bonbon, maudit. Une **Collection** filtrable est dans le menu.
- **Consommables** : 17 Patchs (planètes), 24 Hacks (les 22 tarots + Clonage et Éclipse), 19 Spectres et 12 Codes (Cryptid).
- **Cartes** : 9 améliorations (Néon, Chrome, Verre, Acier, Or, Polymorphe, Chance, Pierre, Écho), 4 éditions (Brillant, Holo, Polychrome, Astral), 4 sceaux. Implants : éditions + **Négatif** (ne prend pas de place) et autocollants Éternel / Périssable / Location / Banane (à partir de la mise 4).
- **Boutique du fixer** : implants, consommables, une carte et des **paquets booster** (Arcane, Céleste, Standard, Fixer, Spectral, Code, en version normale ou Méga).
- **57 bons d'achat** (les « vouchers » de Balatro et les niveaux 3 / lignées de Cryptid) : un par mise dans la boutique, 10 €$, effet permanent. Lignées à 2 ou 3 niveaux (Surstock → Surstock+ → Multistock, Soldes → Liquidation → Production de masse, Pinceau → Palette → Toile vierge…), plus le Badge double et le Badge bon d'achat. Les 3 bons « double-face » de Cryptid sont absents (pas de cartes double-face dans le jeu).
- **9 decks de départ**, débloqués avec des **pièces bleues** (Rouge, Bleu, Doré, Chrome, Abysse, Fantôme, Spectral, Cryptide).
- **Récompenses dans l'arcade** : des crédits selon la mise atteinte (en partie proportionnels à ta fortune), 5 pièces bleues pour une victoire (+1 par mise en sans fin), 1 si on atteint la mise 6.
- La partie est sauvegardée à chaque action (les anciennes sauvegardes restent lisibles). Raccourci : Entrée pour jouer la sélection.

### Le Dernier Verre (en détail)

Un jeu de barman façon *VA-11 Hall-A* (`js/bar-data.js` pour les cocktails, les clients et l'histoire, `js/bar.js` pour la logique, `js/bar-art.js` pour la salle et les portraits au canvas, `js/ui-bar.js` pour l'interface, `css/bar.css`).

- On écoute les clients, on devine ce qu'ils veulent (un cocktail précis, une saveur, une catégorie, sans alcool, grand format, le plus cher…), puis on le prépare au **mixeur** : 5 ingrédients (Néonine, Ferrox, Delta, Flux, Volt), glaçons, vieilli, remuer ou secouer. Grand format = toutes les doses ×2.
- **22 cocktails** dans le carnet de recettes (filtrable par saveur, catégorie, sans alcool).
- **Histoire en 8 nuits** avec 6 habitués : Nyx la netrunneuse, Brick le mercenaire, la Dre Sato, Pixel la streameuse, Vasco le dernier chauffeur de taxi et K-7 l'androïde. Leurs histoires se croisent ; les cocktails réussis (et leur préféré) renforcent le lien, qui décide de l'**épilogue** de chacun.
- Ensuite, **service libre** : des nuits de 4 à 6 clients au hasard (habitués et inconnus). L'histoire peut être rejouée.
- L'argent du bar achète **6 améliorations** visibles dans la salle (plantes, jukebox, chat robot, enseigne, écran holo, carnet de l'habitué qui surligne les bons cocktails).
- **Récompenses dans l'arcade** : des crédits à chaque nuit, 1 pièce bleue par service parfait, 5 à la fin de l'histoire.

### Poste-frontière 7 (en détail)

Un jeu de contrôle de documents façon *Papers, Please* (`js/checkpoint.js` pour la logique, `js/ui-checkpoint.js` pour l'interface, `css/checkpoint.css` ; les portraits réutilisent ceux du Dernier Verre).

- Chaque voyageur présente ses documents : **carte d'identité** (avec photo), **permis d'entrée** (et son sceau), **permis de travail**, **badge corpo**, **certificat d'implants**. On peut l'**interroger** (motif et durée) et **scanner ses implants**, puis on tamponne **ADMIS**, **REFUSÉ** ou **DÉTENIR**.
- **Une nouvelle règle par jour** pendant 7 jours : résidents seulement, permis d'entrée, sceaux officiels et quarantaine de Pacifica, photos, implants (militaires interdits), permis de travail et motif annoncé, liste des recherchés et badges corpo, dates de naissance et mineurs. Ensuite toutes les règles restent actives.
- 2 erreurs tolérées par jour, puis une amende par erreur. Certains voyageurs proposent un **pot-de-vin** (accepter = les laisser passer, donc une erreur).
- Le soir, le salaire paie le **loyer**, la **nourriture**, le **chauffage** et les **médicaments** de ta sœur Mira et de ton père. Sans nourriture ils ont faim puis tombent malades ; un malade non soigné finit à l'hôpital.
- **Récompenses dans l'arcade** : des crédits chaque jour, 1 pièce bleue par journée parfaite (+2 le jour 7).

### Bourse de Night City (en détail)

Un marché d'actions fictives (`js/stocks.js` pour la simulation, `js/ui-stocks.js` pour l'interface, `css/stocks.css`).

- **8 corpos** dans 7 secteurs (sécurité, implants, énergie, armes, données, alimentation, transport), chacune avec sa volatilité. Les cours bougent toutes les 3 secondes (marche aléatoire avec rappel vers une tendance de fond).
- Des **nouvelles** tombent toutes les 36 à 90 secondes : contrat, scandale, piratage, percée, krach… sur une corpo, un secteur ou tout le marché.
- On investit des **crédits de l'arcade** (montant libre, « 2,5 M » ou « 10 Qa » acceptés, ou un pourcentage de ses crédits) ; les actions sont fractionnables. 0,5 % de frais par ordre. Graphique des 10 dernières minutes avec ton prix d'achat moyen.
- **Tuyau du fixer** : contre 1 pièce bleue, il révèle la prochaine nouvelle (cible et sens) avant qu'elle tombe.
- Le marché rattrape le temps passé quand on revient (30 minutes au plus).

### Billard néon (en détail)

Billard américain (le 8) contre une IA (`js/billiard.js` pour la physique, les règles et l'IA, `js/ui-billiard.js`, `css/billiard.css`).

- **Physique** : frottement du tapis, chocs élastiques entre boules, rebonds sur les bandes (sauf devant les poches), 6 poches.
- **Règles** : casse, table ouverte jusqu'à la première boule empochée (pleines ou rayées), on rejoue tant qu'on empoche ses boules, puis le 8. Fautes (blanche empochée, aucune boule touchée, mauvaise boule touchée en premier) : l'adversaire a la **blanche en main**. Le 8 empoché trop tôt fait perdre.
- **IA en 3 niveaux** : elle calcule les angles vers chaque poche (« boule fantôme »), simule des dizaines de coups avant de choisir, puis tire avec plus ou moins d'imprécision selon le niveau.
- Commandes : viser à la souris, appuyer et tirer en arrière pour la puissance ; ← → ↑ ↓ et Espace au clavier ; ligne de visée avec la trajectoire de la boule touchée.
- **Récompenses** : 150 / 400 / 1 000 crédits (plus un % de la fortune) et 0 / 1 / 2 pièces bleues selon le niveau.

### Mini-golf néon (en détail)

Un parcours de 9 trous, par 27 (`js/golf.js` pour les trous et la physique, `js/ui-golf.js`, `css/golf.css`).

- Obstacles : murs, plots qui renvoient la balle, sable qui freine, eau (+1 coup), tapis roulants, portails et portes mobiles.
- On tire comme avec un lance-pierre (appuyer, tirer en arrière, relâcher) ou au clavier. Carte de score avec birdies et bogeys, records par trou et du parcours.
- **Récompenses** : des crédits selon le score, 1 pièce bleue sous le par (+1 à −4), +1 par trou en un (3 au plus par parcours).

### Duel Néon (en détail)

Un jeu de cartes façon *Gwent* (`js/gwent-data.js` pour les cartes et les adversaires, `js/gwent.js` pour les règles et l'IA, `js/ui-gwent.js`, `css/gwent.css`).

- **Règles** : 3 rangées (Mêlée, Distance, Hack), 10 cartes en main pour tout le match (2 peuvent être échangées au début), 2 vies. On pose une carte ou on passe ; quand les deux ont passé, la plus grosse force gagne la manche.
- **52 cartes** avec des capacités : espion, médecin, rassemblement, lien, moral, cor, pioche, quitte ou double ; des spéciales (météo, ciel dégagé, Overclock, Frappe orbitale, Hologramme) et des héros insensibles aux effets.
- **6 adversaires** à battre dans l'ordre (Pixel, Vasco, Nyx, la Dre Sato, Brick, puis Jun), chacun avec son deck. Chaque victoire rapporte des crédits et une carte de son deck (+ des pièces bleues la première fois).
- **Cartes gagnées dans les autres jeux** : les héros de l'arcade se débloquent en jouant ailleurs (histoire et liens du Dernier Verre, victoire à Main Chromée, 7 jours au Poste-frontière, Bourse, Chasse aux Titans, Grimoire Néon, Billard, Mini-golf, Survivor Arena, Donjon, Ascension, Purge Néon, Néon Drive, Profondeurs, Ronin Néon, Essaim, Mode Combat, Usine Néon, Lunette, Le Puits).
- Construction du deck (22 à 40 cartes, 10 spéciales au plus) et **paquets** de 3 cartes contre 2 pièces bleues.

### Ascension (en détail)

Un platformer de précision façon *Celeste* (`js/climb.js` pour le moteur, `js/climb-levels.js` pour les salles, `js/ui-climb.js` pour l'interface et le dessin, `css/climb.css`).

- **Moteur** : pas fixe de 1/60 s, collisions au pixel, constantes reprises de Celeste : course, saut à hauteur variable (on relâche = saut plus court), marge pour sauter juste après le bord, saut mémorisé si on appuie un poil trop tôt, correction de coin quand on se cogne de justesse.
- **Mouvements** : **dash** dans 8 directions (un en l'air, rechargé au sol ; les cheveux deviennent cyan quand il est utilisé), **escalade** avec une jauge d'endurance, **saut mural**, saut au sortir d'un dash au sol.
- **Éléments** : pics, ressorts, cristaux qui rechargent le dash, blocs qui s'effondrent, fraises à récolter, drapeau de fin de chapitre. Sortir par un bord ouvert mène à la salle suivante ; tomber, c'est recommencer la salle.
- **3 chapitres de 6 salles** : Les ruelles (bases), La façade (escalade), Le sommet (tout combiné). Chaque salle a été vérifiée par un robot qui cherche un chemin jusqu'à la sortie (recherche en faisceau sur les touches).
- **Mode Assistance** comme dans Celeste : dash infini, endurance infinie, invincibilité, jeu ralenti (pas de récompense dans ce cas).
- Commandes : clavier (flèches, ou Q et D pour aller à gauche et à droite ; ↑, Espace ou C saut — le saut avec ↑ se désactive dans les réglages ; X/Maj dash ; Z/V s'agripper ; Échap pause), **manette** et **boutons tactiles** sur téléphone. La partie est sauvegardée à chaque salle.
- **Récompenses** : crédits et pièces bleues au premier passage de chaque chapitre (2, 3 puis 5 ●), 2 ● de plus pour toutes les fraises d'un chapitre, et la carte héros « La Grimpeuse » dans Duel Néon au sommet.

### Purge Néon (en détail)

Un FPS façon *Doom*, avec un moteur 3D en raycasting écrit à la main (`js/doom.js` pour la logique, `js/doom-render.js` pour le rendu, `js/doom-assets.js` pour les textures et sprites, `js/doom-levels.js` pour les cartes, `js/ui-doom.js` pour l'interface, `css/doom.css`).

- **Rendu** : image de 320 × 168 calculée pixel par pixel (sol et plafond texturés, murs par lancer de rayons « DDA », portes coulissantes au milieu de leur case, sprites masqués par les murs grâce à un z-buffer, brouillard violet), puis agrandie sans flou. Toutes les textures et tous les sprites sont générés par le code.
- **4 niveaux** (Le parking, Les labos, La tour, Le cœur du réseau) avec portes, cartes d'accès rouge / bleue / jaune, interrupteur de sortie et carte automatique (Tab). Un vérificateur (parcours en largeur qui tient compte des cartes ramassées) contrôle que chaque niveau est finissable.
- **5 armes** : lame mono, pistolet, fusil à pompe (7 plombs), mitrailleuse, fusil plasma (projectiles). Munitions, trousses, stims, armure, barils explosifs.
- **Ennemis** : gardes cyborgs (balles traçantes), drones (plasma), cyberpsychos (corps à corps rapide) et un méca de garde en boss (roquettes et rafales en éventail). Tous les tirs ennemis sont de vrais projectiles visibles, qu'on peut esquiver en se déplaçant. Ils se réveillent à vue ou au bruit des tirs, ouvrent les portes et te trouvent grâce à une carte de distances recalculée en continu (parcours en largeur depuis le joueur).
- **Commandes** : souris capturée (clic sur l'écran), ZQSD / WASD / flèches, E ou Espace pour utiliser, clic, Ctrl ou F pour tirer, & é " ' ( en AZERTY (1-5 en QWERTY, pavé numérique ou molette) pour les armes ; bouton **plein écran** ; manette tactile sur téléphone. 3 difficultés, sensibilité de la souris, bruitages synthétisés.
- **Récompenses** : crédits et pièces bleues au premier passage de chaque niveau (plus en Cauchemar néon), et la carte héros « Le Purgeur » dans Duel Néon à la fin du dernier niveau.
- **Mode Brutal** (inspiré du mod *Brutal Doom*, case à cocher sous les niveaux) :
  - ennemis plus rapides et plus agressifs, et 3 nouveaux modèles qui remplacent une partie des anciens : **mitrailleur lourd** (rafales de 4 balles), **drone kamikaze** (fonce et explose) et **brute** (charge au corps à corps) ;
  - **exécutions** : un ennemi très affaibli chancelle en clignotant ; E (ou « Utiliser ») à bout portant l'achève et rend 15 PV (jusqu'à 125), 10 d'armure et un court instant d'invulnérabilité ;
  - **coup de pied** (V ou bouton « Pied ») qui repousse et étourdit ;
  - **démembrement** : les gros coups (super fusil à bout portant, roquettes) pulvérisent ; morceaux, huile et étincelles retombent et laissent des taches au sol ;
  - **2 armes lourdes** : super fusil à pompe (16 plombs, 2 cartouches par tir, touche 6 ou -) et lance-roquettes (touche 7 ou è, nouvelles munitions) ; plus de munitions lâchées par les ennemis ;
  - **combos** affichés à l'écran, crédits ×1,3 et +1 ● au premier passage brutal de chaque niveau.

### Néon Drive (en détail)

Une course de nuit façon *OutRun*, avec une route en pseudo-3D par segments projetés (`js/drive.js` pour la logique, `js/ui-drive.js` pour le rendu et l'interface, `css/drive.css`).

- **5 étapes** enchaînées (Kabuki, Watson, Pacifica, Badlands, Cité Haute), chacune avec ses couleurs, son décor (immeubles, enseignes, hologrammes, palmiers, pylônes…) et son fond en parallaxe. Virages et collines sur toute la piste.
- **Contre la montre** : 42 s au départ, et du temps en plus à chaque portique. Le trafic (70 voitures) et les décors en bord de route ralentissent fortement sans tout arrêter.
- **Nitro** : ×1,25 de vitesse max, recharge en 12 s.
- **Commandes** : ← → ou Q / D pour tourner, ↑ / Z / W pour accélérer, ↓ / S pour freiner, Espace ou Maj pour le nitro ; boutons tactiles (accélération automatique sur téléphone) ; bouton **plein écran**.
- **Récompenses** : crédits selon le score, pièces bleues à l'arrivée (3 la première fois, puis 1) et la carte héros « La Pilote de nuit » dans Duel Néon.

### Profondeurs (en détail)

Un jeu de survie en 2D façon *Terraria*, sur une carte en tuiles générée à partir d'une graine (`js/survival.js` pour la logique, `js/ui-survival.js` pour le rendu et l'interface, `css/profondeurs.css`).

- **Monde de 360 × 180 tuiles** : relief, grottes, tunnels, filons (cuivre, fer, néonite, cristal), arbres et ruines en béton. Lumière propagée case par case (torches, cristaux, soleil).
- **Minage, construction et artisanat** : 23 recettes à la main, à l'établi ou à la forge (pioches, épées et armures en bois, cuivre, fer et néon, soins, balise).
- **Cycle jour / nuit** de 8 minutes : la nuit, rôdeurs, gelées et drones sortent. Une balise utilisée la nuit invoque le boss, la **Drone-mère**.
- **Commandes** : Q / D (ou A, ←, →) pour bouger, Z / W / ↑ / Espace pour sauter, clic maintenu pour utiliser l'objet tenu, & é " ' ( … ou 1-9 ou molette pour la barre d'objets, E pour l'inventaire.
- **Sauvegarde** : seulement la graine et la liste des cases modifiées, toutes les 15 s et en quittant.
- **Récompenses** : crédits et pièces bleues aux profondeurs 30, 60, 90 et 115, gros gain contre la Drone-mère et la carte héros « La Drone-mère » dans Duel Néon.

### Ronin Néon (en détail)

De l'action en vue de dessus façon *Hotline Miami* (`js/ronin.js` pour la logique et les étages, `js/ui-ronin.js` pour le rendu et l'interface, `css/ronin.css`).

- **Un coup tue**, le joueur comme les gardes. On recommence l'étage tout de suite avec R.
- **Armes** : le katana est toujours en main. On ramasse le pistolet, le fusil à pompe ou la mitraillette d'un garde, puis on lance l'arme vide pour l'assommer, et on l'achève au katana.
- **Gardes** : au katana, armés, chiens-robots et un garde du corps qui encaisse 3 coups. Ils ont un champ de vision, une ligne de vue (les murs bloquent, les vitres non) et cherchent leur chemin case par case (parcours en largeur). Les tirs font du bruit et les attirent, le katana est silencieux. Les vitres se brisent sous les balles.
- **5 étages** dessinés en texte dans le code, du love hotel au penthouse Kagemori. Score avec combos, bonus de temps et note de S à D. Deux difficultés (Normal, Brutal ×1,5).
- **Commandes** : ZQSD / WASD / flèches, souris pour viser, clic gauche pour frapper ou tirer, clic droit / E / Espace pour ramasser ou lancer, R pour recommencer. Caméra qui glisse vers la souris, avec un léger roulis.
- **Récompenses** : 1 pièce bleue au premier passage de chaque étage (3 pour le dernier), crédits selon le score et la carte héros « Le Ronin » dans Duel Néon.

### Essaim (en détail)

Un shoot'em up à pluie de balles façon *Touhou* (`js/shmup.js` pour la logique, les vagues et les boss, `js/ui-shmup.js` pour le rendu et l'interface, `css/shmup.css`).

- **Point d'impact minuscule** : seul le cœur du vaisseau compte. Frôler une balle (« graze ») rapporte des points et augmente la valeur des objets.
- **Mode concentré** (Maj) : plus lent, tir resserré, cœur visible. **Bombes** : effacent l'écran et changent les balles en points.
- **Puissance** de 1 à 4 (objets P), qui ajoute des drones de tir. Les objets sont aspirés en haut de l'écran.
- **3 niveaux** avec vagues d'ennemis puis un boss : Sentinelle d'Arasaka, Hydre de données, Reine de l'Essaim. Chaque boss enchaîne une attaque normale et des « programmes » (cartes de sort) : les réussir sans mourir ni bomber rapporte un gros bonus. Le dernier programme est une épreuve de survie de 30 s.
- Les balles sont pré-dessinées par forme et par couleur, puis copiées : plusieurs centaines à l'écran sans ralentir. 3 difficultés (Facile, Normal, Lunatique) et un mode entraînement par niveau.
- **Commandes** : flèches / ZQSD / WASD, Maj pour se concentrer, X / B / Espace pour bomber, P pour la pause. Sur téléphone, on fait glisser le doigt.
- **Récompenses** : 1 pièce bleue au premier boss battu de chaque niveau, 3 pour la première victoire puis 1, et la carte héros « La Reine de l'Essaim » dans Duel Néon.

### Mode Combat (en détail)

Un jeu de combat en 2D façon *Street Fighter* (`js/fight.js` pour la logique et l'IA, `js/ui-fight.js` pour le rendu et l'interface, `css/fight.css`).

- **Données par image** : chaque coup a un démarrage, des images actives et une récupération, une zone de frappe et des dégâts. Hitstop à l'impact, hitstun, garde haute / basse, dégâts réduits au fil d'un combo, jonglages limités.
- **Manipulations** lues dans un historique des directions (notation pavé numérique) : ↓↘→ + poing (projectile), →↓↘ + poing (coup montant invincible au départ), ↓↙← + pied (ruée), ↓↘→↓↘→ + poing (super, jauge pleine). Raccourcis U, I, O et P. Un coup normal qui touche peut être annulé en spécial.
- **4 combattants** : Kaze (équilibré), Vipère (rapide), Brick (lourd, charge blindée) et le Colosse (boss). Ils sont dessinés comme des squelettes animés : chaque pose donne l'angle du buste et des membres, les pieds restent au sol.
- **Modes** : arcade (3 combats jusqu'au Colosse), contre l'IA (3 niveaux : elle garde, contre les sauts et enchaîne des combos selon le niveau) et 2 joueurs sur le même clavier (ZQSD + F G H contre flèches + J K L).
- **Récompenses** : crédits par victoire contre l'IA, 3 pièces bleues la première fois qu'on finit l'arcade puis 1, et la carte héros « Le Colosse » dans Duel Néon.

### Usine Néon (en détail)

Un jeu d'automatisation façon *Factorio* (`js/factory.js` pour la logique, `js/ui-factory.js` pour le rendu et l'interface, `css/factory.css`).

- **Carte de 96 × 64 cases** générée à partir d'une graine, avec des filons de fer, de cuivre et de silicium autour du QG.
- **Bâtiments** : foreuses (posées sur un filon, elles versent devant leur sortie), tapis roulants (on glisse pour poser une ligne, elle s'oriente toute seule), bras (prennent derrière, posent devant, et seulement ce que la cible accepte), fours (minerai → plaques), assembleurs (on choisit la recette), coffres et le QG, qui verse tout ce qu'il reçoit dans le stock.
- **Chaîne de production** : plaques → engrenages, fils, circuits → données A et B (packs de recherche), puces, processeurs → implants neuraux. Fabrication à la main avec une file d'attente, comme dans Factorio.
- **Arbre de recherche** de 5 technologies : Automatisation, Logistique (tapis et bras rapides), Électronique, Forage avancé, Neurotechnologie.
- **Objectif** : livrer 100 implants neuraux au QG.
- La simulation avance par pas de 1/20 s. Les bâtiments sont rangés dans une grille d'identifiants pour retrouver en une lecture ce qu'il y a devant un bras ou au bout d'un tapis. Le sol est dessiné une fois dans une grande image, seuls les bâtiments visibles sont redessinés.
- **Sauvegarde** : la graine, la liste des bâtiments (avec leur contenu), le stock et les recherches, toutes les 20 s et en quittant.
- **Commandes** : clic gauche pour poser, piocher ou sélectionner ; clic droit pour démonter ; R pour tourner ; molette pour le zoom ; ZQSD / flèches pour la vue ; 1-9 ou & é " ' ( pour les bâtiments.
- **Récompenses** : crédits et 1 pièce bleue à chaque recherche terminée la première fois, 5 pièces bleues pour le projet Neural et la carte héros « L'Ingénieure en chef » dans Duel Néon.
- **Extension façon Krastorio 2 + Space Exploration** (s'ouvre après la Neurotechnologie, 5 recherches marquées K2 / SE) :
  - *Métallurgie avancée (K2)* : l'acier (5 plaques de fer au four), deux nouveaux filons lointains (métaux rares, imersite), la **fonderie** (four ×2) et le **tapis express** (×3). Les filons sont générés à part : les cartes déjà commencées gardent leurs filons, les nouveaux n'apparaissent que sur des cases vides.
  - *Électronique avancée (K2)* : électronique avancée, données C et **assembleur avancé** (×2).
  - *Fuséologie (SE)* : le **silo à fusée** (4 × 4). Il faut 10 pièces de fusée (acier, électronique avancée, carburant) et une charge utile ; la fusée décolle toute seule (animation), on peut la remplir avec des bras ou depuis le stock. Un satellite en orbite rapporte 60 données spatiales.
  - *Astronomie (SE)* : des capsules cargo vers Vulcanis, Frigus et la ceinture d'astéroïdes rapportent vulcanite, cryonite et iridium, pour les coques et les propulseurs.
  - *Espace profond (SE)* : le nuage de naquium, puis le **vaisseau à distorsion** (20 coques, 10 propulseurs, 5 noyaux de naquium) à envoyer vers l'étoile lointaine : 10 ● et beaucoup de crédits la première fois.

### Lunette (en détail)

Du tir de précision depuis un toit de Night City (`js/sniper.js` pour la logique et la balistique, `js/ui-sniper.js` pour le rendu et l'interface, `css/sniper.css`). Le fusil tire des fléchettes neurales : la cible s'endort, rien de sanglant.

- **Identifier la cible** : les indices (manteau, chapeau, sac, zone) décrivent une seule personne dans la foule, avec des sosies partiels sur le même plan. Endormir un civil annule le contrat.
- **4 plans** à 220, 360, 520 et 720 m. Avec la perspective, 1 m à la distance d mesure K / d pixels, donc un mil (1 m à 1 000 m) a toujours la même taille à l'écran : le réticule est gradué en mils, comme une vraie lunette.
- **Balistique** : temps de vol, chute (½·g·t²) et dérive due au vent, calculés pour chaque plan au moment où la fléchette l'atteint (le plus proche d'abord, ce qui gère les passants devant la cible). Il faut aussi viser devant une cible qui marche. Une table de tir est affichée.
- **Respiration** : la visée tremble ; retenir son souffle (Maj ou Espace) la stabilise quelques secondes, puis il faut reprendre son souffle.
- Un tir raté affole la foule et la cible s'enfuit vers le bord de l'écran.
- La scène est dessinée en formes vectorielles, deux fois par image (vue normale, puis agrandie dans le cercle de la lunette) pour rester nette quel que soit le zoom.
- **8 contrats** (vent, pluie, rafales, cibles en mouvement, 2 fléchettes seulement…) puis des contrats libres.
- **Récompenses** : 1 pièce bleue par contrat rempli la première fois (3 pour le dernier) et la carte héros « La Tireuse » dans Duel Néon.

### La Légende des Éclats (en détail)

Une aventure vue de dessus façon *The Legend of Zelda: A Link to the Past*, avec le mode qui a fait sa légende chez les speedrunners : le **Randomizer** (`js/legend-data.js` pour le monde, `js/legend.js` pour le moteur et le randomizer, `js/ui-legend.js` pour le dessin et l'interface, `css/legend.css`). Monde, personnages et noms originaux.

- **Le monde** : 12 écrans (bourg, prairie, forêt, ruines, plage, crique, lac, marais, monts, gouffre, plateau de la tour), une maison, une boutique et une grotte obscure. Les salles défilent comme dans le jeu d'origine.
- **7 objets qui ouvrent le monde** : l'Épée (deux fois : la seconde devient l'Épée de lumière, qui lance un rayon à pleine vie), l'Arc (yeux de cristal qui ouvrent les herses), le Sac de bombes (murs fissurés), le Grappin (ancres au-dessus des gouffres), les Gants de force (gros rochers), les Palmes (eau profonde) et la Lanterne (salles obscures).
- **3 donjons** (Sanctuaire Vert, Temple Noyé, Forteresse de Roc) avec petite clé, grande clé, salles obscures et un boss chacun : le Gardien de Mousse (charges), l'Œil des Brumes (à étourdir à l'arc avant de frapper) et la Mâchoire de Roc (une bombe dans sa gueule ouverte). Chaque boss garde un **Éclat** et un réceptacle de cœur.
- **La Tour de l'Archonte** s'ouvre avec les trois Éclats. L'Archonte se téléporte : on lui renvoie ses orbes à l'épée pour l'étourdir, et seule l'Épée de lumière le blesse ensuite.
- **Le Randomizer** : les 25 emplacements (coffres, boutique) reçoivent les 25 objets au hasard selon une **graine** (texte libre, même graine = même partie). Le placement « assumed fill » vérifie la logique d'accès de chaque emplacement : la partie est **toujours faisable** (testé sur des centaines de graines, et un vérificateur parcourt les cartes pour s'assurer que chaque coffre est bien atteignable avec les objets exigés). Trois **panneaux d'indices** révèlent où se cachent certains objets. À la fin, la **solution complète** (ordre des « sphères ») s'affiche.
- **Mode Classique** : placement fixe, jouable dans l'ordre.
- **Pause (I ou Échap)** : objets, clés des donjons et **suivi** de tous les emplacements (trouvé, accessible avec tes objets, ou bloqué).
- **Le reste** : fragments de cœur (4 = 1 cœur), rubis, boutique (bombes, flèches, potion, fée en flacon), Tunique d'azur, Bouclier miroir, Grand carquois, ennemis (gelées, soldats, archers, chauves-souris, chevaliers, tourelles), commandes tactiles sur téléphone.
- **Récompenses** : crédits à chaque victoire, 6 pièces bleues la première fois puis 2 pour chaque nouvelle graine terminée.

### Statistiques et jukebox

- **Statistiques** (carte « ∑ Statistiques » du hub, `js/ui-stats.js`, `css/stats.css`) : temps de jeu total et du jour, nombre de jeux essayés sur tous ceux du hub, jeu préféré, crédits gagnés ; un graphique des 14 derniers jours, le classement des jeux les plus joués et un tableau de tous les jeux (temps, ouvertures, crédits et pièces bleues gagnés, dernière partie), triable en cliquant sur les colonnes. `arcade.js` compte une seconde par seconde passée sur un jeu, seulement quand l'onglet est visible ; `wallet.js` attribue chaque gain au jeu affiché à ce moment (le minage passif revient toujours au Mineur de données). Les données sont dans `wallet.data.stats` (les 60 derniers jours sont gardés) et peuvent être remises à zéro.
- **Jukebox** (bouton ♫ à côté de « Musique », `js/jukebox.js`) : lecture / pause, volume, station précédente / suivante, et la liste des stations : Auto (qui suit le thème du site), un morceau par thème, puis les **versions alternatives** et **mes compositions**. Les morceaux des thèmes secrets restent verrouillés tant qu'on n'a pas trouvé le thème. Un visualiseur dessine le spectre en direct. La fenêtre reste ouverte quand on change de jeu, et le choix de station est mémorisé.
- **Versions alternatives** (`js/music-variants.js`) : 15 réinterprétations en plus des morceaux d'origine, qui eux ne changent pas. Chacune s'appuie sur une vraie œuvre du **domaine public** choisie pour l'ambiance du thème, arrangée pour les instruments du Studio Néon : le *Prélude en do* de Bach au piano (Néon Drive), la *Gymnopédie n°1* de Satie en piano et cordes (Edgerunners), le *Printemps* de Vivaldi en version acoustique (Neon), le *Dies irae* grégorien aux violoncelles (Blackwall), *Sakura Sakura* au koto (Arasaka), l'ostinato à 5 temps de *Mars* de Holst (Militech), *When the Saints Go Marching In* en trio jazz (Afterlife), la *Berceuse* de Brahms à la harpe (Braindance), un surf rock original au trémolo (Dogtown), le *French Cancan* d'Offenbach à l'accordéon musette (Chat qui pue), *Dans l'antre du roi de la montagne* de Grieg à l'orchestre (Wilds), *Au matin* de Grieg à la harpe et à la guitare (Terraria), la basse obstinée du *Lamento de Didon* de Purcell aux cordes (Elden Ring), *The Entertainer* de Joplin en piano stride (Balatro) et la *Toccata en ré mineur* en version métal (Dead Cells). Les musiques des jeux eux-mêmes sont protégées par le droit d'auteur : aucune n'est reprise. Chaque morceau est une petite partition (notes en temps, triolets, swing, mesures à 3, 5 ou 6/8) compilée en une table de doubles-croches ; les instruments sont écrits comme on les jouerait (stride, walking bass, pizzicati, coups d'archet courts, roulements de timbales, trémolo de guitare). Une version se débloque en même temps que son original ; le mode Auto joue toujours les originaux. `music.js` ajoute à la trousse des morceaux trois fonctions (`inst`, `strum`, `drum`) qui jouent les instruments du Studio dans son propre contexte audio ; `studio-audio.js` (qui a gagné des timbales accordées et un coup d'archet court) n'est chargé qu'à la première écoute.
- **Classiques** (`js/music-classics.js`, `js/classics/`) : une rubrique du jukebox d'œuvres du domaine public, jouées telles qu'écrites (pas de style synthwave, pas de batterie ni de passage ajouté) pour que les amateurs de classique puissent les apprécier. La compression de la musique de l'arcade y est adoucie pour garder les nuances, et aucun écho ni réverbe synthé n'est ajouté. Au programme : la *Lettre à Élise* (écrite à la main), l'*Ode à la joie* au piano, les trois mouvements de la *Sonate au clair de lune*, le premier mouvement complet de la *5e Symphonie* à l'orchestre (cordes en pupitres, flûtes, hautbois, clarinettes, bassons, cors, trompettes, timbales), et le *Clair de lune* de Debussy.
  - **D'où viennent les notes** : de fichiers MIDI du domaine public (gravés avec LilyPond, comme ceux du Mutopia Project), convertis par `outils/midi_vers_js.py` en `js/classics/<morceau>.js`. Toutes les notes sont gardées ; comme ces fichiers n'ont ni nuances ni pédale, le convertisseur ajoute ce qu'un interprète apporterait : mélodie plus présente que l'accompagnement, temps forts appuyés, micro-écarts de toucher, pédale qui suit l'harmonie au piano, et à l'orchestre une force qui suit le nombre d'instruments qui jouent. Les morceaux ne sont chargés qu'à l'écoute.
  - **Ajouter un morceau** : `python3 easter-egg/outils/midi_vers_js.py morceau.mid easter-egg/js/classics/morceau.js --tempo 60 --base 50 --pedal harmonic` (ajouter `--orchestra` pour une partition d'orchestre, `--map 5=cor` pour forcer l'instrument d'une piste), puis une ligne dans `MIDI_CLASSICS`. Vérifier la licence du fichier MIDI (domaine public ou Creative Commons ; si la licence demande de citer la source, l'indiquer dans la description du morceau).

### Barrage Néon (en détail)

Artillerie au tour par tour façon *Worms* (`js/artillery.js` pour le terrain, la physique, les armes et l'IA ; `js/ui-artillery.js` pour le rendu et l'interface ; `css/artillery.css`).

- **Terrain destructible** : un masque d'un octet par pixel (1 800 × 900). Chaque explosion y creuse un trou, et seule la zone touchée est repeinte (texture de roche, bord néon). Trois cartes générées au hasard : Île (avec grottes), Archipel (îles reliées par des ponts) et Ville en ruines (immeubles à étages).
- **Un tour** : 45 s pour bouger, sauter (Entrée, ou saut arrière avec Retour arrière), viser et tirer. Espace se maintient pour régler la puissance. Après le tir, 3 s pour se mettre à l'abri. Se blesser soi-même termine le tour.
- **La physique** : le vent dévie les roquettes, les grenades rebondissent, les explosions projettent les mercenaires, les chutes de haut font mal et l'eau tue. Après 20 tours, c'est la **mort subite** : l'eau monte à chaque tour.
- **12 armes** : lance-roquettes, grenade, grenade à fragments, fusil à pompe (deux tirs), batte néon, dynamite, mine, drone kamikaze (on le fait sauter avec Espace), frappe aérienne et téléporteur (on clique la cible), grenade néon (énorme, et ses éclats explosent encore), passer son tour. Les armes rares ont des munitions limitées ; des **caisses** parachutées donnent des soins ou des armes.
- **L'IA** essaie des centaines de tirs en simulation, avec exactement la même physique que le jeu, et garde celui qui fait le plus de dégâts aux ennemis sans toucher son équipe. Elle se rapproche si elle ne trouve rien. Plus la difficulté est basse, plus elle se trompe d'angle et de puissance.
- **Modes** : contre l'IA (Facile, Normal, Difficile) ou à deux joueurs sur le même écran ; de 1 à 4 mercenaires par équipe. La « vue d'ensemble » (V) montre toute la carte. Des boutons tactiles apparaissent sur téléphone.
- **Récompenses** : une victoire contre l'IA rapporte des crédits (plus en Difficile et avec de grandes équipes) ; la première victoire dans chaque difficulté donne 1, 2 ou 3 pièces bleues.

### Bulles Néon (en détail)

Un tower defense façon *Bloons TD 6* (`js/bubbles-data.js` pour les bulles, les tours, les cartes et les manches ; `js/bubbles.js` pour le moteur ; `js/bubbles-art.js` pour les dessins (l'apparence de chaque tour change avec ses améliorations) ; `js/ui-bubbles.js` pour le rendu et l'interface ; `css/bubbles.css`). Les 27 tours de BTD6 avec leurs rôles, leurs prix et leur équilibrage approchés, mais des noms originaux.

- **Les bulles en couches** : chaque coup retire une couche (rose → jaune → vert → bleu → rouge). Les dégâts en trop passent aux bulles qui en sortent. Les grosses se divisent : noire et blanche en 2 roses, plomb en 2 noires, zébrée en noire + blanche, arc-en-ciel en 2 zébrées, céramique (10 PV) en 2 arcs-en-ciel.
- **Les résistances**, comme dans BTD6 : le plomb résiste aux tirs tranchants et au froid, la noire aux explosions, la blanche au froid, la zébrée aux deux, et une bulle gelée résiste aux tirs tranchants. Les **camouflées** ne sont visibles que par les tours qui les détectent, les **régénérantes** reprennent leurs couches, et à partir de la manche 50 certaines sont **renforcées**. Après la manche 50, une couche éclatée rapporte de moins en moins (comme dans BTD6).
- **Les dirigeables** : Dirigeable (200 PV, 4 céramiques), Bombardier (700 PV, 4 dirigeables), Forteresse (4 000 PV, 4 bombardiers).
- **27 tours en 4 familles** : primaires (lance-fléchettes, lanceur de lames, canon à bombes, lance-clous, cryo-tour, pistolet à glu, pistolero à tirs directs), militaires (sniper, sous-marin et flibustier qui se posent sur l'eau, hélico qui suit les bulles, mortier qu'on fait viser, mitrailleur qui tire vers la souris, as du ciel qui tourne autour de sa piste), magie (sorcier, super-héros, ninja, alchimiste, druide, gardien du ciel, sirène amphibie) et soutien (ferme, usine à pointes, village, ingénieur, dresseur dont les bêtes de mer, de terre et du ciel se renforcent par fusion comme dans BTD6, broyeur qui aspire les bulles). Chacune a **3 chemins de 5 améliorations** (deux chemins au plus, un seul au-delà du palier 2), soit 405 améliorations.
- **Les mécaniques** : glu qui ralentit et ronge, gel, fragilisation, acide, brûlure, étourdissement, recul, tas de pointes, mines, pièges, murs de feu, nécromancie, lianes, rayons, éclairs en chaîne, tourelles et mini-hélicos invoqués, phénix, bonus de portée, de cadence et de perçage donnés par le village et l'alchimiste, réductions de prix, banque et prêt de la ferme.
- **Les capacités** n'existent que là où BTD6 en a (surtout aux paliers 4 et 5 du chemin du milieu) : elles s'affichent dans la barre « Capacités » et se déclenchent avec les touches 1 à 9.
- **L'interface** : la carte et une barre latérale (boutique par famille, puis panneau d'améliorations quand on clique une tour) tiennent dans l'écran sous l'en-tête ; bouton plein écran. Le menu montre un **aperçu animé** de chaque carte. Les tours se choisissent à la souris ; raccourcis : `,` `.` `/` pour les chemins, Tab pour le ciblage, Espace pour lancer la manche, 1 à 9 pour les capacités.
- **4 cartes** (Circuit, Serpent, Spirale, Port) ; chacune a un petit plan d'eau pour les navires, le Port en a plus.
- **Modes de BTD6** : primaires, militaires ou magie seulement, inversé, manches alternatives, apopalypse, PV doubles, demi-crédits, déflation, impoppable et CHIMPS (1 vie, pas de vente, pas de revenus hors éclatements), avec des récompenses plus grosses.
- **Bulles de fin de partie** : violettes (insensibles au feu, à l'énergie et à la magie), Furtifs (dirigeables camouflés aux propriétés du plomb et de la noire) dès la manche 90, Colosses (insensibles aux ralentissements et au recul) dès la manche 100.
- **Mécaniques de BTD6 reprises** : un seul palier 5 par chemin et par type de tour ; fermes qui font tomber des cristaux à ramasser à la souris (le Marché les ramasse tout seul) ; Mégapole qui absorbe les fermes ; Temple solaire qui sacrifie les tours à portée ; deuxième bras du Robot avec son ciblage ; téléportation du Chevalier noir ; plateformes du Vaisseau amiral ; eau gelée par le Vent arctique ; Chinook qui déplace une tour ; brasier de l'Incinération ; Obus fracassants ; cimetière du Nécromancien (point d'apparition au choix) ; Défenseur d'élite ; flaques de la Glu implacable ; attaques bonus de l'Archimage.
- **16 héros** (un seul par partie) : 20 niveaux gagnés avec l'XP de fin de manche (formule de BTD6) ou achetés (1 crédit par XP manquant), 2 ou 3 capacités chacun ; le marchand a la boutique de Geraldo : 16 objets débloqués selon son niveau, chacun avec son stock qui remonte au fil des manches (tourelle, clous, idole, cornichons, figurine qui prend de la valeur, potions, super-colle, pierre à aiguiser, cape, piège à lames, feu, engrais, lapins, génie, totem de puissance).
- **14 parangons** (ceux de BTD6, sniper compris) avec leurs attaques, capacités et passifs : quand les trois paliers 5 d'une tour sont sur la carte, l'un d'eux devient parangon, absorbe les tours de son type et prend un degré de 1 à 100 (puissance et bonus calculés comme dans BTD6, curseur de crédits plafonné avec les crédits absorbés à 60 000).
- **Compteur d'éclatements** comme dans BTD6 : chaque point de dégât compte (céramiques et dirigeables compris), et les invocations comptent pour la tour qui les a créées.
- **Vitesse** de ×0,5 à ×10. **Bac à sable** : crédits et vies infinis, on envoie les bulles qu'on veut (type, nombre, camouflées, régénérantes, renforcées) et on choisit la manche ; ni récompense ni sauvegarde.
- **Les manches** sont tirées de façon reproductible à partir de leur numéro. On gagne à la manche 40 (Facile), 60 (Normal) ou 80 (Difficile), puis le **mode libre** continue sans fin. La partie est **sauvegardée entre deux manches**.
- **Récompenses** : une victoire rapporte des crédits (doublés la première fois sur chaque carte) ; la première victoire dans chaque difficulté donne 1, 2 ou 3 pièces bleues. En mode libre, une prime toutes les 10 manches.

### Studio Néon (en détail)

Des instruments de musique jouables, et des défis de rythme (`js/studio-audio.js` pour le son, `js/studio.js` pour les données et le score, `js/ui-studio.js` pour l'interface ; `css/studio.css`). Aucun fichier audio : tout est synthétisé en direct avec Web Audio.

- **Les instruments** : **piano** (6 partiels par note, coup de marteau, pédale avec Espace), **accordéon** (4 registres : Clarinette, Basson, Musette, Bandonéon, et 16 boutons de basses avec accord majeur ou mineur pour la main gauche), **batterie** (12 pads : grosse caisse, caisse claire, charleston fermé/ouvert, crash, ride, 3 toms, clap, rimshot, cloche), et **cordes** : guitare acoustique, guitare électrique (avec saturation) et harpe, simulées par l'algorithme de Karplus-Strong (une vraie corde pincée calculée échantillon par échantillon), violon et violoncelle (archet, vibrato qui s'installe). Réglages : octave, volume, réverbération, métronome.
- **Jouer** : au clavier d'ordinateur (rangée du milieu = notes blanches à partir de do, rangée du haut = dièses, rangée du bas = l'octave en dessous ; ← → pour changer d'octave ; chiffres = accords de guitare ou basses de l'accordéon), ou à la souris et au doigt, avec plusieurs doigts à la fois et des glissandos. Les touches sont lues par leur position : AZERTY et QWERTY marchent pareil, et les étiquettes suivent la disposition réelle quand le navigateur la donne. Le Studio garde pour lui les touches qu'il utilise : les codes secrets ne se déclenchent pas en jouant.
- **Enregistreur** : 4 pistes, chacune avec son instrument ; pendant qu'une piste s'enregistre, les autres jouent en boucle. Les pistes sont gardées dans la sauvegarde.
- **Jukebox** : « Ajouter au jukebox » fusionne les pistes (sauf celles en muet) en une composition qui apparaît dans le jukebox de l'arcade, rubrique « Mes compositions », et tourne en boucle comme les autres musiques (même volume, même visualiseur). Jusqu'à 8 compositions, qu'on peut renommer ou supprimer depuis le Studio. C'est `music.js` qui les joue, avec le moteur d'instruments du Studio branché sur son propre contexte audio.
- **Défis** : 6 mélodies du domaine public (*Au clair de la lune*, *Frère Jacques*, *Ode à la joie*, le *Canon* de Pachelbel, *Greensleeves*, *Lettre à Élise*) et 4 rythmes de batterie (rock, disco, roulement de toms, funk). Les notes tombent vers une ligne : Parfait, Bien ou OK selon la précision, combo jusqu'à ×4. 95 % de précision = 3 étoiles. Un bouton « Écouter » joue le morceau avant de l'essayer.
- **Récompenses** : des crédits selon le morceau et les étoiles (plus un petit pourcentage de la fortune), en entier quand on gagne une étoile de plus, un dixième sinon. Trois étoiles pour la première fois : des pièces bleues.
- La musique de fond de l'arcade se coupe dans le Studio et reprend en sortant.

### Coupe-Circuit (en détail)

Un jeu d'infiltration en vue de dessus façon *Intravenous* (`js/circuit-data.js` pour les missions et l'équipement, `js/circuit.js` pour la lumière, les gardes et les règles, `js/ui-circuit.js` pour le rendu et l'interface, `css/circuit.css`). Lieux et personnages originaux.

- **La lumière** : chaque case a un niveau d'éclairage, calculé à partir des lampes alimentées. Une jauge de **visibilité** montre à quel point tu es exposé. Dans le noir, un garde ne te voit qu'à bout portant ; sous une lampe, il te repère de loin.
- **Jouer avec le courant** : tirer dans une lampe l'éteint (avec un peu de bruit), couper un **disjoncteur** éteint d'un coup les lampes et les caméras qui en dépendent. Mais un garde part aussitôt le remettre, et dans le noir les gardes sortent leur **lampe torche**.
- **Le bruit** : courir (Maj), tirer (le silencieux n'est pas muet), briser une vitre, faire sauter une serrure. Une **bouteille** lancée attire les gardes là où elle se brise. Les ondes de bruit s'affichent à l'écran.
- **Les gardes** : une jauge se remplit quand ils te voient (« ? » ils viennent voir, « ! » ils t'ont repéré). Un garde alerté tire, crie pour appeler ses voisins et donne l'**alarme** par radio au bout de 3 secondes, sauf si tu le neutralises avant. Les **ouvriers** désarmés courent prévenir le garde le plus proche. Un **corps découvert** déclenche aussi l'alarme. Les **caméras** balaient la pièce et déclenchent l'alarme directement.
- **Ce que tu peux faire** : étrangler (F, sans tuer) ou poignarder (V) un garde qui ne t'a pas vu ou qui te tourne le dos, **traîner et fouiller les corps** (E), **crocheter** une porte verrouillée (E maintenu) ou tirer dans la serrure, ramper dans les **conduits d'aération** (invisible et silencieux), ouvrir et fermer les portes, pirater un terminal.
- **Les armes** : pistolet silencieux, fusil d'assaut récupéré sur les gardes en armure, taser. Les **chargeurs** sont gérés un par un, comme dans le jeu d'origine : recharger range le chargeur entamé et prend le plus plein.
- **Avant chaque mission**, tu choisis ton équipement avec un budget de points (6 en Normal, 5 en Difficile) : chargeurs, bouteilles, kits de soin, crochets pro, semelles feutrées, taser.
- **5 missions** : Chambre froide Kessler, Clinique du docteur Varga, Datacentre Ferroglyphe, Quais du Levant, Tour Halcyon. Les objectifs sont de pirater un terminal et/ou de neutraliser une cible, puis de rejoindre la sortie.
- **Les notes** : **S Fantôme** (jamais repéré, aucun mort), **A Ombre**, **B Professionnel**, **C Boucher**. Le score compte aussi les renseignements ramassés et le temps.
- **Récompenses** : des crédits à chaque réussite, 1 pièce bleue pour la première réussite d'une mission (3 pour la dernière) et 1 de plus pour le premier S.

### Le Puits (en détail)

Un roguelike au tour par tour en ASCII, façon *NetHack* / *Rogue* (`js/roguelike.js` pour la logique, `js/ui-roguelike.js` pour l'affichage en caractères, `css/puits.css`).

- **10 niveaux** générés au hasard : salles qui ne se chevauchent pas, reliées par des couloirs en L, portes, escalier.
- **Champ de vision** par lancer de rayons (lignes de Bresenham) : ce qui a déjà été vu reste affiché en sombre.
- **Tour par tour avec énergie** : chaque monstre gagne de l'énergie selon sa vitesse et agit quand il en a assez (les drones jouent plus souvent, le méca moins). Les monstres suivent une carte des distances (parcours en largeur depuis le joueur) ; les tireurs gardent leurs distances.
- **Combat** : jet de d20 + attaque contre la défense, dégâts en dés (1d4, 2d5…), expérience et niveaux.
- **Objets non identifiés** : la couleur des stims et le code des puces changent à chaque partie ; on découvre leur effet en les essayant (soin, régénération, adrénaline, poison, vision, téléportation, surcharge, terreur…).
- **Mort définitive**, avec un tableau des 5 meilleures parties. La partie en cours est sauvegardée (on peut fermer la page et revenir).
- **Commandes** lues par position physique des touches (e.code) : ZQSD en AZERTY et WASD en QWERTY tombent sur les mêmes touches, avec les diagonales autour.
- **Récompenses** : 1 pièce bleue la première fois qu'on atteint les niveaux 4, 7 et 10, 5 pour la première victoire contre le Noyau (puis 2), et la carte héros « Le Noyau » dans Duel Néon.

### Cité des Âges (en détail)

Un vrai city builder en vue isométrique, dessiné entièrement au canvas (`js/city.js` pour la logique, `js/city-art.js` pour les dessins, `js/ui-city.js` pour l'interface, `css/city.css`).

- **8 ères** : Préhistoire, Antiquité, Moyen Âge, Renaissance, ère industrielle, ère moderne, ère numérique et **Cyberpunk**. À chaque nouvelle ère, les maisons, les routes et le centre-ville changent d'apparence (hutte → maison à colombages → immeuble en brique → tour de verre → tour couverte de néons).
- **~65 bâtiments** : habitat, nourriture, production, services, énergie, décor et **8 merveilles** (une par ère, de Stonehenge à la Méga-tour Néon).
- **Simulation** : emplois, nourriture, impôts (curseur), entretien, énergie à partir de l'ère industrielle, pollution, bonheur détaillé par maison. Une maison monte au niveau 2 puis 3 quand elle est couverte par assez de services (eau, culte, santé, éducation, loisirs, commerce, sécurité).
- **Évènements** : caravanes, récoltes, fêtes, épidémies, incendies (à éteindre en cliquant), cyberattaques.
- **Ambiance** : cycle jour / nuit avec fenêtres et lampadaires allumés, néons, fumées d'usine, pluie, nuages, habitants et voitures qui circulent, voitures volantes au Cyberpunk, mini-carte.
- **Commandes** : glisser pour tracer des routes, poser des habitations en rectangle ou démolir une zone ; clic droit / deux doigts pour déplacer ; molette / pincer pour zoomer ; calques de couverture des services ; plein écran.
- **Récompenses** : chaque nouvelle ère rapporte des crédits (proportionnels à ta fortune) et des pièces bleues, ainsi que 16 succès.

### Chasse aux Titans (en détail)

Un RPG de capture au tour par tour façon *Pokémon*, centré sur la tactique, avec une **région explorable** en vue de dessus (`js/hunt-data.js` pour les données, `js/hunt.js` pour le moteur de combat, `js/hunt-art.js` pour les sprites des créatures, `js/hunt-world.js` pour les cartes et les règles du monde, `js/hunt-world-art.js` pour les décors et les personnages en pixel art, `js/ui-hunt-world.js` pour l'exploration, `js/ui-hunt.js` pour l'interface et les combats).

- **Monde explorable** : 11 cartes reliées par leurs bords, comme les routes d'un jeu Pokémon (Néo-Bourg → Ruelles Néon → Égouts Hydro → Serres Bio → Centrale Volt → Désert de Silice → Fonderie → Pic Cryo → Datacentre Hanté → Plateau du Conseil → Cœur du réseau). Chaque carte a son thème et son ambiance (pluie, neige, braises, tempête de sable, glitchs…).
- **Bâtiments où entrer** (23 intérieurs) : ta maison, le labo de la Prof. Ada (choix du starter), un **Centre de soin** par zone (infirmière, comptoir de la boutique, PC du box), les 8 **Arènes** (2 dresseurs à battre avant le Gardien) et le bâtiment du **Conseil**.
- **PNJ et dresseurs** : des habitants qui donnent des conseils ou des objets, et 40 dresseurs qui **te repèrent quand tu passes dans leur champ de vision** (point d'exclamation, ils s'approchent, puis combat). Une fois battus, on peut leur redemander une revanche.
- **Hautes herbes** : une chance de rencontre à chaque pas, avec les créatures de la zone. **Objets au sol**, **rebords** qu'on ne peut que descendre, **barrières** qui s'ouvrent avec les badges, et les **Titans légendaires** visibles sur la carte quand ils apparaissent.
- **Menu** (Échap) : équipe, Titadex, sac, carte de la région et **taxi volant** vers les Centres de soin déjà visités. Après une défaite, on se réveille au dernier Centre de soin.
- Commandes : flèches / ZQSD / WASD pour marcher, Maj pour courir, Espace / Entrée / E pour parler, Échap pour le menu. Sur téléphone : croix, boutons A / B et Menu, ou toucher une case pour y aller. Bouton plein écran sur PC.

- **51 créatures** (dont des lignées à 2 ou 3 évolutions et 5 Titans légendaires) et **3 starters** au choix : Braisinet (Plasma), Aquabit (Hydro), Pousseron (Bio).
- **14 types** avec leur table de faiblesses (Chrome, Plasma, Hydro, Bio, Volt, Cryo, Impact, Virus, Séisme, Aéro, Psi, Glitch, Acier, Néant). Bonus ×1,5 quand l'attaque est du type du lanceur (STAB).
- **Combat** : 6 stats (PV, Attaque, Défense, Atq. Spé, Déf. Spé, Vitesse), ~100 attaques physiques, spéciales ou de statut avec PP, précision et priorité, coups critiques, stats modifiables de −6 à +6.
- **Tactique** : statuts (brûlure, paralysie, poison, sommeil, gel, confusion), météo (soleil, pluie, tempête de silice, grêle), protection, peur, vampigraine, pièges d'entrée, 19 talents (Intimidation, Fermeté, Lévitation, Régénérateur…), 8 objets à tenir (Restes, Orbe Vie, Ceinture Force…), changement de créature (l'adversaire attaque celle qui entre).
- **IA des dresseurs** : choisit l'attaque la plus utile (K.O., statut, boost, soin), et les meilleurs dresseurs changent de créature quand le duel est perdu d'avance et se soignent.
- **Progression** : 8 zones, chacune avec ses créatures sauvages, des dresseurs et un **Gardien** (un badge chacun) ; puis le **Conseil des Titans** (5 combats d'affilée sans soin) et 5 **Titans légendaires** à capturer. Le comptoir des Centres de soin propose plus d'objets à chaque nouveau badge.
- **Capture** : modules de capture (plus la cible est affaiblie ou endormie, plus c'est facile), équipe de 6 et box.
- **Expérience** : pleine pour ceux qui ont combattu, moitié pour le reste de l'équipe ; évolutions, nouvelles attaques (choix de l'attaque à oublier) et **Atelier des capacités** pour réapprendre une attaque oubliée.
- **Titadex** : toutes les créatures vues ou capturées, avec stats, faiblesses et habitat.
- Commandes au clavier en combat : A attaque, E équipe, S sac, F fuite, 1 à 4 pour les attaques, Échap pour revenir, Espace pour accélérer le texte.

### Donjon (en détail)

Un roguelite en temps réel vu du dessus :

- Carte de salles générée à chaque partie (couloirs, carrefours, gouffres à pont, galeries de piques…), grandes salles avec caméra qui suit le joueur, passages secrets derrière des murs fissurés.
- **4 classes**, **34 armes** au choix au départ (et d'autres via des reliques), **16 attaques ultimes** (touche Espace), **100+ améliorations** de montée de niveau.
- Objets de raretés **Commun, Rare, Épique, Légendaire, Mythique** et **19 synergies** entre armes (Choc thermique, Plasma, Plein arsenal…).
- Des dizaines d'ennemis, de plus en plus variés avec les étages, et plusieurs décors (Jungle, Désert, Néon, Abysses, Citadelle infernale…).
- **Un grand boss tous les 10 étages** (10 boss à 4 phases, chacun avec son arène) et **un Titan tous les 50 étages** (8 phases).
- Un boss secret, **L'Éclipse sans nom**, et un boss super secret, **Ultra Greed**, à trouver…
- Un **hub** (royaume médiéval et royaume cyberpunk) avec des PNJ qui donnent des quêtes payées en pièces bleues.
- Les **âmes** gagnées servent aux améliorations permanentes. Option déplacement à la souris et bouton plein écran.

### Vallée Néon (en détail)

Une vraie ferme vue du dessus, façon *Stardew Valley* :

- **Le travail** : dégager le terrain (herbes, pierres, branches, souches, arbres), labourer, semer, arroser, récolter. Les récoltes ont une qualité (normal, argent, or, iridium).
- **Le temps** : une journée va de 6 h à 2 h du matin (environ 12 minutes) ; il y a 4 saisons de 14 jours et la météo change (soleil, pluie, orage, neige). On va se coucher dans la maison, sinon on s'évanouit à 2 h.
- **Les cultures** : 30 cultures, chacune avec sa ou ses saisons ; certaines repoussent après la récolte. Hors saison, elles fanent, sauf dans la serre.
- **L'économie** : la caisse d'expédition est payée pendant la nuit, et un panneau propose une demande par jour.
- **La progression** :
  - outils améliorables avec le minerai de la carrière (cuivre, fer, or) ;
  - poulailler et grange (poules, canards, vaches, chèvres, moutons) ;
  - 11 recettes d'artisanat (épouvantail, engrais, arroseurs, bocal, fût, presse, métier à tisser…) ;
  - 3 compétences (agriculture, foresterie, minage) et une serre à réparer.
- **L'ambiance** : la lumière change avec l'heure (aube dorée, coucher orangé, nuit bleue avec fenêtres éclairées), avec des papillons, des pétales ou des feuilles qui tombent et des lucioles l'été.
- **Les commandes** : ZQSD/WASD/flèches pour marcher, Espace ou E pour agir (maintenir pour charger la houe et l'arrosoir améliorés), 1 à 0 pour choisir un objet, R pour manger. À la souris ou au doigt, toucher une case voisine agit dessus, toucher plus loin y fait marcher le fermier.
- **Le lien avec l'arcade** : l'or expédié rapporte aussi des crédits, et 15 succès donnent des pièces bleues.
- **Extension « Vallée Expanded »** (inspirée du mod *Stardew Valley Expanded*, avec des personnages et des lieux originaux) :
  - **Le village**, au bout du chemin à l'est de la ferme : une deuxième carte avec sa place pavée et sa fontaine, la maison commune, le marché aux fleurs (qui vend les graines du kiosque), le bistrot, l'atelier, la maison du mineur, la tour d'observation, le domaine viticole et ses vignes, le chalet au bord de l'étang et le camp de l'aventurier. Lampadaires allumés la nuit, guirlandes les jours de fête.
  - **Les habitants vivent sur la carte** : chacun suit son emploi du temps (marché le matin, terrasse à midi, étang l'après-midi, retour chez soi le soir, certains partent travailler hors du village). On les voit marcher d'un lieu à l'autre. Les jours de festival, tout le monde se retrouve sur la place. Un ♥ au-dessus de la tête signale une scène de cœur disponible, une ★ un anniversaire.
  - On leur parle en se plaçant devant eux (Espace, E ou un toucher) : une fenêtre propose Parler, Offrir l'objet sélectionné ou regarder la scène de cœur. Le panneau d'affichage montre les dates de la saison. L'onglet **Village** indique où se trouve chacun à l'heure actuelle.
  - **8 habitants** : Mireille la fleuriste, Gaspard le mineur, Lou la garde forestière, Inès la vigneronne, Théo l'aventurier, Ada l'ingénieure, Bastien le chef et Nova l'astronome. On leur parle une fois par jour (+20) et on leur offre l'objet sélectionné dans la barre (de −40 à +80 selon leurs goûts, ×3 le jour de leur anniversaire). L'amitié baisse un peu si on ne leur parle pas. À partir de 2 cœurs, on connaît leurs objets préférés.
  - **32 scènes de cœur** (à 2, 5, 8 et 10 cœurs) avec des récompenses : graines rares (dont le raisin lune-bleue), arroseurs, gemmes, or, expérience, pièces bleues et l'accès aux lieux de la vallée.
  - **5 lieux à explorer** (2 h et de l'énergie, une fois par jour chacun) : Forêt de l'Ouest, Hauts-Plateaux, Vignoble Lune-Bleue, Récif des Fables et Sommet de l'Aventurier. On y trouve du bois dur, des gemmes (améthyste, émeraude, rubis, éclat stellaire), du corail, des perles de lune, des edelweiss néon…
  - **4 festivals** (un par saison) : Fête des fleurs néon, Luau des lucioles (l'ingrédient versé dans la marmite fait varier l'amitié de toute la vallée), Foire de la vallée (concours d'étal noté d'après le sac) et Nuit des lanternes (échange de cadeaux secret). Un calendrier rappelle les festivals et les anniversaires.
  - **9 nouvelles cultures** (asperge, petit pois, pastèque, concombre, patate douce, poivron, chou de Bruxelles, carotte des neiges, raisin lune-bleue) et 4 nouveaux succès (Meilleur ami, Cœur du village, Explorateur, Fêtard). Les anciennes sauvegardes restent compatibles.

### Grand Bleu (en détail)

Un vrai jeu de pêche avec bestiaire :

- **Les lieux** : 6 lieux à débloquer, l'Étang des Saules, la Rivière Claire (avec sa cascade), le Lac de la Montagne, la Côte Néon (la ville et son phare), les Égouts de Night City et la Fosse Abyssale.
- **Les espèces** : 54, de *commun* à *mythique*, chacune avec ses lieux, ses moments de la journée (aube, jour, crépuscule, nuit) et sa météo (soleil, pluie, brouillard, orage). Une liste « Ça mord en ce moment » aide à savoir quoi chercher, et le bouton « Attendre 1 h » fait avancer le temps.
- **Une prise** : maintenir pour charger le lancer et relâcher au sommet, ferrer au « ! », puis le mini-jeu façon *Stardew Valley*, où il faut garder le poisson dans la barre verte jusqu'à remplir la jauge. Un coffre au trésor apparaît parfois, et une prise parfaite améliore la qualité.
- **Le bestiaire** : les espèces inconnues sont en silhouette ; chaque fiche donne la description, les conditions, la taille record et le nombre de prises.
- **La boutique** : 5 cannes, 3 appâts (dont l'appât magique, qui ignore l'heure et la météo), 5 accessoires et un totem de pluie. Le capitaine du port propose aussi 3 quêtes par jour.
- **Le lien avec l'arcade** : chaque nouvelle espèce rapporte des crédits ; les paliers du bestiaire, les poissons légendaires et certains coffres donnent des pièces bleues.

## 6. Crypte Néon (« supersecret »)

Taper `supersecret` ouvre **`easter-egg/supersecret.html`** : un **jeu d'action en 2D façon *Dead Cells*** (plateformes, roguelite), complètement séparé de l'arcade.

- **6 étages** générés aléatoirement, avec un boss intermédiaire à l'étage 3 et un boss final au 6e. Les niveaux sont de grandes cartes non linéaires, avec minimap, verticalité, passages secrets, portes et sols destructibles, pièges et téléporteurs de fin de niveau.
- **Les déplacements** : course, double saut, saut mural, escalade, roulade, descente à travers les plateformes.
- **Le combat** : 2 armes équipées (on change avec R), un arc à flèches limitées (récupérées sur les ennemis tués), un bouclier avec parade parfaite qui étourdit, et des compétences tactiques.
- **La progression permanente** : des **cellules** pour les améliorations (vitalité, brutalité, tactique, fioles de soin), des **runes** qui ouvrent de nouvelles zones (dont la rune d'araignée) et des **plans** d'armes trouvés en jeu puis débloqués.
- **La Cour Pâle** (mode à part, inspiré des combats du mod *Pale Court* de Hollow Knight, avec des personnages et des designs originaux) : un enchaînement de 5 combats contre des chevaliers chromés, ouvert quand on a atteint l'étage 4. On part avec un équipement renforcé (arme rare, arc ou bouclier, compétence, +60 PV, une fiole de plus), PV remis au maximum et une mutation à choisir entre deux combats.
  - **Vesper la Féroce** : combos de 3 ou 4 coups, estocade, plongeon qui crée des ondes, croissants lancés puis « élégie » de lames qui tombent en diagonale.
  - **Iris la Bienveillante** : colonnes de ronces annoncées, gouttes d'acide, graines chercheuses, fouet de ronces au ras du sol (il faut sauter) ; elle recule d'un bond si on la colle.
  - **Zélia la Mystérieuse** : fentes, lames-rubans qui reviennent comme des boomerangs, anneaux de croissants. En garde (arc lumineux), la frapper déclenche un contre : elle réapparaît dans ton dos.
  - **Bastion le Puissant** : géant à la masse, bonds sismiques, coup de masse qui fait tomber des éboulis, masse lancée qui explose, charge qui l'assomme contre le mur.
  - **Ogre le Loyal et Iris** : duo final. Ogre s'enterre (intouchable) et jaillit sous toi, roule en boule et rebondit, lance des mottes. Quand l'un tombe, l'autre entre en fureur (soin, attaques plus rapides).
  - Chaque chevalier a 3 phases. Récompense : 200 cellules la première fois, 60 ensuite. Le menu affiche le meilleur temps et le nombre de chevaliers vaincus.

**Commandes**

| Touche | Action |
| --- | --- |
| ZQSD / flèches | Courir |
| Z / ↑ / Espace | Sauter (double saut, saut mural) |
| ↓ / S | Traverser une plateforme |
| J | Attaquer / bloquer |
| K | Roulade |
| R | Changer d'arme |
| U / I | Compétences |
| F | Prendre, acheter, entrer |
| E | Se soigner |
| M | Couper le son |
| Échap | Pause |

Sur téléphone, des boutons tactiles s'affichent à l'écran. Le jeu a aussi un bouton plein écran. Sa progression est enregistrée à part, sous la clé `mc-supersecret-v1`.

### Bad Apple en ASCII (« badapple »)

Taper `badapple` ouvre **`easter-egg/badapple.html`** : la vidéo est lue en direct, chaque image est réduite dans un petit canvas puis transformée en caractères (du plus clair au plus dense selon la luminosité), avec la musique en version 8 bits.

- La vidéo (`badapple/video.mp4`) et la musique (`badapple/musique.mp3`) ne sont pas dans le dépôt de base : voir `badapple/LISEZMOI.md`. Rien n'est téléchargé avant le clic sur « Lancer ».
- La musique sert d'horloge : si l'image prend plus de 0,12 s d'écart, elle se recale dessus.
- La grille s'adapte à l'écran (48 à 200 colonnes) et la police est calculée pour remplir la zone.
- **Commandes** : Espace pour la pause, ← → pour avancer ou reculer de 5 s, I pour inverser les couleurs, M pour le son, F pour le plein écran.
- Fichiers : `badapple.html`, `js/badapple.js`, `css/badapple.css`, `js/secret-badapple.js` (le code secret).

## 7. Sauvegarde de la progression

Toute la progression de l'arcade est enregistrée **dans le navigateur** (`localStorage`, clé `mc-arcade-wallet-v1`). Il n'y a ni compte ni serveur. Si on change de navigateur ou qu'on efface ses données, on repart de zéro, sauf si on a exporté sa sauvegarde.

Les protections mises en place :

- **Copies automatiques** : une copie à l'ouverture de l'arcade puis toutes les 10 minutes. Les 6 dernières sont gardées (`mc-arcade-backups`). Elles se restaurent depuis le bouton **« Sauvegardes »**, en bas de l'accueil de l'arcade.
- **Export / import** : le même menu permet de **télécharger sa sauvegarde** dans un fichier `.json` et de la réimporter, même dans un autre navigateur.
- **Un seul onglet sauvegarde à la fois** (`mc-arcade-owner`) : si l'arcade est ouverte deux fois, l'onglet le plus ancien se met en pause avec un bouton « Jouer dans cet onglet ». Avant, le gain passif du Clicker d'un vieil onglet pouvait écraser la progression faite dans un autre.
- **Protection contre les vieilles versions** : la sauvegarde retient la version du code qui l'a écrite (`BUILD` dans `js/wallet.js`). Un onglet resté sur une ancienne version (souvent à cause du cache après une mise à jour) arrête de sauvegarder et demande de recharger.
- **Réparation automatique du cache** : si le navigateur a gardé un ancien `arcade.js` alors que `arcade.html` est neuf, les nouvelles cartes s'affichent mais ne s'ouvrent pas (l'ancien code ne les connaît pas). `arcade.js` publie donc sa version (`window.ARCADE_BUILD`) ; un petit script dans `arcade.html` la compare à celle attendue et, si elles diffèrent, retélécharge tous les modules et leurs imports (`fetch` avec `cache: "reload"`), puis recharge la page une seule fois par session.
- **Rien n'est jeté** : ce que le code ne reconnaît pas dans une sauvegarde (une tour, une carte ou un jeu d'une autre version) est gardé tel quel.
- **« Tout remettre à zéro »** fait d'abord une copie, ce qui permet de revenir en arrière.

## 8. Fichiers et fonctionnement technique

```
easter-egg/
├── arcade.html            page de l'arcade (code « awesome »)
├── supersecret.html       page de Crypte Néon (code « supersecret »)
├── badapple.html          Bad Apple en ASCII (code « badapple ») ; vidéo et musique dans badapple/
├── css/arcade.css         style de l'arcade
├── css/supersecret.css    style de Crypte Néon
└── js/
    ├── secret-code.js     écoute le clavier et déclenche tous les codes (thèmes, pages, effets)
    ├── terminal.js        le faux terminal NET//SH (code « terminal »), chargé à la demande
    ├── konami.js          le mode 8 bits du code Konami, chargé à la demande
    ├── secrets.js         le tableau des secrets trouvés (liste, notifications, fenêtre « secrets »)
    ├── snow.js            la neige néon de décembre (code « neige »)
    ├── capri-ghost.js     l'engramme de Capri qui passe de temps en temps (une fois réveillée dans le terminal)
    ├── barcode-egg.js     les 5 clics sur le code-barres
    ├── cyberpsychosis.js  l'effet « cyberpsychosis »
    ├── arcade.js          navigation entre les jeux, portefeuille affiché, gain passif du Clicker, sauvegardes
    ├── wallet.js          portefeuille et progression communs à tous les jeux (sauvegarde, onglets, copies)
    ├── limits.js          plafond des crédits
    ├── rewards.js         récompenses proportionnelles à la fortune
    ├── ui.js              outils partagés (création d'éléments, format des nombres…)
    ├── music.js, music-themes.js   musique synthwave générée en direct (Web Audio), un morceau par thème, stations du jukebox
    ├── jukebox.js         la fenêtre du jukebox (stations, lecture, visualiseur), chargée au premier clic
    ├── ui-stats.js        l'onglet Statistiques (temps de jeu, gains par jeu, graphique des 14 derniers jours)
    ├── <jeu>.js           logique de chaque jeu (règles, calculs), sans affichage
    ├── ui-<jeu>.js        affichage et commandes de chaque jeu
    ├── ranch-art.js, fishing-art.js, td-art.js, td-fx.js   dessins de la ferme, de la pêche et du tower defense
    ├── ranch-village.js     Vallée Néon : habitants, scènes de cœur, lieux et festivals (extension « Vallée Expanded »)
    ├── ranch-town.js        Vallée Néon : carte du village, bâtiments, décor et emplois du temps des habitants
    ├── hunt-data.js, hunt-art.js   données et sprites de Chasse aux Titans
    ├── hunt-world.js, hunt-world-art.js, ui-hunt-world.js   monde explorable de Chasse aux Titans
    ├── dungeon.js, enemies2.js, items.js, weapons.js, synergy.js, hub.js   contenu du Donjon
    ├── deck.js, deck-art.js   Grimoire Néon : cartes, ennemis, reliques, moteur de combat ; portraits des ennemis
    ├── garden.js, garden-art.js   Potager Néon : plantes, rôdeurs, niveaux, moteur ; dessins
    ├── poker.js, ui-poker.js   Main Chromée : mains, implants, boss, boutique ; interface
    ├── bar-data.js, bar.js, bar-art.js, ui-bar.js   Le Dernier Verre : cocktails, histoire, logique, dessins, interface
    ├── checkpoint.js, ui-checkpoint.js   Poste-frontière 7 : règles, voyageurs, documents ; interface
    ├── stocks.js, ui-stocks.js   Bourse de Night City : simulation du marché ; interface
    ├── billiard.js, ui-billiard.js   Billard néon : physique, règles du 8, IA ; interface
    ├── golf.js, ui-golf.js   Mini-golf néon : trous, physique ; interface
    ├── gwent-data.js, gwent.js, ui-gwent.js   Duel Néon : cartes, règles et IA ; interface
    ├── climb.js, climb-levels.js, ui-climb.js   Ascension : moteur façon Celeste, salles ; interface
    ├── doom.js, doom-levels.js, doom-assets.js, doom-render.js, ui-doom.js   Purge Néon : logique, cartes, textures et sprites, raycasting ; interface
    ├── drive.js, ui-drive.js   Néon Drive : piste, trafic, physique ; rendu pseudo-3D et interface
    ├── survival.js, ui-survival.js   Profondeurs : monde en tuiles, lumière, monstres, artisanat ; rendu et interface
    ├── ronin.js, ui-ronin.js   Ronin Néon : étages, gardes, armes ; rendu vue de dessus et interface
    ├── shmup.js, ui-shmup.js   Essaim : vagues, motifs de balles, boss ; rendu et interface
    ├── fight.js, ui-fight.js   Mode Combat : coups, manipulations, IA ; combattants en squelette et interface
    ├── factory.js, ui-factory.js   Usine Néon : carte, bâtiments, tapis, recettes, recherche ; rendu et interface
    ├── sniper.js, ui-sniper.js   Lunette : contrats, foule, balistique ; scène vectorielle et lunette
    ├── roguelike.js, ui-roguelike.js   Le Puits : génération, vision, monstres, objets ; affichage en caractères
    ├── legend-data.js, legend.js, ui-legend.js   La Légende des Éclats : monde et emplacements, moteur et randomizer, dessin et interface
    ├── circuit-data.js, circuit.js, ui-circuit.js   Coupe-Circuit : missions et équipement, lumière, gardes et règles ; rendu et interface
    ├── artillery.js, ui-artillery.js   Barrage Néon : terrain destructible, physique, armes et IA ; rendu et interface
    ├── bubbles-data.js, bubbles.js, bubbles-art.js, ui-bubbles.js   Bulles Néon : bulles, tours et manches ; moteur ; dessins des tours et projectiles ; interface
    ├── sfx.js             petits bruitages synthétisés partagés par les jeux d'action (Ronin Néon, Essaim, Mode Combat, Coupe-Circuit…)
    └── supersecret.js     tout Crypte Néon (un seul fichier, canvas)
```

Côté site, `js/theme.js` applique le thème (une classe sur la balise `<html>`, mémorisée dans `localStorage` sous la clé `mc-theme`). Les feuilles `css/<thème>.css` à la racine contiennent les couleurs de chaque thème. Un petit script dans le `<head>` de chaque page remet le thème avant l'affichage, pour éviter un flash de couleurs au chargement.

Quelques principes suivis dans le code :

- **Chargement à la demande** : `arcade.js` ne télécharge le code d'un jeu (`ui-*.js` et ce qu'il importe) qu'à sa première ouverture, avec `import()`. Survoler ou viser une carte du hub précharge déjà le jeu. Le hub démarre ainsi avec environ deux fois moins de code (≈ 1,9 Mo au lieu de 3,9 Mo, 57 fichiers au lieu de 123).
- **La logique est séparée de l'affichage** : les fichiers `<jeu>.js` ne touchent jamais à la page, ce qui permet de les tester seuls.
- **Pas de dépendance** : tout est en modules JavaScript natifs. Les graphismes sont dessinés au canvas et la musique est générée avec Web Audio.
- **Les sauvegardes sont vérifiées** au chargement : une valeur absurde ou modifiée à la main est corrigée.
- **L'accessibilité est prise en compte** : réglage « réduire les animations » respecté, navigation au clavier, textes pour les lecteurs d'écran.

## 9. Ajouter un easter egg

- **Un nouveau thème** :
  1. Créer `css/<nom>.css` en s'inspirant de `css/edgerunners.css` (tout est limité à `html.<nom>`).
  2. Ajouter le lien dans le `<head>` des pages.
  3. Ajouter le nom dans la liste `THEMES` de `js/theme.js` et dans le petit script du `<head>`.
  4. Ajouter une entrée dans `THEME_CODES` de `easter-egg/js/secret-code.js`, avec son alerte, et éventuellement un morceau dans `music-themes.js`.
- **Un nouveau jeu dans l'arcade** :
  1. Créer `<jeu>.js` pour la logique et `ui-<jeu>.js` pour l'affichage (qui renvoie `activate()` / `deactivate()`).
  2. Ajouter une carte et une section dans `arcade.html`, puis l'enregistrer dans `arcade.js`.
  3. Si le jeu a une progression, l'ajouter dans `freshData()` et `sanitize()` de `wallet.js`.
- **À chaque mise à jour qui ajoute du contenu** : augmenter `BUILD` dans `easter-egg/js/wallet.js` **et** `EXPECTED` dans le petit script en haut de `easter-egg/arcade.html` (même nombre), puis recharger avec **Ctrl + F5** après le push.
