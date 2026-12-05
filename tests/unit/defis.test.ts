// Chaque défi sans safran doit être réalisable en ne barrant qu'au poids, sur chaque support.
import { describe, expect, it } from 'vitest';
import { BOAT_IDS } from '../../src/boats/boats';
import { score } from '../../src/game/modes';
import { weightOnlyBot } from '../helpers/sailors';

describe('faisabilité des défis sans safran', () => {
  it.each(BOAT_IDS)('slalom au travers : %s', (id) => {
    expect(weightOnlyBot(id, 'slalom')).toMatchObject({ ok: true });
  });
  it.each(BOAT_IDS)('tenir le près : %s', (id) => {
    expect(weightOnlyBot(id, 'pres')).toMatchObject({ ok: true });
  });
});

describe('score', () => {
  it('la barre ne coûte du temps que dans le parcours à barre pénalisée', () => {
    expect(score('parcours', 100, 200)).toBeCloseTo(110);
    expect(score('slalom', 100, 200)).toBe(100);
    expect(score('libre', 100, 200)).toBe(100);
  });
});
