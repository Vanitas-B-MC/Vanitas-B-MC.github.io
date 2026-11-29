// js/perso-items.js — dessins des éléments du Personnage (corps de base, cheveux, yeux, vêtements, accessoires).
// Tout est décrit en formes dans l'espace du corps (96 × 200, axe du corps en x = 48) : voir perso-paint.js.
// Chaque élément : { id, name, layers: { calque: (V, c) => dessin } } — V : la vue, c : couleurs du look.

import { LAYERS } from "./perso-assets.js";
import { ell, rect, poly, curve, cap, limb, U, Dif, Int, mirror, both, mx, move, smooth, CX, mix, K, O, D, SH, B, LI } from "./perso-paint.js";

// Calques, du fond vers l'avant.
export const ORDER = ["back", "hairBack", "body", "socks", "eyes", "mouth", "bottom", "shoes", "top", "outfit", "acc", "hairFront", "face", "head"];

export const ART = {};
export const add = (slot, id, name, layers, extra = {}) => { (ART[slot] ||= []).push({ id, name, layers, ...extra }); };

/* ---------- Anatomie de l'OC (coordonnées du corps) ---------- */

export const A = {
  head: [48.5, 61.3, 10.6, 11.8],   // crâne (centre, rayons)
  chin: 76.5,
  neck: [44.5, 52],                   // bords du cou
  shoulderY: 83,
  waistY: 104, hipY: 125, crotchY: 129,
  kneeY: 151, ankleY: 183, floorY: 196
};

// Demi-corps gauche (le droit est le miroir).
export const TORSO_L = [[45, 76], [44.6, 79], [41, 81], [37, 82.6], [34.4, 85], [34, 89], [35, 93], [36.2, 97], [38.6, 101], [39.6, 105], [39, 109], [37, 113], [35, 117], [34, 121], [33.2, 125], [33, 129], [34, 131], [40, 131.6], [46.6, 130.6], [48, 129.6]];
export const sym = (left) => [...left, ...mx(left).reverse()];
export const TORSO = curve(sym(TORSO_L.slice(0, -1)));
export const ARM_L = [[34.2, 88, 2.8], [32.6, 104, 2.7], [26.4, 120, 2.3]];
export const ARM = both(limb(ARM_L));

// Corps de base : les PNG de Mathieu (perso-assets.js), pixels exacts, peau recolorée.
// c.frame : image de respiration (0/1) ; c.blink : clignement des yeux (0/1).
export const L = (key, f) => LAYERS[key]?.[f] || LAYERS[key]?.[0] || {};
export function drawBase(V, c) {
  const f = c.frame, view = V.name;
  V.image(L(c.look.body === "homme" ? "homme" : "femme", f)[view], c.maps);
  if (view === "body") { V.image(L("brasD", f).body, c.maps); V.image(L("brasG", f).body, c.maps); }
  V.image(L("tete", f)[view], c.maps);
  // Sous-vêtements (toujours portés, sous les vêtements choisis).
  const briefs = Int(HIPS, poly([[33, 119.5], [63.5, 119.5], [63.5, 123], [50.5, 131.5], [46, 131.5], [33, 123]]));
  V.fill(briefs, WHITE_R, { shadow: 1.2 });
  if (c.look.body !== "homme" && view === "body") V.fill(Int(TORSO, rect(30, 89.5, 40, 7)), WHITE_R, { shadow: 1.2 });
}
// Cadre du portrait (tiré de tete.png) : avec backdrop = false, seulement la bordure blanche opaque.
export function drawFrameBox(V, c, backdrop) {
  const fr = L("tete", c.frame).frame;
  if (!fr) return;
  if (backdrop) { V.image(fr); return; }
  const op = { ...fr, rgba: fr.rgba.map((v, i) => (i % 4 === 3 && v < 255 ? 0 : v)) };
  V.image(op);
}

// Morphologie (onglet « Corps ») : le dessin vient de drawBase.
add("body", "femme", "Femme", {});
add("body", "homme", "Homme", {});

/* ---------- Éléments de l'OC (pixels exacts, recolorés) ---------- */

// Coiffure de l'OC : même coupe en 3 longueurs (fichiers PNG).
const fileHair = (id, name, key) => add("hair", id, name, { hairFront: (V, c) => V.image(L(key, c.frame)[V.name], c.maps) }, { crown: [45, 15], files: [key] });
fileHair("oc", "Mèches folles", "cheveuxCourts");
fileHair("oc-mi", "Mèches folles mi-longues", "cheveuxMi");
fileHair("oc-long", "Mèches folles longues", "cheveuxLongs");
fileHair("meche", "Mèche asymétrique", "cheveuxMeche");
fileHair("frange", "Frange épaisse", "cheveuxFrange");
fileHair("carre-court", "Carré court", "cheveuxCarre");
fileHair("antenne", "Ébouriffé à antenne", "cheveuxAntenne");
fileHair("petit-ebouriffe", "Petit ébouriffé", "cheveuxEbouriffe");
fileHair("ondules", "Courts ondulés", "cheveuxOndules");
fileHair("ondules-mi", "Ondulés mi-longs", "cheveuxOndulesMi");
// Yeux des fichiers : iris, paupières (image 2 = yeux fermés pour le clignement), cils.
const fileEyes = (lids) => (V, c) => {
  V.image(L("iris", 0)[V.name], c.maps);
  V.image(L(lids, c.blink)[V.name], c.maps);
  V.image(L("cils", c.blink)[V.name], c.maps);
};
add("eyes", "oc", "Regard de l'OC", { eyes: fileEyes("paupieres") }, { files: ["iris", "paupieres", "cils"] });
add("eyes", "mi-clos", "Yeux mi-clos", { eyes: fileEyes("paupieresMi") }, { files: ["iris", "paupieresMi", "cils"] });
// Regard « las » : paupières plus lourdes, avec leurs propres cils (image 2 = clignement).
const tiredEyes = (lids) => (V, c) => { V.image(L("iris", 0)[V.name], c.maps); V.image(L(lids, c.blink)[V.name], c.maps); };
add("eyes", "las", "Regard las", { eyes: tiredEyes("paupieresLasses") }, { files: ["iris", "paupieresLasses"] });
add("eyes", "las-mi", "Regard las mi-clos", { eyes: tiredEyes("paupieresLassesMi") }, { files: ["iris", "paupieresLassesMi"] });
add("mouth", "oc", "Petite bouche", { mouth: (V, c) => V.image(L("bouche", 0)[V.name], c.maps) }, { files: ["bouche"] });
add("outfit", "aucun", "Rien", {});
add("outfit", "oc", "Pull douillet (OC)", { outfit: (V, c) => V.bitmap(c.ocv.top, { C: c.clothMap(c.outfit) }, V.name === "portrait" ? c.frame : 0) });
add("top", "aucun", "Rien", {});
add("socks", "aucun", "Rien", {});
add("socks", "oc", "Chaussettes rayées (OC)", { socks: (V, c) => V.bitmap(c.ocv.shoes, { K: c.stripe(c.socks) }, 0, 0, 186) });
add("shoes", "oc", "Babies (OC)", { shoes: (V, c) => V.bitmap(c.ocv.shoes, {}, 0, 187, 999) });

/* ---------- Outils pour les cheveux ---------- */

export const HX = 48.5;   // axe de la tête

// Bord inférieur d'une frange : liste de pointes [x, y] (de gauche à droite) ; entre deux pointes, le bord remonte de `depth`.
function fringeEdge(tips, depth = 3.2) {
  const pts = [];
  tips.forEach(([x, y], i) => {
    if (i > 0) {
      const [px, py] = tips[i - 1];
      pts.push([(px + x) / 2, Math.min(py, y) - depth]);
    }
    pts.push([x, y]);
  });
  return pts;
}
// Trou du visage sous la frange : tout ce qui est sous le bord de la frange, entre les tempes.
const faceHole = (tips, depth, left = 38.3, right = 58.2, bottom = 82) => poly([[left, bottom], [left, tips[0][1] - 1], ...smooth(fringeEdge(tips, depth), false, 4), [right, tips[tips.length - 1][1] - 1], [right, bottom]]);

// Mèches : traits sombres qui suivent le sens des cheveux, puis reflet en arc (« anneau de lumière »).
export function strands(V, c, shape, lines, ring = null) {
  for (const l of lines) V.curveLine(l, c.hair[l.dark ? D : SH], l.w || 0.55, shape);
  if (ring) {
    const [cx, cy, rx, ry, a0, a1] = ring;
    const arc = [];
    for (let a = a0; a <= a1 + 1e-6; a += (a1 - a0) / 10) arc.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    for (let i = 0; i < arc.length - 1; i += 2) V.line([arc[i], arc[i + 1]], c.hair[LI], 0.75, shape);
  }
}
// Mèches qui partent du sommet vers chaque pointe de la frange.
const fanLines = (tips, from = [HX, 47.5]) => tips.map(([x, y]) => { return [from, [(from[0] + x) / 2 + (x - HX) * 0.12, (from[1] + y) / 2], [x, y - 0.8]]; });

// Calotte de cheveux standard (au-dessus du crâne).
export const CAP = ell(HX, 58.8, 12.7, 13);

function hairStyle(id, name, { crown, back, front, details, frontRing = [HX, 61, 10.5, 9.5, -2.6, -0.55] }) {
  add("hair", id, name, {
    ...(back ? { hairBack: (V, c) => { const s = back(); V.fill(s, c.hair, { shadow: 2.6 }); details?.back?.(V, c, s); } } : {}),
    hairFront: (V, c) => {
      details?.pre?.(V, c);
      const s = front();
      V.fill(s, c.hair, { shadow: 2.2 });
      details?.front?.(V, c, s);
      if (frontRing) strands(V, c, s, [], frontRing);
    }
  }, { crown });
}

/* ---------- Coiffures ---------- */

