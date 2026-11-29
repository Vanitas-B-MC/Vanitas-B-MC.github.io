// js/perso-wardrobe.js — garde-robe du Personnage : hauts, bas, ensembles, chaussettes, chaussures, accessoires
// et cosmétiques fantaisistes. Dessinés par code sur la base de Mathieu (coordonnées du corps, axe x = 48).
// Chaque couleur choisie dans la boutique arrive dans c.top, c.bottom, c.outfit, c.socks, c.shoes, c.acc, c.head, c.face, c.back.

import { ell, rect, poly, curve, cap, limb, U, Dif, Int, mirror, both, mx, smooth, CX, mix, K, O, D, SH, B, LI } from "./perso-paint.js";
import {
  add, TORSO, HIPS, GAP, pantLeg, skirt, belt, bodice, armAt, sleeves, cuffL, edgeX, R, WHITE_R, BLACK_R, METAL_R, GOLD_R,
  NECK_CREW, NECK_V, NECK_BOAT, NECK_SCOOP, folds, ELBOW_FOLDS, WAIST_FOLDS, shoeL, SOLE_L, boot, crownOf, earsAt, HX, L as LAYER
} from "./perso-items.js";

/* ---------- Outils ---------- */

// Jambe gauche de la base (centre, rayon) : sert aux chaussettes, collants, bas.
const LEG_L = [[40, 128, 7.4], [40.5, 141, 5.9], [42, 150, 5.3], [41, 158, 5.3], [39.8, 166, 4.9], [39.6, 174, 3.9], [40, 182, 3.4], [40.2, 188, 3.6]];
const legL = (extra = 0.5) => limb(LEG_L.map(([x, y, r]) => [x, y, r + extra]));
const FOOT_L = curve([[37, 185], [43.4, 185], [44.6, 189.5], [46.6, 192.6], [46.4, 196.4], [35.8, 196.4], [35.2, 193], [36, 189]]);
// Chaussette gauche de y0 jusqu'au pied (si toFoot).
const sockL = (y0, toFoot = true, extra = 0.6) => U(Int(legL(extra), rect(28, y0, 24, 200 - y0)), toFoot ? FOOT_L : null);
const pair = (s) => both(s);
const LR = (V, pts, col, w, clip) => { V.line(pts, col, w, clip); V.line(mx(pts), col, w, clip); };
const dots2 = (V, x, y, col, r) => { V.dot(x, y, col, r); V.dot(2 * CX - x, y, col, r); };
const HANDS = both(ell(23.4, 126, 4.6, 4.4));             // mains (gants)
// Motif à pois / fleurs : petits points répartis dans une forme.
function sprinkle(V, shape, col, step = 4, r = 0.55, seed = 1) {
  const [x0, y0, x1, y1] = shape.bb;
  for (let y = y0; y < y1; y += step) for (let x = x0 + ((y / step) % 2) * step / 2; x < x1; x += step) {
    const jx = Math.sin(x * 12.9898 + y * 78.233 + seed) * 0.6, jy = Math.cos(x * 4.1 + y * 7.7 + seed) * 0.6;
    if (shape.in(x + jx, y + jy)) V.dot(x + jx, y + jy, col, r);
  }
}
// Rayures horizontales dans une forme.
const stripesH = (V, shape, col, step = 3, w = 0.9, from = shape.bb[1]) => { for (let y = from; y < shape.bb[3]; y += step) V.line([[shape.bb[0] - 2, y], [shape.bb[2] + 2, y]], col, w, shape); };
// Couture pointillée.
function stitch(V, pts, col, clip) {
  const p = smooth(pts, false, 6);
  for (let i = 0; i < p.length - 1; i += 2) V.line([p[i], p[i + 1]], col, 0.35, clip, 150);
}

/* =================================================================== */
/* ---------- Hauts ---------- */

add("top", "chemise", "Chemise", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 118 }), NECK_V);
    V.fill(body, c.top);
    const sl = sleeves(0.97, 1.2);
    V.fill(sl, c.top);
    V.fill(both(cuffL(0.97, 1.3, 1.6)), c.top, { flat: SH });
    V.fill(both(poly([[44, 76.4], [41, 79.4], [44.2, 83], [47.6, 86]])), WHITE_R, { shadow: 0.6 });
    V.line([[48.5, 86], [48.5, 118]], c.top[SH], 0.4, body);
    for (const y of [90, 96, 102, 108, 114]) V.dot(48.9, y, WHITE_R[B], 0.4);
    V.fill(both(rect(39.4, 90.6, 4.4, 4)), c.top, { light: 0.4, shadow: 0.6 });
    folds(V, c.top, [...WAIST_FOLDS, ...ELBOW_FOLDS], body);
  }
});
add("top", "col-roule", "Pull col roulé", {
  top: (V, c) => {
    V.fill(bodice({ hem: 119, inflate: 1.3 }), c.top);
    V.fill(sleeves(1, 1.6), c.top);
    V.fill(both(cuffL(1, 1.5, 2)), c.top, { flat: SH });
    const neck = rect(44.4, 75.6, 8.2, 4.4);
    V.fill(neck, c.top, { shadow: 1 });
    for (let y = 74; y < 79.6; y += 1.6) V.line([[44, y], [52.8, y]], c.top[SH], 0.35, neck);
    V.fill(rect(34.6, 116.4, 27.4, 2.8), c.top, { flat: SH });
    for (let x = 36; x < 61; x += 1.6) V.line([[x, 116.6], [x, 119]], c.top[D], 0.3);
  }
});
add("top", "crop", "Crop top", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 99, inflate: 0.4 }), NECK_SCOOP, both(ell(35.2, 86.6, 3.6, 6.4)));
    V.fill(body, c.top);
    V.line([[38.4, 98.4], [58.1, 98.4]], c.top[LI], 0.5, body);
    V.fill(poly([[46.6, 90], [48.5, 88.6], [49.9, 90], [48.5, 92.4]]), "#ffffff", { outline: false });
  }
});
add("top", "cardigan", "Cardigan", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 117, inflate: 0.6 }), NECK_CREW), WHITE_R);
    const cg = Dif(bodice({ hem: 124, inflate: 1.9 }), poly([[44.8, 75], [47.6, 124], [48.9, 124], [51.7, 75]]));
    V.fill(cg, c.top);
    V.fill(sleeves(1, 2), c.top);
    V.fill(both(cuffL(1, 2.1, 2)), c.top, { flat: SH });
    for (const y of [90, 98, 106, 114]) V.dot(46.4, y, c.top[LI], 0.55);
    V.fill(both(rect(38.4, 112, 5, 4.6)), c.top, { flat: SH });
    for (let y = 85; y < 123; y += 2.2) { V.line([[35, y], [46.6, y + 0.6]], c.top[SH], 0.3, cg, 120); V.line([[61.5, y], [49.9, y + 0.6]], c.top[SH], 0.3, cg, 120); }
  }
});
add("top", "veste-jean", "Veste en jean", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 117, inflate: 0.6 }), NECK_CREW), WHITE_R);
    const j = Dif(bodice({ hem: 120, inflate: 1.8 }), poly([[44.4, 75], [47.2, 120], [49.3, 120], [52.1, 75]]));
    V.fill(j, c.top);
    const sl = sleeves(0.98, 1.9);
    V.fill(sl, c.top);
    V.fill(both(poly([[43.4, 76], [39.4, 80], [43.6, 85], [46.6, 90]])), c.top, { light: 0.5 });
    V.fill(both(rect(38.4, 92, 5.6, 4.4)), c.top, { flat: SH });
    LR(V, [[38.4, 89.6], [46.4, 89.6]], c.top[LI], 0.35);
    stitch(V, [[45.4, 92], [46, 119]], GOLD_R[B], j); stitch(V, mx([[45.4, 92], [46, 119]]), GOLD_R[B], j);
    V.fill(rect(34.4, 116.6, 27.8, 3.2), c.top, { flat: SH });
    dots2(V, 41.2, 94.2, METAL_R[LI], 0.45);
    folds(V, c.top, ELBOW_FOLDS, sl);
  }
});
add("top", "perfecto", "Perfecto", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 117, inflate: 0.6 }), NECK_CREW), R("#2a2a36"));
    const j = Dif(bodice({ hem: 118, inflate: 1.8 }), poly([[46, 75], [52.6, 118], [55.4, 118], [52.4, 75]]));
    V.fill(j, BLACK_R, { light: 1.6 });
    V.fill(sleeves(1, 2), BLACK_R, { light: 1.4 });
    V.fill(both(poly([[43.6, 75.8], [38.6, 80.6], [42.4, 88], [46, 84]])), BLACK_R, { light: 0.8 });
    V.line([[46.6, 84], [53.4, 117]], METAL_R[LI], 0.45);
    V.line([[39.6, 103], [44, 99]], METAL_R[B], 0.4);
    V.fill(rect(34.4, 114.6, 27.8, 3.4), BLACK_R, { flat: SH });
    V.fill(rect(36, 114.4, 3, 3.8), METAL_R, { flat: B });
    for (const p of [[37.2, 85.6], [59.3, 85.6]]) V.dot(p[0], p[1], METAL_R[LI], 0.5);
    LR(V, [[37.6, 92], [39.8, 89]], c.top[B], 0.5);
  }
});
add("top", "maillot", "Maillot de foot", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 118, inflate: 1.2 }), NECK_V);
    V.fill(body, c.top);
    const sl = sleeves(0.33, 1.5, 0.5);
    V.fill(sl, WHITE_R);
    for (const x of [-4, 4]) V.line([[CX + x, 80], [CX + x * 1.2, 118]], WHITE_R[B], 1, body);
    V.curveLine([[44, 76.6], [48.5, 86.4], [52.5, 76.6]], WHITE_R[B], 0.6);
    // numéro 10
    V.line([[44.4, 96], [44.4, 104]], WHITE_R[B], 0.8);
    V.fill(Dif(ell(50.4, 100, 2.4, 4), ell(50.4, 100, 1.1, 2.7)), WHITE_R, { outline: false, flat: B });
  }
});
add("top", "hawai", "Chemise hawaïenne", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 119, inflate: 1.6 }), NECK_V);
    V.fill(body, c.top);
    const sl = sleeves(0.36, 1.8, 0.8);
    V.fill(sl, c.top);
    const flower = (x, y) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; V.dot(x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, "#ffffff", 0.75); } V.dot(x, y, "#ffd23f", 0.55); };
    for (const [x, y] of [[39.6, 90], [55, 88], [44, 103], [53.4, 108], [40.2, 114], [57.6, 117], [32.6, 92], [63.6, 93]]) if (body.in(x, y) || sl.in(x, y)) flower(x, y);
    for (const [x, y] of [[48, 96], [36.6, 103], [58.4, 99], [47, 114]]) { V.line([[x - 1.6, y + 1], [x + 1.4, y - 1.2]], "#3aa860", 0.7, body); }
    V.fill(both(poly([[44, 76.4], [40.6, 79.6], [44.4, 84.4], [47.6, 87]])), c.top, { light: 0.5 });
  }
});
add("top", "corset", "Corset", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 100, inflate: 0.6 }), ell(CX, 76.6, 7.6, 7)), WHITE_R);
    V.fill(both(ell(36.2, 85.6, 3.6, 3.2)), WHITE_R, { shadow: 1 });
    const cs = poly(sym2([[38.6, 88.6], [39.6, 96], [40, 104], [38.4, 112], [46, 114.4], [48.5, 113.4]]));
    V.fill(cs, c.top, { shadow: 1.6 });
    for (let y = 92; y < 112; y += 2.6) V.line([[46.6, y], [49.9, y + 1.3]], WHITE_R[B], 0.3);
    for (let y = 92; y < 112; y += 2.6) V.line([[49.9, y], [46.6, y + 1.3]], WHITE_R[B], 0.3);
    for (const x of [-6, 6]) V.line([[CX + x, 89], [CX + x * 0.9, 113]], c.top[SH], 0.4, cs);
  }
});
function sym2(left) { return [...left.slice(0, -1), ...mx(left).reverse()]; }
add("top", "volants", "Haut à volants", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 112, inflate: 0.8 }), NECK_BOAT);
    V.fill(body, c.top);
    const frill = (y, x0, x1) => { const pts = [[x0, y]]; for (let x = x0; x <= x1; x += 2.4) pts.push([x + 1.2, y + 2.4], [x + 2.4, y]); return curve([[x0, y - 1.4], [x1, y - 1.4], ...pts.reverse()]); };
    V.fill(U(frill(80, 37.4, 59.6)), c.top, { light: 0.8 });
    V.fill(frill(110.6, 37.6, 59.2), c.top, { light: 0.8 });
    V.fill(both(ell(35.6, 87.4, 4.4, 4)), c.top, { shadow: 1 });
    V.fill(both(ell(33.2, 92.6, 3.4, 2.2)), c.top, { light: 0.6 });
  }
});
add("top", "polo", "Polo", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 118, inflate: 1 }), ell(CX, 77, 4.2, 3));
    V.fill(body, c.top);
    V.fill(sleeves(0.32, 1.4, 0.4), c.top);
    LR(V, [[30.6, 95.6], [36.4, 94.4]], c.top[LI], 0.5);
    V.fill(both(poly([[44.2, 76.2], [41.8, 79.6], [46.6, 81.4], [48.5, 79]])), c.top, { light: 0.6 });
    V.fill(rect(47.2, 79.6, 2.2, 8), c.top, { flat: SH });
    for (const y of [82, 85.4]) V.dot(48.3, y, WHITE_R[B], 0.4);
    V.fill(ell(40.6, 91.6, 1.3, 1.1), c.top[LI], { outline: false });
  }
});
add("top", "blazer", "Veste de costume", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 117, inflate: 0.6 }), NECK_V), WHITE_R);
    V.fill(poly([[47.2, 80], [49.3, 80], [49.8, 96], [48.5, 98], [46.7, 96]]), R("#a01830"), { shadow: 0.6 });
    const j = Dif(bodice({ hem: 124, inflate: 1.8 }), poly([[44.4, 75], [48.5, 104], [52.1, 75]]));
    V.fill(j, c.top);
    V.fill(sleeves(1, 1.9), c.top);
    V.fill(both(poly([[44.2, 76], [40.2, 80.6], [42.6, 86], [41.4, 88], [48.5, 104]])), c.top, { light: 0.6, shadow: 1 });
    V.line([[48.5, 104], [48.5, 124]], c.top[O], 0.45, j);
    for (const y of [107, 113]) V.dot(47, y, c.top[K], 0.5);
    V.line([[37.6, 111], [43.6, 111]], c.top[SH], 0.4, j); V.line([[52.9, 111], [58.9, 111]], c.top[SH], 0.4, j);
    V.fill(poly([[52.4, 90], [56.4, 89.6], [55.6, 92]]), "#ffffff", { outline: false });
  }
});
add("top", "doudoune", "Doudoune", {
  top: (V, c) => {
    const body = bodice({ hem: 124, inflate: 3.2 });
    V.fill(body, c.top, { shadow: 2.6, light: 1.6 });
    const sl = sleeves(1, 3.2);
    V.fill(sl, c.top, { shadow: 2, light: 1.4 });
    for (let y = 88; y < 124; y += 5) V.curveLine([[30, y], [48.5, y + 1.4], [66.5, y]], c.top[SH], 0.55, body);
    for (const t of [0.3, 0.55, 0.8]) { const p = armAt(t); V.line([[p[0] - 5, p[1] - 1], [p[0] + 5, p[1] + 1]], c.top[SH], 0.5, sl); V.line([[96 - p[0] + 5, p[1] - 1], [96 - p[0] - 5, p[1] + 1]], c.top[SH], 0.5, sl); }
    V.fill(rect(43.2, 75.4, 10.6, 5), c.top, { shadow: 1.2 });
    V.line([[48.5, 74], [48.5, 124]], METAL_R[SH], 0.45);
  }
});
add("top", "noel", "Pull de Noël", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 120, inflate: 1.6 }), NECK_CREW);
    V.fill(body, c.top);
    const sl = sleeves(1, 1.8);
    V.fill(sl, c.top);
    V.fill(both(cuffL(1, 1.7, 2)), WHITE_R, { flat: B });
    V.fill(rect(34, 117.4, 28.6, 3), WHITE_R, { flat: B });
    // frise de zigzags + sapin
    const zig = []; for (let x = 33; x < 64; x += 2) zig.push([x, x % 4 ? 90 : 92.4]);
    V.line(zig, WHITE_R[B], 0.6, body);
    V.fill(poly([[48.5, 95], [53.4, 111], [43.1, 111]]), R("#2e9a4e"), { shadow: 1 });
    V.fill(rect(47.2, 111, 2.2, 2.6), R("#7a4a2a"), { flat: B });
    V.dot(48.5, 94.6, "#ffd23f", 0.8);
    for (const [x, y, col] of [[46.2, 104, "#ff2a4a"], [50.4, 101, "#ffd23f"], [48.6, 107.6, "#00c0ff"]]) V.dot(x, y, col, 0.5);
    for (let y = 100; y < 116; y += 6) { dots2(V, 37.8, y, "#ffffff", 0.45); }
  }
});
add("top", "resille", "Haut résille", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 114, inflate: 0.3 }), NECK_CREW);
    const sl = sleeves(0.95, 0.4);
    const net = U(body, sl);
    for (let k = -80; k < 120; k += 2.6) { V.line([[20, 70 + k], [76, 126 + k]], c.top[SH], 0.3, net); V.line([[76, 70 + k], [20, 126 + k]], c.top[SH], 0.3, net); }
    V.fill(Int(TORSO, rect(30, 89.5, 40, 7)), BLACK_R, { shadow: 1 });
    V.curveLine([[43.6, 77.4], [48.5, 80.6], [52.9, 77.4]], c.top[O], 0.5);
  }
});

