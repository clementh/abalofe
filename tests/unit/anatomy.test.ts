// Anatomie des bateaux (module « Comprendre ») : chaque élément a une fiche complète, une famille connue,
// un dessin dans chaque vue, et chaque bateau a bien ses particularités (et pas celles des autres).
import { describe, expect, it } from 'vitest';
import { BOAT_IDS, BOATS, type BoatId } from '../../src/boats/boats';
import { ANATOMY, validateAnatomy } from '../../src/anatomy/anatomy';
import { FAMILY_IDS } from '../../src/anatomy/families';
import { shapePoints } from '../../src/anatomy/geometry';
import { maskName } from '../../src/anatomy/mask';
import type { AnatomyElement, BoatAnatomy } from '../../src/anatomy/types';

const has = (boat: BoatId, id: string) => ANATOMY[boat].elements.some((e) => e.id === id);
const el = (boat: BoatId, id: string): AnatomyElement => {
  const e = ANATOMY[boat].elements.find((x) => x.id === id);
  if (!e) throw new Error(`${boat} : ${id} absent`);
  return e;
};
const clone = (a: BoatAnatomy): BoatAnatomy => structuredClone(a);
/** le nom apparaît-il comme mot entier (pas « pont » dans « pontée ») ? */
const containsWord = (text: string, word: string): boolean => {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
  return new RegExp(`(^|[^\\p{L}])${esc}($|[^\\p{L}])`, 'iu').test(text);
};

