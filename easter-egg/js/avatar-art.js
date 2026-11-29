// js/avatar-art.js — dessins en pixel art du Personnage (onglet « Personnage » de l'arcade).
// Aucun fichier image : chaque élément est une petite grille de lettres, une lettre = un pixel.
//   '.' = transparent · K = contour · S/s = peau (claire / ombre) · H/h/L = cheveux (normal / ombre / reflet)
//   E/e = iris (clair / foncé) · A/a/Z = couleur choisie pour le vêtement (normal / ombre / reflet)
//   les autres lettres sont des couleurs fixes (voir FIXED).
// La plupart des dessins sont symétriques : on ne dessine que la moitié gauche et sym() fabrique la moitié droite.

export const W = 40;   // largeur du personnage en pixels
export const H = 48;   // hauteur

/* ---------- Couleurs ---------- */

// Couleurs fixes (contour, détails, métal…).
const FIXED = {
  K: "#241626", W: "#ffffff", B: "#ff9fb0", M: "#c8405e", m: "#5a1f33", T: "#ff7a9a",
  G: "#9a9ab4", g: "#55556e", Y: "#ffd23f", y: "#c08a1e", R: "#ff2a6d", r: "#a3123f",
  C: "#00f0ff", c: "#0090b0", N: "#1b1b26", n: "#33334a", P: "#b58cff", p: "#6b3fc4",
  V: "#3dff9a", v: "#14a860", O: "#ff8a2a", o: "#b4520c", D: "#0b0b14", F: "#ffe0ea",
  X: "#e8e8f4", x: "#b8b8cc", Q: "#7a4a2a", q: "#4a2a16"
};

// Teintes de peau : [clair, ombre].
export const SKINS = [
  { id: "porcelaine", name: "Porcelaine", c: ["#ffe6d8", "#f2c4b0"] },
  { id: "peche", name: "Pêche", c: ["#ffd6bf", "#eeb096"] },
  { id: "dore", name: "Doré", c: ["#f1c08f", "#d69a68"] },
  { id: "miel", name: "Miel", c: ["#d9995f", "#b5773f"] },
  { id: "cannelle", name: "Cannelle", c: ["#a8693c", "#86502a"] },
  { id: "cacao", name: "Cacao", c: ["#70432a", "#55301c"] },
  { id: "ebene", name: "Ébène", c: ["#4f2e1e", "#3a2014"] },
  { id: "spectre", name: "Spectre", c: ["#cfd8ff", "#a6b0e0"], price: { cur: "blue", n: 15 } },
  { id: "android", name: "Androïde", c: ["#b8c7d0", "#8a9ca8"], price: { cur: "blue", n: 25 } },
  { id: "demon", name: "Démon", c: ["#ff8a8a", "#d65a6a"], price: { cur: "souls", n: 600 } },
  { id: "alien", name: "Alien", c: ["#9ee8a8", "#6cc080"], price: { cur: "trophies", n: 3000 } }
];

// Couleurs de cheveux et de vêtements : [normal, ombre, reflet].
export const COLORS = [
  { id: "noir", name: "Noir", c: ["#34303f", "#211d2a", "#5a5570"] },
  { id: "brun", name: "Brun", c: ["#6b4430", "#4a2c1e", "#94634a"] },
  { id: "chatain", name: "Châtain", c: ["#a0683e", "#784a28", "#c99064"] },
  { id: "blond", name: "Blond", c: ["#f2cf6e", "#d0a444", "#fff0a8"] },
  { id: "roux", name: "Roux", c: ["#e0632c", "#b0441a", "#ff9a5c"] },
  { id: "blanc", name: "Blanc", c: ["#e8e8f2", "#b6b6cc", "#ffffff"] },
  { id: "gris", name: "Gris", c: ["#8c8ca4", "#62627a", "#b4b4c8"] },
  { id: "rouge", name: "Rouge", c: ["#d8304a", "#a01c34", "#ff6a7e"] },
  { id: "rose", name: "Rose", c: ["#ff8ab8", "#d85a92", "#ffc0dc"] },
  { id: "violet", name: "Violet", c: ["#7c5cd6", "#563aa8", "#b8a2ff"] },
  { id: "bleu", name: "Bleu", c: ["#3c6ee0", "#2648a8", "#7aa2ff"] },
  { id: "marine", name: "Marine", c: ["#2c3458", "#1b2038", "#48527e"] },
  { id: "cyan", name: "Cyan", c: ["#2cc8e0", "#1890a8", "#8af0ff"] },
  { id: "vert", name: "Vert", c: ["#3aa860", "#247440", "#78d898"] },
  { id: "kaki", name: "Kaki", c: ["#6f7448", "#4c5030", "#949a68"] },
  { id: "jaune", name: "Jaune", c: ["#f0d030", "#c4a218", "#fff27a"] },
  { id: "orange", name: "Orange", c: ["#f08a2c", "#c4641a", "#ffb86a"] },
  { id: "neon-rose", name: "Rose néon", c: ["#ff2a6d", "#c0104a", "#ff8ab0"], price: { cur: "blue", n: 10 } },
  { id: "neon-cyan", name: "Cyan néon", c: ["#00f0ff", "#00a8c0", "#b0fbff"], price: { cur: "blue", n: 10 } },
  { id: "neon-jaune", name: "Jaune Cyberpunk", c: ["#fcee0a", "#c8b800", "#fffaa0"], price: { cur: "blue", n: 10 } },
  { id: "neon-vert", name: "Vert toxique", c: ["#3dff9a", "#14b864", "#b4ffd6"], price: { cur: "blue", n: 10 } },
  { id: "or", name: "Or", c: ["#ffc83a", "#c08a1e", "#fff0a0"], price: { cur: "souls", n: 800 } },
  { id: "abysse", name: "Abysse", c: ["#1a1030", "#0a0618", "#5a2ca0"], price: { cur: "souls", n: 1200 } },
  { id: "titan", name: "Titane", c: ["#7a8aa8", "#4c5a78", "#c8d8f8"], price: { cur: "trophies", n: 2500 } }
];