/* =================================================================== */
/* ---------- Bas ---------- */

const jeanBase = (V, c, s) => {
  V.fill(s, c.bottom);
  stitch(V, [[39, 106.4], [57.5, 106.4]], c.bottom[LI], s);
  LR(V, [[41.4, 109], [44, 113.4]], c.bottom[SH], 0.45);
  belt(V, c.bottom, GOLD_R);
  V.line([[48.5, 105], [48.5, 128]], c.bottom[SH], 0.4, s);
};
add("bottom", "jean", "Jean", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(187, 0.8))), GAP);
    jeanBase(V, c, s);
    stitch(V, [[43.4, 132], [45.6, 186]], c.bottom[LI], s); stitch(V, mx([[43.4, 132], [45.6, 186]]), c.bottom[LI], s);
    folds(V, c.bottom, [[[37, 181], [43, 183]], [[59.5, 181], [53.5, 183]], [[39, 146], [43, 148]], [[57.5, 146], [53.5, 148]]], s);
  }
});
add("bottom", "jean-troue", "Jean troué", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(187, 0.6))), GAP);
    jeanBase(V, c, s);
    for (const [x, y, w] of [[42, 149, 3.4], [38, 168, 2.4], [56, 140, 2.6], [54.2, 160, 3]]) {
      V.fill(ell(x, y, w, 1.1), c.skin, { outline: false, flat: SH });
      V.line([[x - w * 0.8, y - 0.9], [x + w * 0.8, y - 0.9]], WHITE_R[SH], 0.35, null, 170);
    }
  }
});
add("bottom", "jogging", "Jogging", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(183, 1.4))), GAP);
    V.fill(s, c.bottom);
    LR(V, [[34.4, 112], [34.2, 130], [35.8, 150], [35.4, 180]], WHITE_R[B], 0.7, s);
    V.fill(both(ell(40.4, 183.2, 4.6, 2)), c.bottom, { flat: SH });
    V.fill(rect(38.8, 102, 19.3, 3.2), c.bottom, { flat: SH });
    LR(V, [[46.4, 104.6], [45.8, 109.6]], WHITE_R[B], 0.4);
    folds(V, c.bottom, [[[38, 170], [42.6, 173]], [[58.5, 170], [53.9, 173]], [[39, 147], [43.6, 150]], [[57.5, 147], [52.9, 150]]], s);
  }
});
add("bottom", "legging", "Legging", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(legL(0.3))), GAP, rect(20, 181, 60, 20));
    V.fill(s, c.bottom, { shadow: 1.6, light: 1.2 });
    V.fill(rect(38.8, 102.4, 19.3, 2.4), c.bottom, { flat: SH });
  }
});
add("bottom", "mini-cuir", "Mini-jupe en cuir", {
  bottom: (V, c) => {
    const s = skirt(131, 0.8, 0.2);
    V.fill(s, BLACK_R, { light: 1.6 });
    V.line([[49.4, 103], [49.9, 123]], METAL_R[LI], 0.4);
    V.fill(rect(38.8, 102.2, 19.3, 2.6), c.bottom, { flat: B });
    V.fill(rect(46.6, 101.8, 3.4, 3.4), METAL_R, { flat: B });
  }
});
add("bottom", "jupe-longue", "Jupe longue", {
  bottom: (V, c) => {
    const s = skirt(184, 6, 1);
    V.fill(s, c.bottom, { shadow: 2.6 });
    for (const x of [-10, -5, 0, 5, 10]) V.curveLine([[CX + x * 0.35, 110], [CX + x * 1.3, 184]], c.bottom[SH], 0.55, s);
    V.fill(rect(39, 102, 18.6, 2.6), c.bottom, { flat: D });
    sprinkle(V, s, c.bottom[LI], 6, 0.5, 3);
  }
});
add("bottom", "short-jean", "Short en jean", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(Int(pantLeg(140, 1.6), rect(30, 118, 20, 15.5)))), GAP);
    jeanBase(V, c, s);
    for (let x = 32.4; x < 64; x += 1.2) if (!(x > 46.6 && x < 49.9)) V.line([[x, 133], [x + 0.3, 134.6]], WHITE_R[SH], 0.3);
  }
});
add("bottom", "bermuda", "Bermuda", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(Int(pantLeg(160, 2), rect(30, 118, 20, 34)))), GAP);
    V.fill(s, c.bottom);
    V.fill(both(rect(32.4, 135, 5, 7)), c.bottom, { light: 0.5, shadow: 0.8 });
    belt(V, c.bottom);
    sprinkle(V, s, c.bottom[LI], 5, 0.45, 9);
  }
});
add("bottom", "large", "Pantalon large", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(192, 2.6, 2.4))), poly([[47.6, 131], [48.9, 131], [49.8, 200], [46.7, 200]]));
    V.fill(s, c.bottom, { shadow: 2.4 });
    folds(V, c.bottom, [[[41, 135], [39, 190]], [[55.5, 135], [57.5, 190]], [[44, 150], [44.4, 188]], [[52.5, 150], [52.1, 188]]], s);
    V.fill(rect(38.6, 101.6, 19.3, 3.4), c.bottom, { flat: SH });
  }
});
add("bottom", "tutu", "Tutu", {
  bottom: (V, c) => {
    for (let i = 0; i < 3; i++) {
      const pts = [];
      for (let a = 0; a <= 24; a++) { const t = a / 24; const x = 30 - i + t * (36.5 + 2 * i); pts.push([x, 127 + i * 1.6 + (a % 2 ? 2.4 : 0)]); }
      V.fill(poly([[38.6, 104], [58, 104], [63, 118], [64.6, 126], ...pts.reverse(), [31.9, 126], [33.5, 118]]), c.bottom, { shadow: 1.2, light: 1 });
    }
    V.fill(rect(39, 102.4, 18.6, 3), c.bottom, { flat: SH });
    sprinkle(V, rect(31, 108, 34, 14), "#ffffff", 4, 0.35, 5);
  }
});
add("bottom", "kilt", "Kilt", {
  bottom: (V, c) => {
    const s = skirt(144, 1.8, 0.3);
    V.fill(s, c.bottom, { shadow: 1.6 });
    for (let x = 30; x < 66; x += 4) V.line([[x, 102], [x, 146]], c.bottom[D], 0.8, s);
    for (let y = 106; y < 146; y += 4) V.line([[28, y], [68, y]], c.bottom[D], 0.8, s);
    for (let x = 32; x < 66; x += 8) V.line([[x, 102], [x, 146]], "#ffd23f", 0.3, s);
    V.fill(rect(39, 102, 18.6, 2.8), BLACK_R, { flat: B });
    V.fill(rect(52, 106, 3.4, 9), R("#a07040"), { shadow: 0.6 });
    V.fill(ell(53.7, 105.6, 2, 1.4), METAL_R, { flat: B });
  }
});

/* =================================================================== */
/* ---------- Ensembles (haut + bas d'un seul tenant) ---------- */

