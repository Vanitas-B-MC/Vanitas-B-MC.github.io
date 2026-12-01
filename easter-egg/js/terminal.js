// easter-egg/js/terminal.js — code secret « terminal » : un faux terminal Linux s'ouvre par-dessus la page.
// Chargé seulement quand on tape le code (voir secret-code.js). Marche sur le portfolio, la veille et l'arcade.
//
// Les commandes lisent le vrai contenu du portfolio (content/data.js) et de la veille (content/veille.json).
// Il y a aussi une petite chasse au trésor : des indices chiffrés dans ~/secrets, un .bash_history caché,
// un mot de passe pour « sudo su » et un drapeau dans /root. Échap, « exit » ou la croix ferment le terminal.

import { portfolio as data } from "../../content/data.js";
import { THEMES, currentTheme, setTheme } from "../../js/theme.js";

const ROOT = new URL("../../", import.meta.url);           // racine du site, quelle que soit la page
const site = (path) => new URL(path, ROOT).href;
const SAVE = "mc-terminal";
const PASSWORD = "edgerunner";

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
      `Catégorie : ${p.category || "—"}${p.status === "completed" ? " · terminé" : p.status === "in-progress" ? " · en cours" : ""}`,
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
.mc-term-matrix { position: absolute; inset: 0; width: 100%; height: 100%; }
@keyframes mc-term-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .mc-term { animation: none; } }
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

  const home = () => (root ? "root" : "mathieu");
  const pathText = () => (root && !cwd.length ? "/root" : `~${cwd.length ? "/" + cwd.join("/") : ""}`);
  function setPrompt() {
    win.classList.toggle("mc-term-root", root);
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
      print([{ text: "flag.txt", cls: "mc-term-hl" }]);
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
    if (arg === "/root/flag.txt" || (root && !cwd.length && arg === "flag.txt")) {
      if (!root) { print("cat: /root/flag.txt: Permission non accordée", "mc-term-err"); return; }
      print("FLAG{tu-es-un-vrai-netrunner}", "mc-term-hl");
      print("Bravo, tu as trouvé le drapeau du terminal. Peu de gens arrivent jusqu'ici.", "mc-term-ok");
      const s = load(); s.flag = true; store(s);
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
    whoami: { desc: "qui suis-je ?", run: () => print(root ? "root (attention, tu as tous les droits)" : `${data.fullName} — ${data.hero?.tagline || ""}`) },
    neofetch: { desc: "fiche système", run: neofetch },
    ls: { desc: "lister un dossier (-a : fichiers cachés)", run: ls },
    cd: { desc: "changer de dossier", run: ([a]) => {
      if (!a || a === "~") { cwd = []; return; }
      if (a === "/root") { if (!root) print("cd: /root: Permission non accordée", "mc-term-err"); else cwd = []; return; }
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
      if (root) { root = false; cwd = []; print("déconnexion de root", "mc-term-dim"); return; }
      shut();
    } },
    rm: { hidden: true, run: (args) => print(args.join(" ").includes("-rf") ? "Bien essayé, choom. Le portfolio est en lecture seule." : "rm : permission refusée (et c'est mieux comme ça).", "mc-term-err") },
    ping: { hidden: true, run: ([a = "night-city"]) => { for (let i = 0; i < 3; i++) print(`64 octets de ${a} : icmp_seq=${i + 1} ttl=77 temps=${(7 + Math.random() * 20).toFixed(1)} ms`); } },
    vim: { hidden: true, run: () => print("Personne ne sait comment quitter vim. Ici, on reste sur cat.", "mc-term-dim") },
    nano: { hidden: true, run: () => print("Éditeur indisponible : le portfolio est en lecture seule.", "mc-term-dim") },
  };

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
    const cmd = COMMANDS[name.toLowerCase()];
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
