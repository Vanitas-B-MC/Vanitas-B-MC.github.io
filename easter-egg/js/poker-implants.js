// js/poker-implants.js — tous les implants (« jokers ») de Main Chromée.
//
//   1. les implants d'origine du jeu ;
//   2. des jokers classiques de Balatro (dont les 5 légendaires), renommés à la sauce cyberpunk ;
//   3. tous les jokers du mod Cryptid (https://balatromods.miraheze.org/wiki/Cryptid/Jokers), en implants.
//      Quelques effets qui dépendent de mécaniques absentes ici (Discord, cartes double-face, autocollants rares…)
//      ont été adaptés ; les valeurs viennent du code du mod.
//
// Chaque implant : J(id, nom, icône, rareté, prix, texte, crochets).
//   Raretés : 1 commun · 2 peu commun · 3 rare · 4 légendaire · 5 épique · 6 exotique · 7 bonbon · 8 maudit.
//   Texte : {a}, {b}… sont remplacés par les paramètres p (multipliés par les « valeurs » de l'implant).
// Crochets de score (x = contexte de la main) : before, card, retrig, held, heldRetrig, main, other, after, jRetrig, debuff, lucky, retriggered.
// Crochets de partie (run) : blind, skip, discard, endRound (→ €$), bossBeaten, anteUp, reroll, spent, bought, packOpened,
//   packSkipped, shopEnd, used, tagGained, sell (lui-même), sold (un autre), consSold, init, obtainOther, onDestroy, cardAdded, cardsDestroyed.
// Passifs : hands, discards, handSize, slots, cons, sel, packs, shopSlots (nombre ou fonction), four, free, none, copy.

