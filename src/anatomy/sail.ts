// Voiles triangulaires décrites en 3D (grand-voile, foc, gennaker), projetées dans les deux vues.
import { area3, dots3, type Geometry, lerp3, line3, merge, type P3, quad3 } from './geometry';

export interface SailSpec {
  tack: P3;
  head: P3;
  clew: P3;
  /** rond de chute (m), vers l'arrière en vue de côté */
  roach: number;
  /** creux de la bordure (m), sous le vent (y > 0) */
  camber: number;
  /** vrillage : décalage sous le vent du milieu de la chute en vue de dessus (m) */
  twist: number;
}

export interface Sail {
  spec: SailSpec;
  leech: P3[];
  foot: P3[];
  /** point de la voile : u le long de la bordure, v vers le point de drisse (0 à 1) */
  at(u: number, v: number): P3;
  /** point de la chute à la fraction t, du point de drisse (0) au point d'écoute (1) */
  leechAt(t: number): P3;
  outline: P3[];
}

export function sail(s: SailSpec): Sail {
  const { tack, head, clew } = s;
  const dx = clew[0] - head[0];
  const dz = clew[2] - head[2];
  const dl = Math.hypot(dx, dz) || 1;
  const mid = lerp3(head, clew, 0.5);
  const leechCtl: P3 = [mid[0] + (dz / dl) * s.roach * 2, mid[1] + s.twist, mid[2] - (dx / dl) * s.roach * 2];
  const leech = quad3(head, leechCtl, clew, 14);
  const footMid = lerp3(tack, clew, 0.5);
  const foot = quad3(tack, [footMid[0], footMid[1] + s.camber * 2, footMid[2]], clew, 12);
  const at = (u: number, v: number): P3 => {
    const p = lerp3(lerp3(tack, clew, u), head, v);
    return [p[0], p[1] + s.camber * 4 * u * (1 - u) * (1 - v), p[2]];
  };
  const leechAt = (t: number): P3 => {
    const i = t * (leech.length - 1);
    const k = Math.floor(i);
    const a = leech[Math.min(k, leech.length - 1)]!;
    const b = leech[Math.min(k + 1, leech.length - 1)]!;
    return lerp3(a, b, i - k);
  };
  return { spec: s, leech, foot, at, leechAt, outline: [tack, ...leech, ...[...foot].reverse().slice(1, -1)] };
}

/** Lattes : courtes près de la chute, ou sur toute la largeur de la voile (catamaran). */
export function battens(s: Sail, n: number, full: boolean, shortLen = 0.6): Geometry {
  const { tack, head } = s.spec;
  return merge(
    ...Array.from({ length: n }, (_, i) => {
      const outer = s.leechAt((i + 1) / (n + 1));
      const v = (outer[2] - tack[2]) / (head[2] - tack[2]);
      const luffPt: P3 = lerp3(tack, head, v);
      const span = Math.hypot(outer[0] - luffPt[0], outer[2] - luffPt[2]);
      const inner = full ? luffPt : lerp3(outer, luffPt, Math.min(0.55, shortLen / span));
      return line3([outer, inner], { hiddenTop: true });
    }),
  );
}

/** Les éléments de la grand-voile (voile, bords, coins, lattes, fenêtre, penons). */
export function mainsailParts(
  s: Sail,
  o: { battens: number; fullBattens?: boolean; shortBatten?: number },
): Record<
  | 'mainsail'
  | 'head'
  | 'luff'
  | 'leech'
  | 'foot'
  | 'head-corner'
  | 'tack'
  | 'clew'
  | 'battens'
  | 'window'
  | 'telltales',
  Geometry
> {
  const { tack, head, clew } = s.spec;
  const telltales = [...[0.3, 0.5, 0.72].map((v) => s.at(0.14, v)), ...[0.3, 0.6].map((t) => s.leechAt(t))].map((p) =>
    line3([p, [p[0] - 0.16, p[1] + 0.01, p[2] - 0.02]], { hiddenTop: true }),
  );
  return {
    mainsail: area3(s.outline, { bulge: [0, s.spec.camber * 0.8, 0] }),
    head: area3([
      head,
      [head[0] - 0.14, head[1] + 0.01, head[2] - 0.02],
      [head[0] - 0.1, head[1] + 0.01, head[2] - 0.14],
      [head[0], head[1], head[2] - 0.14],
    ]),
    luff: line3([tack, head], { hiddenTop: true }),
    leech: line3(s.leech),
    foot: line3(s.foot),
    'head-corner': dots3([head], 0.05),
    tack: dots3([tack], 0.05),
    clew: dots3([clew], 0.05),
    battens: battens(s, o.battens, o.fullBattens ?? false, o.shortBatten),
    window: area3([s.at(0.16, 0.08), s.at(0.44, 0.06), s.at(0.42, 0.2), s.at(0.15, 0.23)], { hiddenTop: true }),
    telltales: merge(...telltales),
  };
}
