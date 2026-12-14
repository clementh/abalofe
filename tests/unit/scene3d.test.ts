// Scène 3D construite à partir de l'anatomie (three.js, sans WebGL) : chaque élément des données a son objet 3D,
// cliquable, et un clic sur l'objet désigne bien cet élément.
import { Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ANATOMY } from '../../src/anatomy/anatomy';
import { BOAT_IDS } from '../../src/boats/boats';
import { buildBoatScene, toThree, type SceneColors } from '../../src/render/3d/scene';

const colors: SceneColors = {
  families: {
    hull: '#2563a8',
    spars: '#8b5a2b',
    standing: '#6d3fb8',
    running: '#c8321e',
    sails: '#0b7f73',
    fittings: '#b8237a',
  },
  sel: '#ffc928',
  sea: '#1d8c9e',
  sky: '#f7fbfb',
  muted: '#4b6870',
};

describe('scène 3D', () => {
  it.each(BOAT_IDS)('%s : chaque élément des données a son objet 3D, visible et cliquable', (id) => {
    const scene = buildBoatScene(ANATOMY[id], colors);
    expect([...scene.elements.keys()].sort()).toEqual(ANATOMY[id].elements.map((e) => e.id).sort());
    for (const e of ANATOMY[id].elements) {
      const o = scene.elements.get(e.id);
      expect(o, e.id).toBeDefined();
      expect(o!.group.parent, e.id).toBe(scene.root);
      expect(o!.group.userData.id).toBe(e.id);
      expect(o!.family).toBe(e.family);
      expect(o!.pickables.length, e.id).toBe(e.model.solids.length);
      for (const p of [...o!.pickables, ...o!.visuals]) expect(p.userData.id, e.id).toBe(e.id);
      expect(o!.visuals.length, e.id).toBe(e.model.solids.length);
      expect(o!.samples.length, e.id).toBeGreaterThan(0);
    }
    scene.dispose();
  });

  it.each(BOAT_IDS)('%s : un rayon qui passe par un élément le touche ; vu d’en haut, on touche la coque', (id) => {
    const scene = buildBoatScene(ANATOMY[id], colors);
    scene.root.updateMatrixWorld(true);
    const ray = new Raycaster();
    const pickables = [...scene.elements.values()].flatMap((o) => o.pickables);
    // chaque élément est touché par un rayon qui passe par l'un de ses points
    for (const o of scene.elements.values()) {
      const p = o.samples[Math.floor(o.samples.length / 2)]!;
      const from = toThree([p[0] + 5, p[1] - 6, p[2] + 7]);
      ray.set(from, toThree(p).sub(from).normalize());
      const ids = ray.intersectObjects(pickables, false).map((h) => h.object.userData.id);
      expect(ids, o.id).toContain(o.id);
    }
    // vu d'au-dessus, au milieu du bateau : une pièce de coque (pont, cockpit, trampoline…)
    ray.set(new Vector3(-0.3, 0, 30), new Vector3(0, 0, -1));
    const top = ray
      .intersectObjects(pickables, false)
      .map((h) => scene.elements.get(String(h.object.userData.id))!.family)
      .find((f) => f === 'hull');
    expect(top).toBe('hull');
    scene.dispose();
  });

  it('le repère de la caméra : boîte du bateau gréé, barreur au vent et à l’arrière', () => {
    for (const id of BOAT_IDS) {
      const { frame } = buildBoatScene(ANATOMY[id], colors);
      expect(frame.hi[2], id).toBeGreaterThan(2);
      expect(frame.lo[2], id).toBeLessThan(-0.4);
      expect(frame.helmEye[1], id).toBeLessThan(-0.3);
      expect(frame.helmEye[0], id).toBeLessThan(0);
      expect(frame.helmLook[0], id).toBeGreaterThan(frame.helmEye[0]);
    }
  });

  it('la flèche du vent est au vent du bateau (bâbord avant)', () => {
    const s = buildBoatScene(ANATOMY.ilca, colors);
    expect(s.windFrom[0]).toBeGreaterThan(0);
    expect(s.windFrom[1]).toBeLessThan(0);
    expect(s.windLabel[1]).toBeLessThan(-1);
  });
});

describe('mousquetons en 3D', () => {
  it('Hobie Cat 14 et 16 : un mousqueton dessiné au bout de chaque fil de trapèze, aucun sur les haubans', () => {
    for (const [id, wires] of [
      ['hobie14', 2],
      ['hobie16', 4],
    ] as const) {
      const s = buildBoatScene(ANATOMY[id], colors);
      const count = (eid: string) => s.elements.get(eid)!.visuals.filter((m) => m.userData.clip === true).length;
      expect(count('trapeze'), id).toBe(wires);
      expect(count('shrouds'), id).toBe(0);
      s.dispose();
    }
  });
});
