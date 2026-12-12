// Comportement du RS Feva et de l'ILCA, vérifié contre des ordres de grandeur réels (à affiner avec des moniteurs).
import { describe, expect, it } from 'vitest';
import { sail } from '../helpers/polar';

const DINGHIES = ['optimist', 'feva', 'ilca'] as const;

describe('équilibre de route', () => {
  it.each(DINGHIES)('%s : au près établi et à plat, le bateau est légèrement ardent', (id) => {
    for (const tws of [7, 10]) {
      const p = sail(id, tws, 45);
      // il faut un peu de barre pour abattre, jamais pour lofer
      expect(p.helmToWindward).toBeLessThan(0);
      expect(p.helmToWindward).toBeGreaterThan(-5);
    }
  });
});

describe('polaire', () => {
  it('ILCA par 10 nœuds : près ≈ 4,5-5,5 nd, travers le plus rapide, vent arrière ≥ 40 % du vent', () => {
    const upwind = sail('ilca', 10, 45).v;
    const beamReach = sail('ilca', 10, 90).v;
    const downwind = sail('ilca', 10, 175).v;
    expect(upwind).toBeGreaterThan(4.5);
    expect(upwind).toBeLessThan(5.5);
    expect(beamReach).toBeGreaterThan(upwind);
    expect(beamReach).toBeGreaterThan(downwind);
    expect(downwind).toBeGreaterThanOrEqual(4.0);
  });

  it('RS Feva par 10 nœuds (sans gennaker) : vent arrière ≥ 37 % du vent, travers le plus rapide', () => {
    const beamReach = sail('feva', 10, 90).v;
    const downwind = sail('feva', 10, 175).v;
    expect(downwind).toBeGreaterThanOrEqual(3.7);
    expect(beamReach).toBeGreaterThan(downwind);
  });

  it('par petit temps (4 nœuds), ILCA et Feva avancent à plus de 45 % du vent au travers', () => {
    expect(sail('ilca', 4, 90).v).toBeGreaterThan(1.8);
    expect(sail('feva', 4, 90).v).toBeGreaterThan(1.8);
  });
});

describe('rappel', () => {
  it('ILCA au près : pas de rappel à fond avant 8 nœuds, rappel à fond dès 14 nœuds', () => {
    expect(sail('ilca', 7, 45).hiking).toBeLessThan(0.6);
    expect(sail('ilca', 14, 45).hiking).toBeGreaterThan(0.95);
  });

  it('RS Feva au près par 12 nœuds : l’équipage tient le bateau à moins de 8° de gîte', () => {
    const p = sail('feva', 12, 45);
    expect(p.capsized).toBeNull();
    expect(Math.abs(p.phi)).toBeLessThan(8);
  });

  it('ILCA surtoilé (18 nœuds, près) : rappel à fond, gîte marquée et bateau très ardent, sans dessaler', () => {
    const p = sail('ilca', 18, 45);
    expect(p.capsized).toBeNull();
    expect(p.hiking).toBeGreaterThan(0.95);
    expect(Math.abs(p.phi)).toBeGreaterThan(10);
    expect(p.helmToWindward).toBeLessThan(-5);
  });
});
