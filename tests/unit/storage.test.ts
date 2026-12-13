// Navigation mémorisée : dernier module ouvert et bateau partagé par les deux modules.
import { describe, expect, it } from 'vitest';
import { parseNav } from '../../src/ui/storage';

describe('navigation mémorisée', () => {
  it('relit le module, le bateau et la vue enregistrés', () => {
    expect(parseNav({ module: 'understand', boat: 'hobie16', view: 'side' })).toEqual({
      module: 'understand',
      boat: 'hobie16',
      view: 'side',
    });
  });

  it('première visite ou valeur abîmée : accueil, Optimist, vue de dessus', () => {
    for (const v of [{}, null, 'x', { module: 'quiz', boat: 'trimaran', view: '3d' }])
      expect(parseNav(v)).toEqual({ module: null, boat: 'optimist', view: 'top' });
  });
});
