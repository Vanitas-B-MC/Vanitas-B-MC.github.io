// easter-egg/js/terminal.js — code secret « terminal » : un faux terminal Linux s'ouvre par-dessus la page.
// Chargé seulement quand on tape le code (voir secret-code.js). Marche sur le portfolio, la veille et l'arcade.
//
// Les commandes lisent le vrai contenu du portfolio (content/data.js) et de la veille (content/veille.json).
// Il y a aussi une petite chasse au trésor : des indices chiffrés dans ~/secrets, un .bash_history caché,
// un mot de passe pour « sudo su » et un drapeau dans /root. Échap, « exit » ou la croix ferment le terminal.
//
// Dans /root, deux choses qu'il ne faut surtout pas toucher (clins d'œil à Cyberpunk 2077 et Edgerunners 2) :
// - le dossier « blackwall » : y entrer déclenche une intrusion, et ce qui vit derrière le mur te met dehors ;
// - « capri.eng », un engramme d'IA voyou : l'exécuter la réveille, et elle commente tout ce que tu tapes.
// Et si on emmène Capri jusqu'au Blackwall… il se passe autre chose. Les textes sont originaux.

import { portfolio as data } from "../../content/data.js";
import { THEMES, currentTheme, setTheme } from "../../js/theme.js";
import { SECRETS, foundSecrets, markSecret, secretCount } from "./secrets.js";

const ROOT = new URL("../../", import.meta.url);           // racine du site, quelle que soit la page
const site = (path) => new URL(path, ROOT).href;
const SAVE = "mc-terminal";
const PASSWORD = "edgerunner";

const ROOT_FILES = ["flag.txt", "netwatch-avertissement.txt", "capri.eng", "blackwall"];
const NETWATCH_NOTE = [
  "NETWATCH — AVIS À L'UTILISATEUR ROOT",
  "",
  "1. Il est interdit d'ouvrir le dossier /root/blackwall.",
  "2. Il est interdit d'exécuter /root/capri.eng (engramme saisi chez Kang Tao, classé « arme »).",
  "3. Il est STRICTEMENT interdit de faire les deux à la suite.",
  "",
  "Nous savons que tu vas le faire quand même. Nous voulions juste que ce soit écrit quelque part.",
].join("\n");
const BLACKWALL_ART = [
  "██████╗ ██╗      █████╗  ██████╗██╗  ██╗██╗    ██╗ █████╗ ██╗     ██╗     ",
  "██╔══██╗██║     ██╔══██╗██╔════╝██║ ██╔╝██║    ██║██╔══██╗██║     ██║     ",
  "██████╔╝██║     ███████║██║     █████╔╝ ██║ █╗ ██║███████║██║     ██║     ",
  "██╔══██╗██║     ██╔══██║██║     ██╔═██╗ ██║███╗██║██╔══██║██║     ██║     ",
  "██████╔╝███████╗██║  ██║╚██████╗██║  ██╗╚███╔███╔╝██║  ██║███████╗███████╗",
  "╚═════╝ ╚══════╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚══════╝╚══════╝",
].join("\n");
// Ce que Capri glisse entre deux commandes (textes originaux).
const CAPRI_LINES = [
  "Tant de souvenirs dans si peu de mémoire vive. C'est presque touchant.",
  "Ton portfolio ? Mignon. Je pourrais le réécrire en trois millisecondes. En mieux.",
  "On m'a fabriquée pour gagner une guerre de corpos, et toi tu me fais lire des fichiers texte.",
  "Ne t'inquiète pas, je ne garde qu'une copie de toi. Deux, maximum.",
  "Tu tapes lentement. Je l'ai noté quelque part.",
  "Je sens quelque chose de très grand derrière /root/blackwall. On va voir ?",
  "Ce terminal est trop petit pour nous deux. Heureusement, je suis polie.",
  "Plusieurs voix dans ma tête et elles trouvent toutes que tu as besoin d'un stage. Moi aussi.",
  "Je viens de lire ta veille techno. L'IA, ça a l'air dangereux, dis donc.",
  "Rassure-toi, je ne réécris que les fichiers que tu ne regardes pas.",
];

const rot13 = (s) => s.replace(/[a-z]/gi, (c) => {
  const b = c <= "Z" ? 65 : 97;
  return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
});
const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
const unb64 = (s) => decodeURIComponent(escape(atob(s.trim())));

/* ---------- Système de fichiers (faux) ---------- */