const TIPS_COURT = [[37.6, 69], [41, 64.5], [44.4, 66.5], [47.8, 64.2], [51.2, 66.8], [54.6, 64.6], [58.6, 69]];
hairStyle("court", "Courts", {
  crown: [45.5, 13.5],
  back: () => curve([[36, 60], [38, 49], [48.5, 45.5], [58.5, 49], [60.5, 60], [60, 70], [57, 75.5], [48.5, 77], [39.5, 75.5], [36.5, 70]]),
  front: () => Dif(U(CAP, curve([[35.8, 60], [35, 66], [36.4, 71.5], [38.2, 72.5], [39, 66]]), mirror(curve([[35.8, 60], [35, 66], [36.4, 71.5], [38.2, 72.5], [39, 66]]))), faceHole(TIPS_COURT, 3.4)),
  details: { front: (V, c, s) => strands(V, c, s, [...fanLines(TIPS_COURT), [[38, 52], [36.4, 60], [36.8, 70]], [[58.5, 52], [60, 60], [59.6, 70]]]) }
});

const TIPS_LONG = [[37.8, 70], [41.2, 64.8], [44.6, 66.4], [48, 64], [51.4, 66.2], [54.8, 64.6], [58.4, 70]];
hairStyle("long", "Longs", {
  crown: [45.5, 13.5],
  back: () => curve([[37, 52], [48.5, 45.5], [59.5, 52], [62, 64], [62.6, 84], [64.2, 104], [64.6, 122], [61, 128.5], [56, 125], [48.5, 127], [40.5, 125], [35.5, 128.5], [31.9, 122], [32.3, 104], [33.9, 84], [34.5, 64]]),
  front: () => Dif(U(CAP, curve([[37.5, 62], [34.6, 72], [33.8, 88], [35.5, 102], [38.4, 98], [39, 84], [39.6, 70]]), mirror(curve([[37.5, 62], [34.6, 72], [33.8, 88], [35.5, 102], [38.4, 98], [39, 84], [39.6, 70]]))), faceHole(TIPS_LONG, 3.4)),
  details: {
    back: (V, c, s) => strands(V, c, s, [[[36, 70], [34.6, 96], [34, 122]], [[60.5, 70], [62, 96], [62.6, 122]], [[42, 110], [41, 126]], [[54.5, 110], [55.5, 126]]]),
    front: (V, c, s) => strands(V, c, s, [...fanLines(TIPS_LONG), [[37.4, 64], [35.6, 80], [36.6, 99]], [[59.1, 64], [60.9, 80], [59.9, 99]], [[38.6, 74], [37.8, 92]], [[57.9, 74], [58.7, 92]]])
  }
});

const TIPS_CARRE = [[38.2, 66], [41.5, 65.4], [44.8, 65.8], [48.2, 65.2], [51.6, 65.8], [55, 65.4], [58.3, 66]];
hairStyle("carre", "Carré", {
  crown: [45.5, 14],
  back: () => curve([[36.5, 52], [48.5, 45.5], [60, 52], [62.4, 66], [62.6, 78], [60.5, 82.5], [48.5, 82], [36, 82.5], [33.9, 78], [34.1, 66]]),
  front: () => Dif(U(CAP, curve([[37.4, 60], [34.8, 70], [34.4, 79], [36.4, 82.8], [39.6, 81.2], [39.6, 70]]), mirror(curve([[37.4, 60], [34.8, 70], [34.4, 79], [36.4, 82.8], [39.6, 81.2], [39.6, 70]]))), faceHole(TIPS_CARRE, 1.4)),
  details: { front: (V, c, s) => strands(V, c, s, [...fanLines(TIPS_CARRE), [[37.6, 62], [36, 72], [36.8, 81]], [[58.9, 62], [60.5, 72], [59.7, 81]]]) }
});

const TIPS_STD = [[37.8, 69], [41.3, 64.6], [44.7, 66.2], [48.1, 64.2], [51.5, 66.4], [55, 64.4], [58.6, 69]];
const sideLock = curve([[37.5, 60], [35.3, 66], [35.6, 73], [37.8, 75.5], [39.2, 68]]);
const stdFront = () => Dif(U(CAP, sideLock, mirror(sideLock)), faceHole(TIPS_STD, 3.3));
const stdStrands = (V, c, s) => strands(V, c, s, [...fanLines(TIPS_STD), [[38, 54], [36.4, 62], [37, 73]], [[58.5, 54], [60.1, 62], [59.5, 73]]]);

const TAIL_L = curve([[37, 50], [31.5, 49], [27.5, 56], [26.2, 72], [27.4, 90], [26, 104], [29.6, 112], [31.6, 100], [32.6, 84], [33.6, 66], [36, 56]]);
hairStyle("couettes", "Couettes", {
  crown: [45.5, 13.5],
  back: () => U(curve([[36.5, 52], [48.5, 45.5], [60, 52], [61.4, 64], [59.5, 74], [48.5, 76], [37, 74], [35.1, 64]]), TAIL_L, mirror(TAIL_L)),
  front: stdFront,
  details: {
    back: (V, c, s) => {
      strands(V, c, s, [[[31, 54], [28.4, 74], [29, 98], [28.6, 110]], [[65.5, 54], [68.1, 74], [67.5, 98], [67.9, 110]], [[33, 60], [31.2, 84]], [[63.5, 60], [65.3, 84]]]);
      const tie = ["#5a0e2a", "#7a1a3a", "#b02a58", "#e0457a", "#ff6a9a", "#ffb0cc"];
      V.fill(both(ell(34.6, 52.6, 2.2, 2.4)), tie, { shadow: 1 });
    },
    front: stdStrands
  }
});

hairStyle("chignon", "Chignon", {
  crown: [40.5, 13.5],
  back: () => U(ell(HX, 44.5, 6.8, 5.8), curve([[36.5, 52], [48.5, 45.5], [60, 52], [61.2, 64], [59.4, 72], [48.5, 74], [37.1, 72], [35.3, 64]])),
  front: stdFront,
  details: {
    back: (V, c, s) => {
      V.curveLine([[43, 43], [46, 40.5], [51, 41], [53.6, 45]], c.hair[D], 0.55, s);
      V.curveLine([[42.5, 47], [46, 44], [50.5, 46.6]], c.hair[SH], 0.55, s);
      V.fill(rect(42.6, 48.6, 11.3, 1.4), ["#1a1020", "#3a2030", "#6a3a4a", "#9a5a6a", "#c88a96", "#ffd0dc"], { flat: B });
    },
    front: (V, c, s) => { stdStrands(V, c, s); V.curveLine([[37.2, 66], [36.4, 74], [37.6, 82]], c.hair[D], 0.7); V.curveLine([[59.3, 66], [60.1, 74], [58.9, 82]], c.hair[D], 0.7); }
  }
});

// Piques : calotte hérissée de pointes.
const SPIKES = (() => {
  const pts = [];
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1.05 + (i / n) * 0.9);
    const r1 = i % 2 ? 13.4 : 19.5 + (i % 4 === 0 ? 1.8 : 0);
    pts.push([HX + Math.cos(a) * r1 * 0.95, 59 + Math.sin(a) * r1]);
  }
  return poly([[35, 70], ...pts, [61.5, 70], [60, 62], [36.5, 62]]);
})();
const TIPS_PIQ = [[38, 70], [41.2, 63.5], [43.6, 67.4], [46.6, 63.2], [49.6, 67.6], [52.6, 63.4], [55.6, 67.2], [58.6, 70]];
hairStyle("piques", "Piques", {
  crown: [42, 15],
  back: () => curve([[36, 56], [48.5, 47], [60.5, 56], [61.5, 66], [58.5, 74.5], [48.5, 76], [38, 74.5], [35, 66]]),
  front: () => Dif(U(SPIKES, ell(HX, 59.4, 12.4, 12.5), poly([[37, 60], [33.6, 72], [38.4, 70]]), mirror(poly([[37, 60], [33.6, 72], [38.4, 70]]))), faceHole(TIPS_PIQ, 4.4)),
  frontRing: [HX, 60.5, 11.5, 10, -2.6, -0.55],
  details: { front: (V, c, s) => strands(V, c, s, [...fanLines(TIPS_PIQ, [HX, 50]), [[HX, 52], [36, 44]], [[HX, 52], [60.5, 44]], [[HX, 52], [42, 40]], [[HX, 52], [54.5, 40]]]) }
});

// Undercut : côtés rasés (le crâne reste visible), dessus long rabattu sur un œil.
const UNDER_TOP = curve([[36.5, 56], [39, 48.5], [48.5, 45], [58, 47.5], [61.4, 54], [60.6, 60], [57, 61], [54, 67.5], [50.5, 73], [46.6, 67], [44.6, 63.5], [41, 62], [38, 61]]);
hairStyle("undercut", "Undercut cyber", {
  crown: [45, 13],
  front: () => UNDER_TOP,
  frontRing: [HX, 58, 10, 9, -2.7, -0.7],
  details: {
    pre: (V, c) => {
      const sides = Dif(Int(ell(HX, 61.5, 11.2, 12.4), rect(30, 47, 40, 17)), U(ell(38.4, 66.5, 1.9, 3.2), ell(58.1, 66.5, 1.9, 3.2)));
      V.fill(sides, [c.hair[K], c.hair[O], c.hair[O], c.hair[D], c.hair[D], c.hair[SH]], { shadow: 1.2, outline: false, alpha: 150 });
    },
    front: (V, c, s) => {
      strands(V, c, s, [[[40, 52], [48, 56], [51, 70]], [[44, 49], [52, 54], [55, 64]], [[38.6, 56], [44, 60], [47, 66]], [[50, 47.5], [58, 51], [60, 58]]]);
      V.line([[37.6, 58], [38.4, 52]], "#00f0ff", 0.5);
      V.line([[59.2, 58.5], [58.6, 53]], "#00f0ff", 0.5);
    }
  }
});


// Bouclés : grande masse ronde aux bords bosselés.
const AFRO = (() => {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 1 + 0.07 * Math.sin(a * 11) ** 2;
    pts.push([HX + Math.cos(a) * 19 * r, 57 + Math.sin(a) * 17.5 * r]);
  }
  return poly(pts);
})();
const TIPS_AFRO = [[36.8, 70], [39.8, 64], [43, 66.4], [46.4, 63.6], [50, 66.4], [53.4, 63.6], [56.6, 66.2], [59.6, 70]];
hairStyle("afro", "Bouclés", {
  crown: [39.5, 19],
  back: () => Int(AFRO, rect(20, 30, 57, 46)),
  front: () => Dif(Int(AFRO, rect(20, 30, 57, 44)), faceHole(TIPS_AFRO, 3, 37.8, 58.7)),
  frontRing: null,
  details: {
    front: (V, c, s) => {
      for (let i = 0; i < 34; i++) {
        const a = i * 2.39996, r = Math.sqrt(i / 34) * 16;
        const x = HX + Math.cos(a) * r, y = 55 + Math.sin(a) * r * 0.85;
        V.curveLine([[x - 1.3, y + 0.4], [x - 0.4, y - 0.9], [x + 0.9, y - 0.4]], c.hair[i % 3 ? SH : D], 0.5, s);
        if (i % 4 === 0) V.dot(x - 0.2, y - 1.6, c.hair[LI], 0.45);
      }
    }
  }
});

