// js/studio.js — Studio Néon : données et logique (sans affichage).
//   - les touches du clavier d'ordinateur → notes et pads (par position physique : ça marche en AZERTY comme en QWERTY)
//   - les accords de guitare, les basses de l'accordéon
//   - les morceaux des défis (mélodies du domaine public) et les rythmes de batterie
//   - le calcul du score, des étoiles et des récompenses
//   - la sauvegarde (records, réglages, pistes de l'enregistreur)

export const INSTRUMENTS = [
  { id: "piano", name: "Piano", icon: "🎹" },
  { id: "accordeon", name: "Accordéon", icon: "🪗" },
  { id: "batterie", name: "Batterie", icon: "🥁" },
  { id: "cordes", name: "Cordes", icon: "🎻" }
];

export const STRINGS = [
  { id: "acoustique", name: "Guitare acoustique", chords: true },
  { id: "electrique", name: "Guitare électrique", chords: true },
  { id: "harpe", name: "Harpe", chords: true },
  { id: "violon", name: "Violon", chords: false },
  { id: "violoncelle", name: "Violoncelle", chords: false }
];

/* ---------- Clavier d'ordinateur (event.code = position physique de la touche) ---------- */

// Rangée du milieu : touches blanches à partir de do 4. Rangée du haut : les dièses, placés entre elles.
// Rangée du bas : touches blanches de l'octave en dessous (do 3 → mi 4).
export const NOTE_KEYS = {
  KeyA: 60, KeyS: 62, KeyD: 64, KeyF: 65, KeyG: 67, KeyH: 69, KeyJ: 71, KeyK: 72, KeyL: 74, Semicolon: 76, Quote: 77,
  KeyW: 61, KeyE: 63, KeyT: 66, KeyY: 68, KeyU: 70, KeyO: 73, KeyP: 75,
  KeyZ: 48, KeyX: 50, KeyC: 52, KeyV: 53, KeyB: 55, KeyN: 57, KeyM: 59, Comma: 60, Period: 62, Slash: 64
};
export const LOW_NOTE = 48;        // do 3
export const HIGH_NOTE = 77;       // fa 5

export const DRUM_KEYS = {
  KeyQ: "crash", KeyW: "tom1", KeyE: "tom2", KeyR: "ride",
  KeyA: "hat", KeyS: "snare", KeyD: "tom3", KeyF: "open",
  KeyZ: "clap", KeyX: "kick", KeyC: "rim", KeyV: "bell",
  Space: "kick", KeyJ: "hat", KeyK: "snare", KeyL: "open"
};

// Étiquettes AZERTY, utilisées si le navigateur ne sait pas donner la disposition réelle du clavier.
export const AZERTY_LABELS = {
  KeyQ: "A", KeyW: "Z", KeyE: "E", KeyR: "R", KeyT: "T", KeyY: "Y", KeyU: "U", KeyI: "I", KeyO: "O", KeyP: "P",
  KeyA: "Q", KeyS: "S", KeyD: "D", KeyF: "F", KeyG: "G", KeyH: "H", KeyJ: "J", KeyK: "K", KeyL: "L", Semicolon: "M", Quote: "Ù",
  KeyZ: "W", KeyX: "X", KeyC: "C", KeyV: "V", KeyB: "B", KeyN: "N", KeyM: ",", Comma: ";", Period: ":", Slash: "!",
  Space: "Espace",
  Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5", Digit6: "6", Digit7: "7", Digit8: "8", Digit9: "9", Digit0: "0"
};

export const DIGITS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"];

/* ---------- Noms des notes ---------- */

const NAMES = ["do", "do♯", "ré", "ré♯", "mi", "fa", "fa♯", "sol", "sol♯", "la", "la♯", "si"];
export const noteName = (m) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

/* ---------- Accords de guitare (une note par corde, de la plus grave à la plus aiguë ; null = corde muette) ---------- */

export const GUITAR_CHORDS = [
  { id: "C", name: "Do", notes: [null, 48, 52, 55, 60, 64] },
  { id: "G", name: "Sol", notes: [43, 47, 50, 55, 59, 67] },
  { id: "Am", name: "La m", notes: [null, 45, 52, 57, 60, 64] },
  { id: "F", name: "Fa", notes: [41, 48, 53, 57, 60, 65] },
  { id: "D", name: "Ré", notes: [null, null, 50, 57, 62, 66] },
  { id: "Em", name: "Mi m", notes: [40, 47, 52, 55, 59, 64] },
  { id: "E", name: "Mi", notes: [40, 47, 52, 56, 59, 64] },
  { id: "A", name: "La", notes: [null, 45, 52, 57, 61, 64] },
  { id: "Dm", name: "Ré m", notes: [null, null, 50, 57, 62, 65] }
];