// Couleurs des yeux : [clair, foncé].
export const EYE_COLORS = [
  { id: "turquoise", name: "Turquoise", c: ["#40c8dc", "#1e6e96"] },
  { id: "bleu", name: "Bleu", c: ["#5a8cff", "#2a44a8"] },
  { id: "vert", name: "Vert", c: ["#54c86a", "#22743a"] },
  { id: "noisette", name: "Noisette", c: ["#b88a4a", "#6a4422"] },
  { id: "marron", name: "Marron", c: ["#8a5a3a", "#4a2a18"] },
  { id: "gris", name: "Gris", c: ["#a0a8bc", "#5a6074"] },
  { id: "violet", name: "Violet", c: ["#b07cff", "#5c34b0"] },
  { id: "rose", name: "Rose", c: ["#ff8ac0", "#c0407a"] },
  { id: "rouge", name: "Rouge", c: ["#ff4a5a", "#9a1426"], price: { cur: "souls", n: 400 } },
  { id: "or", name: "Or", c: ["#ffd23f", "#b07a10"], price: { cur: "blue", n: 12 } },
  { id: "neon", name: "Néon", c: ["#00f0ff", "#ff2a6d"], price: { cur: "blue", n: 20 } }
];

/* ---------- Outils de dessin ---------- */

// Moitié gauche → ligne complète (la moitié droite est le miroir de la gauche).
const sym = (rows) => rows.map((r) => r + [...r].reverse().join(""));
// Un calque : position (x, y) dans le personnage et lignes de pixels.
const L = (x, y, rows) => ({ x, y, rows });
// Calque symétrique centré : la moitié gauche fait n colonnes, il est donc placé en x = 20 - n.
const S = (y, half) => L(W / 2 - half[0].length, y, sym(half));
// Calque non symétrique : moitié gauche + moitié droite (la droite est écrite « en miroir », comme la gauche).
const A2 = (y, left, right) => L(W / 2 - left[0].length, y, left.map((r, i) => r + [...right[i]].reverse().join("")));

/* ---------- Corps de base ---------- */

export const BODY = S(8, [
  ".............KKKKKKK",   // 8   sommet du crâne
  "...........KKSSSSSSS",
  "..........KSSSSSSSSS",   // 10
  ".........KSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",   // 15
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",   // 20
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KSSSSSSSSSSS",
  "........KsSSSSSSSSSS",   // 25
  "........KsSSSSSSSSSS",
  ".........KsSSSSSSSSS",
  "..........KssSSSSSSS",
  "...........KKssSSSSS",
  ".............KKKKKsS",   // 30  menton + cou
  ".................KsS",
  "...........KKKKKKKsS",   // 32  épaules
  "..........KSSSSSSSSS",
  ".........KSSKSSSSSSS",
  ".........KSSKSSSSSSS",   // 35
  ".........KSSKSSSSSSS",
  ".........KSSKSSSSSSS",
  ".........KSSKSSSSSSS",
  ".........KSSKsSSSSSS",
  ".........KKKKSSSSSSS",   // 40  mains + hanches
  "............KSSSSSSS",
  ".............KSSSSK.",   // 42  jambes
  ".............KSSSSK.",
  ".............KSSSSK.",
  ".............KSSSSK.",   // 45
  ".............KsssSK.",
  ".............KKKKKK."
]);

/* ---------- Éléments par emplacement ----------
   Chaque élément : { id, name, layers: { nomDuCalque: L(...) } }.
   Les calques possibles (du fond vers l'avant) sont listés dans ORDER. */

export const ORDER = ["back", "hairBack", "body", "eyes", "mouth", "blush", "bottom", "shoes", "top", "face", "hairFront", "head"];

export const ART = {};
const add = (slot, id, name, layers) => { (ART[slot] ||= []).push({ id, name, layers }); };

/* --- Joues --- */
export const BLUSH = S(24, [".........BBB........"]);

/* --- Yeux (lignes 17 à 23) --- */
const EYE_OPEN = [
  "...........KKKKK....",
  "..........KEEEWK....",
  "..........KEEWWK....",
  "..........KEEEEK....",
  "..........KeEEeK....",
  "..........KeeeeK....",
  "...........KKKK....."
];
const EYE_SHUT = [
  "....................",
  "....................",
  "....................",
  "..........K....K....",
  "...........KKKK.....",
  "....................",
  "...................."
];
add("eyes", "rond", "Grands yeux", { eyes: S(17, EYE_OPEN) });
add("eyes", "doux", "Yeux doux", { eyes: S(17, [
  "....................",
  "....................",
  "..........KKKKKK....",
  "..........KEEEWK....",
  "..........KeEEeK....",
  "...........KKKK.....",
  "...................."
]) });
add("eyes", "etoile", "Yeux étoilés", { eyes: S(17, [
  "...........KKKKK....",
  "..........KEEWEK....",
  "..........KEWWWK....",
  "..........KEEWEK....",
  "..........KeEEeK....",
  "..........KeeeeK....",
  "...........KKKK....."
]) });
add("eyes", "chat", "Yeux de chat", { eyes: S(17, [
  "....................",
  ".........KKKKKKK....",
  "..........KEEKEK....",
  "..........KEEKEK....",
  "..........KeeKeK....",
  "...........KKKK.....",
  "...................."
]) });
add("eyes", "heureux", "Yeux rieurs", { eyes: S(17, [
  "....................",
  "....................",
  "............KK......",
  "...........K..K.....",
  "..........K....K....",
  "....................",
  "...................."
]) });
add("eyes", "clin", "Clin d'œil", { eyes: A2(17, EYE_OPEN, [
  "....................",
  "....................",
  "............KK......",
  "...........K..K.....",
  "..........K....K....",
  "....................",
  "...................."
]) });
add("eyes", "endormi", "Endormi", { eyes: S(17, EYE_SHUT) });
add("eyes", "coeur", "Yeux cœur", { eyes: S(17, [
  "....................",
  "..........KK.KK.....",
  ".........KRRKRRK....",
  ".........KRRRRrK....",
  "..........KRRrK.....",
  "...........KrK......",
  "............K......."
]) });
add("eyes", "cyber", "Optiques cyber", { eyes: S(17, [
  "....................",
  "..........KKKKKK....",
  "..........KEWEEK....",
  "..........KeeeeK....",
  "..........KEEEEK....",
  "..........KKKKKK....",
  "...................."
]) });
add("eyes", "spirale", "Spirales", { eyes: S(17, [
  "...........KKKK.....",
  "..........KWWWWK....",
  "..........KWKKWK....",
  "..........KWKWWK....",
  "..........KWKKKK....",
  "..........KWWWWK....",
  "...........KKKK....."
]) });

