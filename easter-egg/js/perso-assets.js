// js/perso-assets.js — calques dessinés du Personnage (dossier easter-egg/img/personnage/, WebP sans perte).
// Chaque fichier fait 256 × 256 par image, avec 1 ou 2 images d'animation côte à côte (512 × 256) :
//   - à gauche du fichier, le personnage en pied ; à droite, le gros plan du portrait ;
//   - image 2 : respiration pour le corps, clignement pour les paupières et les cils.
// Pour ajouter un calque : dessiner en PNG, convertir en WebP sans perte (scripts/perso-webp.py), déposer le fichier dans
// le dossier et l'ajouter à FILES (type de pixels pour la recoloration : S = peau, H = cheveux, E = iris,
// C = vêtement teint avec la couleur choisie, K = couleurs fixes). Puis déclarer l'élément dans perso-items.js
// (voir « Éléments dessinés »). Les fichiers ne sont téléchargés que lorsqu'ils sont affichés.

export const FILES = {
  femme: ["corps-femme.webp", "S"],
  homme: ["corps-homme.webp", "S"],
  brasG: ["bras-gauche.webp", "S"],
  brasD: ["bras-droit.webp", "S"],
  tete: ["tete.webp", "S"],
  paupieres: ["paupieres.webp", "S"],
  paupieresMi: ["paupieres-mi-closes.webp", "S"],
  paupieresLasses: ["paupieres-lasses.webp", "S"],
  paupieresLassesMi: ["paupieres-lasses-mi-closes.webp", "S"],
  tachesRousseur: ["taches-rousseur.webp", "S"],
  iris: ["iris.webp", "E"],
  cils: ["cils.webp", "K"],
  bouche: ["bouche-neutre.webp", "S"],
  cheveuxCourts: ["cheveux-courts.webp", "H"],
  cheveuxMi: ["cheveux-mi-longs.webp", "H"],
  cheveuxLongs: ["cheveux-longs.webp", "H"],
  cheveuxMeche: ["cheveux-meche.webp", "H"],
  cheveuxFrange: ["cheveux-frange.webp", "H"],
  cheveuxCarre: ["cheveux-carre-court.webp", "H"],
  cheveuxAntenne: ["cheveux-antenne.webp", "H"],
  cheveuxEbouriffe: ["cheveux-petit-ebouriffe.webp", "H"],
  cheveuxOndules: ["cheveux-ondules.webp", "H"],
  cheveuxOndulesMi: ["cheveux-ondules-mi-longs.webp", "H"]
};

// Décalages entre le repère des fichiers (256 × 256) et celui des vues (voir perso-art.js).
const TO_BODY = [-60, 21], TO_PORTRAIT = [-135, 3];

// LAYERS[clé] = [image 1, image 2] ; chaque image = { body, portrait, frame } (calques { x, y, w, h, rgba, k }).
export const LAYERS = {};

// Découpe une image RGBA 256 × 256 en calques : corps (à gauche) et portrait (à droite).
// Pour la tête, le cadre du portrait (bordure blanche + voile gris translucide) est mis à part.
function split(img, x0, key, k) {
  const { width: W, data } = img;
  const at = (x, y) => (y * W + x0 + x) * 4;
  const colFilled = (x) => { for (let y = 0; y < 256; y++) if (data[at(x, y) + 3]) return true; return false; };
  let cut = 142;
  for (let x = 128; x < 152; x++) if (!colFilled(x)) { cut = x; break; }
  const parts = { body: [], portrait: [], frame: [] };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = at(x, y), a = data[i + 3];
    if (!a) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    let part = x < cut ? "body" : "portrait";
    if (part === "portrait" && key === "tete") {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (a < 255 || mx - mn < 0.05 * mx) part = "frame";
    }
    parts[part].push([x, y, r, g, b, a]);
  }
  const out = {};
  for (const [name, px] of Object.entries(parts)) {
    if (!px.length) continue;
    const [dx, dy] = name === "body" ? TO_BODY : TO_PORTRAIT;
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const [x, y] of px) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
    const w = maxX - minX + 1, h = maxY - minY + 1;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (const [x, y, r, g, b, a] of px) { const j = ((y - minY) * w + (x - minX)) * 4; rgba[j] = r; rgba[j + 1] = g; rgba[j + 2] = b; rgba[j + 3] = a; }
    out[name] = { x: minX + dx, y: minY + dy, w, h, rgba, k: name === "frame" ? "K" : k };
  }
  return out;
}

// Navigateur : charge un PNG et renvoie ses pixels.
function browserDecode(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0);
      resolve(ctx.getImageData(0, 0, c.width, c.height));
    };
    im.onerror = () => reject(new Error("Image introuvable : " + url));
    im.src = url;
  });
}

// Calques toujours nécessaires (corps de base).
export const BASE_KEYS = ["femme", "homme", "brasG", "brasD", "tete"];

const settings = { base: new URL("../img/personnage/", import.meta.url).href, decode: browserDecode };
const pending = new Map();
// Réglages (dossier et décodeur) : utile pour les tests hors navigateur.
export function configureAssets(base, decode) { settings.base = base; settings.decode = decode; }

// Charge les calques demandés (une seule fois chacun). Renvoie une promesse.
export function loadLayers(keys) {
  return Promise.all(keys.filter((k) => FILES[k]).map((key) => {
    if (!pending.has(key)) {
      const [file, k] = FILES[key];
      pending.set(key, settings.decode(settings.base + file).then((img) => {
        const frames = [split(img, 0, key, k)];
        frames.push(img.width >= 512 ? split(img, 256, key, k) : frames[0]);
        LAYERS[key] = frames;
      }));
    }
    return pending.get(key);
  }));
}
export const loaded = (keys) => keys.every((k) => !FILES[k] || LAYERS[k]);
// Compatibilité : charge la base.
export const loadAvatarAssets = () => loadLayers(BASE_KEYS);
export const assetsReady = () => loaded(BASE_KEYS);
