// Navigation mémorisée (dernier module ouvert, bateau partagé) et préférences du module Comprendre.
import { describe, expect, it } from 'vitest';
import { parseNav, parseUnderstandPrefs } from '../../src/ui/storage';

describe('navigation mémorisée', () => {
  it('relit le module, le bateau et la vue enregistrés', () => {
    expect(parseNav({ module: 'understand', boat: 'hobie16', view: 'side' })).toEqual({
      module: 'understand',
      boat: 'hobie16',
      view: 'side',
    });
  });

  it('la vue 3D est mémorisée comme les schémas', () => {
    expect(parseNav({ module: 'understand', boat: 'ilca', view: '3d' }).view).toBe('3d');
  });

  it('première visite ou valeur abîmée : accueil, Optimist, vue de dessus', () => {
    for (const v of [{}, null, 'x', { module: 'quiz', boat: 'trimaran', view: 'perspective' }])
      expect(parseNav(v)).toEqual({ module: null, boat: 'optimist', view: 'top' });
  });
});

describe('préférences du module Comprendre', () => {
  it('sans préférence enregistrée : accastillage masqué, noms et étiquettes affichés', () => {
    for (const v of [undefined, {}, null, 'x', 42])
      expect(parseUnderstandPrefs(v)).toEqual({ hiddenFamilies: ['fittings'], schemaOnly: false });
  });

  it('relit les familles masquées et le mode « Schéma seul » choisis par l’utilisateur', () => {
    expect(parseUnderstandPrefs({ hiddenFamilies: [], schemaOnly: true })).toEqual({
      hiddenFamilies: [],
      schemaOnly: true,
    });
    expect(parseUnderstandPrefs({ hiddenFamilies: ['running', 'sails'], schemaOnly: false })).toEqual({
      hiddenFamilies: ['running', 'sails'],
      schemaOnly: false,
    });
  });

  it('ignore les familles inconnues ou en double', () => {
    expect(parseUnderstandPrefs({ hiddenFamilies: ['sails', 'quille', 'sails', 3], schemaOnly: 'oui' })).toEqual({
      hiddenFamilies: ['sails'],
      schemaOnly: false,
    });
  });
});