/* --- Bouches (lignes 26 à 28) --- */
add("mouth", "sourire", "Sourire", { mouth: S(26, ["..................M.", "...................M", "...................."]) });
add("mouth", "neutre", "Neutre", { mouth: S(26, ["....................", "..................MM", "...................."]) });
add("mouth", "ouvert", "Bouche ouverte", { mouth: S(26, ["..................Km", "..................KT", "...................K"]) });
add("mouth", "chat", "Sourire de chat", { mouth: S(26, [".................M.M", "..................M.", "...................."]) });
add("mouth", "langue", "Langue tirée", { mouth: S(26, ["..................MM", "...................T", "...................."]) });
add("mouth", "crocs", "Crocs", { mouth: S(26, ["..................MM", "..................W.", "...................."]) });
add("mouth", "boude", "Boudeur", { mouth: S(26, ["...................M", "..................M.", "...................."]) });

/* --- Cheveux --- */
const FRINGE = [   // frange commune (lignes 5 à 18)
  "...........KKKKKKKKK",
  ".........KKHHHHHHHHH",
  "........KHHHHHHLLHHH",
  ".......KHHHHHHLLHHHH",
  "......KHHHHHHHHHHHHH",
  ".....KHHHHHHHHHHHHHH",
  ".....KHHHHHHHHHHHHHH",
  "....KHHHHHHHHHHHHHHH",
  "....KHHHHHHHHHHHHhHH",
  "....KHHHHhHHHHHHhhHH",
  "....KHHHhHHHHHHh.hHH",
  "....KHHh.hHHHHh...hH",
  "....KHHh..hHHh.....h",
  "....KHHh...hh......."
];
const LOCK = (n, end = ["....KHhh............", "....KHh.............", ".....Kh.............", "......K............."]) =>
  [...Array(n).fill("....KHHh............"), ...end];
const BACK_LONG = (n) => [
  "..........KKKKKKKKKK",
  "........KKHHHHHHHHHH",
  ".......KHHHHHHHHHHHH",
  "......KHHHHHHHHHHHHH",
  ".....KHHHHHHHHHHHHHH",
  ".....KHHHHHHHHHHHHHH",
  "....KHHHHHHHHHHHHHHH",
  ...Array(n).fill("...KhHHHHHHHHHHHHHHH")
];

