// js/arcade.js — page arcade.html : choix du jeu, portefeuille, gain passif du Clicker.
// Chaque jeu a son fichier (ui-*.js) et sa logique pure (snake.js, blackjack.js…).

import { createWallet, BUILD } from "./wallet.js";
import { perSecond, tick as clickerTick, offlineGain } from "./clicker.js";
import { SPECIES_IDS } from "./hunt-data.js";
import { portfolioValue } from "./stocks.js";
import { drawAvatar } from "./avatar-art.js";
import { CATALOG as AVATAR_CATALOG, owns as avatarOwns } from "./avatar.js";
import { totalStars as gardenStars } from "./garden.js";
import { ERAS as CITY_ERAS } from "./city.js";
import { createMusic } from "./music.js";
import { fmt, fmtShort, fmtRate } from "./ui.js";

import { FISH } from "./fishing.js";
import { MAX_STARS as STUDIO_MAX_STARS } from "./studio.js";

// Version du code réellement chargée : arcade.html la compare à celle qu'il attend (voir le garde-fou du cache).
window.ARCADE_BUILD = BUILD;

const HUNT_SPECIES = SPECIES_IDS.length;

const $ = (selector) => document.querySelector(selector);
const wallet = createWallet();

// Temps du Démineur (même format que dans le jeu).
const fmtTime = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s} s`);

// Crée l'interface d'un jeu. Si elle échoue (élément manquant dans arcade.html, erreur de code…), ce jeu est désactivé
// et les autres continuent de fonctionner ; l'erreur est affichée dans la console du navigateur (F12).
function mount(create, selector) {
  try {
    const root = $(selector);
    if (!root) throw new Error(`élément ${selector} introuvable dans arcade.html`);
    return create(root, wallet);
  } catch (error) {
    console.error(`[arcade] ${selector} : jeu désactivé`, error);
    return { activate() {}, deactivate() {} };
  }
}

// Chargement à la demande : le code d'un jeu (ui-*.js et tout ce qu'il importe : dessins, cartes, données…) n'est
// téléchargé qu'à sa première ouverture. La page de l'arcade s'ouvre ainsi beaucoup plus vite, surtout sur téléphone.
// Survoler ou viser une carte du hub précharge déjà le jeu (voir plus bas), pour qu'il s'ouvre sans attendre.
function lazy(title, load, exportName, selector) {
  let ui = null;          // interface créée (une seule fois)
  let pending = null;     // chargement en cours
  let wanted = false;     // le joueur est sur ce jeu (il peut repartir avant la fin du chargement)
  let loadingEl = null;

  function fetchModule() {
    pending ||= load().catch((error) => { pending = null; throw error; });
    return pending;
  }

  return {
    title,
    preload() { fetchModule().catch(() => {}); },
    ui: {
      activate() {
        wanted = true;
        if (ui) { ui.activate(); return; }
        const root = $(selector);
        if (root && !loadingEl) {
          loadingEl = document.createElement("p");
          loadingEl.className = "game-loading";
          loadingEl.setAttribute("role", "status");
          loadingEl.textContent = "Chargement du jeu…";
          root.append(loadingEl);
        }
        fetchModule().then((mod) => {
          loadingEl?.remove();
          loadingEl = null;
          if (!ui) ui = mount(mod[exportName], selector);
          if (wanted) ui.activate();
        }, (error) => {
          console.error(`[arcade] ${title} : chargement impossible`, error);
          if (loadingEl) loadingEl.textContent = "Impossible de charger ce jeu (connexion coupée ?). Recharge la page pour réessayer.";
        });
      },
      deactivate() {
        wanted = false;
        ui?.deactivate();
      }
    }
  };
}

const HUB_TITLE = "ARCADE // zone secrète — Mathieu Contamin";

const GAMES = {
  snake: lazy("Data Snake", () => import("./ui-snake.js"), "createSnakeUI", "#game-snake"),
  blackjack: lazy("Blackjack", () => import("./ui-blackjack.js"), "createBlackjackUI", "#blackjack-root"),
  roulette: lazy("Roulette", () => import("./ui-roulette.js"), "createRouletteUI", "#roulette-root"),
  plinko: lazy("Plinko", () => import("./ui-plinko.js"), "createPlinkoUI", "#plinko-root"),
  ranch: lazy("Vallée Néon", () => import("./ui-ranch.js"), "createRanchUI", "#ranch-root"),
  fishing: lazy("Grand Bleu", () => import("./ui-fishing.js"), "createFishingUI", "#fishing-root"),
  race: lazy("Courses d'IA", () => import("./ui-race.js"), "createRaceUI", "#race-root"),
  mines: lazy("Démineur", () => import("./ui-mines.js"), "createMinesUI", "#mines-root"),
  crash: lazy("Crash", () => import("./ui-crash.js"), "createCrashUI", "#crash-root"),
  slots: lazy("Machine à sous", () => import("./ui-slots.js"), "createSlotsUI", "#slots-root"),
  clicker: lazy("Mineur de données", () => import("./ui-clicker.js"), "createClickerUI", "#clicker-root"),
  tetris: lazy("Tetris", () => import("./ui-tetris.js"), "createTetrisUI", "#tetris-root"),
  td: lazy("Pare-feu", () => import("./ui-td.js"), "createTowerDefenseUI", "#td-root"),
  survivors: lazy("Survivor Arena", () => import("./ui-survivors.js"), "createSurvivorsUI", "#survivors-root"),
  breach: lazy("Breach Protocol", () => import("./ui-breach.js"), "createBreachUI", "#breach-root"),
  hunt: lazy("Chasse aux Titans", () => import("./ui-hunt.js"), "createHuntUI", "#hunt-root"),
  dungeon: lazy("Donjon", () => import("./ui-dungeon.js"), "createDungeonUI", "#dungeon-root"),
  city: lazy("Cité des Âges", () => import("./ui-city.js"), "createCityUI", "#city-root"),
  deck: lazy("Grimoire Néon", () => import("./ui-deck.js"), "createDeckUI", "#deck-root"),
  garden: lazy("Potager Néon", () => import("./ui-garden.js"), "createGardenUI", "#garden-root"),
  poker: lazy("Main Chromée", () => import("./ui-poker.js"), "createPokerUI", "#poker-root"),
  bar: lazy("Le Dernier Verre", () => import("./ui-bar.js"), "createBarUI", "#bar-root"),
  checkpoint: lazy("Poste-frontière 7", () => import("./ui-checkpoint.js"), "createCheckpointUI", "#checkpoint-root"),
  stocks: lazy("Bourse de Night City", () => import("./ui-stocks.js"), "createStocksUI", "#stocks-root"),
  billiard: lazy("Billard néon", () => import("./ui-billiard.js"), "createBilliardUI", "#billiard-root"),
  golf: lazy("Mini-golf néon", () => import("./ui-golf.js"), "createGolfUI", "#golf-root"),
  gwent: lazy("Duel Néon", () => import("./ui-gwent.js"), "createGwentUI", "#gwent-root"),
  climb: lazy("Ascension", () => import("./ui-climb.js"), "createClimbUI", "#climb-root"),
  doom: lazy("Purge Néon", () => import("./ui-doom.js"), "createDoomUI", "#doom-root"),
  drive: lazy("Néon Drive", () => import("./ui-drive.js"), "createDriveUI", "#drive-root"),
  survival: lazy("Profondeurs", () => import("./ui-survival.js"), "createSurvivalUI", "#survival-root"),
  ronin: lazy("Ronin Néon", () => import("./ui-ronin.js"), "createRoninUI", "#ronin-root"),
  shmup: lazy("Essaim", () => import("./ui-shmup.js"), "createShmupUI", "#shmup-root"),
  fight: lazy("Mode Combat", () => import("./ui-fight.js"), "createFightUI", "#fight-root"),
  factory: lazy("Usine Néon", () => import("./ui-factory.js"), "createFactoryUI", "#factory-root"),
  sniper: lazy("Lunette", () => import("./ui-sniper.js"), "createSniperUI", "#sniper-root"),
  rogue: lazy("Le Puits", () => import("./ui-roguelike.js"), "createRogueUI", "#rogue-root"),
  backpack: lazy("Sac de Contrebande", () => import("./ui-backpack.js"), "createBackpackUI", "#backpack-root"),
  legend: lazy("La Légende des Éclats", () => import("./ui-legend.js"), "createLegendUI", "#legend-root"),
  circuit: lazy("Coupe-Circuit", () => import("./ui-circuit.js"), "createCircuitUI", "#circuit-root"),
  artillery: lazy("Barrage Néon", () => import("./ui-artillery.js"), "createArtilleryUI", "#artillery-root"),
  bubbles: lazy("Bulles Néon", () => import("./ui-bubbles.js"), "createBubblesUI", "#bubbles-root"),
  studio: lazy("Studio Néon", () => import("./ui-studio.js"), "createStudioUI", "#studio-root"),
  stats: lazy("Statistiques", () => import("./ui-stats.js"), "createStatsUI", "#stats-root"),
  avatar: lazy("Personnage", () => import("./ui-avatar.js"), "createAvatarUI", "#avatar-root")
};


/* ---------- Portefeuille et infos du hub ---------- */

const blueEl = $("#wallet-blue");
const creditsEl = $("#wallet-credits");
const trophiesEl = $("#wallet-trophies");
let lastBlue = wallet.blue;
let lastCredits = wallet.credits;
let lastLookSig = "";

// Petite animation quand une valeur augmente.
function bump(el) {
  el.classList.remove("is-bump");
  void el.offsetWidth;
  el.classList.add("is-bump");
}

function renderWallet() {
  blueEl.textContent = fmt(wallet.blue);
  creditsEl.textContent = fmtShort(wallet.credits);
  creditsEl.title = fmt(wallet.credits);
  trophiesEl.textContent = fmt(wallet.trophies);
  if (wallet.blue > lastBlue) bump(blueEl);
  if (wallet.credits > lastCredits) bump(creditsEl);
  lastBlue = wallet.blue;
  lastCredits = wallet.credits;

  $("#meta-snake").textContent = `Record : ${fmt(wallet.data.bestSnake)} · ${fmt(wallet.data.blueFound)} pièce${wallet.data.blueFound > 1 ? "s" : ""} bleue${wallet.data.blueFound > 1 ? "s" : ""} trouvée${wallet.data.blueFound > 1 ? "s" : ""}`;
  const rate = perSecond(wallet.data.ck);
  $("#meta-clicker").textContent = `${fmtRate(rate)} donnée${rate >= 2 ? "s" : ""} / s · ${fmtShort(wallet.data.ck.data)} en banque`;
  $("#meta-tetris").textContent = `Record : ${fmt(wallet.data.bestTetris)}`;
  const best = wallet.data.bestSurvivor;
  $("#meta-survivors").textContent = `Record : ${Math.floor(best / 60)}:${String(best % 60).padStart(2, "0")}`;
  $("#meta-dungeon").textContent = `Étage max : ${wallet.data.bestDungeon} · Âmes : ${fmt(wallet.data.dungeon.souls)}`;
  const hunt = wallet.data.hunt;
  $("#meta-hunt").textContent = hunt.team.length || hunt.box.length
    ? `Badges : ${hunt.badges} / 8 · Titadex : ${hunt.dex.caught.length} / ${HUNT_SPECIES}${hunt.champion ? " · Champion" : ""}`
    : "Choisis ta première créature";
  $("#meta-breach").textContent = `Meilleur gain : ${fmt(wallet.data.bestBreach)} ¤`;
  const rn = wallet.data.ranch;
  $("#meta-ranch").textContent = `${["Printemps", "Été", "Automne", "Hiver"][rn.season]} ${rn.day}, an ${rn.year} · ${fmtShort(rn.gold)} or`;
  $("#meta-fishing").textContent = `Bestiaire : ${Object.keys(wallet.data.angler.dex).length} / ${FISH.length} · ${fmtShort(wallet.data.angler.pearls)} perles`;
  const records = ["easy", "medium", "hard"].map((id) => (wallet.data.mines[id] ? fmtTime(wallet.data.mines[id]) : "—"));
  $("#meta-mines").textContent = `Records : ${records.join(" · ")}`;
  const towers = wallet.data.towers.length;
  const city = wallet.data.city;
  const cityPop = city.b.reduce((n, b) => n + (b.t === "house" || b.t === "arco" ? b.p : 0), 0);
  const metaCity = $("#meta-city");
  if (metaCity) metaCity.textContent = `${CITY_ERAS[city.era].name} · ${fmt(cityPop)} habitant${cityPop > 1 ? "s" : ""}`;
  const dk = wallet.data.deck;
  const metaDeck = $("#meta-deck");
  if (metaDeck && dk) {
    metaDeck.textContent = dk.run
      ? `Partie en cours : acte ${dk.run.act}, étage ${dk.run.floor} · ${fmt(dk.shards)} ❖`
      : dk.stats.runs ? `Victoires : ${fmt(dk.stats.wins)} · Étage max : ${dk.stats.bestFloor} · ${fmt(dk.shards)} ❖` : "Aucune partie jouée";
  }
  const gd = wallet.data.garden;
  const metaGarden = $("#meta-garden");
  if (metaGarden && gd) metaGarden.textContent = `★ ${gardenStars(gd)} / 96 · ${gd.unlocked.length} plantes${gd.best ? ` · sans fin : ${gd.best} vagues` : ""}`;
  const pk = wallet.data.poker;
  const metaPoker = $("#meta-poker");
  if (metaPoker && pk) {
    metaPoker.textContent = pk.run
      ? `Partie en cours : mise ${pk.run.ante}`
      : pk.stats.runs ? `Mise max : ${pk.stats.bestAnte} · victoires : ${fmt(pk.stats.wins)} · meilleure main : ${fmtShort(pk.stats.bestHand)}` : "Aucune partie jouée";
  }
  const br = wallet.data.bar;
  const metaBar = $("#meta-bar");
  if (metaBar && br) metaBar.textContent = br.night > 1 || br.shift ? `Nuit ${br.night} · ${fmtShort(br.money)} €$ en caisse` : "Premier service ce soir";
  const cp = wallet.data.checkpoint;
  const metaCp = $("#meta-checkpoint");
  if (metaCp && cp) metaCp.textContent = cp.stats.days ? `Jour ${cp.day} · ${fmt(cp.money)} €$ · ${fmt(cp.stats.ok)} voyageurs bien traités` : "Premier jour au poste";
  const mk = wallet.data.market;
  const metaSt = $("#meta-stocks");
  if (metaSt && mk) { const v = portfolioValue(mk); metaSt.textContent = v > 0 ? `Portefeuille : ${fmtShort(v)} crédits` : "Aucune action détenue"; }
  const bl = wallet.data.billiard;
  const metaBl = $("#meta-billiard");
  if (metaBl && bl) metaBl.textContent = bl.games ? `Victoires : ${bl.wins.easy + bl.wins.normal + bl.wins.hard} · dont ${bl.wins.hard} en difficile` : "Aucune partie jouée";
  const gf = wallet.data.golf;
  const metaGf = $("#meta-golf");
  if (metaGf && gf) metaGf.textContent = gf.best ? `Record : ${gf.best} coups (par 27) · trous en un : ${gf.aces}` : "Aucun parcours joué";
  const gw = wallet.data.gwent;
  const metaGw = $("#meta-gwent");
  if (metaGw && gw) metaGw.textContent = `Adversaires battus : ${gw.beaten.length} / 6 · cartes : ${Object.values(gw.coll).reduce((x, n) => x + n, 0)}`;
  const cl = wallet.data.climb;
  const metaCl = $("#meta-climb");
  if (metaCl && cl) {
    const done = Object.values(cl.ch).filter((c) => c.done).length;
    const berries = Object.values(cl.ch).reduce((x, c) => x + c.berries.length, 0);
    metaCl.textContent = cl.run ? `En cours · chapitre ${cl.unlocked}` : done ? `Chapitres : ${done} / 3 · fraises : ${berries} · morts : ${fmt(cl.deaths)}` : "Pas encore grimpé";
  }
  const dm = wallet.data.doom;
  const metaDm = $("#meta-doom");
  if (metaDm && dm) { const n = Object.keys(dm.best).length; metaDm.textContent = n ? `Niveaux terminés : ${n} / 4${dm.finished ? " · tour purgée" : ""}` : "Aucun niveau terminé"; }
  const dv = wallet.data.drive;
  const metaDv = $("#meta-drive");
  if (metaDv && dv) metaDv.textContent = dv.runs ? `Record : ${fmt(Math.round(dv.best))} · arrivées : ${dv.finishes}` : "Aucune course";
  const su = wallet.data.survival;
  const metaSu = $("#meta-survival");
  if (metaSu && su) metaSu.textContent = su.world ? `Jour ${su.world.day || 1} · profondeur max ${su.bestDepth}${su.bossKills ? " · Drone-mère vaincue" : ""}` : "Aucun monde créé";
  const ron = wallet.data.ronin;
  const metaRn = $("#meta-ronin");
  if (metaRn && ron) { const n = Object.keys(ron.best).length; metaRn.textContent = n ? `Étages terminés : ${n} / 5${ron.finished ? " · tour Kagemori tombée" : ""}` : "Aucun étage terminé"; }
  const es = wallet.data.shmup;
  const metaEs = $("#meta-shmup");
  if (metaEs && es) { const best = Math.max(0, ...Object.values(es.best)); metaEs.textContent = es.games ? `Record : ${fmt(best)}${es.clears ? ` · victoires : ${es.clears}` : ""}` : "Aucune partie"; }
  const fc = wallet.data.fight;
  const metaFc = $("#meta-fight");
  const uf = wallet.data.factory;
  const metaUf = $("#meta-factory");
  if (metaUf && uf) metaUf.textContent = uf.save ? `Implants livrés : ${uf.save.delivered || 0} / 100 · recherches : ${(uf.save.techs || []).length} / 5` : "Aucune usine";
  const snp = wallet.data.sniper;
  const metaSn = $("#meta-sniper");
  if (metaSn && snp) { const n = Object.keys(snp.done).length; metaSn.textContent = n ? `Contrats remplis : ${n} / 8` : "Aucun contrat rempli"; }
  const bp = wallet.data.backpack;
  const metaBp = $("#meta-backpack");
  if (metaBp && bp) metaBp.textContent = bp.run ? `En cours · ${bp.run.wins} victoire${bp.run.wins > 1 ? "s" : ""}, ${bp.run.lives} vie${bp.run.lives > 1 ? "s" : ""}` : bp.stats.runs ? `Victoires finales : ${bp.stats.victories} · record : ${bp.stats.bestWins} / 10` : "Aucune partie jouée";
  const lg = wallet.data.legend;
  const metaLg = $("#meta-legend");
  if (metaLg && lg) metaLg.textContent = lg.run ? `En cours · graine ${lg.run.seed} · ${lg.run.shards} / 3 éclats` : lg.wins ? `Victoires : ${lg.wins} · ${lg.seedsWon.length} graine${lg.seedsWon.length > 1 ? "s" : ""} réussie${lg.seedsWon.length > 1 ? "s" : ""}` : "Aucune aventure";
  const stm = $("#meta-stats");
  if (stm && wallet.data.stats) {
    const total = Object.values(wallet.data.stats.play).reduce((a, b) => a + b, 0);
    const m = Math.floor(total / 60), hr = Math.floor(m / 60);
    stm.textContent = `Temps de jeu : ${total < 60 ? `${total} s` : hr < 1 ? `${m} min` : `${hr} h ${String(m % 60).padStart(2, "0")}`}`;
  }
  const sd = wallet.data.studio;
  const metaSd = $("#meta-studio");
  if (metaSd && sd) {
    const stars = Object.values(sd.best).reduce((n, b) => n + b.stars, 0);
    const tracks = sd.tracks.filter((t) => t.ev.length).length;
    metaSd.textContent = sd.played || tracks
      ? `★ ${stars} / ${STUDIO_MAX_STARS} · ${tracks} piste${tracks > 1 ? "s" : ""} enregistrée${tracks > 1 ? "s" : ""}`
      : "Aucun défi joué";
  }
  const ar = wallet.data.artillery;
  const metaAr = $("#meta-artillery");
  if (metaAr && ar) metaAr.textContent = ar.games ? `Victoires : ${ar.wins} / ${ar.games} parties${ar.bestStreak > 1 ? ` · série ${ar.bestStreak}` : ""}` : "Aucune partie jouée";
  const bn = wallet.data.bubbles;
  const metaBn = $("#meta-bubbles");
  if (metaBn && bn) { const best = Math.max(0, ...Object.values(bn.best)); const w = Object.keys(bn.wins).length; metaBn.textContent = bn.resume ? `Partie en cours · manche ${bn.resume.round}` : best ? `Record : manche ${best}${w ? ` · ${w} victoire${w > 1 ? "s" : ""}` : ""}` : "Aucune partie jouée"; }
  const cc = wallet.data.circuit;
  const metaCc = $("#meta-circuit");
  if (metaCc && cc) { const n = Object.keys(cc.best).length; const gh = Object.keys(cc.ghosts).length; metaCc.textContent = n ? `Missions réussies : ${n} / 5${gh ? ` · ${gh} en Fantôme` : ""}` : "Aucune mission réussie"; }
  const pu = wallet.data.rogue;
  const metaPu = $("#meta-rogue");
  if (metaPu && pu) metaPu.textContent = pu.run ? `Partie en cours · niveau ${pu.run.depth}` : pu.bestDepth ? `Plus profond : niveau ${pu.bestDepth}${pu.wins ? ` · ${pu.wins} victoire${pu.wins > 1 ? "s" : ""}` : ""}` : "Aucune descente";
  if (metaFc && fc) metaFc.textContent = fc.wins + fc.losses ? `Victoires : ${fc.wins}${fc.arcade ? ` · arcade terminée ${fc.arcade}×` : ""}` : "Aucun combat";
  // Personnage : vignette sur la carte du hub (redessinée seulement quand l'apparence change).
  const avatar = wallet.data.avatar;
  const lookSig = JSON.stringify(avatar.look);
  const hubAvatar = $("#hub-avatar");
  if (hubAvatar && lookSig !== lastLookSig) { lastLookSig = lookSig; drawAvatar(hubAvatar, avatar.look, 2); }
  const metaAvatar = $("#meta-avatar");
  if (metaAvatar) {
    let got = 0;
    for (const key of AVATAR_CATALOG.keys()) if (avatarOwns(avatar, wallet.data, key)) got++;
    metaAvatar.textContent = `Collection : ${got} / ${AVATAR_CATALOG.size}`;
  }
  $("#meta-td").textContent = `Record : ${fmt(wallet.data.bestWave)} vague${wallet.data.bestWave > 1 ? "s" : ""} · ${towers} tour${towers > 1 ? "s" : ""}`;
}

wallet.subscribe(renderWallet);
renderWallet();

/* ---------- Choix du jeu (l'adresse #snake, #roulette… permet de revenir en arrière) ---------- */

const hub = $("#hub");
const sections = {
  snake: $("#game-snake"),
  blackjack: $("#game-blackjack"),
  roulette: $("#game-roulette"),
  plinko: $("#game-plinko"),
  ranch: $("#game-ranch"),
  fishing: $("#game-fishing"),
  race: $("#game-race"),
  mines: $("#game-mines"),
  crash: $("#game-crash"),
  slots: $("#game-slots"),
  clicker: $("#game-clicker"),
  tetris: $("#game-tetris"),
  td: $("#game-td"),
  survivors: $("#game-survivors"),
  breach: $("#game-breach"),
  hunt: $("#game-hunt"),
  dungeon: $("#game-dungeon"),
  city: $("#game-city"),
  deck: $("#game-deck"),
  garden: $("#game-garden"),
  poker: $("#game-poker"),
  bar: $("#game-bar"),
  checkpoint: $("#game-checkpoint"),
  stocks: $("#game-stocks"),
  billiard: $("#game-billiard"),
  golf: $("#game-golf"),
  gwent: $("#game-gwent"),
  climb: $("#game-climb"),
  doom: $("#game-doom"),
  drive: $("#game-drive"),
  survival: $("#game-survival"),
  ronin: $("#game-ronin"),
  shmup: $("#game-shmup"),
  fight: $("#game-fight"),
  factory: $("#game-factory"),
  sniper: $("#game-sniper"),
  rogue: $("#game-rogue"),
  backpack: $("#game-backpack"),
  legend: $("#game-legend"),
  circuit: $("#game-circuit"),
  artillery: $("#game-artillery"),
  bubbles: $("#game-bubbles"),
  studio: $("#game-studio"),
  stats: $("#game-stats"),
  avatar: $("#game-avatar")
};
let current = null;
// Branché plus bas, une fois la musique créée : coupe la musique de fond dans le Studio Néon (on y joue soi-même).
let onGameChange = () => {};

const NOT_GAMES = new Set(["avatar", "stats"]);

function show(id) {
  if (id === current) return;
  current = id;

  hub.hidden = id !== null;
  for (const [name, section] of Object.entries(sections)) {
    if (!section) continue;                      // section absente du HTML : jeu ignoré
    section.hidden = name !== id;
    if (name === id) GAMES[name].ui.activate();
    else GAMES[name].ui.deactivate();
  }

  onGameChange(id);
  document.title = id ? `${GAMES[id].title} — ARCADE` : HUB_TITLE;
  // statistiques : le jeu affiché reçoit le temps de jeu et les gains (pas le Personnage ni les Statistiques)
  if (!wallet.locked) wallet.setSource(id && !NOT_GAMES.has(id) ? id : null);

  // Remonte en haut et place le focus sur le titre (clavier et lecteurs d'écran).
  window.scrollTo(0, 0);
  (id ? $(`#title-${id}`) : $("#hub-title")).focus({ preventScroll: true });
}

