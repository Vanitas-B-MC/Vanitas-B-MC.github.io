// easter-egg/js/snow.js — neige néon de saison, sur tout le site du 1er décembre au 6 janvier.
// Les flocons prennent les couleurs du thème actif (cyan, rose, jaune…) et brillent un peu ; certains sont de vrais
// flocons à six branches, d'autres de simples points. Ils s'écartent du curseur et dérivent avec un léger vent.
// - Taper « neige » n'importe où l'arrête ou la relance (le choix est mémorisé) ; hors saison, ça la lance pour la visite.
// - Dans l'arcade, elle ne tombe que sur l'accueil, pas pendant qu'on joue.
// - Rien du tout si le visiteur a demandé de réduire les animations.

const KEY = "mc-snow";
let snow = null;

export function inSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

const pref = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const setPref = (v) => { try { localStorage.setItem(KEY, v); } catch { /* rien */ } };
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Au chargement de la page : neige si c'est la saison et qu'on ne l'a pas coupée.
export function initSnow() {
  if (reduced() || !inSeason() || pref() === "off") return;
  start();
}

// Code « neige » : coupe ou relance. Renvoie true si la neige tombe après l'appel.
export function toggleSnow() {
  if (snow) { stop(); setPref("off"); return false; }
  if (reduced()) return false;
  if (inSeason()) setPref("on");
  start();
  return true;
}

function start() {
  if (snow) return;
  const canvas = document.createElement("canvas");
  canvas.className = "mc-snow";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60;";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const mouse = { x: -999, y: -999 };
  const onMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
  window.addEventListener("pointermove", onMove, { passive: true });

  let W = 0, H = 0, dpr = 1;
  const flakes = [];
  let colors = [];
  const readColors = () => {
    const css = getComputedStyle(document.documentElement);
    colors = ["--cyan", "--pink", "--yellow"].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
    if (!colors.length) colors = ["#00f0ff", "#ff2a6d", "#fcee0a"];
    colors.push("#ffffff");
  };
  const newFlake = (top) => ({
    x: Math.random() * W,
    y: top ? -10 - Math.random() * 40 : Math.random() * H,
    r: 1 + Math.random() * 2.6,
    vy: 22 + Math.random() * 38,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.6 + Math.random() * 1.2,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 1.2,
    star: Math.random() < 0.3,
    c: Math.floor(Math.random() * 4),
    a: 0.45 + Math.random() * 0.5,
    push: 0,
  });
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const want = Math.min(150, Math.round((W * H) / 11000));
    while (flakes.length < want) flakes.push(newFlake(false));
    flakes.length = want;
  };
  resize();
  readColors();
  window.addEventListener("resize", resize);
  window.addEventListener("mc-theme", readColors);

  // Dans l'arcade : seulement sur l'accueil (aucune vue de jeu ouverte).
  const hidden = () => document.hidden || !!document.querySelector(".game-view:not([hidden])");

  let last = performance.now(), raf = 0, wind = 0, windT = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (hidden()) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    windT += dt * 0.15;
    wind = Math.sin(windT) * 14 + Math.sin(windT * 2.7) * 6;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.sway += f.swaySpeed * dt;
      let vx = wind + Math.sin(f.sway) * 12;
      // le curseur écarte les flocons
      const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 80 && d > 0.1) { const k = (1 - d / 80) * 260; vx += (dx / d) * k; f.y += (dy / d) * k * dt * 0.5; }
      f.x += vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.y > H + 12) Object.assign(f, newFlake(true));
      if (f.x < -20) f.x = W + 10; else if (f.x > W + 20) f.x = -10;
      const col = colors[f.c % colors.length];
      ctx.globalAlpha = f.a;
      ctx.shadowColor = col;
      ctx.shadowBlur = f.r * 3;
      if (f.star) {
        // flocon à six branches
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        const L = f.r * 2.4;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = f.rot + (i * Math.PI) / 3;
          ctx.moveTo(f.x - Math.cos(a) * L, f.y - Math.sin(a) * L);
          ctx.lineTo(f.x + Math.cos(a) * L, f.y + Math.sin(a) * L);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  };
  raf = requestAnimationFrame(frame);

  snow = {
    stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mc-theme", readColors);
      canvas.remove();
    },
  };
}

function stop() {
  snow?.stop();
  snow = null;
}