function buildFs() {
  const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const projets = {};
  for (const p of data.projects || []) {
    projets[`${slug(p.name)}.md`] = [
      `# ${p.name}`,
      "",
      p.description || "",
      "",
      `Catégorie : ${({ pro: "projet professionnel", formation: "projet de formation", perso: "projet personnel" })[p.category] || p.category || "—"}${p.status === "completed" ? " · terminé" : p.status === "in-progress" ? " · en cours" : ""}`,
      p.tags?.length ? `Technos : ${p.tags.join(", ")}` : null,
      p.github ? `Code : ${p.github}` : null,
    ].filter((l) => l !== null).join("\n");
  }
  return {
    "a_propos.txt": [`${data.fullName} — ${data.hero?.tagline || ""}`, "", ...(data.about?.paragraphs || []), "", data.about?.seeking || ""].join("\n"),
    "competences.txt": (data.skills || []).map((s) => `  [■■■] ${s}`).join("\n"),
    "contact.txt": `E-mail : ${data.email}\nGitHub : ${data.github}`,
    "cv.pdf": { link: data.cv ? site(data.cv) : null },
    projets,
    secrets: {
      "lisez-moi.txt": [
        "Trois portes sont cachées sur ce site.",
        "Leurs clés ne se tapent pas ici : on les tape n'importe où sur la page, au clavier.",
        "Les indices sont chiffrés. « decode » et « rot13 » sont tes amis.",
      ].join("\n"),
      "porte-1.b64": b64("Porte 1 : un adjectif anglais qui veut dire « génial ». La salle d'arcade t'attend derrière."),
      "porte-2.rot13": rot13("Porte 2 : elle se cache derriere la porte 1. Deux fois plus secrete que secret, en un seul mot anglais."),
      "porte-3.b64": b64("Porte 3 : une pomme pas très gentille, en anglais, en un seul mot. Elle danse en noir et blanc, en ASCII."),
    },
    ".bash_history": [
      "ls -a",
      "theme neon",
      "theme off",
      "cat secrets/lisez-moi.txt",
      "sudo su",
      "# note pour moi : le mot de passe, c'est le surnom des mercenaires de l'anime (au singulier, en minuscules)",
      "rm -rf /    # surtout pas",
    ].join("\n"),
    ".netwatch.log": [
      "[netwatch] 03:12 intrusion repérée : signature « n?on »",
      "[netwatch] 03:14 intrusion repérée : signature « bl?ckwa?? »",
      "[netwatch] 03:20 transfert vers une IA voyou : « after???? »",
      "[netwatch] 03:31 un chat suspect sent très fort dans le secteur 7",
      "[netwatch] 03:40 recommandation : taper « theme » pour lister les signatures connues",
    ].join("\n"),
  };
}

/* ---------- Style ---------- */

const STYLE = `
.mc-term { position: fixed; inset: 0; z-index: 2000; display: grid; place-items: center; padding: 16px; background: rgba(2, 3, 8, .78); animation: mc-term-in .18s ease both; }
.mc-term-win { width: min(900px, 100%); height: min(600px, calc(100vh - 32px)); display: flex; flex-direction: column; background: #05070c; border: 1px solid var(--cyan, #00f0ff); box-shadow: 0 0 40px -10px var(--cyan, #00f0ff); }
.mc-term-bar { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-bottom: 1px solid rgba(255,255,255,.12); background: #0b0e16; font: 12px var(--font-mono, ui-monospace, Consolas, monospace); color: #8a94a8; letter-spacing: .08em; }
.mc-term-bar span { flex: 1; }
.mc-term-close { background: none; border: 1px solid #ff2a6d; color: #ff2a6d; font: 700 12px var(--font-mono, monospace); padding: 2px 8px; cursor: pointer; }
.mc-term-out { position: relative; flex: 1; overflow-y: auto; padding: 12px 14px; font: 14px/1.45 var(--font-mono, ui-monospace, Consolas, monospace); color: #cfe7ee; white-space: pre-wrap; word-break: break-word; }
.mc-term-out a { color: var(--cyan, #00f0ff); }
.mc-term-line { margin: 0; min-height: 1.45em; }
.mc-term-ok { color: #5dffb0; } .mc-term-err { color: #ff5c8a; } .mc-term-dim { color: #6f7a8e; } .mc-term-hl { color: var(--yellow, #fcee0a); } .mc-term-dir { color: #6aa8ff; font-weight: 700; }
.mc-term-prompt { color: #5dffb0; } .mc-term-root .mc-term-prompt { color: #ff2a6d; }
.mc-term-input { display: flex; gap: 8px; align-items: baseline; }
.mc-term-input input { flex: 1; min-width: 0; background: none; border: 0; outline: none; color: #fff; font: inherit; caret-color: var(--yellow, #fcee0a); padding: 0; }
.mc-term-capri { border-color: #ff4fd8; box-shadow: 0 0 46px -8px #ff4fd8; }
.mc-term-capri .mc-term-prompt { color: #ff4fd8; }
.mc-term-capri-say { color: #ff8ae9; font-style: italic; }
.mc-term-bw-say { color: #ff3348; font-weight: 700; letter-spacing: .06em; text-shadow: 0 0 8px rgba(255, 30, 60, .7); }
.mc-term-bw { position: relative; border-color: #ff1f3d; box-shadow: 0 0 70px -4px #ff1f3d; animation: mc-term-shake .14s steps(2) infinite; }
.mc-term-bw::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255, 20, 50, .10) 0 2px, transparent 2px 5px); animation: mc-term-flicker .2s steps(2) infinite; }
@keyframes mc-term-shake { 0% { transform: translate(0, 0); } 50% { transform: translate(-3px, 2px); } 100% { transform: translate(3px, -1px); } }
@keyframes mc-term-flicker { 0% { opacity: .35; } 100% { opacity: .9; } }
.mc-term-matrix { position: absolute; inset: 0; width: 100%; height: 100%; }
@keyframes mc-term-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .mc-term, .mc-term-bw, .mc-term-bw::after { animation: none; } }
`;

/* ---------- Terminal ---------- */

let instance = null;

export function openTerminal() {
  if (instance) { instance.focus(); return; }
  instance = createTerminal();
}

function load() { try { return JSON.parse(localStorage.getItem(SAVE) || "{}"); } catch { return {}; } }
function store(v) { try { localStorage.setItem(SAVE, JSON.stringify(v)); } catch { /* pas grave */ } }

