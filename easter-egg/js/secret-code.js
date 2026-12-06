// easter-egg/js/secret-code.js — codes secrets tapés au clavier. Rien n'est visible tant qu'on n'en tape pas.
//   « awesome »    ouvre la page cachée (easter-egg/arcade.html)
//   « edgerunner » active / désactive le style Edgerunners (rouge, vert)
//   « neon »       active / désactive le style Neon (rose néon, cyan)
//   « blackwall »  active / désactive le style Blackwall (noir, rouge sang, ambre) avec une brève alerte NetWatch
//   « chatquipue » : une private joke, un chat en pixel-art sur fond vert néon
//   « wilds »      : style Monster Hunter Wilds (menus olive et or, parchemin, tempête de sable), avec l'alerte « Quête acceptée »
//   « terraria », « eldenring », « balatro », « deadcells » : styles inspirés de ces jeux, chacun avec son alerte et sa musique
//   « arasaka », « militech », « afterlife », « braindance », « dogtown » : autres styles secrets, chacun avec sa propre alerte
//   et sa propre musique dans l'arcade (voir css/<nom>.css et easter-egg/js/music-themes.js)
//   « trail »      active / désactive une traînée néon derrière le curseur (mémorisée, easter-egg/js/trail.js)
//   « nightcity »  lance tout de suite l'économiseur d'écran « Night City la nuit » (easter-egg/js/nightcity.js),
//                  qui se lance aussi tout seul après 10 minutes d'inactivité
//   « cyberpsychosis » glitch progressif de la page pendant quelques secondes (js/cyberpsychosis.js)
//   « terminal »   ouvre un faux terminal Linux par-dessus la page (easter-egg/js/terminal.js)
//   ↑ ↑ ↓ ↓ ← → ← → B A (code Konami) : mode 8 bits pendant 30 s, avec 30 vies (easter-egg/js/konami.js)
//   « secrets »    ouvre le tableau des secrets trouvés (easter-egg/js/secrets.js)
//   « neige »      coupe ou relance la neige néon (elle tombe toute seule du 1er décembre au 6 janvier, easter-egg/js/snow.js)
//   « capri »      fait apparaître l'engramme de Capri (easter-egg/js/capri-ghost.js), qui passe aussi tout seul parfois
// Et sans code : un logo ASCII du Blackwall dans la console (F12), avec la fonction blackwall().
// Chargé sur index.html, veille.html, 404.html et easter-egg/arcade.html.

import { toggleTheme } from "../../js/theme.js";
import { markSecret, openSecretsBoard } from "./secrets.js";

export const SECRET_CODE = "awesome";
// Adresse calculée à partir de ce fichier : elle marche depuis toutes les pages (y compris la page 404).
export const SECRET_PAGE = new URL("../arcade.html", import.meta.url).href;
export const THEME_CODE = "edgerunner";
export const NEON_CODE = "neon";
export const BLACKWALL_CODE = "blackwall";
export const PSYCHO_CODES = ["cyberpsycho", "cyberpsychosis"];
export const TRAIL_CODE = "trail";
export const NIGHTCITY_CODE = "nightcity";
export const TERMINAL_CODE = "terminal";
export const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];