// Coupe hime : longs et raides, frange droite et mèches coupées net aux joues.
const HIME_SIDE = poly([[36.6, 60], [35, 66], [35, 79.5], [40.2, 79.5], [40.2, 66]]);
hairStyle("hime", "Coupe hime", {
  crown: [45.5, 13.5],
  back: () => U(curve([[37, 51], [48.5, 45.5], [59.5, 51], [61.5, 62], [59, 66], [37.5, 66], [35, 62]]), poly([[34.8, 60], [61.7, 60], [63.2, 90], [64, 131], [32.5, 131], [33.3, 90]])),
  front: () => Dif(U(CAP, HIME_SIDE, mirror(HIME_SIDE)), poly([[40.2, 85], [40.2, 64.2], [56.3, 64.2], [56.3, 85]])),
  details: {
    back: (V, c, s) => strands(V, c, s, [[[36, 66], [35, 130]], [[61, 66], [62, 130]], [[40, 92], [39.5, 130]], [[56.5, 92], [57, 130]]]),
    front: (V, c, s) => {
      for (let x = 41.5; x < 56; x += 2.6) V.line([[x + (x - HX) * 0.1, 53], [x, 64]], c.hair[SH], 0.5, s);
      V.line([[37, 64], [37, 79]], c.hair[SH], 0.5, s); V.line([[59.5, 64], [59.5, 79]], c.hair[SH], 0.5, s);
    }
  }
});

// Rasé : un simple duvet qui suit le crâne.
hairStyle("rase", "Rasé", {
  crown: [48.5, 11.5],
  front: () => Dif(Int(ell(HX, 61, 11.3, 12.6), rect(30, 40, 40, 23.5)), U(ell(38.4, 66.5, 1.9, 3.2), ell(58.1, 66.5, 1.9, 3.2))),
  frontRing: null,
  details: {
    front: (V, c, s) => {
      const [x0, y0] = V.fwd(36, 48), [x1, y1] = V.fwd(61, 63);
      for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) {
        const [bx, by] = V.inv(x + 0.5, y + 0.5);
        if (s.in(bx, by) && (((x * 73856093) ^ (y * 19349663)) >>> 0) % 5 === 0) V.set(x, y, [0, 1, 2].map((i) => parseInt(c.hair[D].slice(1 + i * 2, 3 + i * 2), 16)));
      }
    }
  }
});

/* ---------- Yeux ---------- */
// Chaque œil est dessiné autour de son point d'ancrage (propre à la vue), dans un repère local :
// x vers l'extérieur du visage (miroir pour l'œil droit), unité = es pixels du corps.

const WHITE = "#ffffff", SCLERA = "#f4f0f2";
function eyeFrame(V, side) {
  const [ax, ay] = V.a(side < 0 ? "eyeL" : "eyeR");
  const es = V.a("es");
  const P = (x, y) => [ax + side * x * es, ay + y * es];
  const S = (shapeFn) => shapeFn(P, es);
  return { P, es, ax, ay, side };
}
const pts = (F, list) => list.map(([x, y]) => F.P(x, y));
const lash = (c) => mix(c.hair[K], "#1a0c10", 0.5);

// Œil ouvert standard : ouverture en amande, iris en dégradé, pupille, reflets.
function openEye(V, c, side, o = {}) {
  const F = eyeFrame(V, side);
  const top = o.top ?? -2.4, bot = o.bot ?? 2.4, wO = o.w ?? 3, wI = o.wi ?? 2.7;
  const open = poly(smooth(pts(F, [[-wI, 0.3], [-wI * 0.6, top + 0.3], [0, top], [wO * 0.7, top + 0.2], [wO, 0.1], [wO * 0.6, bot - 0.4], [0, bot], [-wI * 0.6, bot - 0.3]]), true, 4));
  V.fill(open, SCLERA, { outline: false });
  const ir = o.iris ?? [0.25, 0.5, 2.05, 2.55];
  const iris = Int(ell(...F.P(ir[0], ir[1]), ir[2] * F.es, ir[3] * F.es), open);
  const e = c.eye;
  V.fill(iris, [e[K], e[K], e[D], e[SH], e[B], e[LI]], { lightDir: [0, 1], shadow: 1.2, light: 0.9 });
  if (!o.noPupil) V.fill(Int(o.pupil ? o.pupil(F) : ell(...F.P(ir[0], ir[1] - 0.2), 0.85 * F.es, 1.25 * F.es), open), e[K], { outline: false });
  // haut de l'iris assombri par l'ombre de la paupière
  V.line(pts(F, [[-wI + 0.6, top + 0.9], [wO - 0.6, top + 0.9]]), e[O], 0.7, iris);
  o.extra?.(V, F, iris);
  if (!o.noShine) { V.dot(...F.P(-0.6, -0.7), WHITE, 0.55); V.dot(...F.P(0.9, 1.3), WHITE, 0.3); }
  // paupière supérieure épaisse + cil extérieur, petit trait inférieur
  const L = lash(c);
  V.curveLine(pts(F, [[-wI - 0.2, 0.4], [-wI * 0.5, top - 0.1], [0.4, top - 0.3], [wO * 0.75, top], [wO + 0.6, top + 0.6]]), L, 0.85);
  V.line(pts(F, [[wO + 0.3, top + 0.4], [wO + 1.1, top - 0.3]]), L, 0.55);
  V.line(pts(F, [[wO * 0.2, bot + 0.1], [wO * 0.85, bot - 0.6]]), mix(L, c.skin[B], 0.45), 0.45);
}
const brow = (V, c, side, dy = -4.6, tilt = 0) => {
  const F = eyeFrame(V, side);
  V.curveLine(pts(F, [[-2.2, dy + 0.4 - tilt], [0.4, dy - 0.2], [2.8, dy + 0.4 + tilt]]), c.hair[O], 0.5);
};
const closedEye = (V, c, side, up = true) => {
  const F = eyeFrame(V, side);
  const L = lash(c);
  const k = up ? -1 : 1;
  V.curveLine(pts(F, [[-2.6, 0.6], [-1.2, 0.6 + k * 1.3], [0.6, 0.6 + k * 1.6], [2.4, 0.6 + k * 1], [3.2, 0.6]]), L, 0.8);
  if (!up) V.line(pts(F, [[2.8, 1], [3.6, 1.8]]), L, 0.5);
};
const eyePair = (fn) => (V, c) => { for (const side of [-1, 1]) { brow(V, c, side); fn(V, c, side); } };

add("eyes", "rond", "Grands yeux", { eyes: eyePair((V, c, s) => openEye(V, c, s)) });
add("eyes", "doux", "Yeux doux", { eyes: eyePair((V, c, s) => openEye(V, c, s, { top: -1.1, noShine: false, iris: [0.25, 0.8, 2, 2.4] })) });
add("eyes", "etoile", "Yeux étoilés", {
  eyes: eyePair((V, c, s) => openEye(V, c, s, {
    noPupil: true, noShine: true,
    extra: (V, F) => {
      const star = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.55 : 1.45; star.push(F.P(0.25 + Math.cos(a) * r, 0.4 + Math.sin(a) * r)); }
      V.fill(poly(star), WHITE, { outline: false });
      V.dot(...F.P(0.25, 0.4), "#fff6a0", 0.35);
    }
  }))
});
add("eyes", "chat", "Yeux de chat", {
  eyes: eyePair((V, c, s) => openEye(V, c, s, {
    top: -1.9, bot: 1.9, w: 3.4,
    pupil: (F) => ell(...F.P(0.25, 0.3), 0.35 * F.es, 1.9 * F.es)
  }))
});
add("eyes", "heureux", "Yeux rieurs", { eyes: eyePair((V, c, s) => closedEye(V, c, s, true)) });
add("eyes", "clin", "Clin d'œil", { eyes: (V, c) => { brow(V, c, -1); openEye(V, c, -1); brow(V, c, 1, -4.2); closedEye(V, c, 1, true); } });
// Yeux fermés : la 2e image des paupières et des cils (celle du clignement), en permanence.
add("eyes", "endormi", "Endormi", { eyes: (V, c) => { V.image(L("paupieres", 1)[V.name], c.maps); V.image(L("cils", 1)[V.name], c.maps); } }, { files: ["paupieres", "cils"] });
add("eyes", "coeur", "Yeux cœur", {
  eyes: eyePair((V, c, s) => openEye(V, c, s, {
    noPupil: true, noShine: true,
    extra: (V, F, iris) => {
      const hx = 0.25, hy = 0.5;
      const heart = U(ell(...F.P(hx - 0.85, hy - 0.6), 1.05 * F.es, 1.05 * F.es), ell(...F.P(hx + 0.85, hy - 0.6), 1.05 * F.es, 1.05 * F.es),
        poly(pts(F, [[hx - 1.95, hy - 0.4], [hx + 1.95, hy - 0.4], [hx, hy + 2]])));
      V.fill(heart, ["#4a0018", "#8a0a30", "#c4103e", "#ff2a6d", "#ff5a8a", "#ffb0c8"], { shadow: 0.8 });
      V.dot(...F.P(hx - 0.9, hy - 0.9), WHITE, 0.35);
    }
  }))
});
add("eyes", "cyber", "Optiques cyber", {
  eyes: (V, c) => {
    for (const side of [-1, 1]) {
      brow(V, c, side);
      const F = eyeFrame(V, side);
      const lens = poly(pts(F, [[-2.6, -1.8], [3, -2], [3.2, 1.8], [-2.4, 1.9]]));
      V.fill(lens, ["#000000", "#0a0a14", "#12121e", "#1b1b26", "#24243a", "#33334a"], { flat: B });
      V.fill(ell(...F.P(0.3, 0), 1.5 * F.es, 1.5 * F.es), c.eye, { shadow: 0.8 });
      V.dot(...F.P(0.3, 0), WHITE, 0.4);
      V.line(pts(F, [[-2.2, 1.1], [2.8, 1.1]]), c.eye[LI], 0.3, lens, 160);
    }
  }
});
add("eyes", "spirale", "Spirales", {
  eyes: eyePair((V, c, s) => {
    const F = eyeFrame(V, s);
    V.fill(ell(...F.P(0.2, 0.3), 2.6 * F.es, 2.5 * F.es), ["#3a3040", "#3a3040", "#e8e4ec", "#f4f0f4", "#ffffff", "#ffffff"], { flat: B });
    const sp = [];
    for (let t = 0; t < 3.6 * Math.PI; t += 0.35) sp.push(F.P(0.2 + Math.cos(t) * t * 0.21, 0.3 + Math.sin(t) * t * 0.2));
    V.line(sp, "#3a3040", 0.45);
  })
});

