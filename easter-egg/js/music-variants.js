// js/music-variants.js — versions alternatives des musiques de l'arcade, jouées avec les instruments du Studio Néon
// (piano, accordéon, guitares, harpe, violon, violoncelle, timbales, batterie : voir studio-audio.js).
//
// Chaque version est une réinterprétation d'une vraie œuvre du DOMAINE PUBLIC (musique classique, chants
// traditionnels), choisie pour l'ambiance du thème : Bach pour l'arcade, Satie pour Edgerunners, le Dies irae pour le
// Blackwall, Sakura pour Arasaka, Grieg pour Wilds… Les bandes originales des jeux, elles, sont protégées : on n'en
// reprend aucune mélodie. Les morceaux d'origine de l'arcade ne changent pas : ces versions sont des stations en plus
// dans le jukebox, débloquées en même temps que l'original.
//
// Chaque morceau est écrit comme une petite partition (notes en temps, 1 = une noire), compilée une seule fois en une
// table « double-croche → notes à jouer ». Les notes peuvent tomber entre deux doubles-croches (triolets, swing) :
// elles sont alors décalées à l'intérieur du pas. music.js appelle play(k, index, time, S) à chaque double-croche.
//
// Les instruments sont écrits comme on les jouerait vraiment : basse obstinée et accords tenus aux cordes, main gauche
// de piano en « stride » pour le ragtime, contrebasse qui marche et cymbale swing pour le jazz, guitare grattée et
// arpégée, trémolo de guitare surf, pizzicati, coups d'archet courts dans les passages rapides, roulements de timbales…

