// Position conseillée : où placer l'équipage pour aller vite et droit, selon le vent et l'allure.
import { describe, expect, it } from 'vitest';
import type { BoatId } from '../../src/boats/boats';
import { advise } from '../../src/game/advice';
import { clamp, DEG, KN, newState, prepare, step } from '../../src/physics/model';

/** État établi au cap donné (tribord amure si twa > 0 : cap = -twa). */
function scenario(id: BoatId, tws: number, twa: number, vKn: number) {
  const b = prepare(id);
  const st = newState(-twa);
  st.v = vKn * KN;
  return { b, st, crew: b.crew.map((c) => ({ ...c })), env: { tws: tws * KN } };
}

describe('position conseillée', () => {
  it('ILCA au près par 12 nœuds : au vent, au rappel', () => {
    const { b, st, crew, env } = scenario('ilca', 12, 45, 5);
    const c = advise(st, b, crew, env);
    const p = c.positions[0]!;
    expect(p.y).toBeGreaterThan(b.lim.ySeated); // vent de tribord : au vent = y > 0
    expect(c.saturated).toBe(false);
    expect(c.summary).toMatch(/rappel/);
  });

  it('ILCA par petit temps (4 nœuds) : assis, poids vers l’avant', () => {
    const { b, st, crew, env } = scenario('ilca', 4, 60, 2.5);
    const p = advise(st, b, crew, env).positions[0]!;
    expect(Math.abs(p.y)).toBeLessThanOrEqual(b.lim.ySeated);
    expect(p.x).toBeGreaterThan(b.crew[0]!.x);
  });

  it('ILCA au portant dans la brise (16 nœuds) : poids vers l’arrière', () => {
    const { b, st, crew, env } = scenario('ilca', 16, 150, 6);
    const c = advise(st, b, crew, env);
    expect(c.positions[0]!.x).toBeLessThan(b.crew[0]!.x);
    expect(c.summary).toMatch(/derrière/);
  });

  it('ILCA surtoilé (22 nœuds au près) : rappel à fond et signale que le poids ne suffit plus', () => {
    const { b, st, crew, env } = scenario('ilca', 22, 45, 5);
    const c = advise(st, b, crew, env);
    expect(c.saturated).toBe(true);
    expect(c.positions[0]!.y).toBeCloseTo(b.lim.yMax, 6);
  });

  it('RS Feva au près par 12 nœuds : un conseil par équipier, tous deux au vent', () => {
    const { b, st, crew, env } = scenario('feva', 12, 45, 5);
    const c = advise(st, b, crew, env);
    expect(c.positions).toHaveLength(2);
    for (const p of c.positions) expect(p.y).toBeGreaterThan(0);
  });

  it('symétrie : sur l’autre amure, le conseil est le miroir', () => {
    const a = scenario('feva', 12, 45, 5);
    const b = scenario('feva', 12, -45, 5);
    const ca = advise(a.st, a.b, a.crew, a.env);
    const cb = advise(b.st, b.b, b.crew, b.env);
    ca.positions.forEach((p, i) => {
      expect(p.y).toBeCloseTo(-cb.positions[i]!.y, 6);
      expect(p.x).toBeCloseTo(cb.positions[i]!.x, 6);
    });
  });

  it.each(['optimist', 'feva', 'ilca', 'hobie14', 'hobie16'] as const)(
    '%s : suivre le conseil en continu garde le bateau maîtrisé au près par 10 nœuds',
    (id) => {
      const { b, st, crew, env } = scenario(id, 10, 45, cruiseSpeedKn(id));
      for (let t = 0; t < 40; t += 1 / 60) {
        const c = advise(st, b, crew, env);
        // l'équipage rejoint le conseil à vitesse humaine (1,5 m/s)
        crew.forEach((m, i) => {
          const p = c.positions[i]!;
          m.x += clamp(p.x - m.x, -1.5 / 60, 1.5 / 60);
          m.y += clamp(p.y - m.y, -1.5 / 60, 1.5 / 60);
        });
        step(st, b, crew, env, 0, 1 / 60);
      }
      expect(st.capsized).toBeNull();
      expect(Math.abs(st.phi)).toBeLessThan((b.type === 'catamaran' ? 8 : 4) * DEG);
    },
  );
});

function cruiseSpeedKn(id: BoatId): number {
  return prepare(id).vRefKn * 0.8;
}
