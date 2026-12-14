// Volumes de la vue 3D : un seul jeu de données pour les schémas et la 3D. Chaque élément a un volume, cohérent avec
// ses deux vues de schéma ; les proportions viennent de boats.json (longueur, largeur, nombre de coques).
import { describe, expect, it } from 'vitest';
import { BOAT_IDS, BOATS, type BoatId } from '../../src/boats/boats';
import { ANATOMY, validateAnatomy } from '../../src/anatomy/anatomy';
import { shapePoints } from '../../src/anatomy/geometry';
import { modelAnchor, signedArea, solidPoints, triangulate } from '../../src/anatomy/solids';
import type { AnatomyElement, BoatAnatomy, P3, Point, Solid } from '../../src/anatomy/types';

const el = (boat: BoatId, id: string): AnatomyElement => {
  const e = ANATOMY[boat].elements.find((x) => x.id === id);
  if (!e) throw new Error(`${boat} : ${id} absent`);
  return e;
};

interface Box3 {
  lo: [number, number, number];
  hi: [number, number, number];
}
function box3(solids: readonly Solid[]): Box3 {
  const pts = solids.flatMap(solidPoints);
  const lo: [number, number, number] = [Infinity, Infinity, Infinity];
  const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const p of pts)
    for (const k of [0, 1, 2] as const) {
      lo[k] = Math.min(lo[k], p[k]);
      hi[k] = Math.max(hi[k], p[k]);
    }
  return { lo, hi };
}
function box2(e: AnatomyElement, view: 'top' | 'side'): { lo: Point; hi: Point } {
  const pts = e.views[view].shapes.flatMap(shapePoints);
  return {
    lo: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))],
    hi: [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))],
  };
}
const triArea = (a: P3, b: P3, c: P3): number => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const x = u[1]! * v[2]! - u[2]! * v[1]!;
  const y = u[2]! * v[0]! - u[0]! * v[2]!;
  const z = u[0]! * v[1]! - u[1]! * v[0]!;
  return Math.hypot(x, y, z) / 2;
};

describe('découpe d’un polygone en triangles', () => {
  const sum = (poly: Point[]) =>
    triangulate(poly).reduce((s, [a, b, c]) => s + Math.abs(signedArea([poly[a]!, poly[b]!, poly[c]!])), 0);

  it('un carré : deux triangles, même aire', () => {
    const sq: Point[] = [
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ];
    expect(triangulate(sq)).toHaveLength(2);
    expect(sum(sq)).toBeCloseTo(2, 9);
  });

  it('un polygone non convexe (profil de safran) dans les deux sens de parcours', () => {
    const l: Point[] = [
      [0, 0],
      [3, 0],
      [3, 1],
      [1, 1],
      [1, 3],
      [0, 3],
    ];
    for (const poly of [l, [...l].reverse()]) {
      expect(triangulate(poly)).toHaveLength(4);
      expect(sum(poly)).toBeCloseTo(5, 9);
    }
  });
});

