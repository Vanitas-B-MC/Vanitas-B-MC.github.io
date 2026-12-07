// js/jukebox.js — le jukebox de l'arcade (bouton ♫ à côté de « Musique »). Chargé au premier clic.
// Il pilote la musique générée de music.js : lecture / pause, volume, station précédente / suivante, et la liste des
// stations. « Auto » suit le thème du site ; les morceaux des thèmes secrets se débloquent quand on a trouvé le thème
// (tableau des secrets) ou quand le thème est actif. Un visualiseur dessine le spectre en direct.
// La fenêtre reste ouverte quand on change de jeu ; Échap ou × la ferment.

import { STATIONS } from "./music.js";
import { foundSecrets } from "./secrets.js";

let panel = null;

const STYLE = `
.jb { position: fixed; right: 16px; bottom: 16px; z-index: 900; width: min(360px, calc(100vw - 32px)); max-height: calc(100vh - 32px); display: flex; flex-direction: column;
  color: var(--text, #e8e8f2); background: rgba(6, 6, 14, .96); border: 1px solid var(--cyan, #00f0ff); box-shadow: 0 0 34px -10px var(--cyan, #00f0ff);
  font-family: var(--font-mono, ui-monospace, Consolas, monospace); font-size: 13px; }
.jb-head { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--line-strong, rgba(255,255,255,.15)); letter-spacing: .16em; text-transform: uppercase; font-size: 11px; color: var(--cyan, #00f0ff); }
.jb-head span { flex: 1; }
.jb-x { background: none; border: 1px solid var(--pink, #ff2a6d); color: var(--pink, #ff2a6d); font: inherit; padding: 1px 8px; cursor: pointer; }
.jb-now { padding: 10px 12px 4px; }
.jb-now strong { display: block; font-family: var(--font-display, sans-serif); font-size: 20px; letter-spacing: .04em; color: var(--yellow, #fcee0a); }
.jb-now small { color: var(--muted, #8a91a8); }
.jb-viz { display: block; width: 100%; height: 64px; padding: 0 12px; box-sizing: border-box; }
.jb-ctrl { display: flex; align-items: center; gap: 6px; padding: 6px 12px 10px; }
.jb-ctrl button { min-width: 38px; height: 34px; color: var(--text, #fff); background: #10101a; border: 1px solid var(--line-strong, rgba(255,255,255,.2)); font: 700 15px inherit; cursor: pointer; }
.jb-ctrl button:hover { border-color: var(--cyan, #00f0ff); color: var(--cyan, #00f0ff); }
.jb-ctrl .jb-play { min-width: 64px; background: var(--cyan, #00f0ff); color: #000; border-color: var(--cyan, #00f0ff); }
.jb-ctrl input { flex: 1; min-width: 60px; accent-color: var(--cyan, #00f0ff); }
.jb-list { list-style: none; margin: 0; padding: 4px 0; overflow-y: auto; border-top: 1px solid var(--line-strong, rgba(255,255,255,.15)); }
.jb-list { max-height: 260px; }
.jb-list button { display: grid; grid-template-columns: 18px 1fr auto; gap: 8px; width: 100%; padding: 7px 12px; text-align: left; color: var(--text, #e8e8f2); background: none; border: 0; font: inherit; cursor: pointer; }
.jb-list button:hover:not(:disabled) { background: rgba(0, 240, 255, .08); }
.jb-list button[aria-pressed="true"] { color: var(--yellow, #fcee0a); }
.jb-list button:disabled { color: #5b6075; cursor: not-allowed; }
.jb-list small { display: block; color: var(--muted, #8a91a8); font-size: 11px; }
.jb-list .jb-bpm { color: var(--muted, #8a91a8); font-size: 11px; align-self: center; }
.jb-sep { padding: 10px 12px 4px; color: var(--cyan, #00f0ff); font-size: 10px; letter-spacing: .16em; text-transform: uppercase; border-top: 1px dashed var(--line-strong, rgba(255,255,255,.15)); margin-top: 4px; }
`;

export function toggleJukebox(music) {
  if (panel) { panel.close(); return; }
  panel = openJukebox(music);
}