add("hair", "long", "Longs", {
  hairBack: S(6, [...BACK_LONG(18),
    "...KhhHHHHHHHHHHHHHH", "...KhhHHHHHHHHHHHHHH", "...KhhhHHHHHHHHHHHHH", "...KhhhHHHHHHHHHHHHH",
    "...KhhhhHHHHHHHHHHHH", "...KKhhhHHHHHHHHHHHH", "....KhhhhHHHHHHHHHHH", "....KKhhhhHHHHHHHHHH",
    ".....KKKhhhhhhhhhhhh", ".......KKKKKKKKKKKKK"]),
  hairFront: S(5, [...FRINGE, ...LOCK(6)])
});
add("hair", "court", "Courts", {
  hairFront: S(5, [
    "...........KKKKKKKKK",
    ".........KKHHHHHHHHH",
    "........KHHHHHLLHHHH",
    ".......KHHHHHLLHHHHH",
    "......KHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHhHHHHHhHHH",
    "....KHHHHh.hHHHh.hHH",
    "....KHHHh...hHh...hH",
    "....KHHh.....h.....h",
    ".....KHh............",
    ".....KHh............",
    "......Kh............",
    ".......K............"
  ])
});
add("hair", "carre", "Carré", {
  hairBack: S(6, [...BACK_LONG(14), "...KhhHHHHHHHHHHHHHH", "...KKKKKKKKKKKKKKKKK"]),
  hairFront: S(5, [...FRINGE, ...LOCK(4, ["....KHHh............", "....KhhK............", "....KKK............."])])
});
add("hair", "couettes", "Couettes", {
  hairBack: S(4, [
    "....................",
    "....................",
    "............KKKKKKKK",
    "..........KKHHHHHHHH",
    ".........KHHHHHHHHHH",
    "....KK..KHHHHHHHHHHH",
    "...KHHKKHHHHHHHHHHHH",   // 10
    "..KHHHHHHHHHHHHHHHHH",
    "..KHHLHHHHHHHHHHHHHH",
    ".KHHLHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    ".KHHHHhHHHHHHHHHHHHH",
    "KHHHHhKHHHHHHHHHHHHH",
    "KHHHHhK.............",
    "KHHHHhK.............",
    "KHHHhhK.............",
    "KHHHhhK.............",   // 20
    "KHHHhhK.............",
    "KHHHhhK.............",
    "KHHHhhK.............",
    "KHHhhhK.............",
    ".KHHhhK.............",
    ".KHHhhK.............",
    ".KHhhK..............",
    ".KHhhK..............",
    "..KhhK..............",
    "..KhhK..............",   // 30
    "...KhK..............",
    "...KK..............."
  ]),
  head: S(8, [".....KRK............", "....KRRRK...........", ".....KRK............"]),
  hairFront: S(5, [...FRINGE, ...LOCK(3)])
});
add("hair", "chignon", "Chignon", {
  hairBack: S(0, [
    "..............KKKKKK",
    "............KKHHHHHH",
    "...........KHHHHLLHH",
    "...........KHHHHHHHH",
    "...........KhHHHHHHH",
    "............KhhhHHHH",
    "...........KHhhhhhhh",
    "..........KHHHHHHHHH"
  ]),
  hairFront: S(5, ["...........KHHHHHHHH", ...FRINGE.slice(1), ...LOCK(4)])
});
add("hair", "piques", "Piques", {
  hairBack: S(0, [
    "............K.......",
    "...........KHK....K.",
    "...K.......KHHK..KHK",
    "...KK.....KHHHHKKHHH",
    "...KHK...KHHHHHHHHHH",
    "....KHKKKHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    ".KKKKHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "...KHHHHHHHHHHHHHHHH",
    "KKKHHHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "...KHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "...KhHHHHHHHHHHHHHHH",
    "....KhHHHHHHHHHHHHHH",
    ".....KhhHHHHHHHHHHHH",
    "......KKKKKKKKKKKKKK"
  ]),
  hairFront: S(7, [
    ".......HHHHHHHHHHHHH",
    "......HHHHHHHHHHHHHH",
    ".....KHHHHHHHLLHHHHH",
    ".....KHHHHHHLLHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHhHHHHHHhHHHHH",
    "....KHHhhHHHHhhHHHhH",
    "....KHHh.hHHh..hHh.h",
    "....KHHh..hh....h...",
    "....KHh.............",
    "....KHh.............",
    ".....Kh.............",
    "......K............."
  ])
});
add("hair", "undercut", "Undercut cyber", {
  hairFront: A2(5, [
    "...........KKKKKKKKK",
    ".........KKHHHHHHHHH",
    "........KhhHHHHHHHHH",
    ".......KhhhhHHHHHHHH",
    "......KhhhhhhHHHHHHH",
    "......KhhhhhhHHHHHHH",
    "......KhhhhhhhHHHHHH",
    ".......KhhhhhhhHHHHH",
    "........KhhhhhhhHHHH",
    "........K.....KhhHHH",
    "........K.......KhHH",
    "........K.........KH",
    "....................",
    "....................",
    "...................."
  ], [
    "...........KKKKKKKKK",
    ".........KKHHHHHHHHH",
    "........KHHHHLLHHHHH",
    ".......KHHHHLLHHHHHH",
    "......KHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHhHHH",
    "....KHHHHHHHHhhh.hHH",
    "....KHHHHHHHh.....hH",
    "....KHHHHhhh........",
    "....KKKKK..........."
  ])
});
add("hair", "afro", "Bouclés", {
  hairBack: S(1, [
    "..........KKKKKKKKKK",
    "........KKHHHHHHHHHH",
    "......KKHHLHHHLHHHHH",
    ".....KHHHHHHHHHHHHHH",
    "....KHLHHHHHHHHHHHHH",
    "...KHHHHHHHHHHHHHHLH",
    "...KHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",   // 10
    ".KHHHHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    ".KhHHHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    ".KHHHHHHHHHHHHHHHHHH",
    ".KhHHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",
    "..KhHHHHHHHHHHHHHHHH",
    "..KHHHHHHHHHHHHHHHHH",   // 20
    "...KhHHHHHHHHHHHHHHH",
    "...KHHHHHHHHHHHHHHHH",
    "....KhHHHHHHHHHHHHHH",
    ".....KKhHHHHHHHHHHHH",
    ".......KKKKKKKKKKKKK"
  ]),
  hairFront: S(6, [
    "..........HHHHHHHHHH",
    "........KHHHHHHHHHHH",
    ".......KHHHHHHLHHHHH",
    "......KHHHHHHHHHHHHH",
    "......KHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    ".....KhHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    ".....KhH.HHHHH.HHHH.",
    ".....KHH...H.....H..",
    "......Kh............"
  ])
});
add("hair", "hime", "Coupe hime", {
  hairBack: S(6, [...BACK_LONG(22), "...KhhHHHHHHHHHHHHHH", "...KhhHHHHHHHHHHHHHH", "...KhhhHHHHHHHHHHHHH",
    "...KhhhHHHHHHHHHHHHH", "...KhhhhHHHHHHHHHHHH", "...KKKKKKKKKKKKKKKKK"]),
  hairFront: S(5, [
    "...........KKKKKKKKK",
    ".........KKHHHHHHHHH",
    "........KHHHHHHLLHHH",
    ".......KHHHHHHLLHHHH",
    "......KHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    ".....KHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHHHHHHHHHHHHHH",
    "....KHHhhhhhhhhhhhhh",
    "....KHHhKKKKKKKKKKKK",
    "....KHHh............",
    "....KHHh............",
    "....KHHh............",
    "....KHHh............",
    "....KHHHK...........",
    "....KHHHK...........",
    "....KHHHK...........",
    "....KHHHK...........",
    "....KHHHK...........",
    "....KhhhK...........",
    "....KKKKK..........."
  ])
});
add("hair", "rase", "Rasé", { hairFront: S(8, [
  ".............KKKKKKK",
  "...........KKhhhhhhh",
  "..........Khhhhhhhhh",
  ".........KhhhhhhhhhL",
  "........Khhhhh.....h",
  "........Khh.........",
  "........Kh.........."
]) });

