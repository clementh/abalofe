// Plan du bateau (avant en haut) : zones de rappel et de trapèze, équipage déplaçable,
// centre vélique (CV), centre de dérive (CD), vecteurs de forces (option) et tendance de route due au poids.
import { centres, forceVectors, type ForceVector } from '../game/vectors';
import { clamp, KN, RHO_AIR } from '../physics/model';
import type { Boat } from '../physics/model';
import type { Scene, Surface } from './scene';
import { BUOY_COL } from './scene';
import { crewRadius, drawCrew, drawGhosts, drawSail, hullPath, trampoline } from './shapes';

const FONT = 'Barlow, sans-serif';
/** forces exercées par le vent (sur la voile) et par l'eau (sur la coque et les appendices) */
export const AIR_COL = '#a855f7';
export const WATER_COL = '#0f9d76';

/** Une flèche de force : longueur proportionnelle à la force, plafonnée pour rester dans le plan. */
function arrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  col: string,
  dash: boolean,
): void {
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ux = dx / len;
  const uy = dy / len;
  const head = Math.min(10, len * 0.5);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = dash ? 1.5 : 3;
  ctx.setLineDash(dash ? [5, 4] : []);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + dx - ux * head * 0.8, y0 + dy - uy * head * 0.8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x0 + dx, y0 + dy);
  ctx.lineTo(x0 + dx - ux * head - uy * head * 0.5, y0 + dy - uy * head + ux * head * 0.5);
  ctx.lineTo(x0 + dx - ux * head + uy * head * 0.5, y0 + dy - uy * head - ux * head * 0.5);
  ctx.closePath();
  ctx.fill();
}

/**
 * Vecteurs de forces : voile au CV (propulsion, force latérale, force vélique en tirets), eau au CD.
 * Repère local centré sur le bateau ; [xMin, xMax] : bords du canevas, pour garder les libellés visibles.
 */