/* ---------- Basses de l'accordéon (main gauche) : une basse + un accord, majeur ou mineur ---------- */

export const BASS_ROOTS = [
  { name: "Si♭", pc: 10 }, { name: "Fa", pc: 5 }, { name: "Do", pc: 0 }, { name: "Sol", pc: 7 },
  { name: "Ré", pc: 2 }, { name: "La", pc: 9 }, { name: "Mi", pc: 4 }, { name: "Si", pc: 11 }
];
export function bassNotes(pc, minor) {
  const bass = 36 + pc;                                  // octave 2
  const root = 48 + pc;                                  // accord en octave 3
  return { bass, chord: [root, root + (minor ? 3 : 4), root + 7] };
}

/* ---------- Défis : mélodies (domaine public) ---------- */

// Notation : "note:durée" en temps (1 = noire), "R:durée" pour un silence. Ex. "C4:1 D#5:.5 R:.5".
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function parseMelody(text, transpose = 0) {
  const notes = [];
  let beat = 0;
  for (const token of text.trim().split(/\s+/)) {
    const [n, d] = token.split(":");
    const dur = Number(d) || 1;
    if (n !== "R") {
      const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
      if (!m) throw new Error(`note illisible : ${token}`);
      const midi = 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + transpose;
      notes.push({ beat, dur, midi });
    }
    beat += dur;
  }
  return { notes, beats: beat };
}

export const SONGS = [
  {
    id: "lune", name: "Au clair de la lune", by: "Chanson populaire", level: 1, bpm: 96, reward: 400,
    melody: "C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4 " +
      "D4 D4 D4 D4 A3:2 A3:2 D4 C4 B3 A3 G3:4 C4 C4 C4 D4 E4:2 D4:2 C4 E4 D4 D4 C4:4"
  },
  {
    id: "jacques", name: "Frère Jacques", by: "Chanson populaire", level: 1, bpm: 104, reward: 450,
    melody: "C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 " +
      "C4 G3 C4:2 C4 G3 C4:2"
  },
  {
    id: "joie", name: "Ode à la joie", by: "Ludwig van Beethoven", level: 2, bpm: 112, reward: 700,
    melody: "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2 " +
      "D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 " +
      "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2"
  },
  {
    id: "canon", name: "Canon en ré (thème)", by: "Johann Pachelbel", level: 2, bpm: 76, reward: 650, transpose: 0,
    melody: "E5:2 D5:2 C5:2 B4:2 A4:2 G4:2 A4:2 B4:2 C5:2 B4:2 A4:2 G4:2 F4:2 E4:2 F4:2 D4:2 " +
      "C4:1 E4:1 G4:1 F4:1 E4:1 C4:1 E4:1 D4:1 C4:1 A3:1 C4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:4"
  },
  {
    id: "green", name: "Greensleeves", by: "Chanson anglaise du XVIe siècle", level: 3, bpm: 132, reward: 900, transpose: -5,
    melody: "A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 " +
      "A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3"
  },
  {
    id: "elise", name: "Lettre à Élise (début)", by: "Ludwig van Beethoven", level: 3, bpm: 66, reward: 1000,
    melody: "E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 R:.25 C4:.25 E4:.25 A4:.25 B4:.5 R:.25 " +
      "E4:.25 G#4:.25 B4:.25 C5:.5 R:.25 E4:.25 E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 R:.25 " +
      "C4:.25 E4:.25 A4:.25 B4:.5 R:.25 E4:.25 C5:.25 B4:.25 A4:.75 " +
      // la phrase est reprise, comme dans la partition
      "E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 R:.25 C4:.25 E4:.25 A4:.25 B4:.5 R:.25 " +
      "E4:.25 G#4:.25 B4:.25 C5:.5 R:.25 E4:.25 E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 R:.25 " +
      "C4:.25 E4:.25 A4:.25 B4:.5 R:.25 E4:.25 C5:.25 B4:.25 A4:1"
  }
].map((s) => ({ ...s, kind: "melody", ...parseMelody(s.melody, s.transpose || 0) }));

/* ---------- Défis : rythmes de batterie ---------- */

