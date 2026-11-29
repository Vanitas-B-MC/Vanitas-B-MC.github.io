// js/personnage.js — page secrète personnage.html (ouverte en tapant « personnage » dans l'arcade) :
// « Néonville », un petit simulateur de vie avec le personnage détaillé de l'OC et sa garde-robe.
// Le simulateur a sa propre sauvegarde et sa propre monnaie (euros) ; les éléments « exploit » de la garde-robe
// restent liés aux records de l'arcade (wallet.js).

import { createWallet } from "./wallet.js";
import { createPersoStore } from "./perso-store.js";
import { createLifeUI, createLifeSave } from "./ui-life.js";

const wallet = createWallet();
const life = createLifeSave();
const store = createPersoStore(wallet, life.purse);
const root = document.getElementById("life-root");
root.replaceChildren();
createLifeUI(root, wallet, store, life);
