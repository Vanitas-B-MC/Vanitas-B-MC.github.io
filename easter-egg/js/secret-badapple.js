// Code secret « badapple » : taper ce mot au clavier ouvre easter-egg/badapple.html
// (l'animation en ASCII). Script indépendant des autres codes secrets.
// Il marche depuis n'importe quelle page : l'adresse est calculée à partir de ce fichier.

const CODE = "badapple";
const TARGET = new URL("../badapple.html", import.meta.url).href;
const RESET_DELAY = 2500; // ms sans frappe avant d'oublier les touches déjà tapées

let buffer = "";
let resetTimer = null;
let opening = false;

function isTyping(el) {
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function open() {
  if (opening) return;
  opening = true;
  const veil = document.createElement("div");
  veil.className = "secret-veil";
  veil.setAttribute("aria-hidden", "true");
  veil.textContent = "// CONVERSION DU SIGNAL EN ASCII…";
  veil.style.cssText = [
    "position:fixed", "inset:0", "z-index:99999", "display:flex",
    "align-items:center", "justify-content:center", "background:#000",
    "color:#fff", "font:600 clamp(14px,3vw,22px) 'Share Tech Mono',monospace",
    "letter-spacing:.12em", "text-align:center", "padding:24px",
    "opacity:0", "transition:opacity .45s ease",
  ].join(";");
  document.body.appendChild(veil);
  requestAnimationFrame(() => { veil.style.opacity = "1"; });
  setTimeout(() => { window.location.href = TARGET; }, 750);
}

// Retour arrière : on enlève le voile resté affiché par le cache du navigateur.
window.addEventListener("pageshow", () => {
  document.querySelectorAll(".secret-veil").forEach((el) => el.remove());
  opening = false;
  buffer = "";
});

window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
  if (!event.key || event.key.length !== 1) return;
  buffer = (buffer + event.key.toLowerCase()).slice(-CODE.length);
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => { buffer = ""; }, RESET_DELAY);
  if (buffer === CODE) {
    buffer = "";
    open();
  }
});
