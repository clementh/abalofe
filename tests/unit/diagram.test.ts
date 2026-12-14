// Schémas du module « Comprendre » : placement des étiquettes sans chevauchement, zoom et déplacement.
import { describe, expect, it } from 'vitest';
import { placeColumns, placeLabels, type LabelItem } from '../../src/render/labels';
import { clampPan, fitScale, project, unproject, zoomAt, MAX_ZOOM, type Viewport } from '../../src/render/viewport';
import { toDrawing, viewBounds } from '../../src/render/diagram-geometry';
import { ANATOMY } from '../../src/anatomy/anatomy';
import { BOAT_IDS } from '../../src/boats/boats';

const overlap = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('placement des étiquettes', () => {
  const W = 600;
  const H = 400;
  // 30 éléments serrés au centre, comme les pièces autour du pied de mât
  const crowd: LabelItem[] = Array.from({ length: 30 }, (_, i) => ({
    id: `e${i}`,
    ax: 300 + ((i * 37) % 60) - 30,
    ay: 200 + ((i * 53) % 80) - 40,
    w: 60 + (i % 5) * 12,
    h: 20,
  }));

  it('aucune étiquette ne se chevauche ni ne sort du cadre', () => {
    const placed = [...placeLabels(crowd, { W, H }).values()];
    expect(placed.length).toBeGreaterThan(15);
    for (const p of placed) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(W);
      expect(p.y + p.h).toBeLessThanOrEqual(H);
    }
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) expect(overlap(placed[i]!, placed[j]!)).toBe(false);
  });

  it('les étiquettes évitent les zones réservées (boutons de zoom)', () => {
    const avoid = [{ x: 500, y: 300, w: 100, h: 100 }];
    const items: LabelItem[] = [{ id: 'a', ax: 560, ay: 350, w: 50, h: 20 }];
    const p = placeLabels(items, { W, H }, { avoid }).get('a');
    expect(p).toBeDefined();
    expect(overlap(p!, avoid[0]!)).toBe(false);
  });

  it('une étiquette seule se place tout près de son élément', () => {
    const p = placeLabels([{ id: 'a', ax: 300, ay: 200, w: 50, h: 20 }], { W, H }).get('a');
    expect(p).toBeDefined();
    const cx = Math.max(p!.x, Math.min(300, p!.x + p!.w));
    const cy = Math.max(p!.y, Math.min(200, p!.y + p!.h));
    expect(Math.hypot(cx - 300, cy - 200)).toBeLessThan(25);
  });

  it('la première étiquette de la liste (élément sélectionné) est toujours placée', () => {
    const items = [{ id: 'sel', ax: 300, ay: 200, w: 80, h: 20 }, ...crowd];
    expect(placeLabels(items, { W, H }).has('sel')).toBe(true);
  });

  it('un élément hors du cadre (après zoom) n’a pas d’étiquette', () => {
    expect(placeLabels([{ id: 'a', ax: -50, ay: 200, w: 50, h: 20 }], { W, H }).size).toBe(0);
  });

  it('le placement est stable : mêmes entrées, même résultat', () => {
    expect([...placeLabels(crowd, { W, H }).values()]).toEqual([...placeLabels(crowd, { W, H }).values()]);
  });
});

describe('étiquettes en colonnes de part et d’autre du dessin', () => {
  const W = 800;
  const H = 560;
  const drawing = { x: 300, y: 40, w: 200, h: 480 };
  const items: LabelItem[] = Array.from({ length: 36 }, (_, i) => ({
    id: `e${i}`,
    ax: 310 + ((i * 41) % 180),
    ay: 60 + ((i * 97) % 440),
    w: 70 + (i % 4) * 20,
    h: 22,
  }));
  const placed = placeColumns(items, { W, H }, { drawing });

  it('toutes les étiquettes trouvent une place, sans chevauchement ni débordement', () => {
    expect(placed.size).toBe(items.length);
    const boxes = [...placed.values()];
    for (const p of boxes) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(W);
      expect(p.y + p.h).toBeLessThanOrEqual(H);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i]!, boxes[j]!)).toBe(false);
  });

  it('les étiquettes sont rangées hors du dessin, à gauche ou à droite', () => {
    for (const p of placed.values()) expect(p.x + p.w <= drawing.x || p.x >= drawing.x + drawing.w).toBe(true);
  });

  it('dans chaque colonne, l’ordre de haut en bas suit celui des éléments : les traits ne se croisent pas', () => {
    for (const side of ['left', 'right'] as const) {
      const col = [...placed.values()]
        .filter((p) => (side === 'left' ? p.x < drawing.x : p.x > drawing.x))
        .sort((a, b) => a.y - b.y);
      for (let i = 1; i < col.length; i++) expect(col[i]!.ay).toBeGreaterThanOrEqual(col[i - 1]!.ay);
    }
  });

  it('cadre étroit (téléphone) : les colonnes se rejoignent sans que les étiquettes se chevauchent', () => {
    const phone = items.map((it, i) => ({ ...it, ax: 110 + ((i * 41) % 140), ay: 30 + ((i * 97) % 440) }));
    const narrow = placeColumns(phone, { W: 360, H: 500 }, { drawing: { x: 100, y: 20, w: 160, h: 460 } });
    const p = [...narrow.values()];
    expect(p.length).toBeGreaterThan(15);
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) expect(overlap(p[i]!, p[j]!)).toBe(false);
  });

  it('trop d’étiquettes pour les colonnes : le reste se place ailleurs, sans chevauchement', () => {
    const many: LabelItem[] = Array.from({ length: 70 }, (_, i) => ({ ...items[i % items.length]!, id: `m${i}` }));
    const p = [...placeColumns(many, { W, H }, { drawing }).values()];
    expect(p.length).toBeGreaterThan(40);
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) expect(overlap(p[i]!, p[j]!)).toBe(false);
  });
});