function route() {
  const id = location.hash.slice(1);
  show(id in GAMES ? id : null);
}

window.addEventListener("hashchange", route);
route();

// Préchargement : dès qu'on survole, touche ou vise au clavier la carte d'un jeu, son code commence à arriver.
const preloadFrom = (event) => {
  const card = event.target instanceof Element && event.target.closest('a.game-card[href^="#"]');
  const id = card?.getAttribute("href").slice(1);
  if (id && id in GAMES) GAMES[id].preload();
};
hub.addEventListener("pointerover", preloadFrom);
hub.addEventListener("focusin", preloadFrom);
hub.addEventListener("touchstart", preloadFrom, { passive: true });

/* ---------- Gain passif du Clicker (continue même quand on joue à autre chose) ----------
   Les données minées par les bâtiments vont dans la banque du Clicker et sont aussi versées en crédits. */

let lastTick = Date.now();

// Arcade rouverte : minage hors ligne si l'arbre du formatage le permet (le Clicker affiche le message).
if (!wallet.locked) {
  const away = offlineGain(wallet.data.ck);
  if (away.gain > 0) {
    wallet.data.ck.offline = away;            // non sauvegardé (champ inconnu de sanitizeClicker) : lu par ui-clicker.js
    wallet.minedData(away.gain);
  }
}

