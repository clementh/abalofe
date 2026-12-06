// Comportement du RS Feva et de l'ILCA, vérifié contre des ordres de grandeur réels (à affiner avec des moniteurs).
import { describe, expect, it } from 'vitest';
import { sail } from '../helpers/polar';

const DERIVEURS = ['optimist', 'feva', 'ilca'] as const;

describe('équilibre de route', () => {
  it.each(DERIVEURS)('%s : au près établi et à plat, le bateau est légèrement ardent', (id) => {
    for (const tws of [7, 10]) {
      const p = sail(id, tws, 45);
      // il faut un peu de barre pour abattre, jamais pour lofer
      expect(p.barreVersLeVent).toBeLessThan(0);
      expect(p.barreVersLeVent).toBeGreaterThan(-5);
    }
  });
});

describe('polaire', () => {
  it('ILCA par 10 nœuds : près ≈ 4,5-5,5 nd, travers le plus rapide, vent arrière ≥ 40 % du vent', () => {
    const pres = sail('ilca', 10, 45).v;
    const travers = sail('ilca', 10, 90).v;
    const arriere = sail('ilca', 10, 175).v;
    expect(pres).toBeGreaterThan(4.5);
    expect(pres).toBeLessThan(5.5);
    expect(travers).toBeGreaterThan(pres);
    expect(travers).toBeGreaterThan(arriere);
    expect(arriere).toBeGreaterThanOrEqual(4.0);
  });

  it('RS Feva par 10 nœuds (sans gennaker) : vent arrière ≥ 37 % du vent, travers le plus rapide', () => {
    const travers = sail('feva', 10, 90).v;
    const arriere = sail('feva', 10, 175).v;
    expect(arriere).toBeGreaterThanOrEqual(3.7);
    expect(travers).toBeGreaterThan(arriere);
  });

  it('par petit temps (4 nœuds), ILCA et Feva avancent à plus de 45 % du vent au travers', () => {
    expect(sail('ilca', 4, 90).v).toBeGreaterThan(1.8);
    expect(sail('feva', 4, 90).v).toBeGreaterThan(1.8);
  });
});

describe('rappel', () => {
  it('ILCA au près : pas de rappel à fond avant 8 nœuds, rappel à fond dès 14 nœuds', () => {
    expect(sail('ilca', 7, 45).rappel).toBeLessThan(0.6);
    expect(sail('ilca', 14, 45).rappel).toBeGreaterThan(0.95);
  });

  it('RS Feva au près par 12 nœuds : l’équipage tient le bateau à moins de 8° de gîte', () => {
    const p = sail('feva', 12, 45);
    expect(p.chavire).toBeNull();
    expect(Math.abs(p.phi)).toBeLessThan(8);
  });

  it('ILCA surtoilé (18 nœuds, près) : rappel à fond, gîte marquée et bateau très ardent, sans dessaler', () => {
    const p = sail('ilca', 18, 45);
    expect(p.chavire).toBeNull();
    expect(p.rappel).toBeGreaterThan(0.95);
    expect(Math.abs(p.phi)).toBeGreaterThan(10);
    expect(p.barreVersLeVent).toBeLessThan(-5);
  });
});
