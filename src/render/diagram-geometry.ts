// Géométrie des schémas, sans DOM : passage du repère du bateau au repère du dessin, boîtes englobantes, ordre de
// dessin. Dessin : x vers la droite, y vers le bas (mètres).
import { defaultAnchor, shapePoints } from '../anatomy/geometry';
import type { AnatomyElement, BoatAnatomy, FamilyId, Point, ViewId } from '../anatomy/types';
import type { Bounds } from './viewport';

/** Vue de dessus : étrave en haut, tribord à droite. Vue de côté (depuis tribord) : étrave à droite, haut en haut. */
export function toDrawing(view: ViewId, p: Point): [number, number] {
  return view === 'top' ? [p[1], -p[0]] : [p[0], -p[1]];
}

export function viewBounds(a: BoatAnatomy, view: ViewId): Bounds {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const e of a.elements)
    for (const s of e.views[view].shapes)
      for (const p of shapePoints(s)) {
        const [x, y] = toDrawing(view, p);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return { x0, y0, x1, y1 };
}

/** Point d'attache de l'étiquette, dans le repère du dessin. */
export function anchorOf(e: AnatomyElement, view: ViewId): [number, number] {
  return toDrawing(view, defaultAnchor(e.views[view]));
}

/**
 * Ordre de dessin : grandes surfaces d'abord, puis petites surfaces ; ensuite les lignes cachées (pointillés), puis
 * les lignes visibles, espars au-dessus des cordages (la bôme reste cliquable par-dessus la bordure) ; les petites
 * pièces en dernier.
 */
const LINE_RANK: Record<FamilyId, number> = { sails: 0, standing: 1, running: 2, hull: 3, fittings: 4, spars: 5 };

export function drawOrder(a: BoatAnatomy, view: ViewId): AnatomyElement[] {
  const weight = (e: AnatomyElement) => {
    const v = e.views[view];
    const shapes = v.shapes;
    if (shapes.every((s) => s.kind === 'dot')) return 4e6 + (v.hidden ? 0 : 1);
    if (shapes.some((s) => s.kind === 'line')) return (v.hidden ? 2e6 : 3e6) + LINE_RANK[e.family];
    const pts = shapes.flatMap(shapePoints);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const size = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    return 1e6 - size * 1e3;
  };
  // tri stable : à poids égal, l'ordre de la légende est conservé
  return [...a.elements].sort((p, q) => weight(p) - weight(q));
}