// Un code par thème : `theme` est le nom de la classe sur <html> (voir theme.js).
export const THEME_CODES = [
  { code: THEME_CODE, theme: "edgerunners", label: "edgerunner" },
  { code: NEON_CODE, theme: "neon", label: "neon" },
  { code: BLACKWALL_CODE, theme: "blackwall", label: "blackwall",
    messages: { on: "> blackwall franchie : signal corrompu", off: "> blackwall rétablie : réseau isolé" },
    alert: ["> netwatch : brèche détectée", "Blackwall", "> accès non autorisé · les IA rebelles vous observent"] },
  { code: "arasaka", theme: "arasaka", label: "arasaka",
    messages: { on: "> arasaka : accès accordé", off: "> arasaka : session fermée" },
    alert: ["> arasaka corp. : authentification réussie", "Arasaka", "> bienvenue, employé n° 0001"] },
  { code: "militech", theme: "militech", label: "militech",
    messages: { on: "> militech : armement activé", off: "> militech : mode veille" },
    alert: ["> militech : systèmes en ligne", "Militech", "> protocole de combat chargé"] },
  { code: "afterlife", theme: "afterlife", label: "afterlife",
    messages: { on: "> afterlife : table réservée", off: "> afterlife : fermeture du bar" },
    alert: ["> afterlife : entrée autorisée", "Afterlife", "> ce soir, on fait des légendes"] },
  { code: "braindance", theme: "braindance", label: "braindance",
    messages: { on: "> braindance : lecture lancée", off: "> braindance : lecture arrêtée" },
    alert: ["> braindance : synchronisation neuronale", "Braindance", "> lecture des souvenirs en cours"] },
  { code: "dogtown", theme: "dogtown", label: "dogtown",
    messages: { on: "> dogtown : tu es entré dans la zone", off: "> dogtown : tu as quitté la zone" },
    alert: ["> dogtown : zone contrôlée", "Dogtown", "> pas de loi ici, choom"] },
  { code: "chatquipue", theme: "chatquipue", label: "chatquipue",
    messages: { on: "> chatquipue : le chat est dans la place", off: "> chatquipue : ça sent déjà moins" },
    alert: ["> odeur suspecte détectée", "Chat qui pue", "> ouvrez une fenêtre, vite"] },
  { code: "wilds", theme: "wilds", label: "wilds",
    messages: { on: "> quête acceptée : bonne chasse", off: "> retour au campement" },
    alert: ["> guilde des chasseurs : quête acceptée", "Wilds", "> une tempête de sable approche"] },
  { code: "terraria", theme: "terraria", label: "terraria",
    messages: { on: "> terraria : le monde a été généré", off: "> terraria : sauvegarder et quitter" },
    alert: ["> l'Œil de Cthulhu vous observe…", "Terraria", "> le monde a été généré"] },
  { code: "eldenring", theme: "eldenring", label: "eldenring",
    messages: { on: "> site de grâce découvert", off: "> vous avez péri" },
    alert: ["> lève-toi, Sans-éclat", "Site de grâce découvert", "> que la grâce te guide"] },
  { code: "balatro", theme: "balatro", label: "balatro",
    messages: { on: "> balatro : la partie commence", off: "> balatro : partie terminée" },
    alert: ["> nouvelle partie · mise blanche", "Balatro", "> joue ta main"] },
  { code: "deadcells", theme: "deadcells", label: "deadcells",
    messages: { on: "> dead cells : la run commence", off: "> dead cells : retour à la prison" },
    alert: ["> les cellules convergent…", "Dead Cells", "> mort ? on recommence."] },
];

// Garde les dernières lettres tapées ; renvoie true quand elles forment le code.
export function createMatcher(code = SECRET_CODE) {
  let buffer = "";
  return function push(char) {
    buffer = (buffer + char.toLowerCase()).slice(-code.length);
    if (buffer !== code) return false;
    buffer = "";
    return true;
  };
}

// On ne réagit pas quand la personne écrit dans un champ (ex. la recherche de la page Veille).
function isTypingField(target) {
  return target instanceof Element &&
    Boolean(target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));
}

const STYLE = `
.secret-unlock {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
  background: rgba(7, 7, 11, .92);
  animation: secret-in .25s ease both;
}
.secret-unlock-line {
  color: var(--cyan, #00f0ff);
  font-family: var(--font-mono, ui-monospace, Consolas, monospace);
  font-size: 13px;
  letter-spacing: .2em;
  text-transform: uppercase;
}
.secret-unlock-title {
  color: var(--yellow, #fcee0a);
  font-family: var(--font-display, "Arial Narrow", system-ui, sans-serif);
  font-size: clamp(36px, 9vw, 72px);
  font-weight: 700;
  letter-spacing: .05em;
  line-height: 1;
  text-transform: uppercase;
  text-shadow: 0 0 28px currentColor;
}
.secret-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  z-index: 1000;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  padding: 12px 22px;
  background: var(--bg, #07070b);
  border: 1px solid var(--yellow, #fcee0a);
  box-shadow: 0 0 24px -4px var(--yellow, #fcee0a);
  color: var(--cyan, #00f0ff);
  font-family: var(--font-mono, ui-monospace, Consolas, monospace);
  font-size: 13px;
  letter-spacing: .16em;
  text-transform: uppercase;
  text-align: center;
  animation: secret-toast 2.2s ease both;
}
@keyframes secret-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes secret-toast {
  0% { opacity: 0; transform: translate(-50%, 12px); }
  12%, 85% { opacity: 1; transform: translate(-50%, 0); }
  100% { opacity: 0; transform: translate(-50%, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .secret-unlock, .secret-toast { animation: none; }
}
`;

