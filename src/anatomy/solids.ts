// Volumes de la vue 3D, décrits par le code à partir des mêmes cotes que les schémas : tubes (cordages, espars),
// maillages (coques, voiles, appendices), petites pièces. Données pures, sans DOM ni three.js.
import type { ElementModel, P3, Point, Solid, Tri } from './types';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const tube = (points: readonly P3[], r?: number): Solid =>
  r === undefined ? { kind: 'tube', points } : { kind: 'tube', points, r };

export const ball = (at: P3, r: number): Solid => ({ kind: 'ball', at, r });

export function model(solids: readonly Solid[], anchor?: P3): ElementModel {
  return anchor ? { solids, anchor } : { solids };
}

/** Aire signée d'un polygone (positive dans le sens trigonométrique). */
export function signedArea(poly: readonly Point[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

const cross = (o: Point, a: Point, b: Point): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function inTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const d1 = cross(a, b, p);
  const d2 = cross(b, c, p);
  const d3 = cross(c, a, p);
  return d1 >= 0 && d2 >= 0 && d3 >= 0;
}

/** Découpe un polygone simple (convexe ou non) en triangles, par la méthode des oreilles. */
export function triangulate(poly: readonly Point[]): Tri[] {
  const n = poly.length;
  if (n < 3) return [];
  const idx = Array.from({ length: n }, (_, i) => i);
  if (signedArea(poly) < 0) idx.reverse();
  const out: Tri[] = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length]!;
      const i1 = idx[k]!;
      const i2 = idx[(k + 1) % idx.length]!;
      const a = poly[i0]!;
      const b = poly[i1]!;
      const c = poly[i2]!;
      if (cross(a, b, c) <= 1e-12) continue;
      const blocked = idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inTriangle(poly[j]!, a, b, c));
      if (blocked) continue;
      out.push([i0, i1, i2]);
      idx.splice(k, 1);
      cut = true;
      break;
    }
    // polygone dégénéré (points alignés) : on retire un sommet pour avancer
    if (!cut) idx.splice(0, 1);
  }
  if (idx.length === 3) out.push([idx[0]!, idx[1]!, idx[2]!]);
  return out;
}

/**
 * Prisme : un polygone plan étiré d'une face à l'autre. place(p, t) donne le point 3D du sommet p sur la face t
 * (0 ou 1). Sans couvercle haut (caps: 'bottom') : bac ouvert, comme un cockpit.
 */
export function prism(
  poly: readonly Point[],
  place: (p: Point, t: number) => P3,
  caps: 'both' | 'bottom' | 'none' = 'both',
): Solid {
  const n = poly.length;
  const vertices: P3[] = [...poly.map((p) => place(p, 0)), ...poly.map((p) => place(p, 1))];
  const faces: Tri[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push([i, j, n + j], [i, n + j, n + i]);
  }
  const cap = triangulate(poly);
  if (caps !== 'none') for (const [a, b, c] of cap) faces.push([a, c, b]);
  if (caps === 'both') for (const [a, b, c] of cap) faces.push([n + a, n + b, n + c]);
  return { kind: 'mesh', vertices, faces };
}

/** Profil de côté (x, z) épaissi en travers, entre y0 et y1 : dérive, safran, puits. */
export const extrudeY = (poly: readonly Point[], y0: number, y1: number): Solid =>
  prism(poly, ([x, z], t) => [x, lerp(y0, y1, t), z]);

/** Contour vu de dessus (x, y) épaissi en hauteur, entre z0 et z1. */
export const extrudeZ = (poly: readonly Point[], z0: number, z1: number): Solid =>
  prism(poly, ([x, y], t) => [x, y, lerp(z0, z1, t)]);

export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Solid =>
  extrudeZ(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    z0,
    z1,
  );

/**
 * Surface mince limitée par un contour 3D (voile, trampoline, fenêtre) : anneaux du centre vers le bord ;
 * bulge creuse la surface en son milieu (creux d'une voile).
 */