// Une grille de 16 doubles-croches par mesure ; « x » = un coup. Chaque motif est rejoué `repeat` fois.
const PATTERNS = [
  {
    id: "rock", name: "Rock de base", level: 1, bpm: 92, repeat: 4, reward: 450,
    grid: { crash: "x...............|................", hat: "x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.x.", snare: "....x.......x...|....x.......x...", kick: "x.......x.x.....|x.......x.x....." }
  },
  {
    id: "disco", name: "Disco", level: 2, bpm: 108, repeat: 4, reward: 650,
    grid: { hat: "x...x...x...x...|x...x...x...x...", open: "..x...x...x...x.|..x...x...x...x.", snare: "....x.......x...|....x.......x...", kick: "x...x...x...x...|x...x...x...x..." }
  },
  {
    id: "toms", name: "Roulement de toms", level: 2, bpm: 96, repeat: 3, reward: 700,
    grid: { crash: "x...............|................", hat: "x.x.x.x.x.x.x.x.|................", snare: "....x.......x...|x.x.............", tom1: "................|....x.x.........", tom2: "................|........x.x.....", tom3: "................|............x.x.", kick: "x.......x.......|x..............." }
  },
  {
    id: "funk", name: "Funk", level: 3, bpm: 98, repeat: 4, reward: 950,
    grid: { hat: "x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.x.", snare: "....x..x.x..x...|....x..x.x..x..x", kick: "x..x..x...x..x..|x..x..x...x.x..." }
  }
];

export const DRUM_SONGS = PATTERNS.map((p) => {
  const hits = [];
  const bars = p.grid[Object.keys(p.grid)[0]].split("|").length;
  for (let r = 0; r < p.repeat; r++) {
    for (const [pad, row] of Object.entries(p.grid)) {
      const steps = row.replace(/\|/g, "");
      for (let i = 0; i < steps.length; i++) {
        if (steps[i] !== "x") continue;
        if (pad === "crash" && r > 0 && i === 0 && r % 2 === 1) continue;   // crash une reprise sur deux
        hits.push({ beat: r * bars * 4 + i / 4, dur: 0.25, pad });
      }
    }
  }
  hits.sort((a, b) => a.beat - b.beat);
  return { ...p, kind: "drums", notes: hits, beats: p.repeat * bars * 4 };
});

export const ALL_SONGS = [...SONGS, ...DRUM_SONGS];
export const songById = (id) => ALL_SONGS.find((s) => s.id === id) || null;

/* ---------- Score ---------- */

export const WINDOWS = [
  { name: "Parfait", ms: 55, points: 100 },
  { name: "Bien", ms: 110, points: 70 },
  { name: "OK", ms: 170, points: 40 }
];
export const MISS_MS = 170;

export function judge(deltaMs) {
  const d = Math.abs(deltaMs);
  return WINDOWS.find((w) => d <= w.ms) || null;
}

// Multiplicateur de combo : ×1, ×2 à 10, ×3 à 25, ×4 à 50.
export const comboMult = (combo) => (combo >= 50 ? 4 : combo >= 25 ? 3 : combo >= 10 ? 2 : 1);

// Précision en % : points obtenus / points maximum (sans le combo).
export function accuracy(pointsRaw, total) {
  return total ? Math.round((pointsRaw / (total * 100)) * 1000) / 10 : 0;
}

export const starsFor = (acc) => (acc >= 95 ? 3 : acc >= 80 ? 2 : acc >= 60 ? 1 : 0);

// Récompense : la base du morceau × étoiles, + un petit pourcentage du solde. Pleine récompense seulement
// quand on bat son nombre d'étoiles sur ce morceau ; sinon un dixième (pour ne pas farmer en boucle).
export function rewardFor(song, stars, previousStars, balance) {
  if (!stars) return { credits: 0, blue: 0, full: false };
  const full = stars > previousStars;
  const base = song.reward * stars * song.level;
  const wealth = Math.floor(Math.max(0, balance) * 0.002 * stars);
  const credits = Math.floor((base + wealth) * (full ? 1 : 0.1));
  const blue = full && stars === 3 ? song.level : 0;
  return { credits, blue, full };
}

/* ---------- Sauvegarde ---------- */

export const MAX_TRACKS = 4;
export const MAX_EVENTS = 900;           // par piste
export const MAX_SONGS = 8;              // compositions envoyées au jukebox
export const MAX_SONG_EVENTS = MAX_TRACKS * MAX_EVENTS;

export function freshStudio() {
  return {
    best: {},                            // id du morceau -> { stars, score, acc }
    tracks: [],                          // pistes de l'enregistreur : { inst, ev: [[t ms, durée ms, inst, midi, vel %, reg]] }
    prefs: { inst: "piano", strings: "acoustique", reg: "musette", octave: 0, vol: 80, verb: 25, bpm: 100, labels: true },
    songs: [],                           // compositions du jukebox : { id, name, len ms, tracks, verb, ev: [...] }
    played: 0                            // défis terminés
  };
}

