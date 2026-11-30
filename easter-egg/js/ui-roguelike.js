// js/ui-roguelike.js — interface du « Puits » (la logique est dans roguelike.js).
// Tout est dessiné en caractères sur un canvas : une case = un caractère de 11 × 18 pixels.
// Les touches sont lues par leur position physique (e.code) : ZQSD en AZERTY et WASD en QWERTY tombent sur les
// mêmes touches, et les diagonales sont les touches autour (A E W C en AZERTY, Q E Z C en QWERTY).

import * as R from "./roguelike.js";
import { h, fmt, fmtShort } from "./ui.js";
import { wealthBonus } from "./rewards.js";
import { createSfx } from "./sfx.js";

const W = 960;
const H = 540;
const CW = 11;
const CH = 18;
const MAP_W = R.MW * CW;    // 704
const MAP_H = R.MH * CH;    // 468
const FONT = "16px 'DejaVu Sans Mono', Consolas, 'Courier New', monospace";

const MOVES = {
  KeyW: [0, -1], ArrowUp: [0, -1], Numpad8: [0, -1],
  KeyS: [0, 1], KeyX: [0, 1], ArrowDown: [0, 1], Numpad2: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], Numpad4: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0], Numpad6: [1, 0],
  KeyQ: [-1, -1], Numpad7: [-1, -1], KeyE: [1, -1], Numpad9: [1, -1],
  KeyZ: [-1, 1], Numpad1: [-1, 1], KeyC: [1, 1], Numpad3: [1, 1],
};

