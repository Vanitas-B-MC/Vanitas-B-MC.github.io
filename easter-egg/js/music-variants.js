// js/music-variants.js — versions alternatives des musiques de l'arcade, jouées avec les instruments du Studio Néon
// (piano, accordéon, guitares, harpe, violon, violoncelle, batterie : voir studio-audio.js).
//
// Chaque version reprend les accords et la mélodie du morceau d'origine : on le reconnaît, mais arrangé autrement
// (piano solo, trio jazz, orchestre, guitare électrique…). Les morceaux d'origine ne changent pas : les versions
// alternatives sont des stations en plus dans le jukebox, débloquées en même temps que l'original.
//
// Même format que music-themes.js : { bpm, bars, fx, play(k, index, time, S) }. En plus de la trousse habituelle,
// k donne accès aux instruments du Studio :
//   k.inst(nom, midi, instant, durée, vélocité?, registre?, étouffé?)   une note (« étouffé » : coupée à la fin)
//   k.strum(nom, notes, instant, écart, vélocité?, durée?, étouffé?)     un accord gratté, note après note
//   k.drum(pad, instant, vélocité?)                                       un coup de batterie

import { THEME_DATA as D } from "./music-themes.js";

const STEPS = 16;
const bounds = (index, bars) => ({ bar: Math.floor(index / STEPS) % bars, inBar: index % STEPS });
// Notes d'une phrase [pas, note, durée] qui commencent à ce pas (la phrase couvre 2 mesures).
const at2 = (phrase, bar, inBar) => phrase.filter(([s]) => s === (bar % 2) * STEPS + inBar);

/* Données des morceaux définis dans music.js (recopiées ici pour ne pas créer d'import circulaire). */
const BASE_CHORDS = [{ root: 33, notes: [57, 60, 64] }, { root: 29, notes: [53, 57, 60] }, { root: 36, notes: [55, 60, 64] }, { root: 31, notes: [55, 59, 62] }];
const BASE_ARP = [0, 1, 2, 1, 2, 1, 0, 2];
const EDGE_CHORDS = [{ root: 28, notes: [64, 67, 71] }, { root: 24, notes: [60, 64, 67] }, { root: 31, notes: [62, 67, 71] }, { root: 35, notes: [63, 66, 71] }];
const EDGE_VERSE = [
  [[0, 71, 8], [8, 69, 4], [12, 67, 4], [16, 66, 14]], [[0, 67, 8], [8, 72, 6], [16, 71, 8], [24, 69, 8]],
  [[0, 67, 6], [6, 71, 2], [8, 74, 8], [20, 71, 4], [24, 67, 8]], [[0, 66, 8], [8, 71, 8], [16, 75, 8], [24, 74, 8]]
];
const EDGE_CHORUS = [
  [[0, 76, 8], [8, 74, 4], [12, 71, 4], [16, 74, 16]], [[0, 72, 8], [8, 76, 8], [16, 74, 8], [24, 72, 8]],
  [[0, 74, 8], [8, 71, 4], [12, 74, 4], [16, 76, 16]], [[0, 75, 8], [8, 74, 8], [16, 71, 8], [24, 66, 8]]
];
const EDGE_ARP = [0, 1, 2, 1];
const BW_CHORDS = [{ root: 41, notes: [65, 68, 72, 77] }, { root: 37, notes: [61, 65, 68, 73] }, { root: 34, notes: [58, 61, 65, 70] }, { root: 36, notes: [60, 64, 67, 61] }];
const BW_ARP = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 1, 2, 3, 2];
const BW_LEAD = [
  [[0, 77, 10], [12, 80, 6], [20, 79, 4], [24, 77, 8]], [[0, 73, 10], [12, 77, 6], [20, 75, 4], [24, 73, 8]],
  [[0, 70, 10], [12, 73, 6], [20, 72, 4], [24, 70, 8]], [[0, 72, 6], [8, 73, 6], [16, 76, 8], [24, 73, 8]]
];
const NEON_CHORDS = [{ root: 38, notes: [62, 66, 69, 73] }, { root: 33, notes: [57, 61, 64, 69] }, { root: 35, notes: [59, 62, 66, 69] }, { root: 31, notes: [55, 59, 62, 67] }];
const NEON_VERSE = [
  [[0, 78, 3], [4, 76, 2], [6, 74, 2], [8, 78, 4], [12, 81, 4]], [[0, 76, 3], [4, 73, 2], [6, 76, 2], [8, 81, 6], [14, 78, 2]],
  [[0, 74, 3], [4, 78, 2], [6, 76, 2], [8, 74, 4], [12, 71, 4]], [[0, 74, 3], [4, 71, 2], [6, 74, 2], [8, 79, 4], [12, 78, 4]]
];
const NEON_CHORUS = [
  [[0, 81, 4], [4, 78, 4], [8, 81, 4], [12, 83, 4]], [[0, 81, 4], [4, 76, 4], [8, 73, 4], [12, 76, 4]],
  [[0, 78, 4], [4, 81, 4], [8, 83, 4], [12, 81, 4]], [[0, 79, 6], [6, 78, 2], [8, 74, 4], [12, 71, 4]]
];