/* ---------- Bouches ---------- */

export const lip = (c) => mix(c.skin[O], "#c0405a", 0.35);
export const mouthAt = (V) => { const [x, y] = V.a("mouth"); return (dx, dy) => [x + dx, y + dy]; };

add("mouth", "sourire", "Sourire", { mouth: (V, c) => { const M = mouthAt(V); V.curveLine([M(-1.6, -0.3), M(0, 0.5), M(1.6, -0.3)], lip(c), 0.45); } });
add("mouth", "neutre", "Neutre", { mouth: (V, c) => { const M = mouthAt(V); V.line([M(-1.1, 0.1), M(1.1, 0.1)], lip(c), 0.45); } });
add("mouth", "ouvert", "Bouche ouverte", {
  mouth: (V, c) => {
    const M = mouthAt(V);
    const m = poly(smooth([M(-1.5, -0.4), M(0, -0.2), M(1.5, -0.4), M(0.9, 1.3), M(0, 1.7), M(-0.9, 1.3)], true, 4));
    V.fill(m, ["#2a0810", "#4a1020", "#6a1a2a", "#8a2434", "#a83040", "#c84050"], { flat: B, outlineColor: lip(c) });
    V.fill(Int(ell(...M(0.1, 1.5), 1.1, 0.7), m), "#ff8a9a", { outline: false });
  }
});
add("mouth", "chat", "Sourire de chat", { mouth: (V, c) => { const M = mouthAt(V); V.curveLine([M(-1.9, -0.4), M(-1, 0.5), M(0, -0.1), M(1, 0.5), M(1.9, -0.4)], lip(c), 0.45); } });
add("mouth", "langue", "Langue tirée", {
  mouth: (V, c) => {
    const M = mouthAt(V);
    V.fill(Int(ell(...M(0.4, 0.6), 0.9, 1.2), rect(...M(-1, 0.1), 3, 3)), ["#6a1020", "#a0283a", "#d8506a", "#ff7a90", "#ff8a9a", "#ffc0c8"], { shadow: 0.6 });
    V.curveLine([M(-1.6, -0.2), M(0, 0.2), M(1.6, -0.2)], lip(c), 0.45);
  }
});
add("mouth", "crocs", "Crocs", {
  mouth: (V, c) => {
    const M = mouthAt(V);
    V.curveLine([M(-1.7, -0.3), M(0, 0.4), M(1.7, -0.3)], lip(c), 0.45);
    V.fill(poly([M(-1.1, 0), M(-0.3, 0.2), M(-0.75, 1.3)]), "#ffffff", { outlineColor: lip(c) });
  }
});
add("mouth", "boude", "Boudeur", { mouth: (V, c) => { const M = mouthAt(V); V.curveLine([M(-1.3, 0.4), M(0, -0.2), M(1.3, 0.4)], lip(c), 0.45); } });

/* ---------- Vêtements : outils ---------- */

// Rampe à partir d'une seule couleur (pour les couleurs fixes : métal, blanc, cuir…).
export const R = (n, lift = 0.35) => [mix(n, "#05030a", 0.82), mix(n, "#0a0612", 0.55), mix(n, "#0a0612", 0.3), mix(n, "#0a0612", 0.14), n, mix(n, "#ffffff", lift)];
export const WHITE_R = ["#3a3a4a", "#8a8aa0", "#c4c4d4", "#dcdce8", "#f4f4fa", "#ffffff"];
export const BLACK_R = ["#000000", "#06060a", "#101018", "#181822", "#22222e", "#3a3a4c"];
export const METAL_R = ["#14141c", "#3a3a4a", "#5a5a6e", "#7c7c92", "#a4a4b8", "#e0e0f0"];
export const GOLD_R = ["#3a2004", "#6a4008", "#a06a12", "#d09a1e", "#ffc83a", "#fff0a0"];

// Bord gauche du torse à la hauteur y.
export function edgeX(y) {
  const P = TORSO_L;
  if (y <= P[0][1]) return P[0][0];
  for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const t = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1]); return P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t; }
  return P[P.length - 1][0];
}

// Corps d'un haut : des épaules jusqu'à `hem`, un peu plus large que le torse (inflate), évasé vers le bas (flare).
export function bodice({ hem = 116, inflate = 1, flare = 0, hemCurve = 1, shoulder = 0 } = {}) {
  const L = [[44.2, 77.6], [40.4, 81 - shoulder], [36.6, 83.2 - shoulder], [34.9 - inflate * 0.4, 87.2]];
  const y0 = 91, n = Math.max(2, Math.ceil((hem - y0) / 3));
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((hem - y0) * i) / n;
    const t = (y - y0) / Math.max(1, hem - y0);
    L.push([Math.min(edgeX(y), 39.6) - inflate - flare * t ** 1.4, y]);
  }
  L.push([L[L.length - 1][0] + 2, hem + hemCurve * 0.6], [CX - 5, hem + hemCurve], [CX, hem + hemCurve]);
  return poly(sym(L.slice(0, -1)));
}
// Point du bras à la fraction t (0 = épaule, 1 = poignet).
export function armAt(t) {
  const P = ARM_L, seg = t < 0.48 ? 0 : 1, u = seg ? (t - 0.48) / 0.52 : t / 0.48;
  return P[seg].map((v, i) => v + (P[seg + 1][i] - v) * u);
}
// Manche gauche jusqu'à t, plus large que le bras de `extra` (+ evase vers le bas).
export function sleeveL(t, extra = 1.2, flare = 0) {
  const pts = [[39.6, 84.8, 3.6 + extra * 0.5]];
  for (const u of [0.15, 0.48, 0.75, 1]) {
    if (u > t && u !== 1) continue;
    const tt = Math.min(u, t), p = armAt(tt);
    pts.push([p[0], p[1], p[2] + extra + flare * tt]);
    if (tt === t) break;
  }
  if (pts.length < 2) pts.push([...armAt(t).slice(0, 2), 3 + extra]);
  return limb(pts);
}
export const sleeves = (t, extra, flare) => both(sleeveL(t, extra, flare));
// Bande (poignet, ourlet) : ellipse à la fin de la manche.
export const cuffL = (t, extra = 1.4, len = 1.6) => { const a = armAt(t), b = armAt(Math.max(0, t - 0.08)); return cap(a[0], a[1], b[0] + (a[0] - b[0]) * (1 - len / 3), b[1] + (a[1] - b[1]) * (1 - len / 3), a[2] + extra); };

export const NECK_CREW = ell(CX, 77, 4.6, 3.4);
export const NECK_V = poly([[43.4, 76], [48.5, 88], [53.1, 76]]);
export const NECK_BOAT = ell(CX, 77.2, 7, 2.8);
export const NECK_SCOOP = ell(CX, 78, 6, 5.6);

// Plis : petits traits d'ombre.
export const folds = (V, ramp, list, clip, w = 0.5) => list.forEach((l) => V.curveLine(l, ramp[SH], w, clip));
export const ELBOW_FOLDS = [[[31, 101], [33.6, 102.6]], [[30.6, 104], [33.2, 105]], [[65.5, 101], [62.9, 102.6]], [[65.9, 104], [63.3, 105]]];
export const WAIST_FOLDS = [[[40.5, 106], [43, 110]], [[56, 106], [53.5, 110]]];

/* ---------- Hauts ---------- */

add("top", "tshirt", "T-shirt", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 117 }), NECK_CREW);
    V.fill(body, c.top);
    const sl = sleeves(0.33, 1.4, 0.6);
    V.fill(sl, c.top);
    V.curveLine([[43.6, 77.4], [48.5, 81.2], [52.9, 77.4]], c.top[O], 0.5);
    V.fill(ell(CX, 93, 3.4, 3), c.top[LI], { outline: false, alpha: 200 });
    V.fill(ell(CX, 93, 1.8, 1.6), c.top[SH], { outline: false });
    folds(V, c.top, WAIST_FOLDS, body);
  }
});

const TANK = Dif(bodice({ hem: 115, inflate: 0.6 }), both(ell(35.3, 86.5, 4.2, 7.2)), NECK_SCOOP);
add("top", "debardeur", "Débardeur", {
  top: (V, c) => {
    V.fill(TANK, c.top);
    V.line([[40, 110], [56.5, 110]], c.top[SH], 0.4, TANK);
    folds(V, c.top, WAIST_FOLDS, TANK);
  }
});

add("top", "mariniere", "Marinière", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 118 }), NECK_BOAT), sl = sleeves(0.78, 1.2);
    V.fill(body, WHITE_R); V.fill(sl, WHITE_R);
    for (let y = 84; y < 118; y += 3) {
      V.line([[25, y], [72, y]], c.top[B], 0.95, body);
      V.line([[22, y - 2], [44, y + 4]], c.top[B], 0.85, sl);
      V.line([[74, y - 2], [52, y + 4]], c.top[B], 0.85, sl);
    }
    V.curveLine([[41.2, 77.6], [48.5, 80], [55.3, 77.6]], WHITE_R[O], 0.5);
    folds(V, WHITE_R, ELBOW_FOLDS, sl);
  }
});