export function createRogueUI(root, wallet) {
  let active = false;
  let g = null;
  let lastKey = 0;
  let flash = 0;
  let raf = 0;
  let confirmNew = false;
  let endInfo = null;

  const sv = () => wallet.data.rogue;
  const sfx = createSfx(() => sv().sfx !== false);

  const canvas = h("canvas", { class: "pu-canvas", tabindex: "0", "aria-label": "Le Puits : carte en caractères" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  const stage = h("div", { class: "pu-stage chamfer" }, canvas);
  const invEl = h("div", { class: "pu-inv" });
  const footer = h("div", { class: "pu-footer" });
  root.replaceChildren(
    h("p", { class: "game-rules" },
      "Roguelike au tour par tour en ASCII, façon NetHack. Descends les 10 niveaux du Puits et détruis le Noyau (Ω). La mort est définitive. ",
      "Déplacement : ZQSD (AZERTY) ou WASD (QWERTY), flèches ou pavé numérique ; diagonales : A E W C (AZERTY) ou Q E Z C (QWERTY). Fonce sur un ennemi pour l'attaquer. ",
      "Espace : attendre · R : se reposer · Entrée : descendre l'escalier (>) · 1 à 9 (& é \" ' (…) : utiliser un objet du sac. Les stims (!) et les puces (?) ne sont pas identifiés au départ : essaie-les."),
    stage, invEl, footer);

  /* ---------- Dessin ---------- */

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#06050a"; ctx.fillRect(0, 0, W, H);
    if (!g) return;
    ctx.font = FONT;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const cell = (x, y, ch, col) => { ctx.fillStyle = col; ctx.fillText(ch, x * CW + CW / 2, y * CH + CH / 2 + 1); };
    for (let y = 0; y < R.MH; y++) for (let x = 0; x < R.MW; x++) {
      const i = y * R.MW + x;
      if (!g.seen[i]) continue;
      const vis = g.vis[i];
      const t = g.map[i];
      if (t === R.TILE.WALL) {
        // on n'affiche que les murs qui touchent un sol déjà vu, comme dans Rogue
        cell(x, y, "#", vis ? "#7a78a0" : "#2e2c44");
      } else if (t === R.TILE.FLOOR) cell(x, y, "·", vis ? "#4a4866" : "#1f1d2e");
      else if (t === R.TILE.DOOR) cell(x, y, "+", vis ? "#c08850" : "#4a3420");
      else if (t === R.TILE.STAIRS) cell(x, y, ">", vis ? "#fcee0a" : "#6a6420");
    }
    for (const it of g.items) {
      const i = it.y * R.MW + it.x;
      if (!g.seen[i]) continue;
      ctx.globalAlpha = g.vis[i] ? 1 : 0.35;
      cell(it.x, it.y, R.itemChar(it.it), R.itemColor(g, it.it));
    }
    ctx.globalAlpha = 1;
    for (const m of g.mons) {
      if (!g.vis[m.y * R.MW + m.x]) continue;
      const M = R.MONSTERS[m.type];
      ctx.shadowColor = M.color; ctx.shadowBlur = M.boss ? 14 : 6;
      cell(m.x, m.y, M.ch, m.fear > 0 ? "#8888aa" : M.color);
    }
    ctx.shadowColor = "#fcee0a"; ctx.shadowBlur = 10;
    cell(g.p.x, g.p.y, "@", flash > 0 ? "#ff2a6d" : "#fcee0a");
    ctx.shadowBlur = 0;

    drawSide();
    drawLog();
    if (g.over) drawEnd();
  }

  function bar(x, y, w, k, col) {
    ctx.fillStyle = "#1a1826"; ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = col; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, k)), 8);
  }

  function drawSide() {
    const x0 = MAP_W + 14;
    const p = g.p;
    ctx.fillStyle = "#0b0a12"; ctx.fillRect(MAP_W + 4, 0, W - MAP_W - 4, H);
    ctx.strokeStyle = "#2a2840"; ctx.beginPath(); ctx.moveTo(MAP_W + 4.5, 0); ctx.lineTo(MAP_W + 4.5, H); ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    let y = 10;
    const line = (txt, col = "#c8c8e0", font = "14px 'Share Tech Mono', monospace") => { ctx.font = font; ctx.fillStyle = col; ctx.fillText(txt, x0, y); y += 20; };
    line("LE PUITS", "#ff2a6d", "italic 700 26px Rajdhani, sans-serif"); y += 6;
    line(`Niveau ${g.depth} / ${R.DEPTH_MAX}`, "#fcee0a");
    line(`PV ${p.hp} / ${p.maxHp}`, p.hp < p.maxHp * 0.3 ? "#ff2a6d" : "#5dffb0");
    bar(x0, y - 4, 210, p.hp / p.maxHp, p.hp < p.maxHp * 0.3 ? "#ff2a6d" : "#5dffb0"); y += 10;
    line(`Niv. ${p.lvl} · XP ${p.xp} / ${R.xpNeed(p.lvl)}`, "#00f0ff");
    bar(x0, y - 4, 210, p.xp / R.xpNeed(p.lvl), "#00f0ff"); y += 10;
    line(`Attaque +${p.atk + p.weapon.bonus}${p.adren ? " (+2)" : ""}`);
    line(`Arme : ${p.weapon.name}`);
    line(`  ${p.weapon.dmg[0]}d${p.weapon.dmg[1]}${p.weapon.bonus ? "+" + p.weapon.bonus : ""} dégâts`, "#8f8fb0");
    line(`Armure : ${p.armor ? `${p.armor.name}` : "aucune"}`);
    if (p.armor) line(`  +${p.armor.def} défense`, "#8f8fb0");
    line(`Eddies : ${p.gold}`, "#fcee0a");
    const fx = [p.adren && `Adrénaline ${p.adren}`, p.regen && `Régén. ${p.regen}`, p.poison && `Poison ${p.poison}`, p.fear && `Terreur ${p.fear}`].filter(Boolean);
    if (fx.length) line(fx.join(" · "), "#ff7a3d");
    y += 6;
    const seenMons = g.mons.filter((m) => g.vis[m.y * R.MW + m.x]);
    if (seenMons.length) {
      line("En vue :", "#8f8fb0");
      for (const m of seenMons.slice(0, 7)) {
        const M = R.MONSTERS[m.type];
        ctx.font = FONT; ctx.fillStyle = M.color; ctx.fillText(M.ch, x0, y);
        ctx.font = "13px 'Share Tech Mono', monospace"; ctx.fillStyle = "#c8c8e0"; ctx.fillText(M.name, x0 + 18, y + 1);
        bar(x0 + 18, y + 16, 150, m.hp / m.maxHp, M.color);
        y += 26;
      }
    }
    ctx.font = "12px 'Share Tech Mono', monospace"; ctx.fillStyle = "#5a5878";
    ctx.fillText(`Tour ${g.turn}`, x0, H - 22);
  }

  function drawLog() {
    ctx.fillStyle = "#0b0a12"; ctx.fillRect(0, MAP_H + 2, MAP_W + 4, H - MAP_H - 2);
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.font = "13px 'Share Tech Mono', monospace";
    const lines = g.log.slice(-4);
    lines.forEach((l, i) => {
      ctx.globalAlpha = 0.45 + (i + 1) / lines.length * 0.55;
      ctx.fillStyle = l.color; ctx.fillText(l.text, 8, MAP_H + 6 + i * 16);
    });
    ctx.globalAlpha = 1;
  }

  function drawEnd() {
    ctx.fillStyle = "rgba(6,5,10,.82)"; ctx.fillRect(0, 0, MAP_W + 4, MAP_H);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "italic 700 64px Rajdhani, sans-serif";
    ctx.fillStyle = g.won ? "#5dffb0" : "#ff2a6d";
    ctx.fillText(g.won ? "LE NOYAU EST TOMBÉ" : "TU ES MORT", MAP_W / 2, 150);
    ctx.font = "16px 'Share Tech Mono', monospace"; ctx.fillStyle = "#fff";
    if (!g.won) ctx.fillText(`Tué par : ${g.cause}, au niveau ${g.depth} du Puits.`, MAP_W / 2, 210);
    ctx.fillText(`Score ${fmt(R.score(g))} · niveau ${g.p.lvl} · ${g.p.kills} ennemis · ${g.p.gold} eddies`, MAP_W / 2, 240);
    if (endInfo) ctx.fillText(endInfo, MAP_W / 2, 270);
    ctx.fillStyle = "#fcee0a"; ctx.fillText("Entrée : nouvelle partie", MAP_W / 2, 320);
  }

  /* ---------- Sac et panneau ---------- */

  function renderInv() {
    if (!g) { invEl.replaceChildren(); return; }
    const p = g.p;
    invEl.replaceChildren(
      h("h3", { class: "pu-h" }, `Sac (${p.inv.length} / 12)`),
      p.inv.length ? h("ol", { class: "pu-list" }, ...p.inv.map((it, i) => h("li", { class: "pu-item" },
        h("span", { class: "pu-key" }, i < 9 ? String(i + 1) : "·"),
        h("span", { class: "pu-glyph", style: `color:${R.itemColor(g, it)}` }, R.itemChar(it)),
        h("span", { class: "pu-name" }, R.itemName(g, it)),
        h("button", { class: "pu-btn", type: "button", disabled: g.over, onclick: () => act(() => R.useItem(g, i)) }, it.kind === "weapon" || it.kind === "armor" ? "Équiper" : "Utiliser"),
        h("button", { class: "pu-btn", type: "button", disabled: g.over, onclick: () => act(() => R.dropItem(g, i)) }, "Poser")))) : h("p", { class: "pu-empty" }, "Ton sac est vide."));
  }

  function renderFooter() {
    const st = sv();
    footer.replaceChildren(
      h("div", { class: "pu-actions" },
        h("button", { class: "button button-secondary", type: "button", onclick: () => act(() => R.rest(g) >= 0) }, "Se reposer (R)"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => act(() => R.descend(g)) }, "Descendre (Entrée)"),
        h("button", { class: `button ${confirmNew ? "button-primary" : "button-secondary"}`, type: "button", onclick: () => {
          if (g && !g.over && !confirmNew) { confirmNew = true; renderFooter(); setTimeout(() => { confirmNew = false; if (active) renderFooter(); }, 4000); return; }
          confirmNew = false; newGame(); } }, confirmNew ? "Abandonner cette partie ?" : "Nouvelle partie"),
        h("button", { class: "button button-secondary", type: "button", onclick: () => { st.sfx = st.sfx === false; wallet.saveRogue(); renderFooter(); } }, `Son : ${st.sfx === false ? "off" : "on"}`)),
      h("div", { class: "pu-scores" },
        h("h3", { class: "pu-h" }, "Meilleures parties"),
        st.scores.length ? h("ol", { class: "pu-list" }, ...st.scores.map((s) => h("li", {}, `${fmt(s.score)} pts · niveau ${s.depth} · ${s.cause}`))) : h("p", { class: "pu-empty" }, "Aucune partie terminée.")),
      h("p", { class: "pu-note" },
        `Victoires : ${st.wins} · morts : ${st.deaths} · niveau le plus profond : ${st.bestDepth}. `,
        "1 ● la première fois que tu atteins les niveaux 4, 7 et 10 ; 5 ● pour la première victoire contre le Noyau (puis 2 ●), et la carte « Le Noyau » dans Duel Néon."));
  }

  /* ---------- Partie ---------- */

  function save() {
    if (!g) return;
    sv().run = g.over ? null : R.serialize(g);
    wallet.saveRogue();
  }

  function newGame() {
    g = R.newRun();
    endInfo = null;
    save();
    renderInv(); renderFooter(); render();
    canvas.focus({ preventScroll: true });
  }

  function checkMilestones() {
    const st = sv();
    if (g.depth > st.bestDepth) st.bestDepth = g.depth;
    for (const d of [4, 7, 10]) if (g.depth >= d && st.rewardedDepth < d) {
      st.rewardedDepth = d;
      wallet.addBlue(1);
      R.say(g, `Niveau ${d} atteint pour la première fois : +1 ●`, "#00f0ff");
    }
  }

  function finish() {
    const st = sv();
    const sc = R.score(g);
    const credits = sc * 3 + wealthBonus(wallet.credits, 0.002 * g.depth);
    let blue = 0;
    if (g.won) { blue = st.wins ? 2 : 5; st.wins++; } else st.deaths++;
    wallet.addCredits(credits);
    if (blue) wallet.addBlue(blue);
    st.best = Math.max(st.best, sc);
    st.scores.push({ score: sc, depth: g.depth, cause: g.won ? "victoire !" : `tué par ${g.cause}`, lvl: g.p.lvl });
    st.scores.sort((a, b) => b.score - a.score);
    st.scores = st.scores.slice(0, 5);
    st.run = null;
    wallet.saveRogue();
    endInfo = `+${fmtShort(credits)} crédits${blue ? ` · +${blue} ●` : ""}${g.won && st.wins === 1 ? " · carte « Le Noyau » débloquée" : ""}`;
    sfx(g.won ? "super" : "death");
    renderFooter();
  }

  // exécute une action, puis met tout à jour (son, sauvegarde, fin de partie)
  function act(fn) {
    if (!g || g.over) return;
    const hpBefore = g.p.hp;
    const depthBefore = g.depth;
    const done = fn();
    if (!done && done !== 0) { render(); return; }
    if (g.p.hp < hpBefore) { flash = 0.25; sfx("hit"); }
    else if (g.depth !== depthBefore) sfx("spell");
    if (g.depth !== depthBefore) checkMilestones();
    if (g.over) finish();
    else if (g.depth !== depthBefore || g.turn % 10 === 0) save();
    renderInv();
    render();
    canvas.focus({ preventScroll: true });
  }

  /* ---------- Clavier ---------- */

  document.addEventListener("keydown", (e) => {
    if (!active || !g || e.target.closest?.("input, textarea, select")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (g.over) { if (e.key === "Enter") { e.preventDefault(); newGame(); } return; }
    const now = performance.now();
    if (e.repeat && now - lastKey < 70) { e.preventDefault(); return; }
    let handled = true;
    if (MOVES[e.code]) { const [dx, dy] = MOVES[e.code]; act(() => R.move(g, dx, dy)); }
    else if (e.code === "Space" || e.code === "Numpad5" || e.key === ".") act(() => R.wait(g));
    else if (e.key === "Enter" || e.key === ">") act(() => R.descend(g));
    else if (e.code === "KeyR") act(() => R.rest(g) >= 0);
    else if (/^Digit[1-9]$/.test(e.code)) { const i = Number(e.code.slice(5)) - 1; act(() => R.useItem(g, i)); }
    else handled = false;
    if (handled) { e.preventDefault(); lastKey = now; }
  });

  // petite boucle uniquement pour l'effet de dégâts (le jeu est au tour par tour)
  function frame() {
    raf = 0;
    if (!active) return;
    if (flash > 0) { flash -= 1 / 60; render(); }
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener("pagehide", () => { if (g && !g.over) save(); });
  canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));

  return {
    activate() {
      active = true;
      if (!g) {
        const s = sv().run;
        g = s ? R.loadRun(s) : null;
        if (!g) g = R.newRun();
      }
      renderInv(); renderFooter(); render();
      if (!raf) raf = requestAnimationFrame(frame);
      canvas.focus({ preventScroll: true });
    },
    deactivate() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; save(); },
  };
}
