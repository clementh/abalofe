// Caméra de la vue 3D : vues prédéfinies, transitions, projection des noms flottants (logique pure, sans WebGL).
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  azimuthDelta,
  candidateOrbits,
  centre,
  clampOrbit,
  FOV,
  interpolateOrbit,
  MAX_ELEVATION,
  orbitFromEye,
  orbitPosition,
  panOrbit,
  presetOrbit,
  projectPoint,
  type BoatFrame,
  type Orbit,
} from '../../src/render/3d/camera';
import { layoutLabels3d } from '../../src/render/3d/labels3d';

// un dériveur de 4 m, mât de 6 m
const frame: BoatFrame = {
  lo: [-2.2, -0.7, -1],
  hi: [2.1, 1.2, 6],
  helmEye: [-1, -0.6, 1.1],
  helmLook: [2, 0.3, 1.2],
};
const W = 800;
const H = 600;

describe('vues prédéfinies', () => {
  it('par défaut : trois quarts arrière, du côté au vent (bâbord), au-dessus du bateau', () => {
    const o = presetOrbit('default', frame, W / H);
    const eye = orbitPosition(o);
    const c = centre(frame);
    expect(eye[0]).toBeLessThan(c[0] - 1); // derrière
    expect(eye[1]).toBeLessThan(c[1] - 1); // à bâbord, côté d'où vient le vent
    expect(eye[2]).toBeGreaterThan(c[2]); // au-dessus
    // plus derrière que sur le côté : trois quarts arrière
    expect(Math.abs(eye[0] - c[0])).toBeGreaterThan(Math.abs(eye[1] - c[1]));
  });

  it('Arrière, Avant, Travers, Dessus placent la caméra du bon côté du bateau', () => {
    const c = centre(frame);
    const stern = orbitPosition(presetOrbit('stern', frame, W / H));
    expect(stern[0]).toBeLessThan(c[0] - 3);
    expect(Math.abs(stern[1] - c[1])).toBeLessThan(0.01);
    const bow = orbitPosition(presetOrbit('bow', frame, W / H));
    expect(bow[0]).toBeGreaterThan(c[0] + 3);
    const abeam = orbitPosition(presetOrbit('abeam', frame, W / H));
    expect(abeam[1]).toBeGreaterThan(c[1] + 3); // par le travers tribord, comme le schéma de côté
    expect(Math.abs(abeam[0] - c[0])).toBeLessThan(0.01);
    const top = presetOrbit('top', frame, W / H);
    expect(top.elevation).toBe(MAX_ELEVATION);
    const topEye = orbitPosition(top);
    expect(topEye[2]).toBeGreaterThan(c[2] + 3);
  });

  it('vu de dessus, l’étrave est en haut de l’écran et tribord à droite, comme le schéma de dessus', () => {
    const o = presetOrbit('top', frame, W / H);
    const bow = projectPoint(o, [2, 0, 0.3], W, H);
    const stern = projectPoint(o, [-2, 0, 0.3], W, H);
    const stbd = projectPoint(o, [0, 0.6, 0.3], W, H);
    const port = projectPoint(o, [0, -0.6, 0.3], W, H);
    expect(bow.y).toBeLessThan(stern.y);
    expect(stbd.x).toBeGreaterThan(port.x);
  });

  it('vu de l’arrière, tribord est à droite ; vu de l’avant, à gauche', () => {
    for (const [id, sign] of [
      ['stern', 1],
      ['bow', -1],
    ] as const) {
      const o = presetOrbit(id, frame, W / H);
      const stbd = projectPoint(o, [0, 0.6, 0.5], W, H);
      const port = projectPoint(o, [0, -0.6, 0.5], W, H);
      expect(Math.sign(stbd.x - port.x), id).toBe(sign);
    }
  });

  it('place du barreur : l’œil est au poste de barre et regarde vers l’avant', () => {
    const o = presetOrbit('helm', frame, W / H);
    const eye = orbitPosition(o);
    for (const k of [0, 1, 2] as const) expect(eye[k]).toBeCloseTo(frame.helmEye[k], 9);
    expect(o.target).toEqual(frame.helmLook);
    // champ plus large, comme le regard du barreur
    expect(o.fov).toBeGreaterThan(FOV);
    // l'avant du bateau est devant la caméra, au milieu de l'écran
    const p = projectPoint(o, frame.helmLook, W, H);
    expect(p.depth).toBeGreaterThan(0);
    expect(p.x).toBeCloseTo(W / 2, 6);
  });

  it('le bateau entier tient à l’écran dans la vue par défaut, en paysage comme en portrait', () => {
    for (const [w, h] of [
      [1280, 700],
      [390, 520],
    ] as const) {
      const o = presetOrbit('default', frame, w / h);
      for (const x of [frame.lo[0], frame.hi[0]])
        for (const y of [frame.lo[1], frame.hi[1]])
          for (const z of [frame.lo[2], frame.hi[2]]) {
            const p = projectPoint(o, [x, y, z], w, h);
            expect(p.x, `${w}×${h}`).toBeGreaterThan(0);
            expect(p.x, `${w}×${h}`).toBeLessThan(w);
            expect(p.y, `${w}×${h}`).toBeGreaterThan(0);
            expect(p.y, `${w}×${h}`).toBeLessThan(h);
          }
    }
  });
});