add("outfit", "salopette", "Salopette", {
  outfit: (V, c) => {
    V.fill(Dif(bodice({ hem: 117 }), NECK_CREW), WHITE_R);
    V.fill(sleeves(0.32, 1.2), WHITE_R);
    const legs = Dif(U(HIPS, both(pantLeg(186, 1.4))), GAP);
    V.fill(legs, c.outfit);
    const bib = poly([[40.4, 92], [56.1, 92], [57, 106], [39.5, 106]]);
    V.fill(bib, c.outfit, { shadow: 1.2 });
    V.fill(rect(44.6, 95, 7.3, 5.6), c.outfit, { flat: SH });
    LR(V, [[41, 92.4], [40.6, 80.8]], c.outfit[B], 1.3);
    dots2(V, 41.2, 93.2, GOLD_R[B], 0.65);
    V.fill(both(ell(40.4, 185.6, 5.2, 1.8)), c.outfit, { flat: SH });
    folds(V, c.outfit, [[[39, 146], [43, 148]], [[57.5, 146], [53.5, 148]]], legs);
  }
});
add("outfit", "combi", "Combinaison", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 128, inflate: 1.2 }), HIPS, both(pantLeg(186, 1.2))), GAP, NECK_V);
    V.fill(s, c.outfit);
    V.fill(sleeves(0.97, 1.3), c.outfit);
    V.fill(rect(38.4, 103.6, 19.7, 3), c.outfit, { flat: D });
    V.fill(both(poly([[44, 76.4], [40.6, 79.6], [44.4, 84.4], [47.6, 87]])), c.outfit, { light: 0.6 });
    V.line([[48.5, 87], [48.5, 128]], c.outfit[SH], 0.45, s);
    V.fill(both(rect(38.6, 90, 4.4, 4)), c.outfit, { flat: SH });
    folds(V, c.outfit, [...ELBOW_FOLDS, [[39, 146], [43, 148]], [[57.5, 146], [53.5, 148]]], s);
  }
});
const dress = (hem, flare) => U(bodice({ hem: 106, inflate: 0.5 }), skirt(hem, flare, 1));
add("outfit", "robe-ete", "Robe d'été", {
  outfit: (V, c) => {
    const s = Dif(dress(140, 4), NECK_SCOOP, both(ell(35, 86.4, 3.4, 6)));
    V.fill(s, c.outfit, { shadow: 2.4 });
    sprinkle(V, s, "#ffffff", 4.4, 0.5, 2);
    LR(V, [[41.6, 77.6], [40.2, 84]], c.outfit[B], 0.8);
    V.line([[38.6, 104], [58, 104]], c.outfit[D], 0.6);
  }
});
add("outfit", "robe-soiree", "Robe de soirée", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 112, inflate: 0.1 }), curve([[38.6, 106], [58, 106], [62, 118], [63.8, 128], [62, 150], [65, 194], [48.5, 197], [31.5, 194], [34.5, 150], [32.7, 128], [34.5, 118]])), poly([[30, 70], [66, 70], [66, 87.6], [48.5, 91], [30, 87.6]]));
    V.fill(s, c.outfit, { shadow: 2.6, light: 1.6 });
    V.curveLine([[52.6, 124], [56.4, 160], [60.6, 194]], c.outfit[SH], 0.6, s);
    sprinkle(V, s, c.outfit[LI], 5, 0.35, 7);
    V.fill(curve([[37.4, 87.6], [48.5, 90.6], [59, 87.6], [58.6, 90], [48.5, 92.4], [37.8, 90]]), c.outfit, { flat: LI });
  }
});
add("outfit", "lolita", "Robe lolita", {
  outfit: (V, c) => {
    V.fill(Dif(bodice({ hem: 117 }), NECK_CREW), WHITE_R);
    V.fill(both(ell(35.6, 87, 4.4, 4.2)), WHITE_R, { shadow: 1 });
    const sk = skirt(142, 7, 0.4);
    V.fill(curve([[37, 132], [59.5, 132], [63.6, 146], [48.5, 147.4], [32.9, 146]]), WHITE_R, { shadow: 1.4 });
    V.fill(sk, c.outfit, { shadow: 2.2 });
    const bod = poly([[39, 90], [57.5, 90], [56.4, 107], [40.1, 107]]);
    V.fill(bod, c.outfit, { shadow: 1.2 });
    for (let y = 92; y < 106; y += 3) V.line([[46.4, y], [50.1, y]], WHITE_R[B], 0.45);
    LR(V, [[40, 90], [41.6, 80.6]], c.outfit[B], 1);
    for (let x = 30; x < 67; x += 2.4) V.dot(x, 141.6, WHITE_R[B], 0.55);
    V.fill(U(ell(45.6, 79.6, 2.4, 1.6), ell(50.9, 79.6, 2.4, 1.6)), c.outfit, { shadow: 0.6 });
    V.fill(ell(48.5, 79.6, 1, 1.2), c.outfit, { flat: SH });
  }
});
add("outfit", "soubrette", "Tenue de soubrette", {
  outfit: (V, c) => {
    const s = Dif(dress(136, 4), NECK_CREW);
    V.fill(s, BLACK_R, { light: 1.4 });
    V.fill(sleeves(0.3, 1.6, 0.6), BLACK_R, { light: 1.2 });
    const apron = U(poly([[42, 92], [54.5, 92], [55.4, 106], [41.1, 106]]), curve([[39, 106], [57.5, 106], [60.6, 130], [48.5, 132], [35.9, 130]]));
    V.fill(apron, WHITE_R, { shadow: 1.4 });
    for (let x = 36.4; x < 60.4; x += 2) V.dot(x, 131, WHITE_R[SH], 0.45);
    V.fill(ell(CX, 78.4, 4.6, 1.8), WHITE_R, { flat: B });
    V.fill(U(ell(46.2, 79.8, 1.6, 1.2), ell(50.3, 79.8, 1.6, 1.2)), c.outfit, { flat: B });
    V.line([[39.4, 106], [57.1, 106]], c.outfit[B], 0.6);
  }
});
add("outfit", "pyjama", "Pyjama", {
  outfit: (V, c) => {
    const legs = Dif(U(HIPS, both(pantLeg(186, 1.8))), GAP);
    V.fill(legs, c.outfit);
    const body = Dif(bodice({ hem: 120, inflate: 1.6 }), NECK_V);
    V.fill(body, c.outfit);
    V.fill(sleeves(1, 1.9), c.outfit);
    const all = U(legs, body);
    sprinkle(V, all, "#fff6a0", 6, 0.5, 4);
    for (const [x, y] of [[40, 96], [55, 110], [42, 150], [55, 165]]) { V.fill(Dif(ell(x, y, 1.6, 1.6), ell(x + 0.8, y - 0.5, 1.3, 1.3)), "#fff6a0", { outline: false }); }
    V.fill(both(poly([[44, 76.4], [40.6, 79.6], [44.4, 84.4], [47.6, 87]])), c.outfit, { light: 0.6 });
    for (const y of [92, 100, 108]) V.dot(48.9, y, WHITE_R[B], 0.45);
  }
});
add("outfit", "mage", "Robe de mage", {
  outfit: (V, c) => {
    const robe = U(bodice({ hem: 112, inflate: 1.6 }), curve([[37.4, 106], [59.1, 106], [64, 150], [67, 194], [48.5, 196], [29.5, 194], [32.5, 150]]));
    V.fill(robe, c.outfit, { shadow: 3 });
    const sl = both(curve([[39.6, 83.4], [33, 86], [27.4, 100], [20.4, 120], [19.4, 128], [31.4, 129], [33.6, 116], [36.4, 102], [40, 92]]));
    V.fill(sl, c.outfit, { shadow: 2.4 });
    V.line([[48.5, 80], [48.5, 196]], GOLD_R[B], 0.7, robe);
    LR(V, [[20, 127.6], [31.2, 128.6]], GOLD_R[B], 0.8, sl);
    V.fill(rect(37.6, 103.6, 21.3, 2.8), GOLD_R, { flat: SH });
    for (const [x, y] of [[40, 140], [56, 160], [42, 178], [55, 125], [24, 118]]) { V.dot(x, y, GOLD_R[LI], 0.7); LR(V, [[x - 1.6, y], [x + 1.6, y]], GOLD_R[LI], 0.3); }
    V.fill(both(poly([[43.6, 76], [39.6, 80], [45, 92], [48.5, 96]])), c.outfit, { light: 0.6 });
  }
});
add("outfit", "costume", "Costume", {
  outfit: (V, c) => {
    const legs = Dif(U(HIPS, both(pantLeg(187, 0.9))), GAP);
    V.fill(legs, c.outfit);
    LR(V, [[41.4, 132], [42.2, 186]], c.outfit[SH], 0.4, legs);
    V.fill(Dif(bodice({ hem: 117, inflate: 0.6 }), NECK_V), WHITE_R);
    V.fill(poly([[47.2, 80], [49.3, 80], [49.8, 100], [48.5, 102], [46.7, 100]]), BLACK_R, { shadow: 0.6 });
    const j = Dif(bodice({ hem: 124, inflate: 1.8 }), poly([[44.4, 75], [48.5, 106], [52.1, 75]]));
    V.fill(j, c.outfit);
    V.fill(sleeves(1, 1.9), c.outfit);
    V.fill(both(poly([[44.2, 76], [40.2, 80.6], [42.6, 86], [41.4, 88], [48.5, 106]])), c.outfit, { light: 0.6, shadow: 1 });
    for (const y of [109, 115]) V.dot(47, y, c.outfit[K], 0.5);
  }
});
add("outfit", "scolaire", "Uniforme scolaire", {
  outfit: (V, c) => {
    const sk = skirt(136, 4.4, 0.6);
    V.fill(sk, c.outfit, { shadow: 1.6 });
    for (let i = -4; i <= 4; i++) V.line([[CX + i * 2.1, 106], [CX + i * 3.2, 137]], c.outfit[i % 2 ? D : SH], 0.5, sk);
    V.fill(Dif(bodice({ hem: 112 }), NECK_V), WHITE_R);
    const vest = Dif(bodice({ hem: 114, inflate: 1.4 }), poly([[43.6, 75], [48.5, 98], [52.9, 75]]), both(ell(35, 87, 3.6, 7)));
    V.fill(vest, R("#2c3458"));
    V.fill(sleeves(0.97, 1.2), WHITE_R);
    V.fill(poly([[46.8, 80], [49.7, 80], [50.6, 94], [48.5, 96.4], [45.9, 94]]), c.outfit, { shadow: 0.6 });
    V.fill(ell(42.2, 92, 1.4, 1.6), GOLD_R, { flat: B });
  }
});
add("outfit", "spatiale", "Combinaison spatiale", {
  outfit: (V, c) => {
    const W2 = R("#e8eaf2", 0.3);
    const s = Dif(U(bodice({ hem: 128, inflate: 2.4 }), HIPS, both(pantLeg(186, 2.4))), GAP);
    V.fill(s, W2, { shadow: 2.4 });
    V.fill(sleeves(1, 2.6), W2, { shadow: 2 });
    V.fill(both(cuffL(1, 2.8, 1.6)), c.outfit, { flat: B });
    V.fill(both(ell(40.4, 184, 5.6, 2.4)), c.outfit, { flat: B });
    V.fill(rect(42.6, 92, 11.4, 9), METAL_R, { shadow: 1 });
    for (const [x, col] of [[44.6, "#ff2a4a"], [47.2, "#3dff9a"], [49.8, "#ffd23f"]]) V.dot(x, 95, col, 0.55);
    V.line([[43.6, 98.6], [53, 98.6]], c.outfit[B], 0.6);
    V.fill(rect(38, 104, 20.5, 3.4), c.outfit, { flat: B });
    V.fill(rect(41.6, 76.2, 13.6, 4), METAL_R, { shadow: 1 });
    V.fill(ell(59.6, 88.6, 1.8, 1.8), c.outfit, { flat: B });
  }
});
add("outfit", "bleu-travail", "Bleu de travail", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 128, inflate: 1.6 }), HIPS, both(pantLeg(186, 1.6))), GAP, NECK_V);
    V.fill(s, c.outfit);
    V.fill(sleeves(0.97, 1.8), c.outfit);
    V.fill(rect(38.2, 103.2, 20.1, 3), BLACK_R, { flat: B });
    V.fill(rect(46.6, 102.8, 3.4, 3.8), METAL_R, { flat: B });
    LR(V, [[33.2, 160], [47, 160]], "#ffd23f", 0.9, s);
    LR(V, [[33.6, 164], [46.6, 164]], "#c8c8d4", 0.5, s);
    V.fill(rect(39, 89.6, 5, 5), c.outfit, { flat: SH });
    V.line([[39.6, 89], [39.8, 84]], METAL_R[LI], 0.4);
    V.fill(both(poly([[44, 76.4], [40.6, 79.6], [44.4, 84.4], [47.6, 87]])), c.outfit, { light: 0.6 });
  }
});
add("outfit", "ninja", "Tenue de ninja", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 128, inflate: 1.4 }), HIPS, both(pantLeg(176, 1.8))), GAP);
    V.fill(s, BLACK_R, { light: 1.4 });
    V.fill(sleeves(0.97, 1.6), BLACK_R, { light: 1.2 });
    V.fill(both(cap(...armAt(0.78).slice(0, 2), ...armAt(0.99).slice(0, 2), 3)), c.outfit, { shadow: 0.8 });
    for (let y = 168; y < 184; y += 2.4) LR(V, [[35.4, y], [45.4, y + 1.2]], c.outfit[B], 0.5);
    V.fill(rect(37.8, 103.6, 20.9, 3.6), c.outfit, { shadow: 0.8 });
    V.fill(poly([[44, 106.6], [41, 116], [43.6, 116.4], [46, 107]]), c.outfit, { shadow: 0.6 });
    V.fill(Dif(ell(CX, 78, 6.2, 3.6), ell(CX, 76.4, 3.6, 2.2)), BLACK_R, { light: 0.6 });
    V.line([[42, 79], [45.6, 98]], c.outfit[SH], 0.5);
  }
});
add("outfit", "qipao", "Robe chinoise", {
  outfit: (V, c) => {
    const s = U(bodice({ hem: 112, inflate: 0.3 }), curve([[38.6, 106], [58, 106], [62, 118], [63.8, 128], [61.6, 150], [61.4, 178], [48.5, 180], [35.1, 178], [34.9, 150], [32.7, 128], [34.5, 118]]));
    const cut = poly([[56.6, 150], [62, 150], [62, 182], [58.6, 182]]);
    V.fill(Dif(s, cut, both(ell(35.2, 86.8, 3.4, 6.2))), c.outfit, { shadow: 2.2, light: 1.4 });
    V.fill(rect(44.4, 75.4, 7.8, 3.6), c.outfit, { flat: SH });
    V.curveLine([[48.5, 79], [52, 81.6], [55.8, 86.6]], GOLD_R[B], 0.6);
    for (const y of [82, 85]) V.dot(52.6 + (y - 82) * 0.6, y, GOLD_R[LI], 0.5);
    const dragon = []; for (let t = 0; t <= 1; t += 0.05) dragon.push([42 + Math.sin(t * 9) * 2.2, 118 + t * 50]);
    V.line(dragon, GOLD_R[B], 0.6, s);
  }
});

