// Vecteurs de forces à afficher sur le plan du bateau (vue de dessus) : forces de la voile au centre vélique (CV),
// forces de l'eau au centre de dérive (CD). Module pur, sans DOM. Voir docs/modele.md, « Vecteurs de forces ».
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

export type VecteurId = 'propulsion' | 'laterale' | 'velique' | 'resistance' | 'antiderive';

export interface Vecteur {
  id: VecteurId;
  nom: string;
  /** point d'application (m, repère du bateau) */
  origine: Point;
  /** force (N, repère du bateau) */
  F: Point;
  /** qui exerce la force : le vent sur la voile, ou l'eau sur la coque et les appendices */
  milieu: 'air' | 'eau';
}

/** Position longitudinale du pied de mât (m, depuis le centre du bateau). */
export function mastX(b: Boat): number {
  return b.type === 'cata' ? 0.08 * b.L : b.id === 'optimist' ? 0.3 * b.L : 0.18 * b.L;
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
export function vecteurs(b: Boat, f: Forces, phi: number): Vecteur[] {
  const { cv, cd } = centres(b, f, phi);
  const lat = -f.sgn * f.Fside; // la voile pousse sous le vent
  return [
    { id: 'velique', nom: 'Force vélique', origine: cv, F: { x: f.Fdrive, y: lat }, milieu: 'air' },
    { id: 'propulsion', nom: 'Propulsion', origine: cv, F: { x: f.Fdrive, y: 0 }, milieu: 'air' },
    { id: 'laterale', nom: 'Force latérale', origine: cv, F: { x: 0, y: lat }, milieu: 'air' },
    { id: 'resistance', nom: 'Résistance', origine: { x: cd.x, y: 0 }, F: { x: -f.R, y: 0 }, milieu: 'eau' },
    // pas de dérive latérale dans le modèle : l'eau équilibre exactement la force latérale
    { id: 'antiderive', nom: 'Anti-dérive', origine: cd, F: { x: 0, y: -lat }, milieu: 'eau' },
  ];
}

/** Moment de lacet (N·m) d'un ensemble de forces, > 0 = rotation horaire vue de dessus (vers tribord). */
export function momentLacet(vs: readonly Vecteur[]): number {
  return vs.reduce((m, v) => m + v.origine.x * v.F.y - v.origine.y * v.F.x, 0);
}
