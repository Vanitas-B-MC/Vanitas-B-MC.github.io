// js/perso-paint.js — petit moteur de pixel art pour le Personnage.
// Les éléments sont décrits par des formes (ellipses, polygones, courbes) dans l'espace du CORPS (96 × 200 pixels).
// Chaque forme est ensuite « pixellisée » dans une vue :
//   - la vue corps (1 pixel de forme = 1 pixel),
//   - la vue portrait (zoom ≈ ×2,4 sur le buste) : les mêmes formes donnent automatiquement plus de détails.
// L'ombrage est fait façon pixel art : contour coloré, bande de lumière en haut à gauche, ombre en bas à droite.

/* ---------- Couleurs ---------- */

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a, b, t) => {
  const pa = rgb(a), pb = rgb(b);
  return hex(pa.map((v, i) => v + (pb[i] - v) * t));
};
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

// Une rampe = 6 couleurs du plus sombre au plus clair : [k noir coloré, o contour, d ombre forte, s ombre, b base, l lumière].
export const K = 0, O = 1, D = 2, SH = 3, B = 4, LI = 5;

// Recoloration d'un pixel de l'OC : sa luminosité est repérée sur la rampe d'origine,
// puis on prend la couleur au même endroit dans la rampe choisie.
export function remapper(ref, target) {
  if (ref === target) return null;
  const R = ref.map(rgb), T = target.map(rgb), L = R.map(lum);
  return (c) => {
    const l = lum(c);
    if (l <= L[0]) return T[0].map((v) => v * Math.max(0.35, l / Math.max(1, L[0])));
    for (let i = 0; i < 5; i++) {
      if (l <= L[i + 1]) {
        const t = (l - L[i]) / Math.max(1e-6, L[i + 1] - L[i]);
        return T[i].map((v, j) => v + (T[i + 1][j] - v) * t);
      }
    }
    const t = Math.min(1, (l - L[5]) / Math.max(1, 255 - L[5]));
    return T[5].map((v) => v + (255 - v) * t * 0.6);
  };
}

/* ---------- Formes (espace du corps) ---------- */
// Une forme : { bb: [x0, y0, x1, y1], in(x, y) → booléen }.

export const ell = (cx, cy, rx, ry = rx) => ({
  bb: [cx - rx, cy - ry, cx + rx, cy + ry],
  in: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
});

export const rect = (x, y, w, h) => ({ bb: [x, y, x + w, y + h], in: (px, py) => px >= x && px <= x + w && py >= y && py <= y + h });

export function poly(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return {
    pts,
    bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    in(x, y) {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    }
  };
}

// Courbe lisse (Catmull-Rom) passant par les points → polygone. closed = forme fermée.
export function smooth(pts, closed = true, steps = 6) {
  const out = [];
  const n = pts.length;
  const P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
export const curve = (pts) => poly(smooth(pts));

// Capsule (segment épais), rayon r1 au début et r2 à la fin.
export function cap(x1, y1, x2, y2, r1, r2 = r1) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, r = Math.max(r1, r2);
  return {
    bb: [Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r],
    in(x, y) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L2));
      const ex = x1 + t * dx - x, ey = y1 + t * dy - y;
      return ex * ex + ey * ey <= (r1 + (r2 - r1) * t) ** 2;
    }
  };
}

// Chaîne de capsules (bras, jambes, queue…) : points [x, y, r].
export const limb = (pts) => U(...pts.slice(1).map((p, i) => cap(pts[i][0], pts[i][1], p[0], p[1], pts[i][2], p[2])));

const bbU = (list) => [Math.min(...list.map((b) => b[0])), Math.min(...list.map((b) => b[1])), Math.max(...list.map((b) => b[2])), Math.max(...list.map((b) => b[3]))];
export const U = (...s) => { s = s.filter(Boolean); return { bb: bbU(s.map((x) => x.bb)), in: (x, y) => s.some((f) => f.in(x, y)) }; };
export const Dif = (a, ...b) => ({ bb: a.bb, in: (x, y) => a.in(x, y) && !b.some((f) => f.in(x, y)) });
export const Int = (a, b) => ({ bb: [Math.max(a.bb[0], b.bb[0]), Math.max(a.bb[1], b.bb[1]), Math.min(a.bb[2], b.bb[2]), Math.min(a.bb[3], b.bb[3])], in: (x, y) => a.in(x, y) && b.in(x, y) });
// Miroir gauche ↔ droite autour de l'axe du corps (x = 48).
export const CX = 48.5;   // axe du corps de la base (pixels 33 à 63)
export const mirror = (s) => ({ bb: [2 * CX - s.bb[2], s.bb[1], 2 * CX - s.bb[0], s.bb[3]], in: (x, y) => s.in(2 * CX - x, y) });
export const both = (s) => U(s, mirror(s));
export const mx = (pts) => pts.map(([x, y, ...r]) => [2 * CX - x, y, ...r]);
export const move = (s, dx, dy) => ({ bb: [s.bb[0] + dx, s.bb[1] + dy, s.bb[2] + dx, s.bb[3] + dy], in: (x, y) => s.in(x - dx, y - dy) });