describe('orbite', () => {
  it('orbitFromEye est la réciproque de orbitPosition', () => {
    const o: Orbit = { target: [0.5, 0.2, 1.5], azimuth: 215, elevation: 25, distance: 7 };
    const back = orbitFromEye(orbitPosition(o), o.target);
    expect(back.azimuth).toBeCloseTo(215, 9);
    expect(back.elevation).toBeCloseTo(25, 9);
    expect(back.distance).toBeCloseTo(7, 9);
  });

  it('les limites : pas sous l’eau, pas à travers le bateau, pas trop loin', () => {
    const c = clampOrbit({ target: [0, 0, 0], azimuth: -30, elevation: -40, distance: 0.01 }, 20);
    expect(c.azimuth).toBe(330);
    expect(c.elevation).toBeGreaterThan(0);
    expect(c.distance).toBeGreaterThan(0.5);
    expect(clampOrbit({ ...c, elevation: 120, distance: 500 }, 20)).toMatchObject({
      elevation: MAX_ELEVATION,
      distance: 20,
    });
  });

  it('une transition tourne par le plus court chemin et arrive exactement', () => {
    const a: Orbit = { target: [0, 0, 1], azimuth: 350, elevation: 10, distance: 5 };
    const b: Orbit = { target: [1, 0, 2], azimuth: 20, elevation: 40, distance: 10 };
    expect(azimuthDelta(350, 20)).toBe(30);
    const mid = interpolateOrbit(a, b, 0.5);
    expect(azimuthDelta(350, mid.azimuth)).toBeGreaterThan(0);
    expect(azimuthDelta(350, mid.azimuth)).toBeLessThan(30);
    expect(interpolateOrbit(a, b, 0)).toEqual(a);
    expect(interpolateOrbit(a, { ...b, fov: 70 }, 1).fov).toBeCloseTo(70, 9);
    const end = interpolateOrbit(a, b, 1);
    expect(end.azimuth).toBeCloseTo(20, 9);
    expect(end.elevation).toBeCloseTo(40, 9);
    expect(end.distance).toBeCloseTo(10, 9);
  });

  it('pour montrer un élément caché, on essaie d’abord les positions les plus proches', () => {
    const o: Orbit = { target: [0, 0, 1], azimuth: 215, elevation: 20, distance: 8 };
    const c = candidateOrbits(o);
    expect(c.length).toBeGreaterThan(20);
    // d'abord un petit pas : 30° autour du bateau, ou un peu plus haut
    expect(Math.abs(azimuthDelta(215, c[0]!.azimuth))).toBeLessThanOrEqual(30);
    expect(c[0]!.elevation - 20).toBeLessThanOrEqual(35);
    expect(c).not.toContainEqual(o);
    expect(c.some((x) => x.azimuth === 35)).toBe(true); // l'autre bord
    expect(c.some((x) => x.elevation === 80)).toBe(true); // par-dessus
  });
});