function sanitizeEvents(list, max) {
  const ev = [];
  for (const e of (Array.isArray(list) ? list : []).slice(0, max)) {
    if (!Array.isArray(e) || !isInstCode(e[2])) continue;
    const reg = typeof e[5] === "string" ? e[5].slice(0, 12) : "";
    ev.push([Math.max(0, Math.floor(Number(e[0]) || 0)), Math.max(0, Math.floor(Number(e[1]) || 0)), e[2],
      Math.max(0, Math.min(127, Math.floor(Number(e[3]) || 0))), Math.max(5, Math.min(100, Math.floor(Number(e[4]) || 80))), reg]);
  }
  return ev;
}

const INST_CODES = ["piano", "accordeon", "acoustique", "electrique", "harpe", "violon", "violoncelle", "drum"];
export const isInstCode = (x) => INST_CODES.includes(x);

export function sanitizeStudio(raw) {
  const s = freshStudio();
  if (!raw || typeof raw !== "object") return s;
  if (raw.best && typeof raw.best === "object") {
    for (const [id, b] of Object.entries(raw.best)) {
      if (!songById(id) || !b) continue;
      s.best[id] = {
        stars: Math.max(0, Math.min(3, Math.floor(Number(b.stars) || 0))),
        score: Math.max(0, Math.floor(Number(b.score) || 0)),
        acc: Math.max(0, Math.min(100, Number(b.acc) || 0))
      };
    }
  }
  if (Array.isArray(raw.tracks)) {
    for (const t of raw.tracks.slice(0, MAX_TRACKS)) {
      if (!t || !Array.isArray(t.ev)) continue;
      const ev = [];
      for (const e of t.ev.slice(0, MAX_EVENTS)) {
        if (!Array.isArray(e) || !isInstCode(e[2])) continue;
        const reg = typeof e[5] === "string" ? e[5].slice(0, 12) : "";
        ev.push([Math.max(0, Math.floor(Number(e[0]) || 0)), Math.max(0, Math.floor(Number(e[1]) || 0)), e[2],
          Math.max(0, Math.min(127, Math.floor(Number(e[3]) || 0))), Math.max(5, Math.min(100, Math.floor(Number(e[4]) || 80))), reg]);
      }
      s.tracks.push({ inst: typeof t.inst === "string" ? t.inst.slice(0, 24) : "Piste", ev, muted: t.muted === true });
    }
  }
  const p = raw.prefs || {};
  if (INSTRUMENTS.some((i) => i.id === p.inst)) s.prefs.inst = p.inst;
  if (STRINGS.some((i) => i.id === p.strings)) s.prefs.strings = p.strings;
  if (["clarinette", "basson", "musette", "bandoneon"].includes(p.reg)) s.prefs.reg = p.reg;
  s.prefs.octave = Math.max(-2, Math.min(2, Math.floor(Number(p.octave) || 0)));
  s.prefs.vol = Math.max(0, Math.min(100, Math.floor(Number(p.vol ?? 80))));
  s.prefs.verb = Math.max(0, Math.min(100, Math.floor(Number(p.verb ?? 25))));
  s.prefs.bpm = Math.max(40, Math.min(220, Math.floor(Number(p.bpm) || 100)));
  s.prefs.labels = p.labels !== false;
  if (Array.isArray(raw.songs)) {
    for (const sg of raw.songs.slice(0, MAX_SONGS)) {
      if (!sg || typeof sg.id !== "string") continue;
      const ev = sanitizeEvents(sg.ev, MAX_SONG_EVENTS).sort((a, b) => a[0] - b[0]);
      if (!ev.length) continue;
      s.songs.push({
        id: sg.id.replace(/[^a-z0-9]/gi, "").slice(0, 16) || String(s.songs.length),
        name: (typeof sg.name === "string" && sg.name.trim() ? sg.name.trim() : "Ma composition").slice(0, 40),
        len: Math.max(500, Math.min(30 * 60000, Math.floor(Number(sg.len) || 0) || ev.reduce((m, e) => Math.max(m, e[0] + e[1]), 0) + 250)),
        tracks: Math.max(1, Math.min(MAX_TRACKS, Math.floor(Number(sg.tracks) || 1))),
        verb: Math.max(0, Math.min(1, Number(sg.verb ?? 0.2))),
        ev
      });
    }
  }
  s.played = Math.max(0, Math.floor(Number(raw.played) || 0));
  return s;
}

export const totalStars = (st) => Object.values(st.best || {}).reduce((n, b) => n + (b.stars || 0), 0);
export const MAX_STARS = ALL_SONGS.length * 3;
