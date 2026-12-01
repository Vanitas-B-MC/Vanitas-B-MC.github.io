// Code secret « personnage » : taper ce mot au clavier dans l'arcade
// ouvre la page cachée easter-egg/personnage.html (Néonville, avec l'avatar de l'onglet Personnage).
// Même principe que secret-supersecret.js, indépendant des autres codes.
// Tout est dans un bloc : les scripts classiques partagent leurs noms globaux avec secret-supersecret.js.

(() => {
  const CODE = "personnage";
  const TARGET = "personnage.html";
  const RESET_DELAY = 2500; // ms sans frappe avant d'oublier les touches déjà tapées

  let buffer = "";
  let resetTimer = null;
  let opening = false;

  function isTyping(el) {
    return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }

  function openSecretPage() {
    if (opening) return;
    opening = true;

    const veil = document.createElement("div");
  veil.className = "secret-veil";
    veil.setAttribute("aria-hidden", "true");
    veil.textContent = "// NÉONVILLE — CHARGEMENT DE TA NOUVELLE VIE…";
    veil.style.cssText = [
      "position:fixed", "inset:0", "z-index:99999", "display:flex",
      "align-items:center", "justify-content:center", "background:#05050a",
      "color:#ff8ab0", "font:600 clamp(14px,3vw,22px) 'Share Tech Mono',monospace",
      "letter-spacing:.12em", "text-align:center", "padding:24px",
      "opacity:0", "transition:opacity .45s ease",
    ].join(";");
    document.body.appendChild(veil);
    requestAnimationFrame(() => { veil.style.opacity = "1"; });

    setTimeout(() => { window.location.href = TARGET; }, 750);
  }

  // Retour arrière : le navigateur restaure la page telle qu'on l'a quittée (cache « page précédente »),
  // voile compris. On l'enlève pour que l'arcade soit de nouveau utilisable.
  window.addEventListener("pageshow", () => {
    document.querySelectorAll(".secret-veil").forEach((el) => el.remove());
    opening = false;
    buffer = "";
  });

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    if (!event.key || event.key.length !== 1) return;

    // event.key (et non event.code) : le code fonctionne quelle que soit la disposition du clavier.
    buffer = (buffer + event.key.toLowerCase()).slice(-CODE.length);

    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { buffer = ""; }, RESET_DELAY);

    if (buffer === CODE) {
      buffer = "";
      openSecretPage();
    }
  });
})();
