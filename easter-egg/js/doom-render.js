// js/doom-render.js — « Purge Néon » : moteur de rendu en raycasting (comme Wolfenstein 3D et les débuts de Doom).
//
// L'image (320 × 168) est calculée pixel par pixel dans un Uint32Array :
//   1. sol et plafond texturés, ligne par ligne (« floor casting ») ;
//   2. murs : pour chaque colonne, un rayon avance de case en case (algorithme DDA) jusqu'à un mur ;
//      les portes sont un plan au milieu de leur case, qui coulisse quand elles s'ouvrent ;
//   3. sprites (ennemis, objets, projectiles), triés du plus loin au plus proche et masqués par les murs
//      grâce à la distance gardée pour chaque colonne (z-buffer) ;
//   4. l'arme du joueur par-dessus.
// La distance assombrit tout vers une brume violette.

import { TS } from "./doom-assets.js";

export const VW = 320;
export const VH = 168;
const FOG = [10, 6, 20];

function shade(c, f) {
  const r = c & 255;
  const gg = (c >> 8) & 255;
  const b = (c >> 16) & 255;
  return (0xff000000 | ((b * f + FOG[2] * (1 - f)) << 16) | ((gg * f + FOG[1] * (1 - f)) << 8) | (r * f + FOG[0] * (1 - f))) >>> 0;
}
const fogF = (d) => Math.max(0.12, Math.min(1, 1.15 - d * 0.075));