// Batterie acoustique simple : grosse caisse sur 1 et 3, caisse claire sur 2 et 4, charleston en croches.
function backbeat(k, inBar, time, v = 0.7, hats = 2) {
  if (inBar === 0 || inBar === 8) k.drum("kick", time, v);
  if (inBar === 4 || inBar === 12) k.drum("snare", time, v * 0.85);
  if (inBar % hats === 0) k.drum("hat", time, v * (inBar % 4 === 0 ? 0.6 : 0.4));
}

/* =====================================================================================================
   NÉON DRIVE — piano solo (96 BPM, la mineur). Main gauche en octaves, arpège, une voix chantée sur le dessus.
===================================================================================================== */
function vDefault(k, index, time, S) {
  const { bar, inBar } = bounds(index, 8);
  const chord = BASE_CHORDS[Math.floor(bar / 2)];
  if (inBar === 0 || (inBar === 8 && bar % 2 === 1)) k.inst("piano", chord.root + 12, time, S * 14, 0.65);
  if (inBar === 0) k.inst("piano", chord.root + 24, time, S * 14, 0.45);
  if (inBar % 2 === 0) k.inst("piano", chord.notes[BASE_ARP[(inBar / 2) % 8]] + (bar % 4 === 3 && inBar >= 8 ? 12 : 0), time, S * 3, 0.42);
  if (inBar === 0 || inBar === 10) k.inst("piano", chord.notes[inBar === 0 ? 2 : 1] + 12, time, S * 8, 0.62);
}

/* =====================================================================================================
   DERNIER MÉTRO POUR LA LUNE — piano et cordes (62 BPM, mi mineur). Violoncelle en tenue, piano en arpège, violon.
===================================================================================================== */
function vEdge(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const pair = Math.floor(bar / 2) % 4;
  const chord = EDGE_CHORDS[pair];
  const section = Math.floor(bar / 4);
  if (bar % 2 === 0 && inBar === 0) {
    k.inst("violoncelle", chord.root + 36, time, S * 31, section === 3 ? 0.4 : 0.55);
    if (section >= 1) k.inst("violoncelle", chord.notes[1] + 12, time, S * 31, 0.35);
  }
  if (section < 3 || bar < 14) {
    const every = section === 2 ? 2 : 4;
    if (inBar % every === 0) k.inst("piano", chord.notes[EDGE_ARP[(inBar / every) % 4]] + (section === 0 ? 0 : 12), time, S * 6, section === 0 ? 0.5 : 0.4);
  }
  if (section >= 1) {
    for (const [, n, len] of at2(section === 2 ? EDGE_CHORUS[pair] : EDGE_VERSE[pair], bar, inBar)) {
      if (section === 3) k.inst("piano", n, time, S * len, 0.55);
      else k.inst("violon", n, time, S * len * 0.95, section === 2 ? 0.75 : 0.6);
    }
  }
}