describe('anatomie des bateaux', () => {
  it('les cinq bateaux ont une anatomie valide', () => {
    expect(Object.keys(ANATOMY).sort()).toEqual([...BOAT_IDS].sort());
    for (const id of BOAT_IDS) {
      expect(() => validateAnatomy(id, ANATOMY[id])).not.toThrow();
      expect(ANATOMY[id].elements.length).toBeGreaterThanOrEqual(25);
    }
  });

  it.each(BOAT_IDS)('%s : identifiants et noms uniques', (id) => {
    const els = ANATOMY[id].elements;
    expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
    expect(new Set(els.map((e) => e.name.toLocaleLowerCase('fr'))).size).toBe(els.length);
  });

  it.each(BOAT_IDS)('%s : chaque élément a une famille connue, un rôle et un dessin dans chaque vue', (id) => {
    for (const e of ANATOMY[id].elements) {
      expect(FAMILY_IDS, e.id).toContain(e.family);
      expect(e.role.length, e.id).toBeGreaterThan(20);
      expect(e.toValidate, e.id).toBe(true);
      for (const view of ['top', 'side'] as const) {
        expect(e.views[view].shapes.length, `${e.id} ${view}`).toBeGreaterThan(0);
      }
    }
  });

  it.each(BOAT_IDS)('%s : chaque réglage est statique ou dynamique, avec son explication', (id) => {
    const settings = ANATOMY[id].elements.flatMap((e) => (e.setting ? [e.setting] : []));
    expect(settings.length).toBeGreaterThan(3);
    for (const s of settings) {
      expect(['static', 'dynamic']).toContain(s.type);
      expect(s.text.length).toBeGreaterThan(15);
    }
  });

  it.each(BOAT_IDS)('%s : une famille vide est expliquée, une famille présente ne l’est pas', (id) => {
    const a = ANATOMY[id];
    for (const f of FAMILY_IDS) {
      const present = a.elements.some((e) => e.family === f);
      if (present) expect(a.emptyFamilies[f], f).toBeUndefined();
      else expect(a.emptyFamilies[f]?.length ?? 0, f).toBeGreaterThan(20);
    }
  });

  it('ILCA et Optimist : pas de gréement dormant, et la phrase le dit', () => {
    for (const id of ['ilca', 'optimist'] as const) {
      expect(has(id, 'forestay'), id).toBe(false);
      expect(has(id, 'shrouds'), id).toBe(false);
      expect(
        ANATOMY[id].elements.some((e) => e.family === 'standing'),
        id,
      ).toBe(false);
    }
    expect(ANATOMY.ilca.emptyFamilies.standing).toMatch(/Pas de gréement dormant.*ILCA.*emplanture/);
    expect(ANATOMY.optimist.emptyFamilies.standing).toMatch(/Pas de gréement dormant/);
  });

  it('pas de dérive ni de puits de dérive sur les Hobie Cat', () => {
    for (const id of ['hobie14', 'hobie16'] as const) {
      expect(has(id, 'centreboard'), id).toBe(false);
      expect(has(id, 'centreboard-case'), id).toBe(false);
    }
    for (const id of ['optimist', 'feva', 'ilca'] as const) expect(has(id, 'centreboard'), id).toBe(true);
  });

  it('foc seulement sur le RS Feva et le Hobie Cat 16, gennaker seulement sur le RS Feva', () => {
    expect(BOAT_IDS.filter((id) => has(id, 'jib'))).toEqual(['feva', 'hobie16']);
    expect(BOAT_IDS.filter((id) => has(id, 'jib-sheet'))).toEqual(['feva', 'hobie16']);
    expect(BOAT_IDS.filter((id) => has(id, 'gennaker'))).toEqual(['feva']);
    // cohérent avec le modèle du jeu
    for (const id of BOAT_IDS) expect(has(id, 'jib'), id).toBe(BOATS[id].jib);
  });

  it('Optimist : livarde, étarqueur, garcettes, banc de mât, mât non haubané', () => {
    for (const id of ['sprit', 'sprit-snotter', 'sail-ties', 'mast-thwart', 'peak'])
      expect(has('optimist', id), id).toBe(true);
    expect(el('optimist', 'mast').specific).toMatch(/haubané/);
  });

  it('ILCA : mât en deux parties autoporteur, voile à fourreau sans drisse, traveller, cunningham', () => {
    expect(el('ilca', 'mast').specific).toMatch(/deux parties/);
    expect(el('ilca', 'mainsail').specific).toMatch(/fourreau/);
    expect(has('ilca', 'main-halyard')).toBe(false);
    expect(has('ilca', 'traveller')).toBe(true);
    expect(has('ilca', 'cunningham')).toBe(true);
  });

  it('RS Feva : haubans, étai, ridoirs, foc, gennaker, bout-dehors rétractable, chaussette, cunningham', () => {
    for (const id of [
      'shrouds',
      'forestay',
      'shroud-adjusters',
      'jib',
      'gennaker',
      'bowsprit',
      'gennaker-halyard',
      'gennaker-sheet',
      'gennaker-chute',
      'cunningham',
    ])
      expect(has('feva', id), id).toBe(true);
    expect(el('feva', 'bowsprit').specific).toMatch(/[Rr]étractable/);
  });

  it('Hobie Cat 14 et 16 : coques asymétriques, trampoline, traverses, safrans relevables, mât rotatif, trapèze', () => {
    for (const id of ['hobie14', 'hobie16'] as const) {
      for (const x of [
        'trampoline',
        'beams',
        'tiller-crossbar',
        'bridle',
        'forestay',
        'shrouds',
        'trapeze',
        'traveller-car',
        'cunningham',
      ])
        expect(has(id, x), `${id} ${x}`).toBe(true);
      expect(el(id, 'hull').specific, id).toMatch(/asymétriques/);
      expect(el(id, 'rudder').specific, id).toMatch(/relev/);
      expect(el(id, 'mast').specific, id).toMatch(/rotatif/);
      expect(el(id, 'battens').specific, id).toMatch(/entièrement lattée|toute la largeur/);
      expect(has(id, 'vang'), id).toBe(false);
    }
    expect(el('hobie14', 'trapeze').specific).toMatch(/barreur/);
    expect(el('hobie16', 'trapeze').specific).toMatch(/[Dd]eux trapèzes/);
    for (const x of ['jib-cars', 'rotation-limiter']) {
      expect(has('hobie16', x), x).toBe(true);
      expect(has('hobie14', x), x).toBe(false);
    }
  });

  it('réglages au sens du club : tension de livarde et rotation du mât statiques, écoute et hale-bas dynamiques', () => {
    expect(el('optimist', 'sprit-snotter').setting?.type).toBe('static');
    expect(el('hobie16', 'rotation-limiter').setting?.type).toBe('static');
    expect(el('ilca', 'mainsheet').setting?.type).toBe('dynamic');
    expect(el('ilca', 'vang').setting?.type).toBe('dynamic');
    expect(el('feva', 'centreboard').setting?.type).toBe('dynamic');
    expect(el('feva', 'shrouds').setting?.type).toBe('static');
  });
});

