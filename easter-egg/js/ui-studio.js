// js/ui-studio.js — interface du Studio Néon : jouer du piano, de l'accordéon, de la batterie et des cordes
// au clavier, à la souris ou au doigt (plusieurs doigts à la fois), enregistrer jusqu'à 4 pistes, et relever
// des défis de rythme (les notes tombent, il faut les jouer au bon moment) qui rapportent des crédits.
//
// Le son est fabriqué par studio-audio.js ; les données (touches, accords, morceaux, score) sont dans studio.js.
// Les touches sont lues par leur position physique (event.code) : la disposition AZERTY ou QWERTY ne change rien.
// Quand le Studio est ouvert, il garde pour lui les touches qu'il utilise (les codes secrets ne se déclenchent
// donc pas par accident en jouant).

import { createStudioAudio, ACCORDION_REGISTERS, DRUMS } from "./studio-audio.js";
import {
  INSTRUMENTS, STRINGS, NOTE_KEYS, LOW_NOTE, HIGH_NOTE, DRUM_KEYS, AZERTY_LABELS, DIGITS, GUITAR_CHORDS, BASS_ROOTS,
  bassNotes, noteName, isBlack, SONGS, DRUM_SONGS, songById, judge, MISS_MS, comboMult, accuracy, starsFor, rewardFor,
  MAX_TRACKS, MAX_EVENTS, MAX_SONGS, MAX_SONG_EVENTS, totalStars, MAX_STARS
} from "./studio.js";
import { h, fmt, fmtShort, prefersReducedMotion, themeColor } from "./ui.js";

const HOLD_INSTS = new Set(["piano", "accordeon", "violon", "violoncelle"]);   // le son s'arrête quand on relâche
const LEAD_MS = 2200;                // temps de chute d'une note dans les défis
const STARS = (n) => "★".repeat(n) + "☆".repeat(3 - n);