/* =====================================================================================================
   ROSE ET CYAN — unplugged (118 BPM, ré majeur). Guitare acoustique grattée, batterie, mélodie au piano.
===================================================================================================== */
function vNeon(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const chord = NEON_CHORDS[bar % 4];
  const section = Math.floor(bar / 4);
  const pattern = { 0: [false, 0.85], 6: [true, 0.5], 8: [false, 0.7], 10: [true, 0.55], 14: [true, 0.45] };
  if (pattern[inBar] && (section > 0 || inBar === 0 || inBar === 8)) {
    const [up, v] = pattern[inBar];
    const notes = [chord.root + 12, ...chord.notes.map((n) => n - 12)];
    k.strum("acoustique", up ? notes.slice(1).reverse() : notes, time, 0.014, v);
  }
  if (section === 1 || section === 2) backbeat(k, inBar, time, section === 2 ? 0.75 : 0.6);
  if (section === 3 && inBar === 0) k.drum("kick", time, 0.5);
  if (section === 2 && bar % 4 === 0 && inBar === 0) k.drum("crash", time, 0.6);
  if (section >= 1 && section <= 2) {
    for (const [s, n, len] of (section === 2 ? NEON_CHORUS : NEON_VERSE)[bar % 4]) if (s === inBar) k.inst("piano", n, time, S * len, 0.62);
  }
}

/* =====================================================================================================
   DERRIÈRE LE MUR — violoncelles (88 BPM, fa mineur). Violoncelles graves, harpe qui coule, violon glacé, toms sourds.
===================================================================================================== */
function vBlackwall(k, index, time, S) {
  const { bar, inBar } = bounds(index, 24);
  const pair = Math.floor((bar % 8) / 2);
  const chord = BW_CHORDS[pair];
  const breach = bar >= 16 && bar < 20;
  if (bar % 2 === 0 && inBar === 0) {
    k.inst("violoncelle", chord.root + 24, time, S * 31, 0.6);
    k.inst("violoncelle", chord.root + 31, time, S * 31, 0.4);
  }
  if (breach) {                                                     // la brèche : les violoncelles tremblent
    if (inBar % 2 === 0) k.inst("violoncelle", chord.root + 24 + (inBar % 4 ? 1 : 0), time, S * 1.6, 0.5);
  } else if (bar >= 4 && inBar % 2 === 0) {
    k.inst("harpe", chord.notes[BW_ARP[inBar]] - 12, time, S * 6, 0.5);
  }
  if (bar >= 8 && !breach) for (const [, n, len] of at2(BW_LEAD[pair], bar, inBar)) k.inst("violon", n - 12, time, S * len, 0.6);
  if (bar >= 4 && (inBar === 0 || (inBar === 10 && bar % 2 === 1))) k.drum("tom3", time, 0.55);
  if (breach && inBar % 4 === 0) k.drum("tom2", time, 0.3 + (inBar / 16) * 0.3);
}

/* =====================================================================================================
   ACIER ET CERISIERS — koto (84 BPM, ré mineur, gamme japonaise). La harpe joue le koto, un violon tient la mélodie.
===================================================================================================== */
function vArasaka(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const pair = Math.floor(bar / 2) % 4;
  const root = D.ARASAKA_ROOTS[Math.floor(bar / 2)];
  const section = bar < 4 ? 0 : bar < 8 ? 1 : bar < 14 ? 2 : 3;
  if (bar % 2 === 0 && inBar === 0) k.inst("violoncelle", root + 24, time, S * 31, 0.45);
  for (const [s, n] of D.ARASAKA_PLUCK[pair]) if (s === inBar) k.inst("harpe", n - (section === 0 ? 12 : 0), time, S * 8, 0.7);
  if (section >= 1 && section <= 2 && (inBar === 0 || inBar === 8)) k.drum("tom3", time, section === 2 ? 0.75 : 0.55);
  if (section === 2 && inBar === 10 && bar % 2 === 1) k.drum("tom2", time, 0.4);
  if (section === 2) for (const [, n, len] of at2(D.ARASAKA_LEAD[pair], bar, inBar)) k.inst("violon", n, time, S * len, 0.55);
  if (section === 3 && bar === 14 && inBar === 0) k.drum("tom3", time, 0.6);
}