const HOOD = curve([[38.2, 83], [37.4, 78.5], [40.6, 76.4], [48.5, 76], [55.9, 76.4], [59.1, 78.5], [58.3, 83], [48.5, 85]]);
add("top", "sweat", "Sweat à capuche", {
  top: (V, c) => {
    V.fill(HOOD, c.top, { shadow: 1.5 });
    const body = Dif(bodice({ hem: 124, inflate: 1.6 }), ell(CX, 76.4, 4.4, 3.2));
    V.fill(body, c.top);
    V.fill(rect(34, 120.5, 28.5, 3.8), c.top, { shadow: 1, light: 0.6 });
    const sl = sleeves(0.95, 1.9, 0.4);
    V.fill(sl, c.top);
    V.fill(both(cuffL(1, 1.4)), c.top, { shadow: 0.8 });
    const pocket = poly([[41, 120.5], [42.5, 109], [54, 109], [55.5, 120.5]]);
    V.fill(pocket, c.top, { light: 0.6, shadow: 0.9 });
    V.curveLine([[43.6, 79.5], [48.5, 81.6], [52.9, 79.5]], c.top[O], 0.6);
    V.line([[45.8, 81], [45.2, 92]], WHITE_R[SH], 0.45); V.line([[50.7, 81], [51.3, 92]], WHITE_R[SH], 0.45);
    V.dot(45.2, 92.4, WHITE_R[B], 0.5); V.dot(51.3, 92.4, WHITE_R[B], 0.5);
    folds(V, c.top, ELBOW_FOLDS, sl);
  }
});

add("top", "uniforme", "Uniforme", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 114 }), NECK_V);
    V.fill(body, WHITE_R);
    const sl = sleeves(0.95, 1.2);
    V.fill(sl, WHITE_R);
    V.fill(both(cuffL(0.97, 1.3, 2)), c.top, { shadow: 0.8 });
    // grand col marin
    const collar = Dif(poly(sym([[43, 76.5], [38.6, 80.6], [35.6, 84.5], [37.5, 89.5], [42.5, 89.5], [48.5, 96]])), NECK_V);
    V.fill(collar, c.top, { shadow: 1.2 });
    V.line([[39, 87.8], [44, 87.8], [48.5, 92.4]], WHITE_R[B], 0.45, collar);
    V.line([[57.5, 87.8], [52.5, 87.8], [48.5, 92.4]], WHITE_R[B], 0.45, collar);
    // foulard
    const tie = ["#3a0010", "#6a0a20", "#a01830", "#c8243c", "#e8344c", "#ff7a8a"];
    V.fill(poly([[45.5, 93.5], [51, 93.5], [52.5, 102], [48.5, 99.5], [44, 102]]), tie, { shadow: 0.9 });
    V.fill(ell(48.5, 94.2, 1.9, 1.6), tie, { shadow: 0.6 });
    folds(V, WHITE_R, [...WAIST_FOLDS, ...ELBOW_FOLDS], body);
  }
});

add("outfit", "kimono", "Kimono", {
  outfit: (V, c) => {
    const body = bodice({ hem: 178, inflate: 1.4, flare: 3, hemCurve: 0.3 });
    V.fill(body, c.outfit, { shadow: 2.8 });
    // manches larges qui tombent
    const sl = both(curve([[39.6, 83.4], [33, 86], [27.4, 100], [21.4, 118], [20.6, 130], [31, 131], [33.6, 118], [36.4, 102], [40, 92]]));
    V.fill(sl, c.outfit, { shadow: 2.4 });
    // col croisé
    V.fill(poly([[44, 77], [46.2, 77], [52, 99], [50, 101]]), WHITE_R, { shadow: 0.6 });
    V.fill(poly([[52.6, 77], [54.6, 77], [46.5, 102], [44.6, 100]]), c.outfit[LI] === c.outfit[B] ? WHITE_R : R(c.outfit[LI], 0.3), { shadow: 0.6 });
    V.line([[54, 78], [45.4, 101.5], [44, 178]], c.outfit[O], 0.55, body);
    // obi
    V.fill(rect(37.2, 102, 22.2, 7), GOLD_R, { shadow: 1.2 });
    V.line([[37.5, 105.5], [59, 105.5]], "#ff5a3a", 0.6);
    // motif de fleurs
    for (const [x, y] of [[41, 125], [53, 140], [44, 158], [56, 165], [24.6, 122], [71, 125]]) {
      V.dot(x, y, c.outfit[LI], 1.1); V.dot(x, y, "#ffffff", 0.35);
    }
    folds(V, c.outfit, [[[45, 112], [45.5, 176]], [[52, 112], [53.5, 176]]], body);
  }
});

add("top", "techwear", "Veste techwear", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 124, inflate: 1.8 }), poly([[46.2, 76], [47.4, 124], [49.2, 124], [50.4, 76]]));
    V.fill(body, BLACK_R);
    const sl = sleeves(1, 2);
    V.fill(sl, BLACK_R);
    // col montant
    V.fill(both(poly([[43, 74], [46.6, 75], [46.6, 82], [41.6, 81.4]])), BLACK_R, { light: 0.6 });
    // sangles et liserés de couleur
    const acc = c.top;
    V.line([[37.5, 90], [58.5, 112]], acc[B], 0.9, body);
    V.fill(rect(46.6, 99.6, 3.8, 3.2), METAL_R, { shadow: 0.6 });
    V.line([[36.2, 118], [46.4, 118]], acc[B], 0.6); V.line([[50.4, 118], [60.4, 118]], acc[B], 0.6);
    for (const s of [-1, 1]) { const p = armAt(0.7); V.line([[s < 0 ? p[0] - 3 : 96 - p[0] - 3, p[1]], [s < 0 ? p[0] + 3 : 96 - p[0] + 3, p[1] + 1]], acc[B], 0.7, sl); }
    V.fill(both(rect(37.5, 104, 4.5, 6)), BLACK_R, { light: 0.5 });
    V.line([[46.6, 78], [46.6, 122]], acc[SH], 0.4);
    folds(V, BLACK_R, ELBOW_FOLDS.map((l) => l), sl);
  }
});

add("top", "trench", "Trench-coat", {
  top: (V, c) => {
    const body = bodice({ hem: 168, inflate: 2, flare: 4.5, hemCurve: 0.4 });
    V.fill(body, c.top, { shadow: 2.8 });
    const sl = sleeves(0.97, 2);
    V.fill(sl, c.top);
    V.fill(both(cuffL(0.95, 2.2, 1.4)), c.top, { flat: SH });
    // revers et col
    V.fill(both(poly([[43.2, 76], [38.8, 81], [41.2, 88], [44.6, 98], [47.6, 98]])), c.top, { light: 0.8, shadow: 1 });
    V.fill(poly([[44.6, 79], [48.5, 97], [51.9, 79], [48.5, 84]]), WHITE_R, { shadow: 0.6 });
    // ceinture et boutons
    V.fill(rect(34.3, 104, 27.9, 3.2), c.top, { flat: D });
    V.fill(rect(46.3, 103.6, 3.9, 4), GOLD_R, { flat: B });
    for (const y of [92, 100, 116, 124]) { V.dot(44.6, y, c.top[K], 0.6); V.dot(51.9, y, c.top[K], 0.6); }
    V.line([[48.5, 98], [48.5, 168]], c.top[O], 0.5, body);
    folds(V, c.top, [[[42, 130], [40, 166]], [[55, 130], [57, 166]], ...ELBOW_FOLDS], body);
  }
});

add("outfit", "robe", "Robe", {
  outfit: (V, c) => {
    const skirt = curve([[39.5, 106], [56.9, 106], [60, 120], [66, 146], [60, 150.5], [48.5, 149], [36.5, 150.5], [30.5, 146], [36.5, 120]]);
    V.fill(skirt, c.outfit, { shadow: 2.4 });
    for (const x of [-9, -4.5, 0, 4.5, 9]) V.curveLine([[CX + x * 0.45, 108], [CX + x * 1.25, 148]], c.outfit[SH], 0.5, skirt);
    const body = Dif(bodice({ hem: 108, inflate: 0.4 }), NECK_SCOOP, both(ell(35.6, 86, 3.4, 6)));
    V.fill(body, c.outfit);
    V.fill(both(ell(36.6, 85.4, 3.6, 3.2)), c.outfit, { shadow: 1 });   // manches ballon
    V.fill(rect(38.6, 105.2, 19.3, 2.8), WHITE_R, { shadow: 0.8 });
    V.fill(U(ell(45.8, 106.4, 2.5, 1.8), ell(50.7, 106.4, 2.5, 1.8)), WHITE_R, { shadow: 0.8 });
    V.fill(ell(48.5, 106.5, 1.1, 1.3), WHITE_R, { flat: SH });
    V.line([[30.8, 147.6], [48.5, 147], [65.7, 147.6]], WHITE_R[B], 0.6, skirt);
  }
});

add("top", "armure", "Armure de chasseur", {
  top: (V, c) => {
    const LEATHER = R("#6a4428", 0.3);
    const body = Dif(bodice({ hem: 120, inflate: 1.4 }), NECK_CREW);
    V.fill(body, LEATHER);
    V.fill(sleeves(0.95, 1.3), LEATHER);
    // plastron
    const plate = poly(smooth([[39, 84], [48.5, 82.5], [57.5, 84], [57, 96], [53, 104], [48.5, 106], [43.5, 104], [39.5, 96]], true, 4));
    V.fill(plate, METAL_R, { shadow: 2 });
    V.line([[48.5, 84], [48.5, 105]], METAL_R[SH], 0.5, plate);
    V.fill(poly([[46.5, 92], [48.5, 89.5], [50, 92], [48.5, 95.5]]), c.top, { shadow: 0.6 });
    // épaulières
    for (const s of [-1, 1]) {
      const p = s < 0 ? ell(35.6, 85, 5.2, 4.2) : ell(60.9, 85, 5.2, 4.2);
      V.fill(p, METAL_R, { shadow: 1.6 });
      V.line(s < 0 ? [[31.4, 87], [39.6, 84]] : [[65.1, 87], [56.9, 84]], c.top[B], 0.6, p);
    }
    // brassards et ceinture à tassettes
    V.fill(both(cap(...armAt(0.78).slice(0, 2), ...armAt(0.98).slice(0, 2), 3.3)), METAL_R, { shadow: 1 });
    V.fill(rect(37, 107, 22.5, 3.4), c.top, { shadow: 1 });
    V.fill(rect(46.6, 106.6, 3.4, 4.2), GOLD_R, { flat: B });
    for (const x of [37.6, 43, 48.4, 53.8]) V.fill(poly([[x, 110.4], [x + 5, 110.4], [x + 4.4, 121], [x + 0.6, 121]]), METAL_R, { shadow: 1 });
  }
});

