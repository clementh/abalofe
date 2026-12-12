// Vecteurs de forces affichés sur le plan du bateau : ils doivent illustrer les mêmes règles de voile que le modèle.
import { describe, expect, it } from 'vitest';
import { BOAT_IDS, type BoatId, type CrewMember } from '../../src/boats/boats';
import { vecteurs, momentLacet, type Vecteur } from '../../src/game/vecteurs';
import { DEG, forces, KN, newState, prepare } from '../../src/physics/model';

/** Calcule forces et vecteurs pour un cap, une gîte et un recul/avancée de tout l'équipage (fraction de L). */
function cas(id: BoatId, psiDeg: number, phiDeg = 0, dxL = 0, tws = 10) {
  const b = prepare(id);
  const st = newState(psiDeg);
  st.v = 0.8 * b.vRefKn * KN;
  st.phi = phiDeg * DEG;
  const crew: CrewMember[] = b.equipage.map((c) => ({ ...c, x: c.x + dxL * b.L }));
  const f = forces(st, b, crew, { tws: tws * KN }, 0);
  const v = vecteurs(b, f, st.phi);
  const get = (id: Vecteur['id']): Vecteur => {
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
        const { f, get } = cas(id, psi);
        expect(get('laterale').F.y * f.sgn).toBeLessThan(0);
        expect(get('antiderive').F.y * f.sgn).toBeGreaterThan(0);
        expect(get('propulsion').F.x).toBeGreaterThan(0);
        expect(get('resistance').F.x).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)('%s : sans dérive modélisée, l’anti-dérive équilibre la force latérale', (id) => {
    const { get } = cas(id, -50);
    expect(get('laterale').F.y + get('antiderive').F.y).toBeCloseTo(0, 9);
    const tot = get('velique');
    expect(tot.F.x).toBeCloseTo(get('propulsion').F.x, 9);
    expect(tot.F.y).toBeCloseTo(get('laterale').F.y, 9);
  });

  it.each(BOAT_IDS)(
    '%s : poids devant = le CD passe devant le CV, le couple fait lofer ; poids derrière = abat',
    (id) => {
      for (const psi of [-50, 50]) {
        const av = cas(id, psi, 0, 0.12);
        const ar = cas(id, psi, 0, -0.12);
        const pair = (c: typeof av) => momentLacet([c.get('laterale'), c.get('antiderive')]);
        expect(av.get('antiderive').origine.x).toBeGreaterThan(av.get('laterale').origine.x);
        expect(av.f.sgn * pair(av)).toBeGreaterThan(0);
        expect(ar.get('antiderive').origine.x).toBeLessThan(ar.get('laterale').origine.x);
        expect(ar.f.sgn * pair(ar)).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)(
    '%s : gîte sous le vent = la propulsion se décale sous le vent et fait lofer ; au vent = abat',
    (id) => {
      for (const psi of [-60, 60]) {
        const sgn = cas(id, psi).f.sgn;
        const lee = cas(id, psi, -sgn * 10);
        const wind = cas(id, psi, sgn * 10);
        const pair = (c: typeof lee) => momentLacet([c.get('propulsion'), c.get('resistance')]);
        expect(lee.get('propulsion').origine.y * sgn).toBeLessThan(0);
        expect(sgn * pair(lee)).toBeGreaterThan(0);
        expect(wind.get('propulsion').origine.y * sgn).toBeGreaterThan(0);
        expect(sgn * pair(wind)).toBeLessThan(0);
      }
    },
  );

  it.each(BOAT_IDS)('%s : chaque couple a le signe de la tendance correspondante du modèle', (id) => {
    for (const psi of [-45, -90, -130, 45, 90, 130])
      for (const phi of [-12, -4, 0, 4, 12])
        for (const dx of [-0.12, -0.04, 0, 0.04, 0.12]) {
          const { f, get } = cas(id, psi, phi, dx);
          const lat = momentLacet([get('laterale'), get('antiderive')]);
          const prop = momentLacet([get('propulsion'), get('resistance')]);
          if (Math.abs(f.nAssiette) > 1e-3) expect(Math.sign(lat)).toBe(Math.sign(f.nAssiette));
          if (Math.abs(f.nGite) > 1e-3) expect(Math.sign(prop)).toBe(Math.sign(f.nGite));
        }
  });

  it.each(BOAT_IDS)('%s : les deux amures donnent des vecteurs miroirs', (id) => {
    const a = cas(id, -60, -8, 0.05);
    const b = cas(id, 60, 8, 0.05);
    a.v.forEach((va, i) => {
      const vb = b.v[i];
      if (!vb) throw new Error('vecteur manquant');
      expect(vb.id).toBe(va.id);
      expect(vb.F.x).toBeCloseTo(va.F.x, 9);
      expect(vb.F.y).toBeCloseTo(-va.F.y, 9);
      expect(vb.origine.x).toBeCloseTo(va.origine.x, 9);
      expect(vb.origine.y).toBeCloseTo(-va.origine.y, 9);
    });
  });
});