/* =====================================================================================================
   MARCHE DE FER — fanfare (104 BPM, mi mineur). Vraie caisse claire de défilé, cordes en accords secs, violoncelles.
===================================================================================================== */
function vMilitech(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const cyc = Math.floor((bar % 8) / 2);
  const root = D.MIL_ROOTS[cyc];
  const chord = D.MIL_CHORDS[cyc];
  const section = bar < 4 ? 0 : bar < 12 ? 1 : bar < 14 ? 2 : 3;
  const fight = section === 1 || section === 3;
  if ((section === 0 && bar >= 2) || bar === 13) { if (inBar % 2 === 0) k.drum("snare", time, 0.25 + ((bar % 2) * 16 + inBar) / 64); }
  if (fight) {
    if (inBar === 0 || inBar === 8) k.drum("kick", time, 0.8);
    if ([0, 3, 4, 6, 7, 12, 14, 15].includes(inBar)) k.drum("snare", time, inBar === 4 || inBar === 12 ? 0.85 : 0.4);
    if (inBar % 2 === 0) k.inst("violoncelle", root + 12 + (inBar % 8 === 6 ? 12 : 0), time, S * 1.5, 0.6);
    if (inBar === 0 || inBar === 6 || inBar === 10) for (const n of chord) k.inst("violon", n - 12, time, S * 1.8, 0.5);
    if (section === 3 && bar % 2 === 0) for (const [s, n, len] of D.MIL_HORN[cyc]) if (s === inBar) k.inst("violon", n, time, S * len, 0.8);
  } else if (inBar === 0 && bar % 2 === 0) {
    k.inst("violoncelle", root + 24, time, S * 31, 0.5);
    if (section === 2) k.drum("crash", time, 0.4);
  }
  if (bar === 14 && inBar === 0) k.drum("crash", time, 0.8);
}

/* =====================================================================================================
   DERNIER VERRE — trio jazz (92 BPM, la mineur). Piano, contrebasse pincée, batterie aux cymbales, swing.
===================================================================================================== */
function vAfterlife(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2);
  const chord = D.AFTER_CHORDS[ci];
  const section = Math.floor(bar / 4);
  const swing = S * 0.55;
  if (inBar === 0 || (inBar === 10 && section >= 1) || (inBar === 6 && bar % 2 === 1)) {
    chord.notes.forEach((n, i) => k.inst("piano", n - 12, time + (inBar === 10 ? swing : 0) + i * 0.012, S * (inBar === 0 ? 7 : 4), 0.4));
  }
  const walk = [0, 7, 10, 5];
  if (inBar % 4 === 0) k.inst("acoustique", chord.root + walk[inBar / 4] - (chord.root > 44 ? 12 : 0), time, S * 3.5, 0.85, "", true);
  if (section >= 1) {
    if (inBar % 4 === 0) k.drum("ride", time, 0.45);
    if (inBar % 8 === 6) k.drum("ride", time + swing, 0.3);
    if (inBar === 4 || inBar === 12) k.drum("hat", time, 0.35);
    if (inBar === 0 && bar % 2 === 0) k.drum("kick", time, 0.4);
    if (inBar === 14 && bar % 4 === 3) k.drum("rim", time, 0.4);
  }
  if (section === 2 || section === 3) {
    for (const [, n, len] of at2(D.AFTER_SAX[ci], bar, inBar)) k.inst("piano", n + (section === 2 ? 12 : 0), time, S * len, 0.6);
  }
}