add("outfit", "netrunner", "Combinaison netrunner", {
  outfit: (V, c) => {
    const suitR = ["#000000", "#05050c", "#0c0c18", "#141424", "#1c1c30", "#30304a"];
    const legs = both(limb([[41, 134, 6.4], [41.2, 152, 5.2], [40.6, 168, 5.2], [40.8, 183, 3.6]]));
    V.fill(legs, suitR);
    V.fill(Dif(bodice({ hem: 138, inflate: 0.5 }), ell(CX, 75.6, 4, 2.6)), suitR);
    V.fill(sleeves(1, 0.7), suitR);
    // circuits lumineux
    const g = c.outfit[B], gl = c.outfit[LI];
    const L = (p) => { V.line(p, g, 0.5); V.line(mx(p), g, 0.5); };
    L([[45.4, 80], [43, 86], [43, 98], [40.2, 104], [40.2, 118], [42.6, 130], [42.6, 160], [41.2, 182]]);
    L([[39.8, 86], [35.2, 96], [30.6, 108], [26.6, 120]]);
    L([[43, 92], [46, 95], [46, 108]]);
    for (const p of [[46, 108], [42.6, 140], [35.2, 96]]) { V.dot(p[0], p[1], gl, 0.7); V.dot(96 - p[0], p[1], gl, 0.7); }
    // col et module cervical
    V.fill(rect(44.2, 78.4, 8.2, 2.4), METAL_R, { shadow: 0.6 });
    V.dot(48.5, 79.6, gl, 0.6);
  }
});

/* ---------- Bas ---------- */

// Haut des hanches (de la taille à l'entrejambe), un peu plus large que le corps.
export const HIPS = poly(sym([[39.4, 103], [38.6, 109], [36.6, 113], [34.6, 117], [33.4, 122], [32.6, 127], [32.8, 130.6], [40, 132.4], [46.6, 131.8], [48.5, 130.8]].slice(0, -1)));
// Jambe de pantalon gauche jusqu'à y (largeur en plus : extra).
export const pantLeg = (yEnd, extra = 1.2, flare = 0) => limb([[40.2, 127, 7.2 + extra * 0.5], [42, 150, 5.2 + extra], [40.6, 165, 5 + extra + flare * 0.4], [40.2, Math.max(166, yEnd), 3.6 + extra + flare]].filter((p, i) => i < 3 || yEnd > 166));
export const skirt = (hem, flare, curveHem = 1.6) => curve([[39.4, 102.5], [57.1, 102.5], [60 + flare * 0.15, 112], [63 + flare, hem - 1], [48.5, hem + curveHem], [33.5 - flare, hem - 1], [36.5 - flare * 0.15, 112]]);
export const GAP = poly([[47.4, 131.2], [49.1, 131.2], [49.6, 200], [46.9, 200]]);
export const belt = (V, ramp, buckle = METAL_R) => { V.fill(rect(38.6, 102, 19.3, 2.6), ramp, { flat: SH }); V.fill(rect(46.5, 101.6, 3.6, 3.4), buckle, { flat: B }); };

add("bottom", "aucun", "Rien", {});
add("bottom", "short", "Short", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(Int(pantLeg(142, 1.8), rect(30, 118, 20, 20.5)))), GAP);
    V.fill(s, c.bottom);
    V.line([[48.5, 108], [48.5, 132]], c.bottom[SH], 0.45, s);
    belt(V, c.bottom);
  }
});
add("bottom", "jupe", "Jupe", {
  bottom: (V, c) => { const s = skirt(132, 3); V.fill(s, c.bottom, { shadow: 2.4 }); folds(V, c.bottom, [[[44, 110], [42, 131]], [[52.5, 110], [54.5, 131]]], s); V.fill(rect(39, 102, 18.6, 2.4), c.bottom, { flat: D }); }
});
add("bottom", "plissee", "Jupe plissée", {
  bottom: (V, c) => {
    const s = skirt(134, 4.4, 0.6);
    V.fill(s, c.bottom, { shadow: 1.6 });
    for (let i = -4; i <= 4; i++) V.line([[CX + i * 2.1, 108], [CX + i * 3.2, 135]], c.bottom[i % 2 ? D : SH], 0.5, s);
    V.line([[33.5, 131.5], [63, 131.5]], c.bottom[LI], 0.5, s);
    V.fill(rect(39, 102, 18.6, 2.4), c.bottom, { flat: D });
  }
});
add("bottom", "pantalon", "Pantalon", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(186, 0.9))), GAP);
    V.fill(s, c.bottom);
    folds(V, c.bottom, [[[41, 148], [43, 151]], [[55.5, 148], [53.5, 151]], [[38.5, 178], [41.5, 180]], [[58, 178], [55, 180]]], s);
    V.line([[48.5, 108], [48.5, 136]], c.bottom[SH], 0.45, s);
    belt(V, c.bottom);
  }
});
add("bottom", "cargo", "Cargo", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(184, 1.8, 0.6))), GAP);
    V.fill(s, c.bottom);
    const pk = both(rect(33.6, 140, 5.6, 7.2));
    V.fill(pk, c.bottom, { shadow: 0.8, light: 0.6 });
    V.fill(both(rect(33.6, 140, 5.6, 1.8)), c.bottom, { flat: SH });
    folds(V, c.bottom, [[[39, 156], [43.5, 158]], [[57.5, 156], [53, 158]], [[38, 176], [42, 178]], [[58.5, 176], [54.5, 178]]], s);
    V.fill(both(ell(40.6, 182.4, 5.4, 1.8)), c.bottom, { flat: SH });
    belt(V, BLACK_R);
  }
});
add("bottom", "jupe-neon", "Jupe néon", {
  bottom: (V, c) => {
    const s = skirt(130, 2.2, 0.4);
    V.fill(s, BLACK_R, { shadow: 1.6 });
    V.line([[35.6, 128.8], [60.9, 128.8]], c.bottom[B], 0.8, s);
    V.line([[39.4, 108.5], [57.1, 108.5]], c.bottom[B], 0.6, s);
    for (const x of [42, 48.5, 54.5]) V.line([[x, 112], [x + (x - CX) * 0.2, 126]], c.bottom[LI], 0.4, s, 170);
    V.fill(both(rect(36.2, 129.4, 1.2, 4.6)), METAL_R, { flat: B });
  }
});

/* ---------- Chaussures ---------- */

// Chaussure gauche (y de l'ouverture → sol), avec semelle.
export const shoeL = (top = 186, toe = 1) => curve([[37, top], [43.6, top], [44.8, 190], [46.6 + toe, 193], [46.2 + toe, 196.6], [36, 196.6], [35.2, 193.2], [36, 189]]);
export const SOLE_L = rect(35.2, 195.2, 12, 1.6);
export const boot = (top) => U(limb([[40.5, top, 5.3], [40.4, 176, 4.4], [40.6, 186, 3.8]]), shoeL(184));

add("shoes", "baskets", "Baskets", {
  shoes: (V, c) => {
    V.fill(both(limb([[40.6, 178, 3.6], [40.7, 186, 3.1]])), WHITE_R, { shadow: 1 });   // chaussettes
    const s = both(shoeL(184.5, 1.2));
    V.fill(s, c.shoes);
    V.fill(both(rect(35.1, 194.4, 13.2, 2.4)), WHITE_R, { shadow: 0.8, light: 0.5 });
    V.fill(both(ell(43.8, 192.8, 1.5, 1.2)), WHITE_R, { flat: B, outline: false });
    for (const y of [186.4, 188.4, 190.2]) V.line([[38.6, y], [43, y + 0.5]], WHITE_R[B], 0.45, s);
    V.line([[37.2, 184.8], [37.2, 186], [44, 186]], c.shoes[O], 0.4);
  }
});
add("shoes", "bottes", "Bottes", {
  shoes: (V, c) => {
    const s = both(boot(160));
    V.fill(s, c.shoes, { shadow: 2 });
    V.fill(both(ell(40.5, 160.4, 5.8, 1.8)), c.shoes, { flat: D });
    V.fill(both(SOLE_L), BLACK_R, { flat: B });
    folds(V, c.shoes, [[[37, 172], [39.6, 173]], [[37.4, 178], [40, 179]]], s);
  }
});
add("shoes", "mocassins", "Mocassins", {
  shoes: (V, c) => {
    const s = both(shoeL(188.6, 0.6));
    V.fill(s, c.shoes);
    V.fill(both(SOLE_L), BLACK_R, { flat: SH });
    V.fill(both(rect(38.6, 189.2, 5, 1.4)), c.shoes, { flat: D });
    V.dot(41.1, 189.9, GOLD_R[B], 0.5); V.dot(96 - 41.1, 189.9, GOLD_R[B], 0.5);
  }
});
add("shoes", "geta", "Geta", {
  shoes: (V, c) => {
    const WOOD = R("#b07a4a", 0.25);
    V.fill(both(rect(35.4, 194.2, 11.6, 1.4)), WOOD, { flat: B });
    V.fill(both(U(rect(36.4, 195.6, 2.4, 2.4), rect(43.4, 195.6, 2.4, 2.4))), WOOD, { flat: SH });
    V.fill(both(rect(35.4, 194.2, 11.6, 0.5)), WOOD, { flat: LI, outline: false });
    V.line([[37, 191.6], [41.4, 188.4], [45.4, 192]], c.shoes[B], 0.8);
    V.line(mx([[37, 191.6], [41.4, 188.4], [45.4, 192]]), c.shoes[B], 0.8);
  }
});
add("shoes", "neon", "Bottes néon", {
  shoes: (V, c) => {
    const s = both(boot(166));
    V.fill(s, BLACK_R, { shadow: 1.6 });
    V.fill(both(rect(35, 194.6, 12.8, 2)), c.shoes, { flat: B });
    V.line([[35.6, 167.4], [45.6, 167.4]], c.shoes[B], 0.6); V.line(mx([[35.6, 167.4], [45.6, 167.4]]), c.shoes[B], 0.6);
    V.line([[36.4, 170], [36.6, 192]], c.shoes[LI], 0.45, s); V.line(mx([[36.4, 170], [36.6, 192]]), c.shoes[LI], 0.45, s);
    V.fill(both(rect(41.2, 178, 2.4, 2.4)), METAL_R, { flat: B });
  }
});
add("shoes", "pieds-nus", "Pieds nus", {
  shoes: (V, c) => { for (const x of [38.2, 40, 41.8, 43.4]) { V.line([[x + 1.4, 195.6], [x + 1.6, 196.4]], c.skin[SH], 0.4); V.line(mx([[x + 1.4, 195.6], [x + 1.6, 196.4]]), c.skin[SH], 0.4); } }
});