describe('dessins des schémas', () => {
  it.each(BOAT_IDS)('%s : proportions tirées de boats.json (longueur et largeur de coque)', (id) => {
    const hull = el(id, 'hull');
    const top = hull.views.top.shapes.flatMap(shapePoints);
    const xs = top.map((p) => p[0]);
    const ys = top.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(BOATS[id].L, 1);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(BOATS[id].B, 1);
    const side = hull.views.side.shapes.flatMap(shapePoints).map((p) => p[0]);
    expect(Math.max(...side) - Math.min(...side)).toBeCloseTo(BOATS[id].L, 1);
  });

  it.each(BOAT_IDS)('%s : tous les points restent autour du bateau, mât compris', (id) => {
    const { L, B } = BOATS[id];
    for (const e of ANATOMY[id].elements) {
      for (const [x, y] of e.views.top.shapes.flatMap(shapePoints)) {
        expect(Math.abs(x), `${e.id} dessus x`).toBeLessThan(L / 2 + 1.6);
        expect(Math.abs(y), `${e.id} dessus y`).toBeLessThan(B / 2 + 1.6);
      }
      for (const [x, z] of e.views.side.shapes.flatMap(shapePoints)) {
        expect(Math.abs(x), `${e.id} côté x`).toBeLessThan(L / 2 + 1.6);
        expect(z, `${e.id} côté z`).toBeGreaterThan(-1.6);
        expect(z, `${e.id} côté z`).toBeLessThan(10);
      }
    }
  });

  it.each(BOAT_IDS)('%s : au près bâbord amures, bôme et point d’écoute à tribord, stick au vent', (id) => {
    const boomEnd = el(id, 'boom')
      .views.top.shapes.flatMap(shapePoints)
      .sort((a, b) => a[0] - b[0])[0];
    expect(boomEnd?.[1]).toBeGreaterThan(0.1);
    const clew = el(id, 'clew').views.top.shapes[0];
    expect(clew?.kind === 'dot' && clew.at[1]).toBeGreaterThan(0.1);
    const stick = el(id, 'tiller-extension').views.top.shapes.flatMap(shapePoints);
    expect(Math.min(...stick.map((p) => p[1]))).toBeLessThan(-0.3);
  });

  it.each(BOAT_IDS)('%s : la dérive (ou le safran) passe sous la flottaison en vue de côté', (id) => {
    const app = has(id, 'centreboard') ? 'centreboard' : 'rudder';
    const z = el(id, app)
      .views.side.shapes.flatMap(shapePoints)
      .map((p) => p[1]);
    expect(Math.min(...z)).toBeLessThan(-0.3);
  });

  it('un élément caché dans une vue est marqué « hidden » (dérive en vue de dessus, cockpit en vue de côté)', () => {
    expect(el('ilca', 'centreboard').views.top.hidden).toBe(true);
    expect(el('ilca', 'centreboard').views.side.hidden).toBeFalsy();
    expect(el('feva', 'cockpit').views.side.hidden).toBe(true);
    expect(el('hobie16', 'trampoline').views.side.hidden).toBe(true);
  });
});

describe('validation de l’anatomie', () => {
  const base = () => clone(ANATOMY.ilca);

  it('refuse un identifiant ou un nom en double', () => {
    const a = base();
    const first = a.elements[0]!;
    (a.elements as AnatomyElement[]).push({ ...first, name: 'Autre nom' });
    expect(() => validateAnatomy('x', a)).toThrow(/identifiant en double/);
    const b = base();
    (b.elements as AnatomyElement[]).push({ ...b.elements[0]!, id: 'other' });
    expect(() => validateAnatomy('x', b)).toThrow(/nom en double/);
  });

  it('refuse une famille inconnue, une vue sans dessin, un réglage sans type', () => {
    const a = base();
    (a.elements[0] as { family: string }).family = 'keel';
    expect(() => validateAnatomy('x', a)).toThrow(/family inconnue/);
    const b = base();
    (b.elements[0]!.views as unknown as { side: { shapes: unknown[] } }).side = { shapes: [] };
    expect(() => validateAnatomy('x', b)).toThrow(/views\.side/);
    const c = base();
    const withSetting = c.elements.find((e) => e.setting)!;
    (withSetting.setting as { type: string }).type = 'parfois';
    expect(() => validateAnatomy('x', c)).toThrow(/static.*dynamic/);
  });

  it('refuse une famille vide sans phrase explicative', () => {
    const a = base();
    a.emptyFamilies = {};
    expect(() => validateAnatomy('x', a)).toThrow(/emptyFamilies\.standing/);
  });
});