/* =====================================================================================================
   SOUVENIRS D'UN AUTRE — harpe (100 BPM, si mineur). Harpe en arpèges qui montent et descendent, piano lointain.
===================================================================================================== */
function vBraindance(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 4);
  const chord = D.BD_CHORDS[ci];
  const section = Math.floor(bar / 4);
  if (bar % 4 === 0 && inBar === 0) k.inst("violoncelle", chord.root + 24, time, S * 63, 0.4);
  if (inBar % 2 === 0) {
    const seq = [0, 1, 2, 3, 4, 3, 2, 1];
    k.inst("harpe", chord.notes[seq[(inBar / 2) % 8]] - (bar % 2 ? 0 : 12), time, S * 8, 0.5);
  }
  if (section >= 2) {
    const local = (bar % 4) * STEPS + inBar;
    for (const [s, n, len] of D.BD_LEAD[ci]) if (s === local || s + 32 === local) k.inst("piano", n - 12, time, S * len, 0.5);
  }
  if (section === 3 && bar % 2 === 1 && inBar >= 12 && inBar % 2 === 0) k.inst("piano", chord.notes[4], time, S * 2, 0.3);   // le souvenir qui bégaie
}

/* =====================================================================================================
   SANS FOI NI LOI — électrique (98 BPM, mi phrygien dominant). Riff saturé, batterie, guitare acoustique, solo.
===================================================================================================== */
function vDogtown(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const section = bar < 4 ? 0 : bar < 8 ? 1 : bar < 12 ? 2 : bar < 14 ? 3 : 4;
  const ruins = section === 3;
  if (!ruins) for (const [s, n] of D.DOG_RIFF) if (s === inBar) k.inst("electrique", n + 12, time, S * 1.6, 0.8, "", true);
  if (section >= 1 && !ruins) {
    if (inBar === 0 || inBar === 3 || inBar === 8 || inBar === 10) k.drum("kick", time, 0.75);
    if (inBar === 4 || inBar === 12) { k.drum("snare", time, 0.7); k.drum("clap", time, 0.4); }
    if (inBar % 2 === 0) k.drum("hat", time, 0.35);
  }
  if (section >= 1) for (const [s, d] of D.DOG_PLUCK) if (s === inBar) k.inst("acoustique", D.DOG_SCALE[d] - (ruins ? 0 : 12), time, S * 3, ruins ? 0.6 : 0.4);
  if (section === 2 || section === 4) for (const [, n, len] of at2(D.DOG_LEAD[Math.floor(bar / 2) % 2], bar, inBar)) k.inst("electrique", n, time, S * len, 0.7);
  if (bar === 12 && inBar === 0) k.drum("crash", time, 0.6);
}

/* =====================================================================================================
   BALLADE DU CHAT QUI PUE — musette (140 BPM, la mineur). Accordéon musette, basses « boum-tchac », batterie de bal.
===================================================================================================== */
function vChat(k, index, time, S) {
  const { bar, inBar } = bounds(index, 24);
  const pair = Math.floor(bar / 2) % 4;
  const root = D.CAT_ROOTS[pair];
  const arp = D.CAT_ARP[pair];
  const section = bar < 4 ? 0 : bar < 12 ? 1 : bar < 20 ? 2 : 3;
  if (inBar === 0 || inBar === 8) k.inst("accordeon", root - 12 + (inBar === 8 ? 7 : 0), time, S * 3, 0.75, "basson");
  if (inBar === 4 || inBar === 12) for (const n of arp.slice(0, 3)) k.inst("accordeon", n - 12, time, S * 2.5, 0.45, "clarinette");
  if (section >= 1) {
    if (inBar === 0 || inBar === 8) k.drum("kick", time, 0.55);
    if (inBar === 4 || inBar === 12) k.drum("rim", time, 0.45);
  }
  if (section === 1 || section === 2) {
    for (const [, n, len] of at2(D.CAT_LEAD[pair], bar, inBar)) k.inst("accordeon", n - (section === 1 ? 12 : 0), time, S * len, 0.7, "musette");
  }
  if (section === 3 && bar === 23 && inBar === 14) k.inst("violoncelle", 33, time, S * 3, 0.9);   // le « pouet », au violoncelle
}

