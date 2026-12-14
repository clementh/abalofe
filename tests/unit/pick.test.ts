// Choix de l'élément visé par le pointeur (schémas et vue 3D) : les éléments fins (câbles, écoutes, drisses, petites
// pièces) sont faciles à viser et passent devant la voile ou la coque derrière eux ; le plus proche du pointeur
// l'emporte. Logique pure, sans DOM.
import { describe, expect, it } from 'vitest';
import {
  choosePick,
  insidePolygon,
  polygonGap,
  polylineDistance,
  segmentDistance,
  type PickCandidate,
} from '../../src/render/pick';

const c = (id: string, o: Partial<PickCandidate> = {}): PickCandidate => ({
  id,
  thin: true,
  gap: 0,
  depth: 0,
  width: 2,
  layer: 0,
  ...o,
});

describe('géométrie du pointeur', () => {
  it('distance d’un point à un segment et à une ligne brisée', () => {
    expect(segmentDistance([5, 3], [0, 0], [10, 0])).toBeCloseTo(3);
    expect(segmentDistance([-4, 3], [0, 0], [10, 0])).toBeCloseTo(5);
    expect(
      polylineDistance(
        [10, 5],
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ),
    ).toBeCloseTo(0);
    expect(
      polylineDistance(
        [5, 4],
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ),
    ).toBeCloseTo(4);
    // ligne fermée : le dernier côté compte
    expect(
      polylineDistance(
        [0, 5],
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
        true,
      ),
    ).toBeCloseTo(0);
    expect(
      polylineDistance(
        [0, 5],
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
        false,
      ),
    ).toBeCloseTo(5);
  });

  it('dans une surface : écart nul ; dehors : distance au bord ; un trou est dehors', () => {
    const square: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    expect(insidePolygon([5, 5], square)).toBe(true);
    expect(insidePolygon([15, 5], square)).toBe(false);
    expect(polygonGap([5, 5], square)).toBe(0);
    expect(polygonGap([13, 5], square)).toBeCloseTo(3);
    const hole: [number, number][] = [
      [4, 4],
      [6, 4],
      [6, 6],
      [4, 6],
    ];
    expect(polygonGap([5, 5], square, [hole])).toBeCloseTo(1);
    expect(polygonGap([2, 2], square, [hole])).toBe(0);
  });
});

describe('élément visé', () => {
  it('rien à portée : aucun élément', () => {
    expect(choosePick([], { tolerance: 8 })).toBeNull();
    expect(choosePick([c('shrouds', { gap: 12 })], { tolerance: 8 })).toBeNull();
    expect(choosePick([c('hull', { thin: false, gap: 12 })], { tolerance: 8 })).toBeNull();
  });

  it('un câble fin à quelques pixels du pointeur l’emporte sur la voile sous le pointeur', () => {
    const cands = [c('mainsail', { thin: false, gap: 0, layer: 1 }), c('shrouds', { gap: 5, width: 1.6, layer: 5 })];
    expect(choosePick(cands, { tolerance: 8 })).toBe('shrouds');
    // trop loin : la voile
    expect(choosePick([cands[0]!, c('shrouds', { gap: 11 })], { tolerance: 8 })).toBe('mainsail');
  });

  it('au doigt, la tolérance plus large attrape un câble plus éloigné', () => {
    const cands = [c('mainsail', { thin: false, gap: 0 }), c('shrouds', { gap: 13 })];
    expect(choosePick(cands, { tolerance: 8 })).toBe('mainsail');
    expect(choosePick(cands, { tolerance: 16 })).toBe('shrouds');
  });

  it('entre deux cordages, le plus proche du pointeur l’emporte, même dessiné dessous', () => {
    const cands = [c('mainsheet', { gap: 1, layer: 2 }), c('vang', { gap: 6, layer: 9 })];
    expect(choosePick(cands, { tolerance: 8 })).toBe('mainsheet');
  });

  it('ce qui est exactement sous le pointeur l’emporte sur ce qui est à côté, même plus fin ou plus proche de l’œil', () => {
    // le guindant longe le mât : pointeur sur le mât, le mât est visé
    expect(
      choosePick([c('mast', { gap: 0, depth: 8, width: 6 }), c('luff', { gap: 1, depth: 7.9, width: 2 })], {
        tolerance: 8,
      }),
    ).toBe('mast');
  });

  it('à égalité de distance, le plus proche de l’œil, puis celui du dessus, puis le plus fin', () => {
    expect(choosePick([c('a', { gap: 1, depth: 6 }), c('b', { gap: 1.5, depth: 4 })], { tolerance: 8 })).toBe('b');
    expect(choosePick([c('luff', { gap: 0, depth: 7.9 }), c('mast', { gap: 0, depth: 8 })], { tolerance: 8 })).toBe(
      'luff',
    );
    expect(choosePick([c('mast', { gap: 0, layer: 3 }), c('boom', { gap: 0, layer: 4 })], { tolerance: 8 })).toBe(
      'boom',
    );
    expect(
      choosePick([c('boom', { gap: 0, width: 5, layer: 4 }), c('outhaul', { gap: 0, width: 2, layer: 4 })], {
        tolerance: 8,
      }),
    ).toBe('outhaul');
  });

  it('en 3D, un câble caché derrière une voile ne l’emporte pas sur la voile devant lui', () => {
    const sail = c('mainsail', { thin: false, gap: 0, depth: 8 });
    expect(choosePick([sail, c('shrouds', { gap: 2, depth: 9.5 })], { tolerance: 8 })).toBe('mainsail');
    // devant la voile, il l'emporte
    expect(choosePick([sail, c('shrouds', { gap: 2, depth: 7 })], { tolerance: 8 })).toBe('shrouds');
    // posé sur la voile (latte, penon) : il l'emporte aussi
    expect(choosePick([sail, c('battens', { gap: 0, depth: 8.02 })], { tolerance: 8 })).toBe('battens');
  });

  it('entre deux surfaces, celle sous le pointeur, puis la plus proche de l’œil ou celle du dessus', () => {
    const deck = c('deck', { thin: false, gap: 0, layer: 2, depth: 5 });
    const hull = c('hull', { thin: false, gap: 0, layer: 1, depth: 5.4 });
    expect(choosePick([hull, deck], { tolerance: 8 })).toBe('deck');
    expect(
      choosePick([c('jib', { thin: false, gap: 4, layer: 3 }), c('mainsail', { thin: false, layer: 1 })], {
        tolerance: 8,
      }),
    ).toBe('mainsail');
  });
});
