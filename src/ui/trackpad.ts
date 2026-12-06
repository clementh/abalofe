// Le plan d'eau sert de trackpad : un glisser déplace l'équipier relativement à sa position.
// Le bateau étant affiché cap en haut, haut = avant et droite = tribord : le geste suit ce qu'on voit.
import type { CrewMember } from '../boats/boats';
import type { Boat, Limits } from '../physics/model';
import { clamp } from '../physics/model';

/** Gain (m par px) : traverser la moitié du petit côté de la vue fait passer d'un bord extrême à l'autre. */
export function trackpadGain(W: number, H: number, b: Boat): number {
  return (2 * b.lim.yMax) / (0.5 * Math.max(1, Math.min(W, H)));
}

/** Nouvelle position après un glisser de (dxPx, dyPx) pixels écran. */
export function moveCrew(
  c: Pick<CrewMember, 'x' | 'y'>,
  dxPx: number,
  dyPx: number,
  mPerPx: number,
  lim: Limits,
): { x: number; y: number } {
  return {
    x: clamp(c.x - dyPx * mPerPx, lim.xMin, lim.xMax),
    y: clamp(c.y + dxPx * mPerPx, -lim.yMax, lim.yMax),
  };
}