/* --- Haut (épaules : ligne 32) --- */
add("top", "tshirt", "T-shirt", { top: S(32, [
  "...........KKAAAAAKK",
  "..........KAAAAAAAAA",
  ".........KAAKAAAAAAA",
  ".........KaaKAAAAAAA",
  ".........KKKKaAAAAAA",
  "............KaAAAAAA",
  "............KaAAAAAA",
  "............KaaaaaaA"
]) });
add("top", "debardeur", "Débardeur", { top: S(32, [
  "............KAK.....",
  "............KAAK....",
  "............KAAAKKKK",
  "............KAAAAAAA",
  "............KaAAAAAA",
  "............KaAAAAAA",
  "............KaAAAAAA",
  "............KaaaaaaA"
]) });
add("top", "mariniere", "Marinière", { top: S(32, [
  "...........KKXXXXXKK",
  "..........KAAAAAAAAA",
  ".........KXXKXXXXXXX",
  ".........KAAKAAAAAAA",
  ".........KKKKXXXXXXX",
  "............KAAAAAAA",
  "............KxXXXXXX",
  "............KaaaaaaA"
]) });
add("top", "sweat", "Sweat à capuche", { top: S(31, [
  ".............KaaK...",
  "...........KKAAAAKWK",
  "..........KAAAAAAAWA",
  ".........KAAKAAAAAWA",
  ".........KAAKAAAAAAA",
  ".........KAAKAKKKKKK",
  ".........KAAKAKaaaaa",
  ".........KaaKAKaaaaa",
  ".........KKKKaaaaaaa"
]) });
add("top", "uniforme", "Uniforme", { top: S(32, [
  "...........KKAAAKXXR",
  "..........KAAAAAKXXR",
  ".........KAAKAAAKXXR",
  ".........KAAKAAAKXRr",
  ".........KAAKAAAAKXR",
  ".........KAAKAAAAKXX",
  ".........KaaKaAAAAKX",
  ".........KKKKaaaaaKX"
]) });
add("top", "kimono", "Kimono", { top: S(32, [
  "...........KKAAAAKSS",
  "..........KAAAAAAAKS",
  ".........KAAKAAAAAAK",
  "........KAAAKAAAAAAA",
  ".......KAAAAKAAAAAAA",
  ".......KAAAAKYYYYYYY",
  ".......KaaaaKYyYYYYY",
  ".......KKKKKKaAAAAAA",
  "............KaaaaaaA"
]) });
add("top", "techwear", "Veste techwear", { top: S(31, [
  ".............KNNNK..",
  "...........KKNNNNNNK",
  "..........KNNNNNNNKA",
  ".........KNAKNNNNNKA",
  ".........KNAKNNNNNKA",
  ".........KNNKAAAAAKA",
  ".........KNNKNNNNNKA",
  ".........KAAKNNNNNKA",
  ".........KKKKNNNNNKA"
]) });
add("top", "trench", "Trench-coat", { top: S(32, [
  "...........KKAAAAKXX",
  "..........KAAAAAAKXX",
  ".........KAAKAAAAKXX",
  ".........KAAKAAAAAKX",
  ".........KAAKAAAAAKX",
  ".........KAAKNNNNNNN",
  ".........KaaKAAAAAKA",
  ".........KKKKAAAAAKA",
  "............KAAAAAKA",
  "............KAAAAK..",
  "............KAAAAK..",
  "............KaaaaK..",
  "............KKKKKK.."
]) });
add("top", "robe", "Robe", { top: S(32, [
  "...........KKAAAAAKK",
  "..........KAAAAAAAAA",
  ".........KAAKAAAAAAA",
  ".........KaaKAAAAAAA",
  ".........KKKKaAAAAAA",
  "............KaAAAAAA",
  "............KZZZZZZZ",
  "............KaAAAAAA",
  "...........KAAAAAAAA",
  "...........KAAAAAAAA",
  "..........KAAaAAAaAA",
  "..........KAaAAAaAAA",
  "..........KKKKKKKKKK"
]) });
add("top", "armure", "Armure de chasseur", { top: S(31, [
  ".........KKKK.......",
  "........KXXXXKKKKKKK",
  ".......KXXxxXKGGGGGG",
  ".......KxxxxxKGXXGGG",
  "........KKKKKKGGGGAA",
  ".........KGGKgGGGAZA",
  ".........KGGKgGGGGAA",
  ".........KggKgGGGGGG",
  ".........KKKKgggggYY"
]) });
add("top", "netrunner", "Combinaison netrunner", { top: S(31, [
  "..............KNNK..",
  "...........KKNNNNNNN",
  "..........KNNCNNNNNN",
  ".........KNNKCNNNNNN",
  ".........KNNKNCNNNNN",
  ".........KNCKNNCNNNN",
  ".........KNCKNNNCCCC",
  ".........KNCKNNNNNNN",
  ".........KKKKNNNNNNN"
]) });

/* --- Bas (taille : ligne 40) --- */
add("bottom", "short", "Short", { bottom: S(40, [
  "............KAAAAAAA",
  "............KAAAAAAA",
  ".............KAAAAAK",
  ".............KKKKKK."
]) });
add("bottom", "jupe", "Jupe", { bottom: S(40, [
  "............KAAAAAAA",
  "...........KAAAAAAAA",
  "..........KAAAAAAAAA",
  "..........KKKKKKKKKK"
]) });
add("bottom", "plissee", "Jupe plissée", { bottom: S(40, [
  "............KAAAAAAA",
  "...........KAaAAaAAa",
  "..........KAaAAaAAaA",
  "..........KaKaaKaaKa",
  "..........KKKKKKKKKK"
].map((r, i) => (i === 3 ? "..........KAaAAaAAaA" : r))) });
add("bottom", "pantalon", "Pantalon", { bottom: S(40, [
  "............KAAAAAAA",
  "............KAAAAAAA",
  ".............KAAAAKK",
  ".............KAAAaK.",
  ".............KAAAaK.",
  ".............KaaaaK."
]) });
add("bottom", "cargo", "Cargo", { bottom: S(40, [
  "............KAAAAAAA",
  "............KAAAAAAA",
  "............KAKKAAKK",
  "............KAaaKaK.",
  ".............KAAAaK.",
  ".............KaaaaK."
]) });
add("bottom", "jupe-neon", "Jupe néon", { bottom: S(40, [
  "............KNNNNNNN",
  "...........KNNNNNNNN",
  "..........KNNNNNNNNN",
  "..........KAAAAAAAAA",
  "..........KKKKKKKKKK"
]) });

/* --- Chaussures (lignes 44 à 47) --- */
add("shoes", "baskets", "Baskets", { shoes: S(45, [
  ".............KAAAAK.",
  "............KAWWAAK.",
  "............KKKKKKK."
]) });
add("shoes", "bottes", "Bottes", { shoes: S(42, [
  ".............KAAAAK.",
  ".............KAAAAK.",
  ".............KAZAAK.",
  ".............KAAAAK.",
  "............KAAAAAK.",
  "............KKKKKKK."
]) });
add("shoes", "mocassins", "Mocassins", { shoes: S(46, [
  "............KAAAAAK.",
  "............KKKKKKK."
]) });
add("shoes", "geta", "Geta", { shoes: S(45, [
  ".............KSASSK.",
  ".............KAAAAK.",
  "............KKQKKQK."
]) });
add("shoes", "neon", "Bottes néon", { shoes: S(42, [
  ".............KNNNNK.",
  ".............KAAAAK.",
  ".............KNNNNK.",
  ".............KNNNNK.",
  "............KNNNNNK.",
  "............KAAAAAK."
]) });
add("shoes", "pieds-nus", "Pieds nus", {});

