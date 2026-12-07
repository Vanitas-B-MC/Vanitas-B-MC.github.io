// js/studio-audio.js — moteur sonore du Studio Néon : tous les instruments sont synthétisés en direct avec Web Audio,
// sans aucun fichier audio.
//
//   piano      : 6 partiels par note (légèrement « inharmoniques » comme une vraie corde), coup de marteau, étouffoir
//   accordéon  : plusieurs anches (dents de scie) légèrement désaccordées selon le registre, souffle du soufflet
//   cordes     : guitare acoustique / électrique et harpe par l'algorithme de Karplus-Strong (une corde pincée
//                simulée échantillon par échantillon), violon et violoncelle par une dent de scie filtrée + vibrato
//   batterie   : grosse caisse, caisse claire, charleston, cymbales, toms, clap, rimshot, cloche
//
// API : play(spec, when?) renvoie une « voix » avec release(when?). spec = { inst, midi, vel, reg }.
// Les instruments à son tenu (accordéon, violon) sonnent tant qu'on ne les relâche pas.
// createStudioAudio({ ctx, out }) : le moteur peut aussi jouer dans le contexte audio d'un autre (la musique de
// l'arcade s'en sert pour passer les compositions du Studio dans le jukebox).

export const midiFreq = (m) => 440 * 2 ** ((m - 69) / 12);

const ACC_REGISTERS = {
  clarinette: { name: "Clarinette", reeds: [[0, 0]] },                         // [octave, désaccord en cents]
  basson: { name: "Basson", reeds: [[-1, 0], [0, 0]] },
  musette: { name: "Musette", reeds: [[0, -14], [0, 0], [0, 15]] },
  bandoneon: { name: "Bandonéon", reeds: [[-1, 0], [0, 6], [1, 0]] }
};
export const ACCORDION_REGISTERS = Object.entries(ACC_REGISTERS).map(([id, r]) => ({ id, name: r.name }));

export const DRUMS = [
  { id: "crash", name: "Crash" }, { id: "tom1", name: "Tom aigu" }, { id: "tom2", name: "Tom médium" }, { id: "ride", name: "Ride" },
  { id: "hat", name: "Charley fermé" }, { id: "snare", name: "Caisse claire" }, { id: "tom3", name: "Tom basse" }, { id: "open", name: "Charley ouvert" },
  { id: "clap", name: "Clap" }, { id: "kick", name: "Grosse caisse" }, { id: "rim", name: "Rimshot" }, { id: "bell", name: "Cloche" }
];

// Instruments dont le son s'arrête quand on relâche la note.
export const HOLD_INSTS = new Set(["piano", "accordeon", "violon", "violoncelle",
  "violons", "altos", "violoncelles", "contrebasses", "flute", "hautbois", "clarinette", "basson", "cor", "trompette"]);

// Rejoue un événement enregistré [début ms, durée ms, instrument, midi, vélocité %, registre/pad] à l'instant `at` (s).
export function playEvent(engine, ev, at) {
  const [, d, inst, midi, v, reg] = ev;
  const level = inst === "accordeon" && reg === "basson" ? 0.9 : inst === "accordeon" && reg === "clarinette" && midi < 60 ? 0.5 : 1;
  const voice = engine.play({ inst, midi, vel: v / 100, reg, level, len: d / 1000 }, at);
  if (HOLD_INSTS.has(inst)) voice.release(at + Math.max(d, 60) / 1000);
}

