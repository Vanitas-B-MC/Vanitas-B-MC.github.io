// js/life-avatar.js — le personnage de Néonville est l'avatar kawaii de l'onglet « Personnage » de l'arcade
// (avatar.js / avatar-art.js, sauvegardé dans wallet.data.avatar). Ici : prix en euros et note de style.

import { CATALOG, RARITIES, isFree } from "./avatar.js";

// Prix en euros selon la rareté (couleurs, teintes et fonds moins chers que les vêtements).
const EURO = {
  item: { commun: 25, rare: 70, epique: 160, legendaire: 380, mythique: 850 },
  cheap: { commun: 8, rare: 20, epique: 45, legendaire: 90, mythique: 200 }
};
const CHEAP = new Set(["color", "skin", "eye", "bg"]);
// null : gratuit, ou à débloquer par un exploit dans l'arcade (pas en vente).
export const euroPrice = (it) => (it && it.price ? EURO[CHEAP.has(it.slot) ? "cheap" : "item"][it.rarity] : null);

// Style (0 à 100) : rareté des éléments portés.
const WORN = ["hair", "eyes", "mouth", "top", "bottom", "shoes", "head", "face", "back"];
const COLORS = { hairColor: "color", topColor: "color", bottomColor: "color", shoesColor: "color", headColor: "color", faceColor: "color", backColor: "color", eyeColor: "eye", skin: "skin" };
export function styleOf(look) {
  let sc = 10;
  for (const k of WORN) {
    const it = CATALOG.get(`${k}:${look[k]}`);
    if (!it || it.id === "aucun") continue;
    sc += isFree(it) ? 3 : 6 + RARITIES[it.rarity].rank * 7;
  }
  for (const [k, prefix] of Object.entries(COLORS)) {
    const it = CATALOG.get(`${prefix}:${look[k]}`);
    if (it && !isFree(it)) sc += 2 + RARITIES[it.rarity].rank;
  }
  return Math.min(100, Math.round(sc));
}
