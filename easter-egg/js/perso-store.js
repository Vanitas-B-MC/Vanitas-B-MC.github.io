// js/perso-store.js — garde-robe du personnage de Néonville (éléments possédés + apparence portée).
// Séparée de l'avatar simple de l'arcade (les deux catalogues sont différents). Les vêtements se paient en euros
// de Néonville (argent du simulateur, voir life.js) ; les éléments « exploit » restent liés aux records de l'arcade.
// Au premier passage, les éléments déjà achetés dans l'arcade sont repris quand ils existent aussi ici.

import { CATALOG, owns, lookKey, sanitizeAvatar } from "./perso.js";

const KEY = "mc-personnage-v1";

function storage() {
  try { const s = window.localStorage; s.setItem(KEY + "-test", "1"); s.removeItem(KEY + "-test"); return s; } catch { return null; }
}

// Prix en euros selon la rareté (les couleurs et les fonds coûtent moins cher que les vêtements).
const EURO = {
  item: { commun: 25, rare: 70, epique: 160, legendaire: 380, mythique: 850 },
  cheap: { commun: 8, rare: 20, epique: 45, legendaire: 90, mythique: 200 }
};
const CHEAP = new Set(["color", "skin", "eye", "bg"]);
export const priceOf = (it) => (it && it.price ? EURO[CHEAP.has(it.slot) ? "cheap" : "item"][it.rarity] : null);
const RANK = { commun: 0, rare: 1, epique: 2, legendaire: 3, mythique: 4 };

// purse : { get money(), spend(n) → booléen } — l'argent du simulateur de vie.
export function createPersoStore(wallet, purse) {
  const ls = storage();
  let raw = null;
  try { raw = JSON.parse(ls?.getItem(KEY) || "null"); } catch { raw = null; }
  if (!raw) raw = { owned: (wallet.data.avatar?.owned || []).slice() };   // reprise des achats de l'arcade
  const state = sanitizeAvatar(raw);
  const listeners = new Set();
  const save = () => {
    try { ls?.setItem(KEY, JSON.stringify(state)); } catch { /* stockage plein ou indisponible */ }
    listeners.forEach((fn) => fn());
  };
  save();


  return {
    get state() { return state; },
    money: () => purse.money,
    priceOf,
    canAfford: (it) => priceOf(it) !== null && purse.money >= priceOf(it),
    // Style (0 à 100) : rareté des éléments portés.
    style() {
      let sc = 10;
      for (const k of ["outfit", "top", "bottom", "socks", "shoes", "acc", "head", "face", "back", "hair"]) {
        if (["top", "bottom"].includes(k) && state.look.outfit !== "aucun") continue;
        const it = CATALOG.get(`${k}:${state.look[k]}`);
        if (!it || it.id === "aucun") continue;
        sc += 4 + RANK[it.rarity] * 7;
      }
      for (const g of ["hairGrad", "topGrad", "bottomGrad", "outfitGrad"]) if (state.look[g] && state.look[g] !== "aucun") sc += 3;
      return Math.min(100, Math.round(sc));
    },
    // Élément offert (tenue de travail…).
    grant(key) { if (CATALOG.has(key) && !state.owned.includes(key)) { state.owned.push(key); save(); } },
    subscribe(fn) { listeners.add(fn); const off = wallet.subscribe(fn); return () => { listeners.delete(fn); off?.(); }; },
    // Renvoie false (sans rien retirer) si l'élément est inconnu, déjà possédé, non achetable ou trop cher.
    buy(key) {
      const it = CATALOG.get(key);
      if (!it || !it.price || state.owned.includes(key)) return false;
      if (!purse.spend(priceOf(it))) return false;
      state.owned.push(key);
      save();
      return true;
    },
    equip(k, value) {
      if (!(k in state.look) || !owns(state, wallet.data, lookKey(k, value))) return false;
      state.look[k] = value;
      save();
      return true;
    },
    equipMany(changes) {
      for (const [k, value] of Object.entries(changes)) if (k in state.look && owns(state, wallet.data, lookKey(k, value))) state.look[k] = value;
      save();
    }
  };
}