/* --- Tête (après les cheveux) --- */
add("head", "aucun", "Rien", {});
add("head", "noeud", "Nœud", { head: L(4, 4, [
  "KK...KK",
  "KAK.KAK",
  "KAZKAaK",
  "KAK.KAK",
  "KK...KK"
]) });
add("head", "chat", "Oreilles de chat", { head: S(0, [
  "........K...........",
  ".......KHK..........",
  ".......KHHK.........",
  "......KHBHK.........",
  "......KHBBHK........",
  ".....KHBBBHK........",
  ".....KHHHHHHK......."
]) });
add("head", "lapin", "Oreilles de lapin", { head: S(0, [
  "..........KK........",
  ".........KXXK.......",
  ".........KXBK.......",
  ".........KXBK.......",
  ".........KXBK.......",
  ".........KXBK.......",
  ".........KXXK......."
].map((r, i) => r)) });
add("head", "cornes", "Cornes", { head: S(1, [
  ".....K..............",
  "....KnK.............",
  "....KnK.............",
  "....KNnK............",
  ".....KNnK...........",
  ".....KNNnK..........",
  "......KNNK.........."
]) });
add("head", "aureole", "Auréole", { head: S(0, [
  "..........YYYYYYYYYY",
  "........YY..........",
  "..........YYYYYYYYYY"
]) });
add("head", "couronne", "Couronne", { head: S(0, [
  "..........K....K....",
  "..........KK..KYK...",
  "..........KYKKYYYK..",
  "..........KYYYYRYYKK",
  "..........KYYYYYYYYY",
  "..........KyyyyyyyyY",
  "..........KKKKKKKKKK"
]) });
add("head", "casque", "Casque audio", { head: S(3, [
  ".........KKKKKKKKKKK",
  "........KNNNNNNNNNNN",
  ".......KNKKKKKKKKKKK",
  "......KNK...........",
  ".....KNK............",
  ".....KNK............",
  ".....KNK............",
  ".....KNK............",
  ".....KNK............",
  "..KKKNK.............",
  ".KAANNK.............",
  ".KAZNNK.............",
  ".KAANNK.............",
  ".KAANNK.............",
  ".KAANNK.............",
  "..KKKKK............."
]) });
add("head", "casquette", "Casquette", { head: S(4, [
  "...........KKKKKKKKK",
  ".........KKAAAAAAAAA",
  "........KAAAAAAAAAAA",
  ".......KAAAAAAAAAAZZ",
  "......KAAAAAAAAAAAZZ",
  "......KAAAAAAAAAAAAA",
  ".....KKKKKKKKKKKKKKK",
  ".....KaaaaaaaaaaaaaA",
  "......KKKKKKKKKKKKKK"
]) });
add("head", "bonnet", "Bonnet", { head: S(1, [
  "..................KK",
  ".................KXX",
  "..................KK",
  "...........KKKKKKKKK",
  ".........KKAAAAAAAAA",
  "........KAAAAAAAAAAA",
  ".......KAAZAAAZAAAZA",
  "......KAAZAAAZAAAZAA",
  "......KAAAAAAAAAAAAA",
  ".....KaaaaaaaaaaaaaA",
  ".....KAaAaAaAaAaAaAa",
  ".....KaaaaaaaaaaaaaA",
  "......KKKKKKKKKKKKKK"
]) });
add("head", "sorciere", "Chapeau de sorcière", { head: L(8, 2, [
  "............KKK.........",
  "...........KAAAK........",
  "...........KAAK.........",
  "..........KAAAK.........",
  ".........KAAAAAK........",
  "........KAAAAAAAK.......",
  ".......KKKKKKKKKKK......",
  ".......KYYYYYYYYYK......",
  "......KAAAAAAAAAAAK.....",
  "..KKKKAAAAAAAAAAAAAKKKK.",
  ".KaaaaaaaaaaaaaaaaaaaaaK",
  "..KKKKKKKKKKKKKKKKKKKKK."
]) });
add("head", "antennes", "Antennes cyber", { head: S(0, [
  ".........KCK........",
  ".........KCK........",
  "..........G.........",
  "..........G.........",
  "...........G........",
  "...........G........",
  "...........G........"
]) });
add("head", "fleur", "Fleur", { head: L(5, 5, [
  ".KFK.",
  "KFYFK",
  ".KFK.",
  "..v..",
]) });

/* --- Visage --- */
add("face", "aucun", "Rien", {});
add("face", "lunettes", "Lunettes rondes", { face: S(16, [
  "..........AAAAAA....",
  ".........A......A...",
  ".........A......A...",
  "......AAAA......AAAA",
  ".........A......A...",
  ".........A......A...",
  ".........A......A...",
  "..........AAAAAA...."
]) });
add("face", "soleil", "Lunettes de soleil", { face: S(17, [
  ".........KKKKKKKKKKK",
  "......KKKKNNNNNNKKKK",
  ".........KNWNNNNK...",
  ".........KNNWNNNK...",
  "..........KNNNNK....",
  "...........KKKK....."
]) });
add("face", "visiere", "Visière cyber", { face: S(17, [
  ".......KKKKKKKKKKKKK",
  "......KAAAAAAAAAAAAA",
  "......KZZZZZZZZZZZZZ",
  "......KAAAAAAAAAAAAA",
  ".......KaaaaaaaaaaaA",
  "........KKKKKKKKKKKK"
]) });
add("face", "masque", "Masque", { face: S(23, [
  ".........K..........",
  ".........KKKKKKKKKKK",
  ".........KAAAAAAAAAA",
  ".........KAAAAAaAaAA",
  "..........KAAAAAAAAA",
  "...........KKaaaaaaa",
  ".............KKKKKKK"
]) });
add("face", "bandeau", "Cache-œil", { face: A2(15, [
  "...................K",
  ".................KK.",
  "..........KKKKKK....",
  ".........KNNNNNNK...",
  ".........KNNNNNNK...",
  ".........KNNNNNNK...",
  "..........KNNNNK....",
  "...........KKKK....."
], [
  "....................",
  "....................",
  "....................",
  "....................",
  "....................",
  "....................",
  "....................",
  "...................."
]) });
add("face", "pansement", "Pansement", { face: A2(23, [
  "....................",
  "....................",
  "...................."
], [
  "....................",
  "..........KKKKK.....",
  "..........KXxXK.....",
].map((r) => r)) });
add("face", "peinture", "Peintures de guerre", { face: S(24, [
  ".........AAA........",
  "....................",
  "..........AAA......."
]) });