export function buildImplants(E) {
  const L = [];
  const J = (id, name, icon, rarity, price, text, o = {}) => { L.push({ id, name, icon, rarity, price, text, ...o }); };
  const P = (j, k) => E.p(j, k);
  const rank = (x, c) => E.rk(x.run, c);
  const face = (x, c) => E.isFace(c, x.run);
  const has = (run, id) => E.has(run, id);
  const count = (run, f) => run.jokers.filter((o) => !o.off && f(o)).length;
  const jollies = (run) => count(run, (o) => o.id === "duo");
  const isM = (o) => o.id === "duo" || !!E.d(o)?.m;
  const kill = (x, j) => { x.kill = x.kill || []; x.kill.push(j); };
  const create = (run, id, opt) => E.add(run, id, opt);
  const createRandom = (run, rarity, opt = {}) => { const d = E.randomImplant(run, rarity); return d ? create(run, d.id, opt) : null; };
  const createFilter = (run, filter, opt = {}) => { const d = E.randomImplant(run, 0, { filter }); return d ? create(run, d.id, opt) : null; };
  const left = (run, j) => run.jokers[run.jokers.indexOf(j) - 1];
  const right = (run, j) => run.jokers[run.jokers.indexOf(j) + 1];
  const xm = (j, base = 1) => j.v ?? base;
  const xv = (j, base = 1) => `×${E.fmt(xm(j, base))} multi`;
  const SUITSYM = ["♠", "♥", "♦", "♣"];
  const HN = (id) => E.handName(id);

  /* =================================================================
     1. Implants d'origine
  ================================================================= */

  J("chip", "Puce de base", "◆", 1, 2, "+{a} multi", { p: { a: 4 }, main: (x, j) => x.addMult(P(j, "a")) });
  ["Lame de pique", "Cœur artificiel", "Diamant de synthèse", "Trèfle électrique"].forEach((name, s) =>
    J(`s${s}`, name, SUITSYM[s], 1, 5, `Chaque ${SUITSYM[s]} compté : +{a} multi`, { p: { a: 3 }, card: (x, c, j) => { if (E.suitIs(c, s)) x.addMult(P(j, "a")); } }));
  J("duo", "Duo", "⚇", 1, 4, "+{a} multi si la main contient une paire (c'est le « Joker jovial » des implants M)", { p: { a: 8 }, tm: true, main: (x, j) => { if (x.has.pair) x.addMult(P(j, "a")); } });
  J("trio", "Trio", "⚈", 1, 5, "+{a} multi si la main contient un brelan", { p: { a: 12 }, tm: true, main: (x, j) => { if (x.has.three) x.addMult(P(j, "a")); } });
  J("famille", "Famille", "⌘", 2, 7, "×{a} multi si la main contient un carré", { p: { a: 3 }, main: (x, j) => { if (x.has.four) x.xMult(P(j, "a")); } });
  J("ordre", "Ordonnanceur", "⇶", 1, 5, "+{a} multi si la main contient une quinte", { p: { a: 12 }, tm: true, main: (x, j) => { if (x.has.straight) x.addMult(P(j, "a")); } });
  J("mono", "Monochrome", "▣", 1, 5, "+{a} multi si la main contient une couleur", { p: { a: 10 }, tm: true, main: (x, j) => { if (x.has.flush) x.addMult(P(j, "a")); } });
  J("tribal", "Néon tribal", "✺", 3, 8, "×{a} multi si la main contient une couleur", { p: { a: 2 }, main: (x, j) => { if (x.has.flush) x.xMult(P(j, "a")); } });
  J("fanchips", "Compteur de jetons", "⛁", 1, 4, "+{a} jetons si la main contient une paire", { p: { a: 50 }, tm: true, main: (x, j) => { if (x.has.pair) x.addChips(P(j, "a")); } });
  J("visage", "Reconnaissance faciale", "☺", 1, 5, "Chaque figure comptée : +{a} jetons", { p: { a: 30 }, card: (x, c, j) => { if (face(x, c)) x.addChips(P(j, "a")); } });
  J("pair", "Parité", "②", 1, 5, "Chaque 10, 8, 6, 4 ou 2 compté : +{a} multi", { p: { a: 4 }, card: (x, c, j) => { const r = rank(x, c); if (r && r <= 10 && r % 2 === 0) x.addMult(P(j, "a")); } });
  J("impair", "Imparité", "③", 1, 5, "Chaque As, 9, 7, 5 ou 3 compté : +{a} jetons", { p: { a: 31 }, card: (x, c, j) => { const r = rank(x, c); if (r === 14 || (r && r <= 9 && r % 2 === 1)) x.addChips(P(j, "a")); } });
  J("as", "As dans la manche", "Ⓐ", 1, 5, "Chaque As compté : +{a} jetons et +{b} multi", { p: { a: 20, b: 4 }, card: (x, c, j) => { if (rank(x, c) === 14) { x.addChips(P(j, "a")); x.addMult(P(j, "b")); } } });
  J("overclock", "Overclock", "⚡", 2, 7, "×{a} multi", { p: { a: 1.5 }, main: (x, j) => x.xMult(P(j, "a")) });
  J("demi", "Demi-mesure", "◐", 1, 5, "+{a} multi si tu joues 3 cartes ou moins", { p: { a: 20 }, main: (x, j) => { if (x.played.length <= 3) x.addMult(P(j, "a")); } });
  J("derniere", "Dernière chance", "⌛", 2, 6, "×{a} multi sur la dernière main de la manche", { p: { a: 3 }, main: (x, j) => { if (x.last) x.xMult(P(j, "a")); } });
  J("glitch", "Glitch", "▒", 1, 4, "+0 à +{a} multi (au hasard)", { p: { a: 23 }, main: (x, j) => x.addMult(Math.round(E.rand(x.run) * P(j, "a"))) });
  J("ventilo", "Ventilateur", "✣", 1, 5, "+{a} jetons par défausse restante", { p: { a: 30 }, main: (x, j) => { if (x.run.discards) x.addChips(P(j, "a") * x.run.discards); } });
  J("carto", "Cartographe", "⌖", 1, 5, "+{a} jetons par carte restant dans la pioche", { p: { a: 2 }, main: (x, j) => { if (x.run.draw.length) x.addChips(P(j, "a") * x.run.draw.length); } });
  J("fragile", "Cœur fragile", "♡", 1, 5, "+{a} multi · fin de manche : 1 chance sur 6 de griller", {
    p: { a: 15 }, main: (x, j) => x.addMult(P(j, "a")),
    endRound: (run, j) => { if (E.chance(run, 1, 6)) E.kill(run, j, { force: true }); return 0; }
  });
  J("portefeuille", "Portefeuille", "€", 2, 7, "+{a} multi par tranche de 5 €$ que tu possèdes", { p: { a: 2 }, main: (x, j) => { const n = Math.floor(Math.max(0, x.run.money) / 5); if (n) x.addMult(P(j, "a") * n); } });
  J("dame", "Dame en réserve", "♛", 2, 6, "Chaque Dame gardée en main : +{a} multi", { p: { a: 13 }, held: (x, c, j) => { if (rank(x, c) === 12) x.addMult(P(j, "a")); } });
  J("echo", "Écho", "↻", 1, 5, "La première carte comptée est déclenchée une fois de plus", { retrig: (x, c) => (c === x.scoring[0] ? 1 : 0) });
  J("ferrailleur", "Ferrailleur", "⚙", 1, 5, "Gagne +3 jetons pour chaque carte défaussée (définitif)", { main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons` });
  J("compilateur", "Compilateur", "⎘", 1, 6, "Gagne +{a} multi à chaque double paire jouée (définitif)", {
    p: { a: 2 }, main: (x, j) => { if (j.v) x.addMult(j.v); }, after: (x, j) => { if (x.has.two) E.grow(x.run, j, P(j, "a")); }, value: (j) => `+${E.fmt(j.v || 0)} multi`
  });
  J("veteran", "Vétéran", "✠", 2, 7, "Gagne ×0,25 multi à chaque boss vaincu", { main: (x, j) => { if (j.v) x.xMult(1 + 0.25 * j.v); }, value: (j) => `×${E.fmt(1 + 0.25 * (j.v || 0))} multi` });
  J("rubik", "Constellation", "✶", 2, 7, "Gagne ×0,1 multi à chaque Patch utilisé", { main: (x, j) => { if (j.v) x.xMult(1 + 0.1 * j.v); }, value: (j) => `×${E.fmt(1 + 0.1 * (j.v || 0))} multi` });
  J("cristal", "Cristallier", "◇", 2, 7, "Gagne ×0,75 multi à chaque carte de verre brisée", { main: (x, j) => { if (j.v) x.xMult(1 + 0.75 * j.v); }, value: (j) => `×${E.fmt(1 + 0.75 * (j.v || 0))} multi` });
  J("forge", "Forge", "⚒", 2, 7, "×{a} multi par carte en acier dans ton deck", { p: { a: 0.25 }, main: (x, j) => { const n = x.run.deck.filter((c) => c.e === "acier").length; if (n) x.xMult(1 + P(j, "a") * n); } });
  J("revendeur", "Revendeur", "¤", 1, 5, "Chaque figure comptée : +{a} €$", { p: { a: 1 }, card: (x, c, j) => { if (face(x, c)) x.addMoney(P(j, "a")); } });
  J("golden", "Ticket doré", "✪", 1, 5, "Chaque carte en or comptée : +{a} €$", { p: { a: 3 }, card: (x, c, j) => { if (c.e === "or") x.addMoney(P(j, "a")); } });
  J("ponzi", "Schéma de Ponzi", "₿", 1, 6, "+{a} €$ en fin de manche", { p: { a: 4 }, endRound: (run, j) => P(j, "a") });
  J("bras", "Bras mécanique", "✋", 2, 6, "+1 main par manche", { hands: 1 });
  J("poubelle", "Broyeur", "♻", 1, 5, "+1 défausse par manche", { discards: 1 });
  J("memoire", "Mémoire étendue", "▦", 2, 7, "+1 carte en main", { handSize: 1 });
  J("raccourci", "Raccourci", "⤳", 2, 7, "Quintes et couleurs possibles avec 4 cartes", { four: true });
  J("bouee", "Bouée de secours", "⊕", 2, 5, "Si tu perds avec au moins 25 % de l'objectif, tu survis (l'implant grille)");
  J("miroir", "Miroir", "⧉", 3, 10, "Copie l'effet de l'implant placé à sa droite", { copy: (run, k) => k + 1 });
  // Corrigé : l'Extension ne prend plus elle-même d'emplacement (sinon elle n'ajoutait rien du tout).
  J("extension", "Extension", "⊞", 3, 10, "+1 emplacement d'implant · ne prend pas de place", { slots: 1, free: true });

  /* =================================================================
     2. Jokers classiques de Balatro
  ================================================================= */

  J("v_obelisk", "Obélisque", "▲", 3, 8, "Gagne ×{a} multi par main consécutive qui n'est pas ta main la plus jouée (remis à zéro sinon)", {
    p: { a: 0.2 }, before: (x, j) => { if (x.type !== E.mostPlayed(x.run)) E.grow(x.run, j, P(j, "a"), "v", 1); else j.v = 1; },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("v_brainstorm", "Remue-méninges", "☁", 3, 10, "Copie l'effet de l'implant le plus à gauche", { copy: () => 0 });
  J("v_dna", "ADN", "🧬", 3, 8, "Si la 1re main de la manche n'a qu'une carte, une copie permanente va dans ta main", {
    before: (x) => { if (x.first && x.played.length === 1) E.addCard(x.run, x.played[0], { toHand: true }); }
  });
  J("v_baron", "Baron", "♚", 3, 8, "Chaque Roi gardé en main : ×{a} multi", { p: { a: 1.5 }, held: (x, c, j) => { if (rank(x, c) === 13) x.xMult(P(j, "a")); } });
  J("v_blackboard", "Tableau noir", "▬", 2, 6, "×{a} multi si toutes les cartes gardées en main sont ♠ ou ♣", {
    p: { a: 3 }, main: (x, j) => { if (x.held.every((c) => E.suitIs(c, 0) || E.suitIs(c, 3))) x.xMult(P(j, "a")); }
  });
  J("v_grosmichel", "Gros Michel", "🍌", 1, 5, "+{a} multi · fin de manche : 1 chance sur 6 d'être détruit", {
    p: { a: 15 }, food: true, main: (x, j) => x.addMult(P(j, "a")),
    endRound: (run, j) => { if (E.chance(run, 1, 6)) E.kill(run, j, { force: true }); return 0; }
  });
  J("v_cavendish", "Cavendish", "🍌", 1, 4, "×{a} multi · fin de manche : 1 chance sur 1 000 d'être détruit", {
    p: { a: 3 }, food: true, main: (x, j) => x.xMult(P(j, "a")),
    endRound: (run, j) => { if (E.chance(run, 1, 1000)) E.kill(run, j, { force: true }); return 0; }
  });
  J("v_hologram", "Hologramme", "◬", 2, 7, "Gagne ×{a} multi chaque fois qu'une carte est ajoutée à ton deck", {
    p: { a: 0.25 }, cardAdded: (run, c, j) => E.grow(run, j, P(j, "a"), "v", 1), main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("v_stencil", "Pochoir", "⬚", 2, 8, "×1 multi par emplacement d'implant vide (le Pochoir compte comme vide)", {
    main: (x) => { const run = x.run; const n = Math.max(1, E.maxJokers(run) - E.usedSlots(run) + count(run, (o) => o.id === "v_stencil")); x.xMult(n); }
  });
  J("v_supernova", "Supernova", "✹", 1, 5, "+1 multi par fois que ce type de main a été joué cette partie", { main: (x) => x.addMult(x.run.played[x.type] || 0) });
  J("v_bus", "Prends le bus", "🚌", 1, 6, "Gagne +{a} multi par main consécutive sans figure comptée", {
    p: { a: 1 }, before: (x, j) => { if (!x.scoring.some((c) => face(x, c))) E.grow(x.run, j, P(j, "a")); else j.v = 0; },
    main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} multi`
  });
  J("v_runner", "Coureur", "🏃", 1, 5, "Gagne +{a} jetons si la main contient une quinte", {
    p: { a: 15 }, before: (x, j) => { if (x.has.straight) E.grow(x.run, j, P(j, "a")); }, main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("v_icecream", "Crème glacée", "🍦", 1, 5, "+{a} jetons, perd 5 jetons à chaque main jouée", {
    p: { a: 100 }, food: true, init: (run, j) => { j.v = 100; }, main: (x, j) => x.addChips(j.v ?? P(j, "a")),
    after: (x, j) => { j.v = (j.v ?? 100) - 5; if (j.v <= 0) kill(x, j); }, value: (j) => `+${E.fmt(j.v ?? 100)} jetons`
  });
  J("v_green", "Implant vert", "♧", 1, 4, "+1 multi par main jouée, -1 multi par défausse", {
    before: (x, j) => E.grow(x.run, j, 1), discard: (run, cards, j) => { j.v = Math.max(0, (j.v || 0) - 1); },
    main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} multi`
  });
  J("v_square", "Implant carré", "■", 1, 4, "Gagne +{a} jetons si tu joues exactement 4 cartes", {
    p: { a: 4 }, before: (x, j) => { if (x.played.length === 4) E.grow(x.run, j, P(j, "a")); }, main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("v_abstract", "Implant abstrait", "◩", 1, 4, "+{a} multi par implant possédé", { p: { a: 3 }, main: (x, j) => x.addMult(P(j, "a") * x.run.jokers.length) });
  J("v_bull", "Taureau", "♉", 2, 6, "+{a} jetons par €$ que tu possèdes", { p: { a: 2 }, main: (x, j) => { if (x.run.money > 0) x.addChips(P(j, "a") * x.run.money); } });
  J("v_throwback", "Rétrospective", "⏪", 2, 6, "×{a} multi par manche passée cette partie", { p: { a: 0.25 }, main: (x, j) => x.xMult(1 + P(j, "a") * (x.run.skips || 0)) });
  J("v_popcorn", "Pop-corn", "🍿", 1, 5, "+{a} multi, perd 4 multi à chaque fin de manche", {
    p: { a: 20 }, food: true, init: (run, j) => { j.v = 20; }, main: (x, j) => x.addMult(j.v ?? 20),
    endRound: (run, j) => { j.v = (j.v ?? 20) - 4; if (j.v <= 0) E.kill(run, j, { force: true }); return 0; }, value: (j) => `+${E.fmt(j.v ?? 20)} multi`
  });
  J("v_retro", "Rétro-ingénierie", "⌨", 2, 6, "Redéclenche chaque 2, 3, 4 et 5 joué", { retrig: (x, c) => ([2, 3, 4, 5].includes(rank(x, c)) ? 1 : 0) });
  J("v_seltzer", "Eau gazeuse", "🥤", 2, 6, "Redéclenche toutes les cartes jouées pendant les 10 prochaines mains", {
    food: true, init: (run, j) => { j.v = 10; }, retrig: () => 1,
    after: (x, j) => { j.v = (j.v ?? 10) - 1; if (j.v <= 0) kill(x, j); }, value: (j) => `${j.v ?? 10} mains restantes`
  });
  J("v_sock", "Comédie & tragédie", "🎭", 2, 6, "Redéclenche toutes les figures jouées", { retrig: (x, c) => (face(x, c) ? 1 : 0) });
  J("v_photo", "Photographie", "📷", 1, 5, "La première figure comptée donne ×{a} multi", {
    p: { a: 2 }, card: (x, c, j) => { const f = x.scoring.find((s) => face(x, s)); if (f === c && !x.photo) { x.photo = true; x.xMult(P(j, "a")); } },
    retriggered: (x, c) => { if (x.scoring.find((s) => face(x, s)) === c) x.photo = false; }
  });
  J("v_smiley", "Smiley", "☻", 1, 4, "Chaque figure comptée : +{a} multi", { p: { a: 5 }, card: (x, c, j) => { if (face(x, c)) x.addMult(P(j, "a")); } });
  J("v_baseball", "Carte de baseball", "⚾", 3, 8, "Chaque implant peu commun : ×{a} multi", { p: { a: 1.5 }, other: (x, t, j, td) => { if (td.rarity === 2) x.xMult(P(j, "a")); } });
  J("v_bloodstone", "Pierre de sang", "🩸", 2, 7, "Chaque ♥ compté : 1 chance sur 2 de donner ×{a} multi", { p: { a: 1.5 }, card: (x, c, j) => { if (E.suitIs(c, 1) && E.chance(x.run, 1, 2)) x.xMult(P(j, "a")); } });
  J("v_arrowhead", "Pointe de flèche", "➶", 2, 7, "Chaque ♠ compté : +{a} jetons", { p: { a: 50 }, card: (x, c, j) => { if (E.suitIs(c, 0)) x.addChips(P(j, "a")); } });
  J("v_onyx", "Agate d'onyx", "◉", 2, 7, "Chaque ♣ compté : +{a} multi", { p: { a: 7 }, card: (x, c, j) => { if (E.suitIs(c, 3)) x.addMult(P(j, "a")); } });
  J("v_fibonacci", "Fibonacci", "𝜑", 2, 8, "Chaque As, 2, 3, 5 ou 8 compté : +{a} multi", { p: { a: 8 }, card: (x, c, j) => { if ([14, 2, 3, 5, 8].includes(rank(x, c))) x.addMult(P(j, "a")); } });
  J("v_walkie", "Talkie-walkie", "📻", 1, 4, "Chaque 10 ou 4 compté : +{a} jetons et +{b} multi", { p: { a: 10, b: 4 }, card: (x, c, j) => { if ([10, 4].includes(rank(x, c))) { x.addChips(P(j, "a")); x.addMult(P(j, "b")); } } });
  J("v_splash", "Éclaboussure", "💦", 1, 3, "Toutes les cartes jouées sont comptées");
  J("v_juggler", "Jongleur", "🤹", 1, 4, "+1 carte en main", { handSize: 1 });
  J("v_drunkard", "Ivrogne", "🍺", 1, 4, "+1 défausse par manche", { discards: 1 });
  J("v_credit", "Carte de crédit", "💳", 1, 1, "Tu peux t'endetter jusqu'à -20 €$");
  J("v_egg", "Œuf", "🥚", 1, 4, "Gagne +3 €$ de valeur de revente à chaque fin de manche", { endRound: (run, j) => { j.sv = (j.sv || 0) + 3; return 0; } });
  J("v_golden", "Implant doré", "🪙", 1, 6, "+{a} €$ en fin de manche", { p: { a: 4 }, endRound: (run, j) => P(j, "a") });
  J("v_mime", "Mime", "🤐", 2, 5, "Redéclenche les effets des cartes gardées en main", { heldRetrig: () => 1 });
  J("v_hiker", "Randonneur", "🥾", 2, 5, "Chaque carte comptée gagne +{a} jetons définitivement", { p: { a: 5 }, card: (x, c, j) => { c.pb = (c.pb || 0) + P(j, "a"); } });
  J("v_vampire", "Vampire", "🦇", 2, 7, "Gagne ×{a} multi par carte améliorée comptée, et lui retire son amélioration", {
    p: { a: 0.1 }, before: (x, j) => { for (const c of x.scoring) if (c.e && c.e !== "pierre") { E.grow(x.run, j, P(j, "a"), "v", 1); c.e = ""; } },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("v_canio", "Canio", "☠", 4, 20, "Gagne ×1 multi chaque fois qu'une figure est détruite", {
    cardsDestroyed: (run, cards, j) => { const n = cards.filter((c) => c.r >= 11 && c.r <= 13).length; if (n) E.grow(run, j, n, "v", 1); },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("v_triboulet", "Triboulet", "♛", 4, 20, "Chaque Roi ou Dame jouée donne ×{a} multi", { p: { a: 2 }, card: (x, c, j) => { if ([12, 13].includes(rank(x, c))) x.xMult(P(j, "a")); } });
  J("v_yorick", "Yorick", "💀", 4, 20, "Gagne ×1 multi toutes les 23 cartes défaussées", {
    discard: (run, cards, j) => { j.c = (j.c || 0) + cards.length; while (j.c >= 23) { j.c -= 23; E.grow(run, j, 1, "v", 1); } },
    main: (x, j) => x.xMult(xm(j)), value: (j) => `${xv(j)} · ${23 - (j.c || 0)} cartes avant le prochain`
  });
  J("v_chicot", "Chicot", "🎩", 4, 20, "Désactive les effets de tous les boss");
  J("v_perkeo", "Perkeo", "🧙", 4, 20, "En quittant la boutique : copie Négative d'un consommable au hasard que tu possèdes", {
    shopEnd: (run) => { if (run.cons.length) E.addCons(run, E.pick(run, run.cons).id, { neg: true }); }
  });

  /* =================================================================
     3. Mod Cryptid — implants divers
  ================================================================= */

  J("cr_dropshot", "Tir amorti", "⤓", 3, 8, "Gagne ×{a} multi pour chaque carte de la couleur du moment jouée mais non comptée (la couleur change à chaque manche)", {
    p: { a: 0.2 }, init: (run, j) => { j.s = E.rint(run, 0, 3); },
    before: (x, j) => { for (const c of x.played) if (!x.scoring.includes(c) && E.suitIs(c, j.s ?? 0)) E.grow(x.run, j, P(j, "a"), "v", 1); },
    endRound: (run, j) => { j.s = E.rint(run, 0, 3); return 0; }, main: (x, j) => x.xMult(xm(j)), value: (j) => `Couleur : ${SUITSYM[j.s ?? 0]} · ${xv(j)}`
  });
  J("cr_happyhouse", "Jolie maison", "🏠", 2, 2, "^{a} multi seulement après avoir joué 114 mains", {
    p: { a: 4 }, main: (x, j) => { if ((x.run.handsTotal || 0) >= 114) x.eMult(P(j, "a")); }, value: (j, run) => `${Math.min(114, run?.handsTotal || 0)} / 114`
  });
  J("cr_maximized", "À donf", "⬆", 3, 11, "Toutes les figures comptent comme des Rois, toutes les cartes numérotées comme des 10");
  J("cr_pot_of_jokes", "Pot de blagues", "🍯", 3, 10, "-2 cartes en main, +1 à chaque fin de manche", {
    handSize: (j) => -2 + (j.v || 0), endRound: (run, j) => { j.v = Math.min(1000, (j.v || 0) + 1); return 0; }, value: (j) => `${-2 + (j.v || 0) >= 0 ? "+" : ""}${-2 + (j.v || 0)} cartes en main`
  });
  J("cr_queens_gambit", "Gambit de la Dame", "♕", 1, 7, "Sur une quinte flush royale : détruit la Dame comptée et crée un implant rare Négatif", {
    after: (x) => {
      if (x.type !== "sflush") return;
      const rs = x.scoring.map((c) => rank(x, c));
      if (![10, 11, 12, 13, 14].every((r) => rs.includes(r))) return;
      const q = x.scoring.find((c) => rank(x, c) === 12);
      if (q) x.destroy.add(q.id);
      createRandom(x.run, 3, { ed: "neg" });
    }
  });
  J("cr_wee_fib", "Weebonacci", "𝜑", 3, 9, "Gagne +{a} multi pour chaque As, 2, 3, 5 ou 8 compté", {
    p: { a: 3 }, card: (x, c, j) => { if ([14, 2, 3, 5, 8].includes(rank(x, c))) E.grow(x.run, j, P(j, "a")); },
    main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} multi`
  });
  J("cr_whip", "Le FOUET", "〰", 2, 8, "Gagne ×{a} multi si la main contient un 2 et un 7 de couleurs différentes", {
    p: { a: 0.5 }, before: (x, j) => {
      const twos = x.played.filter((c) => rank(x, c) === 2);
      const sevens = x.played.filter((c) => rank(x, c) === 7);
      if (twos.some((a) => sevens.some((b) => a.s !== b.s || E.isWild(a) || E.isWild(b)))) E.grow(x.run, j, P(j, "a"), "v", 1);
    }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_lucky_joker", "Implant chanceux", "🍀", 1, 5, "+{a} €$ chaque fois qu'une carte Chance se déclenche", { p: { a: 5 }, lucky: (x, c, j) => x.addMoney(P(j, "a")) });
  J("cr_cursor", "Curseur", "🖱", 1, 5, "Gagne +{a} jetons pour chaque achat", {
    p: { a: 8 }, bought: (run, it, j) => E.grow(run, j, P(j, "a")), main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("cr_pickle", "Cornichon", "🥒", 2, 6, "Quand tu passes une manche : crée 3 badges (-1 à chaque manche jouée)", {
    food: true, init: (run, j) => { j.v = 3; },
    skip: (run, j) => { for (let i = 0; i < Math.min(20, j.v ?? 3); i++) E.applyTag(run, E.rollTag(run)); },
    blind: (run, j) => { j.v = (j.v ?? 3) - 1; if (j.v <= 0) E.kill(run, j, { force: true }); }, value: (j) => `${j.v ?? 3} badges`
  });
  J("cr_cube", "Cube", "▣", 1, 1, "+{a} jetons", { p: { a: 6 }, main: (x, j) => x.addChips(P(j, "a")) });
  J("cr_triplet_rhythm", "Rythme triolet", "♫", 1, 6, "×{a} multi si la main comptée contient exactement trois 3", { p: { a: 3 }, main: (x, j) => { if (x.scoring.filter((c) => rank(x, c) === 3).length === 3) x.xMult(P(j, "a")); } });
  J("cr_booster", "Implant booster", "📦", 2, 6, "+1 paquet booster dans la boutique", { packs: 1 });
  J("cr_chili_pepper", "Piment", "🌶", 2, 6, "Gagne ×{a} multi à chaque fin de manche, s'autodétruit après 8 manches", {
    p: { a: 0.5 }, food: true, init: (run, j) => { j.r = 8; },
    endRound: (run, j) => { E.grow(run, j, P(j, "a"), "v", 1); j.r = (j.r ?? 8) - 1; if (j.r <= 0) E.kill(run, j, { force: true }); return 0; },
    main: (x, j) => x.xMult(xm(j)), value: (j) => `${xv(j)} · ${j.r ?? 8} manches`
  });
  J("cr_compound_interest", "Intérêts composés", "📈", 3, 12, "Gagne {a} % de ton argent en fin de manche, +3 % à chaque paiement", {
    p: { a: 12 }, endRound: (run, j) => { const pct = j.v ?? P(j, "a"); const n = Math.floor(Math.max(0, run.money) * pct / 100); j.v = pct + 3; return n; }, value: (j) => `${E.fmt(j.v ?? 12)} %`
  });
  J("cr_big_cube", "Gros cube", "⬛", 1, 10, "×{a} jetons", { p: { a: 6 }, main: (x, j) => x.xChips(P(j, "a")) });
  J("cr_eternalflame", "Flamme éternelle", "🔥", 3, 10, "Gagne ×{a} multi pour chaque carte vendue au moins 3 €$", {
    p: { a: 0.1 }, sold: (run, s, j, n) => { if (n >= 3) E.grow(run, j, P(j, "a"), "v", 1); }, consSold: (run, c, j, n) => { if (n >= 3) E.grow(run, j, P(j, "a"), "v", 1); },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_nice", "Nice", "😎", 3, 10, "+{a} jetons si la main jouée contient un 6 et un 9", { p: { a: 420 }, main: (x, j) => { const rs = x.played.map((c) => rank(x, c)); if (rs.includes(6) && rs.includes(9)) x.addChips(P(j, "a")); } });
  J("cr_seal_the_deal", "Affaire scellée", "🔏", 2, 6, "Ajoute un sceau au hasard à chaque carte comptée lors de la dernière main de la manche", {
    after: (x) => { if (x.last) for (const c of x.scoring) c.sl = E.pick(x.run, Object.keys(E.SEALS)); }
  });
  J("cr_chad", "Chad", "💪", 3, 10, "Redéclenche l'implant le plus à gauche {a} fois de plus", { p: { a: 2 }, jRetrig: (run, t, k, j) => (t === 0 ? P(j, "a") : 0) });
  J("cr_jimball", "Jimboule", "🎱", 3, 9, "Gagne ×{a} multi par main consécutive de ta main la plus jouée (remis à zéro sinon)", {
    p: { a: 0.15 }, before: (x, j) => { if (x.type === E.mostPlayed(x.run)) E.grow(x.run, j, P(j, "a"), "v", 1); else j.v = 1; },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_sus", "SUS", "📮", 3, 7, "Fin de manche : copie une carte gardée en main au hasard et détruit les autres (Roi de cœur prioritaire)", {
    endRound: (run) => {
      const held = run.hand.map((id) => E.cardById(run, id)).filter(Boolean);
      if (!held.length) return 0;
      const kh = held.find((c) => c.r === 13 && c.s === 1);
      const keep = kh || E.pick(run, held);
      E.destroyCards(run, held.filter((c) => c !== keep).map((c) => c.id));
      E.addCard(run, keep);
      return 0;
    }
  });
  J("cr_fspinner", "Hand spinner", "꩜", 1, 5, "Gagne +{a} jetons si la main jouée n'est pas ta main la plus jouée", {
    p: { a: 6 }, before: (x, j) => { if (x.type !== E.mostPlayed(x.run)) E.grow(x.run, j, P(j, "a")); }, main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("cr_waluigi", "Waluigi", "Γ", 4, 20, "Tous les implants donnent ×{a} multi", { p: { a: 2.5 }, main: (x, j) => x.xMult(P(j, "a")), other: (x, t, j) => x.xMult(P(j, "a")) });
  J("cr_wario", "Wario", "W", 4, 20, "Tous les implants donnent +{a} €$ quand ils se déclenchent", { p: { a: 3 }, main: (x, j) => x.addMoney(P(j, "a")), other: (x, t, j) => x.addMoney(P(j, "a")) });
  J("cr_krusty", "Krusty le clown", "🤡", 2, 7, "Gagne ×{a} multi pour chaque carte comptée", {
    p: { a: 0.02 }, card: (x, c, j) => E.grow(x.run, j, P(j, "a"), "v", 1), main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_blurred", "Implant flou", "◌", 1, 4, "+1 main quand une manche commence", { blind: (run) => { run.hands += 1; } });
  J("cr_gardenfork", "Jardin aux sentiers qui bifurquent", "🌿", 3, 7, "+{a} €$ si la main jouée contient un As et un 7", { p: { a: 7 }, main: (x, j) => { const rs = x.played.map((c) => rank(x, c)); if (rs.includes(14) && rs.includes(7)) x.addMoney(P(j, "a")); } });
  J("cr_lightupthenight", "Light Up the Night", "🌃", 3, 9, "Chaque 7 ou 2 compté donne ×{a} multi", { p: { a: 1.5 }, card: (x, c, j) => { if ([7, 2].includes(rank(x, c))) x.xMult(P(j, "a")); } });
  J("cr_nosound", "No Sound, No Memory", "🔇", 3, 8, "Redéclenche chaque 7 joué {a} fois de plus", { p: { a: 3 }, retrig: (x, c, j) => (rank(x, c) === 7 ? P(j, "a") : 0) });
  J("cr_antennas", "…Like Antennas to Heaven", "📡", 3, 9, "Gagne ×{a} jetons pour chaque 7 ou 4 compté", {
    p: { a: 0.1 }, card: (x, c, j) => { if ([7, 4].includes(rank(x, c))) E.grow(x.run, j, P(j, "a"), "v", 1); }, main: (x, j) => x.xChips(xm(j)), value: (j) => `×${E.fmt(xm(j))} jetons`
  });
  J("cr_hunger", "Consomme-able", "🍴", 2, 6, "+{a} €$ à chaque consommable utilisé", { p: { a: 3 }, used: (run, def, j) => { run.money += P(j, "a"); } });
  J("cr_weegaming", "2D", "②", 1, 5, "Redéclenche chaque 2 joué {a} fois de plus", { p: { a: 2 }, retrig: (x, c, j) => (rank(x, c) === 2 ? P(j, "a") : 0) });
  J("cr_redbloon", "Bloon rouge", "🎈", 1, 4, "Gagne {a} €$ dans 2 manches, puis éclate", {
    p: { a: 20 }, init: (run, j) => { j.r = 2; },
    endRound: (run, j) => { j.r = (j.r ?? 2) - 1; if (j.r <= 0) { E.kill(run, j, { force: true }); return P(j, "a"); } return 0; }, value: (j) => `${j.r ?? 2} manches`
  });
  J("cr_apjoker", "Implant AP", "🎯", 2, 7, "×{a} multi contre les boss", { p: { a: 4 }, main: (x, j) => { if (x.run.blind === 2) x.xMult(P(j, "a")); } });
  J("cr_maze", "Labyrinthe", "▦", 1, 4, "Chaque main compte comme la première main de la manche");
  J("cr_panopticon", "Panoptique", "◎", 1, 4, "Chaque main compte comme la dernière main de la manche");
  J("cr_magnet", "Magnet de frigo", "🧲", 1, 6, "+{a} €$ en fin de manche, ×5 si tu as 4 implants ou moins", { p: { a: 2 }, endRound: (run, j) => P(j, "a") * (run.jokers.length <= 4 ? 5 : 1) });
  const dagger = (run, j, side) => { const t = side < 0 ? left(run, j) : right(run, j); if (!t || t.st?.e) return 0; const n = E.sellPrice(t); E.kill(run, t); return n; };
  J("cr_unjust_dagger", "Dague injuste", "🗡", 2, 8, "Début de manche : détruit l'implant à sa gauche et gagne ×multi = 1/5 de sa valeur de revente", {
    blind: (run, j) => { const n = dagger(run, j, -1); if (n) E.grow(run, j, n / 5, "v", 1); }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_monkey_dagger", "Dague du singe", "🐒", 2, 7, "Début de manche : détruit l'implant à sa gauche et gagne 10× sa valeur de revente en jetons", {
    blind: (run, j) => { const n = dagger(run, j, -1); if (n) E.grow(run, j, n * 10); }, main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("cr_pirate_dagger", "Dague pirate", "🏴‍☠️", 2, 8, "Début de manche : détruit l'implant à sa droite et gagne ×jetons = 1/4 de sa valeur de revente", {
    blind: (run, j) => { const n = dagger(run, j, 1); if (n) E.grow(run, j, n / 4, "v", 1); }, main: (x, j) => x.xChips(xm(j)), value: (j) => `×${E.fmt(xm(j))} jetons`
  });
  J("cr_mondrian", "Mondrian", "▥", 2, 7, "Gagne ×{a} multi si aucune défausse n'a été utilisée pendant la manche", {
    p: { a: 0.25 }, endRound: (run, j) => { if (!run.discardsUsed) E.grow(run, j, P(j, "a"), "v", 1); return 0; }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_sapling", "Arbuste", "🌱", 2, 6, "Après 18 cartes améliorées comptées, vends-le pour créer un implant épique", {
    after: (x, j) => { j.v = (j.v || 0) + x.scoring.filter((c) => c.e).length; },
    sell: (run, j) => { if ((j.v || 0) >= 18) createRandom(run, 5, { force: true }); }, value: (j) => `${Math.min(18, j.v || 0)} / 18`
  });
  J("cr_spaceglobe", "Globe céleste", "🌐", 3, 9, "Gagne ×{a} jetons si la main jouée est la main ciblée (elle change ensuite)", {
    p: { a: 0.2 }, init: (run, j) => { j.h = "high"; },
    before: (x, j) => { if (x.type === (j.h || "high")) { E.grow(x.run, j, P(j, "a"), "v", 1); j.h = E.pick(x.run, ["high", "pair", "two", "three", "straight", "flush", "full", "four"].filter((h) => h !== j.h)); } },
    main: (x, j) => x.xChips(xm(j)), value: (j) => `Cible : ${HN(j.h || "high")} · ×${E.fmt(xm(j))} jetons`
  });
  J("cr_happy", ":D", "😀", 1, 2, "Crée un implant au hasard en fin de manche · le vendre en crée un aussi", {
    endRound: (run) => { createRandom(run, E.rollRarity(run)); return 0; }, sell: (run) => { createRandom(run, E.rollRarity(run)); }
  });
  J("cr_meteor", "Pluie de météores", "☄", 1, 4, "Les autres cartes et implants Brillants donnent +{a} jetons", {
    p: { a: 75 }, card: (x, c, j) => { if (c.ed === "foil") x.addChips(P(j, "a")); }, other: (x, t, j) => { if (t.ed === "foil") x.addChips(P(j, "a")); }
  });
  J("cr_exoplanet", "Exoplanète", "🪐", 1, 5, "Les autres cartes et implants Holographiques donnent +{a} multi", {
    p: { a: 15 }, card: (x, c, j) => { if (c.ed === "holo") x.addMult(P(j, "a")); }, other: (x, t, j) => { if (t.ed === "holo") x.addMult(P(j, "a")); }
  });
  J("cr_stardust", "Poussière d'étoile", "✨", 1, 6, "Les autres cartes et implants Polychromes donnent ×{a} multi", {
    p: { a: 2 }, card: (x, c, j) => { if (c.ed === "poly") x.xMult(P(j, "a")); }, other: (x, t, j) => { if (t.ed === "poly") x.xMult(P(j, "a")); }
  });
  // RNJoker : capacité tirée au hasard à chaque nouvelle mise.
  const rnRoll = (run, j) => {
    const t = E.rint(run, 0, 5);
    j.rn = { t, h: E.pick(run, ["pair", "two", "three", "straight", "flush", "full"]), s: E.rint(run, 0, 3),
      n: [E.rint(run, 8, 25), E.rint(run, 40, 150), 2 + E.rint(run, 0, 4) / 2, E.rint(run, 3, 8), E.rint(run, 3, 8), 1.2 + E.rint(run, 0, 8) / 10][t] };
  };
  const rnText = (rn) => !rn ? "?" : [`+${rn.n} multi`, `+${rn.n} jetons`, `×${E.fmt(rn.n)} multi si la main contient : ${HN(rn.h)}`, `+${rn.n} €$ en fin de manche`, `Chaque ${SUITSYM[rn.s]} compté : +${rn.n} multi`, `×${E.fmt(rn.n)} multi`][rn.t];
  J("cr_rnjoker", "RNJoker", "🎲", 2, 6, "Capacité tirée au hasard à chaque nouvelle mise", {
    init: rnRoll, anteUp: rnRoll, value: (j) => rnText(j.rn),
    main: (x, j) => { const rn = j.rn; if (!rn) return; const m = j.m || 1; if (rn.t === 0) x.addMult(rn.n * m); if (rn.t === 1) x.addChips(rn.n * m); if (rn.t === 2 && x.has[rn.h]) x.xMult(rn.n * m); if (rn.t === 5) x.xMult(rn.n * m); },
    card: (x, c, j) => { if (j.rn?.t === 4 && E.suitIs(c, j.rn.s)) x.addMult(j.rn.n * (j.m || 1)); },
    endRound: (run, j) => (j.rn?.t === 3 ? j.rn.n * (j.m || 1) : 0)
  });

  // La grande famille « si la main contient … » (×multi, +multi, +jetons) — avec les mains secrètes de Cryptid.
  const hasHand = (x, h) => (h === "none" ? x.type === "none" : !!x.has[h]);
  const famX = (id, name, icon, h, a, price = 8) => J(id, name, icon, 3, price, `×{a} multi si la main contient : ${HN(h)}`, { p: { a }, main: (x, j) => { if (hasHand(x, h)) x.xMult(P(j, "a")); }, none: h === "none" });
  const famM = (id, name, icon, h, a) => J(id, name, icon, 1, 4, `+{a} multi si la main contient : ${HN(h)}`, { p: { a }, tm: true, main: (x, j) => { if (hasHand(x, h)) x.addMult(P(j, "a")); }, none: h === "none" });
  const famC = (id, name, icon, h, a) => J(id, name, icon, 1, 4, `+{a} jetons si la main contient : ${HN(h)}`, { p: { a }, tm: true, main: (x, j) => { if (hasHand(x, h)) x.addChips(P(j, "a")); }, none: h === "none" });
  famX("cr_filler", "Le Remplissage", "❶", "high", 1.00000000000003);
  famX("cr_duos", "Les Duos", "❷", "two", 2.5);
  famX("cr_home", "La Maison", "❸", "full", 3.5);
  famX("cr_nuts", "Les Noix", "❹", "sflush", 5);
  famX("cr_quintet", "Le Quintette", "❺", "five", 5);
  famX("cr_unity", "L'Unité", "❻", "flushhouse", 9);
  famX("cr_swarm", "L'Essaim", "❼", "flushfive", 9);
  famX("cr_stronghold", "La Forteresse", "❽", "bulwark", 5);
  famX("cr_wtf", "Le WTF", "❾", "cluster", 10);
  famX("cr_clash", "Le Clash", "❿", "ultpair", 12);
  famX("cr_the", "Le", "∅", "none", 2);
  J("cr_annihalation", "La destruction pure et dure de tout ce qui a rendu Balatro sacré", "☢", 3, 8, "^{a} multi si la main contient : Le Deck entier", { p: { a: 5.2 }, main: (x, j) => { if (x.has.wholedeck) x.eMult(P(j, "a")); } });
  famM("cr_giggly", "Implant absurde", "☺", "high", 4);
  famM("cr_nutty", "Implant foldingue", "☻", "four", 19);
  famM("cr_manic", "Implant maniaque", "☹", "sflush", 22);
  famM("cr_silly", "Implant farfelu", "ツ", "full", 16);
  famM("cr_delirious", "Implant délirant", "ꙮ", "five", 22);
  famM("cr_wacky", "Implant loufoque", "⍤", "flushhouse", 30);
  famM("cr_kooky", "Implant cinglé", "⍥", "flushfive", 30);
  famM("cr_bonkers", "Implant dingue", "⎊", "bulwark", 20);
  famM("cr_fuckedup", "Implant détraqué", "⍨", "cluster", 37);
  famM("cr_foolhardy", "Implant imprudent", "⍩", "ultpair", 42);
  famM("cr_undefined", "Implant indéfini", "⍰", "none", 5);
  J("cr_words_cant_even", "Un implant que les mots ne peuvent décrire", "…", 1, 4, "×{a} multi si la main contient : Le Deck entier", { p: { a: 52000000 }, tm: true, main: (x, j) => { if (x.has.wholedeck) x.xMult(P(j, "a")); } });
  famC("cr_dubious", "Implant douteux", "⁇", "high", 20);
  famC("cr_shrewd", "Implant astucieux", "⁈", "four", 150);
  famC("cr_tricksy", "Implant espiègle", "⁉", "sflush", 170);
  famC("cr_foxy", "Implant narquois", "🦊", "full", 130);
  famC("cr_savvy", "Implant avisé", "🧐", "five", 170);
  famC("cr_subtle", "Implant subtil", "◔", "flushhouse", 240);
  famC("cr_discreet", "Implant discret", "◕", "flushfive", 240);
  famC("cr_adroit", "Implant adroit", "◒", "bulwark", 170);
  famC("cr_penetrating", "Implant perçant", "◓", "cluster", 270);
  famC("cr_treacherous", "Implant traître", "◑", "ultpair", 300);
  famC("cr_nebulous", "Implant nébuleux", "◌", "none", 30);
  J("cr_many_lost_minds", "Nombreux sont ceux que cet implant a rendus fous", "🌀", 1, 4, "+{a} jetons si la main contient : Le Deck entier", { p: { a: 8.0658175e67 }, tm: true, main: (x, j) => { if (x.has.wholedeck) x.addChips(P(j, "a")); } });

  J("cr_coin", "Crypto-monnaie", "🪙", 1, 5, "Gagne entre 1 et 10 €$ pour chaque implant vendu", { sold: (run, s, j) => { run.money += Math.round(E.rint(run, 1, 10) * (j.m || 1)); } });
  J("cr_wheelhope", "Roue de l'espoir", "☸", 2, 5, "Gagne ×{a} multi à chaque échec de La Roue de Fortune", { p: { a: 0.5 }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j) });
  J("cr_oldblueprint", "Vieux plan", "📘", 1, 6, "Copie l'implant à sa droite · 1 chance sur 4 d'être détruit en fin de manche", {
    copy: (run, k) => k + 1, endRound: (run, j) => { if (E.chance(run, 1, 4)) E.kill(run, j, { force: true }); return 0; }
  });
  J("cr_night", "Nuit", "🌙", 3, 8, "^{a} multi sur la dernière main de la manche, puis s'autodétruit", {
    p: { a: 3 }, main: (x, j) => { if (x.last) x.eMult(P(j, "a")); }, after: (x, j) => { if (x.last) kill(x, j); }
  });
  J("cr_busdriver", "Chauffeur de bus", "🚍", 2, 7, "3 chances sur 4 : +{a} multi · 1 chance sur 4 : -{a} multi", { p: { a: 50 }, main: (x, j) => x.addMult(E.chance(x.run, 3, 4) ? P(j, "a") : -P(j, "a")) });
  J("cr_translucent", "Implant translucide", "◻", 1, 5, "Le vendre crée une copie Banane et Périssable d'un implant au hasard", {
    sell: (run) => { if (!run.jokers.length) return; const t = E.pick(run, run.jokers); const c = structuredClone(t); delete c.st; if (c.ed === "neg") delete c.ed; c.st = { b: 1, p: 1 }; c.pr = 5; run.jokers.push(c); }
  });
  J("cr_morse", "Code morse", "·−", 1, 5, "+2 €$ en fin de manche · +1 €$ de gain chaque fois que tu vends un implant avec une édition", {
    init: (run, j) => { j.v = 2; }, sold: (run, s, j) => { if (s.ed) j.v = (j.v ?? 2) + 1; }, endRound: (run, j) => (j.v ?? 2) * (j.m || 1), value: (j) => `${j.v ?? 2} €$`
  });
  J("cr_membershipcard", "Carte de membre", "🎫", 4, 20, "×{a} multi par membre du crew (2 077 membres)", { p: { a: 0.1 }, main: (x, j) => x.xMult(1 + P(j, "a") * 2077), value: (j) => `×${E.fmt(1 + E.p(j, "a") * 2077)} multi` });
  J("cr_kscope", "Kaléidoscope", "🔮", 3, 7, "Rend Polychrome un implant au hasard quand un boss est vaincu", {
    bossBeaten: (run) => { const pool = run.jokers.filter((o) => !o.ed); if (pool.length) E.pick(run, pool).ed = "poly"; }
  });
  J("cr_cryptidmoment", "Chaîne de M", "⛓", 1, 4, "Le vendre ajoute +{a} €$ à la valeur de revente de tous les implants", { p: { a: 1 }, sell: (run, j) => { for (const o of run.jokers) o.sv = (o.sv || 0) + P(j, "a"); } });
  J("cr_flip_side", "De l'autre côté", "⇋", 2, 7, "Redéclenche tous les implants qui ont une édition", { jRetrig: (run, t) => (run.jokers[t]?.ed ? 1 : 0) });
  J("cr_oldinvisible", "Implant invisible nostalgique", "👁", 4, 20, "Duplique un implant au hasard tous les 4 implants vendus", {
    sold: (run, s, j) => {
      j.v = (j.v || 0) + 1;
      if (j.v >= 4) { j.v = 0; const pool = run.jokers.filter((o) => o.id !== "cr_oldinvisible"); if (pool.length) { const c = structuredClone(E.pick(run, pool)); if (c.ed === "neg") delete c.ed; run.jokers.push(c); } }
    }, value: (j) => `${j.v || 0} / 4`
  });
  J("cr_fractal", "Doigts fractals", "✋", 3, 8, "+{a} cartes sélectionnables (pour jouer ou défausser)", { p: { a: 2 }, sel: (j) => P(j, "a") });
  J("cr_universe", "L'Univers", "🌌", 3, 10, "Les autres cartes et implants Astraux donnent ^{a} multi", {
    p: { a: 1.2 }, card: (x, c, j) => { if (c.ed === "astral") x.eMult(P(j, "a")); }, other: (x, t, j) => { if (t.ed === "astral") x.eMult(P(j, "a")); }
  });
  J("cr_astral_bottle", "Astres en bouteille", "🍾", 2, 7, "Le vendre rend Astral et Périssable un implant au hasard", {
    sell: (run) => { const pool = run.jokers.filter((o) => !o.ed); if (pool.length) { const o = E.pick(run, pool); o.ed = "astral"; o.st = { ...(o.st || {}), p: 1 }; o.pr = 5; } }
  });
  J("cr_kittyprinter", "Chat-primante", "🐱", 2, 6, "×{a} multi · les badges des manches passées deviennent des Badges Chat", { p: { a: 2 }, main: (x, j) => x.xMult(P(j, "a")) });
  J("cr_kidnap", "Kidnapping", "🚐", 1, 6, "+{a} €$ en fin de manche par implant « type » (+multi/+jetons si la main contient…) différent vendu", {
    p: { a: 4 }, endRound: (run, j) => P(j, "a") * new Set(run.soldLog.filter((id) => E.d({ id })?.tm)).size
  });
  J("cr_exposed", "Exposé", "🔦", 3, 8, "Redéclenche {a} fois les cartes non-figures comptées · les figures sont désactivées", {
    p: { a: 2 }, retrig: (x, c, j) => (!face(x, c) ? P(j, "a") : 0), debuff: (run, c) => E.isFace(c, run)
  });
  J("cr_mask", "Masque", "🎭", 3, 8, "Redéclenche {a} fois les figures comptées · les autres cartes sont désactivées", {
    p: { a: 3 }, retrig: (x, c, j) => (face(x, c) ? P(j, "a") : 0), debuff: (run, c) => !E.isFace(c, run)
  });
  J("cr_tropical_smoothie", "Smoothie tropical", "🥭", 3, 7, "Le vendre multiplie les valeurs de tes implants par {a}", { p: { a: 1.5 }, food: true, sell: (run, j) => { for (const o of run.jokers) E.mulValues(o, P(j, "a")); } });
  J("cr_pumpkin", "Citrouille", "🎃", 3, 7, "Empêche la défaite si tu as marqué au moins 50 % de l'objectif · devient une Citrouille sculptée", {
    onDestroy: (run) => { create(run, "cr_carved_pumpkin", { force: true }); }
  });
  J("cr_carved_pumpkin", "Citrouille sculptée", "🎃", 3, 7, "Les 5 prochains boss sont désactivés", {
    hidden: true, init: (run) => { run.carved = (run.carved || 0) + 5; },
    endRound: (run, j) => { if ((run.carved || 0) <= 0) E.kill(run, j, { force: true }); return 0; }, value: (j, run) => `${run?.carved || 0} boss restants`
  });
  J("cr_clicked_cookie", "Cookie cliqué", "🍪", 1, 4, "+{a} jetons, -1 jeton à chaque clic sur une carte", {
    p: { a: 200, b: 1 }, food: true, main: (x, j) => x.addChips(j.v ?? P(j, "a")), value: (j) => `+${E.fmt(j.v ?? 200)} jetons`
  });
  J("cr_necromancer", "Nécromancien", "🧟", 2, 7, "Quand un implant est vendu plus de 0 €$, ramène un implant vendu cette partie (revente 0 €$)", {
    sold: (run, s, j, n) => { if (n <= 0) return; const pool = run.soldLog.filter((id) => id !== "cr_necromancer"); if (!pool.length) return; const o = create(run, E.pick(run, pool)); if (o) o.sv0 = 0; }
  });
  J("cr_oil_lamp", "Lampe à huile", "🪔", 3, 8, "En fin de manche, multiplie les valeurs de l'implant à sa droite par {a}", { p: { a: 1.2 }, endRound: (run, j) => { const r = right(run, j); if (r) E.mulValues(r, P(j, "a")); return 0; } });
  J("cr_tax_fraud", "Évasion fiscale", "💼", 3, 8, "+{a} €$ en fin de manche par implant en Location", { p: { a: 6 }, endRound: (run, j) => P(j, "a") * count(run, (o) => o.st?.r) });
  J("cr_pity_prize", "Lot de consolation", "🎁", 1, 4, "Passer un paquet booster donne un badge au hasard", { packSkipped: (run) => { E.applyTag(run, E.rollTag(run)); } });
  J("cr_digital", "Hallucinations numériques", "🌈", 2, 7, "À l'ouverture d'un paquet : 1 chance sur 2 de créer une carte Négative de ce type", {
    packOpened: (run, p) => {
      if (!E.chance(run, 1, 2)) return;
      const kind = { hack: "hack", celeste: "patch", spectre: "spectre", code: "code" }[p.kind];
      if (kind) E.addCons(run, E.randomCons(run, kind), { neg: true });
      else if (p.kind === "fixer") createRandom(run, E.rollRarity(run), { ed: "neg" });
      else E.addCard(run, { r: E.rint(run, 2, 14), s: E.rint(run, 0, 3), e: E.pick(run, Object.keys(E.ENH)) });
    }
  });
  J("cr_arsonist", "Pyromane", "🔥", 3, 7, "Si la main contient un full, détruit toutes les cartes jouées après le score", { after: (x) => { if (x.has.full) for (const c of x.played) x.destroy.add(c.id); } });
  J("cr_zooble", "Zooble", "🧸", 2, 6, "Sans quinte dans la main : gagne +{a} multi par rang différent compté", {
    p: { a: 1 }, before: (x, j) => { if (!x.has.straight) { const n = new Set(x.scoring.map((c) => rank(x, c)).filter(Boolean)).size; if (n) E.grow(x.run, j, P(j, "a") * n); } },
    main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} multi`
  });
  J("cr_lebaron", "LeBaron James", "🏀", 3, 9, "Chaque Roi compté : +{a} carte en main pour la manche", { p: { a: 1 }, card: (x, c, j) => { if (rank(x, c) === 13) x.run.roundHand = (x.run.roundHand || 0) + P(j, "a"); } });
  J("cr_huntingseason", "Saison de chasse", "🦌", 2, 6, "Si tu joues exactement 3 cartes, la carte du milieu est détruite après le score", { after: (x) => { if (x.played.length === 3) x.destroy.add(x.played[1].id); } });
  J("cr_cat_owl", "Chat-hibou", "🦉", 3, 7, "Les cartes Chance comptent aussi comme Écho, et inversement");
  J("cr_eyeofhagane", "Œil d'Hagane", "👁", 2, 6, "Toutes les figures comptées deviennent des cartes en Acier", { after: (x) => { for (const c of x.scoring) if (face(x, c)) c.e = "acier"; } });
  J("cr_familiar_currency", "Monnaie familière", "💱", 3, 8, "Fin de manche : paie 10 €$ pour créer un implant M (s'il reste de la place)", {
    endRound: (run) => { if (run.money >= 10 && E.roomJ(run) && createFilter(run, (d) => d.m)) return -10; return 0; }
  });
  J("cr_highfive", "Tape-m'en cinq", "🖐", 3, 9, "Si le plus haut rang compté est un 5, toutes les cartes comptées deviennent des 5 (l'As compte comme 1)", {
    after: (x) => { const rs = x.scoring.filter((c) => !E.isStone(c)).map((c) => (rank(x, c) === 14 ? 1 : rank(x, c))); if (rs.length && Math.max(...rs) === 5) for (const c of x.scoring) if (!E.isStone(c)) c.r = 5; }
  });
  J("cr_sock_and_sock", "Chaussettes de cirque", "🧦", 2, 6, "Redéclenche {a} fois les cartes Polymorphes jouées", { p: { a: 1 }, retrig: (x, c, j) => (E.isWild(c) ? P(j, "a") : 0) });
  J("cr_brokenhome", "Maison brisée", "🏚", 3, 9, "×{a} multi · 1 chance sur 4 d'être détruit en fin de manche", {
    p: { a: 11.4 }, main: (x, j) => x.xMult(P(j, "a")), endRound: (run, j) => { if (E.chance(run, 1, 4)) E.kill(run, j, { force: true }); return 0; }
  });
  J("cr_yarnball", "Pelote de laine", "🧶", 3, 8, "Ajoute le niveau de ton Badge Chat à toutes les probabilités", { value: (j, run) => `Badge Chat niveau ${run?.cat || 0}` });
  J("cr_pizza", "Pizza", "🍕", 3, 8, "Après 3 manches, vends-la pour créer {a} parts de pizza", {
    p: { a: 6 }, food: true, init: (run, j) => { j.r = 3; },
    endRound: (run, j) => { j.r = Math.max(0, (j.r ?? 3) - 1); return 0; },
    sell: (run, j) => { if ((j.r ?? 3) <= 0) for (let i = 0; i < Math.min(100, P(j, "a")); i++) if (!create(run, "cr_pizza_slice")) break; },
    value: (j) => ((j.r ?? 3) > 0 ? `${j.r ?? 3} manches` : "Prête !")
  });
  J("cr_pizza_slice", "Part de pizza", "🍕", 3, 3, "Gagne ×{a} multi quand une part de pizza est vendue", {
    p: { a: 0.5 }, food: true, hidden: true, sold: (run, s, j) => { if (s.id === "cr_pizza_slice") E.grow(run, j, P(j, "a"), "v", 1); },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_paved", "Implant pavé", "🧱", 1, 5, "Les cartes Pierre peuvent combler 1 trou dans les quintes et les couleurs");
  J("cr_fading_joker", "Implant délavé", "🌫", 2, 7, "Gagne ×{a} multi chaque fois qu'un implant Périssable s'éteint", { p: { a: 1 }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j) });
  J("cr_poor_joker", "Implant fauché", "🥫", 2, 6, "Gagne +{a} multi chaque fois qu'une Location te coûte de l'argent", { p: { a: 4 }, main: (x, j) => { if (j.v) x.addMult(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} multi` });
  J("cr_broken_sync", "Catalyseur synchro cassé", "⚖", 3, 8, "Échange {a} % des jetons avec {a} % du multi", {
    p: { a: 10 }, main: (x, j) => { const f = P(j, "a") / 100; const dc = x.chips * f; const dm = x.mult * f; x.chips = x.chips - dc + dm; x.mult = x.mult - dm + dc; x.info("Échange !"); }
  });
  J("cr_thalia", "Thalie et Melpomène", "🎭", 4, 20, "×{a} multi par paire unique de raretés d'implants possédées", {
    p: { a: 1 }, main: (x, j) => { const n = new Set(x.run.jokers.map((o) => E.d(o).rarity)).size; const pairs = n * (n - 1) / 2; x.xMult(Math.max(1, pairs * P(j, "a"))); }
  });
  J("cr_keychange", "Changement de tonalité", "🎼", 2, 5, "Gagne ×{a} multi si ce type de main n'a pas encore été joué dans la manche (remis à zéro en fin de manche)", {
    p: { a: 0.25 }, before: (x, j) => { if (!x.run.roundTypes.includes(x.type)) E.grow(x.run, j, P(j, "a"), "v", 1); },
    endRound: (run, j) => { j.v = 1; return 0; }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_emergencychips", "Jetons d'urgence", "🆘", 1, 3, "Le vendre pendant une manche ajoute aussitôt {a} % de l'objectif à ton score", {
    p: { a: 20 }, sell: (run, j) => { if (run.phase === "play") run.score += Math.floor(run.target * P(j, "a") / 100); }
  });

  /* =================================================================
     Cryptid — épiques
  ================================================================= */

  J("cr_supercell", "Supercellule", "🌩", 5, 15, "+{a} jetons, +{a} multi, ×{b} jetons, ×{b} multi · +{c} €$ en fin de manche", {
    p: { a: 15, b: 2, c: 3 }, main: (x, j) => { x.addChips(P(j, "a")); x.addMult(P(j, "a")); x.xChips(P(j, "b")); x.xMult(P(j, "b")); }, endRound: (run, j) => P(j, "c")
  });
  J("cr_membershipcardtwo", "Vieille carte de membre", "🎟", 5, 17, "+{a} jeton par membre du crew (2 077 membres)", { p: { a: 1 }, main: (x, j) => x.addChips(P(j, "a") * 2077) });
  J("cr_googol_play", "Carte Googol Play", "🔢", 5, 10, "1 chance sur 8 : ×{a} multi", { p: { a: 1e100 }, main: (x, j) => { if (E.chance(x.run, 1, 8)) x.xMult(P(j, "a")); } });
  J("cr_sync_catalyst", "Catalyseur synchro", "⚖", 5, 12, "Équilibre les jetons et le multi", { main: (x) => { const m = (x.chips + x.mult) / 2; x.chips = m; x.mult = m; x.info("Équilibre !"); } });
  J("cr_negative", "Implant négatif", "⊖", 5, 10, "+{a} emplacements d'implant", { p: { a: 4 }, slots: (j) => P(j, "a") });
  J("cr_canvas", "Canevas", "🖼", 5, 12, "Redéclenche les implants à sa gauche une fois par implant non commun à sa droite", {
    jRetrig: (run, t, k) => (t < k ? run.jokers.slice(k + 1).filter((o) => E.d(o).rarity !== 1).length : 0)
  });
  J("cr_error", "ERREUR", "⚠", 5, 1, "?̷?̵? Au bout de quelques manches, le vendre duplique tous tes autres implants", {
    init: (run, j) => { j.c = E.rint(run, 1, 10); },
    endRound: (run, j) => { if (!j.on) { j.c = (j.c ?? 5) - 1; if (j.c <= 0) j.on = true; } return 0; },
    sell: (run, j) => { if (!j.on) return; for (const o of [...run.jokers]) { const c = structuredClone(o); if (c.ed === "neg") delete c.ed; run.jokers.push(c); } },
    value: (j) => (j.on ? "PRÊT. VENDS-MOI." : "∑̷r̵r̶.̸.̷")
  });
  J("cr_m", "m", "m", 5, 13, "Gagne ×{a} multi quand un Duo est vendu", { p: { a: 13 }, m: true, sold: (run, s, j) => { if (s.id === "duo") E.grow(run, j, P(j, "a"), "v", 1); }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j) });
  J("cr_M", "M", "M", 5, 13, "Crée un Duo Négatif au début de chaque manche", { m: true, blind: (run) => { create(run, "duo", { ed: "neg" }); } });
  J("cr_boredom", "Ennui", "😑", 5, 14, "1 chance sur 2 de redéclencher chaque implant et chaque carte jouée (pas les autres Ennui)", {
    retrig: (x) => (E.chance(x.run, 1, 2) ? 1 : 0), jRetrig: (run, t) => (run.jokers[t]?.id !== "cr_boredom" && E.chance(run, 1, 2) ? 1 : 0)
  });
  J("cr_number_blocks", "Blocs de chiffres", "🔢", 5, 14, "Gagne le gain en fin de manche, puis +1 €$ de gain par carte du rang ciblé gardée en main (le rang change)", {
    init: (run, j) => { j.r = E.rint(run, 2, 14); j.v = 1; },
    endRound: (run, j) => { const n = j.v ?? 1; j.v = n + run.hand.filter((id) => E.cardById(run, id)?.r === j.r).length; j.r = E.rint(run, 2, 14); return n * (j.m || 1); },
    value: (j) => `${j.v ?? 1} €$ · rang : ${E.rankName(j.r ?? 2)}`
  });
  J("cr_doublescale", "Double échelle", "📐", 5, 18, "Chaque fois qu'un implant grandit, son taux de croissance augmente (+1, +3, +6, +10…)");
  J("cr_oldcandy", "Bonbon d'antan", "🍬", 5, 9, "Le vendre donne +{a} cartes en main définitivement", { p: { a: 3 }, food: true, sell: (run, j) => { run.handBonus = (run.handBonus || 0) + P(j, "a"); } });
  J("cr_circus", "Cirque", "🎪", 5, 16, "Les implants rares donnent ×2 multi, épiques ×3, légendaires ×4, exotiques ×20", {
    other: (x, t, j, td) => { const f = { 3: 2, 5: 3, 4: 4, 6: 20 }[td.rarity]; if (f) x.xMult(f * (j.m || 1)); }
  });
  J("cr_caramel", "Caramel", "🍮", 5, 10, "Chaque carte comptée donne ×{a} multi pendant 11 manches", {
    p: { a: 1.75 }, food: true, init: (run, j) => { j.r = 11; }, card: (x, c, j) => x.xMult(P(j, "a")),
    endRound: (run, j) => { j.r = (j.r ?? 11) - 1; if (j.r <= 0) E.kill(run, j, { force: true }); return 0; }, value: (j) => `${j.r ?? 11} manches`
  });
  const sob = (run, j) => { if (E.roomJ(run)) create(run, "v_obelisk"); };
  J("cr_sob", "Sanglot", "😭", 5, 9, "Tu ne peux pas fuir… À chaque action, remplit tes emplacements vides avec des Obélisques", {
    init: (run, j) => { j.st = { e: 1 }; },
    discard: (run, c, j) => sob(run, j), reroll: sob, bought: (run, it, j) => sob(run, j), skip: sob, used: (run, d, j) => sob(run, j),
    blind: sob, packSkipped: sob, packOpened: (run, p, j) => sob(run, j), sold: (run, s, j) => { if (s.id !== "v_obelisk") sob(run, j); }
  });
  J("cr_bonusjoker", "Implant bonus", "➕", 5, 11, "Chaque carte Néon comptée : 1 chance sur 8 de donner +1 emplacement d'implant ou de consommable (2 fois par manche)", {
    card: (x, c, j) => { if (c.e !== "neon" || (j.u || 0) >= 2 || !E.chance(x.run, 1, 8)) return; j.u = (j.u || 0) + 1; if (E.rand(x.run) < 0.5) x.run.slotBonus = (x.run.slotBonus || 0) + 1; else x.run.consBonus = (x.run.consBonus || 0) + 1; x.info("+1 emplacement !"); },
    endRound: (run, j) => { j.u = 0; return 0; }
  });
  J("cr_multjoker", "Implant multi", "✖", 5, 11, "Chaque carte Chrome comptée : 1 chance sur 3 de créer un Spectre Cryptide", { card: (x, c) => { if (c.e === "chrome" && E.chance(x.run, 1, 3)) E.addCons(x.run, "s_cryptide"); } });
  J("cr_goldjoker", "Implant en or", "🥇", 5, 13, "Gagne un % de ton argent en fin de manche · +2 % par carte en Or comptée", {
    card: (x, c, j) => { if (c.e === "or") j.v = (j.v || 0) + 2; }, endRound: (run, j) => Math.floor(Math.max(0, run.money) * (j.v || 0) / 100), value: (j) => `${j.v || 0} %`
  });
  J("cr_altgoogol", "Carte Googol Play nostalgique", "♾", 5, 10, "Le vendre crée 2 copies de l'implant le plus à gauche", {
    sell: (run) => { const t = run.jokers.find((o) => o.id !== "cr_altgoogol"); if (!t) return; for (let i = 0; i < 2; i++) { const c = structuredClone(t); if (c.ed === "neg") delete c.ed; if (!E.roomJ(run)) break; run.jokers.push(c); } }
  });
  J("cr_soccer", "Un pour tous", "⚽", 5, 20, "+1 emplacement d'implant, +1 paquet, +1 carte en main, +1 consommable, +1 objet en boutique", { slots: 1, packs: 1, handSize: 1, cons: 1, shopSlots: 1 });
  J("cr_fleshpanopticon", "Panoptique de chair", "🫀", 5, 15, "Boss ×{a} plus durs · boss vaincu : s'autodétruit et crée une Passerelle Négative", {
    p: { a: 20 }, bossBeaten: (run, j) => { E.kill(run, j, { force: true }); E.addCons(run, "s_passerelle", { neg: true }); }
  });
  J("cr_spectrogram", "Spectrogramme", "📊", 5, 15, "Redéclenche l'implant le plus à droite une fois par carte Écho comptée", {
    jRetrig: (run, t, k, j, x) => (t === run.jokers.length - 1 ? x.scoring.filter((c) => c.e === "echo").length : 0)
  });
  J("cr_jtron", "Jimbo-tron 9000", "🤖", 5, 15, "^1 multi par Puce de base possédée", { main: (x) => x.eMult(1 + count(x.run, (o) => o.id === "chip")) });
  J("cr_clockwork", "Implant horloger", "🕰", 5, 15, "Toutes les 2 mains : redéclenche l'Acier gardé · 3 mains : gagne ×0,25 multi · 5 mains : 1re carte jouée en Acier · 7 mains : l'Acier gagne +0,1", {
    before: (x, j) => {
      j.c = (j.c || 0) + 1;
      if (j.c % 3 === 0) E.grow(x.run, j, 0.25, "v", 1);
      if (j.c % 5 === 0 && x.played[0]) x.played[0].e = "acier";
      if (j.c % 7 === 0) x.run.steelBonus = (x.run.steelBonus || 0) + 0.1;
    },
    heldRetrig: (x, c, j) => (c.e === "acier" && (j.c || 0) % 2 === 0 ? 1 : 0), main: (x, j) => x.xMult(xm(j)), value: (j) => `${xv(j)} · main n° ${j.c || 0}`
  });
  J("cr_demicolon", "Demi-point-virgule", "⁏", 5, 13, "Redéclenche l'implant à sa droite", { jRetrig: (run, t, k) => (t === k + 1 ? 1 : 0) });
  J("cr_starfruit", "Carambole", "⭐", 5, 13, "^{a} multi · perd ^0,2 multi à chaque relance de la boutique", {
    p: { a: 2 }, food: true, main: (x, j) => x.eMult(j.v ?? P(j, "a")),
    reroll: (run, j) => { j.v = (j.v ?? P(j, "a")) - 0.2; if (j.v <= 1) E.kill(run, j, { force: true }); }, value: (j) => `^${E.fmt(j.v ?? 2)} multi`
  });
  J("cr_sundial", "Projet Cadran solaire", "☀", 5, 14, "Après 12 mains jouées, vends-le pendant une manche pour réduire l'objectif de 50 %", {
    after: (x, j) => { j.v = (j.v || 0) + 1; }, sell: (run, j) => { if ((j.v || 0) >= 12 && run.phase === "play") run.target = Math.floor(run.target / 2); }, value: (j) => `${Math.min(12, j.v || 0)} / 12`
  });

  /* =================================================================
     Cryptid — exotiques (seulement via le Spectre Passerelle)
  ================================================================= */

  J("cr_iterum", "Iterum", "↻", 6, 50, "Redéclenche toutes les cartes jouées {b} fois · chaque carte comptée donne ×{a} multi", { p: { a: 2, b: 1 }, retrig: (x, c, j) => Math.min(40, P(j, "b")), card: (x, c, j) => x.xMult(P(j, "a")) });
  J("cr_universum", "Universum", "🌠", 6, 50, "Les mains gagnent ×{a} jetons et ×{a} multi à chaque montée de niveau", { p: { a: 2 } });
  J("cr_exponentia", "Exponentia", "📈", 6, 50, "Gagne ^{b} multi chaque fois qu'un ×multi se déclenche", { p: { b: 0.03 }, main: (x, j) => x.eMult(xm(j)), value: (j) => `^${E.fmt(xm(j))} multi` });
  J("cr_speculo", "Speculo", "🪞", 6, 50, "En quittant la boutique : copie Négative d'un implant au hasard", {
    shopEnd: (run) => { const pool = run.jokers.filter((o) => o.id !== "cr_speculo"); if (pool.length) { const c = structuredClone(E.pick(run, pool)); c.ed = "neg"; run.jokers.push(c); } }
  });
  J("cr_redeo", "Redeo", "⏬", 6, 50, "-1 mise chaque fois que tu as dépensé assez (10 €$, puis le seuil double)", {
    spent: (run, n, j) => { j.s = (j.s || 0) + n; j.q = j.q || 10; while (j.s >= j.q && run.ante > 0) { j.s -= j.q; j.q *= 2; run.ante -= 1; } },
    value: (j) => `${j.s || 0} / ${j.q || 10} €$`
  });
  J("cr_tenebris", "Tenebris", "🌑", 6, 50, "+{a} emplacements d'implant · +{b} €$ en fin de manche", { p: { a: 25, b: 25 }, slots: (j) => P(j, "a"), endRound: (run, j) => P(j, "b") });
  J("cr_effarcire", "Effarcire", "🌊", 6, 50, "Pioche tout le deck en main au début de chaque manche", { blind: (run) => { run.effarcire = true; } });
  J("cr_crustulum", "Crustulum", "🍪", 6, 50, "Les relances sont gratuites · gagne +{a} jetons par relance", {
    p: { a: 4 }, food: true, reroll: (run, j) => E.grow(run, j, P(j, "a")), main: (x, j) => { if (j.v) x.addChips(j.v); }, value: (j) => `+${E.fmt(j.v || 0)} jetons`
  });
  J("cr_primus", "Primus", "①", 6, 50, "Gagne ^{a} multi si toutes les cartes jouées sont des As, 2, 3, 5 ou 7", {
    p: { a: 0.17 }, before: (x, j) => { if (x.played.length && x.played.every((c) => [14, 2, 3, 5, 7].includes(rank(x, c)))) E.grow(x.run, j, P(j, "a"), "v", 1.01); },
    main: (x, j) => x.eMult(j.v ?? 1.01), value: (j) => `^${E.fmt(j.v ?? 1.01)} multi`
  });
  J("cr_scalae", "Scalae", "📶", 6, 50, "Les implants qui grandissent le font comme un polynôme dont le degré monte à chaque fin de manche", {
    endRound: (run, j) => { j.v = (j.v || 1) + 1; return 0; }, value: (j) => `Degré ${j.v || 1}`
  });
  J("cr_stella_mortis", "Stella Mortis", "💫", 6, 50, "En quittant la boutique : détruit un Patch que tu possèdes et gagne ^{a} multi", {
    p: { a: 0.4 }, shopEnd: (run, j) => { const i = run.cons.findIndex((c) => c.id.startsWith("p_")); if (i >= 0) { run.cons.splice(i, 1); E.grow(run, j, P(j, "a"), "v", 1); } },
    main: (x, j) => x.eMult(xm(j)), value: (j) => `^${E.fmt(xm(j))} multi`
  });
  J("cr_circulus", "Circulus Pistoris", "π", 6, 50, "^π jetons et ^π multi s'il reste exactement 3 mains", { main: (x) => { if (x.run.hands === 3) { x.eChips(Math.PI); x.eMult(Math.PI); } } });
  J("cr_equilib", "Ace Aequilibrium", "⚖", 6, 50, "À chaque main jouée, crée les 2 implants suivants de la collection, en Négatif", {
    after: (x) => {
      const pool = E.IMPLANTS.filter((d) => d.rarity !== 6 && !d.hidden);
      for (let i = 0; i < 2; i++) { const d = pool[(x.run.eq || 0) % pool.length]; x.run.eq = (x.run.eq || 0) + 1; create(x.run, d.id, { ed: "neg" }); }
    }
  });
  J("cr_facile", "Facile", "🙂", 6, 50, "^{a} multi si les cartes jouées ont été comptées 10 fois ou moins", { p: { a: 3 }, main: (x, j) => { if ((x.cardTrig || 0) <= 10) x.eMult(P(j, "a")); } });
  J("cr_gemino", "Gemini", "♊", 6, 50, "En fin de manche, double toutes les valeurs de l'implant le plus à gauche", { endRound: (run) => { if (run.jokers[0]) E.mulValues(run.jokers[0], 2); return 0; } });
  J("cr_energia", "Energia", "🔋", 6, 50, "Quand tu obtiens un badge, en crée {a} copie(s) de plus (+1 à chaque fois)", { p: { a: 1, b: 1 }, value: (j) => `${E.fmt(j.v ?? 1)} copie(s)` });
  J("cr_verisimile", "Non Verisimile", "🎰", 6, 50, "Chaque probabilité réussie lui donne ×multi égal à ses chances (1 sur 4 → +4)", { main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j) });
  J("cr_duplicare", "Duplicare", "⧉", 6, 50, "Gagne ×{a} multi chaque fois qu'un implant ou une carte est compté", {
    p: { a: 1 }, after: (x, j) => E.grow(x.run, j, P(j, "a") * ((x.cardTrig || 0) + (x.jTrig || 0)), "v", 1), main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_rescribere", "Rescribere", "✍", 6, 50, "Quand un implant est vendu, ajoute ses effets à tous tes autres implants", {
    sold: (run, s, j) => { if (s.id === "cr_rescribere") return; for (const o of run.jokers) if (o.id !== "cr_rescribere") { o.abs = [...(o.abs || []), s.id].slice(-10); } }
  });
  J("cr_formidiulosus", "Formidiulosus", "👻", 6, 50, "Détruit les implants maudits obtenus · crée 3 bonbons Négatifs en quittant la boutique · ^{a} multi par bonbon", {
    p: { a: 0.1 }, shopEnd: (run) => { for (let i = 0; i < 3; i++) createRandom(run, 7, { ed: "neg" }); },
    main: (x, j) => x.eMult(1 + P(j, "a") * count(x.run, (o) => E.d(o).rarity === 7)), value: (j, run) => `^${E.fmt(1 + E.p(j, "a") * (run ? run.jokers.filter((o) => E.d(o).rarity === 7).length : 0))} multi`
  });
  J("cr_caeruleum", "Caeruleum", "🔷", 6, 50, "Les implants voisins qui touchent aux jetons passent à l'opérateur supérieur (+80 → ×80, ×6 → ^6)");

  /* =================================================================
     Cryptid — implants M (autour du Duo, le « Joker jovial »)
  ================================================================= */

  J("cr_jollysus", "Duo ?", "⚇", 1, 4, "Crée un Duo quand un implant est vendu (une fois par manche)", {
    m: true, sold: (run, s, j) => { if (!j.u && create(run, "duo")) j.u = true; }, endRound: (run, j) => { j.u = false; return 0; }, value: (j) => (j.u ? "Utilisé" : "Actif !")
  });
  J("cr_bubblem", "M bulle", "🫧", 1, 4, "Si la main contient un brelan : crée un Duo Brillant et éclate", { m: true, after: (x, j) => { if (x.has.three) { create(x.run, "duo", { ed: "foil" }); kill(x, j); } } });
  J("cr_foodm", "M fast-food", "🍔", 1, 5, "+{a} multi · disparaît dans 2 manches (+1 manche par Duo vendu)", {
    p: { a: 40 }, m: true, food: true, init: (run, j) => { j.r = 2; }, main: (x, j) => x.addMult(P(j, "a")),
    sold: (run, s, j) => { if (s.id === "duo") j.r = (j.r ?? 2) + 1; }, endRound: (run, j) => { j.r = (j.r ?? 2) - 1; if (j.r <= 0) E.kill(run, j, { force: true }); return 0; }, value: (j) => `${j.r ?? 2} manches`
  });
  J("cr_mstack", "Pile de M", "🥞", 3, 7, "Redéclenche toutes les cartes jouées une fois, +1 fois tous les 3 Duo vendus", {
    m: true, sold: (run, s, j) => { if (s.id === "duo") j.c = (j.c || 0) + 1; }, retrig: (x, c, j) => Math.min(40, 1 + Math.floor((j.c || 0) / 3)), value: (j) => `${1 + Math.floor((j.c || 0) / 3)} redéclenchement(s)`
  });
  J("cr_mneon", "M néon", "💡", 2, 6, "Gagne son gain en fin de manche · +1 €$ par Duo ou implant M possédé, à chaque fin de manche", {
    m: true, endRound: (run, j) => { j.v = (j.v || 0) + count(run, isM); return j.v * (j.m || 1); }, value: (j) => `${j.v || 0} €$`
  });
  J("cr_notebook", "Carnet", "📓", 3, 8, "Chaque relance : 1 chance sur 7 (sûr avec 4 Duo) de gagner +1 emplacement d'implant (une fois par manche)", {
    m: true, slots: (j) => j.v || 0,
    reroll: (run, j) => { if (j.u) return; if (jollies(run) >= 4 || E.chance(run, 1, 7)) { j.v = (j.v || 0) + 1; j.u = true; } },
    endRound: (run, j) => { j.u = false; return 0; }, value: (j) => `+${j.v || 0} emplacement(s)`
  });
  J("cr_bonk", "Bonk", "🔨", 2, 6, "Chaque implant donne +{a} jetons (+1 à chaque paire jouée) · les Duo en donnent 3×", {
    p: { a: 6 }, m: true, before: (x, j) => { if (x.type === "pair") j.v = (j.v || 0) + 1; },
    main: (x, j) => x.addChips(P(j, "a") + (j.v || 0)), other: (x, t, j) => x.addChips((P(j, "a") + (j.v || 0)) * (t.id === "duo" ? 3 : 1)),
    value: (j) => `+${E.fmt(E.p(j, "a") + (j.v || 0))} jetons par implant`
  });
  J("cr_loopy", "Bouclé", "➰", 1, 4, "Redéclenche tous les implants une fois par Duo vendu pendant la manche", {
    m: true, sold: (run, s, j) => { if (s.id === "duo") j.v = Math.min(40, (j.v || 0) + 1); }, endRound: (run, j) => { j.v = 0; return 0; },
    jRetrig: (run, t, k, j) => j.v || 0, value: (j) => `${j.v || 0} redéclenchement(s)`
  });
  J("cr_scrabble", "Lettre de Scrabble", "🔤", 2, 6, "1 chance sur 4 de créer un Duo à chaque main jouée", { m: true, before: (x) => { if (E.chance(x.run, 1, 4)) create(x.run, "duo"); } });
  J("cr_sacrifice", "Sacrifice", "🗿", 1, 4, "Quand un Spectre est utilisé : crée 1 implant peu commun et 3 Duo (une fois par manche)", {
    m: true, used: (run, def, j) => { if (def.kind !== "spectre" || j.u) return; j.u = true; createRandom(run, 2); for (let i = 0; i < 3; i++) create(run, "duo"); },
    endRound: (run, j) => { j.u = false; return 0; }
  });
  J("cr_reverse", "Carte Inversion", "🔄", 2, 6, "Si tu défausses une paire : remplit tous tes emplacements vides de Duo Holographiques et disparaît", {
    m: true, discard: (run, cards, j) => {
      if (!E.evaluate(cards, { run }).has.pair) return;
      E.kill(run, j, { force: true });
      for (let i = 0; i < 100 && E.roomJ(run); i++) create(run, "duo", { ed: "holo" });
    }
  });
  J("cr_doodlem", "M griffonné", "✏", 5, 12, "Début de manche : crée 2 consommables Négatifs, +1 par Duo", {
    m: true, blind: (run) => { const n = Math.min(25, 2 + jollies(run)); for (let i = 0; i < n; i++) E.addCons(run, E.randomCons(run, E.rand(run) < 0.5 ? "hack" : "patch"), { neg: true }); }
  });
  J("cr_virgo", "Vierge", "♍", 5, 12, "Gagne +{a} €$ de revente si la main contient une paire · le vendre crée un Duo Polychrome par tranche de 4 €$", {
    p: { a: 4 }, m: true, before: (x, j) => { if (x.has.pair) j.sv = (j.sv || 0) + P(j, "a"); },
    sell: (run, j) => { const n = Math.min(80, Math.max(1, Math.floor(E.sellPrice(j) / 4))); for (let i = 0; i < n; i++) create(run, "duo", { ed: "poly", force: true }); }
  });
  J("cr_smallestm", "Riquiqui", "🐜", 5, 10, "Si la main jouée est une paire : crée un Badge Double M", { m: true, before: (x) => { if (x.type === "pair") E.applyTag(x.run, "doublem"); } });
  J("cr_biggestm", "Énorme", "🐘", 5, 10, "×{a} multi jusqu'à la fin de la manche une fois qu'une paire a été jouée", {
    p: { a: 7 }, m: true, before: (x, j) => { if (x.type === "pair") j.on = true; }, main: (x, j) => { if (j.on) x.xMult(P(j, "a")); },
    endRound: (run, j) => { j.on = false; return 0; }, value: (j) => (j.on ? "Actif !" : "Inactif")
  });
  J("cr_mprime", "Tredecim", "Ⓜ", 6, 50, "Crée un implant M en fin de manche · chaque Duo ou implant M donne ^multi (+^0,04 par Duo vendu)", {
    m: true, init: (run, j) => { j.v = 1.05; },
    endRound: (run) => { createFilter(run, (d) => d.m && d.id !== "cr_mprime"); return 0; },
    sold: (run, s, j) => { if (s.id === "duo") j.v = (j.v ?? 1.05) + 0.04; },
    other: (x, t, j) => { if (isM(t) && t.id !== "cr_mprime") x.eMult(j.v ?? 1.05); }, value: (j) => `^${E.fmt(j.v ?? 1.05)} multi`
  });
  J("cr_macabre", "Implant macabre", "⚰", 1, 4, "Début de manche : détruit tous les implants sauf M et Duo, et crée un Duo par implant détruit", {
    m: true, blind: (run) => {
      let n = 0;
      for (const o of [...run.jokers]) if (!isM(o) && E.kill(run, o)) n++;
      for (let i = 0; i < Math.min(15, n); i++) create(run, "duo");
    }
  });
  J("cr_megg", "Mœuf", "🥚", 1, 4, "Le vendre crée autant de Duo que sa valeur (+1 à chaque fin de manche)", {
    m: true, endRound: (run, j) => { j.v = Math.min(200, (j.v || 0) + 1); return 0; }, sell: (run, j) => { for (let i = 0; i < (j.v || 0); i++) if (!create(run, "duo")) break; }, value: (j) => `${j.v || 0} Duo`
  });
  J("cr_longboi", "Monstre", "🐲", 1, 5, "×multi · donne ×0,75 multi aux futurs Monstres à chaque fin de manche", {
    m: true, init: (run, j) => { j.v = run.monster || 1; }, endRound: (run) => { run.monster = (run.monster || 1) + 0.75; return 0; },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });

  /* =================================================================
     Cryptid — Halloween : bonbons, maudits…
  ================================================================= */

  J("cr_cotton_candy", "Barbe à papa", "🍭", 7, 4, "La vendre rend Négatifs les implants voisins", { candy: true, food: true, sell: (run, j, k) => { for (const i of [k - 1, k]) if (run.jokers[i]) run.jokers[i].ed = "neg"; } });
  J("cr_wrapped", "Bonbon emballé", "🍬", 7, 4, "Crée un implant gourmand dans 2 manches, puis disparaît", {
    candy: true, food: true, init: (run, j) => { j.r = 2; },
    endRound: (run, j) => { j.r = (j.r ?? 2) - 1; if (j.r <= 0) { E.kill(run, j, { force: true }); createFilter(run, (d) => d.food && !d.hidden, { force: true }); } return 0; }
  });
  const DICE = [
    ["Pluie d'argent", (run) => { run.money += 10; }], ["Soldes", (run) => { run.freeRerolls += 3; }], ["Gourmandise", (run) => { createRandom(run, 7, { force: true }); }],
    ["Mise à jour", (run) => { E.levelUp(run, E.mostPlayed(run)); }], ["Malédiction", (run) => { createRandom(run, 8, { force: true }); }], ["Hack gratuit", (run) => { E.addCons(run, E.randomCons(run, "hack"), { force: true }); }],
    ["Apparition", (run) => { E.addCons(run, E.randomCons(run, "spectre"), { force: true }); }], ["Fortune", (run) => { run.money += 3 * Math.max(1, run.ante); }],
    ["Étoiles filantes", (run) => { for (let i = 0; i < 2; i++) E.addCons(run, E.randomCons(run, "patch"), { force: true }); }], ["Jackpot", (run) => { createRandom(run, 3, { force: true }); }]
  ];
  J("cr_chocolate_dice", "Dé en chocolat", "🎲", 3, 8, "Boss vaincu : lance un d10 et déclenche un événement", {
    food: true, bossBeaten: (run, j) => { const n = E.rint(run, 1, 10); j.v = n; DICE[n - 1][1](run); }, value: (j) => (j.v ? `Dernier : ${j.v} — ${DICE[j.v - 1][0]}` : "Pas encore lancé")
  });
  J("cr_spy", "L'Espion", "🕵", 1, 8, "×{a} multi · +1 emplacement d'implant (il y a un espion parmi nous…)", { p: { a: 0.5 }, slots: 1, main: (x, j) => x.xMult(P(j, "a")) });
  J("cr_trick_or_treat", "Des bonbons ou un sort !", "🎃", 2, 6, "Le vendre : 3 chances sur 4 de créer 2 bonbons, sinon un implant maudit", {
    sell: (run) => { if (E.chance(run, 3, 4)) { for (let i = 0; i < 2; i++) createRandom(run, 7, { force: true }); } else createRandom(run, 8, { force: true }); }
  });
  J("cr_candy_basket", "Panier de bonbons", "🧺", 2, 6, "Le vendre crée autant de bonbons que sa valeur · +1 toutes les 2 manches gagnées, +2 par boss vaincu", {
    endRound: (run, j) => { j.c = (j.c || 0) + 1; if (j.c % 2 === 0) j.v = (j.v || 0) + 1; return 0; }, bossBeaten: (run, j) => { j.v = (j.v || 0) + 2; },
    sell: (run, j) => { for (let i = 0; i < Math.min(100, j.v || 0); i++) createRandom(run, 7, { force: true }); }, value: (j) => `${j.v || 0} bonbon(s)`
  });
  J("cr_blacklist", "Liste noire", "📋", 8, 0, "Maudit : si une carte du rang interdit est jouée ou gardée en main, jetons et multi tombent à 0 · disparaît quand ce rang n'existe plus dans ton deck", {
    init: (run, j) => { j.r = E.rint(run, 2, 14); },
    main: (x, j) => { if ([...x.played, ...x.held].some((c) => rank(x, c) === j.r)) { x.chips = 0; x.mult = 0; x.info("Liste noire !"); } },
    endRound: (run, j) => { if (!run.deck.some((c) => c.r === j.r && !E.isStone(c))) E.kill(run, j, { force: true }); return 0; }, value: (j) => `Rang interdit : ${E.rankName(j.r ?? 14)}`
  });
  J("cr_ghost", "Fantôme", "👻", 8, 0, "Maudit : fin de manche, 1 chance sur 2 de posséder (désactiver) un implant, 1 chance sur 6 de disparaître", {
    endRound: (run, j) => {
      for (const o of run.jokers) if (o.poss) { o.poss = false; o.off = false; }
      if (E.chance(run, 1, 6)) { E.kill(run, j, { force: true }); return 0; }
      const pool = run.jokers.filter((o) => o !== j && !o.off);
      if (pool.length && E.chance(run, 1, 2)) { const o = E.pick(run, pool); o.poss = true; o.off = true; }
      return 0;
    },
    onDestroy: (run) => { for (const o of run.jokers) if (o.poss) { o.poss = false; o.off = false; } }
  });
  J("cr_rotten_egg", "Œuf pourri", "🥚", 8, 0, "Maudit : la valeur de revente de tous tes implants tombe à 1 €$ pendant 3 manches", {
    init: (run, j) => { run.rottenEgg = true; j.r = 3; for (const o of run.jokers) o.sv0 = 1; },
    endRound: (run, j) => { j.r = (j.r ?? 3) - 1; if (j.r <= 0) { run.rottenEgg = false; for (const o of run.jokers) delete o.sv0; E.kill(run, j, { force: true }); } return 0; }
  });
  J("cr_candy_dagger", "Dague en sucre", "🍡", 2, 7, "Début de manche : détruit l'implant à sa droite pour créer un bonbon", { blind: (run, j) => { if (dagger(run, j, 1)) createRandom(run, 7, { force: true }); } });
  J("cr_candy_cane", "Sucre d'orge", "🍭", 7, 4, "Pendant 11 manches, chaque carte redéclenchée donne +{a} €$", {
    p: { a: 4 }, candy: true, food: true, init: (run, j) => { j.r = 11; }, retriggered: (x, c, j) => x.addMoney(P(j, "a")),
    endRound: (run, j) => { j.r = (j.r ?? 11) - 1; if (j.r <= 0) E.kill(run, j, { force: true }); return 0; }, value: (j) => `${j.r ?? 11} manches`
  });
  J("cr_candy_buttons", "Bonbons boutons", "🍬", 7, 4, "Les 15 prochaines relances coûtent 1 €$", { candy: true, food: true, init: (run) => { run.candyRerolls = (run.candyRerolls || 0) + 15; }, value: (j, run) => `${run?.candyRerolls || 0} relances` });
  J("cr_jawbreaker", "Casse-dents", "🍬", 7, 4, "Boss vaincu : double les valeurs des implants voisins, puis disparaît", {
    candy: true, food: true, bossBeaten: (run, j) => { for (const o of [left(run, j), right(run, j)]) if (o) E.mulValues(o, 2); E.kill(run, j, { force: true }); }
  });
  J("cr_mellowcreme", "Bonbon citrouille", "🍬", 7, 4, "Le vendre multiplie par 4 la valeur de revente de tes consommables", { candy: true, food: true, sell: (run) => { for (const c of run.cons) c.sm = (c.sm || 1) * 4; } });
  J("cr_brittle", "Nougatine", "🥜", 7, 4, "Pendant 9 mains, la carte comptée la plus à droite devient Pierre, Or ou Acier", {
    candy: true, food: true, init: (run, j) => { j.r = 9; },
    after: (x, j) => { const c = x.scoring[x.scoring.length - 1]; if (c) c.e = E.pick(x.run, ["pierre", "or", "acier"]); j.r = (j.r ?? 9) - 1; if (j.r <= 0) kill(x, j); }, value: (j) => `${j.r ?? 9} mains`
  });
  J("cr_monopoly_money", "Billet de Monopoly", "💵", 8, 0, "Maudit : 1 chance sur 4 de détruire chaque achat · le vendre divise ton argent par 2", { sell: (run) => { run.money = Math.floor(run.money / 2); } });
  J("cr_candy_sticks", "Bâtons de sucre", "🍬", 7, 4, "L'effet du prochain boss ne s'active qu'après {a} main jouée", { p: { a: 1 }, candy: true, food: true });
  J("cr_wonka_bar", "Barre Wonka", "🍫", 7, 4, "La vendre donne +1 carte sélectionnable définitivement", { candy: true, food: true, sell: (run) => { run.selBonus = (run.selBonus || 0) + 1; } });
  J("cr_buttercup", "Potimarron", "🎃", 7, 4, "Garde 1 objet de la boutique · le vendre le remet dans la prochaine boutique", {
    candy: true, food: true, sell: (run, j) => { if (j.store?.length) run.stored = [...(run.stored || []), ...j.store]; },
    value: (j) => (j.store?.length ? `Stocké : ${j.store[0].kind === "implant" ? E.d({ id: j.store[0].id }).name : E.consName(j.store[0].id)}` : "Vide")
  });

  /* =================================================================
     Cryptid — Code
  ================================================================= */

  J("cr_codejoker", "Implant Code", "</>", 5, 11, "Crée un Code Négatif au début de chaque manche", { blind: (run) => { E.addCons(run, E.randomCons(run, "code"), { neg: true }); } });
  J("cr_copypaste", "Copier/Coller", "⎘", 5, 14, "Quand un Code est utilisé : 1 chance sur 2 d'en recevoir une copie (une fois par manche)", {
    used: (run, def, j) => { if (def.kind === "code" && !j.u && E.chance(run, 1, 2) && E.addCons(run, def.id)) j.u = true; }, endRound: (run, j) => { j.u = false; return 0; }
  });
  J("cr_cut", "Couper", "✂", 2, 7, "En quittant la boutique : détruit un de tes Codes et gagne ×{a} multi", {
    p: { a: 0.5 }, shopEnd: (run, j) => { const i = run.cons.findIndex((c) => E.consKind(c.id) === "code"); if (i >= 0) { run.cons.splice(i, 1); E.grow(run, j, P(j, "a"), "v", 1); } },
    main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j)
  });
  J("cr_blender", "Mixeur", "🌀", 1, 5, "Crée un consommable au hasard quand un Code est utilisé", { used: (run, def) => { if (def.kind === "code") E.addCons(run, E.randomCons(run, E.pick(run, ["hack", "patch", "code"]))); } });
  J("cr_python", "Python", "🐍", 2, 7, "Gagne ×{a} multi quand un Code est utilisé", { p: { a: 0.15 }, used: (run, def, j) => { if (def.kind === "code") E.grow(run, j, P(j, "a"), "v", 1); }, main: (x, j) => x.xMult(xm(j)), value: (j) => xv(j) });

  return L;
}