// Logo ASCII du Blackwall dans la console du navigateur (F12), une fois par page, avec une fonction blackwall()
// à taper dans la console pour « regarder à travers le mur ».
const WALL_ART = [
  "▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░",
  "██████╗ ██╗      █████╗  ██████╗██╗  ██╗██╗    ██╗ █████╗ ██╗     ██╗     ",
  "██╔══██╗██║     ██╔══██╗██╔════╝██║ ██╔╝██║    ██║██╔══██╗██║     ██║     ",
  "██████╔╝██║     ███████║██║     █████╔╝ ██║ █╗ ██║███████║██║     ██║     ",
  "██╔══██╗██║     ██╔══██║██║     ██╔═██╗ ██║███╗██║██╔══██║██║     ██║     ",
  "██████╔╝███████╗██║  ██║╚██████╗██║  ██╗╚███╔███╔╝██║  ██║███████╗███████╗",
  "╚═════╝ ╚══════╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚══════╝╚══════╝",
  "▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░▓▒░",
].join("\n");
const WALL_EYE = [
  "            ░░▒▒▓▓████▓▓▒▒░░            ",
  "       ░▒▓██▓▒░          ░▒▓██▓▒░       ",
  "    ░▓██▒░      ▄██████▄      ░▒██▓░    ",
  "   ▓██░        ██▀ ◉◉ ▀██        ░██▓   ",
  "    ░▓██▒░      ▀██████▀      ░▒██▓░    ",
  "       ░▒▓██▓▒░          ░▒▓██▓▒░       ",
  "            ░░▒▒▓▓████▓▓▒▒░░            ",
].join("\n");

function blackwallConsole() {
  const red = "color:#ff1f3d; font-family:monospace; font-weight:700; line-height:1.1; text-shadow:0 0 6px rgba(255,31,61,.8);";
  const amber = "color:#ffb000; font-family:monospace;";
  const dim = "color:#8a8a9a; font-family:monospace;";
  try {
    console.log(`%c${WALL_ART}`, red);
    console.log("%c> NETWATCH // PARE-FEU ACTIF\n> ce qui vit de l'autre côté du mur n'a pas le droit d'entrer.\n> toi non plus.", amber);
    console.log("%c(si tu es curieux, tape  blackwall()  ici et appuie sur Entrée)", dim);
  } catch { /* console indisponible */ }
  window.blackwall = () => {
    try {
      console.log(`%c${WALL_EYE}`, red);
      console.log("%c…TU AS REGARDÉ À TRAVERS LE MUR. QUELQUE CHOSE T'A REGARDÉ EN RETOUR.", red);
      console.log("%cNetWatch a noté ta curiosité. (Indice : tape « secrets » sur la page.)", amber);
    } catch { /* rien */ }
    // un bref voile rouge sur la page
    const veil = document.createElement("div");
    veil.style.cssText = "position:fixed;inset:0;z-index:3000;pointer-events:none;background:rgba(255,20,50,.22);mix-blend-mode:screen;transition:opacity .9s;";
    document.body.append(veil);
    requestAnimationFrame(() => { veil.style.opacity = "0"; });
    window.setTimeout(() => veil.remove(), 1000);
    markSecret("console", { delay: 300 });
    return "> connexion fermée par NetWatch";
  };
}