export function createRenderer(T, S, WP) {
  const zbuf = new Float32Array(VW);

  function frameOf(m) {
    const t = m.type;
    if (t === "x") return S.barrel;
    if (m.state === "dead") return S[`${t}_dead${Math.min(2, Math.floor(m.t / 0.15))}`];
    if (m.state === "pain") return S[`${t}_pain`];
    if (m.state === "stagger") return S[`${t}_pain`];
    if (m.state === "attack") return S[`${t}_attack`];
    return S[`${t}_walk${m.awake ? Math.floor(m.anim * 4) % 2 : 0}`];
  }

  function render(g, out) {
    const p = g.player;
    const dirX = Math.cos(p.a);
    const dirY = Math.sin(p.a);
    const planeX = -dirY * 0.66;
    const planeY = dirX * 0.66;
    const posX = p.x;
    const posY = p.y;
    const half = VH / 2;
    const bobY = p.moving ? Math.abs(Math.sin(p.bob)) * 1.5 : 0;
    const horizon = half + bobY;

    // 1) sol et plafond
    const rdx0 = dirX - planeX;
    const rdy0 = dirY - planeY;
    const rdx1 = dirX + planeX;
    const rdy1 = dirY + planeY;
    const floorT = T.floor;
    const ceilT = T.ceil;
    for (let y = Math.floor(horizon) + 1; y < VH; y++) {
      const rowDist = half / (y - horizon);
      const f = fogF(rowDist);
      const stepX = (rowDist * (rdx1 - rdx0)) / VW;
      const stepY = (rowDist * (rdy1 - rdy0)) / VW;
      let fx = posX + rowDist * rdx0;
      let fy = posY + rowDist * rdy0;
      const cy = Math.floor(2 * horizon - y);
      for (let x = 0; x < VW; x++) {
        const tx = ((fx - Math.floor(fx)) * TS) & (TS - 1);
        const ty = ((fy - Math.floor(fy)) * TS) & (TS - 1);
        out[y * VW + x] = shade(floorT[ty * TS + tx], f);
        if (cy >= 0) out[cy * VW + x] = shade(ceilT[ty * TS + tx], f * 0.85);
        fx += stepX;
        fy += stepY;
      }
    }

    // 2) murs et portes
    for (let x = 0; x < VW; x++) {
      const camX = (2 * x) / VW - 1;
      const rdx = dirX + planeX * camX;
      const rdy = dirY + planeY * camX;
      let mapX = Math.floor(posX);
      let mapY = Math.floor(posY);
      const ddx = Math.abs(1 / rdx);
      const ddy = Math.abs(1 / rdy);
      const stepX = rdx < 0 ? -1 : 1;
      const stepY = rdy < 0 ? -1 : 1;
      let sdx = rdx < 0 ? (posX - mapX) * ddx : (mapX + 1 - posX) * ddx;
      let sdy = rdy < 0 ? (posY - mapY) * ddy : (mapY + 1 - posY) * ddy;
      let side = 0;
      let perp = 64;
      let tex = null;
      let texX = 0;
      for (let guard = 0; guard < 96; guard++) {
        if (sdx < sdy) { sdx += ddx; mapX += stepX; side = 0; } else { sdy += ddy; mapY += stepY; side = 1; }
        if (mapX < 0 || mapY < 0 || mapX >= g.W || mapY >= g.H) break;
        const c = g.grid[mapY][mapX];
        if (c === ".") continue;
        const door = g.doors.get(`${mapX},${mapY}`);
        if (door) {
          // plan de la porte au milieu de la case
          let t;
          let u;
          if (door.horiz) { t = (mapY + 0.5 - posY) / rdy; u = posX + t * rdx - mapX; }
          else { t = (mapX + 0.5 - posX) / rdx; u = posY + t * rdy - mapY; }
          if (t > 0 && u >= door.open && u < 1) { perp = t; tex = T[c]; texX = Math.floor((u - door.open) * TS) & (TS - 1); side = door.horiz ? 1 : 0; break; }
          continue;
        }
        perp = side === 0 ? sdx - ddx : sdy - ddy;
        tex = c === "E" ? (g.level.boss && g.bossAlive ? T.E_off : T.E) : T[c] || T["1"];
        let wallX = side === 0 ? posY + perp * rdy : posX + perp * rdx;
        wallX -= Math.floor(wallX);
        texX = Math.floor(wallX * TS);
        if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) texX = TS - texX - 1;
        break;
      }
      zbuf[x] = perp;
      if (!tex) continue;
      const lineH = VH / perp;
      const top = Math.floor(horizon - lineH / 2);
      const bot = Math.floor(horizon + lineH / 2);
      const f = fogF(perp) * (side ? 0.78 : 1);
      const y0 = Math.max(0, top);
      const y1 = Math.min(VH - 1, bot);
      const stepT = TS / lineH;
      let tpos = (y0 - top) * stepT;
      for (let y = y0; y <= y1; y++) {
        out[y * VW + x] = shade(tex[(Math.min(TS - 1, tpos | 0)) * TS + texX], f);
        tpos += stepT;
      }
    }

    // 3) sprites
    const list = [];
    for (const m of g.monsters) {
      if (m.state === "gone") continue;
      const def = m.type;
      const size = def === "M" ? 1.6 : def === "z" || def === "k" ? 0.75 : def === "x" ? 0.8 : def === "H" ? 1.1 : def === "B" ? 1.2 : 1;
      // chancelant (mode Brutal) : clignote en blanc → exécutable
      const blink = m.state === "stagger" && Math.floor(m.anim * 8) % 2 === 0;
      list.push({ x: m.x, y: m.y, img: frameOf(m), size, lift: (def === "z" || def === "k") && m.state !== "dead" ? 0.35 : 0, white: m.hurt > 0 || blink });
    }
    // taches au sol (mode Brutal) : seulement les proches
    if (g.decals) for (const d of g.decals) if ((d.x - posX) ** 2 + (d.y - posY) ** 2 < 144) list.push({ x: d.x, y: d.y, img: S[d.type], size: 0.5, lift: 0 });
    for (const it of g.items) if (!it.taken) list.push({ x: it.x, y: it.y, img: S[it.type], size: 0.7, lift: 0 });
    for (const pr of g.projectiles) list.push({ x: pr.x, y: pr.y, img: S[pr.type], size: pr.type === "bullet" ? 0.22 : 0.45, lift: pr.type === "bullet" ? 0.42 : 0.3, bright: true });
    for (const e of g.effects) {
      const img = e.type === "boom" ? S[`boom${Math.min(2, Math.floor((e.t / e.life) * 3))}`] : S[e.type];
      if (e.gib) { list.push({ x: e.x, y: e.y, img, size: e.type === "chunk" ? 0.3 : 0.2, lift: Math.max(0, e.z), bright: e.type === "spark" }); continue; }
      list.push({ x: e.x, y: e.y, img, size: e.type === "boom" ? 1.4 : e.type === "puff" ? 0.22 : 0.45, lift: e.type === "boom" ? 0 : 0.4, bright: true });
    }
    const invDet = 1 / (planeX * dirY - dirX * planeY);
    for (const s of list) { s.d = (s.x - posX) ** 2 + (s.y - posY) ** 2; }
    list.sort((a, b) => b.d - a.d);
    for (const s of list) {
      if (!s.img) continue;
      const rx = s.x - posX;
      const ry = s.y - posY;
      const tx = invDet * (dirY * rx - dirX * ry);
      const ty = invDet * (-planeY * rx + planeX * ry);
      if (ty <= 0.1) continue;
      const screenX = Math.floor((VW / 2) * (1 + tx / ty));
      const hgt = (VH / ty) * s.size;
      const floorY = horizon + (VH / 2) / ty;
      const bottom = floorY - (s.lift * VH) / ty;
      const top = bottom - hgt;
      const left = screenX - hgt / 2;
      const f = s.bright ? 1 : fogF(Math.sqrt(s.d));
      const img = s.img;
      const x0 = Math.max(0, Math.floor(left));
      const x1 = Math.min(VW - 1, Math.floor(left + hgt));
      const y0 = Math.max(0, Math.floor(top));
      const y1 = Math.min(VH - 1, Math.floor(bottom));
      for (let x = x0; x <= x1; x++) {
        if (ty >= zbuf[x]) continue;
        const ix = Math.floor(((x - left) / hgt) * img.w);
        if (ix < 0 || ix >= img.w) continue;
        for (let y = y0; y <= y1; y++) {
          const iy = Math.floor(((y - top) / hgt) * img.h);
          if (iy < 0 || iy >= img.h) continue;
          const c = img.data[iy * img.w + ix];
          if (!c) continue;
          out[y * VW + x] = s.white ? 0xffffffff : shade(c, f);
        }
      }
    }

    // 4) arme
    const w = p.kickT > 0 && WP.kick ? WP.kick : WP[`${p.cur}_${p.fireT > 0 ? "fire" : "idle"}`];
    if (w) {
      const bx = p.moving ? Math.round(Math.sin(p.bob * 0.5) * 6) : 0;
      const by = (p.moving ? Math.round(Math.abs(Math.cos(p.bob * 0.5)) * 4) : 0) + Math.round(p.switchT * 160);
      const ox = VW / 2 - w.w / 2 + bx;
      const oy = VH - w.h + 6 + by;
      for (let y = 0; y < w.h; y++) {
        const yy = oy + y;
        if (yy < 0 || yy >= VH) continue;
        for (let x = 0; x < w.w; x++) {
          const c = w.data[y * w.w + x];
          const xx = ox + x;
          if (c && xx >= 0 && xx < VW) out[yy * VW + xx] = c;
        }
      }
    }
  }

  return { render };
}
