// Plan du bateau (avant en haut) : zones de rappel et de trapèze, équipage déplaçable,
// centre vélique (CV), centre de dérive (CD) et tendance de route due au poids.
import { clamp } from '../physics/model';
import type { Boat } from '../physics/model';
import type { Scene, Surface } from './scene';
import { BUOY_COL } from './scene';
import { boomAngle, crewRadius, drawCrew, drawGhosts, drawSail, hullPath, mastX, trampoline } from './shapes';

const FONT = 'Barlow, sans-serif';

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
  const beta = boomAngle(f);
  const len = 0.48 * b.L;
  const cvX = -f.sgn * Math.sin(beta) * len * 0.35 * sc;
  const cvY = (-mastX(b) + Math.cos(beta) * len * 0.35) * sc;
  const cdY = -(b.type === 'catamaran' ? -0.02 : 0.05) * b.L * sc - f.xr * 1.5 * sc;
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
  mark(cvX, cvY, css.luff, 'CV');
  mark(0, cdY, css.bear, 'CD');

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