export function createStudioUI(root, wallet) {
  const st = wallet.data.studio;
  const prefs = st.prefs;
  const audio = createStudioAudio();
  audio.setVolume(prefs.vol / 100);
  audio.setReverb((prefs.verb / 100) * 0.8);

  let active = false;
  let tab = "libre";                 // "libre" | "defis"
  let octave = prefs.octave;
  let sustain = false;
  const sustained = [];              // voix du piano gardées par la pédale
  const held = new Map();            // source ("k:KeyA", "p:3", "b:Digit1"…) -> { voices, keys, evs, pad }
  const labels = { ...AZERTY_LABELS };
  let colors = readColors();

  // Défis, enregistreur, métronome
  let challenge = null;
  let result = null;                 // dernier résultat affiché
  let recording = null;              // { slot, start, ev: [] }
  let playback = null;               // { start, loopLen, ptr: [], cycle }
  let loop = true;
  let exportMsg = "";                // message après un envoi au jukebox
  const metro = { on: false, next: 0, count: 0 };
  let schedTimer = 0;
  let raf = 0;
  const trails = [];                 // notes qui montent (jeu libre)
  const pops = [];                   // textes « Parfait ! » des défis
  const autoLit = new Map();         // touche/pad -> instant où l'éclairage automatique s'éteint
  const visQueue = [];               // éclairages à venir (lecture des pistes)

  function readColors() {
    return {
      a: themeColor("--yellow", "#fcee0a"),
      b: themeColor("--cyan", "#00f0ff"),
      c: themeColor("--pink", "#ff2a6d"),
      text: themeColor("--text", "#ecedf5"),
      muted: themeColor("--muted", "#a3a3bb"),
      line: themeColor("--line", "#2b2b3d"),
      bg: themeColor("--bg", "#07070b")
    };
  }

  // Disposition réelle du clavier, si le navigateur sait la donner (Chrome, Edge) : les étiquettes suivent.
  try {
    navigator.keyboard?.getLayoutMap?.().then((map) => {
      for (const code of Object.keys(labels)) {
        if (code === "Space" || code.startsWith("Digit")) continue;
        const ch = map.get(code);
        if (ch) labels[code] = ch.toUpperCase();
      }
      renderInstrument();
    }).catch(() => {});
  } catch { /* pas d'API : étiquettes AZERTY */ }

  const instCode = () =>
    prefs.inst === "piano" ? "piano" : prefs.inst === "accordeon" ? "accordeon" : prefs.inst === "cordes" ? prefs.strings : "drum";
  const isDrums = () => prefs.inst === "batterie";
  const stringInfo = () => STRINGS.find((s) => s.id === prefs.strings) || STRINGS[0];
  const save = () => wallet.saveStudio();

  /* =====================================================================================================
     SQUELETTE
  ===================================================================================================== */

  const instTabs = h("div", { class: "sd-tabs", role: "tablist", "aria-label": "Instrument" });
  const subSelect = h("div", { class: "sd-sub" });
  const octaveOut = h("output", { class: "sd-oct" });
  const octDown = h("button", { class: "sd-btn", type: "button", title: "Octave en dessous (←)", onclick: () => shiftOctave(-1) }, "−");
  const octUp = h("button", { class: "sd-btn", type: "button", title: "Octave au-dessus (→)", onclick: () => shiftOctave(1) }, "+");
  const vol = h("input", { type: "range", min: "0", max: "100", value: String(prefs.vol), "aria-label": "Volume" });
  const verb = h("input", { type: "range", min: "0", max: "100", value: String(prefs.verb), "aria-label": "Réverbération" });
  const metroBtn = h("button", { class: "sd-btn sd-metro", type: "button", "aria-pressed": "false", onclick: () => toggleMetro() }, "Métronome");
  const bpmInput = h("input", { class: "sd-bpm", type: "number", min: "40", max: "220", value: String(prefs.bpm), "aria-label": "Tempo (battements par minute)" });
  const labelBtn = h("button", { class: "sd-btn", type: "button", onclick: () => { prefs.labels = !prefs.labels; save(); renderInstrument(); } });

  vol.addEventListener("input", () => { prefs.vol = Number(vol.value); audio.setVolume(prefs.vol / 100); });
  vol.addEventListener("change", save);
  verb.addEventListener("input", () => { prefs.verb = Number(verb.value); audio.setReverb((prefs.verb / 100) * 0.8); });
  verb.addEventListener("change", save);
  bpmInput.addEventListener("change", () => {
    prefs.bpm = Math.max(40, Math.min(220, Math.floor(Number(bpmInput.value) || 100)));
    bpmInput.value = String(prefs.bpm);
    save();
  });

  const controls = h("div", { class: "sd-controls" },
    h("div", { class: "sd-group" }, h("span", { class: "sd-label" }, "Octave"), octDown, octaveOut, octUp),
    h("label", { class: "sd-group" }, h("span", { class: "sd-label" }, "Volume"), vol),
    h("label", { class: "sd-group" }, h("span", { class: "sd-label" }, "Réverb"), verb),
    h("div", { class: "sd-group" }, metroBtn, bpmInput, h("span", { class: "sd-label" }, "bpm")),
    labelBtn
  );

  const canvas = h("canvas", { class: "sd-canvas", "aria-hidden": "true" });
  const ctx2d = canvas.getContext("2d");
  const hud = h("div", { class: "sd-hud", "aria-live": "polite" });
  const stage = h("div", { class: "sd-stage" }, canvas, hud);
  const instArea = h("div", { class: "sd-inst" });
  const extraArea = h("div", { class: "sd-extra" });

  const panelTabs = h("div", { class: "sd-ptabs", role: "tablist", "aria-label": "Mode" });
  const panel = h("div", { class: "sd-panel" });
  const help = h("p", { class: "sd-help" });

  root.append(h("div", { class: "sd-root" },
    h("div", { class: "sd-top" }, instTabs, subSelect),
    controls, stage, instArea, extraArea, help, panelTabs, panel));

  /* =====================================================================================================
     INSTRUMENTS : affichage
  ===================================================================================================== */

  const keyEls = new Map();          // midi de base (48..77) -> élément de touche
  const whitesList = [];             // touches blanches affichées (le canvas suit le même découpage)
  let lowShown = LOW_NOTE;
  const narrow = window.matchMedia("(max-width: 700px)");
  narrow.addEventListener?.("change", () => { if (!isDrums()) { releaseAll(); renderInstrument(); } });
  const padEls = new Map();          // pad -> élément
  const chordEls = [];
  const bassEls = [];
  let pedalEl = null;

  function renderTabs() {
    instTabs.replaceChildren(...INSTRUMENTS.map((inst) => h("button", {
      class: `sd-tab${prefs.inst === inst.id ? " is-on" : ""}`, type: "button", role: "tab",
      "aria-selected": String(prefs.inst === inst.id), disabled: challenge ? true : undefined,
      onclick: () => setInstrument(inst.id)
    }, h("span", { "aria-hidden": "true" }, inst.icon), ` ${inst.name}`)));

    if (prefs.inst === "cordes") {
      subSelect.replaceChildren(...STRINGS.map((s) => h("button", {
        class: `sd-chip${prefs.strings === s.id ? " is-on" : ""}`, type: "button", disabled: challenge ? true : undefined,
        onclick: () => { prefs.strings = s.id; save(); renderTabs(); renderInstrument(); warm(); }
      }, s.name)));
    } else if (prefs.inst === "accordeon") {
      subSelect.replaceChildren(h("span", { class: "sd-label" }, "Registre"), ...ACCORDION_REGISTERS.map((r) => h("button", {
        class: `sd-chip${prefs.reg === r.id ? " is-on" : ""}`, type: "button",
        onclick: () => { prefs.reg = r.id; save(); renderTabs(); }
      }, r.name)));
    } else {
      subSelect.replaceChildren();
    }
  }

  function setInstrument(id) {
    if (challenge) return;
    releaseAll();
    prefs.inst = id;
    save();
    result = null;
    renderTabs();
    renderInstrument();
    renderPanel();
    warm();
  }

  // Les cordes pincées sont calculées à la première note : on prépare la plage visible en tâche de fond.
  function warm() {
    const code = instCode();
    if (!["acoustique", "electrique", "harpe"].includes(code) || !audio.ready) return;
    let m = LOW_NOTE - 12;
    const step = () => {
      if (instCode() !== code || m > HIGH_NOTE + 12) return;
      audio.warmStrings(code, m, Math.min(m + 3, HIGH_NOTE + 12));
      m += 4;
      (window.requestIdleCallback || ((f) => setTimeout(f, 30)))(step);
    };
    step();
  }

  const codeFor = (midi) => {
    const list = Object.entries(NOTE_KEYS).filter(([, m]) => m === midi).map(([c]) => c);
    // do 4, ré 4, mi 4 existent sur deux rangées : on affiche la rangée du milieu
    return list.find((c) => !["Comma", "Period", "Slash"].includes(c)) || list[0] || null;
  };

  function renderInstrument() {
    keyEls.clear();
    padEls.clear();
    chordEls.length = 0;
    bassEls.length = 0;
    pedalEl = null;
    labelBtn.textContent = prefs.labels ? "Touches : lettres" : "Touches : notes";
    octaveOut.textContent = octave > 0 ? `+${octave}` : String(octave);
    octDown.disabled = Boolean(challenge) || isDrums() || octave <= -2;
    octUp.disabled = Boolean(challenge) || isDrums() || octave >= 2;

    if (isDrums()) {
      const grid = h("div", { class: "sd-pads" }, DRUMS.map((d) => {
        const code = Object.entries(DRUM_KEYS).find(([, p]) => p === d.id)?.[0];
        const el = h("button", { class: `sd-pad sd-pad-${d.id}`, type: "button", "data-pad": d.id },
          h("span", { class: "sd-pad-name" }, d.name),
          code ? h("kbd", {}, labels[code] || code) : null);
        padEls.set(d.id, el);
        return el;
      }));
      bindPointer(grid, (el) => el?.closest?.(".sd-pad"), (el, vel) => { padHit(el.dataset.pad, vel); return null; });
      instArea.replaceChildren(grid);
      extraArea.replaceChildren(h("p", { class: "sd-note" }, "Espace = grosse caisse aussi · J K L = charleston, caisse claire, charleston ouvert (main droite)."));
      help.textContent = "Tape sur les pads à la souris ou au doigt (plusieurs à la fois), ou avec les touches indiquées.";
      return;
    }

    // Clavier de piano : do 3 → fa 5 (les noms suivent l'octave choisie). Sur petit écran, hors défis,
    // seulement do 4 → fa 5 pour que les touches restent assez larges pour les doigts.
    lowShown = !challenge && narrow.matches ? 60 : LOW_NOTE;
    whitesList.length = 0;
    for (let m = lowShown; m <= HIGH_NOTE; m++) if (!isBlack(m)) whitesList.push(m);
    const whites = whitesList;
    const ww = 100 / whites.length;
    const kb = h("div", { class: "sd-keys", style: `--ww:${ww}%` });
    for (let m = lowShown; m <= HIGH_NOTE; m++) {
      const code = codeFor(m);
      const black = isBlack(m);
      const wi = whites.indexOf(black ? m - 1 : m);
      const shown = m + octave * 12;
      const name = noteName(shown);
      const el = h("div", {
        class: `sd-key ${black ? "is-black" : "is-white"}`, "data-midi": String(m),
        style: black ? `left:calc(${(wi + 1) * ww}% - var(--bw) / 2)` : `left:${wi * ww}%`,
        title: `${name}${code ? ` · touche ${labels[code] || code}` : ""}`
      },
      h("span", { class: "sd-key-label" }, prefs.labels ? (code ? labels[code] || "" : "") : name.replace(/\d+$/, "")),
      !black && shown % 12 === 0 ? h("span", { class: "sd-key-c" }, name) : null);
      keyEls.set(m, el);
      kb.append(el);
    }
    bindPointer(kb, (el) => el?.closest?.(".sd-key"), (el, vel, id) => { noteOn(id, Number(el.dataset.midi), vel); return id; }, (id) => noteOff(id));
    instArea.replaceChildren(kb);

    // Commandes propres à chaque instrument
    const extra = [];
    if (prefs.inst === "piano") {
      pedalEl = h("button", { class: `sd-btn sd-pedal${sustain ? " is-on" : ""}`, type: "button", "aria-pressed": String(sustain),
        onpointerdown: (e) => { e.preventDefault(); setSustain(!sustain); } }, "Pédale (Espace)");
      extra.push(pedalEl);
      help.textContent = "Rangée du milieu : notes blanches à partir de do · rangée du haut : dièses · rangée du bas : l'octave en dessous. Espace = pédale.";
    } else if (prefs.inst === "accordeon") {
      const rows = [false, true].map((minor) => h("div", { class: "sd-bass-row" },
        h("span", { class: "sd-label" }, minor ? "Mineur (Maj + chiffre)" : "Majeur (chiffre)"),
        ...BASS_ROOTS.map((r, i) => {
          const el = h("button", { class: "sd-bass", type: "button", "data-i": String(i), "data-minor": minor ? "1" : "" },
            h("span", {}, minor ? `${r.name}m` : r.name), h("kbd", {}, minor ? `⇧${i + 1}` : String(i + 1)));
          bassEls.push(el);
          return el;
        })));
      const pad = h("div", { class: "sd-basses" }, rows);
      bindPointer(pad, (el) => el?.closest?.(".sd-bass"), (el, vel, id) => { bassOn(id, Number(el.dataset.i), Boolean(el.dataset.minor)); return id; }, (id) => noteOff(id));
      extra.push(pad);
      help.textContent = "Main droite sur le clavier (comme le piano), main gauche sur les basses : un chiffre = basse + accord.";
    } else {
      const info = stringInfo();
      if (info.chords) {
        const bar = h("div", { class: "sd-chords" }, GUITAR_CHORDS.map((c, i) => {
          const el = h("button", { class: "sd-chord", type: "button", "data-i": String(i) }, h("span", {}, c.name), h("kbd", {}, String(i + 1)));
          chordEls.push(el);
          return el;
        }));
        bindPointer(bar, (el) => el?.closest?.(".sd-chord"), (el, vel, id, e) => { strum(Number(el.dataset.i), e?.shiftKey, vel); return null; });
        extra.push(bar);
        help.textContent = `${info.name} : une touche = une note qui résonne · chiffres 1 à 9 = gratter un accord (Maj + chiffre : vers le haut).`;
      } else {
        help.textContent = `${info.name} : la note dure tant que la touche est enfoncée (archet), avec un vibrato qui s'installe.`;
      }
    }
    extraArea.replaceChildren(...extra);
  }

  /* ---------- Souris et doigts : plusieurs pointeurs, glissando en passant d'une touche à l'autre ---------- */

  function bindPointer(container, pick, onDown, onUp) {
    const current = new Map();       // pointerId -> { el, id }
    container.style.touchAction = "none";
    const velOf = (el, e) => {
      const r = el.getBoundingClientRect();
      return Math.max(0.35, Math.min(1, 0.4 + ((e.clientY - r.top) / Math.max(1, r.height)) * 0.6));
    };
    const enter = (e, el) => {
      const id = `p:${e.pointerId}:${Math.random().toString(36).slice(2, 7)}`;
      const got = onDown(el, velOf(el, e), id, e);
      current.set(e.pointerId, { el, id: got });
    };
    const leave = (pid) => {
      const cur = current.get(pid);
      if (!cur) return;
      current.delete(pid);
      if (cur.id && onUp) onUp(cur.id);
    };
    container.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      const el = pick(e.target);
      if (!el) return;
      e.preventDefault();
      try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* rien */ }
      audio.ensure();
      enter(e, el);
    });
    container.addEventListener("pointermove", (e) => {
      const cur = current.get(e.pointerId);
      if (!cur) return;
      const el = pick(document.elementFromPoint(e.clientX, e.clientY));
      if (el === cur.el) return;
      leave(e.pointerId);
      if (el && container.contains(el) && onUp) enter(e, el);      // glissando (pas pour les pads ni les accords)
      else if (el && container.contains(el)) current.set(e.pointerId, { el, id: null });
    });
    for (const type of ["pointerup", "pointercancel"]) container.addEventListener(type, (e) => leave(e.pointerId));
    container.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") leave(e.pointerId); });
    container.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  /* =====================================================================================================
     JOUER
  ===================================================================================================== */

  const nowMs = () => performance.now();

  function record(spec, at) {
    if (!recording || recording.ev.length >= MAX_EVENTS) return null;
    const ev = [Math.max(0, Math.round(at - recording.start)), 0, spec.inst, spec.midi, Math.round((spec.vel ?? 0.8) * 100), spec.reg || ""];
    recording.ev.push(ev);
    if (recording.ev.length === MAX_EVENTS) renderPanel();
    return ev;
  }

  function closeEv(ev, at) {
    if (ev && recording) ev[1] = Math.max(0, Math.round(at - recording.start - ev[0]));
  }

  function noteOn(source, baseMidi, vel = 0.8, t = nowMs()) {
    if (held.has(source)) noteOff(source);
    audio.ensure();
    const midi = baseMidi + octave * 12;
    const spec = { inst: instCode(), midi, vel, reg: prefs.reg };
    const voice = audio.play(spec);
    keyEls.get(baseMidi)?.classList.add("is-down");
    held.set(source, { voices: [voice], keys: [baseMidi], evs: [record(spec, t)], hold: HOLD_INSTS.has(spec.inst), trail: addTrail(baseMidi, t) });
    if (challenge && !challenge.demo) hitNote(baseMidi, t);
  }

  function noteOff(source, t = nowMs()) {
    const entry = held.get(source);
    if (!entry) return;
    held.delete(source);
    for (const k of entry.keys) {
      if (![...held.values()].some((e) => e.keys.includes(k))) keyEls.get(k)?.classList.remove("is-down");
    }
    for (const b of entry.bass || []) b.classList.remove("is-down");
    if (entry.trail) entry.trail.end = t;
    if (entry.hold && sustain && instCode() === "piano") {
      sustained.push(entry);
      return;
    }
    finish(entry, t);
  }

  function finish(entry, t) {
    if (entry.hold) for (const v of entry.voices) v.release();
    for (const ev of entry.evs) closeEv(ev, t);
  }

  function setSustain(on) {
    sustain = on;
    pedalEl?.classList.toggle("is-on", on);
    pedalEl?.setAttribute("aria-pressed", String(on));
    if (!on) {
      const t = nowMs();
      while (sustained.length) finish(sustained.pop(), t);
    }
  }

  function padHit(pad, vel = 0.85, t = nowMs()) {
    if (!pad) return;
    audio.ensure();
    const spec = { inst: "drum", midi: 0, vel, reg: pad };
    audio.play(spec);
    const ev = record(spec, t);
    if (ev) ev[1] = 0;
    flash(padEls.get(pad));
    addPadTrail(pad, t);
    if (challenge && !challenge.demo) hitNote(pad, t);
  }

  function flash(el) {
    if (!el) return;
    el.classList.remove("is-hit");
    void el.offsetWidth;
    el.classList.add("is-hit");
  }

  function strum(i, up = false, vel = 0.8, t = nowMs()) {
    const chord = GUITAR_CHORDS[i];
    if (!chord) return;
    audio.ensure();
    const code = instCode();
    const notes = chord.notes.filter((n) => n !== null);
    if (up) notes.reverse();
    const gap = code === "harpe" ? 0.06 : 0.016;
    const t0 = audio.ctx.currentTime;
    notes.forEach((n, k) => {
      const spec = { inst: code, midi: n + octave * 12, vel: vel * (k === 0 ? 1 : 0.85), reg: "" };
      audio.play(spec, t0 + k * gap);
      const ev = record(spec, t + k * gap * 1000);
      if (ev) ev[1] = 1500;
      const base = n;
      if (keyEls.has(base)) lightKey(base, t + k * gap * 1000, 260);
    });
    flash(chordEls[i]);
  }

  function bassOn(source, i, minor, t = nowMs()) {
    if (held.has(source)) noteOff(source);
    audio.ensure();
    const { bass, chord } = bassNotes(BASS_ROOTS[i].pc, minor);
    const voices = [];
    const evs = [];
    const specs = [{ inst: "accordeon", midi: bass, vel: 0.75, reg: "basson" }, ...chord.map((m) => ({ inst: "accordeon", midi: m, vel: 0.55, reg: "clarinette" }))];
    for (const spec of specs) {
      voices.push(audio.play({ ...spec, level: spec.reg === "basson" ? 0.9 : 0.5 }));
      evs.push(record(spec, t));
    }
    const els = bassEls.filter((b) => Number(b.dataset.i) === i && Boolean(b.dataset.minor) === minor);
    for (const b of els) b.classList.add("is-down");
    held.set(source, { voices, keys: [], evs, hold: true, bass: els });
  }

  function releaseAll() {
    for (const id of [...held.keys()]) noteOff(id);
    setSustain(false);
  }

  function shiftOctave(d) {
    if (challenge || isDrums()) return;
    const next = Math.max(-2, Math.min(2, octave + d));
    if (next === octave) return;
    releaseAll();
    octave = next;
    prefs.octave = octave;
    save();
    renderInstrument();
  }

  /* ---------- Clavier d'ordinateur ---------- */

  // Instant de l'appui (même horloge que performance.now() ; repli si le navigateur donne autre chose).
  const evTime = (e) => {
    const n = nowMs();
    return e.timeStamp && Math.abs(e.timeStamp - n) < 2000 ? e.timeStamp : n;
  };

  const isTyping = (target) => target instanceof Element && Boolean(target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));

  function onKeyDown(e) {
    if (!active || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    const code = e.code;
    let handled = false;
    if (code === "Escape" && challenge) { stopChallenge(true); handled = true; }
    else if ((code === "ArrowLeft" || code === "ArrowRight") && !isDrums()) { if (!e.repeat) shiftOctave(code === "ArrowLeft" ? -1 : 1); handled = true; }
    else if (isDrums()) {
      const pad = DRUM_KEYS[code];
      if (pad) { if (!e.repeat) padHit(pad, e.shiftKey ? 1 : 0.85, evTime(e)); handled = true; }
    } else if (code === "Space") {
      if (!e.repeat && prefs.inst === "piano") setSustain(true);
      handled = true;                            // pas de défilement de la page en jouant
    } else if (DIGITS.includes(code)) {
      const i = DIGITS.indexOf(code);
      if (prefs.inst === "accordeon" && i < BASS_ROOTS.length) { if (!e.repeat) bassOn(`b:${code}`, i, e.shiftKey, evTime(e)); handled = true; }
      else if (prefs.inst === "cordes" && stringInfo().chords) { if (!e.repeat) strum(i, e.shiftKey, 0.8, evTime(e)); handled = true; }
    } else if (code in NOTE_KEYS) {
      if (!e.repeat) noteOn(`k:${code}`, NOTE_KEYS[code], 0.8, evTime(e));
      handled = true;
    }
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  function onKeyUp(e) {
    if (!active) return;
    const code = e.code;
    if (code === "Space" && prefs.inst === "piano") { setSustain(false); e.preventDefault(); e.stopPropagation(); return; }
    if (held.has(`k:${code}`)) { noteOff(`k:${code}`); e.stopPropagation(); }
    if (held.has(`b:${code}`)) { noteOff(`b:${code}`); e.stopPropagation(); }
  }

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", () => { if (active) releaseAll(); });
  window.addEventListener("mc-theme", () => { colors = readColors(); });

  /* =====================================================================================================
     MÉTRONOME, LECTURE DES PISTES, DÉFIS : un seul planificateur (25 ms, 150 ms d'avance)
  ===================================================================================================== */

  const beatMs = () => 60000 / prefs.bpm;

  function toggleMetro(force) {
    metro.on = force ?? !metro.on;
    metroBtn.classList.toggle("is-on", metro.on);
    metroBtn.setAttribute("aria-pressed", String(metro.on));
    if (metro.on) {
      audio.ensure();
      metro.next = nowMs() + 60;
      metro.count = 0;
    }
  }

  function tick() {
    if (!audio.ready) return;
    const now = nowMs();
    const horizon = now + 150;

    if (metro.on && !challenge) {
      while (metro.next <= horizon) {
        audio.click(audio.audioTimeOf(metro.next), metro.count % 4 === 0);
        metro.count++;
        metro.next += beatMs();
      }
    }

    if (playback) schedulePlayback(horizon);
    if (challenge) scheduleChallenge(horizon);
  }

  /* ---------- Lecture des pistes ---------- */

  const trackEnd = (t) => t.ev.reduce((m, e) => Math.max(m, e[0] + e[1]), 0);

  function startPlayback(except = -1) {
    const tracks = st.tracks.map((t, i) => ({ t, i })).filter(({ t, i }) => i !== except && !t.muted && t.ev.length);
    if (!tracks.length) { playback = null; return false; }
    audio.ensure();
    const loopLen = Math.max(500, ...tracks.map(({ t }) => trackEnd(t) + 250));
    playback = { start: nowMs() + 80, loopLen, cycle: 0, tracks: tracks.map(({ t }) => ({ ev: [...t.ev].sort((a, b) => a[0] - b[0]), p: 0 })) };
    renderPanel();
    return true;
  }

  function stopPlayback() {
    playback = null;
    renderPanel();
  }

  function schedulePlayback(horizon) {
    const pb = playback;
    for (;;) {
      const base = pb.start + pb.cycle * pb.loopLen;
      let pending = false;
      for (const tr of pb.tracks) {
        while (tr.p < tr.ev.length && base + tr.ev[tr.p][0] <= horizon) {
          const [t, d, inst, midi, v, reg] = tr.ev[tr.p++];
          const at = base + t;
          const level = inst === "accordeon" && reg === "basson" ? 0.9 : inst === "accordeon" && reg === "clarinette" && midi < 60 ? 0.5 : 1;
          const voice = audio.play({ inst, midi, vel: v / 100, reg, level }, audio.audioTimeOf(at));
          if (HOLD_INSTS.has(inst)) voice.release(audio.audioTimeOf(at + Math.max(d, 60)));
          visQueue.push({ at, inst, midi, reg, d });
        }
        if (tr.p < tr.ev.length) pending = true;
      }
      if (pending) return;                       // il reste des notes plus loin dans ce tour
      const cycleEnd = base + pb.loopLen;
      if (!loop && !recording) {                 // lecture simple : on s'arrête à la fin
        if (nowMs() > cycleEnd) stopPlayback();
        return;
      }
      if (cycleEnd > horizon) return;            // le tour suivant n'est pas encore à planifier
      pb.cycle++;
      for (const tr of pb.tracks) tr.p = 0;
    }
  }

  /* ---------- Enregistreur ---------- */

  function startRecording(slot) {
    if (challenge) return;
    releaseAll();
    stopPlayback();
    audio.ensure();
    recording = { slot, start: nowMs(), ev: [], inst: currentInstName() };
    startPlayback(slot);                 // les autres pistes jouent pendant qu'on enregistre
    if (playback) recording.start = playback.start;
    renderPanel();
  }

  function stopRecording() {
    if (!recording) return;
    const t = nowMs();
    releaseAll();
    for (const ev of recording.ev) if (ev[1] === 0 && HOLD_INSTS.has(ev[2])) ev[1] = Math.max(60, Math.round(t - recording.start - ev[0]));
    if (recording.ev.length) {
      const first = recording.ev[0][0];
      // sans autre piste, on retire le silence du début
      if (!st.tracks.some((tr, i) => i !== recording.slot && tr.ev.length && !tr.muted)) for (const ev of recording.ev) ev[0] -= first;
      st.tracks[recording.slot] = { inst: recording.inst, ev: recording.ev, muted: false };
    }
    recording = null;
    stopPlayback();
    save();
    renderPanel();
  }

  function currentInstName() {
    if (prefs.inst === "cordes") return stringInfo().name;
    return INSTRUMENTS.find((i) => i.id === prefs.inst)?.name || "Piste";
  }

  /* ---------- Défis ---------- */

  function startChallenge(id, demo = false) {
    const song = songById(id);
    if (!song) return;
    if (recording) stopRecording();
    stopPlayback();
    releaseAll();
    audio.ensure();
    if (song.kind === "drums" && !isDrums()) prefs.inst = "batterie";
    if (song.kind === "melody" && isDrums()) prefs.inst = "piano";
    challenge = {
      song, demo, octaveBefore: octave,
      beat: 60000 / song.bpm,
      t0: nowMs() + 60000 / song.bpm * 4 + 300,        // une mesure de décompte
      notes: [], clicks: 0, raw: 0, score: 0, combo: 0, maxCombo: 0, counts: { Parfait: 0, Bien: 0, OK: 0, Raté: 0 }, wrong: 0
    };
    octave = 0;
    challenge.notes = song.notes.map((n) => ({ ...n, key: song.kind === "drums" ? n.pad : n.midi, time: challenge.t0 + n.beat * challenge.beat, state: 0 }));
    challenge.end = challenge.t0 + song.beats * challenge.beat + 900;
    result = null;
    toggleMetro(false);
    renderTabs();
    renderInstrument();
    renderPanel();
    stage.scrollIntoView?.({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function scheduleChallenge(horizon) {
    const c = challenge;
    // décompte puis un clic discret à chaque temps
    for (;;) {
      const at = c.t0 + (c.clicks - 4) * c.beat;
      if (at > horizon || at > c.end - 900) break;
      audio.click(audio.audioTimeOf(at), (c.clicks % 4) === 0);
      c.clicks++;
    }
    if (c.demo) {
      for (const n of c.notes) {
        if (n.state !== 0 || n.time > horizon) continue;
        n.state = 1;
        if (c.song.kind === "drums") {
          audio.play({ inst: "drum", reg: n.pad, vel: 0.85 }, audio.audioTimeOf(n.time));
        } else {
          const v = audio.play({ inst: instCode(), midi: n.midi, vel: 0.75, reg: prefs.reg }, audio.audioTimeOf(n.time));
          if (HOLD_INSTS.has(instCode())) v.release(audio.audioTimeOf(n.time + n.dur * c.beat * 0.92));
        }
        visQueue.push({ at: n.time, inst: c.song.kind === "drums" ? "drum" : "x", midi: n.midi, reg: n.pad, d: n.dur * c.beat * 0.9 });
      }
    }
  }

  function hitNote(key, t) {
    const c = challenge;
    if (t < c.t0 - c.beat) return;
    let best = null;
    for (const n of c.notes) {
      if (n.state !== 0 || n.key !== key) continue;
      const d = t - n.time;
      if (Math.abs(d) <= MISS_MS && (!best || Math.abs(d) < Math.abs(t - best.time))) best = n;
      if (n.time - t > MISS_MS) break;
    }
    if (!best) {
      c.combo = 0;
      c.wrong++;
      pops.push({ text: "Fausse note", color: colors.c, key, t0: t });
      return;
    }
    const j = judge(t - best.time);
    best.state = 1;
    c.counts[j.name]++;
    c.combo++;
    c.maxCombo = Math.max(c.maxCombo, c.combo);
    c.raw += j.points;
    c.score += j.points * comboMult(c.combo);
    pops.push({ text: `${j.name}${j.name === "Parfait" ? " !" : ""}`, color: j.name === "Parfait" ? colors.a : j.name === "Bien" ? colors.b : colors.text, key, t0: t });
  }

  function updateChallenge(now) {
    const c = challenge;
    if (!c.demo) {
      for (const n of c.notes) {
        if (n.state === 0 && now - n.time > MISS_MS) {
          n.state = 2;
          c.counts["Raté"]++;
          c.combo = 0;
        }
      }
    }
    if (now >= c.end) stopChallenge(false);
  }

  function stopChallenge(aborted) {
    const c = challenge;
    if (!c) return;
    challenge = null;
    octave = c.octaveBefore;
    releaseAll();
    if (!aborted && !c.demo) {
      const total = c.notes.length;
      const acc = accuracy(c.raw, total);
      const stars = starsFor(acc);
      const prev = st.best[c.song.id] || { stars: 0, score: 0, acc: 0 };
      const reward = rewardFor(c.song, stars, prev.stars, wallet.credits);
      const record = c.score > prev.score;
      st.best[c.song.id] = { stars: Math.max(prev.stars, stars), score: Math.max(prev.score, c.score), acc: Math.max(prev.acc, acc) };
      st.played++;
      save();
      if (reward.credits) wallet.addCredits(reward.credits);
      if (reward.blue) wallet.addBlue(reward.blue);
      result = { song: c.song, acc, stars, score: c.score, maxCombo: c.maxCombo, counts: c.counts, wrong: c.wrong, reward, record, prevStars: prev.stars };
    }
    renderTabs();
    renderInstrument();
    renderPanel();
  }

  /* =====================================================================================================
     DESSIN : notes qui montent (jeu libre) ou qui tombent (défis)
  ===================================================================================================== */

  let cw = 0, chh = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 600;
    const hgt = canvas.clientHeight || 220;
    if (w === cw && hgt === chh) return;
    cw = w; chh = hgt;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);

  // Position horizontale d'une touche (même calcul que le clavier affiché) ou d'un pad.
  function keyX(key) {
    if (typeof key === "string") {
      const lanes = challenge?.song.kind === "drums" ? challengeLanes() : DRUMS.map((d) => d.id);
      const i = lanes.indexOf(key);
      const w = cw / lanes.length;
      return { x: i * w + w * 0.12, w: w * 0.76 };
    }
    const ww = cw / whitesList.length;
    if (key < lowShown) return { x: -100, w: 0 };
    if (isBlack(key)) {
      const wi = whitesList.indexOf(key - 1);
      return { x: (wi + 1) * ww - ww * 0.32, w: ww * 0.64 };
    }
    const wi = whitesList.indexOf(key);
    return { x: wi * ww + ww * 0.08, w: ww * 0.84 };
  }

  function challengeLanes() {
    const used = new Set(challenge.song.notes.map((n) => n.pad));
    return DRUMS.map((d) => d.id).filter((id) => used.has(id));
  }

  function addTrail(key, t) {
    if (challenge || key < lowShown) return null;
    const tr = { key, start: t, end: null };
    trails.push(tr);
    return tr;
  }
  function addPadTrail(pad, t) {
    if (challenge) return;
    trails.push({ key: pad, start: t, end: t + 90 });
  }
  function lightKey(key, at, dur) {
    visQueue.push({ at, inst: "x", midi: key, d: dur, base: true });
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = nowMs();
    if (challenge) updateChallenge(now);

    // éclairages programmés (lecture des pistes, démonstration)
    for (let i = visQueue.length - 1; i >= 0; i--) {
      const v = visQueue[i];
      if (v.at > now) continue;
      visQueue.splice(i, 1);
      let key;
      if (v.inst === "drum") key = v.reg;
      else key = v.base ? v.midi : v.midi - octave * 12;
      const el = typeof key === "string" ? padEls.get(key) : keyEls.get(key);
      if (el) { el.classList.add("is-auto"); autoLit.set(el, now + Math.max(110, Math.min(v.d || 0, 1500))); }
      const visible = typeof key === "string" ? isDrums() : !isDrums() && key >= lowShown && key <= HIGH_NOTE;
      if (!challenge && visible) trails.push({ key, start: v.at, end: v.at + Math.max(90, v.d || 0), auto: true });
    }
    for (const [el, until] of autoLit) if (now >= until) { el.classList.remove("is-auto"); autoLit.delete(el); }

    resize();
    const g = ctx2d;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cw, chh);

    // lignes des touches blanches
    g.globalAlpha = 0.35;
    g.strokeStyle = colors.line;
    g.lineWidth = 1;
    const lanes = isDrums() ? (challenge ? challengeLanes().length : DRUMS.length) : whitesList.length;
    for (let i = 1; i < lanes; i++) {
      const x = Math.round((cw / lanes) * i) + 0.5;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, chh); g.stroke();
    }
    g.globalAlpha = 1;

    if (challenge) drawChallenge(g, now);
    else drawTrails(g, now);
    drawHud(now);
  }

  function drawTrails(g, now) {
    const speed = chh / 2600;                        // px par ms
    for (let i = trails.length - 1; i >= 0; i--) {
      const tr = trails[i];
      const { x, w } = keyX(tr.key);
      const yTop = chh - (now - tr.start) * speed;
      const yBot = tr.end === null ? chh : chh - (now - tr.end) * speed;
      if (yBot < -10) { trails.splice(i, 1); continue; }
      const black = typeof tr.key === "number" && isBlack(tr.key);
      g.fillStyle = tr.auto ? colors.b : black ? colors.c : colors.a;
      g.globalAlpha = tr.auto ? 0.55 : 0.85;
      g.shadowColor = g.fillStyle;
      g.shadowBlur = 12;
      roundRect(g, x, Math.max(-20, yTop), w, Math.max(4, yBot - yTop), 4);
      g.fill();
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    if (trails.length > 400) trails.splice(0, trails.length - 400);
  }

  function drawChallenge(g, now) {
    const c = challenge;
    const hitY = chh - 26;
    const speed = (hitY + 20) / LEAD_MS;
    // ligne de frappe
    g.fillStyle = colors.b;
    g.globalAlpha = 0.9;
    g.fillRect(0, hitY, cw, 2);
    g.globalAlpha = 1;
    const drums = c.song.kind === "drums";
    g.font = `700 ${Math.max(10, Math.min(14, cw / 60))}px ${getComputedStyle(root).getPropertyValue("--font-mono") || "monospace"}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const n of c.notes) {
      const dt = n.time - now;
      if (dt > LEAD_MS + 200) break;
      const len = drums ? 10 : Math.max(10, n.dur * c.beat * speed - 3);
      const yBottom = hitY - dt * speed;
      const yTop = yBottom - len;
      if (yTop > chh) continue;
      if (n.state === 1 && !c.demo && dt < -60) continue;
      const { x, w } = keyX(n.key);
      g.globalAlpha = n.state === 2 ? 0.25 : 1;
      g.fillStyle = n.state === 1 ? colors.b : drums ? colors.a : isBlack(n.key) ? colors.c : colors.a;
      g.shadowColor = g.fillStyle;
      g.shadowBlur = n.state === 1 ? 16 : 8;
      roundRect(g, x, yTop, w, len, 4);
      g.fill();
      g.shadowBlur = 0;
      if (len >= 14 && w >= 14) {
        g.fillStyle = colors.bg;
        const code = drums ? Object.entries(DRUM_KEYS).find(([, p]) => p === n.key)?.[0] : codeFor(n.key);
        const txt = prefs.labels ? (code ? labels[code] || "" : "") : drums ? "" : noteName(n.key).replace(/\d+$/, "");
        g.fillText(txt, x + w / 2, yBottom - Math.min(len, 22) / 2);
      }
    }
    g.globalAlpha = 1;
    // noms des pads (défis de batterie)
    if (drums) {
      g.fillStyle = colors.muted;
      g.font = `600 11px ${getComputedStyle(root).getPropertyValue("--font-mono") || "monospace"}`;
      for (const id of challengeLanes()) {
        const { x, w } = keyX(id);
        const code = Object.entries(DRUM_KEYS).find(([, p]) => p === id)?.[0];
        g.fillText(`${DRUMS.find((d) => d.id === id).name} · ${labels[code] || ""}`, x + w / 2, chh - 10);
      }
    }
    // décompte
    if (now < c.t0) {
      const n = Math.ceil((c.t0 - now) / c.beat);
      g.fillStyle = colors.a;
      g.font = `700 ${Math.round(chh * 0.32)}px ${getComputedStyle(root).getPropertyValue("--font-display") || "sans-serif"}`;
      g.fillText(n <= 4 ? String(n) : "", cw / 2, chh * 0.42);
    }
    // « Parfait ! », « Bien »…
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const age = now - p.t0;
      if (age > 600) { pops.splice(i, 1); continue; }
      const { x, w } = keyX(p.key);
      g.globalAlpha = 1 - age / 600;
      g.fillStyle = p.color;
      g.font = `700 13px ${getComputedStyle(root).getPropertyValue("--font-mono") || "monospace"}`;
      g.fillText(p.text, Math.max(40, Math.min(cw - 40, x + w / 2)), hitY - 18 - age * 0.05);
    }
    g.globalAlpha = 1;
  }

  function roundRect(g, x, y, w, hgt, r) {
    const rr = Math.min(r, w / 2, hgt / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + hgt, rr);
    g.arcTo(x + w, y + hgt, x, y + hgt, rr);
    g.arcTo(x, y + hgt, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  let lastHud = "";
  function drawHud(now) {
    let text;
    if (challenge) {
      const c = challenge;
      const done = c.notes.filter((n) => n.state !== 0).length;
      text = c.demo
        ? `Écoute : ${c.song.name} · ${Math.round((done / c.notes.length) * 100)} % · Échap pour arrêter`
        : `${c.song.name} · score ${fmt(c.score)} · combo ${c.combo} (×${comboMult(c.combo)}) · ${done} / ${c.notes.length} · Échap pour abandonner`;
    } else if (recording) {
      const s = Math.floor((now - recording.start) / 1000);
      text = `● Enregistrement piste ${recording.slot + 1} · ${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")} · ${recording.ev.length} / ${MAX_EVENTS} notes`;
    } else if (playback) {
      text = `▶ Lecture${loop ? " en boucle" : ""}`;
    } else {
      text = "";
    }
    if (text !== lastHud) { hud.textContent = text; hud.hidden = !text; lastHud = text; }
  }

  /* =====================================================================================================
     PANNEAUX : jeu libre / enregistreur, défis, résultat
  ===================================================================================================== */

  function renderPanel() {
    panelTabs.replaceChildren(...[["libre", "Enregistreur"], ["defis", "Défis"]].map(([id, name]) => h("button", {
      class: `sd-ptab${tab === id ? " is-on" : ""}`, type: "button", role: "tab", "aria-selected": String(tab === id),
      onclick: () => { tab = id; renderPanel(); }
    }, name)));
    panel.replaceChildren(tab === "libre" ? recorderPanel() : challengePanel());
  }

  const fmtDur = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  function recorderPanel() {
    const rows = [];
    for (let i = 0; i < MAX_TRACKS; i++) {
      const tr = st.tracks[i];
      const isRec = recording?.slot === i;
      rows.push(h("li", { class: `sd-track${isRec ? " is-rec" : ""}${tr?.muted ? " is-muted" : ""}` },
        h("span", { class: "sd-track-n" }, `Piste ${i + 1}`),
        h("span", { class: "sd-track-info" }, isRec ? `enregistrement… (${currentInstName()})` : tr?.ev.length ? `${tr.inst} · ${tr.ev.length} notes · ${fmtDur(trackEnd(tr))}` : "vide"),
        h("span", { class: "sd-track-actions" },
          h("button", { class: `sd-btn sd-rec${isRec ? " is-on" : ""}`, type: "button", disabled: (recording && !isRec) || challenge ? true : undefined,
            title: isRec ? "Arrêter l'enregistrement" : tr?.ev.length ? "Réenregistrer cette piste (remplace l'ancienne)" : "Enregistrer sur cette piste",
            onclick: () => (isRec ? stopRecording() : startRecording(i)) }, isRec ? "■ Stop" : "● Rec"),
          tr?.ev.length ? h("button", { class: `sd-btn${tr.muted ? " is-on" : ""}`, type: "button", "aria-pressed": String(Boolean(tr.muted)),
            onclick: () => { tr.muted = !tr.muted; save(); if (playback) startPlayback(recording ? recording.slot : -1); renderPanel(); } }, tr.muted ? "Muet" : "Son") : null,
          tr?.ev.length ? h("button", { class: "sd-btn", type: "button", title: "Effacer la piste", disabled: recording ? true : undefined,
            onclick: () => { if (window.confirm(`Effacer la piste ${i + 1} ?`)) { st.tracks.splice(i, 1); stopPlayback(); save(); renderPanel(); } } }, "Effacer") : null)));
    }
    const hasTracks = st.tracks.some((t) => t.ev.length);
    const audible = st.tracks.some((t) => t.ev.length && !t.muted);
    const full = st.songs.length >= MAX_SONGS;
    const nameInput = h("input", { class: "sd-name", type: "text", maxlength: "40", placeholder: `Ma composition ${st.songs.length + 1}`, "aria-label": "Nom de la composition" });
    const jukebox = h("div", { class: "sd-export" },
      h("p", { class: "subhead" }, "Envoyer au jukebox"),
      h("p", { class: "sd-note" }, `Tes pistes (sauf celles en muet) deviennent une musique du jukebox de l'arcade : elle y tourne en boucle comme les autres (bouton ♫ en haut, rubrique « Mes compositions »). Jusqu'à ${MAX_SONGS} compositions.`),
      h("div", { class: "sd-actions" }, nameInput,
        h("button", { class: "button button-secondary", type: "button", disabled: !audible || recording || full ? true : undefined,
          onclick: () => exportSong(nameInput.value) }, "♫ Ajouter au jukebox")),
      full ? h("p", { class: "sd-note" }, "Le jukebox est plein : supprime une composition pour en ajouter une autre.") : null,
      exportMsg ? h("p", { class: "sd-ok", role: "status" }, exportMsg) : null,
      st.songs.length ? h("ul", { class: "sd-mysongs" }, st.songs.map((sg) => h("li", {},
        h("span", { class: "sd-mysong-name" }, sg.name),
        h("span", { class: "sd-mysong-info" }, `${fmtDur(sg.len)} · ${sg.tracks} piste${sg.tracks > 1 ? "s" : ""}`),
        h("span", { class: "sd-track-actions" },
          h("button", { class: "sd-btn", type: "button", onclick: () => {
            const n = window.prompt("Nouveau nom :", sg.name);
            if (n && n.trim()) { sg.name = n.trim().slice(0, 40); save(); window.mcMusic?.refresh?.(); renderPanel(); }
          } }, "Renommer"),
          h("button", { class: "sd-btn", type: "button", onclick: () => {
            if (!window.confirm(`Retirer « ${sg.name} » du jukebox ?`)) return;
            st.songs.splice(st.songs.indexOf(sg), 1);
            exportMsg = "";
            save();
            window.mcMusic?.refresh?.();
            renderPanel();
          } }, "Supprimer"))))) : null);
    return h("div", { class: "sd-recorder" },
      h("p", { class: "sd-note" }, "Enregistre jusqu'à 4 pistes avec des instruments différents : pendant qu'une piste s'enregistre, les autres jouent (en boucle) pour que tu joues par-dessus. Astuce : allume le métronome."),
      h("ol", { class: "sd-tracks" }, rows),
      h("div", { class: "sd-actions" },
        h("button", { class: "button button-primary", type: "button", disabled: !hasTracks || recording ? true : undefined,
          onclick: () => (playback ? stopPlayback() : startPlayback()) }, playback && !recording ? "■ Arrêter" : "▶ Écouter les pistes"),
        h("button", { class: `sd-btn${loop ? " is-on" : ""}`, type: "button", "aria-pressed": String(loop), onclick: () => { loop = !loop; renderPanel(); } }, `Boucle : ${loop ? "oui" : "non"}`)),
      jukebox);
  }

  // Fusionne les pistes audibles en une seule composition pour le jukebox.
  function exportSong(rawName) {
    const tracks = st.tracks.filter((t) => t.ev.length && !t.muted);
    if (!tracks.length || st.songs.length >= MAX_SONGS) return;
    const ev = tracks.flatMap((t) => t.ev.map((e) => [...e])).sort((a, b) => a[0] - b[0]).slice(0, MAX_SONG_EVENTS);
    const len = Math.max(500, ...tracks.map((t) => trackEnd(t) + 250));
    const name = (rawName || "").trim().slice(0, 40) || `Ma composition ${st.songs.length + 1}`;
    st.songs.push({ id: (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).slice(0, 16), name, len, tracks: tracks.length, verb: (prefs.verb / 100) * 0.8, ev });
    save();
    window.mcMusic?.refresh?.();
    exportMsg = `« ${name} » est dans le jukebox. Ouvre-le avec le bouton ♫ en haut de l'arcade (la musique reprend quand tu quittes le Studio).`;
    renderPanel();
  }

  function challengePanel() {
    if (challenge) {
      return h("div", { class: "sd-challenge-live" },
        h("p", {}, challenge.demo ? `Écoute de « ${challenge.song.name} »…` : `Défi en cours : « ${challenge.song.name} ». Joue les notes quand elles touchent la ligne.`),
        h("button", { class: "button button-secondary", type: "button", onclick: () => stopChallenge(true) }, challenge.demo ? "Arrêter" : "Abandonner (Échap)"));
    }
    const list = isDrums() ? DRUM_SONGS : SONGS;
    const res = result ? resultCard() : null;
    return h("div", { class: "sd-defis" },
      res,
      h("p", { class: "sd-note" }, isDrums()
        ? "Défis de batterie : les coups tombent dans la colonne de chaque pad. Passe sur un autre instrument pour les mélodies."
        : `Mélodies : joue-les avec l'instrument choisi (${currentInstName()}). L'octave est remise à zéro pendant le défi. Passe sur la Batterie pour les rythmes.`),
      h("p", { class: "sd-note" }, `Étoiles : ${totalStars(st)} / ${MAX_STARS} · 95 % de précision = ★★★, 80 % = ★★, 60 % = ★. Récompense entière quand tu gagnes une étoile de plus, un dixième sinon.`),
      h("ul", { class: "sd-songs" }, list.map((s) => {
        const b = st.best[s.id];
        return h("li", { class: "sd-song" },
          h("span", { class: "sd-song-main" },
            h("strong", {}, s.name),
            h("small", {}, `${s.by ? `${s.by} · ` : ""}${"♪".repeat(s.level)} · ${s.bpm} bpm · ${s.notes.length} ${s.kind === "drums" ? "coups" : "notes"}`)),
          h("span", { class: "sd-song-best" }, b ? `${STARS(b.stars)} · ${fmt(b.score)} pts · ${b.acc} %` : STARS(0)),
          h("span", { class: "sd-song-actions" },
            h("button", { class: "sd-btn", type: "button", onclick: () => startChallenge(s.id, true) }, "Écouter"),
            h("button", { class: "button button-primary", type: "button", onclick: () => startChallenge(s.id) }, "Jouer")));
      })));
  }

  function resultCard() {
    const r = result;
    return h("div", { class: "sd-result" },
      h("p", { class: "sd-result-stars", "aria-label": `${r.stars} étoile${r.stars > 1 ? "s" : ""} sur 3` }, STARS(r.stars)),
      h("p", { class: "subhead" }, `${r.song.name} — ${r.acc} % de précision`),
      h("ul", { class: "sd-score" },
        h("li", {}, "Score", h("strong", {}, `${fmt(r.score)}${r.record ? " (record !)" : ""}`)),
        h("li", {}, "Meilleur combo", h("strong", {}, fmt(r.maxCombo))),
        h("li", {}, "Parfait · Bien · OK · Raté", h("strong", {}, `${r.counts.Parfait} · ${r.counts.Bien} · ${r.counts.OK} · ${r.counts["Raté"]}`)),
        r.wrong ? h("li", {}, "Fausses notes", h("strong", {}, fmt(r.wrong))) : null,
        h("li", {}, "Gain", h("strong", {}, r.reward.credits ? `+${fmtShort(r.reward.credits)} ¤${r.reward.blue ? ` · +${r.reward.blue} pièce${r.reward.blue > 1 ? "s" : ""} bleue${r.reward.blue > 1 ? "s" : ""}` : ""}${r.reward.full ? "" : " (déjà obtenu : 1/10)"}` : "aucun (au moins ★ pour gagner)"))),
      h("div", { class: "sd-actions" },
        h("button", { class: "button button-primary", type: "button", onclick: () => startChallenge(r.song.id) }, "Rejouer"),
        h("button", { class: "sd-btn", type: "button", onclick: () => { result = null; renderPanel(); } }, "Fermer")));
  }

  /* =====================================================================================================
     ACTIVATION
  ===================================================================================================== */

  renderTabs();
  renderInstrument();
  renderPanel();

  return {
    activate() {
      active = true;
      colors = readColors();
      if (!schedTimer) schedTimer = window.setInterval(tick, 25);
      if (!raf) raf = requestAnimationFrame(frame);
      renderTabs();
      renderInstrument();
      renderPanel();
    },
    deactivate() {
      if (challenge) stopChallenge(true);
      if (recording) stopRecording();
      stopPlayback();
      toggleMetro(false);
      releaseAll();
      active = false;
      window.clearInterval(schedTimer);
      schedTimer = 0;
      cancelAnimationFrame(raf);
      raf = 0;
      audio.suspend();
    }
  };
}
