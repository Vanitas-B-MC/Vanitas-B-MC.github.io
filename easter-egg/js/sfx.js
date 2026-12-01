// js/sfx.js — petits bruitages synthétisés (Web Audio), partagés par Ronin Néon, Essaim, Mode Combat et Coupe-Circuit.
// Chaque son est une note qui glisse d'une fréquence à une autre, avec un peu de bruit blanc en option.
// createSfx(enabled) : enabled() dit si le son est activé (réglage enregistré dans la sauvegarde du jeu).

const PRESETS = {
  // [forme, fréq. départ, fréq. fin, durée, volume, bruit (0-1)]
  pistol:  ["square", 260, 70, 0.11, 0.07, 0.6],
  shotgun: ["sawtooth", 140, 30, 0.24, 0.1, 0.9],
  smg:     ["square", 320, 120, 0.05, 0.05, 0.5],
  slash:   ["triangle", 900, 180, 0.1, 0.06, 0.4],
  swing:   ["triangle", 500, 260, 0.08, 0.03, 0.3],
  hit:     ["square", 200, 50, 0.14, 0.06, 0.5],
  glass:   ["sine", 2400, 1200, 0.18, 0.04, 0.8],
  pickup:  ["sine", 600, 1100, 0.08, 0.05, 0],
  throw:   ["triangle", 300, 600, 0.1, 0.04, 0.2],
  stun:    ["square", 400, 90, 0.16, 0.05, 0.3],
  death:   ["sawtooth", 300, 40, 0.6, 0.09, 0.4],
  spot:    ["square", 880, 880, 0.06, 0.03, 0],
  empty:   ["square", 120, 120, 0.05, 0.04, 0],
  shot:    ["square", 1400, 900, 0.03, 0.015, 0],
  graze:   ["sine", 2200, 2600, 0.03, 0.012, 0],
  power:   ["sine", 700, 1400, 0.09, 0.04, 0],
  bomb:    ["sawtooth", 200, 30, 0.9, 0.1, 0.8],
  boom:    ["sawtooth", 120, 25, 0.4, 0.08, 0.9],
  spell:   ["triangle", 300, 900, 0.5, 0.05, 0],
  punch:   ["square", 180, 60, 0.08, 0.07, 0.6],
  kick:    ["square", 130, 45, 0.12, 0.08, 0.6],
  block:   ["triangle", 700, 500, 0.06, 0.05, 0.3],
  special: ["sawtooth", 220, 660, 0.3, 0.06, 0.2],
  super:   ["sawtooth", 110, 880, 0.8, 0.08, 0.3],
  ko:      ["sawtooth", 400, 30, 1.0, 0.1, 0.5],
  select:  ["sine", 880, 1320, 0.06, 0.04, 0],
};

export function createSfx(enabled) {
  let ctx = null;
  let noiseBuf = null;
  return function play(kind) {
    if (!enabled()) return;
    const P = PRESETS[kind];
    if (!P) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      const t = ctx.currentTime;
      const [type, f0, f1, dur, vol, noise] = P;
      const out = ctx.createGain();
      out.gain.setValueAtTime(vol, t);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      out.connect(ctx.destination);
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      o.connect(out);
      o.start(t);
      o.stop(t + dur + 0.02);
      if (noise > 0) {
        if (!noiseBuf) {
          noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
          const d = noiseBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const n = ctx.createBufferSource();
        n.buffer = noiseBuf;
        const ng = ctx.createGain();
        ng.gain.value = noise;
        n.connect(ng).connect(out);
        n.start(t);
        n.stop(t + dur);
      }
    } catch { /* pas de son, pas grave */ }
  };
}