/* --- Dos (derrière tout) --- */
add("back", "aucun", "Rien", {});
add("back", "ange", "Ailes d'ange", { back: S(22, [
  "..KK................",
  ".KXXK...............",
  "KXXXXK..............",
  "KXXXXXKK............",
  "KXxXXXXXKK..........",
  "KXXxXXXXXXK.........",
  ".KXXxXXXXXK.........",
  ".KXXXxXXXXK.........",
  "..KXXXxXXXK.........",
  "..KxXXXXXXK.........",
  "...KxXXXXXK.........",
  "...KXxXXXK..........",
  "....KxXXXK..........",
  "....KXxXK...........",
  ".....KxXK...........",
  "......KK............"
]) });
add("back", "demon", "Ailes de démon", { back: S(20, [
  "K...................",
  "KK..................",
  "KnK.................",
  "KnNKK...............",
  "KnNNNKK.............",
  "KnNNNNNKK...........",
  "KnNNNNNNNK..........",
  "KnNNNNNNNK..........",
  "KnNNNNNNNK..........",
  "KnNKNNNNNK..........",
  "KnK.KNNNNK..........",
  "KK...KNNNK..........",
  "K.....KNNK..........",
  "......KNK...........",
  ".......K............"
]) });
add("back", "cape", "Cape", { back: S(31, [
  "..........KKKKKKKKKK",
  ".........KAAAAAAAAAA",
  "........KAAAAAAAAAAA",
  "........KAAAAAAAAAAA",
  ".......KaAAAAAAAAAAA",
  ".......KaAAAAAAAAAAA",
  ".......KaAAAAAAAAAAA",
  "......KaaAAAAAAAAAAA",
  "......KaaAAAAAAAAAAA",
  "......KaaAAAAAAAAAAA",
  ".....KaaaAAAAAAAAAAA",
  ".....KaaaAAAAAAAAAAA",
  ".....KaaaaAAAAAAAAAA",
  ".....KKKKKKKKKKKKKKK"
]) });
add("back", "queue", "Queue de chat", { back: A2(30, Array(14).fill("...................."), [
  "....................",
  "...KK...............",
  "..KHHK..............",
  ".KHhhK..............",
  ".KHhK...............",
  ".KHhK...............",
  "..KHhK..............",
  "...KHhK.............",
  "....KHhK............",
  ".....KHHK...........",
  "......KHHK..........",
  ".......KHHKK........",
  "........KHHHK.......",
  ".........KKKK......."
]) });
add("back", "katana", "Katana", { back: L(0, 0, [
  "....................................KRRK",
  "...................................KNNK.",
  "..................................KRRK..",
  "..................................KNNK..",
  ".................................KRRK...",
  "................................KNNK....",
  "...............................KRRK.....",
  "...............................KNNK.....",
  "..............................KRRK......",
  ".............................KNNK.......",
  "............................KRRK........",
  "...........................KYYyYK.......",
  "..........................KYYyYK........",
  "..........................KXxKK.........",
  ".........................KXxK...........",
  ".........................KXxK...........",
  "........................KXxK............",
  ".......................KXxK.............",
  "......................KXxK..............",
  "......................KXxK..............",
  ".....................KXxK...............",
  "....................KXxK................",
  "...................KXxK.................",
  "...................KXxK.................",
  "..................KXxK..................",
  ".................KXxK...................",
  "................KXxK....................",
  "...............KXxK.....................",
  "...............KXxK.....................",
  "..............KXxK......................",
  ".............KXxK.......................",
  "............KXxK........................",
  "............KXxK........................",
  "...........KXxK.........................",
  "..........KXxK..........................",
  ".........KXxK...........................",
  ".........KXxK...........................",
  "........KXxK............................",
  ".......KXxK.............................",
  "......KXxK..............................",
  "......KXxK..............................",
  ".....KXxK...............................",
  "....KXxK................................",
  "...KXxK.................................",
  "...KXxK.................................",
  "..KXxK..................................",
  ".KXxK...................................",
  "..KK...................................."
]) });
add("back", "meca", "Ailes mécaniques", { back: S(18, [
  "KKKKK...............",
  "KCGGGKKK............",
  ".KGGGGGGKK..........",
  "..KCGGGGGGK.........",
  "KKKKKKGGGGK.........",
  "KCGGGGKGGGK.........",
  ".KGGGGGKGGK.........",
  "..KCGGGGKGK.........",
  "KKKKKGGGGKK.........",
  "KCGGGKGGGGK.........",
  ".KGGGGKGGGK.........",
  "..KKKKKKKKK........."
]) });
add("back", "flammes", "Aura de flammes", { back: S(14, [
  "........O...........",
  ".......OYO..........",
  "......OYO...........",
  ".....OYYO...........",
  "....OYYO............",
  "....OYO.............",
  "...OYYO.............",
  "...OYO..............",
  "..OYYO..............",
  "..OYO...............",
  ".OYYO...............",
  ".OYO................",
  ".OYO................",
  "OYYO................",
  "OYO.................",
  "OYO.................",
  "OYYO................",
  ".OYO................",
  ".OYYO...............",
  "..OYO...............",
  "..OYYO..............",
  "...OYYO.............",
  "....OYYOO...........",
  ".....OOYYOOO........",
  ".......OOOYYYOOOOOOO",
  "..........OOOOOOOOOO"
]) });

/* ---------- Fonds (dessinés par une fonction : couleur du pixel (x, y)) ---------- */

