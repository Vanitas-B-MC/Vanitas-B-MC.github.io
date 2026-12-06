// easter-egg/js/secrets.js — tableau des secrets trouvés, partagé par tout le site.
// Chaque easter egg appelle markSecret("id") quand on le découvre : une petite notification s'affiche
// (« Secret trouvé · 7 / 27 ») et la découverte est gardée dans le navigateur (localStorage « mc-secrets »).
// Le tableau complet s'ouvre en tapant « secrets » n'importe où, ou avec la commande « secrets » du terminal.
// Les secrets pas encore trouvés restent masqués (« ??? ») avec seulement un indice.

const KEY = "mc-secrets";

// [id, nom, indice, groupe]
export const SECRETS = [
  ["arcade", "La salle d'arcade", "Un adjectif anglais qui veut dire « génial », tapé n'importe où.", "Pages cachées"],
  ["supersecret", "Crypte Néon", "Deux fois plus secret que secret… depuis l'arcade.", "Pages cachées"],
  ["personnage", "Néonville", "Le nom de l'onglet où l'on habille son avatar, tapé dans l'arcade.", "Pages cachées"],
  ["badapple", "Bad Apple", "Une pomme pas très gentille, en anglais.", "Pages cachées"],
  ["404", "Signal perdu", "Va là où il n'y a rien.", "Pages cachées"],
  ["theme-edgerunners", "Thème Edgerunners", "Ce que tu es, quand tu vis à fond à Night City.", "Thèmes"],
  ["theme-neon", "Thème Néon", "Quatre lettres qui brillent.", "Thèmes"],
  ["theme-blackwall", "Thème Blackwall", "Le mur qui protège le Net.", "Thèmes"],
  ["theme-arasaka", "Thème Arasaka", "La corpo japonaise la plus puissante.", "Thèmes"],
  ["theme-militech", "Thème Militech", "Les marchands d'armes.", "Thèmes"],
  ["theme-afterlife", "Thème Afterlife", "Le bar des légendes.", "Thèmes"],
  ["theme-braindance", "Thème Braindance", "Revivre les souvenirs d'un autre.", "Thèmes"],
  ["theme-dogtown", "Thème Dogtown", "Le quartier sans loi.", "Thèmes"],
  ["theme-chatquipue", "Thème Chat qui pue", "Une private joke qui sent fort.", "Thèmes"],
  ["theme-wilds", "Thème Wilds", "Les terres sauvages, en anglais, là où l'on chasse les monstres.", "Thèmes"],
  ["theme-terraria", "Thème Terraria", "Le monde en 2D où l'on creuse, en un seul mot.", "Thèmes"],
  ["theme-eldenring", "Thème Elden Ring", "L'anneau d'Elden, en anglais et sans espace.", "Thèmes"],
  ["theme-balatro", "Thème Balatro", "Le roguelike de poker et de jokers.", "Thèmes"],
  ["theme-deadcells", "Thème Dead Cells", "Des cellules mortes, en anglais et sans espace.", "Thèmes"],
  ["trail", "Traînée néon", "Ce que laisse une comète derrière elle, en anglais.", "Effets"],
  ["nightcity", "Night City la nuit", "Le nom de la ville… ou ne touche plus à rien pendant 10 minutes.", "Effets"],
  ["cyberpsychosis", "Cyberpsychose", "Trop d'implants, et la page craque.", "Effets"],
  ["konami", "Code Konami", "Haut, haut, bas, bas…", "Effets"],
  ["snow", "Neige néon", "En décembre il neige sur le site. Le mot qui la décrit sert aussi d'interrupteur.", "Effets"],
  ["barcode", "Identité alternative", "Clique plusieurs fois sur quelque chose de très administratif.", "Effets"],
  ["console", "Derrière le mur", "Les développeurs ouvrent toujours la console (F12).", "Effets"],
  ["capri", "Engramme errant", "Réveille l'IA du terminal, puis attends qu'elle passe sur une page… et réponds-lui.", "Effets"],
  ["terminal", "NET//SH", "Le nom de l'outil préféré des développeurs, tapé n'importe où.", "Terminal"],
  ["flag", "Le drapeau", "root, un mot de passe, et un fichier dans /root.", "Terminal"],
  ["blackwall-breach", "Éjecté du mur", "Il y a un dossier interdit dans /root.", "Terminal"],
  ["capri-wake", "Réveil de Capri", "Un engramme exécutable dans /root.", "Terminal"],
  ["capri-blackwall", "Capri face au mur", "Emmène quelqu'un là où il ne faut pas.", "Terminal"],
];

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
}
function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* navigation privée : tant pis */ }
}

export const foundSecrets = () => load().found || {};
export const secretCount = () => {
  const found = foundSecrets();
  return { found: SECRETS.filter(([id]) => found[id]).length, total: SECRETS.length };
};

// Note une découverte. Renvoie true si c'est la première fois.
export function markSecret(id, opts = {}) {
  if (!SECRETS.some(([sid]) => sid === id)) return false;
  const data = load();
  data.found ||= {};
  if (data.found[id]) return false;
  data.found[id] = Date.now();
  save(data);
  const { found, total } = secretCount();
  const name = SECRETS.find(([sid]) => sid === id)[1];
  // Laisse l'effet du secret s'afficher d'abord.
  window.setTimeout(() => {
    toast(`Secret trouvé : ${name}`, `${found} / ${total}`);
    if (found === total) window.setTimeout(() => toast("NETRUNNER LÉGENDAIRE", "Tu as trouvé tous les secrets du site.", true), 2600);
  }, opts.delay ?? 1200);
  return true;
}