describe('noms masqués (révision)', () => {
  it('remplace le nom de l’élément dans un texte, au singulier comme au pluriel, sans toucher aux autres mots', () => {
    expect(maskName('Chaque coup de barre freine.', 'Barre')).toBe('Chaque coup de … freine.');
    expect(maskName('Les lattes et la latte du haut.', 'Lattes')).toBe('Les … et la … du haut.');
    expect(maskName('Le point d’amure est en bas.', 'Point d’amure')).toBe('Le … est en bas.');
    expect(maskName('La barre de liaison relie les barres.', 'Barre de liaison')).toBe('La … relie les barres.');
    expect(maskName('Le mât et la bôme.', 'Mât')).toBe('Le … et la bôme.');
    expect(maskName('Dériver sans dérive.', 'Dérive')).toBe('Dériver sans ….');
  });

  it.each(BOAT_IDS)('%s : une fois masqué, aucun texte de fiche ne contient le nom de l’élément', (id) => {
    for (const e of ANATOMY[id].elements) {
      const texts = [e.role, e.setting?.text ?? '', e.specific ?? ''].map((t) => maskName(t, e.name));
      for (const t of texts) expect(containsWord(t, e.name), `${e.id} : ${t}`).toBe(false);
    }
  });
});

describe('mousquetons des trapèzes', () => {
  const clips = (e: AnatomyElement, view: 'top' | 'side') => e.views[view].shapes.filter((s) => s.kind === 'clip');
  const clips3d = (e: AnatomyElement) => e.model.solids.filter((s) => s.kind === 'clip');

  it('Hobie Cat 14 et 16 : chaque fil de trapèze se termine par un mousqueton, dans les deux vues et en 3D', () => {
    for (const [id, wires] of [
      ['hobie14', 2],
      ['hobie16', 4],
    ] as const) {
      const t = el(id, 'trapeze');
      expect(t.family).toBe('standing');
      expect(
        t.views.side.shapes.filter((s) => s.kind === 'line'),
        id,
      ).toHaveLength(wires);
      expect(clips(t, 'top'), id).toHaveLength(wires);
      expect(clips(t, 'side'), id).toHaveLength(wires);
      expect(clips3d(t), id).toHaveLength(wires);
      // le mousqueton pend au bout bas du fil
      const lows = t.views.side.shapes.flatMap((s) =>
        s.kind === 'line' ? [Math.min(...s.points.map((p) => p[1]))] : [],
      );
      for (const s of clips(t, 'side')) {
        if (s.kind !== 'clip') continue;
        expect(
          lows.some((z) => Math.abs(z - s.at[1]) < 1e-6),
          id,
        ).toBe(true);
        expect(s.dir[1], id).toBeLessThan(0);
      }
      // la fiche le dit
      expect(t.specific, id).toMatch(/mousqueton/);
      expect(t.specific, id).toMatch(/harnais/);
      expect(t.specific, id).toMatch(/hauban/);
    }
  });

  it('pas de mousqueton sur les haubans ni ailleurs', () => {
    for (const id of BOAT_IDS)
      for (const e of ANATOMY[id].elements) {
        if (e.id === 'trapeze') continue;
        expect(clips(e, 'top').length + clips(e, 'side').length + clips3d(e).length, `${id} ${e.id}`).toBe(0);
      }
  });

  it('refuse un mousqueton sans direction', () => {
    const a = clone(ANATOMY.hobie16);
    const t = a.elements.find((e) => e.id === 'trapeze')!;
    (t.views.side as { shapes: unknown[] }).shapes = [{ kind: 'clip', at: [0, 1], dir: [0, 0], len: 0.1 }];
    expect(() => validateAnatomy('x', a)).toThrow(/mousqueton/);
  });
});