setInterval(() => {
  const now = Date.now();
  const elapsed = Math.min(now - lastTick, 30000);   // un onglet en veille ne doit pas rapporter une fortune
  lastTick = now;
  if (wallet.locked) return;
  const gain = clickerTick(wallet.data.ck, elapsed, now);
  wallet.minedData(gain);
}, 250);

/* ---------- Statistiques : temps de jeu ----------
   Une seconde de plus pour le jeu affiché, si l'onglet est visible. Sauvegarde toutes les 15 s et en quittant la page. */

let statTicks = 0;
setInterval(() => {
  if (!current || NOT_GAMES.has(current) || document.hidden || wallet.locked) return;
  wallet.trackPlay(current, 1);
  if (++statTicks % 15 === 0) wallet.saveStats();
}, 1000);
window.addEventListener("pagehide", () => { if (!wallet.locked) wallet.saveStats(); });

/* ---------- Musique (désactivée au départ : le navigateur exige un clic pour lancer le son) ---------- */

const music = createMusic();
music.setUserSongs(() => wallet.data.studio?.songs || []);
window.mcMusic = music;            // le Studio Néon prévient la musique quand une composition change
// Studio Néon : la musique de fond se tait pendant qu'on joue d'un instrument, et reprend en sortant.
let musicPausedForStudio = false;
onGameChange = (id) => {
  if (id === "studio" && music.on) { musicPausedForStudio = true; music.toggle(); }
  else if (id !== "studio" && musicPausedForStudio) { musicPausedForStudio = false; if (!music.on) music.toggle(); }
};
const musicButton = $("#music-toggle");
const volumeInput = $("#music-volume");