describe('zoom et déplacement', () => {
  const vp: Viewport = { W: 800, H: 600, bounds: { x0: -1, y0: -3, x1: 1, y1: 3 }, s0: 0 };
  vp.s0 = fitScale(vp.bounds, vp.W, vp.H, 40, 20);

  it('le schéma entier tient dans le cadre au zoom 1', () => {
    const pan = { zoom: 1, px: 0, py: 0 };
    const [x0, y0] = project(vp, pan, [vp.bounds.x0, vp.bounds.y0]);
    const [x1, y1] = project(vp, pan, [vp.bounds.x1, vp.bounds.y1]);
    expect(x0).toBeGreaterThanOrEqual(40);
    expect(x1).toBeLessThanOrEqual(800 - 40);
    expect(y0).toBeGreaterThanOrEqual(20 - 1e-9);
    expect(y1).toBeLessThanOrEqual(600 - 20 + 1e-9);
  });

  it('zoomer garde le point visé sous le doigt (ou la souris)', () => {
    const pan = { zoom: 1, px: 0, py: 0 };
    const target: [number, number] = [520, 180];
    const before = unproject(vp, pan, target);
    const after = zoomAt(vp, pan, target[0], target[1], 2.5);
    expect(after.zoom).toBeCloseTo(2.5);
    const back = project(vp, after, before);
    expect(back[0]).toBeCloseTo(target[0], 6);
    expect(back[1]).toBeCloseTo(target[1], 6);
  });

  it('le zoom reste entre 1 et le maximum', () => {
    let pan = { zoom: 1, px: 0, py: 0 };
    pan = zoomAt(vp, pan, 400, 300, 0.2);
    expect(pan.zoom).toBe(1);
    for (let i = 0; i < 20; i++) pan = zoomAt(vp, pan, 400, 300, 2);
    expect(pan.zoom).toBe(MAX_ZOOM);
  });

  it('on ne peut pas faire sortir le schéma du cadre en le déplaçant', () => {
    for (const [px, py] of [
      [1e6, -1e6],
      [-1e6, 1e6],
    ]) {
      const pan = clampPan(vp, { zoom: 3, px: px!, py: py! });
      const [x0, y0] = project(vp, pan, [vp.bounds.x0, vp.bounds.y0]);
      const [x1, y1] = project(vp, pan, [vp.bounds.x1, vp.bounds.y1]);
      // une partie du dessin reste sous le centre du cadre
      expect(x0).toBeLessThanOrEqual(400 + 1e-6);
      expect(x1).toBeGreaterThanOrEqual(400 - 1e-6);
      expect(y0).toBeLessThanOrEqual(300 + 1e-6);
      expect(y1).toBeGreaterThanOrEqual(300 - 1e-6);
    }
  });
});

describe('repère des schémas', () => {
  it('vue de dessus : étrave en haut, tribord à droite ; vue de côté : étrave à droite, mât vers le haut', () => {
    expect(toDrawing('top', [2, 0])).toEqual([0, -2]);
    expect(toDrawing('top', [0, 1])).toEqual([1, -0]);
    expect(toDrawing('side', [2, 0])).toEqual([2, -0]);
    expect(toDrawing('side', [0, 5])).toEqual([0, -5]);
  });

  it.each(BOAT_IDS)('%s : la boîte englobante contient tout le bateau dans les deux vues', (id) => {
    const top = viewBounds(ANATOMY[id], 'top');
    const side = viewBounds(ANATOMY[id], 'side');
    expect(top.x1 - top.x0).toBeGreaterThan(0.8);
    expect(top.y1 - top.y0).toBeGreaterThan(2);
    // vue de côté : plus haute que longue (mât)
    expect(side.y1 - side.y0).toBeGreaterThan(side.x1 - side.x0);
  });
});