/* =====================================================================================================
   OUTILS DE PARTITION
===================================================================================================== */

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const n = (s) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`note illisible : ${s}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
};

// "C4:1 D4+F4:.5 R:2 | E4" → [{ b: début en temps, d: durée, m: [notes] }] ; « | » est une barre de mesure (ignorée).
function seq(text, at = 0) {
  const out = [];
  let b = at;
  for (const tok of text.trim().split(/\s+/)) {
    if (tok === "|") continue;
    const [ns, ds] = tok.split(":");
    const d = ds === undefined ? 1 : Number(ds);
    if (ns !== "R") out.push({ b, d, m: ns.split("+").map(n) });
    b += d;
  }
  return out;
}
const lenOf = (notes) => notes.reduce((e, x) => Math.max(e, x.b + x.d), 0);
const shift = (notes, db, dm = 0) => notes.map((x) => ({ b: x.b + db, d: x.d, m: x.m.map((v) => v + dm) }));
const faster = (notes, f) => notes.map((x) => ({ b: x.b / f, d: x.d / f, m: x.m }));
// Swing : les croches sur le « et » arrivent au dernier tiers du temps.
const swing = (notes) => notes.map((x) => (Math.abs((x.b % 1) - 0.5) < 1e-6 ? { ...x, b: x.b + 1 / 6, d: x.d - 1 / 6 } : x));

// Compile une partition. build(add) appelle add(début, instrument, note, durée, vélocité, registre/pad, étouffé).
function piece(beats, build) {
  const steps = Math.round(beats * 4);
  const table = Array.from({ length: steps }, () => []);
  const add = (b, inst, m, len, vel, reg = "", mute = false) => {
    const s = b * 4;
    const i = Math.floor(s + 1e-6);
    if (i < 0 || i >= steps) return;
    table[i].push({ off: s - i, inst, m: inst === "violoncelle" ? m + 12 : m, len, vel: Math.max(0.05, Math.min(1, vel)), reg, mute });
  };
  build(add);
  return (k, index, time, S) => {
    for (const e of table[index % steps]) {
      const t = time + e.off * S;
      if (e.inst === "drum") k.drum(e.reg, t, e.vel);
      else k.inst(e.inst, e.m, t, e.len * 4 * S, e.vel, e.reg, e.mute);
    }
  };
}

// Joue une suite de notes sur un instrument. o : { vel (nombre ou fonction du temps), legato, reg, mute, tr }
function put(add, inst, notes, o = {}) {
  for (const x of notes) {
    const v = typeof o.vel === "function" ? o.vel(x.b) : o.vel ?? 0.7;
    for (const m of x.m) add(x.b, inst, m + (o.tr || 0), x.d * (o.legato ?? 0.95), v, o.reg || "", o.mute || false);
  }
}

// Batterie en grille : une chaîne par pad et par mesure (« x » coup, « X » accent, « o » fantôme, « . » rien).
function drums(add, at, beatsPerBar, bars, pat, v = 0.7) {
  for (let r = 0; r < bars; r++) {
    for (const [pad, s] of Object.entries(pat)) {
      const step = beatsPerBar / s.length;
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === ".") continue;
        add(at + r * beatsPerBar + i * step, "drum", 0, 0, v * (c === "X" ? 1.25 : c === "o" ? 0.5 : 1), pad);
      }
    }
  }
}

// Roulement (timbales ou caisse claire) : coups serrés qui montent en intensité.
function roll(add, at, beats, inst, m, v0, v1, per = 4, pad = "") {
  const k = Math.round(beats * per);
  for (let i = 0; i < k; i++) add(at + i / per, inst, m, 0.3, v0 + (v1 - v0) * (i / k), pad);
}

const ramp = (a, b, from, to) => (t) => a + (b - a) * Math.max(0, Math.min(1, (t - from) / (to - from)));

/* =====================================================================================================
   NÉON DRIVE — piano solo : Prélude en do majeur (Bach, Clavier bien tempéré, 1722)
   Chaque mesure : un accord de 5 notes égrené en doubles-croches, deux fois. La main gauche tient ses deux notes.
===================================================================================================== */
const BACH = [
  "C4 E4 G4 C5 E5", "C4 D4 A4 D5 F5", "B3 D4 G4 D5 F5", "C4 E4 G4 C5 E5", "C4 E4 A4 E5 A5", "C4 D4 F#4 A4 D5", "B3 D4 G4 D5 G5",
  "B3 C4 E4 G4 C5", "A3 C4 E4 G4 C5", "D3 A3 D4 F#4 C5", "G3 B3 D4 G4 B4", "G3 Bb3 E4 G4 C#5", "F3 A3 D4 A4 D5", "F3 Ab3 D4 F4 B4",
  "E3 G3 C4 G4 C5", "E3 F3 A3 C4 F4", "D3 F3 A3 C4 F4", "G2 D3 G3 B3 F4", "C3 E3 G3 C4 E4"
].map((c) => c.split(" ").map(n));

const vDefault = piece(80, (add) => {
  const dyn = (bar) => 0.42 + 0.22 * Math.sin(Math.PI * Math.min(1, bar / 17));      // monte jusqu'au milieu, retombe
  BACH.forEach((ch, bar) => {
    const v = dyn(bar);
    for (let half = 0; half < 2; half++) {
      const b0 = bar * 4 + half * 2;
      add(b0, "piano", ch[0], 2, v * 0.85);                 // main gauche : note tenue une blanche
      add(b0 + 0.25, "piano", ch[1], 1.75, v * 0.75);       // puis la deuxième, tenue aussi
      [2, 3, 4, 2, 3, 4].forEach((idx, j) => add(b0 + 0.5 + j * 0.25, "piano", ch[idx], 0.9, v * (j % 3 === 0 ? 0.95 : 0.8)));
    }
  });
  [n("C2"), n("C3"), n("E4"), n("G4"), n("C5")].forEach((m, i) => add(76 + i * 0.06, "piano", m, 3.8, 0.5));  // accord final arpégé
});

/* =====================================================================================================
   DERNIER MÉTRO POUR LA LUNE — piano et cordes : Gymnopédie n°1 (Satie, 1888), « lent et douloureux »
   Mesures à 3 temps. Main gauche : basse puis accord (sol maj7 / ré maj7). Thème au piano, puis au violon.
===================================================================================================== */
const vEdge = piece(48, (add) => {
  for (let bar = 0; bar < 16; bar++) {
    const b = bar * 3;
    const odd = bar % 2 === 1;
    add(b, "piano", n(odd ? "D2" : "G2"), 2.9, 0.5);
    for (const m of (odd ? "A3 C#4 F#4" : "B3 D4 F#4").split(" ")) add(b + 1, "piano", n(m), 1.9, 0.33);
    if (bar >= 4) add(b, "violoncelle", n(odd ? "D3" : "G2"), 2.9, 0.32);
  }
  const theme = "R:1 F#5 A5 | G5 F#5 C#5 | B4 C#5 D5 | A4:3";
  put(add, "piano", seq(theme, 12), { vel: 0.55, legato: 1.1 });
  put(add, "piano", seq("F#4:3", 24), { vel: 0.4 });
  put(add, "violon", seq("F#4:3 | E4:3 | D4:3", 27), { vel: 0.3 });                    // les cordes répondent doucement
  put(add, "violon", seq(theme, 36), { vel: 0.6, legato: 1 });
  put(add, "piano", seq(theme, 36), { vel: 0.28, legato: 1 });
});

/* =====================================================================================================
   ROSE ET CYAN — unplugged : Le Printemps (Vivaldi, Les Quatre Saisons, 1725), ici en ré majeur
   Thème au violon, écho doux au piano (comme dans la partition), « chants d'oiseaux » en trilles, guitare et cajón.
===================================================================================================== */
const SPRING_M = "F#5:.5 F#5:.5 F#5:.5 E5:.25 D5:.25 A5:1.5 A5:.25 G5:.25";
const SPRING = `${SPRING_M} | ${SPRING_M} | F#5:.5 G5:.5 A5:.5 G5:.5 F#5:1 E5:1 | D5:3 D5:1`;
const vNeon = piece(64, (add) => {
  put(add, "violon", seq("R:3 D5:1"), { vel: 0.6 });
  put(add, "violon", seq(SPRING, 4), { vel: 0.72, reg: "stacc", legato: 0.9 });
  put(add, "piano", seq(SPRING, 20), { vel: 0.32, legato: 0.85 });                     // l'écho, piano
  // les oiseaux : trilles du violon (doubles-croches alternées)
  for (let i = 0; i < 3; i++) {
    const [a, b] = i % 2 ? ["C#6", "D6"] : ["A5", "B5"];
    for (let j = 0; j < 8; j++) add(36 + i * 4 + j * 0.25, "violon", n(j % 2 ? b : a), 0.22, 0.45, "stacc");
    add(36 + i * 4 + 2.5, "harpe", n(i % 2 ? "E6" : "F#6"), 0.5, 0.35);
  }
  put(add, "violon", seq(SPRING, 48), { vel: 0.8, reg: "stacc", legato: 0.9 });
  put(add, "piano", seq(SPRING, 48), { vel: 0.35, tr: -12 });
  // guitare : grattage bas, bas, haut, haut, bas, haut
  const chords = ["D", "D", "D", "DA", "D", "D", "D", "DA", "D", "A", "D", "A", "D", "D", "D", "DA"];
  const V = { D: "D3 A3 D4 F#4", A: "E3 A3 C#4 E4 A4" };
  chords.forEach((c, bar) => {
    [[0, 0.75, false], [1, 0.6, false], [1.5, 0.45, true], [2.5, 0.5, true], [3, 0.65, false], [3.5, 0.45, true]].forEach(([t, v, up]) => {
      const name = c.length > 1 && t >= 2 ? c[1] : c[0];
      const notes = V[name].split(" ").map(n);
      (up ? notes.slice(1).reverse() : notes).forEach((m, i) => add(bar * 4 + t + i * 0.015, "acoustique", m, 0.9, v * (i ? 0.85 : 1)));
    });
    add(bar * 4, "acoustique", n(c[0] === "D" ? "D2" : "A2"), 1.8, 0.7);
    add(bar * 4 + 2, "acoustique", n(c.length > 1 ? "A2" : c[0] === "D" ? "A2" : "E2"), 1.8, 0.6);
  });
  drums(add, 4, 4, 7, { kick: "x.......x.......", rim: "....x.......x...", hat: "..x...x...x...x." }, 0.55);
  drums(add, 36, 4, 3, { hat: "x.x.x.x.x.x.x.x." }, 0.35);
  drums(add, 48, 4, 4, { kick: "x.....x.x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, 0.6);
  add(48, "drum", 0, 0, 0.7, "crash");
});

/* =====================================================================================================
   DERRIÈRE LE MUR — violoncelles : Dies irae (chant grégorien, XIIIe siècle), le thème du Jugement
   Bourdon de ré, trémolo des violons, le chant aux violoncelles, puis aux violons, puis à tout l'ensemble.
===================================================================================================== */
const DIES = "F:1 E:1 F:1 D:1 E:1 C:1 D:2 D:4";
const DIES_BASS = "D:1 C:1 D:1 Bb:1 C:1 A:1 D:2 D:4";
const oct = (text, o) => text.split(" ").map((t) => { const [a, d] = t.split(":"); return `${a}${o}:${d}`; }).join(" ");
const vBlackwall = piece(64, (add) => {
  for (let bar = 0; bar < 16; bar++) {
    if (bar < 2 || bar === 5 || bar === 9 || bar >= 13) { add(bar * 4, "violoncelle", n("D2"), 3.9, 0.5); add(bar * 4, "violoncelle", n("A2"), 3.9, 0.35); }
    if (bar % 2 === 0 && bar < 13) add(bar * 4, "timbale", n("D2"), 2, 0.55);
  }
  for (let i = 0; i < 32; i++) add(i * 0.25, "violon", n(i % 2 ? "D5" : "A4"), 0.22, 0.12 + i * 0.006, "stacc");   // trémolo qui monte
  put(add, "violoncelle", seq(oct(DIES, 3), 8), { vel: 0.7, legato: 1 });
  put(add, "violoncelle", seq(oct(DIES_BASS, 2), 8), { vel: 0.45, legato: 1 });
  put(add, "violon", seq(oct(DIES, 4), 24), { vel: 0.6, legato: 1 });
  put(add, "violoncelle", seq(oct(DIES, 3), 24), { vel: 0.55, legato: 1 });
  put(add, "violoncelle", seq(oct(DIES_BASS, 2), 24), { vel: 0.5, legato: 1 });
  for (let i = 0; i < 8; i++) add(24 + i * 1.5, "harpe", n(["D3", "A3", "F4", "D4", "A3", "F3", "D3", "A2"][i]), 1.5, 0.35);
  roll(add, 36, 4, "timbale", n("A2"), 0.15, 0.6, 6);
  // tutti, fortissimo
  put(add, "violon", seq(oct(DIES, 5), 40), { vel: 0.8, legato: 1 });
  put(add, "violon", seq(oct(DIES, 4), 40), { vel: 0.7, legato: 1 });
  put(add, "violoncelle", seq(oct(DIES, 3), 40), { vel: 0.8, legato: 1 });
  put(add, "piano", seq(oct(DIES_BASS, 2), 40), { vel: 0.7 });
  put(add, "piano", seq(oct(DIES_BASS, 1), 40), { vel: 0.6 });
  for (const x of seq(oct(DIES_BASS, 2), 40)) add(x.b, "timbale", x.m[0], 1, 0.75);
  add(40, "drum", 0, 0, 0.8, "crash");
  put(add, "piano", seq(oct("F:1 E:1 F:1 D:3", 5), 56), { vel: 0.3 });               // l'écho, tout là-haut
  add(60, "violoncelle", n("D2"), 4, 0.45);
});

/* =====================================================================================================
   ACIER ET CERISIERS — koto : Sakura Sakura (chant traditionnel japonais, gamme miyako-bushi)
   Le koto (harpe) chante, un second koto égrène l'accompagnement, le shakuhachi (violon doux) double, taiko.
===================================================================================================== */
const SAKURA = "A4 A4 B4:2 | A4 A4 B4:2 | A4 B4 C5 B4 | A4 B4:.5 A4:.5 F4:2 | E4 C4 E4 F4 | E4 E4:.5 C4:.5 B3:2 | " +
  "A4 B4 C5 B4 | A4 B4:.5 A4:.5 F4:2 | E4 C4 E4 F4 | E4 E4:.5 C4:.5 B3:2 | A4 A4 B4:2 | A4 A4 B4:2 | E4 F4 B4:.5 A4:.5 F4 | E4:4";
const vArasaka = piece(64, (add) => {
  const mel = seq(SAKURA, 8);
  for (const x of mel) {
    const second = x.b >= 32;
    add(x.b, "harpe", x.m[0] + (second ? 12 : 0), x.d * 1.4, 0.72);
    if (x.d >= 2) add(x.b + x.d / 2, "harpe", x.m[0] + (second ? 12 : 0), x.d / 2, 0.32);   // le koto repince les notes longues
    if (x.b % 4 === 0) add(x.b - 0.06, "harpe", x.m[0] - 1 + (second ? 12 : 0), 0.1, 0.25);  // petite note d'agrément
  }
  put(add, "violon", mel.filter((x) => x.b >= 32), { vel: 0.4, legato: 1 });
  const arp = "A2 E3 A3 B3 C4 B3 A3 E3".split(" ").map(n);
  const arpF = "F2 C3 F3 A3 B3 A3 F3 C3".split(" ").map(n);
  for (let bar = 0; bar < 16; bar++) {
    const a = bar % 4 === 3 ? arpF : arp;
    a.forEach((m, i) => add(bar * 4 + i * 0.5, "harpe", m, 0.9, 0.3));
    if (bar >= 2) add(bar * 4, "drum", 0, 0, 0.55, "tom3");
    if (bar >= 8 && bar < 15) add(bar * 4 + 2.5, "drum", 0, 0, 0.35, "tom2");
    if (bar % 4 === 2) add(bar * 4, "timbale", n("A2"), 2, 0.5);
  }
});

/* =====================================================================================================
   MARCHE DE FER — fanfare : d'après « Mars » (Holst, Les Planètes, 1916)
   Mesures à 5 temps et l'ostinato de Mars sur sol : triolet, deux croches, trois noires. Les cordes montent par
   demi-tons, la caisse claire entre, puis les accords éclatent.
===================================================================================================== */
const MARS_HITS = [0, 1 / 3, 2 / 3, 1, 1.5, 2, 3, 4];
const vMilitech = piece(80, (add) => {
  for (let bar = 0; bar < 16; bar++) {
    const b = bar * 5;
    const v = Math.min(0.95, 0.35 + bar * 0.04);
    for (const h of MARS_HITS) {
      add(b + h, "violoncelle", n("G2"), 0.25, v, "stacc");
      add(b + h, "acoustique", n("G2"), 0.25, v * 0.8, "", true);
      if (bar >= 4) add(b + h, "timbale", n("G2"), 0.3, v * 0.7);
      if (bar >= 6) add(b + h, "drum", 0, 0, v * 0.6, "snare");
    }
    if (bar >= 8 && bar < 12) add(b, "drum", 0, 0, 0.6, "kick");
  }
  put(add, "violon", seq("G4+D5:10 | Ab4+Db5:10", 20), { vel: 0.45, legato: 1 });
  ["G3", "Ab3", "A3", "Bb3"].forEach((m, i) => {                                       // la montée par demi-tons
    add(40 + i * 5, "violoncelle", n(m), 4.9, 0.6 + i * 0.05);
    for (let j = 0; j < 20; j++) add(40 + i * 5 + j * 0.25, "violon", n(m) + 12 + (j % 2 ? 6 : 0), 0.22, 0.35 + i * 0.05, "stacc");
  });
  for (let bar = 12; bar < 15; bar++) {                                                 // les accords éclatent sur 3, 4, 5
    for (const t of [2, 3, 4]) {
      for (const m of ["G4", "Db5", "F5"]) add(bar * 5 + t, "violon", n(m), 0.8, 0.8, "stacc");
      for (const m of ["G2", "Db3"]) add(bar * 5 + t, "violoncelle", n(m), 0.8, 0.8, "stacc");
      add(bar * 5 + t, "drum", 0, 0, 0.9, "kick");
    }
    add(bar * 5 + 2, "drum", 0, 0, 0.8, "crash");
  }
  for (const h of MARS_HITS) for (const m of ["G2", "G3", "G4"]) add(75 + h, "violon", n(m) + 12, 0.25, 0.9, "stacc");
  roll(add, 79, 1, "drum", 0, 0.3, 0.9, 8, "snare");
});

/* =====================================================================================================
   DERNIER VERRE — trio jazz : When the Saints Go Marching In (traditionnel), en swing lent
   Piano (thème, puis thème avec des « blue notes »), contrebasse qui marche, batterie aux balais et à la ride.
===================================================================================================== */
const SAINTS = "R:1 C5 E5 F5 | G5:4 | R:1 C5 E5 F5 | G5:4 | R:1 C5 E5 F5 | G5:2 E5:2 | C5:2 E5:2 | D5:4 | " +
  "R:1 E5 E5 D5 | C5:3 C5 | E5:2 G5:2 | G5 F5:3 | R:2 E5 F5 | G5:2 E5:2 | C5:2 D5:2 | C5:4";
const SAINTS_CH = ["C", "C", "C", "C", "C", "C", "C", "G7", "G7", "C", "C7", "F", "Fm", "C", "G7", "C"];
const ROOT = { C: "C", G7: "G", C7: "C", F: "F", Fm: "F" };
const VOICE = { C: "E4 A4 D5", G7: "F4 B4 E5", C7: "E4 Bb4 D5", F: "A4 C5 E5", Fm: "Ab4 C5 Eb5" };
const WALK = { C: ["C2", "E2", "G2", "A2"], G7: ["G2", "B2", "D3", "F2"], C7: ["C2", "E2", "G2", "Bb2"], F: ["F2", "A2", "C3", "D3"], Fm: ["F2", "Ab2", "C3", "B2"] };
const vAfterlife = piece(128, (add) => {
  for (let chorus = 0; chorus < 2; chorus++) {
    const at = chorus * 64;
    put(add, "piano", swing(seq(SAINTS, at)), { vel: chorus ? 0.62 : 0.55, legato: 0.9 });
    if (chorus) {                                                                        // deuxième chorus : réponses bluesy
      for (const b of [4, 12, 28, 36]) put(add, "piano", swing(seq("R:1 Eb5:.5 E5:.5 G5:.5 A5:.5 G5:1", at + b)), { vel: 0.45 });
      put(add, "piano", swing(seq("C6:.5 Bb5:.5 G5:.5 Eb5:.5 E5:2", at + 60)), { vel: 0.4 });
    }
    SAINTS_CH.forEach((c, bar) => {
      const b = at + bar * 4;
      for (const t of [1 + 2 / 3, 3]) for (const m of VOICE[c].split(" ")) add(b + t, "piano", n(m) - 12, 0.6, 0.3);   // accords à la main gauche
      WALK[c].forEach((m, i) => add(b + i, "acoustique", n(m), 0.9, 0.85, "", true));                                  // contrebasse
      add(b, "drum", 0, 0, 0.25, "kick");
    });
    drums(add, at, 4, 16, { ride: "x....x.xx....x.x", hat: "....x.......x..." }, 0.45);
  }
  for (let i = 0; i < 6; i++) add(124 + 2 + i / 3, "drum", 0, 0, 0.3 + i * 0.07, "snare");                           // relance en triolets
});

/* =====================================================================================================
   SOUVENIRS D'UN AUTRE — harpe : Berceuse (Brahms, Wiegenlied, 1868)
   Mesures à 3 temps. Harpe en arpèges, mélodie à la harpe (et au piano la seconde fois), violoncelle très doux.
===================================================================================================== */
const LULLABY = "R:2 E4:.5 E4:.5 | G4:2 E4:.5 E4:.5 | G4:2 E4:.5 G4:.5 | C5 B4:1.5 A4:.5 | A4 G4 D4:.5 E4:.5 | F4 D4 D4:.5 E4:.5 | " +
  "F4:2 D4:.5 F4:.5 | B4:.5 A4:.5 G4 B4 | C5:2 C4:.5 C4:.5 | C5:2 A4:.5 F4:.5 | G4:2 E4:.5 C4:.5 | F4 G4 A4 | G4:2 C4:.5 C4:.5 | " +
  "C5:2 A4:.5 F4:.5 | G4:2 E4:.5 C4:.5 | F4 E4 D4 | C4:3";
const LULL_CH = ["C", "C", "C", "F", "C", "G7", "G7", "G7", "C", "F", "C", "G7", "C", "F", "C", "G7", "C", "C", "F", "C"];
const HARP_CH = { C: "C3 G3 C4 E4 G4 C5", F: "F2 C3 F3 A3 C4 F4", G7: "G2 D3 G3 B3 F4 G4" };
const vBraindance = piece(60, (add) => {
  const mel = seq(LULLABY);
  put(add, "harpe", mel, { vel: 0.7, tr: 12, legato: 1.6 });
  put(add, "piano", mel.filter((x) => x.b >= 27), { vel: 0.3, legato: 1 });
  LULL_CH.forEach((c, bar) => {
    HARP_CH[c].split(" ").map(n).forEach((m, i) => add(bar * 3 + i * 0.5, "harpe", m, 1.5, i ? 0.3 : 0.4));
    if (bar % 2 === 0) add(bar * 3, "violoncelle", n(HARP_CH[c].split(" ")[0]), 5.8, 0.22);
  });
  "C4 E4 G4 C5 E5 G5 C6 E6".split(" ").map(n).forEach((m, i) => add(57 + i * 0.12, "harpe", m, 2, 0.35));   // glissando final
});

/* =====================================================================================================
   SANS FOI NI LOI — électrique : surf rock (original), dans l'esprit des guitares surf des années 60
   Mode phrygien dominant (mi, fa, sol♯, la, si, do, ré), trémolo en doubles-croches, glissando, batterie surf.
===================================================================================================== */
const SURF_A = "E5 F5 G#5 A5 | B5 C6 B5 A5 | G#5 A5 G#5 F5 | E5 E5 R:2";
const SURF_B = "B4 C5 D5 E5 | F5 E5 D5 C5 | B4 C5 B4 A4 | G#4 G#4 R:2";
function tremolo(add, notes, v) {                                                       // chaque note devient des doubles-croches
  for (const x of notes) for (let i = 0; i < x.d * 4; i++) add(x.b + i / 4, "electrique", x.m[0], 0.22, v * (i % 2 ? 0.75 : 1), "", true);
}
const vDogtown = piece(64, (add) => {
  for (let i = 0; i < 16; i++) add(4 + i * 0.25, "electrique", n("E6") - i, 0.2, 0.7, "", true);   // le glissando qui descend
  tremolo(add, seq(SURF_A, 8), 0.75);
  tremolo(add, seq(SURF_B, 24), 0.7);
  tremolo(add, shift(seq(SURF_A, 40), 0, -12), 0.8);
  tremolo(add, seq("B4 C5 B4 A4 | G#4 G#4 R:2", 56), 0.7);
  for (const m of ["E2", "B2", "E3", "G#3"]) add(63, "electrique", n(m), 1, 0.9);
  const CH = { E: "E3 G#3 B3", F: "F3 A3 C4", Dm: "D3 F3 A3" };
  const prog = ["E", "E", "E", "F", "E", "E", "E", "Dm", "E", "E", "E", "F", "E", "E", "E", "E"];
  prog.forEach((c, bar) => {
    if (bar >= 2) for (const t of [0.5, 1.5, 2.5, 3.5]) CH[c].split(" ").map(n).forEach((m, i) => add(bar * 4 + t + i * 0.01, "acoustique", m, 0.4, 0.4, "", true));
    const r = n(CH[c].split(" ")[0]) - 12;
    if (bar >= 2) [0, 0, 12, 0, 0, 0, 12, 0].forEach((o, i) => add(bar * 4 + i * 0.5, "acoustique", r + o, 0.45, 0.75, "", true));
  });
  drums(add, 0, 4, 1, { tom1: "........xx......", tom2: "..........xx....", tom3: "............xxxx" }, 0.6);
  drums(add, 8, 4, 14, { kick: "x.....x.x.......", snare: "....x.......x...", ride: "x.x.x.x.x.x.x.x." }, 0.65);
  for (const b of [8, 24, 40]) add(b, "drum", 0, 0, 0.75, "crash");
  for (const b of [20, 36, 52]) drums(add, b + 2, 2, 1, { snare: "xxxx", tom3: "....xxxx" }, 0.55);
});

/* =====================================================================================================
   BALLADE DU CHAT QUI PUE — musette : French Cancan (Offenbach, Orphée aux Enfers, 1858)
   Accordéon musette au chant, basses « boum-tchac » (basse, puis accord), batterie de bal.
===================================================================================================== */
const CANCAN = "C4 D4:.5 F4:.5 E4:.5 D4:.5 G4 | G4 G4:.5 A4:.5 E4:.5 F4:.5 D4 | D4 D4:.5 F4:.5 E4:.5 D4:.5 C4:.5 C5:.5 | " +
  "B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 C4";
const CAN_CH = [["C", "G7"], ["G7", "G7"], ["G7", "C"], ["G7", "C"]];
const ACC_BASS = { C: ["C3", "G2", "C4 E4 G4"], G7: ["G2", "D3", "F3 B3 D4"] };
const vChat = piece(64, (add) => {
  for (let p = 0; p < 4; p++) {
    const at = p * 16;
    put(add, "accordeon", seq(CANCAN, at), { vel: 0.72, reg: "musette", tr: p >= 2 ? 12 : 0, legato: 0.85 });
    if (p === 3) put(add, "piano", seq(CANCAN, at), { vel: 0.35, tr: 12 });
    CAN_CH.forEach((pair, bar) => {
      pair.forEach((c, half) => {
        const [b1, b2, chord] = ACC_BASS[c];
        const b = at + bar * 4 + half * 2;
        add(b, "accordeon", n(half && pair[0] === c ? b2 : b1), 0.45, 0.7, "basson");     // boum (basse, puis la quinte)
        chord.split(" ").map(n).forEach((m) => add(b + 1, "accordeon", m - 12, 0.4, 0.4, "clarinette"));   // tchac
      });
    });
    drums(add, at, 4, 4, { kick: "x...x...x...x...", snare: "..x...x...x...x." }, p ? 0.6 : 0.45);
    add(at, "drum", 0, 0, 0.6, "crash");
  }
  add(63.5, "violoncelle", n("C2"), 0.5, 0.9);                                           // le « pouet »
});

/* =====================================================================================================
   CHANT DES PLAINES — orchestre : Dans l'antre du roi de la montagne (Grieg, Peer Gynt, 1875)
   Le thème en pizzicati graves, puis aux violons, puis deux fois plus vite, archet, timbales et tout l'orchestre.
===================================================================================================== */
const KING = "B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4 | F4:.5 C#4:.5 F4 E4:.5 C4:.5 E4 | " +
  "B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2";
const KING2 = "F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5 | C5:.5 G#4:.5 C5 B4:.5 G4:.5 B4 | " +
  "F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:.5 F#5:.5 | E5:.5 C#5:.5 A#4:.5 C#5:.5 E5:2";
const vWilds = piece(64, (add) => {
  const k1 = seq(KING), k2 = seq(KING2);
  put(add, "harpe", shift(k1, 0, -12), { vel: 0.6, legato: 0.35 });                     // pizzicati graves
  put(add, "violoncelle", shift(k1, 0, -12), { vel: 0.35, reg: "stacc", legato: 0.4 });
  put(add, "harpe", shift(k2, 16), { vel: 0.6, legato: 0.35 });                        // pizzicati des violons
  put(add, "violon", shift(k2, 16), { vel: 0.4, reg: "stacc", legato: 0.45 });
  for (let bar = 0; bar < 8; bar++) add(bar * 4, "timbale", n(bar % 2 ? "F#2" : "B2"), 1.5, 0.3 + bar * 0.04);
  // deux fois plus vite, à l'archet
  const fast = [...shift(faster(k1, 2), 32), ...shift(faster(k2, 2), 40)];
  put(add, "violon", fast, { vel: 0.6, reg: "stacc", legato: 0.8 });
  put(add, "violoncelle", shift(fast, 0, -12), { vel: 0.6, reg: "stacc", legato: 0.8 });
  const tutti = [...shift(faster(k1, 2), 48), ...shift(faster(k2, 2).filter((x) => x.b < 4), 56)];
  put(add, "violon", tutti, { vel: 0.85, reg: "stacc", legato: 0.8 });
  put(add, "violon", shift(tutti, 0, 12), { vel: 0.6, reg: "stacc", legato: 0.8 });
  put(add, "violoncelle", shift(tutti, 0, -12), { vel: 0.85, reg: "stacc", legato: 0.8 });
  put(add, "piano", shift(tutti, 0, -24), { vel: 0.5 });
  for (let b = 32; b < 60; b++) add(b, "timbale", n(Math.floor(b / 2) % 2 ? "F#2" : "B2"), 0.8, b < 48 ? 0.5 : 0.75);
  for (let b = 32; b < 60; b += 2) add(b, "drum", 0, 0, b < 48 ? 0.5 : 0.75, "tom3");
  for (const b of [48, 52, 56]) add(b, "drum", 0, 0, 0.75, "crash");
  for (const t of [60, 61, 62]) {                                                          // accords finaux
    for (const m of ["B2", "F#3"]) add(t, "violoncelle", n(m), 0.7, 0.85, "stacc");
    for (const m of ["B3", "D4", "F#4", "B4"]) add(t, "violon", n(m), 0.7, 0.85, "stacc");
    add(t, "timbale", n("B2"), 1, 0.9);
    add(t, "drum", 0, 0, 0.9, "crash");
  }
  roll(add, 63, 1, "timbale", n("F#2"), 0.3, 0.8, 8);
});

/* =====================================================================================================
   PREMIER JOUR — acoustique : Au matin (Grieg, Peer Gynt, 1875), en mesures à 6/8
   La flûte (harpe) lance le motif, le hautbois (guitare) répond, puis les deux ensemble, guitare en arpèges.
===================================================================================================== */
const MORNING = "G#5:1 F#5:.5 E5:1 D#5:.5 | E5:1 F#5:.5 G#5:1 F#5:.5 | E5:1 D#5:.5 E5:1 F#5:.5 | G#5:3";
const vTerraria = piece(48, (add) => {
  const mel = seq(MORNING);
  put(add, "harpe", shift(mel, 6), { vel: 0.68, legato: 1.4 });
  put(add, "acoustique", shift(mel, 18, -12), { vel: 0.62, legato: 1.2 });
  put(add, "harpe", shift(mel, 30, 12), { vel: 0.6, legato: 1.4 });
  put(add, "acoustique", shift(mel, 30), { vel: 0.55 });
  const E = ["E2", "B3", "E4", "G#4"], B = ["B1", "B3", "D#4", "F#4"];
  for (let bar = 0; bar < 16; bar++) {
    const ch = (bar % 4 === 3 ? B : E).map(n);
    for (const half of [0, 1.5]) {
      add(bar * 3 + half, "acoustique", ch[0], 1.4, 0.6);
      [1, 2, 3].forEach((i, j) => add(bar * 3 + half + 0.5 * (j + 0), "acoustique", ch[i], 1, 0.35));
    }
    if (bar >= 2 && bar < 14) { add(bar * 3, "drum", 0, 0, 0.3, "kick"); add(bar * 3 + 1.5, "drum", 0, 0, 0.3, "rim"); }
  }
  "E4 G#4 B4 E5 G#5 B5 E6".split(" ").map(n).forEach((m, i) => add(45 + i * 0.1, "harpe", m, 2, 0.4));
});

/* =====================================================================================================
   LUMIÈRE DE L'ARBRE — cordes : sur la basse obstinée du Lamento de Didon (Purcell, Didon et Énée, 1689)
   Le violoncelle répète la basse qui descend par demi-tons ; les violons chantent par-dessus des « soupirs »
   (appoggiatures qui se résolvent), harpe et timbales à la dernière reprise.
===================================================================================================== */
const GROUND = "G3:2 F#3:2 F3:2 E3:2 Eb3:2 D3:4 Bb2:2 C3:2 D3:2 G2:4";
const GROUND_UP = [["D4", "G4"], ["D4", "A4"], ["D4", "A4"], ["C4", "Bb4"], ["C4", "G4"], ["D4", "F#4"], ["D4", "G4"], ["C4", "Eb4"], ["D4", "F#4"], ["D4", "G4"]];
const LAMENT_A = "D5:2 C5:1 Bb4:1 A4:2 G4:2 Bb4:1.5 A4:.5 G4:2 F#4:2 G4:2 C5:2 A4:2 G4:4";
const LAMENT_B = "Bb5:2 A5:1 G5:1 F5:2 E5:1 G5:1 Eb5:2 D5:2 C5:1.5 A4:.5 Bb4:2 Eb5:2 D5:1 C5:1 G4:4";
const vElden = piece(72, (add) => {
  for (let rep = 0; rep < 3; rep++) {
    const at = rep * 24;
    const g = seq(GROUND, at);
    put(add, "violoncelle", g, { vel: 0.6, legato: 1 });
    g.forEach((x, i) => {
      for (const m of GROUND_UP[i]) add(x.b, "violon", n(m), x.d, rep ? 0.28 : 0.35);
      if (rep === 2) for (let j = 0; j < x.d * 2; j++) add(x.b + j * 0.5, "harpe", n(GROUND_UP[i][j % 2]) + 12, 1, 0.3);
    });
    if (rep === 2) { put(add, "piano", shift(g, 0, -12), { vel: 0.4 }); add(at, "timbale", n("G2"), 2, 0.6); add(at + 10, "timbale", n("D2"), 2, 0.6); }
  }
  put(add, "violon", seq(LAMENT_A, 24), { vel: 0.62, legato: 1 });
  put(add, "violon", seq(LAMENT_B, 48), { vel: 0.72, legato: 1 });
  put(add, "violon", seq(LAMENT_A, 48), { vel: 0.35, legato: 1, tr: -12 });
});

/* =====================================================================================================
   TABLE DE MINUIT — piano-bar : The Entertainer (Scott Joplin, 1902)
   Main droite syncopée, main gauche en « stride » (basse, accord, basse, accord). La seconde fois, l'accordéon chante.
===================================================================================================== */
const ENT = {
  r1: "E5:.25 C6:.5 E5:.25 C6:.5 E5:.25 C6:2.25",
  r2: "C6:.25 D6:.25 D#6:.25 E6:.25 C6:.25 D6:.25 E6:.5 B5:.25 D6:.5 C6:.75 D5:.25 D#5:.25",
  r4: "A5:.25 G5:.25 F#5:.25 A5:.25 C6:.25 E6:.5 D6:.25 C6:.25 A5:.25 D6:1 D5:.25 D#5:.25"
};
const ENT_FORM = ["r1", "r2", "r1", "r4", "r1", "r2", "r1", "r2"];
const ENT_CH = { r1: ["C", "C"], r2: ["C", "G7"], r4: ["D7", "G7"] };
const STRIDE = { C: ["C2", "G2", "G3 C4 E4"], G7: ["G2", "D2", "F3 B3 D4"], D7: ["D2", "A2", "F#3 C4 D4"] };
const vBalatro = piece(64, (add) => {
  for (let pass = 0; pass < 2; pass++) {
    ENT_FORM.forEach((r, i) => {
      const at = pass * 32 + i * 4;
      put(add, pass ? "accordeon" : "piano", seq(ENT[r], at), { vel: pass ? 0.65 : 0.58, reg: "musette", tr: pass ? -12 : 0, legato: 0.9 });
      // stride : basse (en octave), accord, basse (ou la quinte si l'accord ne change pas), accord
      ENT_CH[r].forEach((c, half) => {
        const [bass, alt, chord] = STRIDE[c];
        const b = at + half * 2;
        const low = half && ENT_CH[r][0] === c ? alt : bass;
        add(b, "piano", n(low), 0.9, 0.55);
        add(b, "piano", n(low) + 12, 0.9, 0.4);
        chord.split(" ").map(n).forEach((m) => add(b + 1, "piano", m, 0.5, 0.33));
      });
    });
  }
  drums(add, 32, 4, 8, { hat: "....x.......x...", kick: "x.......x......." }, 0.35);
});

/* =====================================================================================================
   RUN SANS FIN — électrique : Toccata en ré mineur (attribuée à Bach), version métal
   L'ouverture célèbre (mordant, descente sur do♯ – ré) à la guitare saturée, octave après octave, l'accord diminué
   qui monte, puis la section rapide : riff étouffé en doubles-croches, accords de puissance, batterie.
===================================================================================================== */
const TOCCATA = "A4:.25 G4:.25 A4:2.5 R:1 | G4:.25 F4:.25 E4:.25 D4:.25 C#4:1 D4:2 | A3:.25 G3:.25 A3:2.5 R:1 | E3:.5 F3:.5 C#3:1 D3:2 | " +
  "A2:.25 G2:.25 A2:2.5 R:1 | G2:.25 F2:.25 E2:.25 D2:.25 C#2:1 D2:2";
const vCells = piece(64, (add) => {
  put(add, "electrique", seq(TOCCATA), { vel: 0.85, legato: 1 });
  put(add, "piano", seq(TOCCATA), { vel: 0.4, tr: -12 });
  "C#3 E3 G3 Bb3 C#4 E4 G4 Bb4 C#5 E5 G5 Bb5".split(" ").map(n).forEach((m, i) => add(24 + i * 0.25, "electrique", m, 0.3, 0.6 + i * 0.03, "", true));
  for (const m of ["D2", "A2", "D3", "F3", "A3", "D4"]) add(28, "electrique", n(m), 3.5, 0.9);
  add(28, "drum", 0, 0, 0.9, "crash");
  add(28, "timbale", n("D2"), 3, 0.8);
  // section rapide
  const POWER = { Dm: "D2", Bb: "Bb1", A: "A1", Gm: "G1" };
  const prog = ["Dm", "Dm", "Bb", "A", "Dm", "Dm", "Gm", "A"];
  prog.forEach((c, i) => {
    const b = 32 + i * 4;
    const r = n(POWER[c]) + 12;
    for (let s = 0; s < 16; s++) {
      const accent = s % 4 === 0;
      if (accent) [0, 7, 12].forEach((o, j) => add(b + s / 4 + j * 0.004, "electrique", r + o, 0.24, 0.85));
      else add(b + s / 4, "electrique", r, 0.2, 0.6, "", true);
    }
    const lick = i % 2 === 0 ? "A4:.25 G4:.25 A4:.5 R:1 G4:.25 F4:.25 E4:.25 D4:.25 C#4:.5 D4:.5" : "R:4";
    put(add, "electrique", seq(lick, b), { vel: 0.7, legato: 0.9, tr: c === "Bb" ? -2 : c === "A" ? -1 : c === "Gm" ? -2 : 0 });
  });
  drums(add, 32, 4, 8, { kick: "x.x.x.x.x.x.x.x.", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, 0.7);
  for (const b of [32, 48]) add(b, "drum", 0, 0, 0.85, "crash");
  drums(add, 60, 4, 1, { snare: "........xxxxxxxx", tom3: "............x.x." }, 0.6);
});

/* ===================================================================================================== */

// fx : niveau (trim) et effets de music.js ; studioVerb : réverbération des instruments du Studio.
// Les niveaux ont été réglés en mesurant chaque version à côté de son original, pour un volume proche.
const fx = (trim, studioVerb) => ({ trim, feedback: 0, wet: 0, reverb: 0, studioVerb });

// bars : longueur de la boucle en mesures de 4 temps (= nombre de temps de la partition / 4).
export const VARIANT_TRACKS = {
  "v-default":     { bpm: 66,  bars: 20, fx: fx(0.73, 0.35),  play: vDefault },
  "v-edgerunners": { bpm: 66,  bars: 12, fx: fx(0.84, 0.45),  play: vEdge },
  "v-neon":        { bpm: 112, bars: 16, fx: fx(0.46, 0.25),  play: vNeon },
  "v-blackwall":   { bpm: 60,  bars: 16, fx: fx(0.43, 0.5),   play: vBlackwall },
  "v-arasaka":     { bpm: 72,  bars: 16, fx: fx(0.83, 0.45),  play: vArasaka },
  "v-militech":    { bpm: 150, bars: 20, fx: fx(0.35, 0.3),   play: vMilitech },
  "v-afterlife":   { bpm: 96,  bars: 32, fx: fx(0.74, 0.3),  play: vAfterlife },
  "v-braindance":  { bpm: 72,  bars: 15, fx: fx(0.78, 0.5),   play: vBraindance },
  "v-dogtown":     { bpm: 150, bars: 16, fx: fx(0.55, 0.35), play: vDogtown },
  "v-chatquipue":  { bpm: 138, bars: 16, fx: fx(0.54, 0.2),  play: vChat },
  "v-wilds":       { bpm: 116, bars: 16, fx: fx(0.36, 0.4),  play: vWilds },
  "v-terraria":    { bpm: 90,  bars: 12, fx: fx(0.93, 0.3),   play: vTerraria },
  "v-eldenring":   { bpm: 66,  bars: 18, fx: fx(0.56, 0.55), play: vElden },
  "v-balatro":     { bpm: 84,  bars: 16, fx: fx(0.53, 0.25),  play: vBalatro },
  "v-deadcells":   { bpm: 132, bars: 16, fx: fx(0.5, 0.3),  play: vCells }
};

// Stations du jukebox (nom, description), dans l'ordre des originaux. `of` : la station d'origine.
export const VARIANT_STATIONS = [
  ["default", "Néon Drive — piano solo", "Le Prélude en do de Bach (1722), au piano."],
  ["edgerunners", "Dernier métro pour la Lune — piano et cordes", "La Gymnopédie n°1 de Satie (1888) : piano, violon, violoncelle."],
  ["neon", "Rose et cyan — unplugged", "Le Printemps de Vivaldi (1725) : violon, guitare, cajón."],
  ["blackwall", "Derrière le mur — violoncelles", "Le Dies irae (chant grégorien) : violoncelles, timbales, trémolos."],
  ["arasaka", "Acier et cerisiers — koto", "Sakura Sakura (chant traditionnel japonais) : koto, shakuhachi, taiko."],
  ["militech", "Marche de fer — fanfare", "D'après « Mars » de Holst (1916) : l'ostinato à 5 temps."],
  ["afterlife", "Dernier verre — trio jazz", "When the Saints Go Marching In (traditionnel), en swing lent."],
  ["braindance", "Souvenirs d'un autre — harpe", "La Berceuse de Brahms (1868) : harpe, piano, violoncelle."],
  ["dogtown", "Sans foi ni loi — électrique", "Surf rock original : trémolo, glissando, mode phrygien."],
  ["chatquipue", "Ballade du chat qui pue — musette", "Le French Cancan d'Offenbach (1858), à l'accordéon."],
  ["wilds", "Chant des plaines — orchestre", "Dans l'antre du roi de la montagne (Grieg, 1875)."],
  ["terraria", "Premier jour — acoustique", "Au matin (Grieg, 1875) : harpe et guitare."],
  ["eldenring", "Lumière de l'Arbre — cordes", "Sur la basse du Lamento de Didon (Purcell, 1689)."],
  ["balatro", "Table de minuit — piano-bar", "The Entertainer (Scott Joplin, 1902) : piano stride et accordéon."],
  ["deadcells", "Run sans fin — électrique", "La Toccata en ré mineur (attribuée à Bach), version métal."]
];

// Outils de partition, réutilisés par music-classics.js.
export { piece, seq, put, drums, roll, n, shift, faster, swing, lenOf };
