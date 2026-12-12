// Vue « cap en haut » : le bateau reste fixe, pointé vers le haut ; c'est le plan d'eau qui tourne.
import { describe, expect, it } from 'vitest';
import { DEG } from '../../src/physics/model';
import { worldToView } from '../../src/render/view';

describe('repère cap en haut', () => {
  it('un point droit devant apparaît au-dessus du bateau, quel que soit le cap', () => {
    for (const heading of [0, 45, 90, -135, 180]) {
      const psi = heading * DEG;
      const [vx, vy] = worldToView(10 * Math.sin(psi), 10 * Math.cos(psi), psi, 1);
      expect(vx).toBeCloseTo(0, 9);
      expect(vy).toBeCloseTo(-10, 9);
    }
  });

  it('cap à l’est : le nord (d’où vient le vent) est à gauche, le sud à droite', () => {
    const [nx] = worldToView(0, 10, 90 * DEG, 1);
    const [sx] = worldToView(0, -10, 90 * DEG, 1);
    expect(nx).toBeLessThan(0);
    expect(sx).toBeGreaterThan(0);
  });

  it('cap au nord : l’est est à droite, comme sur une carte', () => {
    const [ex, ey] = worldToView(10, 0, 0, 1);
    expect(ex).toBeCloseTo(10, 9);
    expect(ey).toBeCloseTo(0, 9);
  });

  it('conserve les distances et applique l’échelle', () => {
    const [vx, vy] = worldToView(3, 4, 37 * DEG, 2);
    expect(Math.hypot(vx, vy)).toBeCloseTo(10, 9);
  });
});