/* =================================================================== */
/* ---------- Chaussettes ---------- */

const sockPair = (y0, extra) => both(sockL(y0, true, extra));
const cuffBand = (V, y, ramp, extra = 0.8) => V.fill(both(Int(legL(extra), rect(28, y, 24, 1.8))), ramp, { flat: SH });
add("socks", "courtes", "Socquettes", { socks: (V, c) => { V.fill(sockPair(181), c.socks, { shadow: 1 }); cuffBand(V, 180.6, c.socks, 0.7); } });
add("socks", "mi-bas", "Mi-bas", { socks: (V, c) => { V.fill(sockPair(158), c.socks, { shadow: 1.2 }); cuffBand(V, 157.6, c.socks); } });
add("socks", "hautes", "Chaussettes hautes", {
  socks: (V, c) => { V.fill(sockPair(136), c.socks, { shadow: 1.4 }); cuffBand(V, 135.6, c.socks, 1); LR(V, [[34.6, 139.4], [46.2, 139.4]], c.socks[LI], 0.5); }
});
add("socks", "collants", "Collants", {
  socks: (V, c) => {
    const s = Dif(U(Int(HIPS, rect(30, 112, 40, 20)), sockPair(126)), poly([[47.4, 131.2], [49.1, 131.2], [49.6, 200], [46.9, 200]]));
    V.fill(s, c.socks, { shadow: 1.4, light: 1.2, alpha: 215 });
  }
});
add("socks", "resille", "Bas résille", {
  socks: (V, c) => {
    const s = sockPair(134);
    for (let k = -60; k < 80; k += 1.8) { V.line([[26, 130 + k], [70, 174 + k]], c.socks[SH], 0.3, s); V.line([[70, 130 + k], [26, 174 + k]], c.socks[SH], 0.3, s); }
    cuffBand(V, 133.6, c.socks, 1);
  }
});
add("socks", "arc-en-ciel", "Arc-en-ciel", {
  socks: (V, c) => {
    const s = sockPair(140);
    V.fill(s, WHITE_R, { shadow: 1.2 });
    const cols = ["#ff4a5a", "#ff9a2a", "#ffd23f", "#3dc86a", "#3a9aff", "#9a5aff"];
    for (let y = 140, i = 0; y < 184; y += 2.6, i++) V.line([[26, y], [70, y]], cols[i % 6], 1.3, s);
  }
});
add("socks", "depareillees", "Dépareillées", {
  socks: (V, c) => {
    const l = sockL(150, true, 0.6), r = mirror(sockL(160, true, 0.6));
    V.fill(l, c.socks, { shadow: 1 });
    stripesH(V, l, c.socks[SH], 3, 0.9, 151);
    V.fill(r, WHITE_R, { shadow: 1 });
    sprinkle(V, r, c.socks[B], 2.6, 0.5, 4);
  }
});
add("socks", "jambieres", "Jambières", {
  socks: (V, c) => {
    const s = both(Int(legL(1.8), rect(28, 156, 24, 30)));
    V.fill(s, c.socks, { shadow: 1.6 });
    for (let y = 158; y < 186; y += 2.2) V.curveLine([[33, y], [40.5, y + 0.8], [48, y]], c.socks[SH], 0.4, s);
    for (let y = 158; y < 186; y += 2.2) V.curveLine(mx([[33, y], [40.5, y + 0.8], [48, y]]), c.socks[SH], 0.4, s);
  }
});
add("socks", "coeurs", "Bas à cœurs", {
  socks: (V, c) => {
    const s = sockPair(138);
    V.fill(s, WHITE_R, { shadow: 1.2 });
    for (const [x, y] of [[40, 146], [42.4, 156], [39.2, 166], [41.2, 176]]) for (const xx of [x, 2 * CX - x]) {
      V.fill(U(ell(xx - 0.7, y, 0.9, 0.9), ell(xx + 0.7, y, 0.9, 0.9), poly([[xx - 1.6, y + 0.2], [xx + 1.6, y + 0.2], [xx, y + 2]])), c.socks[B], { outline: false });
    }
    cuffBand(V, 137.6, c.socks, 1);
  }
});
add("socks", "rayees", "Rayées", {
  socks: (V, c) => { const s = sockPair(146); V.fill(s, WHITE_R, { shadow: 1.2 }); stripesH(V, s, c.socks[B], 3.2, 1.4, 147); cuffBand(V, 145.6, c.socks); }
});

/* =================================================================== */
/* ---------- Chaussures ---------- */

const SOLE = both(SOLE_L);
add("shoes", "sandales", "Sandales", {
  shoes: (V, c) => {
    V.fill(both(rect(35.4, 195.2, 11.8, 1.4)), R("#a07040"), { flat: B });
    LR(V, [[36.6, 190.6], [45.6, 192.4]], c.shoes[B], 0.8);
    LR(V, [[37, 186.6], [43.4, 186.6]], c.shoes[B], 0.7);
  }
});
add("shoes", "talons", "Escarpins", {
  shoes: (V, c) => {
    const s = both(curve([[37.4, 188.6], [43.6, 188.4], [45.4, 191], [47.4, 193.6], [46.8, 196.4], [41, 196], [37.6, 196.6], [36, 193]]));
    V.fill(s, c.shoes, { light: 1 });
    V.fill(both(rect(36.2, 194.6, 1.8, 3)), c.shoes, { flat: D });
    dots2(V, 43.8, 191.2, c.shoes[LI], 0.45);
  }
});
add("shoes", "rangers", "Rangers", {
  shoes: (V, c) => {
    const s = both(boot(172));
    V.fill(s, BLACK_R, { light: 1.2 });
    V.fill(SOLE, R("#2a2420"), { flat: B });
    for (let y = 174; y < 190; y += 2.2) { LR(V, [[37.8, y], [43, y + 0.8]], c.shoes[B], 0.4); }
    V.fill(both(rect(35, 194.2, 12.8, 2.6)), R("#3a3028"), { flat: SH });
  }
});
add("shoes", "pluie", "Bottes de pluie", {
  shoes: (V, c) => {
    const s = both(boot(158));
    V.fill(s, c.shoes, { light: 1.8, shadow: 1.6 });
    LR(V, [[36.6, 162], [36.6, 182]], c.shoes[LI], 0.6, s);
    V.fill(both(rect(34.6, 157, 11.8, 2.2)), c.shoes, { flat: SH });
    V.fill(SOLE, BLACK_R, { flat: B });
  }
});
add("shoes", "lapins", "Chaussons lapin", {
  shoes: (V, c) => {
    const s = both(curve([[35, 186], [44.6, 185], [47.6, 189], [48, 194.6], [46, 197], [34.4, 197], [33.4, 191]]));
    V.fill(s, c.shoes, { shadow: 1.6 });
    for (const sgn of [-1, 1]) {
      const x = sgn < 0 ? 40 : 56.5;
      V.fill(both(ell(x - 1.6 * sgn - (sgn > 0 ? 0 : 0), 182, 1.2, 3.4)), c.shoes, { shadow: 0.8 });
    }
    V.fill(both(ell(38.4, 182, 1.2, 3.4)), c.shoes, { shadow: 0.8 });
    V.fill(both(ell(42, 182, 1.2, 3.4)), c.shoes, { shadow: 0.8 });
    dots2(V, 40, 189.4, "#1a1020", 0.45); dots2(V, 43.4, 189.4, "#1a1020", 0.45);
    dots2(V, 41.7, 191.2, "#ff8ab0", 0.5);
  }
});
add("shoes", "rollers", "Rollers", {
  shoes: (V, c) => {
    const s = both(U(limb([[40.5, 176, 4.6], [40.6, 186, 4]]), shoeL(184, 1)));
    V.fill(s, c.shoes);
    V.fill(both(rect(35, 194.8, 12.6, 1.4)), METAL_R, { flat: B });
    for (const x of [36.4, 40, 43.6, 46.6]) { V.dot(x, 197.6, BLACK_R[B], 0.9); V.dot(2 * CX - x, 197.6, BLACK_R[B], 0.9); }
    for (let y = 178; y < 188; y += 2.4) LR(V, [[37.6, y], [43.4, y]], WHITE_R[B], 0.4);
  }
});
add("shoes", "montantes", "Baskets montantes", {
  shoes: (V, c) => {
    const s = both(U(limb([[40.5, 179, 4.2], [40.6, 186, 3.8]]), shoeL(184, 1.2)));
    V.fill(s, c.shoes);
    V.fill(both(rect(35, 194.2, 13.2, 2.6)), WHITE_R, { shadow: 0.8 });
    V.fill(both(ell(45.4, 194, 2.2, 1.6)), WHITE_R, { flat: B });
    dots2(V, 37.4, 183, WHITE_R[B], 0.9);
    for (let y = 180.6; y < 191; y += 2) LR(V, [[39, y], [43, y + 0.6]], WHITE_R[B], 0.4);
  }
});
add("shoes", "bottines", "Bottines", {
  shoes: (V, c) => {
    const s = both(U(limb([[40.5, 177, 4.3], [40.6, 186, 3.9]]), shoeL(184, 0.8)));
    V.fill(s, c.shoes, { light: 1.2 });
    V.fill(both(rect(35.4, 195.2, 3, 2.2)), c.shoes, { flat: D });
    LR(V, [[44.4, 178], [44.6, 190]], c.shoes[SH], 0.4, s);
    V.fill(both(rect(35, 176.6, 11, 1.6)), c.shoes, { flat: SH });
  }
});
add("shoes", "sabots", "Sabots", {
  shoes: (V, c) => {
    const WOOD = R("#b07a4a", 0.25);
    const s = both(curve([[36, 187.6], [44.6, 187], [47.6, 191], [47.6, 196.6], [35, 196.6], [34.6, 191]]));
    V.fill(s, WOOD, { shadow: 1.4 });
    V.fill(both(Int(s, rect(30, 187, 20, 3))), c.shoes, { flat: B });
    LR(V, [[38, 193], [44, 193]], WOOD[SH], 0.4);
  }
});
add("shoes", "pointues", "Chaussures de mage", {
  shoes: (V, c) => {
    const s = both(curve([[37, 186], [43.6, 186], [46, 189.6], [51, 191], [53.4, 187.6], [52.4, 193], [47, 196.6], [36, 196.6], [35, 192]]));
    V.fill(s, c.shoes, { shadow: 1.4 });
    dots2(V, 53.4, 187.6, GOLD_R[LI], 0.6);
    V.fill(SOLE, BLACK_R, { flat: B });
  }
});

