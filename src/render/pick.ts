// Élément visé par le pointeur, dans les schémas comme dans la vue 3D. Fonctions pures, sans DOM.
//
// Les éléments fins (câbles, écoutes, drisses, espars, petites pièces) se visent à quelques pixels près : ils
// l'emportent sur la surface (voile, coque, pont) sous le pointeur, sauf en 3D si cette surface est devant eux.
// Entre éléments fins, celui qui est exactement sous le pointeur, sinon le plus proche du pointeur ; à égalité, le plus
// proche de l'œil, puis celui dessiné par-dessus, puis le plus fin.

type Pt = readonly [number, number];

export interface PickCandidate {
  id: string;
  /** élément fin (ligne, petite pièce) ; sinon surface (coque, voile, pont…) */
  thin: boolean;
  /** distance à l'écran entre le pointeur et le bord de l'élément dessiné (px) ; 0 si le pointeur est dessus */
  gap: number;
  /** distance à l'œil (m) du point visé, en 3D ; 0 dans les schémas */
  depth: number;
  /** épaisseur à l'écran (px) */
  width: number;
  /** ordre de dessin : plus grand = dessiné par-dessus */
  layer: number;
}

export interface PickOptions {
  /** zone élargie autour des éléments (px) : plus large au doigt qu'à la souris */
  tolerance: number;
  /** en 3D, un élément fin à moins de cette distance derrière une surface est posé dessus (m) */
  depthMargin?: number;
}

/** écarts au pointeur considérés comme égaux (px) */
const SAME_GAP = 1;

function best(cands: PickCandidate[]): PickCandidate | undefined {
  if (!cands.length) return undefined;
  const minGap = Math.min(...cands.map((c) => c.gap));
  // ce qui est exactement sous le pointeur (dessus le trait dessiné) passe avant ce qui est seulement à côté
  const limit = minGap === 0 ? 0 : minGap + SAME_GAP;
  return cands
    .filter((c) => c.gap <= limit)
    .sort((a, b) => a.depth - b.depth || b.layer - a.layer || a.width - b.width || a.gap - b.gap)[0];
}

export function choosePick(cands: readonly PickCandidate[], o: PickOptions): string | null {
  const margin = o.depthMargin ?? 0.05;
  const near = cands.filter((c) => c.gap <= o.tolerance);
  const surfaces = near.filter((c) => !c.thin);
  // surface sous le pointeur la plus proche de l'œil : elle cache les éléments fins nettement derrière elle
  const front = Math.min(Infinity, ...surfaces.filter((c) => c.gap === 0).map((c) => c.depth));
  const thin = near.filter((c) => c.thin && c.depth <= front + margin);
  return (best(thin) ?? best(surfaces))?.id ?? null;
}

/** Distance d'un point à un segment. */
export function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Distance d'un point à une ligne brisée (fermée : le dernier point est relié au premier). */
export function polylineDistance(p: Pt, pts: readonly Pt[], closed = false): number {
  if (pts.length === 1) return Math.hypot(p[0] - pts[0]![0], p[1] - pts[0]![1]);
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, segmentDistance(p, pts[i - 1]!, pts[i]!));
  if (closed && pts.length > 2) d = Math.min(d, segmentDistance(p, pts[pts.length - 1]!, pts[0]!));
  return d;
}

/** Le point est-il dans le polygone (règle pair-impair) ? */
export function insidePolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** Écart entre un point et une surface percée de trous : 0 dedans, sinon distance au bord le plus proche. */
export function polygonGap(p: Pt, ring: readonly Pt[], holes: readonly (readonly Pt[])[] = []): number {
  const inHole = holes.some((h) => insidePolygon(p, h));
  if (insidePolygon(p, ring) && !inHole) return 0;
  return Math.min(polylineDistance(p, ring, true), ...holes.map((h) => polylineDistance(p, h, true)));
}
