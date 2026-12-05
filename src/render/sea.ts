// Vue du plan d'eau : la caméra suit le bateau, le vent vient du haut (nord).
import { KN } from '../physics/model';
import type { Scene, Surface } from './scene';
import { BUOY_COL } from './scene';
import { drawCrew, drawSail, hullPath, trampoline } from './shapes';

const FONT = 'Barlow, sans-serif';
const TITLE_FONT = '"Barlow Semi Condensed", sans-serif';

// Traits de vent : positions monde, repliées autour de la caméra.
const parts = Array.from({ length: 140 }, () => ({ x: Math.random() * 400, y: Math.random() * 400 }));
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** Échelle du plan d'eau (px/m) : le champ couvre environ 13 longueurs de bateau. */
export const seaScale = (W: number, H: number, L: number): number => Math.min(W, H) / (L * 13);

export function drawSea(S: Surface, s: Scene): void {
  const { ctx, W, H } = S;
  if (!W) return;
  const { b, st, f } = s;
  const sc = seaScale(W, H, b.L);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, s.css.sea);
  g.addColorStop(1, s.css.sea2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const toS = (x: number, y: number): [number, number] => [W / 2 + (x - st.x) * sc, H / 2 - (y - st.y) * sc];

  // vent
  const spanX = W / sc;
  const spanY = H / sc + 4;
  const drift = s.tws * KN * 0.5;
  ctx.strokeStyle = '#ffffff40';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const p of parts) {
    if (!s.paused) p.y -= drift / 60;
    const rx = mod(p.x - st.x + spanX / 2, spanX) - spanX / 2;
    const ry = mod(p.y - st.y + spanY / 2, spanY) - spanY / 2;
    const sx = W / 2 + rx * sc;
    const sy = H / 2 - ry * sc;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + 8 + s.tws * 0.8);
  }
  ctx.stroke();

  // sillage
  if (s.trail.length > 1) {
    ctx.strokeStyle = '#ffffff70';
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.trail.forEach(([x, y], i) => {
      const [sx, sy] = toS(x, y);
      if (i) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    });
    const [bx, by] = toS(st.x, st.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // bouées
  s.buoys.forEach((bu, i) => {
    const [sx, sy] = toS(bu.x, bu.y);
    const r = Math.max(7, 0.3 * b.L * sc);
    if (i === s.idx) {
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(sx, sy, bu.r * sc, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!s.reduceMotion) {
        const k = (s.clock * 0.8) % 1;
        ctx.strokeStyle = `rgba(255,106,31,${1 - k})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, r + k * 18, 0, 7);
        ctx.stroke();
      }
    }
    ctx.fillStyle = i < s.idx ? '#9fb7bb' : BUOY_COL;
    ctx.strokeStyle = '#7a2c06';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(r * 1.1)}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), sx, sy + 1);
  });

  // flèche vers la bouée suivante si elle est hors champ (sous la barre d'infos)
  const nb = s.buoys[s.idx];
  if (nb) {
    const [sx, sy] = toS(nb.x, nb.y);
    if (sx < 0 || sy < 0 || sx > W || sy > H) {
      const ang = Math.atan2(sy - H / 2, sx - W / 2);
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const hx = W / 2 - 34;
      const hyTop = H / 2 - 90;
      const hyBot = H / 2 - 34;
      const k = Math.min(Math.abs(c) > 1e-6 ? hx / Math.abs(c) : 1e9, sn < 0 ? hyTop / -sn : sn > 0 ? hyBot / sn : 1e9);
      const ax = W / 2 + c * k;
      const ay = H / 2 + sn * k;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = BUOY_COL;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(Math.round(Math.hypot(nb.x - st.x, nb.y - st.y)) + ' m', ax - c * 26, ay - sn * 26);
    }
  }

  // bateau
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(st.psi);
  ctx.fillStyle = '#00000030';
  ctx.save();
  ctx.translate(3, 4);
  hullPath(ctx, b, sc);
  ctx.fill();
  ctx.restore();
  hullPath(ctx, b, sc);
  ctx.fillStyle = '#f7f9fa';
  ctx.fill();
  ctx.strokeStyle = '#0b2a33';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0b2a3355';
  trampoline(ctx, b, sc);
  drawSail(ctx, b, f, sc, s.clock);
  drawCrew(ctx, b, s.crew, sc);
  ctx.restore();

  // rose du vent
  ctx.save();
  ctx.translate(W - 46, 46);
  ctx.fillStyle = '#04262ecc';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(-8, 8);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('vent', 0, -26);
  ctx.restore();
}