/* =================================================================== */
/* ---------- Accessoires ---------- */

add("acc", "aucun", "Rien", {});
add("acc", "echarpe", "Écharpe", {
  acc: (V, c) => {
    const s = U(Dif(ell(CX, 79.4, 8.2, 4.2), ell(CX, 77.4, 4.6, 2.4)), curve([[51.6, 80], [55.8, 81.4], [56.4, 98], [52.8, 98.6], [52.2, 84]]));
    V.fill(s, c.acc, { shadow: 1.4 });
    for (let y = 84; y < 98; y += 3) V.line([[52.4, y], [56.2, y]], c.acc[SH], 0.5, s);
    for (let x = 52.8; x < 56.6; x += 1.2) V.line([[x, 98.4], [x, 100.2]], c.acc[B], 0.35);
  }
});
add("acc", "cravate", "Cravate", {
  acc: (V, c) => {
    V.fill(poly([[46.8, 79.4], [49.7, 79.4], [49.3, 82], [47.2, 82]]), c.acc, { flat: SH });
    V.fill(poly([[47.2, 82], [49.3, 82], [50.6, 101], [48.5, 104], [45.9, 101]]), c.acc, { shadow: 0.8 });
    for (let y = 85; y < 101; y += 3) V.line([[46.4, y + 1.4], [50.2, y - 0.6]], c.acc[LI], 0.35);
  }
});
add("acc", "papillon", "Nœud papillon", {
  acc: (V, c) => {
    V.fill(U(poly([[48.5, 80.6], [44, 78.4], [44, 83]]), poly([[48.5, 80.6], [52.5, 78.4], [52.5, 83]])), c.acc, { shadow: 0.8 });
    V.fill(ell(48.5, 80.6, 1, 1.1), c.acc, { flat: SH });
  }
});
add("acc", "choker", "Ras-du-cou", {
  acc: (V, c) => { V.fill(rect(44.6, 77.2, 7.4, 1.8), c.acc, { flat: B }); V.fill(ell(48.5, 79.8, 0.9, 1.1), METAL_R, { flat: LI }); }
});
add("acc", "grelot", "Collier à grelot", {
  acc: (V, c) => {
    V.fill(rect(44.6, 77, 7.4, 1.8), c.acc, { flat: B });
    V.fill(ell(48.5, 80.8, 1.6, 1.6), GOLD_R, { shadow: 0.6 });
    V.line([[47.2, 81.4], [49.3, 81.4]], GOLD_R[O], 0.3);
  }
});
add("acc", "medaillon", "Médaillon", {
  acc: (V, c) => {
    V.curveLine([[44.4, 77.4], [46, 84], [48.5, 88]], GOLD_R[B], 0.35); V.curveLine([[52.1, 77.4], [50.5, 84], [48.5, 88]], GOLD_R[B], 0.35);
    V.fill(ell(48.5, 90, 2, 2.4), GOLD_R, { shadow: 0.8 });
    V.fill(ell(48.5, 90, 1, 1.3), c.acc, { flat: B, outline: false });
  }
});
add("acc", "sac", "Sac en bandoulière", {
  acc: (V, c) => {
    V.line([[40, 82], [57, 112]], c.acc[SH], 1);
    const bag = curve([[54, 110], [63, 110], [63.6, 120], [53.4, 120]]);
    V.fill(bag, c.acc, { shadow: 1.2 });
    V.fill(Int(bag, rect(50, 109, 20, 4.4)), c.acc, { flat: SH });
    V.dot(58.6, 113.6, GOLD_R[B], 0.6);
  }
});
add("acc", "gants", "Gants", { acc: (V, c) => { V.fill(U(HANDS, both(cap(...armAt(0.86).slice(0, 2), ...armAt(1).slice(0, 2), 3))), c.acc, { shadow: 1 }); } });
add("acc", "mitaines", "Mitaines", {
  acc: (V, c) => {
    const s = both(Int(U(HANDS, cap(...armAt(0.88).slice(0, 2), ...armAt(1).slice(0, 2), 3)), rect(14, 116, 20, 9.6)));
    V.fill(s, c.acc, { shadow: 0.8 });
    for (let y = 117; y < 125; y += 1.6) LR(V, [[17, y], [30, y]], c.acc[SH], 0.3, s);
  }
});
add("acc", "bracelets", "Bracelets", {
  acc: (V, c) => {
    const p = armAt(0.95);
    for (const [dy, ramp] of [[0, c.acc], [1.6, GOLD_R], [3.2, c.acc]]) V.fill(both(cap(p[0] - 2.6, p[1] + dy - 1, p[0] + 2.6, p[1] + dy + 0.6, 0.7)), ramp, { flat: B, outline: false });
  }
});
add("acc", "montre", "Montre connectée", {
  acc: (V, c) => {
    const p = armAt(0.95), x = 2 * CX - p[0];
    V.fill(cap(x - 2.8, p[1] - 0.6, x + 2.8, p[1] + 0.8, 0.9), c.acc, { flat: B });
    V.fill(rect(x - 1.4, p[1] - 1.6, 2.8, 2.8), BLACK_R, { flat: B });
    V.dot(x, p[1] - 0.2, "#00f0ff", 0.5);
  }
});
add("acc", "bretelles", "Bretelles", {
  acc: (V, c) => { LR(V, [[41.2, 82], [42, 104]], c.acc[B], 1); LR(V, [[42, 103.4], [42, 105]], GOLD_R[B], 1.1); }
});
add("acc", "bouee", "Bouée canard", {
  acc: (V, c) => {
    const ring = Dif(ell(48.5, 112, 16.6, 5.4), ell(48.5, 110.6, 11.4, 3));
    V.fill(ring, c.acc, { shadow: 1.6, light: 1.2 });
    for (const x of [36, 48, 60]) V.line([[x, 107], [x + 1, 117]], WHITE_R[B], 1.2, ring);
    V.fill(ell(62.6, 103.6, 3, 2.8), R("#ffd23f"), { shadow: 1 });
    V.fill(ell(65.8, 104.4, 1.6, 0.8), R("#ff8a2a"), { flat: B });
    V.dot(63.4, 102.8, "#1a1020", 0.35);
  }
});
add("acc", "peluche", "Peluche ours", {
  acc: (V, c) => {
    const x = 70, y = 116;
    const bear = U(ell(x, y, 4.4, 5), ell(x, y - 6, 3.6, 3.2), ell(x - 2.8, y - 8.6, 1.3, 1.3), ell(x + 2.8, y - 8.6, 1.3, 1.3));
    V.fill(bear, R("#b07a4a", 0.3), { shadow: 1.4 });
    V.dot(x - 1.2, y - 6.4, "#1a1020", 0.35); V.dot(x + 1.2, y - 6.4, "#1a1020", 0.35); V.dot(x, y - 5.2, "#3a2010", 0.4);
    V.fill(U(poly([[x, y - 2.4], [x - 2.4, y - 3.6], [x - 2.4, y - 1.2]]), poly([[x, y - 2.4], [x + 2.4, y - 3.6], [x + 2.4, y - 1.2]])), c.acc, { flat: B });
  }
});

/* =================================================================== */
/* ---------- Tête (fantaisie) ---------- */

add("head", "couronne-fleurs", "Couronne de fleurs", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const cols = [c.head[B], "#ffffff", "#ffd23f", c.head[LI], "#ff8ab0"];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = HX - w - 0.4 + t * (2 * w + 0.8), y = top + 7.6 - Math.sin(t * Math.PI) * 3.6;
      V.fill(ell(x, y + 1.6, 1.2, 0.8), R("#3aa860"), { flat: B, outline: false });
      V.fill(ell(x, y, 1.7, 1.7), R(cols[i % cols.length]), { shadow: 0.6 });
      V.dot(x, y, "#ffd23f", 0.4);
    }
  }
});
add("head", "tiare", "Tiare", {
  head: (V, c) => {
    const { top } = crownOf(c);
    const y = top + 6;
    V.fill(curve([[41, y + 1.2], [48.5, y - 1.4], [55.5, y + 1.2], [55, y + 2.4], [48.5, y], [41.5, y + 2.4]]), METAL_R, { flat: LI });
    V.fill(poly([[45.6, y], [48.5, y - 5.4], [50.9, y]]), METAL_R, { shadow: 0.8 });
    V.fill(ell(48.5, y - 1.6, 1.3, 1.6), c.head, { shadow: 0.6 });
    dots2(V, 43.4, y + 0.6, c.head[LI], 0.5);
  }
});
add("head", "haut-de-forme", "Haut-de-forme", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const y = top + 6.6;
    V.fill(ell(HX, y, w + 3.4, 2.2), BLACK_R, { light: 1 });
    V.fill(rect(HX - 7, y - 14, 14, 13.6), BLACK_R, { light: 1.4 });
    V.fill(rect(HX - 7, y - 4, 14, 2.6), c.head, { flat: B });
    V.fill(ell(HX, y - 14, 7, 1.4), BLACK_R, { flat: SH });
  }
});
add("head", "beret", "Béret", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    V.fill(curve([[HX - w - 1.6, top + 6], [HX - w + 2, top + 0.6], [HX + 4, top - 1.4], [HX + w + 3.4, top + 2.4], [HX + w + 1, top + 7], [HX, top + 8]]), c.head, { shadow: 1.8 });
    V.line([[HX + 3, top - 1.2], [HX + 3.4, top - 3]], c.head[SH], 0.6);
  }
});
add("head", "renard", "Oreilles de renard", {
  head: (V, c) => {
    const [x, y] = earsAt(c, 0.6, 5);
    const ear = poly([[x - 4.6, y + 2.4], [x - 3.2, y - 9.6], [x + 3.8, y + 0.4]]);
    V.fill(both(ear), c.head, { shadow: 1.4 });
    V.fill(both(poly([[x - 3.2, y + 1], [x - 2.6, y - 6.6], [x + 1.6, y]])), WHITE_R, { flat: B, outline: false });
    V.fill(both(Int(ear, rect(x - 6, y - 10, 10, 3.4))), BLACK_R, { flat: B, outline: false });
  }
});
add("head", "licorne", "Corne de licorne", {
  head: (V, c) => {
    const { top } = crownOf(c);
    const horn = poly([[46, top + 4], [48.5, top - 9], [50.5, top + 4]]);
    V.fill(horn, ["#3a2a10", "#a07a30", "#e0c060", "#ffe890", "#fff6c8", "#ffffff"], { shadow: 1 });
    for (let y = top - 6; y < top + 4; y += 2.4) V.line([[46.4 + (top + 4 - y) * 0.16, y + 1], [50.1 - (top + 4 - y) * 0.16, y - 0.4]], "#e0b040", 0.35, horn);
    V.fill(both(ell(44, top + 4.4, 1.6, 1.4)), R("#ff8ab0"), { shadow: 0.6 });
  }
});
add("head", "viking", "Casque viking", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const dome = Int(ell(HX, top + 9, w + 0.8, 9.6), rect(20, top - 2, 60, 11));
    V.fill(both(curve([[HX - w + 1, top + 5], [HX - w - 4, top + 1], [HX - w - 5.4, top - 5], [HX - w - 2.6, top - 1.6], [HX - w + 2.4, top + 2]])), WHITE_R, { shadow: 1 });
    V.fill(dome, METAL_R, { shadow: 1.8 });
    V.fill(rect(HX - w - 0.8, top + 7.4, 2 * w + 1.6, 2.4), c.head, { flat: B });
    V.line([[HX, top - 0.6], [HX, top + 7.4]], c.head[B], 0.7, dome);
  }
});
add("head", "bandana", "Bandana", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    V.fill(Int(ell(HX, top + 9, w + 0.6, 9.4), rect(20, top - 2, 60, 10.6)), c.head, { shadow: 1.4 });
    V.fill(U(poly([[HX + w - 1, top + 7], [HX + w + 4.4, top + 10.4], [HX + w + 2, top + 12]]), poly([[HX + w - 1, top + 7.6], [HX + w + 2, top + 13.6], [HX + w - 0.6, top + 13]])), c.head, { shadow: 0.6 });
    sprinkle(V, Int(ell(HX, top + 9, w + 0.6, 9.4), rect(20, top - 2, 60, 10.6)), "#ffffff", 3.4, 0.4, 6);
  }
});
add("head", "paille", "Chapeau de paille", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const STRAW = R("#e8c070", 0.35), y = top + 7;
    V.fill(ell(HX, y, w + 8, 2.8), STRAW, { shadow: 1 });
    V.fill(Int(ell(HX, y, w - 1, 8.4), rect(20, y - 10, 60, 10)), STRAW, { shadow: 1.4 });
    V.fill(rect(HX - w + 0.6, y - 3, 2 * w - 1.2, 2.4), c.head, { flat: B });
    for (let x = HX - w - 6; x < HX + w + 7; x += 2.2) V.line([[x, y - 1.6], [x + 0.8, y + 1.8]], STRAW[SH], 0.3, ell(HX, y, w + 8, 2.8));
  }
});
add("head", "cowboy", "Chapeau de cowboy", {
  head: (V, c) => {
    const { top, w } = crownOf(c);
    const y = top + 7;
    V.fill(curve([[HX - w - 7, y - 3], [HX - w, y + 1], [HX, y + 2], [HX + w, y + 1], [HX + w + 7, y - 3], [HX + w + 4, y + 2.6], [HX, y + 3.6], [HX - w - 4, y + 2.6]]), c.head, { shadow: 1 });
    V.fill(curve([[HX - w + 1.4, y], [HX - w + 2.4, y - 8], [HX - 2, y - 9.4], [HX, y - 7.6], [HX + 2, y - 9.4], [HX + w - 2.4, y - 8], [HX + w - 1.4, y]]), c.head, { shadow: 1.6 });
    V.fill(rect(HX - w + 1.6, y - 2.4, 2 * w - 3.2, 1.8), BLACK_R, { flat: B });
    V.dot(HX, y - 1.5, GOLD_R[LI], 0.6);
  }
});
add("head", "nuage", "Petit nuage", {
  head: (V, c) => {
    const { top } = crownOf(c);
    const y = top - 6;
    V.fill(U(ell(44, y, 4, 3), ell(48.6, y - 1.8, 4.4, 3.6), ell(53, y, 4, 3), rect(42, y, 13, 2.8)), WHITE_R, { shadow: 1.2, light: 1 });
    for (const x of [44, 48.4, 52.6]) V.line([[x, y + 4], [x - 0.6, y + 6.4]], c.head[B], 0.5);
  }
});

