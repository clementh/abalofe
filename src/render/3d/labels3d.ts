// Noms flottants de la vue 3D, sans DOM : chaque nom est projeté à l'écran puis rangé près de son élément sans
// chevaucher les autres (même placement que les étiquettes des schémas). Un nom dont l'élément est caché derrière la
// coque ou une voile reste affiché, estompé ; un nom qui ne trouve pas de place près de son élément n'est pas affiché.
import type { P3 } from '../../anatomy/types';
import { placeLabels, type Box, type PlacedLabel } from '../labels';
import { projectPoint, type Orbit } from './camera';

export interface Label3dItem {
  id: string;
  anchor: P3;
  /** taille du nom (px) */
  w: number;
  h: number;
  /** élément caché par la coque ou une voile, vu d'ici */
  occluded: boolean;
}

export interface Label3d extends PlacedLabel {
  occluded: boolean;
}

export interface Layout3dOptions {
  W: number;
  H: number;
  /** centre du bateau, pour écarter les noms vers l'extérieur */
  centre: P3;
  selected: string | null;
  /** zones à laisser libres (boutons posés sur la vue) */
  avoid?: readonly Box[];
  /** distance maximale entre un nom et son élément (px) */
  maxRadius?: number;
}

/**
 * Range les noms dans l'ordre : l'élément choisi d'abord, puis les éléments visibles, puis les éléments cachés
 * (dans l'ordre de la légende pour chaque groupe : les noms ne sautent pas d'un élément à l'autre en tournant).
 */
export function layoutLabels3d(o: Orbit, items: readonly Label3dItem[], opt: Layout3dOptions): Map<string, Label3d> {
  const c = projectPoint(o, opt.centre, opt.W, opt.H);
  const rank = (it: Label3dItem) => (it.id === opt.selected ? 0 : it.occluded ? 2 : 1);
  const order = items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => rank(a.it) - rank(b.it) || a.i - b.i)
    .map(({ it }) => it);
  const projected = order.flatMap((it) => {
    const p = projectPoint(o, it.anchor, opt.W, opt.H);
    return p.depth > 0.05 ? [{ id: it.id, ax: p.x, ay: p.y, w: it.w, h: it.h, occluded: it.occluded }] : [];
  });
  const placed = placeLabels(
    projected,
    { W: opt.W, H: opt.H },
    {
      center: [c.x, c.y],
      avoid: opt.avoid ?? [],
      maxRadius: opt.maxRadius ?? 140,
      pad: 3,
    },
  );
  const out = new Map<string, Label3d>();
  for (const p of projected) {
    const q = placed.get(p.id);
    if (q) out.set(p.id, { ...q, occluded: p.occluded });
  }
  return out;
}