function drawForceVectors(ctx: CanvasRenderingContext2D, s: Scene, sc: number, xMin: number, xMax: number): void {
  const { b, f, css } = s;
  // échelle fixe par bateau : la force vélique d'un vent apparent de 8 nœuds au près fait environ 0,4 L (plafonnée à 0,6 L)
  const fRef = 0.5 * RHO_AIR * b.sailArea * (8 * KN) ** 2 * 1.3;
  const pxN = (0.4 * b.L * sc) / fRef;
  const maxPx = 0.6 * b.L * sc;
  const tips: [ForceVector, number, number, number][] = [];
  for (const v of forceVectors(b, f, s.st.phi)) {
    let dx = v.F.y * pxN;
    let dy = -v.F.x * pxN;
    const len = Math.hypot(dx, dy);
    if (len > maxPx) {
      dx *= maxPx / len;
      dy *= maxPx / len;
    }
    const x0 = v.origin.y * sc;
    const y0 = -v.origin.x * sc;
    arrow(ctx, x0, y0, dx, dy, v.medium === 'air' ? AIR_COL : WATER_COL, v.id === 'sailForce');
    if (v.id !== 'sailForce' && len >= 12) tips.push([v, x0, x0 + dx, y0 + dy]);
  }
  ctx.font = `600 11px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = css.panel;
  for (const [v, x0, x, y] of tips) {
    const txt = `${v.name.toLowerCase()} ${Math.hypot(v.F.x, v.F.y).toFixed(0)} N`;
    const w = ctx.measureText(txt).width;
    let lx: number;
    let ly: number;
    if (v.F.y === 0) {
      // flèche longitudinale : libellé à côté de la pointe, du côté extérieur
      const side = x0 < 0 ? -1 : 1;
      lx = side > 0 ? x + 7 : x - 7 - w;
      ly = y;
    } else {
      // flèche latérale : libellé au-dessus (voile) ou au-dessous (eau) de la pointe
      lx = v.F.y > 0 ? x - w : x;
      ly = y + (v.medium === 'air' ? -11 : 11);
    }
    lx = clamp(lx, xMin + 3, xMax - 3 - w);
    ctx.strokeText(txt, lx, ly);
    ctx.fillStyle = v.medium === 'air' ? AIR_COL : WATER_COL;
    ctx.fillText(txt, lx, ly);
  }
}

export interface PlanGeom {
  sc: number;
  cx: number;
  cy: number;
}

export function planGeom(W: number, H: number, b: Boat): PlanGeom {
  const half = b.lim.yMax + 0.35;
  const sc = Math.min(W / (2 * half), H / (b.L * 1.25));
  return { sc, cx: W / 2, cy: H / 2 + 0.04 * b.L * sc };
}

/** Convertit un point écran du plan en coordonnées bateau (x vers l'avant, y vers tribord, m). */
export function planToBoat(g: PlanGeom, px: number, py: number): { x: number; y: number } {
  return { x: -(py - g.cy) / g.sc, y: (px - g.cx) / g.sc };
}

export function drawPlan(S: Surface, s: Scene): void {
  const { ctx, W, H } = S;
  if (!W) return;
  const { b, f, css } = s;
  const { sc, cx, cy } = planGeom(W, H, b);
  const L2 = (b.L / 2) * sc;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = css.sea;
  ctx.globalAlpha = 0.18;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(cx, cy);

  // zones de rappel et de trapèze (libellés dessinés après la coque pour rester lisibles)
  const labels: [string, number, number][] = [];
  const band = (y0: number, y1: number, col: string, lab: string, top: boolean) => {
    for (const sd of [-1, 1]) {
      ctx.fillStyle = col;
      ctx.fillRect(Math.min(sd * y0, sd * y1) * sc, -L2 * 0.55, Math.abs(y1 - y0) * sc, L2 * 1.1);
    }
    labels.push([lab, y1 * sc, top ? -L2 * 0.55 - 6 : L2 * 0.55 + 14]);
  };
  if (b.trapeze) band(b.lim.yHiking, b.lim.yMax, '#ff6a1f22', 'trapèze', true);
  if (b.hiking) band(b.lim.ySeated, b.lim.yHiking, '#1d8c9e33', 'rappel', false);

  hullPath(ctx, b, sc);
  ctx.fillStyle = css.panel;
  ctx.fill();
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = css.line;
  trampoline(ctx, b, sc);
  ctx.fillStyle = css.muted;
  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  for (const [lab, x, y] of labels) ctx.fillText(lab, x, y);
  drawSail(ctx, b, f, sc, s.clock);

  // équipage, puis repères CV / CD par-dessus
  drawCrew(ctx, b, s.crew, sc);
  if (s.advice) drawGhosts(ctx, s.crew, s.advice, sc, css.ink);
  const selected = s.crew[s.sel];
  if (selected) {
    ctx.strokeStyle = BUOY_COL;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(selected.y * sc, -selected.x * sc, crewRadius(sc) + 5, 0, 7);
    ctx.stroke();
  }
  if (s.forceVectors) drawForceVectors(ctx, s, sc, -cx, W - cx);
  const { cv, cd } = centres(b, f, s.st.phi);
  const mark = (x: number, y: number, col: string, txt: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 7);
    ctx.fill();
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = css.ink;
    ctx.fillText(txt, x + 9, y);
  };
  mark(cv.y * sc, -cv.x * sc, css.luff, 'CV');
  mark(cd.y * sc, -cd.x * sc, css.bear, 'CD');

  // tendance de route due au poids (gîte + assiette)
  const n = f.nHeel + f.nTrim;
  const mag = clamp(Math.abs(n) / 0.5, 0, 1);
  if (mag > 0.05) {
    const dir = Math.sign(n);
    const luff = f.sgn * n > 0;
    const col = luff ? css.luff : css.bear;
    const y0 = -L2 - 10;
    const r = 30;
    const a0 = -Math.PI / 2;
    const a1 = a0 + dir * mag * 1.3;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, y0 + r, r, a0, a1, dir < 0);
    ctx.stroke();
    ctx.save();
    ctx.translate(Math.cos(a1) * r, y0 + r + Math.sin(a1) * r);
    ctx.rotate(a1 + (dir * Math.PI) / 2);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -7);
    ctx.lineTo(-5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '700 14px "Barlow Semi Condensed", sans-serif';
    ctx.textAlign = dir > 0 ? 'left' : 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col;
    ctx.fillText(luff ? 'lofe' : 'abat', dir * (r + 12), y0 + 6);
  }
  ctx.restore();

  // vent apparent (dans le repère du bateau)
  ctx.save();
  ctx.translate(30, 30);
  ctx.rotate(f.awa);
  ctx.strokeStyle = css.ink;
  ctx.fillStyle = css.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(-6, 7);
  ctx.lineTo(6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = css.muted;
  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('vent apparent', 8, 66);
}
