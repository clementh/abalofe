// Formes du bateau, communes à la vue du plan d'eau et au plan du bateau.
// Repère local : avant = -y écran, tribord = +x écran ; unités en mètres multipliées par sc (px/m).
import type { CrewMember } from '../boats/boats';
import type { Boat, Forces } from '../physics/model';
import { clamp, DEG } from '../physics/model';
import { crewColor } from './scene';

export function hullPath(ctx: CanvasRenderingContext2D, b: Boat, sc: number): void {
  const L = (b.L / 2) * sc;
  const B = (b.B / 2) * sc;
  ctx.beginPath();
  if (b.type === 'cata') {
    const hw = 0.2 * sc;
    const off = B - hw;
    for (const sx of [-1, 1]) {
      const cx = sx * off;
      ctx.moveTo(cx, -L);
      ctx.quadraticCurveTo(cx + hw * 1.3, -L * 0.3, cx + hw, L);
      ctx.lineTo(cx - hw, L);
      ctx.quadraticCurveTo(cx - hw * 1.3, -L * 0.3, cx, -L);
    }
  } else if (b.id === 'optimist') {
    ctx.moveTo(-B * 0.55, -L);
    ctx.lineTo(B * 0.55, -L);
    ctx.quadraticCurveTo(B * 1.05, -L * 0.2, B * 0.92, L);
    ctx.lineTo(-B * 0.92, L);
    ctx.quadraticCurveTo(-B * 1.05, -L * 0.2, -B * 0.55, -L);
  } else {
    ctx.moveTo(0, -L);
    ctx.bezierCurveTo(B * 0.9, -L * 0.6, B * 1.05, 0, B * 0.82, L);
    ctx.lineTo(-B * 0.82, L);
    ctx.bezierCurveTo(-B * 1.05, 0, -B * 0.9, -L * 0.6, 0, -L);
  }
  ctx.closePath();
}

export function trampoline(ctx: CanvasRenderingContext2D, b: Boat, sc: number): void {
  if (b.type === 'cata') ctx.fillRect((-b.B / 2) * sc + 0.2 * sc, -0.1 * b.L * sc, (b.B - 0.4) * sc, 0.32 * b.L * sc);
}

/** Position du mât depuis le centre (m, vers l'avant). */
export function mastX(b: Boat): number {
  return b.type === 'cata' ? 0.08 * b.L : b.id === 'optimist' ? 0.3 * b.L : 0.18 * b.L;
}

/** Angle de bôme (rad) : réglage automatique selon le vent apparent, plus la part choquée. */
export function boomAngle(f: Forces): number {
  const a = Math.abs(f.awa) / DEG;
  return clamp((a - 12) * 0.55, 4, 85) * DEG + f.choque * 25 * DEG;
}

export function drawSail(
  ctx: CanvasRenderingContext2D,
  b: Boat,
  f: Forces,
  sc: number,
  t: number,
  col = '#fbfaf5',
): void {
  const mx = -mastX(b) * sc;
  const lee = -f.sgn;
  const beta = boomAngle(f);
  const len = (b.type === 'cata' ? 0.5 : 0.48) * b.L * sc;
  const flog = Math.abs(f.awa) < 22 * DEG ? Math.sin(t * 18) * 0.25 : 0;
  const ex = lee * Math.sin(beta + flog) * len;
  const ey = mx + Math.cos(beta + flog) * len;
  const belly = lee * len * 0.16;
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1.5, sc * 0.06);
  if (b.foc) {
    const jy = -b.L * 0.47 * sc;
    const jl = 0.3 * b.L * sc;
    const jb = beta * 0.75;
    ctx.beginPath();
    ctx.moveTo(0, jy);
    ctx.quadraticCurveTo(
      lee * jl * 0.35 + belly * 0.4,
      jy + jl * 0.55,
      lee * Math.sin(jb) * jl,
      jy + Math.cos(jb) * jl,
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, mx);
  ctx.quadraticCurveTo(ex / 2 + belly * Math.cos(beta), (mx + ey) / 2 + Math.abs(belly) * Math.sin(beta) * 0.3, ex, ey);
  ctx.stroke();
  ctx.fillStyle = '#123';
  ctx.beginPath();
  ctx.arc(0, mx, Math.max(2, sc * 0.07), 0, 7);
  ctx.fill();
}

export function crewRadius(sc: number): number {
  return Math.max(4, 0.24 * sc);
}

export function drawCrew(ctx: CanvasRenderingContext2D, b: Boat, crew: readonly CrewMember[], sc: number): void {
  crew.forEach((c, i) => {
    const px = c.y * sc;
    const py = -c.x * sc;
    if (Math.abs(c.y) > b.lim.yRappel + 0.01) {
      // au trapèze : on dessine le câble
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -mastX(b) * sc);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.fillStyle = crewColor(i);
    ctx.strokeStyle = '#0b2a33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, crewRadius(sc), 0, 7);
    ctx.fill();
    ctx.stroke();
  });
}