function openJukebox(music) {
  if (!document.getElementById("jb-style")) {
    const st = document.createElement("style");
    st.id = "jb-style";
    st.textContent = STYLE;
    document.head.append(st);
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const box = el("section", "jb");
  box.setAttribute("aria-label", "Jukebox de l'arcade");
  const head = el("div", "jb-head");
  const close = el("button", "jb-x", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Fermer le jukebox");
  head.append(el("span", "", "♫ Jukebox néon"), close);
  const now = el("div", "jb-now");
  now.setAttribute("aria-live", "polite");
  const viz = el("canvas", "jb-viz");
  viz.setAttribute("aria-hidden", "true");
  const ctrl = el("div", "jb-ctrl");
  const prev = el("button", "", "⏮"); prev.type = "button"; prev.setAttribute("aria-label", "Station précédente");
  const play = el("button", "jb-play"); play.type = "button";
  const next = el("button", "", "⏭"); next.type = "button"; next.setAttribute("aria-label", "Station suivante");
  const vol = el("input"); vol.type = "range"; vol.min = "0"; vol.max = "100"; vol.setAttribute("aria-label", "Volume");
  ctrl.append(prev, play, next, vol);
  const list = el("ul", "jb-list");
  box.append(head, now, viz, ctrl, list);
  document.body.append(box);

  const unlocked = (s) => {
    if (!s.secret) return true;
    if (foundSecrets()[s.secret]) return true;
    return document.documentElement.classList.contains(s.secret.replace("theme-", ""));
  };
  const all = () => [...STATIONS, ...(music.userStations || [])];
  const available = () => all().filter(unlocked);
  const trackInfo = () => all().find((s) => s.id === music.track) || STATIONS[1];
  const fmtLen = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  function render() {
    const cur = music.station;
    const info = trackInfo();
    now.replaceChildren(
      el("small", "", music.on ? (cur === "auto" ? "En cours · auto (thème du site)" : "En cours") : "En pause"),
      el("strong", "", info.name),
      el("small", "", info.user ? `${info.desc} · boucle de ${fmtLen(info.len)}` : `${info.desc} · ${info.bpm} BPM`));
    play.textContent = music.on ? "❚❚" : "▶";
    play.setAttribute("aria-label", music.on ? "Pause" : "Lecture");
    vol.value = String(Math.round(music.volume * 100));
    const users = music.userStations || [];
    // Un intertitre à chaque changement de rubrique (versions alternatives, classiques).
    const HEADINGS = { variant: "Versions alternatives (instruments du Studio)", classic: "Classiques" };
    const base = [];
    let group = null;
    for (const s of STATIONS) {
      if (s.group && s.group !== group) base.push({ heading: HEADINGS[s.group] });
      group = s.group || null;
      base.push(s);
    }
    const items = [...base, ...(users.length ? [{ heading: "Mes compositions (Studio Néon)" }] : []), ...users];
    list.replaceChildren(...items.map((s) => {
      if (s.heading) { const li = el("li", "jb-sep", s.heading); li.setAttribute("role", "presentation"); return li; }
      const open = unlocked(s);
      const b = el("button");
      b.type = "button";
      b.disabled = !open;
      b.setAttribute("aria-pressed", String(s.id === cur));
      const txt = el("span");
      if (open) txt.append(s.name, el("small", "", s.desc));
      else txt.append(s.variant ? "??? · trouve d'abord le thème d'origine" : "??? · thème secret à trouver");
      b.append(el("span", "", s.id === cur ? "▸" : open ? "" : "🔒"), txt, el("span", "jb-bpm", open ? (s.user ? fmtLen(s.len) : s.bpm ? `${s.bpm} bpm` : "auto") : ""));
      b.addEventListener("click", () => { music.setStation(s.id); if (!music.on) music.start(); render(); });
      const li = el("li");
      li.append(b);
      return li;
    }));
  }

  const step = (dir) => {
    const av = available().filter((s) => s.id !== "auto");
    const i = av.findIndex((s) => s.id === music.track);
    const target = av[(i + dir + av.length) % av.length];
    music.setStation(target.id);
    if (!music.on) music.start();
    render();
  };
  play.addEventListener("click", () => { music.toggle(); render(); });
  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  vol.addEventListener("input", () => music.setVolume(vol.value / 100));
  const unsub = music.subscribe(render);
  render();

  // Visualiseur : barres du spectre (ou une ligne calme quand c'est en pause).
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const vctx = viz.getContext("2d");
  let raf = 0;
  let bins = null;
  const draw = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = viz.clientWidth, hgt = viz.clientHeight;
    if (viz.width !== Math.round(w * dpr)) { viz.width = Math.round(w * dpr); viz.height = Math.round(hgt * dpr); }
    vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    vctx.clearRect(0, 0, w, hgt);
    const an = music.analyser;
    const css = getComputedStyle(document.documentElement);
    const c1 = css.getPropertyValue("--cyan").trim() || "#00f0ff";
    const c2 = css.getPropertyValue("--pink").trim() || "#ff2a6d";
    const n = 32;
    if (an) {
      bins ||= new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(bins);
    }
    const bw = (w - 24) / n;
    for (let i = 0; i < n; i++) {
      const v = an ? bins[Math.min(bins.length - 1, Math.floor(i * 1.6))] / 255 : 0.04;
      const bh = Math.max(2, v * (hgt - 6));
      const g = vctx.createLinearGradient(0, hgt, 0, hgt - bh);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      vctx.fillStyle = g;
      vctx.fillRect(12 + i * bw + 1, hgt - bh, bw - 2, bh);
    }
    raf = reduce ? 0 : requestAnimationFrame(draw);
  };
  draw();
  const slow = reduce ? setInterval(draw, 500) : 0;

  const onKey = (e) => { if (e.key === "Escape" && !e.defaultPrevented && document.activeElement && box.contains(document.activeElement)) api.close(); };
  document.addEventListener("keydown", onKey);
  close.addEventListener("click", () => api.close());
  const api = {
    close() {
      cancelAnimationFrame(raf);
      clearInterval(slow);
      unsub?.();
      document.removeEventListener("keydown", onKey);
      box.remove();
      panel = null;
      document.getElementById("jukebox-toggle")?.setAttribute("aria-expanded", "false");
    },
  };
  document.getElementById("jukebox-toggle")?.setAttribute("aria-expanded", "true");
  play.focus({ preventScroll: true });
  return api;
}