/* ---------- Affichage ---------- */

const STYLE = `
.mc-sec-toast { position: fixed; right: 18px; bottom: 18px; z-index: 2600; display: grid; gap: 2px; min-width: 240px; padding: 12px 16px;
  color: #fff; background: rgba(6, 6, 14, .94); border: 1px solid var(--yellow, #fcee0a); box-shadow: 0 0 24px -6px var(--yellow, #fcee0a);
  font-family: var(--font-mono, ui-monospace, Consolas, monospace); font-size: 13px; letter-spacing: .06em; animation: mc-sec-in .3s ease both; }
.mc-sec-toast b { color: var(--yellow, #fcee0a); font-size: 11px; letter-spacing: .2em; text-transform: uppercase; }
.mc-sec-toast.is-legend { border-color: #ff4fd8; box-shadow: 0 0 40px -6px #ff4fd8; }
.mc-sec-toast.is-legend b { color: #ff4fd8; }
.mc-sec-board { position: fixed; inset: 0; z-index: 2500; display: grid; place-items: center; padding: 16px; background: rgba(2, 3, 8, .8); }
.mc-sec-win { width: min(760px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; padding: 22px 24px; color: #e8e8f2; background: #06070d;
  border: 1px solid var(--cyan, #00f0ff); box-shadow: 0 0 40px -10px var(--cyan, #00f0ff); font-family: var(--font-mono, ui-monospace, Consolas, monospace); }
.mc-sec-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 6px; }
.mc-sec-head h2 { margin: 0; font-family: var(--font-display, sans-serif); font-size: 28px; letter-spacing: .08em; text-transform: uppercase; color: var(--cyan, #00f0ff); }
.mc-sec-close { background: none; border: 1px solid #ff2a6d; color: #ff2a6d; font: 700 12px inherit; padding: 3px 9px; cursor: pointer; font-family: inherit; }
.mc-sec-bar { height: 8px; margin: 8px 0 16px; background: #15151f; border: 1px solid rgba(255,255,255,.15); }
.mc-sec-bar span { display: block; height: 100%; background: linear-gradient(90deg, var(--cyan, #00f0ff), #ff4fd8); }
.mc-sec-group { margin: 14px 0 6px; color: var(--yellow, #fcee0a); font-size: 12px; letter-spacing: .2em; text-transform: uppercase; }
.mc-sec-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.mc-sec-list li { display: grid; grid-template-columns: 22px 1fr; gap: 8px; padding: 5px 0; border-bottom: 1px dashed rgba(255,255,255,.1); font-size: 13px; }
.mc-sec-list .is-found strong { color: #5dffb0; }
.mc-sec-list small { display: block; color: #8a91a8; }
.mc-sec-list .is-hidden strong { color: #6f7590; letter-spacing: .3em; }
@keyframes mc-sec-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .mc-sec-toast { animation: none; } }
`;

function addStyle() {
  if (document.getElementById("mc-sec-style")) return;
  const style = document.createElement("style");
  style.id = "mc-sec-style";
  style.textContent = STYLE;
  document.head.append(style);
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

function toast(title, sub, legend = false) {
  addStyle();
  document.querySelectorAll(".mc-sec-toast").forEach((t) => t.remove());
  const t = el("div", `mc-sec-toast${legend ? " is-legend" : ""}`);
  t.setAttribute("role", "status");
  t.append(el("b", "", legend ? "Succès ultime" : "Secret trouvé"), el("span", "", title.replace(/^Secret trouvé : /, "")), el("small", "", sub));
  document.body.append(t);
  window.setTimeout(() => t.remove(), legend ? 6000 : 3800);
}

export function openSecretsBoard() {
  if (document.querySelector(".mc-sec-board")) return;
  addStyle();
  const found = foundSecrets();
  const { found: n, total } = secretCount();
  const wrap = el("div", "mc-sec-board");
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", "Secrets trouvés");
  const win = el("div", "mc-sec-win");
  const close = el("button", "mc-sec-close", "× fermer");
  close.type = "button";
  const head = el("div", "mc-sec-head");
  head.append(el("h2", "", `Secrets · ${n} / ${total}`), close);
  const bar = el("div", "mc-sec-bar");
  const fill = el("span");
  fill.style.width = `${(n / total) * 100}%`;
  bar.append(fill);
  win.append(head, el("p", "", n === total ? "Tout est trouvé. Tu es un vrai netrunner." : "Les secrets pas encore trouvés restent masqués ; leur indice est en dessous."), bar);
  let group = null, list = null;
  for (const [id, name, hint, g] of SECRETS) {
    if (g !== group) { group = g; win.append(el("p", "mc-sec-group", g)); list = el("ul", "mc-sec-list"); win.append(list); }
    const li = el("li", found[id] ? "is-found" : "is-hidden");
    const text = el("div");
    text.append(el("strong", "", found[id] ? name : "???"), el("small", "", found[id] ? `trouvé le ${new Date(found[id]).toLocaleDateString("fr-FR")}` : `Indice : ${hint}`));
    li.append(el("span", "", found[id] ? "✓" : "·"), text);
    list.append(li);
  }
  wrap.append(win);
  document.body.append(wrap);
  const last = document.activeElement;
  const shut = () => { wrap.remove(); document.removeEventListener("keydown", onKey, true); if (last instanceof HTMLElement) last.focus({ preventScroll: true }); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); shut(); } };
  document.addEventListener("keydown", onKey, true);
  close.addEventListener("click", shut);
  wrap.addEventListener("pointerdown", (e) => { if (e.target === wrap) shut(); });
  close.focus();
}