music.subscribe(({ on, volume }) => {
  musicButton.setAttribute("aria-pressed", String(on));
  $("#music-state").textContent = on ? "on" : "off";
  volumeInput.value = Math.round(volume * 100);
});
volumeInput.value = Math.round(music.volume * 100);
musicButton.addEventListener("click", () => music.toggle());
// Jukebox : chargé au premier clic (voir jukebox.js).
$("#jukebox-toggle")?.addEventListener("click", () => {
  import("./jukebox.js").then((module) => module.toggleJukebox(music)).catch((error) => console.error("[jukebox]", error));
});
volumeInput.addEventListener("input", () => music.setVolume(volumeInput.value / 100));

// Si le joueur l'avait activée la dernière fois, elle repart dès son premier clic ou appui de touche.
if (music.wantedOn) {
  const resume = (event) => {
    if (event.target instanceof Element && event.target.closest("#music-toggle, #music-volume")) return;
    document.removeEventListener("pointerdown", resume, true);
    document.removeEventListener("keydown", resume, true);
    music.start();
  };
  document.addEventListener("pointerdown", resume, true);
  document.addEventListener("keydown", resume, true);
}

/* ---------- Portefeuille repliable ----------
   Dans les jeux, la barre (collée en haut sur PC) cache une partie de l'écran : un bouton la replie en une petite
   étiquette qui n'est plus collée en haut. Le choix est mémorisé. */