export function patch(outline: readonly P3[], bulge: P3 = [0, 0, 0], rings = 5): Solid {
  const n = outline.length;
  const avg = (k: 0 | 1 | 2) => outline.reduce((sum, p) => sum + p[k], 0) / n;
  const c: P3 = [avg(0), avg(1), avg(2)];
  const vertices: P3[] = [[c[0] + bulge[0], c[1] + bulge[1], c[2] + bulge[2]]];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const b = 1 - t * t;
    for (const o of outline)
      vertices.push([
        lerp(c[0], o[0], t) + bulge[0] * b,
        lerp(c[1], o[1], t) + bulge[1] * b,
        lerp(c[2], o[2], t) + bulge[2] * b,
      ]);
  }
  const faces: Tri[] = [];
  const at = (r: number, i: number) => 1 + (r - 1) * n + (i % n);
  for (let i = 0; i < n; i++) faces.push([0, at(1, i), at(1, i + 1)]);
  for (let r = 1; r < rings; r++)
    for (let i = 0; i < n; i++) {
      faces.push([at(r, i), at(r + 1, i), at(r + 1, i + 1)], [at(r, i), at(r + 1, i + 1), at(r, i + 1)]);
    }
  return { kind: 'mesh', vertices, faces, flat: true };
}

/**
 * Surface passant par des sections successives (même nombre de points chacune) : coque, pont. closed : relie aussi
 * le dernier point de chaque section au premier (tube fermé).
 */
export function loft(sections: readonly (readonly P3[])[], o: { closed?: boolean; flat?: boolean } = {}): Solid {
  const m = sections[0]?.length ?? 0;
  const vertices: P3[] = sections.flat();
  const faces: Tri[] = [];
  const last = o.closed ? m : m - 1;
  for (let s = 0; s + 1 < sections.length; s++)
    for (let i = 0; i < last; i++) {
      const a = s * m + i;
      const b = s * m + ((i + 1) % m);
      const c = (s + 1) * m + ((i + 1) % m);
      const d = (s + 1) * m + i;
      faces.push([a, b, c], [a, c, d]);
    }
  return o.flat ? { kind: 'mesh', vertices, faces, flat: true } : { kind: 'mesh', vertices, faces };
}

/**
 * Demi-section de coque en U, du livet bâbord au livet tribord en passant par la quille : demi-ellipse « carrée »
 * (exposant n : 2 = ronde, 4 = presque à bouchains vifs), entre yPort et yStbd, du livet zTop au fond zBottom.
 */
export function hullSection(
  x: number,
  yPort: number,
  yStbd: number,
  zTop: number,
  zBottom: number,
  n: number,
  k = 12,
): P3[] {
  const yc = (yPort + yStbd) / 2;
  const hw = (yStbd - yPort) / 2;
  const depth = zTop - zBottom;
  return Array.from({ length: k + 1 }, (_, i): P3 => {
    const a = Math.PI * (i / k);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const yy = Math.sign(c) * Math.abs(c) ** (2 / n);
    const zz = Math.abs(s) ** (2 / n);
    return [x, yc - hw * yy, zTop - depth * zz];
  });
}

/** Tous les points d'un volume (boîtes englobantes, point d'attache, tests). */
export function solidPoints(s: Solid): P3[] {
  if (s.kind === 'clip')
    return [s.at, [s.at[0] + s.dir[0] * s.len, s.at[1] + s.dir[1] * s.len, s.at[2] + s.dir[2] * s.len]];
  if (s.kind === 'ball')
    return [
      [s.at[0] - s.r, s.at[1] - s.r, s.at[2] - s.r],
      [s.at[0] + s.r, s.at[1] + s.r, s.at[2] + s.r],
    ];
  if (s.kind === 'tube') return [...s.points];
  return [...s.vertices];
}

/** Point d'attache du nom flottant : celui donné, sinon le point du volume le plus proche du centre de sa boîte. */
export function modelAnchor(m: ElementModel): P3 {
  if (m.anchor) return m.anchor;
  const pts: P3[] = m.solids.flatMap((s) =>
    s.kind === 'ball' || s.kind === 'clip' ? [s.at] : s.kind === 'tube' ? samplePolyline(s.points, 8) : [...s.vertices],
  );
  if (!pts.length) return [0, 0, 0];
  const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k]!)));
  const hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k]!)));
  const c = [0, 1, 2].map((k) => (lo[k]! + hi[k]!) / 2);
  let best = pts[0]!;
  let bd = Infinity;
  for (const p of pts) {
    const d = (p[0] - c[0]!) ** 2 + (p[1] - c[1]!) ** 2 + (p[2] - c[2]!) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Points régulièrement répartis le long d'une ligne brisée (extrémités comprises). */
export function samplePolyline(pts: readonly P3[], per: number): P3[] {
  const out: P3[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
    }
  }
  const end = pts[pts.length - 1];
  if (end) out.push(end);
  return out;
}