/* ---------- Accessoires de tête ---------- */
// c.crown = [haut de la coiffure, demi-largeur] : les accessoires se posent dessus.

export const crownOf = (c) => { const [top, w] = c.crown; return { top, w, x0: HX - w, x1: HX + w }; };

add("head", "aucun", "Rien", {});
add("head", "noeud", "Nœud", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const x = HX + w * 0.62, y = top + 6;
    const bow = U(poly([[x, y], [x - 4.6, y - 3.4], [x - 4.8, y + 3.2]]), poly([[x, y], [x + 4.6, y - 3.4], [x + 4.8, y + 3.2]]));
    V.fill(bow, c.head, { shadow: 1.2 });
    V.fill(ell(x, y, 1.4, 1.5), c.head, { flat: SH });
    V.fill(U(poly([[x - 0.6, y + 1], [x - 2.4, y + 6.4], [x - 0.6, y + 5.6]]), poly([[x + 0.6, y + 1], [x + 2.4, y + 6.4], [x + 0.6, y + 5.6]])), c.head, { shadow: 0.6 });
  }
});
export const earsAt = (c, dx, dy) => { const { top, w } = crownOf(c); return [HX - w * dx, top + dy]; };
add("head", "chat", "Oreilles de chat", {
  head: (V, c) => {
    const [x, y] = earsAt(c, 0.62, 4.5);
    const ear = poly([[x - 4.2, y + 2.4], [x - 2.2, y - 7], [x + 3.6, y + 0.6]]);
    V.fill(both(ear), c.head, { shadow: 1.2 });
    V.fill(both(poly([[x - 2.6, y + 1], [x - 1.8, y - 4], [x + 1.4, y + 0.2]])), "#ffb0c4", { outline: false });
  }
});
add("head", "lapin", "Oreilles de lapin", {
  head: (V, c) => {
    const [x, y] = earsAt(c, 0.35, 3);
    const ear = curve([[x - 2.6, y + 1.5], [x - 4.6, y - 9], [x - 3.4, y - 18], [x - 0.6, y - 18.6], [x + 1, y - 9], [x + 1, y + 1]]);
    V.fill(both(ear), c.head, { shadow: 1.6 });
    V.fill(both(curve([[x - 2.1, y - 1], [x - 3, y - 9], [x - 2.3, y - 15.6], [x - 1.2, y - 15.6], [x - 0.6, y - 9], [x - 0.5, y - 1]])), "#ffb0c4", { outline: false });
  }
});
add("head", "cornes", "Cornes", {
  head: (V, c) => {
    const [x, y] = earsAt(c, 0.5, 6);
    const horn = curve([[x - 1.6, y + 1.6], [x - 3.6, y - 3], [x - 6.6, y - 6.6], [x - 6.2, y - 9.4], [x - 4.4, y - 5.6], [x + 1.6, y - 1.6], [x + 2, y + 1.6]]);
    V.fill(both(horn), ["#100008", "#2a0614", "#4a0a1e", "#6a1028", "#8a1a34", "#c04a60"], { shadow: 1.2 });
    V.curveLine([[x - 1, y - 0.6], [x - 3.4, y - 3.2]], "#c04a60", 0.4); V.curveLine(mx([[x - 1, y - 0.6], [x - 3.4, y - 3.2]]), "#c04a60", 0.4);
  }
});
add("head", "aureole", "Auréole", {
  head: (V, c) => {
    const { top } = crownOf(c);
    const ring = Dif(ell(HX, top - 3.4, 8.4, 2.4), ell(HX, top - 3.4, 6.4, 1.2));
    V.fill(ell(HX, top - 3.4, 10, 3.6), "#fff6a0", { outline: false, alpha: 60 });
    V.fill(ring, GOLD_R, { lightDir: [0, -1], outlineColor: "#c08a1e" });
  }
});
add("head", "couronne", "Couronne", {
  head: (V, c) => {
    const { top } = crownOf(c);
    const y = top + 2.6;
    const cr = poly([[40.6, y + 1], [40.2, y - 5], [43, y - 2.4], [44.8, y - 7], [48.5, y - 3], [51.7, y - 7], [53.5, y - 2.4], [56.3, y - 5], [55.9, y + 1]]);
    V.fill(cr, GOLD_R, { shadow: 1.4 });
    V.fill(rect(40.6, y - 0.8, 15.3, 1.6), GOLD_R, { flat: SH });
    for (const [x, col] of [[44.2, "#ff2a6d"], [48.5, "#00f0ff"], [52.3, "#3dff9a"]]) V.dot(x, y, col, 0.65);
    for (const x of [40.2, 44.8, 51.7, 56.3]) V.dot(x, x === 44.8 || x === 51.7 ? y - 7 : y - 5, "#fff0a0", 0.5);
  }
});
add("head", "casque", "Casque audio", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const band = Dif(ell(HX, 63, w + 1.4, 63 - top + 1.4), ell(HX, 63, w - 0.2, 63 - top - 0.4), rect(20, 61, 60, 40));
    V.fill(band, c.head, { shadow: 1 });
    for (const s of [-1, 1]) {
      const x = HX + s * (w + 0.6);
      V.fill(ell(x, 66, 3, 4.2), BLACK_R, { shadow: 1 });
      V.fill(ell(x + s * 0.8, 66, 2, 3.4), c.head, { shadow: 1 });
      V.dot(x + s * 1, 65, c.head[LI], 0.5);
    }
  }
});
add("head", "casquette", "Casquette", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const dome = Int(ell(HX, top + 9.6, w + 0.6, 10.2), rect(20, top - 2, 60, 12.2));
    V.fill(curve([[HX - 4, top + 8.6], [HX + 10, top + 7.6], [HX + w + 7, top + 10.2], [HX + 6, top + 11.4], [HX - 4, top + 10.6]]), c.head, { shadow: 0.8 });
    V.fill(dome, c.head, { shadow: 1.8 });
    V.line([[HX, top], [HX, top + 9]], c.head[SH], 0.45, dome);
    V.dot(HX, top + 0.4, c.head[D], 0.6);
    V.fill(ell(HX - w * 0.3, top + 5.2, 2.4, 1.8), WHITE_R, { flat: B });
  }
});
add("head", "bonnet", "Bonnet", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const dome = curve([[HX - w - 0.8, top + 11.6], [HX - w + 0.4, top + 3], [HX - 3, top - 2.6], [HX + 6, top - 1.6], [HX + w + 0.6, top + 4], [HX + w + 0.8, top + 11.6]]);
    V.fill(dome, c.head, { shadow: 2 });
    for (let x = HX - w; x < HX + w; x += 2) V.line([[x, top], [x, top + 10]], c.head[SH], 0.4, dome);
    V.fill(rect(HX - w - 1.2, top + 9.6, 2 * w + 2.4, 3.6), c.head, { shadow: 1, light: 0.6 });
    V.fill(ell(HX + 4, top - 2.8, 3, 2.8), WHITE_R, { shadow: 0.8 });
  }
});
add("head", "sorciere", "Chapeau de sorcière", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const y = top + 8.5;
    V.fill(ell(HX, y, w + 9, 3), c.head, { shadow: 1.2 });
    const cone = curve([[HX - w + 1, y], [HX - 5, y - 10], [HX - 2, y - 18], [HX + 6, y - 24], [HX + 9.5, y - 22.6], [HX + 4.4, y - 18], [HX + 6, y - 9], [HX + w - 1, y]]);
    V.fill(cone, c.head, { shadow: 2 });
    V.fill(Int(cone, rect(20, y - 4.2, 60, 3)), ["#2a0a3a", "#4a1a6a", "#7a3ab0", "#a060e0", "#c48aff", "#e8d0ff"], { flat: B });
    V.fill(rect(HX + 1.6, y - 4.6, 3.4, 3.8), GOLD_R, { flat: B });
  }
});
add("head", "antennes", "Antennes cyber", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    for (const s of [-1, 1]) {
      const bx = HX + s * w * 0.5, by = top + 3;
      V.line([[bx, by], [bx + s * 3, by - 7], [bx + s * 5.6, by - 10.4]], METAL_R[SH], 0.7);
      V.fill(ell(bx + s * 5.6, by - 11, 1.5, 1.5), c.head, { shadow: 0.6 });
      V.dot(bx + s * 5.2, by - 11.4, "#ffffff", 0.35);
      V.fill(ell(bx, by + 0.6, 2, 1.3), METAL_R, { shadow: 0.6 });
    }
  }
});
add("head", "fleur", "Fleur", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const x = HX - w * 0.7, y = top + 9;
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; V.fill(ell(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.7, 1.7), c.head, { shadow: 0.7 }); }
    V.fill(ell(x, y, 1.2, 1.2), GOLD_R, { shadow: 0.5 });
    V.fill(poly([[x + 2, y + 2], [x + 5.2, y + 3.4], [x + 3, y + 4.6]]), R("#3aa860"), { shadow: 0.5 });
  }
});

/* ---------- Visage ---------- */