describe('volumes 3D des bateaux', () => {
  it.each(BOAT_IDS)('%s : chaque élément a un volume 3D valide', (id) => {
    for (const e of ANATOMY[id].elements) {
      expect(e.model.solids.length, e.id).toBeGreaterThan(0);
      for (const s of e.model.solids) {
        const pts = solidPoints(s);
        expect(pts.length, e.id).toBeGreaterThan(0);
        for (const p of pts) for (const v of p) expect(Number.isFinite(v), e.id).toBe(true);
        if (s.kind === 'mesh') {
          expect(s.faces.length, e.id).toBeGreaterThan(0);
          for (const f of s.faces) for (const i of f) expect(i < s.vertices.length && i >= 0, e.id).toBe(true);
          const area = s.faces.reduce(
            (sum, [a, b, c]) => sum + triArea(s.vertices[a]!, s.vertices[b]!, s.vertices[c]!),
            0,
          );
          expect(area, `${e.id} : maillage sans surface`).toBeGreaterThan(1e-5);
        }
        if (s.kind === 'tube') expect(s.points.length, e.id).toBeGreaterThan(1);
        if (s.kind === 'ball') expect(s.r, e.id).toBeGreaterThan(0);
      }
      const a = modelAnchor(e.model);
      for (const v of a) expect(Number.isFinite(v), e.id).toBe(true);
    }
  });

  it.each(BOAT_IDS)('%s : le volume 3D occupe la même place que les schémas de dessus et de côté', (id) => {
    for (const e of ANATOMY[id].elements) {
      const b = box3(e.model.solids);
      const top = box2(e, 'top');
      const side = box2(e, 'side');
      // centre et étendue comparés axe par axe : x (réunion des deux vues : la vue de dessus ne montre parfois
      // qu'une section, comme celle du mât), y (dessus), z (côté)
      const x0 = Math.min(top.lo[0], side.lo[0]);
      const x1 = Math.max(top.hi[0], side.hi[0]);
      const pairs: [number, number, number, number, string][] = [
        [b.lo[0], b.hi[0], x0, x1, 'x'],
        [b.lo[1], b.hi[1], top.lo[1], top.hi[1], 'y (dessus)'],
        [b.lo[2], b.hi[2], side.lo[1], side.hi[1], 'z (côté)'],
      ];
      for (const [lo3, hi3, lo2, hi2, axis] of pairs) {
        const size = Math.max(hi2 - lo2, hi3 - lo3);
        const tol = Math.max(0.25, 0.25 * size);
        expect(Math.abs((lo3 + hi3) / 2 - (lo2 + hi2) / 2), `${id}.${e.id} centre ${axis}`).toBeLessThan(tol);
        expect(Math.abs(hi3 - lo3 - (hi2 - lo2)), `${id}.${e.id} étendue ${axis}`).toBeLessThan(tol);
      }
    }
  });

  it.each(BOAT_IDS)('%s : longueur et largeur de la coque reprises de boats.json', (id) => {
    const b = box3(el(id, 'hull').model.solids);
    const { L, B } = BOATS[id];
    expect(b.hi[0] - b.lo[0]).toBeGreaterThan(L * 0.97);
    expect(b.hi[0] - b.lo[0]).toBeLessThan(L * 1.03);
    expect(b.hi[1] - b.lo[1]).toBeGreaterThan(B * 0.95);
    expect(b.hi[1] - b.lo[1]).toBeLessThan(B * 1.03);
    // la coque descend sous la flottaison et monte au-dessus
    expect(b.lo[2]).toBeLessThan(0);
    expect(b.hi[2]).toBeGreaterThan(0.2);
  });

  it('nombre de coques : une pour les dériveurs, deux pour les catamarans, séparées par le trampoline', () => {
    for (const id of BOAT_IDS) {
      const hulls = el(id, 'hull').model.solids.filter((s) => s.kind === 'mesh');
      const cat = BOATS[id].type === 'catamaran';
      expect(hulls.length, id).toBe(cat ? 2 : 1);
      if (cat) {
        const [a, b] = hulls.map((h) => box3([h]));
        expect(a!.lo[1] > 0 || a!.hi[1] < 0, `${id} : coque dans l’axe`).toBe(true);
        expect(Math.sign(a!.lo[1] + a!.hi[1])).toBe(-Math.sign(b!.lo[1] + b!.hi[1]));
      }
    }
  });

  it('les appendices sont sous l’eau, le mât et les voiles au-dessus ; la voile est sous le vent (tribord)', () => {
    for (const id of BOAT_IDS) {
      const rudder = box3(el(id, 'rudder').model.solids);
      expect(rudder.lo[2], id).toBeLessThan(-0.4);
      const mast = box3(el(id, 'mast').model.solids);
      expect(mast.hi[2], id).toBeGreaterThan(2);
      const sail = box3(el(id, 'mainsail').model.solids);
      expect(sail.lo[2], id).toBeGreaterThan(0.3);
      expect((sail.lo[1] + sail.hi[1]) / 2, id).toBeGreaterThan(0);
    }
    for (const id of ['optimist', 'feva', 'ilca'] as const)
      expect(box3(el(id, 'centreboard').model.solids).lo[2], id).toBeLessThan(-0.7);
  });

  it('validateAnatomy refuse un élément sans volume 3D', () => {
    const broken = structuredClone(ANATOMY.ilca) as BoatAnatomy & { elements: AnatomyElement[] };
    broken.elements[0] = { ...broken.elements[0]!, model: { solids: [] } };
    expect(() => validateAnatomy('ilca', broken)).toThrow(/3D/);
  });
});