/* =====================================================================================================
   CHANT DES PLAINES — orchestre (116 BPM, ré mineur). Violons en ostinato, violoncelles, harpe, percussions.
===================================================================================================== */
function vWilds(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2) % 8;
  const chord = D.WILDS_CHORDS[ci];
  const section = bar < 4 ? 0 : bar < 8 ? 1 : bar < 14 ? 2 : 3;
  if (bar % 2 === 0 && inBar === 0) {
    k.inst("violoncelle", chord.root + 24, time, S * 31, 0.6);
    if (section >= 1) k.inst("violoncelle", chord.root + 31, time, S * 31, 0.4);
  }
  if (section >= 1 && section <= 2) {
    const i = D.WILDS_STRINGS.indexOf(inBar);
    if (i > -1) k.inst("violon", chord.notes[i % 3] + (section === 2 ? 0 : -12), time, S * 1.4, 0.45);
    if (inBar === 0) k.drum("tom3", time, 0.85);
    if (inBar === 6 || inBar === 8) k.drum("tom2", time, 0.55);
    if (inBar === 11) k.drum("tom1", time, 0.45);
    if (inBar === 0 || inBar === 8) k.drum("kick", time, 0.6);
    if (bar % 4 === 3 && inBar >= 12) k.drum("tom3", time, 0.3 + (inBar - 12) * 0.12);
  } else if (section === 0 && inBar % 4 === 0) {
    k.inst("harpe", chord.notes[(inBar / 4) % 3], time, S * 8, 0.5);
  }
  if (section >= 1 && section <= 2) {
    for (const [, n, len] of at2(D.WILDS_HORN[ci], bar, inBar)) {
      k.inst("violon", n - (section === 1 ? 12 : 0), time, S * len, section === 1 ? 0.6 : 0.8);
      if (section === 2) k.inst("harpe", n - 12, time, S * 4, 0.45);
    }
  }
  if (bar === 14 && inBar === 0) {
    k.drum("crash", time, 0.8);
    k.drum("tom3", time, 1);
    for (const n of [62, 65, 69, 74]) k.inst("violon", n - 12, time, S * 24, 0.6);
    k.inst("violoncelle", 50, time, S * 28, 0.7);
  }
}

/* =====================================================================================================
   PREMIER JOUR — acoustique (132 BPM, do majeur). Guitare en arpège, mélodie à la harpe, petite batterie.
===================================================================================================== */
function vTerraria(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2) % 4;
  const chord = D.TERRA_CHORDS[ci];
  const section = bar < 4 ? 0 : bar < 12 ? 1 : 2;
  if (inBar % 2 === 0) k.inst("acoustique", chord.notes[(inBar / 2) % 3] + (inBar >= 8 ? 0 : -12), time, S * 3, 0.55);
  if (inBar % 4 === 0) k.inst("acoustique", chord.root + (inBar % 8 === 4 ? 12 : 0), time, S * 4, 0.7);
  if (section >= 1) {
    if (inBar === 0 || inBar === 8) k.drum("kick", time, 0.5);
    if (inBar === 4 || inBar === 12) k.drum("rim", time, 0.5);
    if (inBar % 2 === 1) k.drum("hat", time, 0.25);
  }
  if (section >= 1) for (const [, n, len] of at2(D.TERRA_LEAD[ci], bar, inBar)) k.inst("harpe", n + (section === 2 ? 12 : 0), time, S * len, 0.65);
}