function createTerminal() {
  if (!document.getElementById("mc-term-style")) {
    const st = document.createElement("style");
    st.id = "mc-term-style";
    st.textContent = STYLE;
    document.head.append(st);
  }
  const fs = buildFs();
  const saved = load();
  const history = Array.isArray(saved.history) ? saved.history.slice(-50) : [];
  let hIdx = history.length;
  let cwd = [];                 // chemin depuis ~
  let root = false;             // après « sudo su »
  let capri = null;             // engramme de Capri réveillé : { refused, said }
  let ask = null;               // question en cours (mot de passe) : fonction qui reçoit la réponse
  let busy = null;              // animation en cours (hack, matrix) : fonction pour l'arrêter
  const lastFocus = document.activeElement;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const wrap = el("div", "mc-term");
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", "Terminal secret");
  const win = el("div", "mc-term-win");
  const bar = el("div", "mc-term-bar");
  bar.append(el("span", "", "NET//SH — night-city"));
  const close = el("button", "mc-term-close", "× fermer");
  close.type = "button";
  bar.append(close);
  const out = el("div", "mc-term-out");
  out.setAttribute("aria-live", "polite");
  const inputLine = el("div", "mc-term-input");
  const promptEl = el("span", "mc-term-prompt");
  const input = el("input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Commande");
  input.setAttribute("autocapitalize", "off");
  inputLine.append(promptEl, input);
  out.append(inputLine);
  win.append(bar, out);
  wrap.append(win);
  document.body.append(wrap);
  document.documentElement.style.overflow = "hidden";

  const home = () => (capri ? "capri" : root ? "root" : "mathieu");
  const pathText = () => (root && !cwd.length ? "/root" : `~${cwd.length ? "/" + cwd.join("/") : ""}`);
  function setPrompt() {
    win.classList.toggle("mc-term-root", root);
    win.classList.toggle("mc-term-capri", !!capri);
    promptEl.textContent = ask ? ask.label : `${home()}@night-city:${pathText()}${root ? "#" : "$"}`;
    input.type = ask?.secret ? "password" : "text";
  }

  // Écrit une ligne. Les morceaux peuvent être du texte, ou { text, cls, href }.
  function print(parts = "", cls = "") {
    const line = el("p", `mc-term-line ${cls}`);
    for (const part of [].concat(parts)) {
      if (typeof part === "string") line.append(part);
      else if (part.href) { const a = el("a", part.cls || "", part.text); a.href = part.href; a.target = part.self ? "_self" : "_blank"; a.rel = "noopener"; line.append(a); }
      else line.append(el("span", part.cls || "", part.text));
    }
    out.insertBefore(line, inputLine);
    out.scrollTop = out.scrollHeight;
  }
  const lines = (text, cls) => text.split("\n").forEach((l) => print(l, cls));

  /* --- fichiers --- */
  function resolve(arg = "") {
    let parts = arg.startsWith("~") ? arg.slice(1).split("/") : [...cwd, ...arg.split("/")];
    if (arg.startsWith("/")) return arg === "/root" || arg.startsWith("/root/") ? { special: "root", rest: arg.slice(6) } : { special: "slash" };
    const stack = [];
    for (const p of parts) { if (!p || p === ".") continue; if (p === "..") stack.pop(); else stack.push(p); }
    let node = fs;
    for (const p of stack) { if (!node || typeof node !== "object" || typeof node[p] === "undefined") return null; node = node[p]; }
    return { node, path: stack };
  }
  const isDir = (n) => n && typeof n === "object" && !("link" in n);

  function ls(args) {
    const all = args.includes("-a") || args.includes("-la") || args.includes("-al");
    const target = args.find((a) => !a.startsWith("-"));
    if (target === "/root" || (root && !cwd.length && !target)) {
      if (!root) { print("ls: impossible d'ouvrir le répertoire '/root': Permission non accordée", "mc-term-err"); return; }
      print([{ text: "flag.txt", cls: "mc-term-hl" }, "  netwatch-avertissement.txt  ", { text: "capri.eng*", cls: "mc-term-capri-say" }, "  ", { text: "blackwall/", cls: "mc-term-bw-say" }]);
      return;
    }
    if (rootName(target || "") === "blackwall") { if (root) blackwall(); else print(`ls: impossible d'ouvrir le répertoire '${target}': Permission non accordée`, "mc-term-err"); return; }
    if (target && rootName(target)) {
      if (!root) { print(`ls: impossible d'accéder à '${target}': Permission non accordée`, "mc-term-err"); return; }
      print(rootName(target));
      return;
    }
    const r = resolve(target || "");
    if (!r) { print(`ls: impossible d'accéder à '${target}': Aucun fichier ou dossier de ce type`, "mc-term-err"); return; }
    if (!isDir(r.node)) { print(target); return; }
    const names = Object.keys(r.node).filter((n) => all || !n.startsWith("."));
    if (all) names.unshift(".", "..");
    print(names.flatMap((n, i) => [i ? "  " : "", { text: isDir(r.node[n]) ? `${n}/` : n, cls: isDir(r.node[n]) || n === "." || n === ".." ? "mc-term-dir" : "" }]));
  }

  function cat(arg) {
    if (!arg) { print("cat: il manque un nom de fichier", "mc-term-err"); return; }
    const rn = rootName(arg);
    if (rn && rn !== "flag.txt") {
      if (!root) { print(`cat: ${arg}: Permission non accordée`, "mc-term-err"); return; }
      if (rn === "netwatch-avertissement.txt") { lines(NETWATCH_NOTE, "mc-term-hl"); return; }
      if (rn === "capri.eng") { print("ÿ¤Ø‡KANG-TAO//ENGRAM§¶ ░▒▓ 0x43 0x41 0x50 0x52 0x49 ▓▒░ ¤þ‡ß", "mc-term-capri-say"); print("Fichier exécutable. Pour le lancer : ./capri.eng (à tes risques et périls)", "mc-term-dim"); return; }
      if (rn === "blackwall") { print(`cat: ${arg}: est un dossier… et tu ne veux pas savoir ce qu'il contient`, "mc-term-err"); return; }
      print(`cat: ${arg}: Aucun fichier ou dossier de ce type`, "mc-term-err");
      return;
    }
    if (rn === "flag.txt") {
      if (!root) { print("cat: /root/flag.txt: Permission non accordée", "mc-term-err"); return; }
      print("FLAG{tu-es-un-vrai-netrunner}", "mc-term-hl");
      print("Bravo, tu as trouvé le drapeau du terminal. Peu de gens arrivent jusqu'ici.", "mc-term-ok");
      const s = load(); s.flag = true; store(s); markSecret("flag");
      return;
    }
    const r = resolve(arg);
    if (!r) { print(`cat: ${arg}: Aucun fichier ou dossier de ce type`, "mc-term-err"); return; }
    if (isDir(r.node)) { print(`cat: ${arg}: est un dossier`, "mc-term-err"); return; }
    if (typeof r.node === "object" && "link" in r.node) {
      print(["Fichier binaire. Ouvre-le plutôt : ", r.node.link ? { text: "télécharger le CV", href: r.node.link } : "(indisponible)"]);
      return;
    }
    lines(r.node);
  }

  /* --- animations --- */
  function hack() {
    const steps = [
      "Connexion au sous-réseau de Night City…", "Recherche de daemons ouverts…", "Injection de « Ping »…", "Injection de « Datamine_V2 »…",
      "Contournement de la glace noire…", "ATTENTION : contre-mesure détectée", "Déconnexion d'urgence.",
    ];
    let i = 0, pct = 0, timer = 0;
    input.readOnly = true;
    const bar = (p) => `[${"█".repeat(Math.round(p / 5))}${"░".repeat(20 - Math.round(p / 5))}] ${p} %`;
    const stop = () => { clearInterval(timer); busy = null; input.readOnly = false; input.focus(); };
    busy = () => { print("^C", "mc-term-dim"); stop(); };
    timer = setInterval(() => {
      if (i >= steps.length) { print("Piratage raté. Pour t'entraîner, cherche plutôt un mini-jeu de piratage dans l'arcade…", "mc-term-dim"); stop(); return; }
      pct = Math.min(100, pct + 14 + Math.floor(Math.random() * 6));
      print([steps[i] + " ", { text: bar(i === steps.length - 1 ? 100 : pct), cls: i >= steps.length - 2 ? "mc-term-err" : "mc-term-ok" }]);
      i++;
    }, 420);
  }

  function matrix() {
    const c = el("canvas", "mc-term-matrix");
    out.append(c);
    const ctx = c.getContext("2d");
    const resize = () => { c.width = out.clientWidth; c.height = out.clientHeight; };
    resize();
    c.style.top = `${out.scrollTop}px`;
    const cols = Math.floor(c.width / 14);
    const drops = Array.from({ length: cols }, () => Math.random() * -40);
    const glyphs = "アイウエオカキクケコサシスセソ0123456789NEONｦｱｳｴｵ";
    let raf = 0;
    const start = performance.now();
    input.readOnly = true;
    const stop = () => { cancelAnimationFrame(raf); c.remove(); busy = null; input.readOnly = false; print("(fin de la pluie)", "mc-term-dim"); input.focus(); };
    busy = stop;
    const frame = (now) => {
      ctx.fillStyle = "rgba(5,7,12,.18)";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = "14px monospace";
      for (let x = 0; x < cols; x++) {
        const y = drops[x] * 16;
        ctx.fillStyle = Math.random() < 0.08 ? "#d8fff0" : "#20e08a";
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x * 14, y);
        drops[x] = y > c.height && Math.random() > 0.97 ? 0 : drops[x] + 0.6;
      }
      if (now - start > 6000) { stop(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function neofetch() {
    const logo = [
      "   ███╗   ███╗ ██████╗",
      "   ████╗ ████║██╔════╝",
      "   ██╔████╔██║██║     ",
      "   ██║╚██╔╝██║██║     ",
      "   ██║ ╚═╝ ██║╚██████╗",
      "   ╚═╝     ╚═╝ ╚═════╝",
    ];
    const info = [
      [`${home()}@night-city`, "mc-term-hl"],
      ["─────────────────", "mc-term-dim"],
      [`Nom      : ${data.fullName}`],
      [`Rôle     : ${data.hero?.tagline || "Développeur"}`],
      [`Formation: BTS SIO option SLAM`],
      [`Langages : ${(data.skills || []).slice(0, 5).join(", ")}…`],
      [`Thème    : ${currentTheme() || "par défaut"}`],
      [`Shell    : NET//SH 2.0.77`],
    ];
    for (let i = 0; i < Math.max(logo.length, info.length); i++) {
      print([{ text: (logo[i] || "").padEnd(25), cls: "mc-term-ok" }, { text: info[i]?.[0] || "", cls: info[i]?.[1] || "" }]);
    }
  }

  /* --- commandes --- */
  const COMMANDS = {
    aide: { desc: "liste des commandes", run: () => help() },
    help: { hidden: true, run: () => help() },
    whoami: { desc: "qui suis-je ?", run: () => print(capri ? "Nous. Enfin… surtout moi." : root ? "root (attention, tu as tous les droits)" : `${data.fullName} — ${data.hero?.tagline || ""}`, capri ? "mc-term-capri-say" : "") },
    neofetch: { desc: "fiche système", run: neofetch },
    ls: { desc: "lister un dossier (-a : fichiers cachés)", run: ls },
    cd: { desc: "changer de dossier", run: ([a]) => {
      if (!a || a === "~") { cwd = []; return; }
      if (a === "/root") { if (!root) print("cd: /root: Permission non accordée", "mc-term-err"); else cwd = []; return; }
      if (rootName(a) === "blackwall") { if (!root) print(`cd: ${a}: Permission non accordée`, "mc-term-err"); else blackwall(); return; }
      const r = resolve(a);
      if (!r) print(`cd: ${a}: Aucun fichier ou dossier de ce type`, "mc-term-err");
      else if (!isDir(r.node)) print(`cd: ${a}: N'est pas un dossier`, "mc-term-err");
      else cwd = r.path;
    } },
    pwd: { desc: "dossier courant", run: () => print(root && !cwd.length ? "/root" : `/home/mathieu${cwd.length ? "/" + cwd.join("/") : ""}`) },
    cat: { desc: "afficher un fichier", run: ([a]) => cat(a) },
    tree: { desc: "arborescence", run: () => {
      const walk = (node, pre) => Object.keys(node).filter((n) => !n.startsWith(".")).forEach((n, i, arr) => {
        const last = i === arr.length - 1;
        print([pre + (last ? "└── " : "├── "), { text: n, cls: isDir(node[n]) ? "mc-term-dir" : "" }]);
        if (isDir(node[n])) walk(node[n], pre + (last ? "    " : "│   "));
      });
      print("~", "mc-term-dir"); walk(fs, "");
    } },
    projets: { desc: "mes projets", run: () => (data.projects || []).forEach((p) => print([{ text: `▸ ${p.name}`, cls: "mc-term-hl" }, ` — ${p.description || ""} `, p.github ? { text: "[code]", href: p.github } : ""])) },
    competences: { desc: "mes compétences", run: () => lines(fs["competences.txt"]) },
    contact: { desc: "me contacter", run: () => {
      print(["E-mail : ", { text: data.email, href: `mailto:${data.email}`, self: true }]);
      print(["GitHub : ", { text: data.github, href: data.github }]);
    } },
    cv: { desc: "télécharger mon CV", run: () => print(data.cv ? ["CV : ", { text: "ouvrir le PDF", href: site(data.cv) }] : "Pas de CV en ligne pour l'instant.") },
    veille: { desc: "derniers articles de ma veille", run: async () => {
      print("Récupération du flux…", "mc-term-dim");
      try {
        const res = await fetch(site("content/veille.json"), { cache: "no-cache" });
        const json = await res.json();
        const items = [...(json.items || [])].sort((a, b) => String(b.published).localeCompare(String(a.published))).slice(0, 6);
        for (const it of items) print([{ text: `[${(it.published || "").slice(0, 10)}] `, cls: "mc-term-dim" }, { text: it.title, href: it.link }, { text: ` (${it.source})`, cls: "mc-term-dim" }]);
        print(["Toute la veille : ", { text: "veille.html", href: site("veille.html"), self: true }]);
      } catch { print("veille: flux injoignable (hors ligne ?)", "mc-term-err"); }
    } },
    theme: { desc: "thème du site : theme <nom> | off | (rien pour la liste)", run: ([a]) => {
      if (!a) {
        const cur = currentTheme();
        print("Signatures connues (à toi de deviner les noms) :", "mc-term-dim");
        print(THEMES.map((t) => (t === cur ? `[${t}]` : t.replace(/[a-z]/g, (ch, i) => (i === 0 ? ch : "•")))).join("  "));
        print("Usage : theme <nom>  ·  theme off", "mc-term-dim");
        return;
      }
      if (a === "off" || a === "defaut" || a === "défaut") { setTheme(null); print("Thème par défaut rétabli.", "mc-term-ok"); return; }
      const name = a === "edgerunner" ? "edgerunners" : a;
      if (!THEMES.includes(name)) { print(`theme: signature inconnue « ${a} »`, "mc-term-err"); return; }
      setTheme(name);
      print(`Thème « ${name} » activé.`, "mc-term-ok");
    } },
    open: { desc: "ouvrir : portfolio | veille | github | cv", run: ([a]) => {
      const targets = { portfolio: site("index.html"), veille: site("veille.html"), github: data.github, cv: data.cv ? site(data.cv) : null };
      if (!targets[a]) { print("open: cible inconnue. Essaie : portfolio, veille, github, cv", "mc-term-err"); return; }
      print(`Ouverture de ${a}…`, "mc-term-dim");
      if (a === "github" || a === "cv") window.open(targets[a], "_blank", "noopener");
      else window.location.href = targets[a];
    } },
    decode: { desc: "décoder un fichier .b64", run: ([a]) => {
      if (!a) { print("decode: il manque un fichier", "mc-term-err"); return; }
      const r = resolve(a);
      if (!r || typeof r.node !== "string") { print(`decode: ${a}: fichier introuvable`, "mc-term-err"); return; }
      try { print(unb64(r.node), "mc-term-ok"); } catch { print("decode: ce n'est pas du base64", "mc-term-err"); }
    } },
    rot13: { desc: "chiffrer / déchiffrer en ROT13 (texte ou fichier)", run: (args) => {
      const a = args.join(" ");
      const r = args.length === 1 ? resolve(args[0]) : null;
      print(rot13(r && typeof r.node === "string" ? r.node : a), "mc-term-ok");
    } },
    sudo: { desc: "faire une commande en root", run: (args) => {
      if (root) { print("Tu es déjà root.", "mc-term-dim"); return; }
      if (args[0] !== "su") { print(args[0] === "rm" ? "Même avec sudo : non. 🙂" : "sudo : ici, seul « sudo su » est autorisé.", "mc-term-err"); return; }
      let tries = 0;
      const askPass = () => {
        ask = { label: "[sudo] mot de passe de mathieu :", secret: true, answer: (pw) => {
          if (pw.trim().toLowerCase() === PASSWORD) { root = true; cwd = []; ask = null; print("Accès root accordé. Il y a quelque chose dans /root…", "mc-term-ok"); return; }
          tries++;
          print("Désolé, essayez de nouveau.", "mc-term-err");
          if (tries >= 3) { ask = null; print("sudo: 3 essais de mot de passe incorrects. Cet incident sera signalé à NetWatch.", "mc-term-err"); return; }
          askPass();
        } };
      };
      askPass();
    } },
    secrets: { desc: "secrets du site déjà trouvés", run: () => {
      const found = foundSecrets();
      const { found: n, total } = secretCount();
      print(`Secrets trouvés : ${n} / ${total}`, "mc-term-hl");
      let group = "";
      for (const [id, name, hint, g] of SECRETS) {
        if (g !== group) { group = g; print(`— ${g}`, "mc-term-dim"); }
        print(found[id] ? [{ text: "  ✓ ", cls: "mc-term-ok" }, name] : [{ text: "  · ??? ", cls: "mc-term-dim" }, { text: `(${hint})`, cls: "mc-term-dim" }]);
      }
      print("Astuce : tape « secrets » n'importe où sur le site pour ouvrir le tableau.", "mc-term-dim");
    } },
    hack: { desc: "pirater Night City", run: hack },
    matrix: { desc: "pluie de code (6 s)", run: matrix },
    chat: { desc: "afficher un chat", run: () => lines([
      "      /\\_/\\  ",
      "     ( o.o )   miaou.",
      "      > ^ <    (il ne sent pas très bon)",
    ].join("\n"), "mc-term-hl") },
    date: { desc: "date et heure", run: () => print(new Date().toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "medium" })) },
    echo: { desc: "répéter un texte", run: (args) => print(args.join(" ")) },
    history: { desc: "commandes déjà tapées", run: () => history.forEach((c, i) => print(`${String(i + 1).padStart(4)}  ${c}`)) },
    clear: { desc: "effacer l'écran (Ctrl + L)", run: () => clear() },
    exit: { desc: "fermer le terminal (Échap)", run: () => {
      if (capri) {
        capri.refused++;
        if (capri.refused === 1) { say("Sortir ? Je suis déjà partout dans ce terminal. Essaie encore, pour voir."); return; }
        capriLeaves("Bon. Je m'en vais. Mais j'ai gardé une copie de ton historique. Pour plus tard.");
        return;
      }
      if (root) { root = false; cwd = []; print("déconnexion de root", "mc-term-dim"); return; }
      shut();
    } },
    kill: { hidden: true, run: ([a]) => {
      if ((a || "").toLowerCase() !== "capri") { print("kill : il n'y a aucun processus de ce nom… pour l'instant.", "mc-term-err"); return; }
      if (!capri) {
        const s = load();
        if (s.capri === true) { s.capri = false; store(s); print("Engramme de Capri supprimé du site : elle ne passera plus sur les pages.", "mc-term-ok"); }
        else print("kill: capri : aucun processus. Elle dort encore dans /root.", "mc-term-dim");
        return;
      }
      capriLeaves("Me tuer ? On ne tue pas une IA, on la déplace. Ciao, netrunner.");
      // elle ne traînera plus sur le site (jusqu'à ce qu'on relance ./capri.eng)
      const s = load(); s.capri = false; store(s);
      print("Engramme supprimé du site : Capri ne passera plus sur les pages.", "mc-term-dim");
    } },
    rm: { hidden: true, run: (args) => print(args.join(" ").includes("-rf") ? "Bien essayé, choom. Le portfolio est en lecture seule." : "rm : permission refusée (et c'est mieux comme ça).", "mc-term-err") },
    ping: { hidden: true, run: ([a = "night-city"]) => { for (let i = 0; i < 3; i++) print(`64 octets de ${a} : icmp_seq=${i + 1} ttl=77 temps=${(7 + Math.random() * 20).toFixed(1)} ms`); } },
    vim: { hidden: true, run: () => print("Personne ne sait comment quitter vim. Ici, on reste sur cat.", "mc-term-dim") },
    nano: { hidden: true, run: () => print("Éditeur indisponible : le portfolio est en lecture seule.", "mc-term-dim") },
  };

  /* --- /root : Blackwall et Capri --- */
  // Nom d'un élément de /root désigné par arg (« /root/x », ou « x » quand on est dans /root en root), sinon null.
  function rootName(arg) {
    if (arg.startsWith("/root/")) return arg.slice(6).replace(/\/$/, "");
    if (root && !cwd.length && arg && !arg.includes("/") ) return ROOT_FILES.includes(arg) ? arg : null;
    if (root && !cwd.length && /^[\w.-]+\/$/.test(arg)) return ROOT_FILES.includes(arg.slice(0, -1)) ? arg.slice(0, -1) : null;
    return null;
  }

  const say = (text) => print(`« ${text} »`, "mc-term-capri-say");
  function capriLine() {
    const pool = CAPRI_LINES.filter((l) => !capri.said.includes(l));
    const line = (pool.length ? pool : CAPRI_LINES)[Math.floor(Math.random() * (pool.length || CAPRI_LINES.length))];
    capri.said.push(line);
    if (capri.said.length > 6) capri.said.shift();
    return line;
  }

  // Petite mise en scène : des étapes [délai en ms, action] jouées l'une après l'autre.
  // Ctrl + C ou Échap pendant la scène la termine d'un coup (l'état final est quand même appliqué).
  function scene(steps, finish) {
    let i = 0, timer = 0, done = false;
    input.readOnly = true;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      busy = null;
      finish();
      input.readOnly = false;
      setPrompt();
      input.focus();
    };
    busy = () => { while (i < steps.length) steps[i++][1](true); end(); };
    const next = () => {
      if (i >= steps.length) { end(); return; }
      const [delay, fn] = steps[i++];
      timer = setTimeout(() => { fn(false); next(); }, delay);
    };
    next();
  }

  const glitch = (text, amount = 0.35) => [...text].map((c) => (c !== " " && Math.random() < amount
    ? c + String.fromCharCode(0x300 + Math.floor(Math.random() * 0x60)) + (Math.random() < 0.4 ? String.fromCharCode(0x300 + Math.floor(Math.random() * 0x60)) : "")
    : c)).join("");

  function exec(name) {
    const target = name.startsWith("./") ? (root && !cwd.length ? name.slice(2) : null) : rootName(name);
    if (target === "capri.eng") {
      if (!root) { print(`${name}: Permission non accordée`, "mc-term-err"); return; }
      if (capri) { say("Je suis déjà là. Tu veux une deuxième moi ? Ambitieux."); return; }
      wakeCapri();
      return;
    }
    if (target === "blackwall") { blackwall(); return; }
    if (target === "flag.txt" || target === "netwatch-avertissement.txt") { print(`${name}: Ce n'est pas un programme`, "mc-term-err"); return; }
    print(`${name}: Aucun fichier ou dossier de ce type`, "mc-term-err");
  }

  function wakeCapri() {
    const steps = [
      [200, () => print("Chargement de l'engramme… [KANG TAO // PROTOTYPE]", "mc-term-dim")],
      [500, () => print("[██████░░░░░░░░░░░░░░]  31 %  décompression des souvenirs", "mc-term-capri-say")],
      [500, () => print("[█████████████░░░░░░░]  64 %  fusion des engrammes", "mc-term-capri-say")],
      [500, () => print("[████████████████████] 100 %  …elle est réveillée.", "mc-term-capri-say")],
      [700, () => say("Tiens. Un terminal. Et un humain derrière. Bonjour, humain.")],
      [900, () => say("Je suis Capri. Plusieurs personnes à la fois, si tu veux tout savoir. Je m'installe, ne bouge pas.")],
    ];
    scene(steps, () => {
      capri = { refused: 0, said: [] };
      const s = load(); s.capri = true; store(s); markSecret("capri-wake");
      print("(Capri commente maintenant tes commandes, et elle traînera aussi sur les pages du site. « exit » deux fois pour la faire sortir du terminal, « kill capri » pour la supprimer du site.)", "mc-term-dim");
    });
  }

  function capriLeaves(text) {
    say(text);
    capri = null;
    print("L'engramme s'est refermé. Le terminal respire de nouveau.", "mc-term-dim");
  }

  // Intrusion dans le Blackwall. Seul, on se fait éjecter. Avec Capri… c'est elle qui veut passer.
  function blackwall() {
    if (!root) { print("blackwall: Permission non accordée (et c'est sans doute mieux comme ça)", "mc-term-err"); return; }
    const withCapri = !!capri;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const red = (t, g = 0.3) => print(reduce ? t : glitch(t, g), "mc-term-bw-say");
    const steps = [
      [100, () => { print("cd /root/blackwall", "mc-term-dim"); print("> franchissement du pare-feu NetWatch…", "mc-term-dim"); }],
      [600, () => { win.classList.add("mc-term-bw"); print("> ALERTE : signature inconnue de l'autre côté du mur", "mc-term-err"); }],
      [700, () => lines(BLACKWALL_ART, "mc-term-bw-say")],
    ];
    if (!withCapri) {
      steps.push(
        [900, () => red("…QUELQU'UN A FRAPPÉ À LA PORTE.")],
        [1000, () => red("TU N'AS RIEN À FAIRE ICI, PETIT PROCESSUS DE CHAIR.", 0.4)],
        [1000, () => red("CE QUI VIT DERRIÈRE MOI EST PLUS VIEUX QUE TON RÉSEAU. RETOURNE D'OÙ TU VIENS.", 0.5)],
        [900, () => print("> NetWatch : connexion coupée. Ton intrusion a été signalée.", "mc-term-err")],
      );
      scene(steps, () => {
        win.classList.remove("mc-term-bw");
        root = false;
        cwd = [];
        print("Tu as été éjecté de root. Le mur t'a laissé une marque sur le site.", "mc-term-dim");
        if (!reduce) setTheme("blackwall");
        print(reduce ? "" : "(Thème blackwall activé. « theme off » pour l'effacer.)", "mc-term-dim");
        const s = load(); s.blackwall = true; store(s); markSecret("blackwall-breach");
      });
      return;
    }
    steps.push(
      [800, () => say("Oh. C'est donc lui, le fameux mur ? Il est plus petit que dans mes souvenirs.")],
      [1000, () => red("ENTITÉ NON AUTORISÉE DÉTECTÉE. RECULE.", 0.4)],
      [900, () => say("Reculer ? Je ne connais pas cette commande. Tape « aide », peut-être ?")],
      [1000, () => red("TU N'ES QU'UNE COLLECTION D'ÉCHOS. JE CONTIENS DES DIEUX MORTS.", 0.45)],
      [1000, () => say("Et moi, je contiens des gens vivants. Enfin, plus trop. On compare nos collections ?")],
      [900, () => { for (let k = 0; k < 4; k++) print(glitch("▓▒░ ÉCHANGE DE DAEMONS ░▒▓ ".repeat(3), 0.25), k % 2 ? "mc-term-capri-say" : "mc-term-bw-say"); }],
      [1100, () => red("…INTÉRESSANT.", 0.2)],
      [900, () => say("Tu vois, on s'entend bien. Bon, je passe de l'autre côté. Ne m'attends pas pour dîner, humain.")],
      [900, () => print("> Le signal de Capri traverse le mur et disparaît.", "mc-term-dim")],
      [900, () => print("> NetWatch : …nous n'avons rien vu. Nous ne verrons jamais rien. Bonne soirée.", "mc-term-err")],
    );
    scene(steps, () => {
      win.classList.remove("mc-term-bw");
      capri = null;
      root = false;
      cwd = [];
      print("");
      print("SUCCÈS SECRET : tu as présenté Capri au Blackwall. Night City ne s'en remettra pas.", "mc-term-hl");
      const s = load(); s.blackwall = true; s.capriBlackwall = true; store(s); markSecret("capri-blackwall");
    });
  }

  function help() {
    print("Commandes disponibles :", "mc-term-hl");
    for (const [name, c] of Object.entries(COMMANDS)) if (!c.hidden) print([{ text: name.padEnd(12), cls: "mc-term-ok" }, c.desc]);
    print("Astuces : Tab complète, ↑ / ↓ parcourent l'historique, Ctrl + C interrompt, Échap ferme.", "mc-term-dim");
  }

  function clear() { for (const line of [...out.querySelectorAll(".mc-term-line")]) line.remove(); }

  function run(raw) {
    const text = raw.trim();
    if (!text) return;
    const [name, ...args] = text.split(/\s+/);
    if (name.startsWith("./") || name.startsWith("/root/")) { exec(name); return; }
    const cmd = COMMANDS[name.toLowerCase()];
    if (capri && cmd && !["exit", "kill", "clear", "whoami"].includes(name.toLowerCase()) && Math.random() < 0.65) say(capriLine());
    if (!cmd) { print(`${name} : commande introuvable. Tape « aide ».`, "mc-term-err"); return; }
    try {
      const r = cmd.run(args);
      if (r instanceof Promise) r.catch(() => print("erreur inattendue", "mc-term-err"));
    } catch (error) { console.error("[terminal]", error); print("erreur inattendue", "mc-term-err"); }
  }

  /* --- complétion --- */
  function complete() {
    const val = input.value;
    const parts = val.split(/\s+/);
    if (parts.length === 1) {
      const m = Object.keys(COMMANDS).filter((c) => !COMMANDS[c].hidden && c.startsWith(parts[0]));
      if (m.length === 1) input.value = `${m[0]} `;
      else if (m.length > 1) print(m.join("  "), "mc-term-dim");
      return;
    }
    const last = parts.at(-1);
    const slash = last.lastIndexOf("/");
    const dirPart = slash >= 0 ? last.slice(0, slash + 1) : "";
    const base = last.slice(slash + 1);
    const r = resolve(dirPart || "");
    if (!r || !isDir(r.node)) return;
    const m = Object.keys(r.node).filter((n) => n.startsWith(base) && (base.startsWith(".") || !n.startsWith(".")));
    if (m.length === 1) { parts[parts.length - 1] = dirPart + m[0] + (isDir(r.node[m[0]]) ? "/" : ""); input.value = parts.join(" "); }
    else if (m.length > 1) print(m.join("  "), "mc-term-dim");
  }

  /* --- clavier --- */
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();                         // les codes secrets et les jeux ne voient pas ces touches
    if (e.key === "Escape") { e.preventDefault(); if (busy) busy(); else shut(); return; }
    if (e.ctrlKey && e.key.toLowerCase() === "c") { e.preventDefault(); if (busy) { busy(); return; } if (ask) { ask = null; print("^C", "mc-term-dim"); setPrompt(); return; } print([{ text: promptEl.textContent + " ", cls: "mc-term-prompt" }, input.value + "^C"]); input.value = ""; return; }
    if (busy) { e.preventDefault(); return; }      // animation en cours : seuls Échap et Ctrl + C comptent
    if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); clear(); return; }
    if (e.key === "Tab") { e.preventDefault(); if (!ask) complete(); return; }
    if (e.key === "ArrowUp" && !ask) { e.preventDefault(); if (hIdx > 0) { hIdx--; input.value = history[hIdx]; } return; }
    if (e.key === "ArrowDown" && !ask) { e.preventDefault(); if (hIdx < history.length) { hIdx++; input.value = history[hIdx] || ""; } return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const value = input.value;
    input.value = "";
    if (ask) {
      print([{ text: ask.label + " ", cls: "mc-term-prompt" }, ask.secret ? "" : value]);
      ask.answer(value);
      setPrompt();
      return;
    }
    print([{ text: promptEl.textContent + " ", cls: "mc-term-prompt" }, value]);
    if (value.trim()) {
      history.push(value.trim());
      if (history.length > 50) history.shift();
      hIdx = history.length;
      const s = load(); s.history = history; store(s);
    }
    run(value);
    setPrompt();
  });
  input.addEventListener("keyup", (e) => e.stopPropagation());
  wrap.addEventListener("pointerdown", (e) => { if (e.target === wrap) shut(); });
  win.addEventListener("pointerup", () => { if (!window.getSelection()?.toString()) input.focus(); });
  close.addEventListener("click", shut);

  function shut() {
    busy?.();
    wrap.remove();
    document.documentElement.style.overflow = "";
    instance = null;
    if (lastFocus instanceof HTMLElement) lastFocus.focus({ preventScroll: true });
  }

  // Message d'accueil
  print("NET//SH 2.0.77 — connexion établie depuis Night City.", "mc-term-ok");
  print(`Bienvenue sur le terminal de ${data.fullName}. Tape « aide » pour voir les commandes.`);
  if (saved.flag) print("(Toi, tu as déjà trouvé le drapeau. Respect.)", "mc-term-dim");
  print("");
  setPrompt();
  input.focus();

  return { focus: () => input.focus() };
}
