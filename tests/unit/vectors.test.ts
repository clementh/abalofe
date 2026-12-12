// Vecteurs de forces affichés sur le plan du bateau : ils doivent illustrer les mêmes règles de voile que le modèle.
import { describe, expect, it } from 'vitest';
import { BOAT_IDS, type BoatId, type CrewMember } from '../../src/boats/boats';
import { forceVectors, yawMoment, type ForceVector } from '../../src/game/vectors';
import { DEG, forces, KN, newState, prepare } from '../../src/physics/model';

/** Calcule forces et vecteurs pour un cap, une gîte et un recul/avancée de tout l'équipage (fraction de L). */
function testCase(id: BoatId, psiDeg: number, phiDeg = 0, dxL = 0, tws = 10) {
  const b = prepare(id);
  const st = newState(psiDeg);
  st.v = 0.8 * b.vRefKn * KN;
  st.phi = phiDeg * DEG;
  const crew: CrewMember[] = b.crew.map((c) => ({ ...c, x: c.x + dxL * b.L }));
  const f = forces(st, b, crew, { tws: tws * KN }, 0);
  const v = forceVectors(b, f, st.phi);
  const get = (id: ForceVector['id']): ForceVector => {
    const x = v.find((e) => e.id === id);
    if (!x) throw new Error(`vecteur ${id} absent`);
    return x;
  };
  return { b, f, v, get };
}

describe('forces sur le plan du bateau', () => {
  it.each(BOAT_IDS)(
    '%s : la voile pousse sous le vent et vers l’avant, l’eau retient au vent et vers l’arrière',
    (id) => {
      for (const psi of [-60, 60, -100, 100]) {
        const { f, get } = testCase(id, psi);
        expect(get('sideForce').F.y * f.sgn).toBeLessThan(0);
        expect(get('lateralResistance').F.y * f.sgn).toBeGreaterThan(0);
        expect(get('drive').F.x).toBeGreaterThan(0);
        expect(get('drag').F.x).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)('%s : sans dérive modélisée, l’anti-dérive équilibre la force latérale', (id) => {
    const { get } = testCase(id, -50);
    expect(get('sideForce').F.y + get('lateralResistance').F.y).toBeCloseTo(0, 9);
    const tot = get('sailForce');
    expect(tot.F.x).toBeCloseTo(get('drive').F.x, 9);
    expect(tot.F.y).toBeCloseTo(get('sideForce').F.y, 9);
  });

  it.each(BOAT_IDS)(
    '%s : poids devant = le CD passe devant le CV, le couple fait lofer ; poids derrière = abat',
    (id) => {
      for (const psi of [-50, 50]) {
        const fwd = testCase(id, psi, 0, 0.12);
        const aft = testCase(id, psi, 0, -0.12);
        const pair = (c: typeof fwd) => yawMoment([c.get('sideForce'), c.get('lateralResistance')]);
        expect(fwd.get('lateralResistance').origin.x).toBeGreaterThan(fwd.get('sideForce').origin.x);
        expect(fwd.f.sgn * pair(fwd)).toBeGreaterThan(0);
        expect(aft.get('lateralResistance').origin.x).toBeLessThan(aft.get('sideForce').origin.x);
        expect(aft.f.sgn * pair(aft)).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)(
    '%s : gîte sous le vent = la propulsion se décale sous le vent et fait lofer ; au vent = abat',
    (id) => {
      for (const psi of [-60, 60]) {
        const sgn = testCase(id, psi).f.sgn;
        const lee = testCase(id, psi, -sgn * 10);
        const wind = testCase(id, psi, sgn * 10);
        const pair = (c: typeof lee) => yawMoment([c.get('drive'), c.get('drag')]);
        expect(lee.get('drive').origin.y * sgn).toBeLessThan(0);
        expect(sgn * pair(lee)).toBeGreaterThan(0);
        expect(wind.get('drive').origin.y * sgn).toBeGreaterThan(0);
        expect(sgn * pair(wind)).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)('%s : chaque couple a le signe de la tendance correspondante du modèle', (id) => {
    for (const psi of [-45, -90, -130, 45, 90, 130])
      for (const phi of [-12, -4, 0, 4, 12])
        for (const dx of [-0.12, -0.04, 0, 0.04, 0.12]) {
          const { f, get } = testCase(id, psi, phi, dx);
          const lat = yawMoment([get('sideForce'), get('lateralResistance')]);
          const prop = yawMoment([get('drive'), get('drag')]);
          if (Math.abs(f.nTrim) > 1e-3) expect(Math.sign(lat)).toBe(Math.sign(f.nTrim));
          if (Math.abs(f.nHeel) > 1e-3) expect(Math.sign(prop)).toBe(Math.sign(f.nHeel));
        }
  });

  it.each(BOAT_IDS)('%s : les deux amures donnent des vecteurs miroirs', (id) => {
    const a = testCase(id, -60, -8, 0.05);
    const b = testCase(id, 60, 8, 0.05);
    a.v.forEach((va, i) => {
      const vb = b.v[i];
      if (!vb) throw new Error('vecteur manquant');
      expect(vb.id).toBe(va.id);
      expect(vb.F.x).toBeCloseTo(va.F.x, 9);
      expect(vb.F.y).toBeCloseTo(-va.F.y, 9);
      expect(vb.origin.x).toBeCloseTo(va.origin.x, 9);
      expect(vb.origin.y).toBeCloseTo(-va.origin.y, 9);
    });
  });
});