// Petit hasard toujours identique pour un même pixel (étoiles, briques…).
const rnd = (x, y, k = 0) => { let n = (x * 374761 + y * 668265 + k * 982451) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
// Dégradé vertical en paliers (effet pixel art), du haut (a) vers le bas (b).
const grad = (a, b, y, steps = 6) => mix(a, b, Math.floor((y / H) * steps) / (steps - 1));

export const BACKGROUNDS = {
  aucun: null,
  uni: (x, y) => "#2a2840",
  nuit: (x, y) => (rnd(x, y) > 0.975 ? (rnd(x, y, 1) > 0.5 ? "#ffffff" : "#bcd0ff") : grad("#0a0a24", "#3a1e5a", y)),
  synthwave: (x, y) => {
    const dx = x - 19.5, dy = y - 20;
    if (y < 26) {
      if (dx * dx + dy * dy < 110 && (y < 17 || y % 3 !== 0)) return y < 15 ? "#ffd23f" : y < 20 ? "#ff8a2a" : "#ff2a6d";
      return rnd(x, y) > 0.985 ? "#ffffff" : grad("#1a0a36", "#a0205a", y, 5);
    }
    const row = y - 26;
    if ([0, 2, 5, 9, 14, 20].includes(row) || Math.abs((x - 19.5) / (row + 2)) % 2.2 < 0.25) return "#ff2a9a";
    return "#1a0a2a";
  },
  ville: (x, y) => {
    const tall = [26, 30, 22, 34, 28, 18, 24, 32, 20, 27][Math.floor(x / 4)];
    if (y > H - tall + 14) {
      if (x % 4 !== 3 && y % 3 === 1 && rnd(Math.floor(x / 4), y) > 0.45) return rnd(x, y, 2) > 0.3 ? "#fcee0a" : "#00f0ff";
      return x % 4 === 3 ? "#120e20" : "#1c1830";
    }
    return rnd(x, y) > 0.98 ? "#ffffff" : grad("#2a1450", "#ff2a6d", y, 7);
  },
  matrix: (x, y) => {
    const head = Math.floor(rnd(x, 0, 3) * 60) - 10;
    const d = head - y;
    if (x % 2 === 0 && d >= 0 && d < 14) return d === 0 ? "#d0ffe0" : mix("#3dff9a", "#05140a", d / 14);
    return "#05140a";
  },
  sakura: (x, y) => {
    if (rnd(x, y, 4) > 0.965) return rnd(x, y, 5) > 0.5 ? "#ffffff" : "#ff9fc4";
    return grad("#ffd6e8", "#c87ab8", y, 6);
  },
  donjon: (x, y) => {
    const row = Math.floor(y / 4), off = row % 2 ? 3 : 0;
    if (y % 4 === 3 || (x + off) % 6 === 5) return "#1a1622";
    const torch = (Math.abs(x - 3) < 2 || Math.abs(x - 36) < 2) && y > 14 && y < 20;
    if (torch) return y < 17 ? (rnd(x, y) > 0.5 ? "#ffd23f" : "#ff8a2a") : "#5a3a20";
    return rnd(Math.floor((x + off) / 6), row) > 0.5 ? "#3a3448" : "#332e40";
  },
  ciel: (x, y) => {
    const cloud = (cx, cy, r) => (x - cx) ** 2 + ((y - cy) * 1.8) ** 2 < r * r;
    if (cloud(8, 10, 6) || cloud(13, 9, 5) || cloud(30, 18, 5) || cloud(34, 17, 4)) return y % 4 === 0 ? "#e4ecff" : "#ffffff";
    return grad("#5aa8ff", "#c8e8ff", y, 6);
  },
  arcade: (x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? "#2a1a40" : "#1a1030"),
  abysse: (x, y) => {
    const dx = x - 19.5, dy = y - 24, r = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(r - 18 - Math.sin(Math.atan2(dy, dx) * 5) * 2) < 0.8) return "#b58cff";
    return rnd(x, y) > 0.98 ? "#ff2a6d" : mix("#2a0a3a", "#000000", Math.min(1, r / 24));
  },
  dore: (x, y) => (rnd(x, y) > 0.96 ? "#ffffff" : grad("#fff0a0", "#c08a1e", y, 6))
};

/* ---------- Assemblage ---------- */

const byId = (slot, id) => (ART[slot] || []).find((it) => it.id === id);
const findC = (list, id) => (list.find((c) => c.id === id) || list[0]).c;

// look : { skin, eyes, eyeColor, mouth, hair, hairColor, top, topColor, bottom, bottomColor, shoes, shoesColor,
//          head, headColor, face, faceColor, back, backColor, bg }
// Renvoie un tableau W*H de couleurs ("#rrggbb" ou null pour transparent).
export function compose(look) {
  const px = new Array(W * H).fill(null);
  const bg = BACKGROUNDS[look.bg];
  if (bg) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px[y * W + x] = bg(x, y);

  const skin = findC(SKINS, look.skin);
  const eye = findC(EYE_COLORS, look.eyeColor);
  const pal = (slotColor) => {
    const cl = findC(COLORS, slotColor);
    const hair = findC(COLORS, look.hairColor);
    return { ...FIXED, S: skin[0], s: skin[1], E: eye[0], e: eye[1], H: hair[0], h: hair[1], L: hair[2], A: cl[0], a: cl[1], Z: cl[2] };
  };

  // calque → { palette, dessin }
  const layers = {};
  const slots = [["eyes", null], ["mouth", null], ["hair", "hairColor"], ["top", "topColor"], ["bottom", "bottomColor"],
    ["shoes", "shoesColor"], ["head", "headColor"], ["face", "faceColor"], ["back", "backColor"]];
  for (const [slot, colorKey] of slots) {
    const item = byId(slot, look[slot]);
    if (!item) continue;
    const p = pal(colorKey ? look[colorKey] : null);
    for (const [name, layer] of Object.entries(item.layers)) (layers[name] ||= []).push([p, layer]);
  }
  layers.body = [[pal(null), BODY]];
  if (look.blush !== false) layers.blush = [[pal(null), BLUSH]];

  for (const name of ORDER) {
    for (const [p, layer] of layers[name] || []) {
      layer.rows.forEach((row, dy) => {
        const y = layer.y + dy;
        if (y < 0 || y >= H) return;
        for (let dx = 0; dx < row.length; dx++) {
          const ch = row[dx];
          if (ch === ".") continue;
          const x = layer.x + dx;
          if (x < 0 || x >= W) continue;
          px[y * W + x] = p[ch] || "#ff00ff";   // magenta = lettre inconnue (erreur de dessin)
        }
      });
    }
  }
  return px;
}

// Dessine le personnage dans un canvas, agrandi `scale` fois (pixels nets).
export function drawAvatar(canvas, look, scale = 6) {
  const px = compose(look);
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < px.length; i++) {
    if (!px[i]) continue;
    ctx.fillStyle = px[i];
    ctx.fillRect((i % W) * scale, Math.floor(i / W) * scale, scale, scale);
  }
}