/* ---------- Visage (fantaisie) ---------- */

add("face", "masque-renard", "Masque de renard", {
  face: (V, c) => {
    const [xl, y] = V.a("eyeL"), [xr] = V.a("eyeR"), es = V.a("es");
    const m = curve([[xl - 4.4 * es, y - 3.8], [HX, y - 2.6], [xr + 4.4 * es, y - 3.8], [xr + 3.6 * es, y + 2.6], [HX, y + 6.4], [xl - 3.6 * es, y + 2.6]]);
    V.fill(m, WHITE_R, { shadow: 1.2 });
    for (const x of [xl, xr]) V.fill(ell(x, y + 0.4, 2 * es, 1 * es), BLACK_R, { flat: B, outline: false });
    V.line([[xl - 3 * es, y + 2.6], [xl - 1 * es, y + 4.4]], c.face[B], 0.6, m); V.line([[xr + 3 * es, y + 2.6], [xr + 1 * es, y + 4.4]], c.face[B], 0.6, m);
    V.dot(HX, y + 7, BLACK_R[B], 0.6);
  }
});
add("face", "cicatrice", "Cicatrice", {
  face: (V, c) => {
    const [x, y] = V.a("eyeR");
    V.line([[x + 1.6, y - 4.4], [x - 1, y + 4.4]], mix(c.skin[SH], "#b04050", 0.4), 0.6);
    for (const t of [0.25, 0.5, 0.75]) { const px = x + 1.6 - 2.6 * t, py = y - 4.4 + 8.8 * t; V.line([[px - 0.9, py - 0.3], [px + 0.9, py + 0.3]], mix(c.skin[SH], "#b04050", 0.4), 0.35); }
  }
});
add("face", "rousseur", "Taches de rousseur", { face: (V, c) => V.image(LAYER("tachesRousseur", 0)[V.name], c.maps) }, { files: ["tachesRousseur"] });
add("face", "monocle", "Monocle", {
  face: (V, c) => {
    const [x, y] = V.a("eyeR"), es = V.a("es");
    V.fill(Dif(ell(x + 0.2, y + 0.3, 3.8 * es, 3.8 * es), ell(x + 0.2, y + 0.3, 3.1 * es, 3.1 * es)), GOLD_R, { flat: B, outline: false });
    V.fill(ell(x + 0.2, y + 0.3, 3.1 * es, 3.1 * es), "#d8f0ff", { outline: false, alpha: 60 });
    V.curveLine([[x + 3.2 * es, y + 2.4], [x + 4.4, y + 9], [x + 3.4, y + 16]], GOLD_R[B], 0.35);
  }
});
add("face", "etoiles", "Maquillage étoiles", {
  face: (V, c) => {
    const star = (x, y, r) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; p.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } V.fill(poly(p), c.face[B], { outline: false }); };
    const [x, y] = V.a("eyeL"), [xr] = V.a("eyeR");
    star(x - 2.6, y + 4.4, 1.6); star(x - 0.4, y + 6.2, 0.9); star(xr + 2.4, y - 3.6, 1);
  }
});
add("face", "ninja", "Cache-bouche ninja", {
  face: (V, c) => {
    const [, my] = V.a("mouth");
    const m = poly([[37.4, my - 4.6], [59.1, my - 4.6], [58.6, my + 2], [48.5, my + 5.6], [37.9, my + 2]]);
    V.fill(m, c.face, { shadow: 1.2 });
    V.line([[38, my - 3.6], [58.4, my - 3.6]], c.face[SH], 0.4, m);
  }
});
add("face", "moustache", "Moustache", {
  face: (V, c) => {
    const [mx0, my0] = V.a("mouth"), my = my0 - 0.9;
    const m = curve([[mx0, my - 1.6], [mx0 + 2.6, my - 2.2], [mx0 + 4.6, my - 0.4], [mx0 + 5, my - 1.8], [mx0 + 3, my - 0.6], [mx0, my - 0.6], [mx0 - 3, my - 0.6], [mx0 - 5, my - 1.8], [mx0 - 4.6, my - 0.4], [mx0 - 2.6, my - 2.2]]);
    V.fill(m, c.hair, { shadow: 0.6 });
  }
});
add("face", "coeurs", "Joues en cœur", {
  face: (V, c) => {
    for (const k of ["eyeL", "eyeR"]) {
      const [x, y] = V.a(k), s = k === "eyeL" ? -1 : 1, hx = x + s * 0.8, hy = y + 4.2;
      V.fill(U(ell(hx - 0.7, hy, 0.9, 0.9), ell(hx + 0.7, hy, 0.9, 0.9), poly([[hx - 1.6, hy + 0.2], [hx + 1.6, hy + 0.2], [hx, hy + 2]])), "#ff6a9a", { outline: false, alpha: 200 });
    }
  }
});

/* ---------- Dos (fantaisie) ---------- */

add("back", "fee", "Ailes de fée", {
  back: (V, c) => {
    const up = curve([[45, 92], [32, 70], [20, 60], [14, 66], [22, 84], [40, 98]]), lo = curve([[44, 98], [28, 104], [22, 118], [30, 120], [42, 104]]);
    const w = both(U(up, lo));
    V.fill(w, c.back, { shadow: 2, light: 2, alpha: 170, outlineColor: c.back[LI] });
    LR(V, [[44, 94], [26, 70]], c.back[LI], 0.4, w); LR(V, [[44, 99], [28, 114]], c.back[LI], 0.4, w);
    sprinkle(V, w, "#ffffff", 7, 0.4, 2);
  }
});
add("back", "papillon", "Ailes de papillon", {
  back: (V, c) => {
    const up = curve([[45, 92], [30, 66], [12, 62], [10, 78], [24, 92], [40, 98]]), lo = curve([[44, 98], [24, 104], [18, 120], [30, 124], [42, 106]]);
    const w = both(U(up, lo));
    V.fill(w, c.back, { shadow: 2.4 });
    for (const [x, y, r] of [[20, 72, 3.4], [26, 112, 2.6]]) { V.fill(both(ell(x, y, r, r)), BLACK_R, { flat: B, outline: false }); V.fill(both(ell(x, y, r * 0.5, r * 0.5)), WHITE_R, { flat: B, outline: false }); }
    LR(V, [[14, 70], [12, 76], [16, 84]], BLACK_R[B], 0.8, w);
  }
});
add("back", "queue-renard", "Queue de renard", {
  back: (V, c) => {
    const t = curve([[50, 126], [60, 134], [70, 132], [76, 118], [72, 104], [66, 112], [64, 124], [56, 124]]);
    V.fill(t, c.back, { shadow: 2 });
    V.fill(Int(t, ell(74, 106, 5, 5.6)), WHITE_R, { shadow: 0.8 });
    V.curveLine([[58, 128], [67, 128], [71, 118]], c.back[SH], 0.5, t);
  }
});
add("back", "queue-dragon", "Queue de dragon", {
  back: (V, c) => {
    const pts = [[50, 128, 3.4], [60, 140, 3], [70, 146, 2.4], [78, 140, 1.8], [82, 130, 1.2]];
    const t = limb(pts);
    V.fill(t, c.back, { shadow: 1.4 });
    for (const [x, y] of [[56, 134], [64, 142], [72, 145]]) V.fill(poly([[x - 1.6, y - 2], [x, y - 5], [x + 1.6, y - 2]]), c.back, { flat: SH });
    V.fill(poly([[81, 131], [86, 124], [84, 133], [80, 134]]), c.back, { flat: D });
  }
});
add("back", "sac-a-dos", "Sac à dos", {
  back: (V, c) => {
    const bag = curve([[34, 88], [62.5, 88], [63.6, 118], [32.9, 118]]);
    V.fill(bag, c.back, { shadow: 2 });
    V.fill(both(rect(32, 100, 3, 12)), c.back, { flat: SH });
  },
  // Bretelles visibles devant les épaules.
  acc: (V, c) => { LR(V, [[39.6, 82], [38.6, 102]], c.back[SH], 1.1); }
});
add("back", "guitare", "Guitare", {
  back: (V, c) => {
    const body = U(ell(64, 126, 7.6, 7), ell(61, 114, 5.6, 5.2));
    V.fill(cap(58, 110, 36, 72, 1.3), R("#5a3a20"), { flat: B });
    V.fill(rect(33.6, 66, 4.6, 7), R("#3a2418"), { flat: B });
    V.fill(body, c.back, { shadow: 2 });
    V.fill(ell(62.4, 120, 2, 2), BLACK_R, { flat: B, outline: false });
    V.line([[40, 76], [56, 104]], "#e0e0e0", 0.3);
  }
});
add("back", "ballons", "Ballons", {
  back: (V, c) => {
    const cols = [c.back, R("#ffd23f"), R("#3a9aff")];
    [[74, 50], [82, 62], [70, 66]].forEach(([x, y], i) => {
      V.line([[x, y + 5], [70, 124]], "#e0e0e8", 0.3);
      V.fill(ell(x, y, 4.4, 5.2), cols[i], { shadow: 1.6, light: 1 });
      V.dot(x - 1.6, y - 2, "#ffffff", 0.6);
    });
  }
});
add("back", "etoiles", "Aura d'étoiles", {
  back: (V, c) => {
    const star = (x, y, r, col) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r; p.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } V.fill(poly(p), col, { outline: false }); };
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = 30 + (i % 4) * 4;
      const x = CX + Math.cos(a) * r * 0.6, y = 112 + Math.sin(a) * r * 1.3;
      if (x > 30 && x < 66 && y > 60 && y < 190) continue;
      star(x, y, 1.6 + (i % 3) * 0.7, i % 2 ? c.back[LI] : "#fff6a0");
    }
  }
});
add("back", "bouclier", "Bouclier", {
  back: (V, c) => {
    const sh = curve([[22, 92], [36, 90], [37, 110], [29, 124], [21, 110]]);
    V.fill(sh, c.back, { shadow: 2 });
    V.fill(Dif(sh, curve([[24, 94.4], [34, 92.6], [34.6, 109], [29, 120.4], [23.6, 109]])), METAL_R, { flat: B });
    V.fill(poly([[29.2, 98], [31.4, 104], [29.2, 112], [27, 104]]), GOLD_R, { shadow: 0.6 });
  }
});
add("back", "carquois", "Carquois", {
  back: (V, c) => {
    V.fill(cap(60, 80, 44, 118, 3.2), R("#8a5a30", 0.3), { shadow: 1.2 });
    for (const dx of [-1.6, 0, 1.6]) {
      V.line([[60 + dx, 80], [64 + dx, 70]], R("#c09060")[B], 0.4);
      V.fill(poly([[63 + dx, 70], [64.4 + dx, 66], [65.6 + dx, 70.6]]), c.back, { flat: B, outline: false });
    }
    V.line([[42, 84], [58, 112]], R("#5a3a20")[B], 0.7);
  }
});

