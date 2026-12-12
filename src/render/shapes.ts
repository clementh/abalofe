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
  if (b.type === 'catamaran') {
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
  if (b.type === 'catamaran')
    ctx.fillRect((-b.B / 2) * sc + 0.2 * sc, -0.1 * b.L * sc, (b.B - 0.4) * sc, 0.32 * b.L * sc);
}

/** Position du mât depuis le centre (m, vers l'avant). */
export function mastX(b: Boat): number {
  return b.type === 'catamaran' ? 0.08 * b.L : b.id === 'optimist' ? 0.3 * b.L : 0.18 * b.L;
}

/** Angle de bôme (rad) : réglage automatique selon le vent apparent, plus la part choquée. */
export function boomAngle(f: Forces): number {
  const a = Math.abs(f.awa) / DEG;
  return clamp((a - 12) * 0.55, 4, 85) * DEG + f.eased * 25 * DEG;
}

/** Teinte de la toile : tranche sur la coque blanche, l'eau turquoise et les couleurs de l'équipage. */
const SAIL_COLOR = '#1d3550';

export interface SailGeometry {
  /** pied de mât, point d'écoute (bout de bôme) et creux de la voile, en px dans le repère du bateau */
  mast: [number, number];
  clew: [number, number];
  belly: [number, number];
}

/**
 * Voile vue du dessus : la bôme part sous le vent selon le réglage automatique, et le creux de la voile est poussé
 * dans le sens où souffle le vent apparent (sous le vent au près, vers l'avant au vent arrière).
 */
export function sailGeometry(b: Boat, f: Forces, sc: number, flog = 0, ratio = 1): SailGeometry {
  const mx = -mastX(b) * sc;
  const lee = -f.sgn;
  const beta = boomAngle(f) * ratio + flog;
  const len = (b.type === 'catamaran' ? 0.5 : 0.48) * b.L * sc;
  const clew: [number, number] = [lee * Math.sin(beta) * len, mx + Math.cos(beta) * len];
  // direction vers laquelle souffle le vent apparent, dans le repère écran du bateau (x tribord, y arrière)
  const windToX = -Math.sin(f.awa);
  const windToY = Math.cos(f.awa);
  const dx = clew[0];
  const dy = clew[1] - mx;
  let nx = -dy / len;
  let ny = dx / len;
  if (nx * windToX + ny * windToY < 0) {
    nx = -nx;
    ny = -ny;
  }
  const camber = flog ? 0.04 : 0.18;
  return { mast: [0, mx], clew, belly: [dx / 2 + nx * len * camber * 2, mx + dy / 2 + ny * len * camber * 2] };
}

function sailShape(ctx: CanvasRenderingContext2D, g: SailGeometry): void {
  ctx.beginPath();
  ctx.moveTo(g.mast[0], g.mast[1]);
  ctx.quadraticCurveTo(g.belly[0], g.belly[1], g.clew[0], g.clew[1]);
  ctx.closePath();
}

/**
 * Voile pleine, lisible sur l'eau comme sur la coque blanche : toile foncée à liseré clair, ombre portée.
 */
export function drawSail(
  ctx: CanvasRenderingContext2D,
  b: Boat,
  f: Forces,
  sc: number,
  t: number,
  shadow = false,
): void {
  const flog = Math.abs(f.awa) < 22 * DEG ? Math.sin(t * 18) * 0.25 : 0;
  const sails: { g: SailGeometry; hasBoom: boolean }[] = [{ g: sailGeometry(b, f, sc, flog), hasBoom: true }];
  if (b.jib) {
    // foc : amuré à l'étrave, longueur 0,3 L, un peu plus bordé que la grand-voile
    const g = sailGeometry(b, f, sc, flog, 0.75);
    const tack: [number, number] = [0, -b.L * 0.47 * sc];
    const k = 0.62;
    const shift = (p: [number, number]): [number, number] => [
      tack[0] + (p[0] - g.mast[0]) * k,
      tack[1] + (p[1] - g.mast[1]) * k,
    ];
    sails.push({ g: { mast: tack, clew: shift(g.clew), belly: shift(g.belly) }, hasBoom: false });
  }
  const lw = Math.max(1.2, sc * 0.035);
  if (shadow) {
    ctx.save();
    ctx.translate(4, 5);
    ctx.fillStyle = '#00000030';
    for (const v of sails) {
      sailShape(ctx, v.g);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const v of sails) {
    sailShape(ctx, v.g);
    ctx.fillStyle = SAIL_COLOR;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
    if (v.hasBoom) {
      ctx.strokeStyle = SAIL_COLOR;
      ctx.lineWidth = lw * 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(v.g.mast[0], v.g.mast[1]);
      ctx.lineTo(v.g.clew[0], v.g.clew[1]);
      ctx.stroke();
    }
  }
  const main = sails[0]!.g;
  ctx.fillStyle = SAIL_COLOR;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(main.mast[0], main.mast[1], Math.max(3, sc * 0.09), 0, 7);
  ctx.fill();
  ctx.stroke();
}

export function crewRadius(sc: number): number {
  return Math.max(4, 0.24 * sc);
}

export function drawCrew(ctx: CanvasRenderingContext2D, b: Boat, crew: readonly CrewMember[], sc: number): void {
  crew.forEach((c, i) => {
    const px = c.y * sc;
    const py = -c.x * sc;
    if (Math.abs(c.y) > b.lim.yHiking + 0.01) {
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

/** Position conseillée : cercle pointillé à la couleur de l'équipier, relié à sa position actuelle. */
export function drawGhosts(
  ctx: CanvasRenderingContext2D,
  crew: readonly CrewMember[],
  ghosts: readonly { x: number; y: number }[],
  sc: number,
  lineColor = '#ffffff',
): void {
  const r = crewRadius(sc);
  ctx.save();
  ghosts.forEach((g, i) => {
    const c = crew[i];
    if (!c) return;
    const gx = g.y * sc;
    const gy = -g.x * sc;
    const far = Math.hypot(gx - c.y * sc, gy + c.x * sc) > r * 1.5;
    ctx.setLineDash([4, 4]);
    if (far) {
      ctx.strokeStyle = lineColor;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c.y * sc, -c.x * sc);
      ctx.lineTo(gx, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = crewColor(i);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(gx, gy, r + 2, 0, 7);
    ctx.stroke();
  });
  ctx.restore();
}
