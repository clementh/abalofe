// Aides de géométrie pour dessiner les schémas : courbes échantillonnées, symétries, et gréement décrit en 3D
// (x vers l'avant, y vers tribord, z vers le haut) puis projeté dans les deux vues. Données pures, sans DOM.
import { ball, model, patch, tube } from './solids';
import type { ElementModel, ElementView, P3, Point, Shape, ViewId } from './types';

export type { P3 } from './types';

/** Géométrie d'un élément : ses deux vues de schéma et son volume en 3D. */
export type Geometry = Record<ViewId, ElementView> & { model: ElementModel };

export const toTop = (p: P3): Point => [p[0], p[1]];
export const toSide = (p: P3): Point => [p[0], p[2]];

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerp2 = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const lerp3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Courbe de Bézier quadratique échantillonnée (extrémités comprises). */
export function quad(p0: Point, c: Point, p1: Point, n = 12): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  });
}

/** Courbe de Bézier cubique échantillonnée (extrémités comprises). */
export function cubic(p0: Point, c1: Point, c2: Point, p1: Point, n = 16): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
  });
}

/** Symétrique par rapport à l'axe du bateau (vue de dessus). */
export const mirror = (pts: readonly Point[]): Point[] => pts.map(([x, y]) => [x, -y]);

/** Rectangle [x0, x1] × [y0, y1]. */
export const rect = (x0: number, x1: number, y0: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

export const line = (points: readonly Point[]): Shape => ({ kind: 'line', points });
export const area = (points: readonly Point[], holes?: readonly (readonly Point[])[]): Shape =>
  holes ? { kind: 'area', points, holes } : { kind: 'area', points };
export const dot = (at: Point, r = 0.035): Shape => ({ kind: 'dot', at, r });

/** Vecteur unitaire ; null si le vecteur est presque nul. */
function unit2(v: Point): Point | null {
  const n = Math.hypot(v[0], v[1]);
  return n > 1e-6 ? [v[0] / n, v[1] / n] : null;
}

/**
 * Mousqueton au bout d'un fil, décrit en 3D : accroché en at, dans le prolongement du fil (dir, unitaire), de
 * longueur len (m). Dans une vue où le fil est vu de bout, il pend vers le bas de la vue.
 */
export function clip3(at: P3, dir: P3, len = 0.11): Geometry {
  const n = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d: P3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  const shape = (p: Point, v: Point, fallback: Point): Shape => ({
    kind: 'clip',
    at: p,
    dir: unit2(v) ?? fallback,
    len,
  });
  return {
    top: { shapes: [shape(toTop(at), toTop(d), [-1, 0])] },
    side: { shapes: [shape(toSide(at), toSide(d), [0, -1])] },
    model: model([{ kind: 'clip', at, dir: d, len }]),
  };
}

/** Élément décrit vue par vue (schémas), avec son volume en 3D. */
export function views(top: ElementView, side: ElementView, model3: ElementModel): Geometry {
  return { top, side, model: model3 };
}

export interface View3Options {
  hiddenTop?: boolean;
  hiddenSide?: boolean;
  /** rayon du tube en 3D (par défaut : selon la famille) */
  r?: number;
}

/** Ligne brisée décrite en 3D, projetée dans les deux vues. */
export function line3(points: readonly P3[], o: View3Options = {}): Geometry {
  return {
    top: { shapes: [line(points.map(toTop))], hidden: o.hiddenTop },
    side: { shapes: [line(points.map(toSide))], hidden: o.hiddenSide },
    model: model([tube(points, o.r)]),
  };
}

/** Surface décrite en 3D (voile), projetée dans les deux vues ; bulge : creux au milieu de la surface en 3D. */
export function area3(points: readonly P3[], o: View3Options & { bulge?: P3 } = {}): Geometry {
  return {
    top: { shapes: [area(points.map(toTop))], hidden: o.hiddenTop },
    side: { shapes: [area(points.map(toSide))], hidden: o.hiddenSide },
    model: model([patch(points, o.bulge)]),
  };
}

/** Petites pièces décrites en 3D, projetées dans les deux vues. */
export function dots3(points: readonly P3[], r = 0.035, o: View3Options = {}): Geometry {
  return {
    top: { shapes: points.map((p) => dot(toTop(p), r)), hidden: o.hiddenTop },
    side: { shapes: points.map((p) => dot(toSide(p), r)), hidden: o.hiddenSide },
    model: model(points.map((p) => ball(p, r))),
  };
}

/** Réunit plusieurs géométries en une seule (un élément en plusieurs morceaux : haubans, poulies…). */
export function merge(...parts: Geometry[]): Geometry {
  const first = parts[0];
  if (!first) throw new Error('merge : aucune géométrie');
  return {
    top: { shapes: parts.flatMap((p) => p.top.shapes), hidden: first.top.hidden },
    side: { shapes: parts.flatMap((p) => p.side.shapes), hidden: first.side.hidden },
    model: model(
      parts.flatMap((p) => p.model.solids),
      first.model.anchor,
    ),
  };
}

/** Remplace le volume 3D d'une géométrie (et éventuellement le point d'attache de son nom). */
export function with3d(g: Geometry, m: ElementModel): Geometry {
  return { ...g, model: m };
}

/** Change la visibilité d'une géométrie dans une vue. */
export function hide(g: Geometry, view: ViewId, hidden = true): Geometry {
  return { ...g, [view]: { ...g[view], hidden } };
}

/** Points d'une courbe 3D quadratique (cordage qui pend, bord de voile creusé). */
export function quad3(p0: P3, c: P3, p1: P3, n = 10): P3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
      u * u * p0[2] + 2 * u * t * c[2] + t * t * p1[2],
    ];
  });
}

/** Tous les points d'une forme (pour les boîtes englobantes et les tests). */
export function shapePoints(s: Shape): Point[] {
  if (s.kind === 'clip') return [s.at, [s.at[0] + s.dir[0] * s.len, s.at[1] + s.dir[1] * s.len]];
  if (s.kind === 'dot')
    return [
      [s.at[0] - s.r, s.at[1] - s.r],
      [s.at[0] + s.r, s.at[1] + s.r],
    ];
  return [...s.points, ...(s.kind === 'area' ? (s.holes ?? []).flat() : [])];
}

/** Point d'attache d'étiquette par défaut : le centre de la boîte englobante des formes. */
export function defaultAnchor(v: ElementView): Point {
  if (v.anchor) return v.anchor;
  const pts = v.shapes.flatMap(shapePoints);
  if (!pts.length) return [0, 0];
  // pour une ligne seule, le milieu de son parcours tombe sur la ligne (le centre de la boîte peut tomber à côté)
  const only = v.shapes.length === 1 ? v.shapes[0] : undefined;
  if (only && only.kind === 'line' && only.points.length > 1) return pointAlong(only.points, 0.5);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

/** Point situé à la fraction t (0 à 1) de la longueur d'une ligne brisée. */
export function pointAlong(pts: readonly Point[], t: number): Point {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push(d);
    total += d;
  }
  let goal = total * t;
  for (let i = 1; i < pts.length; i++) {
    const d = seg[i - 1]!;
    if (goal <= d || i === pts.length - 1) return lerp2(pts[i - 1]!, pts[i]!, d > 0 ? Math.min(1, goal / d) : 0);
    goal -= d;
  }
  return pts[0] ?? [0, 0];
}
