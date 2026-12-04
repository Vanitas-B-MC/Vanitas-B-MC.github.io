// js/personnage.js — page secrète personnage.html (ouverte en tapant « personnage » dans l'arcade) :
// « Néonville », un petit simulateur de vie avec l'avatar kawaii de l'onglet « Personnage » de l'arcade.
// Le simulateur a sa propre sauvegarde et sa propre monnaie (euros) ; le personnage (apparence et éléments possédés)
// est celui de l'arcade (wallet.js) : ce qu'on achète ou porte ici se retrouve dans l'arcade, et inversement.

import { createWallet } from "./wallet.js";
import { createLifeUI, createLifeSave } from "./ui-life.js";
import { markSecret } from "./secrets.js";

markSecret("personnage");

const wallet = createWallet();
const life = createLifeSave();
const root = document.getElementById("life-root");
root.replaceChildren();
createLifeUI(root, wallet, life);