/* =====================================================================================================
   LUMIÈRE DE L'ARBRE — cordes (66 BPM, ré mineur). Quatuor (violons, violoncelle), harpe, timbales.
===================================================================================================== */
function vElden(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2) % 8;
  const chord = D.ELDEN_CHORDS[ci];
  const section = bar < 4 ? 0 : bar < 8 ? 1 : bar < 14 ? 2 : 3;
  if (bar % 2 === 0 && inBar === 0) {
    k.inst("violoncelle", chord.root + 24, time, S * 31, section === 3 ? 0.4 : 0.6);
    for (const n of chord.notes.slice(0, 2)) k.inst("violon", n - 12, time, S * 31, section >= 2 ? 0.4 : 0.3);
  }
  if (section >= 1 && section <= 2 && inBar < 12 && inBar % 2 === 0) {
    const i = inBar / 2;
    k.inst("harpe", chord.notes[i % 3] + 12 * Math.floor(i / 3) - 12, time, S * 8, 0.55);
  }
  if (section === 2) for (const [, n, len] of at2(D.ELDEN_VOICE[ci], bar, inBar)) k.inst("violon", n, time, S * len, 0.7);
  if ((bar === 7 && inBar === 12) || (bar === 14 && inBar === 0)) { k.drum("tom3", time, 0.8); k.drum("crash", time, 0.25); }
}

/* =====================================================================================================
   TABLE DE MINUIT — piano-bar (100 BPM, la mineur). Piano qui accompagne, contrebasse, accordéon en mélodie.
===================================================================================================== */
function vBalatro(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2) % 4;
  const chord = D.BALA_CHORDS[ci];
  const section = bar < 4 ? 0 : bar < 12 ? 1 : 2;
  if (inBar === 0 || inBar === 6 || (inBar === 12 && bar % 2 === 1)) chord.notes.forEach((n, i) => k.inst("piano", n, time + i * 0.01, S * (inBar === 0 ? 5 : 3), 0.42));
  for (const [s, iv] of D.BALA_BASS) if (s === inBar) k.inst("acoustique", chord.root + 12 + iv, time, S * 1.8, 0.8, "", true);
  if (section >= 1) {
    if (inBar === 0 || inBar === 7 || inBar === 10) k.drum("kick", time, 0.5);
    if (inBar === 4 || inBar === 12) k.drum("snare", time, 0.35);
    if (inBar % 2 === 0) k.drum("hat", time, inBar % 4 === 2 ? 0.35 : 0.22);
  }
  if (section >= 1) for (const [, n, len] of at2(D.BALA_LEAD[ci], bar, inBar)) k.inst("accordeon", n + (section === 2 ? 0 : -12), time, S * len, 0.7, "musette");
}

/* =====================================================================================================
   RUN SANS FIN — électrique (132 BPM, mi mineur). Guitare saturée étouffée, batterie rock, thème au violon puis en solo.
===================================================================================================== */
function vCells(k, index, time, S) {
  const { bar, inBar } = bounds(index, 16);
  const ci = Math.floor(bar / 2) % 4;
  const chord = D.CELLS_CHORDS[ci];
  const section = bar < 4 ? 0 : bar < 12 ? 1 : 2;
  const n = chord.notes[D.CELLS_OSTINATO[inBar]];
  if (section === 0) k.inst("acoustique", n - 12, time, S * 1.5, 0.5);
  else k.inst("electrique", inBar % 4 === 0 ? chord.root + 12 : n - 12, time, S * 1.2, inBar % 4 === 0 ? 0.85 : 0.6, "", true);
  if (section >= 1) {
    if (inBar % 4 === 0 || (section === 2 && inBar === 14)) k.drum("kick", time, 0.8);
    if (inBar === 4 || inBar === 12) k.drum("snare", time, 0.8);
    k.drum(section === 2 ? "ride" : "hat", time, inBar % 2 ? 0.25 : 0.4);
  } else if (bar === 3 && inBar >= 8) {
    k.drum("snare", time, 0.2 + (inBar - 8) * 0.07);
  }
  if (bar === 12 && inBar === 0) k.drum("crash", time, 0.85);
  if (section >= 1) {
    for (const [, note, len] of at2(D.CELLS_LEAD[ci], bar, inBar)) {
      if (section === 1) k.inst("violon", note - 12, time, S * len, 0.7);
      else k.inst("electrique", note, time, S * len, 0.75);
    }
  }
}