const walletBar = $("#wallet-bar");
const walletToggle = $("#wallet-toggle");
function setWalletCollapsed(collapsed) {
  walletBar.classList.toggle("is-collapsed", collapsed);
  document.documentElement.classList.toggle("wallet-collapsed", collapsed);
  walletToggle.setAttribute("aria-expanded", String(!collapsed));
  walletToggle.title = collapsed ? "Afficher le portefeuille" : "Cacher le portefeuille (il ne couvrira plus le jeu)";
  walletToggle.querySelector(".wallet-toggle-sr").textContent = collapsed ? "Afficher le portefeuille" : "Cacher le portefeuille";
}
let walletCollapsed = false;
try { walletCollapsed = localStorage.getItem("mc-arcade-wallet-hidden") === "1"; } catch { /* stockage indisponible */ }
setWalletCollapsed(walletCollapsed);
walletToggle.addEventListener("click", () => {
  walletCollapsed = !walletCollapsed;
  setWalletCollapsed(walletCollapsed);
  try { localStorage.setItem("mc-arcade-wallet-hidden", walletCollapsed ? "1" : "0"); } catch { /* pas grave */ }
});

/* ---------- Remise à zéro ---------- */

/* ---------- Un seul onglet écrit la sauvegarde ---------- */

const lockBox = $("#tab-lock");
function renderLock(reason) {
  lockBox.hidden = !reason;
  if (!reason) return;
  const outdated = reason === "outdated";
  $("#tab-lock-title").textContent = outdated ? "Nouvelle version disponible" : "Arcade ouverte dans un autre onglet";
  $("#tab-lock-text").textContent = outdated
    ? "Ta sauvegarde a été écrite par une version plus récente de l'arcade. Cet onglet utilise une ancienne version (souvent à cause du cache) : il ne sauvegarde plus rien pour ne pas effacer tes progrès. Recharge la page (Ctrl + F5)."
    : "Pour ne pas mélanger deux progressions, un seul onglet sauvegarde à la fois. Celui-ci est en pause : ce que tu y fais ne sera pas enregistré.";
  $("#tab-lock-button").textContent = outdated ? "Recharger" : "Jouer dans cet onglet";
}
$("#tab-lock-button").addEventListener("click", () => {
  if (wallet.locked === "outdated") { window.location.reload(); return; }
  wallet.claim();
  lastTick = Date.now();
});
wallet.onLock(renderLock);
renderLock(wallet.locked);