describe('projection des noms flottants', () => {
  it('concorde avec la caméra de three.js (repère du bateau : y tribord, retourné pour three.js)', () => {
    const o: Orbit = { target: [0.3, 0.1, 2], azimuth: 215, elevation: 22, distance: 9 };
    const eye = orbitPosition(o);
    const cam = new PerspectiveCamera(FOV, W / H, 0.1, 500);
    cam.up.set(0, 0, 1);
    cam.position.set(eye[0], -eye[1], eye[2]);
    cam.lookAt(o.target[0], -o.target[1], o.target[2]);
    cam.updateMatrixWorld();
    for (const p of [
      [2, 0, 0.4],
      [-2, 0.6, 0.3],
      [0.5, 0.9, 5.5],
      [0, -0.7, -0.8],
    ] as const) {
      const v = new Vector3(p[0], -p[1], p[2]).project(cam);
      const mine = projectPoint(o, p, W, H);
      expect(mine.x).toBeCloseTo(((v.x + 1) / 2) * W, 6);
      expect(mine.y).toBeCloseTo(((1 - v.y) / 2) * H, 6);
    }
  });

  it('chaque nom est posé près de son élément, sans chevauchement ; l’élément choisi passe en premier', () => {
    const o: Orbit = { target: [0, 0, 2], azimuth: 215, elevation: 20, distance: 10 };
    const items = Array.from({ length: 30 }, (_, i) => ({
      id: `e${i}`,
      anchor: [Math.cos(i) * 2, Math.sin(i) * 0.5, (i % 6) * 0.9] as const,
      w: 90,
      h: 22,
      occluded: i % 5 === 0,
    }));
    const out = layoutLabels3d(o, items, { W, H, centre: [0, 0, 2], selected: 'e29' });
    expect(out.has('e29')).toBe(true);
    const boxes = [...out.values()];
    expect(boxes.length).toBeGreaterThan(10);
    for (const a of boxes) {
      // près de son élément
      const dx = Math.max(a.x - a.ax, 0, a.ax - (a.x + a.w));
      const dy = Math.max(a.y - a.ay, 0, a.ay - (a.y + a.h));
      expect(Math.hypot(dx, dy)).toBeLessThan(150);
      for (const b of boxes)
        if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    }
    expect(out.get('e5')?.occluded).toBe(true);
    expect(out.get('e1')?.occluded).toBe(false);
  });

  it('un élément derrière la caméra n’a pas de nom', () => {
    const o: Orbit = { target: [0, 0, 1], azimuth: 180, elevation: 5, distance: 3 };
    const out = layoutLabels3d(o, [{ id: 'behind', anchor: [-10, 0, 1], w: 60, h: 20, occluded: false }], {
      W,
      H,
      centre: [0, 0, 1],
      selected: null,
    });
    expect(out.size).toBe(0);
  });
});

describe('déplacer la vue 3D (outil Main, Maj + glisser ou deux doigts)', () => {
  it('le point regardé suit le pointeur : il se déplace à l’écran du même nombre de pixels', () => {
    const o: Orbit = { target: [0, 0, 2], azimuth: 215, elevation: 20, distance: 10 };
    const moved = panOrbit(o, 60, -40, H);
    const p = projectPoint(moved, o.target, W, H);
    expect(p.x).toBeCloseTo(W / 2 + 60, 0);
    expect(p.y).toBeCloseTo(H / 2 - 40, 0);
    // la caméra garde son orientation et sa distance
    expect(moved.azimuth).toBe(o.azimuth);
    expect(moved.elevation).toBe(o.elevation);
    expect(moved.distance).toBe(o.distance);
  });

  it('le point regardé reste dans la boîte du bateau : on ne perd pas le bateau de vue', () => {
    const o: Orbit = { target: centre(frame), azimuth: 180, elevation: 20, distance: 10 };
    const far = panOrbit(o, 5000, 5000, H, frame);
    for (const k of [0, 1, 2] as const) {
      expect(far.target[k]).toBeGreaterThanOrEqual(frame.lo[k] - 1e-9);
      expect(far.target[k]).toBeLessThanOrEqual(frame.hi[k] + 1e-9);
    }
  });
});