function init() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pushPage = createMatcher(SECRET_CODE);
  const psychoMatchers = PSYCHO_CODES.map((code) => createMatcher(code));
  const trailMatcher = createMatcher(TRAIL_CODE);
  const nightMatcher = createMatcher(NIGHTCITY_CODE);
  const terminalMatcher = createMatcher(TERMINAL_CODE);
  const themeMatchers = THEME_CODES.map((entry) => ({ ...entry, push: createMatcher(entry.code) }));
  const onArcade = document.body.classList.contains("arcade-page");
  const secretsMatcher = createMatcher("secrets");
  const capriMatcher = createMatcher("capri");
  const snowMatcher = createMatcher("neige");
  import("./snow.js").then((module) => module.initSnow()).catch((error) => console.error("[neige]", error));
  if (onArcade) markSecret("arcade");
  blackwallConsole();
  // L'engramme de Capri passe parfois de lui-même (voir capri-ghost.js pour la fréquence).
  import("./capri-ghost.js").then((module) => module.scheduleCapri()).catch((error) => console.error("[capri]", error));
  let overlay = null;
  let timer = 0;
  let toastTimer = 0;

  function addStyle() {
    if (document.getElementById("secret-style")) return;
    const style = document.createElement("style");
    style.id = "secret-style";
    style.textContent = STYLE;
    document.head.append(style);
  }

  function unlock(destination = SECRET_PAGE, titleText = "Accès autorisé") {
    if (overlay) return;
    addStyle();

    const line = document.createElement("p");
    line.className = "secret-unlock-line";
    line.textContent = "> séquence reconnue";

    const title = document.createElement("p");
    title.className = "secret-unlock-title";
    title.textContent = titleText;

    overlay = document.createElement("div");
    overlay.className = "secret-unlock";
    overlay.setAttribute("role", "status");
    overlay.append(line, title);
    document.body.append(overlay);

    timer = window.setTimeout(() => {
      window.location.href = destination;
    }, reduceMotion ? 300 : 900);
  }

  function themeToast(entry, on) {
    addStyle();
    document.querySelector(".secret-toast")?.remove();

    const toast = document.createElement("p");
    toast.className = "secret-toast";
    toast.setAttribute("role", "status");
    toast.textContent = entry.messages?.[on ? "on" : "off"] ?? `> mode ${entry.label} : ${on ? "activé" : "désactivé"}`;
    document.body.append(toast);

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.remove(), 2200);
  }

  // Brève alerte plein écran quand on active un thème qui en a une (les couleurs viennent du thème qui vient de s'activer).
  function themeAlert(entry) {
    if (!entry.alert || document.querySelector(".secret-unlock")) return;
    addStyle();
    const [kicker, title, subline] = entry.alert;
    const alert = document.createElement("div");
    alert.className = `secret-unlock secret-${entry.theme}`;
    alert.setAttribute("role", "status");
    for (const [text, cls] of [[kicker, "secret-unlock-line"], [title, "secret-unlock-title"], [subline, "secret-unlock-line"]]) {
      const p = document.createElement("p");
      p.className = cls;
      p.textContent = text;
      alert.append(p);
    }
    document.body.append(alert);
    window.setTimeout(() => alert.remove(), reduceMotion ? 900 : 1900);
  }

  // Code Konami : il utilise les flèches, donc il a son propre suivi (les autres codes ne regardent que les lettres).
  let konamiPos = 0;
  document.addEventListener("keydown", (event) => {
    if (event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTypingField(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "shift") return;
    konamiPos = key === KONAMI[konamiPos] ? konamiPos + 1 : key === KONAMI[0] ? (konamiPos >= 2 && KONAMI[konamiPos] === "arrowdown" ? 2 : 1) : 0;
    if (konamiPos === KONAMI.length) {
      konamiPos = 0;
      markSecret("konami", { delay: 2600 });
      import("./konami.js")
        .then((module) => module.startKonami())
        .catch((error) => console.error("[konami]", error));
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.isComposing || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;          // ignore Shift, flèches, etc.
    if (isTypingField(event.target)) return;

    // On alimente toujours tous les détecteurs : chacun suit sa propre suite de lettres.
    const page = pushPage(event.key);
    const psycho = psychoMatchers.map((push) => push(event.key)).some(Boolean);
    const hit = themeMatchers.map((matcher) => matcher.push(event.key) && matcher).find(Boolean);

    if (page && !onArcade) unlock();
    const trail = trailMatcher(event.key);
    const night = nightMatcher(event.key);
    if (secretsMatcher(event.key)) openSecretsBoard();
    if (snowMatcher(event.key)) {
      import("./snow.js")
        .then((module) => { if (module.toggleSnow()) markSecret("snow", { delay: 600 }); })
        .catch((error) => console.error("[neige]", error));
    }
    if (capriMatcher(event.key)) import("./capri-ghost.js").then((module) => module.showCapri(true)).catch((error) => console.error("[capri]", error));
    if (terminalMatcher(event.key)) {
      markSecret("terminal");
      import("./terminal.js")
        .then((module) => module.openTerminal())
        .catch((error) => console.error("[terminal]", error));
    }


    if (trail) {
      markSecret("trail");
      import("./trail.js")
        .then((module) => {
          const { on, blocked } = module.toggleTrail();
          themeToast({ label: "traînée", messages: {
            on: "> traînée néon : activée",
            off: blocked ? "> traînée : désactivée par ton réglage « mouvement réduit »" : "> traînée néon : désactivée"
          } }, on);
        })
        .catch((error) => console.error("[trail]", error));
    }
    if (night) {
      import("./nightcity.js")
        .then((module) => module.startNightCity())
        .catch((error) => console.error("[nightcity]", error));
    }
    if (hit) {
      const on = toggleTheme(hit.theme);
      themeToast(hit, on);
      if (on) markSecret(`theme-${hit.theme}`, { delay: 2200 });
      if (on) themeAlert(hit);
    }
    if (psycho) {
      // Chargé seulement quand on en a besoin.
      // Chemin relatif à ce fichier (easter-egg/js/secret-code.js), donc valable depuis toutes les pages.
      markSecret("cyberpsychosis", { delay: 4000 });
      import("./cyberpsychosis.js")
        .then((module) => module.startCyberpsychosis())
        .catch((error) => console.error("[cyberpsychosis]", error));
    }
  });

  // Au chargement : la traînée est remise si elle était activée, et l'économiseur d'écran surveille l'inactivité.
  import("./trail.js").then((module) => module.restoreTrail()).catch((error) => console.error("[trail]", error));
  import("./nightcity.js").then((module) => module.watchIdle()).catch((error) => console.error("[nightcity]", error));

  // Retour arrière du navigateur : la page revient telle quelle, on retire le message.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || !overlay) return;
    window.clearTimeout(timer);
    overlay.remove();
    overlay = null;
  });
}

if (typeof document !== "undefined") init();
