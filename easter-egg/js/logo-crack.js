// easter-egg/js/logo-crack.js — le logo du site n'aime pas qu'on insiste.
// Cliquer vite et plusieurs fois sur le logo (en-tête du portfolio, de la veille, de l'arcade, de la 404) le fait
// trembler, puis se fissurer ; au 10e clic, il éclate en morceaux qui tombent au bas de l'écran avant de se recoller.
// Un simple clic garde son effet normal (le lien est suivi après un court instant, le temps de voir s'il en vient d'autres).

import { markSecret } from "./secrets.js";

const NEEDED = 10;
const GAP = 600;          // ms max entre deux clics de la série
const FOLLOW = 380;       // ms avant de suivre le lien après un clic isolé

const STYLE = `
.mc-logo-shake { animation: mc-logo-shake .12s linear infinite; }
@keyframes mc-logo-shake {
  0% { transform: translate(0, 0) rotate(0); }
  25% { transform: translate(calc(var(--k) * -2px), calc(var(--k) * 1px)) rotate(calc(var(--k) * -2deg)); }
  50% { transform: translate(calc(var(--k) * 2px), calc(var(--k) * -1px)) rotate(calc(var(--k) * 2deg)); }
  75% { transform: translate(calc(var(--k) * -1px), calc(var(--k) * -2px)) rotate(0); }
  100% { transform: translate(0, 0) rotate(0); }
}
.mc-logo-wrap { position: relative; display: inline-block; line-height: 0; }
.mc-logo-cracks { position: absolute; inset: 0; pointer-events: none; }
.mc-logo-shard { position: fixed; z-index: 2400; pointer-events: none; background-repeat: no-repeat; will-change: transform; }
@media (prefers-reduced-motion: reduce) { .mc-logo-shake { animation: none; outline: 1px dashed currentColor; } }
`;

export function watchLogo() {
  const links = [...document.querySelectorAll("a.logo, a.brand")].filter((a) => a.querySelector("img"));
  if (!links.length) return;
  if (!document.getElementById("mc-logo-style")) {
    const style = document.createElement("style");
    style.id = "mc-logo-style";
    style.textContent = STYLE;
    document.head.append(style);
  }
  for (const link of links) watch(link);
}

function watch(link) {
  const img = link.querySelector("img");
  let count = 0, last = 0, timer = 0, busy = false;

  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;   // nouvel onglet : comportement normal
    event.preventDefault();
    if (busy) return;
    const now = performance.now();
    count = now - last < GAP ? count + 1 : 1;
    last = now;
    clearTimeout(timer);
    feedback(img, count);
    if (count >= NEEDED) { count = 0; busy = true; shatter(img).then(() => { busy = false; }); return; }
    timer = setTimeout(() => {
      // la série s'arrête : le logo se calme, et un clic isolé suit le lien
      const single = count === 1;
      count = 0;
      feedback(img, 0);
      if (single) window.location.href = link.href;
    }, count === 1 ? FOLLOW : GAP);
  });
}

// Tremblement de plus en plus fort, puis des fissures dessinées par-dessus.
function feedback(img, count) {
  img.classList.toggle("mc-logo-shake", count >= 3);
  img.style.setProperty("--k", String(Math.max(0, count - 2) * 0.5));
  let wrap = img.parentElement.classList.contains("mc-logo-wrap") ? img.parentElement : null;
  if (count >= 6) {
    if (!wrap) {
      wrap = document.createElement("span");
      wrap.className = "mc-logo-wrap";
      img.replaceWith(wrap);
      wrap.append(img);
    }
    let svg = wrap.querySelector(".mc-logo-cracks");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "mc-logo-cracks");
      svg.setAttribute("viewBox", "0 0 40 40");
      svg.setAttribute("aria-hidden", "true");
      wrap.append(svg);
    }
    const paths = ["M20 2 L17 12 L23 18 L18 27 L21 38", "M2 16 L11 19 L17 12", "M38 22 L28 20 L23 18", "M9 34 L15 28 L18 27", "M31 6 L26 13 L23 18"];
    svg.innerHTML = paths.slice(0, count - 5).map((d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.2" stroke-linejoin="bevel" opacity=".9"/>`).join("");
  } else if (wrap) wrap.querySelector(".mc-logo-cracks")?.remove();
}

// Le logo éclate en morceaux qui tombent, rebondissent, puis reviennent se recoller.
function shatter(img) {
  markSecret("logo", { delay: 3800 });
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const r = img.getBoundingClientRect();
  img.classList.remove("mc-logo-shake");
  img.parentElement.querySelector(".mc-logo-cracks")?.remove();
  const N = 3;
  const pw = r.width / N, ph = r.height / N;
  const pieces = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const d = document.createElement("div");
    d.className = "mc-logo-shard";
    d.style.cssText = `left:${r.left + gx * pw}px;top:${r.top + gy * ph}px;width:${pw}px;height:${ph}px;` +
      `background-image:url("${img.currentSrc || img.src}");background-size:${r.width}px ${r.height}px;background-position:${-gx * pw}px ${-gy * ph}px;`;
    // bords irréguliers
    const j = () => (Math.random() * 10).toFixed(0);
    d.style.clipPath = `polygon(${j()}% 0, 100% ${j()}%, ${100 - j()}% 100%, 0 ${100 - j()}%)`;
    document.body.append(d);
    const cx = (gx + 0.5 - N / 2), cy = (gy + 0.5 - N / 2);
    pieces.push({ el: d, x: 0, y: 0, rot: 0, vx: cx * (90 + Math.random() * 160) + (Math.random() - 0.5) * 80, vy: -260 - Math.random() * 260 + cy * 60, vr: (Math.random() - 0.5) * 900, top: r.top + gy * ph, h: ph });
  }
  img.style.visibility = "hidden";

  if (reduce) {
    for (const p of pieces) { p.el.style.transition = "opacity .6s"; p.el.style.opacity = "0.35"; }
    return new Promise((res) => setTimeout(() => { pieces.forEach((p) => p.el.remove()); img.style.visibility = ""; res(); }, 1200));
  }

  // la page tremble un instant
  const root = document.documentElement;
  root.animate?.([{ transform: "translate(0,0)" }, { transform: "translate(-6px,3px)" }, { transform: "translate(5px,-4px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(0,0)" }], { duration: 320 });

  return new Promise((resolve) => {
    const start = performance.now();
    let last = start;
    const FALL = 2600, BACK = 750;
    const frame = (now) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const t = now - start;
      if (t < FALL) {
        for (const p of pieces) {
          p.vy += 1800 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          const floor = window.innerHeight - p.top - p.h;
          if (p.y > floor) { p.y = floor; p.vy *= -0.38; p.vx *= 0.7; p.vr *= 0.6; }
          p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`;
        }
        if (t > FALL - 16) for (const p of pieces) { p.fx = p.x; p.fy = p.y; p.fr = p.rot; }
        requestAnimationFrame(frame);
      } else if (t < FALL + BACK) {
        const k = (t - FALL) / BACK;
        const e = 1 - Math.pow(1 - k, 3);
        for (const p of pieces) {
          const fx = p.fx ?? p.x, fy = p.fy ?? p.y, fr = p.fr ?? p.rot;
          p.el.style.transform = `translate(${fx * (1 - e)}px, ${fy * (1 - e)}px) rotate(${fr * (1 - e)}deg)`;
        }
        requestAnimationFrame(frame);
      } else {
        pieces.forEach((p) => p.el.remove());
        img.style.visibility = "";
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}