/* ---------- Tenues de travail et de sport (simulateur de vie) ---------- */

add("outfit", "serveur", "Tenue de serveur", {
  outfit: (V, c) => {
    V.fill(Dif(U(bodice({ hem: 128, inflate: 1 }), HIPS, both(pantLeg(187, 0.9))), GAP, NECK_V), BLACK_R, { light: 1.2 });
    V.fill(Dif(bodice({ hem: 112 }), NECK_V), WHITE_R);
    V.fill(sleeves(0.95, 1.2), WHITE_R);
    const apron = U(poly([[42.4, 96], [54.1, 96], [54.4, 106], [42.1, 106]]), poly([[37.4, 104], [59.1, 104], [60.4, 150], [36.1, 150]]));
    V.fill(apron, c.outfit, { shadow: 1.4 });
    LR(V, [[42.6, 96.4], [44.6, 80]], c.outfit[B], 0.6);
    V.fill(ell(48.5, 80.4, 1.6, 1.1), BLACK_R, { flat: B });
    V.fill(rect(45.2, 112, 6.2, 4.6), c.outfit, { flat: SH });
  }
});
add("outfit", "sport", "Tenue de sport", {
  outfit: (V, c) => {
    const sh = Dif(U(HIPS, both(Int(pantLeg(140, 1.6), rect(30, 118, 20, 18)))), GAP);
    V.fill(sh, BLACK_R, { light: 1.2 });
    LR(V, [[33.6, 120], [34.4, 135]], c.outfit[B], 0.6, sh);
    const t = Dif(bodice({ hem: 112, inflate: 0.6 }), NECK_SCOOP, both(ell(35.2, 86.6, 3.4, 6.2)));
    V.fill(t, c.outfit);
    LR(V, [[37.6, 96], [41, 108]], WHITE_R[B], 0.6, t);
    V.fill(both(rect(21.4, 117, 5.2, 2.6)), c.outfit, { flat: B });
  }
});
add("outfit", "livreur", "Tenue de livreur", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 124, inflate: 1.8 }), HIPS, both(pantLeg(184, 1.4))), GAP, NECK_CREW);
    V.fill(s, c.outfit);
    V.fill(sleeves(0.98, 2), c.outfit);
    for (const y of [100, 108]) V.line([[34, y], [62.5, y]], "#e8ff6a", 0.8, s);
    LR(V, [[34.4, 160], [46.4, 160]], "#e8ff6a", 0.8, s);
    V.fill(rect(43, 88, 10.4, 6), WHITE_R, { flat: B });
    V.line([[44.4, 91], [52, 91]], c.outfit[B], 0.5);
  }
});

/* =================================================================== */
/* ---------- Garde-robe, 2e fournée ---------- */

// Hauts
add("top", "hoodie-chat", "Sweat à oreilles de chat", {
  top: (V, c) => {
    const hood = curve([[38.2, 83], [37.4, 78.5], [40.6, 76.4], [48.5, 76], [56.4, 76.4], [59.6, 78.5], [58.8, 83], [48.5, 85]]);
    V.fill(both(poly([[40, 78.6], [41, 72.4], [45, 77]])), c.top, { shadow: 0.6 });
    V.fill(hood, c.top, { shadow: 1.5 });
    const body = Dif(bodice({ hem: 122, inflate: 2 }), ell(CX, 76.4, 4.4, 3.2));
    V.fill(body, c.top);
    V.fill(sleeves(1, 2.4, 0.6), c.top);
    V.fill(both(cuffL(1, 2, 2)), c.top, { flat: SH });
    // patte de chat sur la poitrine
    V.fill(ell(CX, 98, 2.6, 2.2), c.top[LI], { outline: false });
    for (const [dx, dy] of [[-2.6, -2.6], [-0.9, -3.6], [0.9, -3.6], [2.6, -2.6]]) V.dot(CX + dx, 98 + dy, c.top[LI], 0.75);
    V.fill(rect(34, 118.6, 29, 3.4), c.top, { flat: SH });
  }
});
add("top", "pull-oversize", "Pull oversize", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 126, inflate: 2.8, flare: 1 }), NECK_BOAT);
    V.fill(body, c.top, { shadow: 2.6 });
    const sl = sleeves(1, 3, 1);
    V.fill(sl, c.top);
    V.fill(both(cap(...armAt(0.98).slice(0, 2), ...armAt(1).slice(0, 2), 4.6)), c.top, { shadow: 1 });   // manches qui cachent les mains
    for (let x = 34; x < 63; x += 2.2) V.line([[x, 86], [x + 0.4, 126]], c.top[SH], 0.3, body, 140);
    V.fill(rect(32.6, 122.6, 31.8, 3.4), c.top, { flat: SH });
  }
});
add("top", "flanelle", "Chemise à carreaux", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 116, inflate: 0.6 }), NECK_CREW), BLACK_R, { light: 1 });
    const body = Dif(bodice({ hem: 121, inflate: 1.8 }), poly([[44.4, 75], [47.6, 121], [49.4, 121], [52.6, 75]]));
    const sl = sleeves(0.97, 1.9);
    V.fill(body, c.top); V.fill(sl, c.top);
    const all = U(body, sl);
    for (let x = 18; x < 80; x += 4) V.line([[x, 70], [x, 130]], c.top[D], 0.9, all, 170);
    for (let y = 78; y < 130; y += 4) V.line([[14, y], [82, y]], c.top[D], 0.9, all, 170);
    V.fill(both(poly([[44, 76], [40, 80], [44.2, 85], [46.4, 88]])), c.top, { light: 0.5 });
  }
});
add("top", "teddy", "Veste teddy", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 116, inflate: 0.6 }), NECK_CREW), WHITE_R);
    const body = Dif(bodice({ hem: 120, inflate: 2 }), poly([[45, 75], [47.8, 120], [49.2, 120], [52, 75]]));
    V.fill(body, c.top);
    const sl = sleeves(1, 2.1);
    V.fill(sl, WHITE_R);
    V.fill(both(cuffL(1, 2, 2)), c.top, { flat: SH });
    for (const y of [117.6, 119]) V.line([[34, y], [63, y]], y < 118 ? WHITE_R[B] : c.top[SH], 0.6, body);
    V.fill(rect(37.6, 92, 6, 6.6), WHITE_R, { flat: B });
    V.line([[39, 94], [41, 97], [42.6, 93.4]], c.top[B], 0.5);
    dots2(V, 46.4, 100, WHITE_R[B], 0.5); dots2(V, 46.4, 108, WHITE_R[B], 0.5);
  }
});
add("top", "epaules-nues", "Top épaules dénudées", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 112, inflate: 1 }), poly([[30, 70], [66, 70], [66, 86.6], [30, 86.6]]));
    V.fill(body, c.top);
    V.fill(both(cap(...armAt(0.12).slice(0, 2), ...armAt(0.42).slice(0, 2), 3.8)), c.top, { shadow: 1 });
    const frill = []; for (let x = 33; x <= 64; x += 2) frill.push([x, 86.4 + (x % 4 ? 1.6 : 0)]);
    V.line(frill, c.top[LI], 0.7);
  }
});
add("top", "chemisier", "Chemisier à nœud", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 116, inflate: 1.2 }), NECK_CREW);
    V.fill(body, c.top);
    V.fill(sleeves(0.55, 2.4, 1.2), c.top, { shadow: 1.6 });
    V.fill(both(cuffL(0.55, 1.6, 1.2)), c.top, { flat: SH });
    V.fill(U(poly([[48.5, 81], [44, 79], [44, 83.4]]), poly([[48.5, 81], [53, 79], [53, 83.4]])), c.top[LI] === c.top[B] ? WHITE_R : R(c.top[LI], 0.25), { shadow: 0.6 });
    V.fill(U(poly([[47.6, 82], [45.6, 90], [47.4, 89.4]]), poly([[49.4, 82], [51.4, 90], [49.6, 89.4]])), R(c.top[LI], 0.25), { shadow: 0.5 });
    folds(V, c.top, WAIST_FOLDS, body);
  }
});
add("top", "veste-militaire", "Veste militaire", {
  top: (V, c) => {
    const body = Dif(bodice({ hem: 124, inflate: 1.8 }), NECK_CREW);
    V.fill(body, c.top);
    V.fill(sleeves(1, 1.9), c.top);
    V.fill(rect(34.2, 104, 28.6, 3), BLACK_R, { flat: B });
    V.fill(both(rect(38.4, 89.4, 5.8, 5.4)), c.top, { flat: SH });
    for (const y of [88, 94, 100, 110, 116]) { V.dot(46.6, y, GOLD_R[B], 0.5); V.dot(50.4, y, GOLD_R[B], 0.5); }
    LR(V, [[37.4, 83.6], [42, 82.4]], GOLD_R[B], 0.8);
    V.fill(rect(44.2, 76.6, 8.6, 3), c.top, { flat: D });
  }
});
add("top", "haori", "Haori", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 116, inflate: 0.6 }), NECK_V), WHITE_R);
    const h = Dif(bodice({ hem: 128, inflate: 2.2, flare: 1 }), poly([[44.2, 75], [46.6, 128], [50.4, 128], [52.8, 75]]));
    V.fill(h, c.top, { shadow: 2.4 });
    const sl = both(curve([[39.6, 83.4], [33, 86], [27.4, 100], [23, 114], [22.6, 122], [32, 122], [34, 112], [36.4, 102], [40, 92]]));
    V.fill(sl, c.top, { shadow: 2 });
    for (const [x, y] of [[38, 112], [58, 100], [26, 112], [70, 112], [56, 122]]) { V.fill(poly([[x, y - 1.6], [x + 1.4, y], [x, y + 1.6], [x - 1.4, y]]), WHITE_R, { flat: B, outline: false }); }
    LR(V, [[46.4, 98], [44, 98]], WHITE_R[B], 0.6);
  }
});
add("top", "gilet-doudoune", "Gilet matelassé", {
  top: (V, c) => {
    V.fill(Dif(bodice({ hem: 117 }), NECK_CREW), WHITE_R);
    V.fill(sleeves(0.97, 1.2), WHITE_R);
    const v = Dif(bodice({ hem: 120, inflate: 2.8 }), both(ell(34.6, 89, 4, 8)), NECK_CREW);
    V.fill(v, c.top, { shadow: 2.2, light: 1.4 });
    for (let y = 88; y < 120; y += 5) V.curveLine([[32, y], [48.5, y + 1.2], [65, y]], c.top[SH], 0.5, v);
    V.line([[48.5, 79], [48.5, 120]], METAL_R[SH], 0.45);
  }
});