export const EYES_Y = (V) => (V.a("eyeL")[1] + V.a("eyeR")[1]) / 2;
add("face", "aucun", "Rien", {});
add("face", "lunettes", "Lunettes rondes", {
  face: (V, c) => {
    const es = V.a("es");
    for (const k of ["eyeL", "eyeR"]) { const [x, y] = V.a(k); V.fill(Dif(ell(x, y + 0.3, 3.9 * es, 3.6 * es), ell(x, y + 0.3, 3.3 * es, 3 * es)), c.face, { outline: false, flat: SH }); V.fill(ell(x, y + 0.3, 3.3 * es, 3 * es), "#cfe8ff", { outline: false, alpha: 50 }); V.line([[x - 1.6 * es, y - 1 * es], [x - 0.6 * es, y - 1.8 * es]], "#ffffff", 0.35, null, 150); }
    const [xl, y] = V.a("eyeL"), [xr] = V.a("eyeR");
    V.line([[xl + 3.6 * es, y - 0.5], [xr - 3.6 * es, y - 0.5]], c.face[SH], 0.5);
  }
});
add("face", "soleil", "Lunettes de soleil", {
  face: (V, c) => {
    const es = V.a("es");
    for (const k of ["eyeL", "eyeR"]) { const [x, y] = V.a(k); const lens = poly([[x - 3.8 * es, y - 2], [x + 3.8 * es, y - 2], [x + 3.2 * es, y + 1.6 * es], [x - 3 * es, y + 2.2 * es]]); V.fill(lens, BLACK_R, { outlineColor: c.face[O], lightDir: [-1, -0.2], light: 1.4 }); V.line([[x - 2 * es, y - 0.6], [x - 0.6 * es, y + 1.2 * es]], c.face[LI], 0.4, lens, 180); }
    const [xl, y] = V.a("eyeL"), [xr] = V.a("eyeR");
    V.line([[xl + 3.6 * es, y - 1.4], [xr - 3.6 * es, y - 1.4]], c.face[B], 0.6);
  }
});
add("face", "visiere", "Visière cyber", {
  face: (V, c) => {
    const y = EYES_Y(V), [xl] = V.a("eyeL"), [xr] = V.a("eyeR"), es = V.a("es");
    const vis = poly([[xl - 5 * es, y - 2.6], [xr + 5 * es, y - 2.6], [xr + 4.6 * es, y + 1.6], [HX, y + 2.6], [xl - 4.6 * es, y + 1.6]]);
    V.fill(vis, c.face, { outlineColor: "#101018", lightDir: [0, -1], shadow: 1.4 });
    V.line([[xl - 3 * es, y - 0.2], [xr + 3 * es, y - 0.2]], "#ffffff", 0.35, vis, 170);
    V.fill(both(rect(35.4, y - 1.6, 2, 3.2)), METAL_R, { flat: B });
  }
});
add("face", "masque", "Masque", {
  face: (V, c) => {
    const [mx0, my] = V.a("mouth");
    const m = curve([[39.6, my - 3.6], [HX, my - 4.4], [56.9, my - 3.6], [56, my + 1.6], [HX, my + 4.6], [40.5, my + 1.6]]);
    V.fill(m, c.face, { shadow: 1.4 });
    for (const dy of [-1.4, 0.6]) V.line([[42, my + dy], [54.5, my + dy]], c.face[SH], 0.4, m);
    V.line([[39.8, my - 2.6], [37.6, my - 5]], c.face[SH], 0.4); V.line([[56.7, my - 2.6], [58.9, my - 5]], c.face[SH], 0.4);
  }
});
add("face", "bandeau", "Cache-œil", {
  face: (V, c) => {
    const [x, y] = V.a("eyeR"), es = V.a("es");
    V.line([[36.5, y - 5.5], [x, y], [60, y + 3]], c.face[D], 0.6);
    V.fill(ell(x + 0.3, y + 0.4, 3.4 * es, 3.1 * es), c.face, { shadow: 1 });
    V.dot(x - 0.6, y - 0.6, c.face[LI], 0.4);
  }
});
add("face", "pansement", "Pansement", {
  face: (V, c) => {
    const [x, y] = V.a("eyeL");
    const p = poly([[x - 1.6, y + 3.4], [x + 2.2, y + 2.4], [x + 2.7, y + 4.2], [x - 1.1, y + 5.2]]);
    V.fill(p, ["#6a4a3a", "#9a6a52", "#c89a7a", "#e8bc98", "#f4d4b4", "#fff0e0"], { flat: B });
    V.fill(Int(p, rect(x - 0.1, y + 2, 1.4, 4)), "#f8e8d8", { outline: false });
  }
});
add("face", "peinture", "Peintures de guerre", {
  face: (V, c) => {
    for (const k of ["eyeL", "eyeR"]) {
      const [x, y] = V.a(k), s = k === "eyeL" ? -1 : 1;
      V.line([[x - s * 0.5, y + 3.2], [x + s * 2.2, y + 3.6]], c.face[B], 0.7);
      V.line([[x - s * 0.2, y + 4.6], [x + s * 2, y + 5]], c.face[B], 0.7);
    }
    V.line([[HX, 52], [HX, 55.5]], c.face[B], 0.6);
  }
});

/* ---------- Dos ---------- */

add("back", "aucun", "Rien", {});
const WING_ANGEL = curve([[44, 92], [36, 78], [24, 66], [10, 60], [4, 66], [6, 78], [4, 88], [9, 96], [7, 104], [13, 112], [12, 120], [20, 126], [26, 120], [32, 112], [40, 104]]);
add("back", "ange", "Ailes d'ange", {
  back: (V, c) => {
    const w = both(WING_ANGEL);
    V.fill(w, WHITE_R, { shadow: 3 });
    for (const [a, b] of [[[34, 80], [8, 70]], [[34, 88], [7, 84]], [[34, 96], [9, 100]], [[34, 104], [13, 116]], [[36, 108], [21, 124]]]) {
      V.curveLine([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2], b], WHITE_R[SH], 0.5, w);
      V.curveLine(mx([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2], b]), WHITE_R[SH], 0.5, w);
    }
    V.curveLine([[42, 90], [26, 70], [10, 62]], "#ffe680", 0.5, w); V.curveLine(mx([[42, 90], [26, 70], [10, 62]]), "#ffe680", 0.5, w);
  }
});
const WING_BAT = poly([[44, 94], [30, 72], [14, 60], [4, 62], [8, 72], [6, 86], [12, 84], [12, 98], [18, 94], [20, 108], [26, 102], [30, 114], [36, 104], [42, 106]]);
add("back", "demon", "Ailes de démon", {
  back: (V, c) => {
    const w = both(WING_BAT);
    V.fill(w, c.back, { shadow: 2.6 });
    for (const t of [[4, 62], [6, 86], [12, 98], [20, 108], [30, 114]]) { V.line([[30, 72], t], c.back[O], 0.6); V.line(mx([[30, 72], t]), c.back[O], 0.6); }
    V.line([[44, 94], [30, 72], [14, 60]], c.back[O], 0.8); V.line(mx([[44, 94], [30, 72], [14, 60]]), c.back[O], 0.8);
  }
});
add("back", "cape", "Cape", {
  back: (V, c) => {
    const cape = curve([[42, 78], [54.5, 78], [62, 86], [66, 120], [72, 168], [60, 172], [48.5, 170], [36.5, 172], [24.5, 168], [30.5, 120], [34.5, 86]]);
    V.fill(cape, c.back, { shadow: 3 });
    folds(V, c.back, [[[40, 120], [36, 168]], [[56.5, 120], [60.5, 168]], [[48.5, 130], [48.5, 170]], [[31, 140], [28, 166]], [[65.5, 140], [68.5, 166]]], cape, 0.7);
    V.fill(Int(cape, rect(20, 160, 60, 14)), c.back, { flat: D });
  }
});
add("back", "queue", "Queue de chat", {
  back: (V, c) => {
    const pts = [[52, 132, 2.4], [60, 138, 2.6], [68, 134, 2.6], [72, 122, 2.5], [70, 110, 2.6], [74, 102, 2.8]];
    const t = limb(pts);
    V.fill(t, c.back, { shadow: 1.6 });
    V.fill(Int(t, ell(73.4, 102.6, 4, 3.8)), c.back, { flat: LI });
  }
});
add("back", "katana", "Katana", {
  back: (V, c) => {
    const sheath = cap(30, 72, 70, 150, 1.8);
    V.fill(sheath, BLACK_R, { shadow: 1 });
    V.line([[30, 72], [70, 150]], c.back[B], 0.4, sheath);
    V.fill(cap(28.6, 69.4, 30.8, 73.6, 2.6), GOLD_R, { shadow: 0.6 });   // tsuba
    V.fill(cap(21.6, 56, 28.4, 69, 1.4), c.back, { flat: B });          // poignée
    for (let i = 0; i < 6; i++) { const u = i / 6; V.line([[21.6 + 6.8 * u - 1, 56 + 13 * u + 0.4], [21.6 + 6.8 * u + 1.2, 56 + 13 * u - 0.6]], c.back[O], 0.4); }
    V.fill(ell(21.2, 55.2, 1.5, 1.5), GOLD_R, { flat: B });
  }
});
add("back", "meca", "Ailes mécaniques", {
  back: (V, c) => {
    const plates = [[[44, 92], [24, 64], [16, 66], [38, 96]], [[42, 98], [14, 78], [8, 84], [36, 102]], [[42, 104], [12, 96], [10, 102], [38, 108]], [[42, 110], [18, 114], [18, 120], [40, 114]]];
    for (const p of plates) {
      const sh = both(poly(p));
      V.fill(sh, METAL_R, { shadow: 1.2 });
      const [a, b] = [p[0], p[1]];
      V.line([a, b], c.back[B], 0.5, sh); V.line(mx([a, b]), c.back[B], 0.5, sh);
    }
    V.fill(both(ell(42, 96, 3, 3)), METAL_R, { shadow: 1 });
    V.dot(42, 96, c.back[LI], 0.8); V.dot(54.5, 96, c.back[LI], 0.8);
  }
});
add("back", "flammes", "Aura de flammes", {
  back: (V, c) => {
    const tongues = [];
    for (let i = 0; i < 16; i++) {
      const y = 62 + i * 8.4, side = i % 2 ? 1 : -1, wd = 16 + Math.sin(i * 1.7) * 4;
      const x = CX + side * (y < 130 ? wd : wd - 4);
      tongues.push(curve([[x - 4, y + 8], [x - 3, y], [x + side * 2, y - 9 - (i % 3) * 3], [x + 3, y], [x + 4, y + 8]]));
      tongues.push(mirror(tongues.at(-1)));
    }
    const fire = U(...tongues, curve([[34, 60], [48.5, 34], [62, 60], [70, 120], [66, 196], [30, 196], [26, 120]]));
    const FR = ["#3a0600", "#a01a00", "#e04a10", "#ff8a2a", "#ffc83a", "#fff0a0"];
    V.fill(fire, c.back[B] === "#d8304a" ? FR : [c.back[K], c.back[O], c.back[D], c.back[SH], c.back[B], c.back[LI]], { shadow: 4, light: 3, outline: false, alpha: 210, lightDir: [0, -1] });
  }
});
