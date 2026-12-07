// js/music-classics.js — rubrique « Classiques » du jukebox : Mozart et Beethoven (domaine public).
//
// Règle de cette rubrique : on joue les œuvres TELLES QU'ELLES SONT ÉCRITES. Pas de style synthwave, pas de
// batterie ajoutée, pas de passage inventé, et une mélodie qui reste celle du compositeur : quelqu'un qui aime la
// musique classique doit pouvoir les écouter sans grincer des dents. La musique de l'arcade ne leur ajoute ni écho
// ni réverbération synthé, et sa compression est adoucie (fx.gentle) pour garder les nuances.
//
// Seuls des passages dont toutes les notes sont sûres figurent ici. Pour ajouter des œuvres entières sans risque
// d'erreur, la bonne méthode est de partir d'un fichier MIDI du domaine public (voir le README).
//
// Mêmes outils de partition que music-variants.js : notes en temps (1 = une noire), compilées en table de
// doubles-croches.

import { piece, seq, put, roll, n, shift } from "./music-variants.js";

const chord = (text) => text.split(" ").map(n);

// Une note de pupitre de cordes : trois instruments un tout petit peu décalés et désaccordés, comme une section
// d'orchestre (et non un seul violon synthétique).
function section(add, inst, b, m, len, vel, reg = "") {
  add(b, inst, m, len, vel * 0.6, reg);
  add(b + 0.012, inst, m, len, vel * 0.5, reg);
  add(b + 0.025, inst, m, len, vel * 0.45, reg);
}
const putSection = (add, inst, notes, vel, tr = 0) => {
  for (const x of notes) for (const m of x.m) section(add, inst, x.b, m + tr, x.d, vel);
};

/* =====================================================================================================
   BEETHOVEN — Lettre à Élise (Bagatelle en la mineur, WoO 59, 1810). Piano seul, mesures à 3/8.
   La partie principale et sa reprise, telles qu'écrites : la mélodie à la main droite, la main gauche qui égrène
   l'accord (la-mi-la, mi-mi-sol♯) en doubles-croches, la pédale qui laisse résonner.
===================================================================================================== */
const ELISE = [
  ["E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25", null],
  ["A4:.5 R:.25 C4:.25 E4:.25 A4:.25", "A2 E3 A3"],
  ["B4:.5 R:.25 E4:.25 G#4:.25 B4:.25", "E2 E3 G#3"],
  ["C5:.5 R:.25 E4:.25 E5:.25 D#5:.25", "A2 E3 A3"],
  ["E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25", null],
  ["A4:.5 R:.25 C4:.25 E4:.25 A4:.25", "A2 E3 A3"],
  ["B4:.5 R:.25 E4:.25 C5:.25 B4:.25", "E2 E3 G#3"],
  ["A4:.5 R:.5 E5:.25 D#5:.25", "A2 E3 A3"]                    // fin de la partie, avec la levée qui la relance
];
const elise = piece(24, (add) => {
  for (let rep = 0; rep < 2; rep++) {
    ELISE.forEach(([rh, lh], i) => {
      const at = (rep * 8 + i) * 1.5;
      put(add, "piano", seq(rh, at), { vel: rep ? 0.5 : 0.55, legato: 1.3 });
      if (lh) chord(lh).forEach((m, j) => add(at + j * 0.25, "piano", m, 1.4 - j * 0.25, 0.4 - j * 0.04));
    });
  }
});

/* ===================================================================================================== */

// gentle : compression adoucie dans music.js, pour garder les nuances.
const fx = (trim, studioVerb) => ({ trim, feedback: 0, wet: 0, reverb: 0, studioVerb, gentle: true });

export const CLASSIC_TRACKS = {
  "c-elise": { bpm: 72,  bars: 6,  fx: fx(0.83, 0.4), play: elise }
};

export const CLASSIC_STATIONS = [
  ["c-elise", "Lettre à Élise", "Beethoven, 1810 · piano · la partie principale et sa reprise."]
];

/* =====================================================================================================
   ŒUVRES ENTIÈRES, À PARTIR DE FICHIERS MIDI DU DOMAINE PUBLIC
   Chaque fichier a été converti par tools/midi_vers_js.py en js/classics/<fichier>.js : toutes les notes de la
   partition, au tempo indiqué, avec des nuances d'interprète ajoutées (les fichiers n'en avaient pas). Ils ne sont
   chargés qu'au moment où on les écoute, et joués par les instruments du Studio (piano, pupitres d'orchestre).
   tempo : affiché dans le jukebox ; trim : niveau ; verb : réverbération de salle.
===================================================================================================== */
export const MIDI_CLASSICS = [
  { id: "m-ode", file: "ode", name: "Ode à la joie", desc: "Beethoven, Symphonie n°9 (1824) · le thème, au piano.", tempo: 104, trim: 0.6, verb: 0.35 },
  { id: "m-moon1", file: "clair-de-lune-1", name: "Sonate au clair de lune — I. Adagio sostenuto", desc: "Beethoven, 1801 · piano · premier mouvement en entier.", tempo: 54, trim: 0.7, verb: 0.45 },
  { id: "m-moon2", file: "clair-de-lune-2", name: "Sonate au clair de lune — II. Allegretto", desc: "Beethoven, 1801 · piano · deuxième mouvement.", tempo: 160, trim: 0.6, verb: 0.35 },
  { id: "m-moon3", file: "clair-de-lune-3", name: "Sonate au clair de lune — III. Presto agitato", desc: "Beethoven, 1801 · piano · troisième mouvement en entier.", tempo: 160, trim: 0.5, verb: 0.3 },
  { id: "m-sym5", file: "symphonie-5", name: "Symphonie n°5 — I. Allegro con brio", desc: "Beethoven, 1808 · orchestre complet · premier mouvement en entier.", tempo: 105, trim: 0.5, verb: 0.5 },
  { id: "m-debussy", file: "debussy-clair-de-lune", name: "Clair de lune", desc: "Debussy, Suite bergamasque (1905) · piano · en entier.", tempo: 62, trim: 1, verb: 0.5 }
];

// Charge et décode un morceau : [écart, durée, instrument, note, force] → [début ms, durée ms, instrument, note, force, ""].
export async function loadMidiClassic(id) {
  const meta = MIDI_CLASSICS.find((m) => m.id === id);
  if (!meta) return null;
  const { default: data } = await import(`./classics/${meta.file}.js`);
  const ev = [];
  let t = 0;
  for (let i = 0; i < data.ev.length; i += 5) {
    t += data.ev[i];
    ev.push([t, data.ev[i + 1], data.insts[data.ev[i + 2]], data.ev[i + 3], data.ev[i + 4], ""]);
  }
  return { id, len: data.len + 3000, ev, verb: meta.verb };         // 3 s de silence avant de recommencer
}