/* ---------- Sauvegardes : copies automatiques, export, import ---------- */

const savesDialog = $("#saves-dialog");
function renderSaves() {
  const list = $("#saves-list");
  list.replaceChildren();
  const items = wallet.backups();
  if (!items.length) { const li = document.createElement("li"); li.textContent = "Aucune copie pour l'instant."; list.append(li); }
  for (const b of items) {
    const li = document.createElement("li");
    const text = document.createElement("span");
    const s = b.summary;
    text.textContent = `${new Date(b.t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} — ${fmtShort(s.credits)} crédits · ${s.towers} tours · ${s.maps} cartes · bestiaire ${s.species} · ferme ${s.farmDays} j`;
    const btn = document.createElement("button");
    btn.className = "button button-secondary saves-restore";
    btn.type = "button";
    btn.textContent = "Restaurer";
    btn.addEventListener("click", () => {
      if (!window.confirm("Remplacer ta progression actuelle par cette copie ? (Ta progression actuelle est d'abord copiée, tu pourras revenir en arrière.)")) return;
      if (wallet.restoreBackup(b.index)) { renderSaves(); window.alert("Copie restaurée."); }
    });
    li.append(text, btn);
    list.append(li);
  }
}
$("#saves").addEventListener("click", () => {
  renderSaves();
  if (typeof savesDialog.showModal === "function") savesDialog.showModal(); else savesDialog.setAttribute("open", "");
});
$("#saves-close").addEventListener("click", () => {
  if (typeof savesDialog.close === "function") savesDialog.close(); else savesDialog.removeAttribute("open");
});
$("#save-export").addEventListener("click", () => {
  const blob = new Blob([wallet.exportJSON()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `arcade-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$("#save-import").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (!window.confirm("Remplacer ta progression actuelle par ce fichier ? (Ta progression actuelle est d'abord copiée dans les sauvegardes.)")) return;
  const ok = wallet.importJSON(await file.text());
  window.alert(ok ? "Sauvegarde importée." : "Ce fichier n'est pas une sauvegarde de l'arcade.");
  if (ok) renderSaves();
});

$("#reset").addEventListener("click", () => {
  if (!window.confirm("Remettre à zéro les crédits, les pièces bleues, les améliorations, les tours débloquées, les succès et les records ?")) return;
  wallet.reset();
});