// Bas
add("bottom", "flare", "Jean pattes d'éléphant", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(pantLeg(192, 0.6, 3.4))), poly([[47.4, 131.2], [49.6, 131.2], [50.4, 200], [46.6, 200]]));
    jeanBase(V, c, s);
    folds(V, c.bottom, [[[36, 184], [40, 190]], [[61, 184], [57, 190]]], s);
  }
});
add("bottom", "crayon", "Jupe crayon", {
  bottom: (V, c) => {
    const s = curve([[39.4, 102.6], [57.6, 102.6], [62.6, 118], [63, 132], [61, 150], [48.5, 151], [36, 150], [34, 132], [34.4, 118]]);
    V.fill(Dif(s, poly([[47.6, 140], [49.4, 140], [49.6, 152], [47.4, 152]])), c.bottom, { shadow: 1.8 });
    V.fill(rect(39, 102.2, 19, 2.6), c.bottom, { flat: D });
  }
});
add("bottom", "cycliste", "Short cycliste", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(Int(legL(0.4), rect(30, 118, 20, 28)))), GAP);
    V.fill(s, c.bottom, { light: 1.4 });
    LR(V, [[33.8, 118], [35.4, 145]], c.bottom[LI], 0.5, s);
  }
});
add("bottom", "asymetrique", "Jupe asymétrique", {
  bottom: (V, c) => {
    const s = curve([[39.4, 102.6], [57.6, 102.6], [62, 116], [66, 150], [52, 142], [40, 132], [31.6, 128], [34.6, 114]]);
    V.fill(s, c.bottom, { shadow: 2 });
    folds(V, c.bottom, [[[44, 108], [43, 132]], [[54, 108], [58, 144]]], s);
    V.fill(rect(39, 102.2, 19, 2.6), c.bottom, { flat: D });
  }
});
add("bottom", "sarouel", "Sarouel", {
  bottom: (V, c) => {
    const s = Dif(U(curve([[39.4, 102.6], [57.6, 102.6], [65, 130], [62, 156], [48.5, 160], [35, 156], [32, 130]]), both(pantLeg(184, 1.4, 0.8))), poly([[47.6, 158], [49.4, 158], [49.6, 200], [47.4, 200]]));
    V.fill(s, c.bottom, { shadow: 2.4 });
    folds(V, c.bottom, [[[38, 132], [44, 154]], [[59, 132], [53, 154]], [[48.5, 120], [48.5, 158]]], s);
    V.fill(both(rect(36.4, 178, 8.6, 6)), c.bottom, { flat: SH });
  }
});
add("bottom", "short-volants", "Short à volants", {
  bottom: (V, c) => {
    const s = Dif(U(HIPS, both(Int(pantLeg(140, 2.2), rect(30, 118, 20, 14)))), GAP);
    V.fill(s, c.bottom);
    const fr = []; for (let x = 31.4; x <= 46.8; x += 1.6) fr.push([x, 131.6 + (Math.round(x * 10) % 32 < 16 ? 1.4 : 0)]);
    V.line(fr, c.bottom[LI], 0.8); V.line(mx(fr), c.bottom[LI], 0.8);
    V.fill(rect(39, 102.2, 19, 2.6), c.bottom, { flat: D });
  }
});

// Ensembles
add("outfit", "kigurumi", "Combinaison chat", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 128, inflate: 2.6 }), HIPS, both(pantLeg(190, 2.4))), GAP);
    V.fill(s, c.outfit, { shadow: 2.4 });
    V.fill(sleeves(1, 2.8), c.outfit);
    V.fill(curve([[42, 92], [55, 92], [56.4, 124], [48.5, 128], [40.6, 124]]), WHITE_R, { shadow: 1.2 });   // ventre
    V.fill(both(cap(...armAt(0.97).slice(0, 2), ...armAt(1).slice(0, 2), 3.8)), WHITE_R, { flat: B });
    const tail = limb([[56, 126, 2], [64, 132, 2], [70, 126, 2], [71, 116, 2.2]]);
    V.fill(tail, c.outfit, { shadow: 1 });
    V.fill(rect(43.8, 76.2, 9.4, 3), c.outfit, { flat: SH });
  }
});
add("outfit", "robe-pull", "Robe pull", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 140, inflate: 1.6, flare: 1.2 })), ell(CX, 76, 4.8, 3));
    V.fill(s, c.outfit, { shadow: 2.4 });
    V.fill(sleeves(1, 2.2, 0.8), c.outfit);
    V.fill(rect(43.6, 76, 9.8, 4.4), c.outfit, { shadow: 1 });
    for (let x = 36; x < 62; x += 3) V.line([[x, 82], [x - (x - CX) * 0.05, 140]], c.outfit[SH], 0.4, s);
    V.fill(rect(33, 136.6, 31, 3.4), c.outfit, { flat: SH });
  }
});
add("outfit", "gakuran", "Uniforme gakuran", {
  outfit: (V, c) => {
    const legs = Dif(U(HIPS, both(pantLeg(187, 0.9))), GAP);
    V.fill(legs, c.outfit);
    const j = Dif(bodice({ hem: 122, inflate: 1.6 }), ell(CX, 76, 4.6, 2.8));
    V.fill(j, c.outfit);
    V.fill(sleeves(1, 1.7), c.outfit);
    V.fill(rect(43.8, 76.2, 9.4, 3.4), c.outfit, { flat: SH });
    for (const y of [84, 92, 100, 108, 116]) V.dot(48.5, y, GOLD_R[B], 0.65);
    V.line([[48.5, 79], [48.5, 122]], c.outfit[O], 0.35, j);
  }
});
add("outfit", "princesse", "Robe de princesse", {
  outfit: (V, c) => {
    const sk = curve([[38.6, 104], [58.4, 104], [64, 130], [72, 190], [48.5, 196], [25, 190], [33, 130]]);
    V.fill(sk, c.outfit, { shadow: 3 });
    for (const x of [-12, -6, 0, 6, 12]) V.curveLine([[CX + x * 0.35, 110], [CX + x * 1.7, 192]], c.outfit[SH], 0.6, sk);
    for (let y = 130; y < 194; y += 16) { const pts = []; for (let x = 24; x < 74; x += 3) pts.push([x, y + (x % 6 ? 1.4 : 0)]); V.line(pts, c.outfit[LI], 0.5, sk); }
    const bod = Dif(bodice({ hem: 106, inflate: 0.3 }), ell(CX, 78.6, 7.4, 6), both(ell(35, 86.6, 3.4, 6)));
    V.fill(bod, c.outfit, { light: 1.2 });
    V.fill(both(ell(35.6, 85.6, 3.8, 3.4)), c.outfit, { shadow: 1 });
    V.fill(rect(38.8, 102.4, 19.4, 2.4), GOLD_R, { flat: B });
    V.fill(ell(48.5, 90, 1.4, 1.6), R("#ff5aa0"), { flat: B });
  }
});
add("outfit", "motard", "Combinaison de course", {
  outfit: (V, c) => {
    const s = Dif(U(bodice({ hem: 128, inflate: 1.4 }), HIPS, both(pantLeg(186, 1.4))), GAP, ell(CX, 76.4, 4.2, 2.6));
    V.fill(s, c.outfit, { light: 1.6 });
    V.fill(sleeves(1, 1.6), c.outfit, { light: 1.4 });
    LR(V, [[37, 86], [41, 104], [38, 128], [40, 150], [38, 184]], WHITE_R[B], 0.9, s);
    V.fill(both(ell(41.2, 151, 3.4, 2.6)), BLACK_R, { flat: B });
    V.fill(rect(43, 90, 11, 4), WHITE_R, { flat: B });
    V.line([[44.4, 92], [52.6, 92]], c.outfit[B], 0.6);
  }
});

// Chaussettes, chaussures
add("socks", "froufrous", "Socquettes à froufrous", {
  socks: (V, c) => {
    V.fill(sockPair(180), WHITE_R, { shadow: 1 });
    for (let x = 35.4; x < 46.4; x += 1.4) { V.dot(x, 180.6, c.socks[B], 0.75); V.dot(2 * CX - x, 180.6, c.socks[B], 0.75); }
  }
});
add("socks", "chaussettes-chat", "Chaussettes chat", {
  socks: (V, c) => {
    const s = sockPair(160);
    V.fill(s, c.socks, { shadow: 1.2 });
    for (const x of [40.4, 2 * CX - 40.4]) {
      V.fill(U(ell(x, 168, 2.6, 2.2), poly([[x - 2.4, 167], [x - 1.8, 164.4], [x - 0.6, 166.4]]), poly([[x + 2.4, 167], [x + 1.8, 164.4], [x + 0.6, 166.4]])), WHITE_R, { flat: B, outline: false });
      V.dot(x - 0.9, 167.8, BLACK_R[B], 0.35); V.dot(x + 0.9, 167.8, BLACK_R[B], 0.35);
    }
    cuffBand(V, 159.6, c.socks);
  }
});
add("shoes", "tongs", "Tongs", {
  shoes: (V, c) => {
    V.fill(both(rect(35.4, 195.2, 11.6, 1.4)), c.shoes, { flat: B });
    LR(V, [[37.2, 190.4], [42, 192.6], [46, 190.8]], c.shoes[SH], 0.6);
  }
});
add("shoes", "cuissardes", "Cuissardes", {
  shoes: (V, c) => {
    const s = both(U(Int(legL(1.2), rect(28, 134, 24, 54)), shoeL(184, 0.6)));
    V.fill(s, c.shoes, { light: 1.6, shadow: 1.6 });
    V.fill(both(rect(35.4, 195.2, 2.6, 2.6)), c.shoes, { flat: D });
    V.fill(both(Int(legL(1.6), rect(28, 133.4, 24, 2))), c.shoes, { flat: SH });
  }
});
add("shoes", "plateformes", "Baskets plateformes", {
  shoes: (V, c) => {
    const s = both(shoeL(183, 1.4));
    V.fill(s, c.shoes);
    V.fill(both(rect(34.6, 193, 13.8, 4.4)), WHITE_R, { shadow: 1.2 });
    for (let y = 185; y < 191; y += 1.8) LR(V, [[38.6, y], [43.2, y + 0.5]], WHITE_R[B], 0.4);
  }
});
add("shoes", "babies-noeud", "Babies à nœud", {
  shoes: (V, c) => {
    const s = both(shoeL(189.4, 0.6));
    V.fill(s, c.shoes, { light: 1.2 });
    V.fill(both(rect(37.6, 188.6, 6.4, 1)), c.shoes, { flat: D });
    for (const x of [44, 2 * CX - 44]) V.fill(U(poly([[x, 191], [x - 1.6, 190], [x - 1.6, 192]]), poly([[x, 191], [x + 1.6, 190], [x + 1.6, 192]])), WHITE_R, { flat: B, outline: false });
    V.fill(both(SOLE_L), BLACK_R, { flat: B });
  }
});

// Accessoires
add("acc", "banane", "Sac banane", {
  acc: (V, c) => {
    V.line([[37.2, 100], [48.5, 106], [59.8, 100]], BLACK_R[B], 0.8);
    const bag = curve([[42, 104], [55, 104], [56, 110], [48.5, 112], [41, 110]]);
    V.fill(bag, c.acc, { shadow: 1 });
    V.line([[42.6, 106.4], [54.4, 106.4]], METAL_R[LI], 0.35, bag);
  }
});
add("acc", "foulard", "Foulard noué", {
  acc: (V, c) => {
    V.fill(Dif(ell(CX, 79.2, 6.6, 3), ell(CX, 77.6, 4.4, 2)), c.acc, { shadow: 0.8 });
    V.fill(poly([[47.4, 80.4], [53.6, 81], [51.4, 87.6]]), c.acc, { shadow: 0.6 });
    sprinkle(V, poly([[47.4, 80.4], [53.6, 81], [51.4, 87.6]]), "#ffffff", 1.6, 0.3, 3);
  }
});
add("acc", "ceinture-cloutee", "Ceinture cloutée", {
  acc: (V, c) => {
    V.fill(rect(37.8, 106, 21.4, 2.6), BLACK_R, { flat: B });
    for (let x = 39; x < 59; x += 2) V.dot(x, 107.3, METAL_R[LI], 0.45);
    V.fill(rect(46.8, 105.6, 3.4, 3.4), c.acc, { flat: B });
  }
});
add("acc", "parapluie", "Parapluie", {
  acc: (V, c) => {
    V.line([[74, 128], [74, 70]], BLACK_R[SH], 0.6);
    const top = Int(ell(74, 72, 16, 12), rect(50, 58, 50, 14));
    V.fill(top, c.acc, { shadow: 1.4 });
    for (const x of [-10, -5, 0, 5, 10]) V.line([[74, 60], [74 + x * 1.5, 72]], c.acc[SH], 0.4, top);
    V.curveLine([[74, 128], [74, 131], [71.6, 131]], BLACK_R[SH], 0.6);
  }
});