export function createStudioAudio(opts = {}) {
  const external = Boolean(opts.ctx);
  let ctx = null;
  let master, comp, wet, verb;
  let volume = 0.8;
  let reverbAmount = 0.25;
  let noiseBuf = null;
  const ksCache = new Map();                 // cordes pincées déjà calculées : "type:midi" -> AudioBuffer
  let openHat = null;                        // le charleston fermé coupe le charleston ouvert

  function ensure() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx && !external) return null;
      ctx = external ? opts.ctx : new AudioCtx({ latencyHint: "interactive" });
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = volume;
      verb = ctx.createConvolver();
      verb.buffer = impulse(2.4);
      wet = ctx.createGain();
      wet.gain.value = reverbAmount;
      master.connect(comp);
      master.connect(verb).connect(wet).connect(comp);
      comp.connect(external ? opts.out : ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (!external && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Réponse impulsionnelle d'une salle : du bruit qui décroît, un peu plus sombre à la fin.
  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp += (Math.random() * 2 - 1 - lp) * (0.9 - t * 0.6);
        d[i] = lp * (1 - t) ** 2.6;
      }
    }
    return buf;
  }

  const now = () => ctx.currentTime;
  const at = (when) => Math.max(now(), when ?? now());

  function noise(time, length, dest) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.connect(dest);
    src.start(time, Math.random() * 1.5);
    src.stop(time + length + 0.05);
    return src;
  }

  function env(gainNode, time, peak, attack, decay) {
    gainNode.gain.setValueAtTime(0.0001, time);
    gainNode.gain.exponentialRampToValueAtTime(peak, time + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  }

  // Voix « tenue » générique : un gain de sortie qu'on fait retomber au relâchement.
  function heldVoice(out, nodes, releaseTime) {
    let released = false;
    return {
      release(when) {
        if (released) return;
        released = true;
        const t = at(when);
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
        out.gain.setTargetAtTime(0.0001, t, releaseTime / 4);
        for (const n of nodes) { try { n.stop(t + releaseTime + 0.1); } catch { /* déjà arrêté */ } }
      }
    };
  }

  /* ---------------------------------------------------------------- PIANO */
  function piano(midi, vel, time) {
    const f = midiFreq(midi);
    const out = ctx.createGain();
    out.gain.value = 1;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.min(16000, 1400 + vel * 5200 + f * 1.5);
    lp.connect(out).connect(master);
    const decay = Math.max(0.9, Math.min(9, 7 * (130 / f) ** 0.55));   // les notes graves durent plus longtemps
    const B = 0.00035;                                                  // inharmonicité de la corde
    const amps = [1, 0.55, 0.32, 0.2, 0.12, 0.07];
    const oscs = [];
    amps.forEach((a, i) => {
      const n = i + 1;
      const fn = n * f * Math.sqrt(1 + B * n * n);
      if (fn > 18000) return;
      const o = ctx.createOscillator();
      o.frequency.value = fn;
      const g = ctx.createGain();
      const peak = 0.16 * a * (0.35 + vel * 0.8) * (n === 1 ? 1 : 0.5 + vel * 0.6);
      env(g, time, peak, 0.003, decay / n ** 0.7);
      o.connect(g).connect(lp);
      o.start(time);
      o.stop(time + decay + 0.2);
      oscs.push(o);
      if (n === 1) {                                                    // deuxième corde à l'unisson, à peine désaccordée
        const o2 = ctx.createOscillator();
        o2.frequency.value = fn * 1.0009;
        const g2 = ctx.createGain();
        env(g2, time, peak * 0.6, 0.003, decay);
        o2.connect(g2).connect(lp);
        o2.start(time);
        o2.stop(time + decay + 0.2);
        oscs.push(o2);
      }
    });
    // coup de marteau
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = Math.min(9000, f * 5);
    bp.Q.value = 1.2;
    const hg = ctx.createGain();
    env(hg, time, 0.05 * vel, 0.001, 0.03);
    noise(time, 0.05, bp);
    bp.connect(hg).connect(out);
    return heldVoice(out, oscs, 0.35);
  }

  /* ---------------------------------------------------------------- ACCORDÉON */
  function accordion(midi, vel, time, reg = "musette", level = 1) {
    const f = midiFreq(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, time);
    out.gain.exponentialRampToValueAtTime(0.09 * level * (0.6 + vel * 0.5), time + 0.035);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.min(9000, 2600 + f * 2);
    lp.Q.value = 0.8;
    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 1200;
    body.gain.value = 5;
    // le soufflet : une légère respiration du volume
    const trem = ctx.createOscillator();
    trem.frequency.value = 5.2;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.012 * level;
    trem.connect(tremDepth).connect(out.gain);
    trem.start(time);
    lp.connect(body).connect(out).connect(master);
    const nodes = [trem];
    for (const [oct, cents] of (ACC_REGISTERS[reg] || ACC_REGISTERS.musette).reeds) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f * 2 ** oct;
      o.detune.value = cents;
      const g = ctx.createGain();
      g.gain.value = oct < 0 ? 0.8 : oct > 0 ? 0.35 : 0.6;
      o.connect(g).connect(lp);
      o.start(time);
      nodes.push(o);
    }
    return heldVoice(out, nodes, 0.09);
  }

  /* ---------------------------------------------------------------- CORDES PINCÉES (Karplus-Strong) */
  // Une corde : un court bruit (le pincement) qui tourne dans une ligne à retard de la longueur d'une période,
  // et qu'on moyenne à chaque tour : les aigus s'éteignent vite, il reste une note de corde.
  function ksBuffer(type, midi) {
    const key = `${type}:${midi}`;
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate;
    const f = midiFreq(midi);
    const seconds = type === "harpe" ? 4 : type === "electrique" ? 3.5 : 3;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(1, len, sr);
    const y = buf.getChannelData(0);
    const D = sr / f - 0.5;                       // le moyennage ajoute un demi-échantillon de retard
    const N = Math.floor(D);
    const frac = D - N;
    const decay = type === "harpe" ? 0.9985 : type === "electrique" ? 0.9992 : Math.min(0.9975, 0.990 + midi * 0.0001);
    const bright = type === "harpe" ? 0.35 : type === "electrique" ? 0.8 : 0.6;  // dureté du pincement
    let prevNoise = 0;
    for (let i = 0; i < len; i++) {
      let x = 0;
      if (i < N) {                                // pincement : bruit plus ou moins filtré
        const r = Math.random() * 2 - 1;
        prevNoise = prevNoise + bright * (r - prevNoise);
        x = prevNoise;
      }
      const a = i - N >= 0 ? y[i - N] : 0;
      const b = i - N - 1 >= 0 ? y[i - N - 1] : 0;
      const c = i - N - 2 >= 0 ? y[i - N - 2] : 0;
      const s0 = a * (1 - frac) + b * frac;       // retard fractionnaire : la corde est juste
      const s1 = b * (1 - frac) + c * frac;
      y[i] = x + decay * 0.5 * (s0 + s1);
    }
    let peak = 0;
    for (let i = 0; i < Math.min(len, sr * 0.2); i++) peak = Math.max(peak, Math.abs(y[i]));
    if (peak > 0) for (let i = 0; i < len; i++) y[i] /= peak;
    ksCache.set(key, buf);
    return buf;
  }

  let distCurve = null;
  function distortion() {
    if (!distCurve) {
      distCurve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; distCurve[i] = Math.tanh(x * 3.2); }
    }
    const ws = ctx.createWaveShaper();
    ws.curve = distCurve;
    ws.oversample = "2x";
    return ws;
  }

  function plucked(type, midi, vel, time) {
    const src = ctx.createBufferSource();
    src.buffer = ksBuffer(type, midi);
    const out = ctx.createGain();
    out.gain.value = (type === "harpe" ? 0.3 : 0.26) * (0.4 + vel * 0.7);
    const tone = ctx.createBiquadFilter();
    if (type === "electrique") {
      tone.type = "lowpass";
      tone.frequency.value = 3200;
      const pre = ctx.createGain();
      pre.gain.value = 1.6;
      const ws = distortion();
      src.connect(pre).connect(ws).connect(tone).connect(out);
      out.gain.value *= 0.55;
    } else {
      tone.type = "peaking";                      // la caisse de résonance
      tone.frequency.value = type === "harpe" ? 600 : 210;
      tone.Q.value = 1.1;
      tone.gain.value = type === "harpe" ? 3 : 6;
      src.connect(tone).connect(out);
    }
    out.connect(master);
    src.start(time);
    return heldVoice(out, [src], type === "harpe" ? 1.2 : 0.25);
  }

  /* ---------------------------------------------------------------- CORDES FROTTÉES */
  // reg « stacc » : coup d'archet court et net (attaque rapide, sans vibrato), pour les passages rapides.
  function bowed(type, midi, vel, time, reg = "") {
    const cello = type === "violoncelle";
    const stacc = reg === "stacc";
    const f = midiFreq(midi - (cello ? 12 : 0));
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, time);
    out.gain.exponentialRampToValueAtTime(0.11 * (0.5 + vel * 0.6), time + (stacc ? 0.018 : cello ? 0.14 : 0.09));
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 6;
    // vibrato qui s'installe après l'attaque
    const lfo = ctx.createOscillator();
    lfo.frequency.value = cello ? 5 : 5.8;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, time);
    depth.gain.linearRampToValueAtTime(stacc ? 0 : f * 0.006, time + 0.35);
    lfo.connect(depth).connect(o.frequency);
    // résonances du corps de l'instrument
    const f1 = ctx.createBiquadFilter(); f1.type = "peaking"; f1.frequency.value = cello ? 180 : 290; f1.gain.value = 6; f1.Q.value = 1.4;
    const f2 = ctx.createBiquadFilter(); f2.type = "peaking"; f2.frequency.value = cello ? 900 : 1500; f2.gain.value = 4; f2.Q.value = 1.2;
    const f3 = ctx.createBiquadFilter(); f3.type = "peaking"; f3.frequency.value = cello ? 2000 : 3200; f3.gain.value = 5; f3.Q.value = 1.6;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cello ? 3200 : 5600;
    o.connect(f1).connect(f2).connect(f3).connect(lp).connect(out).connect(master);
    // frottement de l'archet
    const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = cello ? 1800 : 3500; hp.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0.012;
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
    ns.connect(hp).connect(ng).connect(out);
    o.start(time); lfo.start(time); ns.start(time, Math.random());
    return heldVoice(out, [o, lfo, ns], cello ? 0.35 : 0.25);
  }

  /* ---------------------------------------------------------------- ORCHESTRE
     Pupitres de cordes et vents, pour jouer des partitions d'orchestre (fichiers MIDI des Classiques).
     Chaque timbre part d'un spectre d'harmoniques propre à l'instrument (PeriodicWave), passe dans les résonances
     de son corps (filtres en cloche), avec une attaque, un vibrato et un souffle qui lui sont propres. Les cordes
     sont jouées en pupitre : deux instruments un peu désaccordés, chacun avec son vibrato, pour sonner comme une
     section d'orchestre et non comme un oscillateur. */
  const ORCH = {
    violons:      { h: (k) => 1 / k, n: 24, peaks: [[450, 4, 1.2], [2600, 5, 1.4], [3600, 3, 1.6]], lp: 5500, attack: 0.075, rel: 0.22, vib: [5.6, 0.0045], voices: 2, level: 0.05, noise: [3500, 0.004] },
    altos:        { h: (k) => 1 / k, n: 22, peaks: [[350, 4, 1.2], [1900, 4, 1.4]], lp: 4200, attack: 0.085, rel: 0.24, vib: [5.3, 0.0045], voices: 2, level: 0.05, noise: [2500, 0.004] },
    violoncelles: { h: (k) => 1 / k, n: 22, peaks: [[220, 5, 1.2], [1100, 4, 1.4]], lp: 3200, attack: 0.1, rel: 0.28, vib: [5.0, 0.004], voices: 2, level: 0.06, noise: [1800, 0.004] },
    contrebasses: { h: (k) => 1 / k, n: 18, peaks: [[120, 5, 1.2], [700, 3, 1.4]], lp: 1800, attack: 0.12, rel: 0.3, vib: [4.6, 0.003], voices: 2, level: 0.07, noise: [900, 0.003] },
    flute:        { h: (k) => [1, 0.3, 0.12, 0.06, 0.03][k - 1] || 0, n: 5, peaks: [], lp: 6000, attack: 0.06, rel: 0.12, vib: [5.0, 0.004], voices: 1, level: 0.09, noise: [0, 0.02] },
    hautbois:     { h: (k) => 1 / k ** 0.7, n: 20, peaks: [[1300, 9, 2], [3000, 5, 2]], lp: 5000, attack: 0.035, rel: 0.1, vib: [5.4, 0.003], voices: 1, level: 0.045, noise: [2600, 0.003] },
    clarinette:   { h: (k) => (k % 2 ? 1 / k : 0.08 / k), n: 18, peaks: [[1500, 3, 1.5]], lp: 3000, attack: 0.04, rel: 0.1, vib: [0, 0], voices: 1, level: 0.07, noise: [2000, 0.003] },
    basson:       { h: (k) => 1 / k ** 0.8, n: 18, peaks: [[480, 7, 1.6], [1150, 4, 1.8]], lp: 2200, attack: 0.045, rel: 0.12, vib: [4.8, 0.002], voices: 1, level: 0.06, noise: [900, 0.003] },
    cor:          { h: (k) => 1 / k ** 1.4, n: 16, peaks: [[400, 3, 1.2]], lp: 1500, attack: 0.09, rel: 0.2, vib: [0, 0], voices: 1, level: 0.08, bright: 1.6 },
    trompette:    { h: (k) => 1 / k ** 0.75, n: 20, peaks: [[1300, 4, 1.2], [2600, 3, 1.4]], lp: 3600, attack: 0.03, rel: 0.12, vib: [0, 0], voices: 1, level: 0.05, bright: 1.8 }
  };
  const waves = new Map();
  function orchWave(kind) {
    if (waves.has(kind)) return waves.get(kind);
    const def = ORCH[kind];
    const real = new Float32Array(def.n + 1);
    const imag = new Float32Array(def.n + 1);
    for (let k = 1; k <= def.n; k++) imag[k] = def.h(k);
    const w = ctx.createPeriodicWave(real, imag);
    waves.set(kind, w);
    return w;
  }

  function orchestra(kind, midi, vel, time, len) {
    const def = ORCH[kind];
    const f = midiFreq(midi);
    const out = ctx.createGain();
    const peak = def.level * (0.3 + vel * 0.9);
    // attaque plus douce pour les notes longues et piano, plus nette pour les notes courtes et forte
    const att = def.attack * (len && len < 0.25 ? 0.5 : 1) * (1.25 - vel * 0.4);
    out.gain.setValueAtTime(0.0001, time);
    out.gain.exponentialRampToValueAtTime(peak, time + att);
    out.gain.setTargetAtTime(peak * 0.85, time + att, 0.3);
    // brillance qui suit la force (les cuivres s'ouvrent quand on joue fort)
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    const cut = Math.min(14000, def.lp * (0.6 + vel * 0.6) + f * 1.5);
    if (def.bright) {
      lp.frequency.setValueAtTime(cut * 0.5, time);
      lp.frequency.exponentialRampToValueAtTime(cut * def.bright * (0.6 + vel * 0.5), time + att * 1.5);
      lp.frequency.setTargetAtTime(cut, time + att * 1.5, 0.25);
    } else {
      lp.frequency.value = cut;
    }
    lp.Q.value = 0.5;
    let chain = lp;
    for (const [pf, gain, q] of def.peaks) {
      const p = ctx.createBiquadFilter();
      p.type = "peaking"; p.frequency.value = pf; p.gain.value = gain; p.Q.value = q;
      chain.connect(p);
      chain = p;
    }
    chain.connect(out).connect(master);
    const nodes = [];
    const wave = orchWave(kind);
    for (let v = 0; v < def.voices; v++) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(wave);
      o.frequency.value = f;
      o.detune.value = def.voices > 1 ? (v ? 7 : -5) + (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 3;
      const g = ctx.createGain();
      g.gain.value = 1 / def.voices;
      o.connect(g).connect(lp);
      o.start(time + v * 0.008);
      nodes.push(o);
      if (def.vib[0]) {                                   // vibrato qui s'installe après l'attaque, un par instrument
        const lfo = ctx.createOscillator();
        lfo.frequency.value = def.vib[0] * (0.92 + Math.random() * 0.16);
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, time);
        depth.gain.linearRampToValueAtTime(f * def.vib[1], time + 0.25 + att);
        lfo.connect(depth).connect(o.frequency);
        lfo.start(time);
        nodes.push(lfo);
      }
    }
    if (def.noise) {                                      // archet ou souffle
      const [nf, ng] = def.noise;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = nf || f * 2;
      bp.Q.value = nf ? 0.8 : 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(ng * (0.4 + vel), time + att * 0.6);
      g.gain.setTargetAtTime(ng * 0.4, time + att, 0.2);
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf; ns.loop = true;
      ns.connect(bp).connect(g).connect(out);
      ns.start(time, Math.random());
      nodes.push(ns);
    }
    return heldVoice(out, nodes, def.rel);
  }

  /* ---------------------------------------------------------------- TIMBALES (accordées) */
  // Une membrane tendue : fondamentale avec un léger glissement vers le bas, partiels inharmoniques, coup de mailloche.
  function timpani(midi, vel, time) {
    const f = midiFreq(midi);
    const out = ctx.createGain();
    out.gain.value = 1;
    out.connect(master);
    const decay = Math.max(0.8, Math.min(2.4, 1.8 * (100 / f) ** 0.3));
    const oscs = [];
    [[1, 1], [1.5, 0.35], [1.98, 0.2], [2.44, 0.1]].forEach(([ratio, amp]) => {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f * ratio * 1.03, time);
      o.frequency.exponentialRampToValueAtTime(f * ratio, time + 0.08);
      const g = ctx.createGain();
      env(g, time, 0.5 * amp * (0.35 + vel * 0.8), 0.004, decay / (ratio ** 0.8));
      o.connect(g).connect(out);
      o.start(time);
      o.stop(time + decay + 0.1);
      oscs.push(o);
    });
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 6; bp.Q.value = 0.8;
    const ng = ctx.createGain(); env(ng, time, 0.12 * vel, 0.002, 0.05);
    noise(time, 0.08, bp); bp.connect(ng).connect(out);
    return heldVoice(out, oscs, 0.3);
  }

  /* ---------------------------------------------------------------- BATTERIE */
  const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
  function metal(time, length, gain, hpFreq, dest = master) {
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = hpFreq;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 10000; bp.Q.value = 0.6;
    const g = ctx.createGain();
    env(g, time, gain, 0.002, length);
    bp.connect(hp).connect(g).connect(dest);
    const oscs = METAL.map((fr) => {
      const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = fr * 1.6;
      o.connect(bp); o.start(time); o.stop(time + length + 0.05);
      return o;
    });
    return { g, oscs };
  }

  function drum(id, vel, time) {
    const v = 0.4 + vel * 0.7;
    switch (id) {
      case "kick": {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.setValueAtTime(160, time); o.frequency.exponentialRampToValueAtTime(42, time + 0.14);
        env(g, time, 0.9 * v, 0.002, 0.42);
        o.connect(g).connect(master); o.start(time); o.stop(time + 0.5);
        const cg = ctx.createGain(); env(cg, time, 0.2 * v, 0.001, 0.015);
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500;
        noise(time, 0.03, hp); hp.connect(cg).connect(master);
        break;
      }
      case "snare": {
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1200;
        const g = ctx.createGain(); env(g, time, 0.42 * v, 0.001, 0.2);
        noise(time, 0.25, hp); hp.connect(g).connect(master);
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(220, time); o.frequency.exponentialRampToValueAtTime(160, time + 0.08);
        const og = ctx.createGain(); env(og, time, 0.35 * v, 0.001, 0.1);
        o.connect(og).connect(master); o.start(time); o.stop(time + 0.2);
        break;
      }
      case "hat":
        if (openHat) { openHat.g.gain.cancelScheduledValues(time); openHat.g.gain.setTargetAtTime(0.0001, time, 0.01); openHat = null; }
        metal(time, 0.05, 0.16 * v, 7000);
        break;
      case "open":
        openHat = metal(time, 0.42, 0.14 * v, 6500);
        break;
      case "crash": {
        metal(time, 1.8, 0.12 * v, 4200);
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5000;
        const g = ctx.createGain(); env(g, time, 0.18 * v, 0.003, 1.6);
        noise(time, 1.8, hp); hp.connect(g).connect(master);
        break;
      }
      case "ride": {
        metal(time, 1.1, 0.07 * v, 5000);
        const o = ctx.createOscillator(); o.frequency.value = 3200;
        const g = ctx.createGain(); env(g, time, 0.03 * v, 0.002, 0.8);
        o.connect(g).connect(master); o.start(time); o.stop(time + 1);
        break;
      }
      case "tom1": case "tom2": case "tom3": {
        const base = { tom1: 240, tom2: 170, tom3: 115 }[id];
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(base * 1.6, time); o.frequency.exponentialRampToValueAtTime(base, time + 0.08);
        const g = ctx.createGain(); env(g, time, 0.6 * v, 0.002, 0.38);
        o.connect(g).connect(master); o.start(time); o.stop(time + 0.45);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = base * 3;
        const ng = ctx.createGain(); env(ng, time, 0.08 * v, 0.001, 0.06);
        noise(time, 0.08, bp); bp.connect(ng).connect(master);
        break;
      }
      case "clap": {
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1300; bp.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        for (const d of [0, 0.011, 0.022]) { g.gain.setValueAtTime(0.4 * v, time + d); g.gain.exponentialRampToValueAtTime(0.05, time + d + 0.009); }
        g.gain.setValueAtTime(0.3 * v, time + 0.032);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
        noise(time, 0.25, bp); bp.connect(g).connect(master);
        break;
      }
      case "rim": {
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 1700;
        const g = ctx.createGain(); env(g, time, 0.35 * v, 0.001, 0.035);
        o.connect(g).connect(master); o.start(time); o.stop(time + 0.06);
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3000;
        const ng = ctx.createGain(); env(ng, time, 0.15 * v, 0.001, 0.02);
        noise(time, 0.03, hp); hp.connect(ng).connect(master);
        break;
      }
      case "bell": {
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 800; bp.Q.value = 2;
        const g = ctx.createGain(); env(g, time, 0.3 * v, 0.002, 0.32);
        for (const fr of [540, 800]) { const o = ctx.createOscillator(); o.type = "square"; o.frequency.value = fr; o.connect(bp); o.start(time); o.stop(time + 0.4); }
        bp.connect(g).connect(master);
        break;
      }
      default: break;
    }
    return { release() {} };
  }

  /* ---------------------------------------------------------------- MÉTRONOME */
  function click(time, accent) {
    const o = ctx.createOscillator(); o.frequency.value = accent ? 1800 : 1200;
    const g = ctx.createGain(); env(g, time, accent ? 0.25 : 0.14, 0.001, 0.04);
    o.connect(g).connect(comp); o.start(time); o.stop(time + 0.06);
  }

  return {
    get ctx() { return ctx; },
    get ready() { return Boolean(ctx); },
    ensure,
    get volume() { return volume; },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(volume, now(), 0.02); },
    get reverb() { return reverbAmount; },
    setReverb(v) { reverbAmount = Math.max(0, Math.min(1, v)); if (wet) wet.gain.setTargetAtTime(reverbAmount, now(), 0.05); },
    // Convertit un instant de performance.now() (ms) en temps audio.
    audioTimeOf(perfMs) { return ctx ? ctx.currentTime + Math.max(0, (perfMs - performance.now()) / 1000) : 0; },
    play(spec, when) {
      if (!ensure()) return { release() {} };
      const time = at(when);
      const vel = Math.max(0.05, Math.min(1, spec.vel ?? 0.8));
      switch (spec.inst) {
        case "piano": return piano(spec.midi, vel, time);
        case "accordeon": return accordion(spec.midi, vel, time, spec.reg, spec.level ?? 1);
        case "acoustique": case "electrique": case "harpe": return plucked(spec.inst, spec.midi, vel, time);
        case "violon": case "violoncelle": return bowed(spec.inst, spec.midi, vel, time, spec.reg);
        case "timbale": return timpani(spec.midi, vel, time);
        case "violons": case "altos": case "violoncelles": case "contrebasses":
        case "flute": case "hautbois": case "clarinette": case "basson": case "cor": case "trompette":
          return orchestra(spec.inst, spec.midi, vel, time, spec.len);
        case "drum": return drum(spec.reg, vel, time);
        default: return { release() {} };
      }
    },
    click(when, accent) { if (ensure()) click(at(when), accent); },
    // Précalcule les cordes pincées d'une plage de notes (évite un petit à-coup au premier pincement).
    warmStrings(type, from, to) {
      if (!ensure()) return;
      for (let m = from; m <= to; m++) ksBuffer(type, m);
    },
    suspend() { if (!external) ctx?.suspend(); }
  };
}
