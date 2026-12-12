// Vue principale : le bateau reste fixe, cap en haut ; le plan d'eau, les bouées et le vent tournent autour de lui.
// Les instruments sont incrustés en bas (vue arrière à gauche, vue de côté à droite).
import { KN } from '../physics/model';
import { drawBackView, drawSideView } from './instruments';
import type { Scene, Surface } from './scene';
import { BUOY_COL } from './scene';
import { crewRadius, drawCrew, drawGhosts, drawSail, hullPath, trampoline } from './shapes';
import { instrumentRects, worldToView } from './view';

const FONT = 'Barlow, sans-serif';
const TITLE_FONT = '"Barlow Semi Condensed", sans-serif';

// Traits de vent : positions monde, repliées autour du bateau.
const parts = Array.from({ length: 160 }, () => ({ x: Math.random() * 400, y: Math.random() * 400 }));
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * Échelle (px/m) : le champ couvre environ 10,8 longueurs de bateau sur le petit côté,
 * avec un bateau d'au moins 56 px de long pour rester lisible sur téléphone.
 */
export const seaScale = (W: number, H: number, L: number): number =>
  Math.max((Math.min(W, H) / (L * 13)) * 1.2, 56 / L);

/** Position écran du bateau : centré, un peu au-dessus du milieu pour voir plus loin devant. */
export const boatAnchor = (W: number, H: number): [number, number] => [W / 2, H * 0.45];

export function drawSea(S: Surface, s: Scene): void {
  const { ctx, W, H } = S;
  if (!W) return;
  const { b, st, f } = s;
  const sc = seaScale(W, H, b.L);
  const [cx, cy] = boatAnchor(W, H);
  const toS = (x: number, y: number): [number, number] => {
    const [vx, vy] = worldToView(x - st.x, y - st.y, st.psi, sc);
    return [cx + vx, cy + vy];
  };
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, s.css.sea);
  g.addColorStop(1, s.css.sea2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // vent (souffle vers le sud dans le monde)
  const span = Math.hypot(W, H) / sc + 4;
  const len = (8 + s.tws * 0.8) / sc;
  ctx.strokeStyle = '#ffffff40';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const p of parts) {
    if (!s.paused) p.y -= (s.tws * KN * 0.5) / 60;
    const wx = st.x + mod(p.x - st.x + span / 2, span) - span / 2;
    const wy = st.y + mod(p.y - st.y + span / 2, span) - span / 2;
    const [ax, ay] = toS(wx, wy);
    const [bx, by] = toS(wx, wy - len);
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();

  // sillage
  if (s.trail.length > 1) {
    ctx.strokeStyle = '#ffffff70';
    ctx.lineWidth = 2;
    ctx.beginPath();
    s.trail.forEach(([x, y], i) => {
      const [px, py] = toS(x, y);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }

  // bouées
  s.buoys.forEach((bu, i) => {
    const [bx, by] = toS(bu.x, bu.y);
    const r = Math.max(7, 0.3 * b.L * sc);
    if (i === s.idx) {
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(bx, by, bu.r * sc, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!s.reduceMotion) {
        const k = (s.clock * 0.8) % 1;
        ctx.strokeStyle = `rgba(255,106,31,${1 - k})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, r + k * 18, 0, 7);
        ctx.stroke();
      }
    }
    ctx.fillStyle = i < s.idx ? '#9fb7bb' : BUOY_COL;
    ctx.strokeStyle = '#7a2c06';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round(r * 1.1)}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), bx, by + 1);
  });

  // bateau, fixe et cap en haut
  ctx.save();
  ctx.translate(cx, cy);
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
  ctx.fillStyle = '#cfdde1'; // trampoline clair : la voile foncée reste lisible au-dessus
  trampoline(ctx, b, sc);
  drawCrew(ctx, b, s.crew, sc);
  // vue du dessus, la bôme passe au-dessus des têtes : la voile se dessine après l'équipage
  drawSail(ctx, b, f, sc, s.clock, true);
  if (s.conseil) drawGhosts(ctx, s.crew, s.conseil, sc);
  const selected = s.crew[s.sel];
  if (selected && s.crew.length > 1) {
    ctx.strokeStyle = BUOY_COL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(selected.y * sc, -selected.x * sc, crewRadius(sc) + 4, 0, 7);
    ctx.stroke();
  }
  ctx.restore();

  // instruments incrustés
  const rects = instrumentRects(W, H);
  drawBackView(ctx, rects.arriere, s);
  drawSideView(ctx, rects.cote, s);

  // flèche vers la bouée suivante si elle est hors champ (évite la barre d'infos et les instruments)
  const nb = s.buoys[s.idx];
  if (nb) {
    const [bx, by] = toS(nb.x, nb.y);
    const top = W < 600 ? 110 : 74; // sous la barre d'infos
    const bottom = rects.arriere.y - 18;
    if (bx < 20 || by < top || bx > W - 20 || by > bottom) {
      const ang = Math.atan2(by - cy, bx - cx);
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const k = Math.min(
        Math.abs(c) > 1e-6 ? (W / 2 - 34) / Math.abs(c) : 1e9,
        sn < 0 ? (cy - top) / -sn : sn > 0 ? (bottom - cy) / sn : 1e9,
      );
      const ax = cx + c * k;
      const ay = cy + sn * k;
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
      ctx.fillText(`${Math.round(Math.hypot(nb.x - st.x, nb.y - st.y))} m`, ax - c * 26, ay - sn * 26);
    }
  }

  // rose du vent : la flèche montre d'où vient le vent par rapport au bateau
  ctx.save();
  ctx.translate(W - 46, 46);
  ctx.fillStyle = '#04262ecc';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('vent', 0, 0);
  ctx.rotate(-st.psi);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  // la flèche s'interrompt autour du mot « vent », quelle que soit son orientation
  ctx.moveTo(0, -30);
  ctx.lineTo(0, -17);
  ctx.moveTo(0, 17);
  ctx.lineTo(0, 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.lineTo(-7, 18);
  ctx.lineTo(7, 18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
