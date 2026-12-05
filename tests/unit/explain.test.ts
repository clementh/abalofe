import { describe, expect, it } from 'vitest';
import { explain, explainCapsize } from '../../src/game/explain';
import { DEG, forces, KN, newState, prepare } from '../../src/physics/model';

const situation = (phiDeg: number, dx = 0) => {
  const b = prepare('optimist');
  const st = newState(-60);
  st.v = 2;
  st.phi = phiDeg * DEG;
  const crew = b.equipage.map((c) => ({ ...c, x: c.x + dx }));
  return { st, b, f: forces(st, b, crew, { tws: 10 * KN }, 0) };
};

describe('explications', () => {
  it('reconnaît la gîte sous le vent et au vent', () => {
    const lee = situation(-12);
    expect(explain(lee.st, lee.f, lee.b).titre).toMatch(/sous le vent/);
    const wind = situation(10);
    expect(explain(wind.st, wind.f, wind.b).titre).toMatch(/au vent/);
  });

  it('reconnaît le poids devant et derrière', () => {
    const av = situation(0, 0.4);
    expect(explain(av.st, av.f, av.b).titre).toMatch(/Poids devant/);
    const ar = situation(0, -0.4);
    expect(explain(ar.st, ar.f, ar.b).titre).toMatch(/Poids derrière/);
  });

  it('explique un chavirage au vent', () => {
    const s = situation(50);
    s.st.chavire = 'Dessalage';
    expect(explainCapsize(s.st, s.f)).toMatch(/au vent/);
  });
});