/* ---------- Vues ---------- */

export class View {
  // fwd : corps → vue ; inv : vue → corps ; k : zoom moyen ; anchors : points du visage propres à la vue.
  constructor(name, w, h, fwd, inv, k, anchors = {}) {
    Object.assign(this, { name, w, h, fwd, inv, k, anchors });
    this.buf = new Uint8ClampedArray(w * h * 4);
    this.clip = null;   // Uint8Array : 1 = on peut peindre
  }

  set(x, y, c, a = 255) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (this.clip && !this.clip[i]) return;
    const j = i * 4;
    if (a >= 255) { this.buf[j] = c[0]; this.buf[j + 1] = c[1]; this.buf[j + 2] = c[2]; this.buf[j + 3] = 255; return; }
    const t = a / 255, u = this.buf[j + 3] / 255;
    this.buf[j] = c[0] * t + this.buf[j] * (1 - t);
    this.buf[j + 1] = c[1] * t + this.buf[j + 1] * (1 - t);
    this.buf[j + 2] = c[2] * t + this.buf[j + 2] * (1 - t);
    this.buf[j + 3] = 255 * (t + u * (1 - t));
  }

  // Rectangle de la vue couvert par une boîte du corps.
  box(bb) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const fx of [0, 0.5, 1]) for (const fy of [0, 0.5, 1]) {
      const [px, py] = this.fwd(bb[0] + (bb[2] - bb[0]) * fx, bb[1] + (bb[3] - bb[1]) * fy);
      x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
    }
    return [Math.max(0, Math.floor(x0) - 2), Math.max(0, Math.floor(y0) - 2), Math.min(this.w - 1, Math.ceil(x1) + 2), Math.min(this.h - 1, Math.ceil(y1) + 2)];
  }

  // Masque de la forme dans la vue.
  mask(shape) {
    const [x0, y0, x1, y1] = this.box(shape.bb);
    const w = Math.max(0, x1 - x0 + 1), h = Math.max(0, y1 - y0 + 1);
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [bx, by] = this.inv(x0 + x + 0.5, y0 + y + 0.5);
      if (shape.in(bx, by)) m[y * w + x] = 1;
    }
    return { x0, y0, w, h, m };
  }

  // Remplit une forme. col : une rampe (6 couleurs) ou une couleur "#rrggbb".
  // o : { outline (true), flat (false), shadow, light (largeurs en pixels du corps), lightDir, alpha, only (masque autorisé) }
  fill(shape, col, o = {}) {
    const M = this.mask(shape);
    this.paint(M, col, o);
    return M;
  }

  paint(M, col, o = {}) {
    const { x0, y0, w, h, m } = M;
    const ramp = Array.isArray(col) ? col.map(rgb) : null;
    const flatC = ramp ? null : rgb(col);
    const outline = o.outline !== false;
    const oc = o.outlineColor ? rgb(o.outlineColor) : ramp ? ramp[O] : null;
    const inM = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
    const capS = (o.shadow ?? 2.2) * this.k, capL = (o.light ?? 1.3) * this.k;
    const [lx, ly] = o.lightDir || [-0.55, -0.85];
    const march = (x, y, dx, dy, cap) => {
      let n = 0;
      for (let s = 1; s <= cap + 1; s++) { if (!inM(Math.round(x + dx * s), Math.round(y + dy * s))) return n; n = s; }
      return n;
    };
    const a = o.alpha ?? 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!m[y * w + x]) continue;
      const edge = !inM(x - 1, y) || !inM(x + 1, y) || !inM(x, y - 1) || !inM(x, y + 1);
      let c;
      if (edge && outline && oc && !(o.openTop && !inM(x, y - 1) && inM(x - 1, y) && inM(x + 1, y))) c = oc;
      else if (!ramp) c = flatC;
      else if (o.flat) c = ramp[o.flat === true ? B : o.flat];
      else {
        const dd = march(x, y, -lx, -ly, capS);
        const dl = march(x, y, lx, ly, capL);
        c = dd <= capS * 0.4 ? ramp[D] : dd <= capS ? ramp[SH] : dl <= capL && !o.noLight ? ramp[LI] : ramp[B];
      }
      this.set(x0 + x, y0 + y, c, a);
    }
  }

  // Trait (suite de points du corps). w : épaisseur en pixels du corps (au moins 1 pixel dans la vue).
  line(pts, col, w = 0.6, clipShape = null, alpha = 255) {
    const c = rgb(col);
    const vp = pts.map(([x, y]) => this.fwd(x, y));
    const r = Math.max(0.55, (w * this.k) / 2);
    for (let i = 0; i < vp.length - 1; i++) {
      const [ax, ay] = vp[i], [bx, by] = vp[i + 1];
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const X0 = Math.floor(Math.min(ax, bx) - r - 1), X1 = Math.ceil(Math.max(ax, bx) + r + 1);
      const Y0 = Math.floor(Math.min(ay, by) - r - 1), Y1 = Math.ceil(Math.max(ay, by) + r + 1);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
        const ex = ax + t * dx - px, ey = ay + t * dy - py;
        if (ex * ex + ey * ey > r * r) continue;
        if (clipShape) { const [qx, qy] = this.inv(px, py); if (!clipShape.in(qx, qy)) continue; }
        this.set(x, y, c, alpha);
      }
    }
  }
  curveLine(pts, col, w, clipShape, alpha) { this.line(smooth(pts, false, 5), col, w, clipShape, alpha); }

  // Point (rayon en pixels du corps ; au moins 1 pixel dans la vue).
  dot(x, y, col, r = 0.5, alpha = 255) {
    const [px, py] = this.fwd(x, y);
    const R = Math.max(0.5, r * this.k);
    const c = rgb(col);
    for (let yy = Math.floor(py - R); yy <= Math.ceil(py + R); yy++) for (let xx = Math.floor(px - R); xx <= Math.ceil(px + R); xx++) {
      if ((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2 <= R * R || (R <= 0.5 && xx === Math.floor(px) && yy === Math.floor(py))) this.set(xx, yy, c, alpha);
    }
  }

  // Calque de l'OC (pixels exacts) avec recoloration par type de pixel.
  bitmap(layer, maps = {}, dy = 0, yMin = -1e9, yMax = 1e9) {
    if (!layer) return;
    if (!layer._px) {
      const raw = Uint8Array.from(atob(layer.d), (ch) => ch.charCodeAt(0));
      layer._px = layer.b === 2 ? Uint16Array.from({ length: raw.length / 2 }, (_, i) => raw[2 * i] | (raw[2 * i + 1] << 8)) : raw;
      layer._pal = layer.pal.map((p) => ({ k: p[0], c: rgb("#" + p.slice(1, 7)), a: p.length > 7 ? parseInt(p.slice(7, 9), 16) : 255 }));
    }
    const data = layer._px, pal = layer._pal;
    const cache = new Map();
    const oy = (this.oy || 0) + dy;
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (!v) continue;
      const ly = layer.y + Math.floor(i / layer.w);
      if (ly < yMin || ly > yMax) continue;
      const p = pal[v - 1];
      let c = cache.get(v);
      if (!c) {
        const f = maps[p.k];
        c = f ? f(p.c) : p.c;
        cache.set(v, c);
      }
      this.set(layer.x + (i % layer.w), layer.y + oy + Math.floor(i / layer.w), c, p.a);
    }
  }

  // Calque PNG (perso-assets.js) avec recoloration : maps[type](couleur) → couleur.
  image(layer, maps = {}, dy = 0) {
    if (!layer) return;
    const f = maps[layer.k];
    const cache = new Map();
    const { rgba, w } = layer, oy = (this.oy || 0) + dy;
    for (let i = 0, n = rgba.length / 4; i < n; i++) {
      const a = rgba[i * 4 + 3];
      if (!a) continue;
      let c = [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]];
      if (f) {
        const key = (c[0] << 16) | (c[1] << 8) | c[2];
        let m = cache.get(key);
        if (!m) cache.set(key, (m = f(c)));
        c = m;
      }
      this.set(layer.x + (i % w), layer.y + oy + Math.floor(i / w), c, a);
    }
  }

  // Applique un masque de découpe (forme en coordonnées de la vue) : null = aucun.
  setClip(fn) {
    if (!fn) { this.clip = null; return; }
    this.clip = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (fn(x, y)) this.clip[y * this.w + x] = 1;
  }

  a(name) { return this.anchors[name]; }
}