/* ===================================================================================================== */

// fx : niveau (trim) et effets de music.js ; studioVerb : réverbération des instruments du Studio.
// Les niveaux ont été réglés en mesurant chaque version à côté de son original, pour un volume proche.
const fx = (trim, studioVerb) => ({ trim, feedback: 0, wet: 0, reverb: 0, studioVerb });

export const VARIANT_TRACKS = {
  "v-default":     { bpm: 96,  bars: 8,  fx: fx(0.65, 0.3),  play: vDefault },
  "v-edgerunners": { bpm: 62,  bars: 16, fx: fx(0.32, 0.45), play: vEdge },
  "v-neon":        { bpm: 118, bars: 16, fx: fx(0.9, 0.2),  play: vNeon },
  "v-blackwall":   { bpm: 88,  bars: 24, fx: fx(0.32, 0.45), play: vBlackwall },
  "v-arasaka":     { bpm: 84,  bars: 16, fx: fx(0.87, 0.45), play: vArasaka },
  "v-militech":    { bpm: 104, bars: 16, fx: fx(0.71, 0.2),  play: vMilitech },
  "v-afterlife":   { bpm: 92,  bars: 16, fx: fx(0.67, 0.3),  play: vAfterlife },
  "v-braindance":  { bpm: 100, bars: 16, fx: fx(0.32, 0.55), play: vBraindance },
  "v-dogtown":     { bpm: 98,  bars: 16, fx: fx(0.76, 0.2),  play: vDogtown },
  "v-chatquipue":  { bpm: 140, bars: 24, fx: fx(0.42, 0.15), play: vChat },
  "v-wilds":       { bpm: 116, bars: 16, fx: fx(0.33, 0.4),  play: vWilds },
  "v-terraria":    { bpm: 132, bars: 16, fx: fx(0.67, 0.2),  play: vTerraria },
  "v-eldenring":   { bpm: 66,  bars: 16, fx: fx(0.52, 0.6),  play: vElden },
  "v-balatro":     { bpm: 100, bars: 16, fx: fx(0.44, 0.25), play: vBalatro },
  "v-deadcells":   { bpm: 132, bars: 16, fx: fx(0.32, 0.2),  play: vCells }
};

// Stations du jukebox (nom, description), dans l'ordre des originaux. `of` : la station d'origine.
export const VARIANT_STATIONS = [
  ["default", "Néon Drive — piano solo", "Le thème de l'arcade, au piano seul."],
  ["edgerunners", "Dernier métro pour la Lune — piano et cordes", "Violoncelle, piano et violon."],
  ["neon", "Rose et cyan — unplugged", "Guitare acoustique, batterie, piano."],
  ["blackwall", "Derrière le mur — violoncelles", "Violoncelles graves, harpe, toms sourds."],
  ["arasaka", "Acier et cerisiers — koto", "La harpe en koto, un violon, des tambours."],
  ["militech", "Marche de fer — fanfare", "Caisse claire de défilé et cordes."],
  ["afterlife", "Dernier verre — trio jazz", "Piano, contrebasse, cymbales."],
  ["braindance", "Souvenirs d'un autre — harpe", "Harpe en cascade, piano lointain."],
  ["dogtown", "Sans foi ni loi — électrique", "Riff saturé et batterie."],
  ["chatquipue", "Ballade du chat qui pue — musette", "À l'accordéon, comme au bal."],
  ["wilds", "Chant des plaines — orchestre", "Violons, violoncelles, harpe, percussions."],
  ["terraria", "Premier jour — acoustique", "Guitare et harpe."],
  ["eldenring", "Lumière de l'Arbre — cordes", "Quatuor à cordes et harpe."],
  ["balatro", "Table de minuit — piano-bar", "Piano, contrebasse, accordéon."],
  ["deadcells", "Run sans fin — électrique", "Guitare saturée, batterie rock."]
];
