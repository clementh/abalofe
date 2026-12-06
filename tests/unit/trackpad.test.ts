// Le plan d'eau sert de trackpad : glisser vers le haut avance l'équipier, sur les côtés le fait passer d'un bord à l'autre.
import { describe, expect, it } from 'vitest';
import { prepare } from '../../src/physics/model';
import { moveCrew, trackpadGain } from '../../src/ui/trackpad';

const b = prepare('feva');
const centre = { nom: 'Équipier', masse: 45, x: 0, y: 0 };

describe('trackpad', () => {
  it('glisser vers le haut avance l’équipier, vers le bas le recule', () => {
    expect(moveCrew(centre, 0, -50, 0.01, b.lim).x).toBeGreaterThan(0);
    expect(moveCrew(centre, 0, 50, 0.01, b.lim).x).toBeLessThan(0);
  });

  it('glisser à droite va vers tribord, à gauche vers bâbord', () => {
    expect(moveCrew(centre, 50, 0, 0.01, b.lim).y).toBeGreaterThan(0);
    expect(moveCrew(centre, -50, 0, 0.01, b.lim).y).toBeLessThan(0);
  });

  it('le mouvement est relatif et reste dans les limites du bateau', () => {
    const loin = moveCrew(centre, 10_000, -10_000, 0.01, b.lim);
    expect(loin.y).toBeCloseTo(b.lim.yMax, 9);
    expect(loin.x).toBeCloseTo(b.lim.xMax, 9);
    const p = moveCrew({ ...centre, x: 0.2, y: -0.3 }, 0, 0, 0.01, b.lim);
    expect(p).toEqual({ x: 0.2, y: -0.3 });
  });

  it('traverser la moitié du petit côté de l’écran fait passer d’un bord extrême à l’autre', () => {
    const W = 800;
    const H = 600;
    const g = trackpadGain(W, H, b);
    const depart = { ...centre, y: -b.lim.yMax };
    expect(moveCrew(depart, 0.5 * Math.min(W, H), 0, g, b.lim).y).toBeCloseTo(b.lim.yMax, 6);
  });
});
