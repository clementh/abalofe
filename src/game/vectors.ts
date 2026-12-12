// Vecteurs de forces à afficher sur le plan du bateau (vue de dessus) : forces de la voile au centre vélique (CV),
// forces de l'eau au centre de dérive (CD). Module pur, sans DOM. Voir docs/model.md, « Vecteurs de forces ».
//
// Repère du bateau : x > 0 vers l'avant, y > 0 vers tribord (m) ; forces en newtons dans ce même repère.
// Le modèle calcule directement les tendances de route ; ces vecteurs les illustrent. Les points d'application
// sont donc placés pour que chaque couple ait le signe de la tendance correspondante :
// - forces latérales (voile au CV, anti-dérive au CD) ↔ tendance d'assiette ;
// - propulsion (au CV, décalé par la gîte) et résistance (dans l'axe) ↔ tendance de gîte.
import type { Boat, Forces } from '../physics/model';

export interface Point {
  x: number;
  y: number;
}

export type ForceId = 'drive' | 'sideForce' | 'sailForce' | 'drag' | 'lateralResistance';

export interface ForceVector {
  id: ForceId;
  name: string;
  /** point d'application (m, repère du bateau) */
  origin: Point;
  /** force (N, repère du bateau) */
  F: Point;
  /** qui exerce la force : le vent sur la voile, ou l'eau sur la coque et les appendices */
  medium: 'air' | 'water';
}

/** Position longitudinale du pied de mât (m, depuis le centre du bateau). */
export function mastX(b: Boat): number {
  return b.type === 'catamaran' ? 0.08 * b.L : b.id === 'optimist' ? 0.3 * b.L : 0.18 * b.L;
}

/**
 * Centre vélique et centre de dérive projetés sur le plan du bateau.
 * - CV : en arrière du mât ; la gîte le décale latéralement de hCE·sin φ (sous le vent quand le bateau gîte
 *   sous le vent) ;
 * - CD : un peu devant le CV à équipage neutre (léger ardent), et il suit le centre de gravité :
 *   `x_CD − x_CV = 0,5 (0,04 L + 3 xr)`, la même forme que la tendance d'assiette du modèle.
 */
export function centres(b: Boat, f: Forces, phi: number): { cv: Point; cd: Point } {
  const cvX = mastX(b) - 0.16 * b.L;
  return {
    cv: { x: cvX, y: b.hCE * Math.sin(phi) },
    cd: { x: cvX + 0.5 * (0.04 * b.L + 3 * f.xr), y: 0 },
  };
}

/** Forces horizontales sur le bateau, dans l'ordre de dessin. */
export function forceVectors(b: Boat, f: Forces, phi: number): ForceVector[] {
  const { cv, cd } = centres(b, f, phi);
  const lat = -f.sgn * f.Fside; // la voile pousse sous le vent
  return [
    { id: 'sailForce', name: 'Force vélique', origin: cv, F: { x: f.Fdrive, y: lat }, medium: 'air' },
    { id: 'drive', name: 'Propulsion', origin: cv, F: { x: f.Fdrive, y: 0 }, medium: 'air' },
    { id: 'sideForce', name: 'Force latérale', origin: cv, F: { x: 0, y: lat }, medium: 'air' },
    { id: 'drag', name: 'Résistance', origin: { x: cd.x, y: 0 }, F: { x: -f.R, y: 0 }, medium: 'water' },
    // pas de dérive latérale dans le modèle : l'eau équilibre exactement la force latérale
    { id: 'lateralResistance', name: 'Anti-dérive', origin: cd, F: { x: 0, y: -lat }, medium: 'water' },
  ];
}

/** Moment de lacet (N·m) d'un ensemble de forces, > 0 = rotation horaire vue de dessus (vers tribord). */
export function yawMoment(vs: readonly ForceVector[]): number {
  return vs.reduce((m, v) => m + v.origin.x * v.F.y - v.origin.y * v.F.x, 0);
}
