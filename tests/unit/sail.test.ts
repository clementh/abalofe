// Géométrie de la voile vue du dessus : bôme du côté sous le vent, creux de la voile poussé par le vent.
import { describe, expect, it } from 'vitest';
import { DEG, forces, KN, newState, prepare } from '../../src/physics/model';
import { sailGeometry } from '../../src/render/shapes';

/** Repère écran du bateau : x > 0 = tribord, y < 0 = avant. */
function geo(twa: number, tws = 10) {
  const b = prepare('ilca');
  const st = newState(-twa); // twa > 0 : vent de tribord
  st.v = 2;
  return sailGeometry(b, forces(st, b, b.equipage, { tws: tws * KN }, 0), 1);
}

describe('voile vue du dessus', () => {
  it('vent de tribord : la bôme part sur bâbord', () => {
    expect(geo(60).clew[0]).toBeLessThan(0);
    expect(geo(-60).clew[0]).toBeGreaterThan(0);
  });

  it('plus on abat, plus la bôme est ouverte', () => {
    const angle = (g: ReturnType<typeof geo>) => Math.atan2(Math.abs(g.clew[0]), g.clew[1] - g.mast[1]);
    expect(angle(geo(120))).toBeGreaterThan(angle(geo(50)));
    expect(angle(geo(175)) / DEG).toBeGreaterThan(70);
  });

  it('au près, le creux de la voile est sous le vent de la bôme', () => {
    const g = geo(45);
    const milieu = (g.mast[0] + g.clew[0]) / 2;
    expect(g.belly[0]).toBeLessThan(milieu); // vent de tribord : sous le vent = bâbord
  });

  it('au vent arrière, le vent gonfle la voile vers l’avant', () => {
    const g = geo(175);
    const milieu = (g.mast[1] + g.clew[1]) / 2;
    expect(g.belly[1]).toBeLessThan(milieu); // avant = y négatif
  });
});
