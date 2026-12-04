// Bad Apple en ASCII : la vidéo (badapple/video.mp4, muette, cachée) est lue en direct,
// chaque image est réduite dans un petit canvas puis convertie en caractères.
// La musique (badapple/musique.mp3) sert d'horloge : la vidéo se recale dessus.
// Rien n'est téléchargé avant le clic sur « Lancer » (preload="none").

import("./secrets.js").then((m) => m.markSecret("badapple", { delay: 800 })).catch(() => {});

const RAMP = " .'`^,:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const SYNC_TOLERANCE = 0.12; // secondes d'écart tolérées entre image et musique

const $ = (id) => document.getElementById(id);
const screen = $("ba-screen");
const stage = $("ba-stage");
const overlay = $("ba-overlay");
const playBtn = $("ba-play");
const progress = $("ba-progress");
const video = $("ba-video");
const music = $("ba-music");

const sampler = document.createElement("canvas");
const sctx = sampler.getContext("2d", { willReadFrequently: true });

let cols = 0;
let rows = 0;
let charRatio = 0.6;   // largeur / hauteur d'un caractère, mesurée plus bas
let musicOk = true;    // passe à false si musique.mp3 est absent : on prend alors le son de la vidéo
let muted = false;
let started = false;
let raf = 0;

// ---------- mesure et taille de la grille ----------

function measureChar() {
  const probe = document.createElement("span");
  probe.textContent = "M".repeat(100);
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font-size:100px;line-height:1";
  probe.style.fontFamily = getComputedStyle(screen).fontFamily;
  document.body.appendChild(probe);
  const r = probe.getBoundingClientRect();
  charRatio = r.width / 100 / r.height || 0.6;
  probe.remove();
}

function layout() {
  const vw = video.videoWidth || 4;
  const vh = video.videoHeight || 3;
  const sw = stage.clientWidth;
  const sh = stage.clientHeight - 4;
  // Nombre de colonnes selon la place, pour garder un rendu lisible et rapide.
  cols = Math.max(48, Math.min(200, Math.floor(sw / 6)));
  rows = Math.max(16, Math.round((cols * (vh / vw)) * charRatio));
  // La police s'ajuste pour remplir l'écran sans déborder.
  const size = Math.min(sw / (cols * charRatio), sh / rows);
  screen.style.fontSize = `${Math.max(3, size).toFixed(2)}px`;
  sampler.width = cols;
  sampler.height = rows;
}

// ---------- conversion d'une image en texte ----------

function renderFrame() {
  if (!cols || video.readyState < 2) return;
  sctx.drawImage(video, 0, 0, cols, rows);
  const px = sctx.getImageData(0, 0, cols, rows).data;
  const last = RAMP.length - 1;
  let out = "";
  for (let y = 0, i = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++, i += 4) {
      const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
      out += RAMP[Math.round(lum * last)];
    }
    out += "\n";
  }
  screen.textContent = out;
}

// ---------- horloge, synchro et boucle ----------

const clock = () => (musicOk ? music : video);

function tick() {
  raf = requestAnimationFrame(tick);
  if (musicOk && !music.paused && Math.abs(video.currentTime - music.currentTime) > SYNC_TOLERANCE) {
    video.currentTime = music.currentTime;
  }
  renderFrame();
  const c = clock();
  if (c.duration) progress.style.width = `${(100 * c.currentTime) / c.duration}%`;
}

async function play() {
  overlay.hidden = true;
  try {
    if (musicOk) await music.play().catch(() => { musicOk = false; });
    if (!musicOk) video.muted = muted;
    await video.play();
  } catch {
    showMessage("Signal introuvable", "La vidéo n'a pas pu être chargée.");
    return;
  }
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(tick);
}

function pause() {
  video.pause();
  music.pause();
  cancelAnimationFrame(raf);
}

function togglePause() {
  if (!started) return start();
  if (video.paused) play(); else pause();
}

function seek(delta) {
  const c = clock();
  if (!started || !c.duration) return;
  const t = Math.max(0, Math.min(c.duration - 0.1, c.currentTime + delta));
  music.currentTime = t;
  video.currentTime = t;
}

function finished() {
  pause();
  showMessage("FIN", "", "↻ Rejouer");
  music.currentTime = 0;
  video.currentTime = 0;
}

function showMessage(big, sub, btn) {
  overlay.querySelector(".ba-big").textContent = big;
  overlay.querySelector(".ba-sub").textContent = sub;
  playBtn.hidden = !btn;
  if (btn) playBtn.textContent = btn;
  overlay.hidden = false;
}

function start() {
  if (started) return play();
  started = true;
  playBtn.disabled = true;
  playBtn.textContent = "Chargement…";
  measureChar();
  video.preload = "auto";
  music.preload = "auto";
  video.load();
  music.load();
  video.addEventListener("loadeddata", () => {
    playBtn.disabled = false;
    layout();
    renderFrame();
    play();
  }, { once: true });
}

// ---------- erreurs (fichiers absents) ----------

video.addEventListener("error", () => {
  if (!started) return;
  cancelAnimationFrame(raf);
  music.pause();
  showMessage("SIGNAL PERDU", "La transmission n'est pas disponible pour le moment.");
});
music.addEventListener("error", () => {
  if (!started) return;
  musicOk = false;          // pas de musique : la vidéo sert d'horloge, avec son propre son
  video.muted = muted;
});
video.addEventListener("ended", finished);
music.addEventListener("ended", finished);

// ---------- commandes ----------

playBtn.addEventListener("click", () => (started ? play() : start()));

$("ba-invert").addEventListener("click", () => document.body.classList.toggle("ba-inverted"));

function toggleMute() {
  muted = !muted;
  music.muted = muted;
  if (!musicOk) video.muted = muted;
  $("ba-mute").textContent = `Son : ${muted ? "off" : "on"}`;
}
$("ba-mute").addEventListener("click", toggleMute);

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.requestFullscreen?.().catch(() => {});
}
$("ba-fs").addEventListener("click", toggleFullscreen);

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); togglePause(); }
  else if (k === "arrowleft") seek(-5);
  else if (k === "arrowright") seek(5);
  else if (k === "i") document.body.classList.toggle("ba-inverted");
  else if (k === "m") toggleMute();
  else if (k === "f") toggleFullscreen();
});

window.addEventListener("resize", () => { if (started) { layout(); renderFrame(); } });
document.addEventListener("fullscreenchange", () => setTimeout(() => { if (started) { layout(); renderFrame(); } }, 50));

// On met la page en pause quand on change d'onglet, pour ne pas perdre la synchro.
document.addEventListener("visibilitychange", () => { if (document.hidden && started && !video.paused) pause(); });
