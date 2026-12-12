import { describe, expect, it } from 'vitest';
import { capsizeTitle, explain, explainCapsize } from '../../src/game/explain';
import { DEG, forces, KN, newState, prepare } from '../../src/physics/model';

const scenario = (phiDeg: number, dx = 0) => {
  const b = prepare('optimist');
  const st = newState(-60);
  st.v = 2;
  st.phi = phiDeg * DEG;
  const crew = b.crew.map((c) => ({ ...c, x: c.x + dx }));
  return { st, b, f: forces(st, b, crew, { tws: 10 * KN }, 0) };
};

describe('explications', () => {
  it('reconnaît la gîte sous le vent et au vent', () => {
    const lee = scenario(-12);
    expect(explain(lee.st, lee.f, lee.b).title).toMatch(/sous le vent/);
    const wind = scenario(10);
    expect(explain(wind.st, wind.f, wind.b).title).toMatch(/au vent/);
  });

  it('reconnaît le poids devant et derrière', () => {
    const fwd = scenario(0, 0.4);
    expect(explain(fwd.st, fwd.f, fwd.b).title).toMatch(/Poids devant/);
    const aft = scenario(0, -0.4);
    expect(explain(aft.st, aft.f, aft.b).title).toMatch(/Poids derrière/);
  });

  it('explique un chavirage au vent', () => {
    const s = scenario(50);
    s.st.capsized = 'capsize';
    expect(explainCapsize(s.st, s.f)).toMatch(/au vent/);
    expect(capsizeTitle(s.st, s.b)).toBe('Dessalage');
  });

  it('nomme l’incident comme au club : dessalage, chavirage, enfournement', () => {
    const cata = prepare('hobie16');
    const st = newState(-60);
    st.capsized = 'capsize';
    expect(capsizeTitle(st, cata)).toBe('Chavirage');
    st.capsized = 'pitchpole';
    expect(capsizeTitle(st, cata)).toBe('Enfournement');
  });
});
