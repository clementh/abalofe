import { describe, expect, it } from 'vitest';
import raw from '../../src/boats/boats.json';
import { BOAT_IDS, BOATS, validateBoat } from '../../src/boats/boats';
import { prepare } from '../../src/physics/model';

describe('fiches bateaux', () => {
  it('les cinq supports sont présents et valides', () => {
    expect(BOAT_IDS).toEqual(['optimist', 'feva', 'ilca', 'hobie14', 'hobie16']);
    for (const id of BOAT_IDS) expect(BOATS[id].equipage.length).toBeGreaterThan(0);
  });

  it('une fiche incomplète ou absurde est refusée avec un message clair', () => {
    expect(() => validateBoat('x', { ...raw.optimist, L: -2 })).toThrow(/x\.L/);
    expect(() => validateBoat('x', { ...raw.optimist, type: 'trimaran' })).toThrow(/type/);
    expect(() => validateBoat('x', { ...raw.optimist, equipage: [] })).toThrow(/equipage/);
    expect(() => validateBoat('x', { ...raw.hobie16, hCG: undefined })).toThrow(/hCG/);
  });

  it.each(BOAT_IDS)('%s : étalonnage de traînée positif et limites cohérentes', (id) => {
    const b = prepare(id);
    expect(b.kH).toBeGreaterThan(0);
    expect(b.lim.yAssis).toBeLessThan(b.lim.yRappel + 1e-9);
    expect(b.lim.yRappel).toBeLessThanOrEqual(b.lim.yMax);
    expect(b.lim.xMin).toBeLessThan(b.lim.xMax);
  });
});
