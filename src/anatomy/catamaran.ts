// Gabarit de catamaran de plage (Hobie Cat 14 et 16) : deux coques asymétriques sans dérive, traverses,
// trampoline, mât rotatif sur la traverse avant, deux safrans reliés par une barre de liaison.
// Au près bâbord amures : vent de bâbord, bôme et voiles à tribord (y > 0), barreur au vent (y < 0).
import {
  area,
  clip3,
  cubic,
  dot,
  type Geometry,
  lerp3,
  line,
  line3,
  merge,
  mirror,
  type P3,
  quad,
  rect,
  views,
} from './geometry';
import { mainsailParts, sail, type Sail } from './sail';
import { ball, box, extrudeY, hullSection, loft, model, patch, prism, tube } from './solids';
import type { P3 as Vec3, Point } from './types';

export interface CatDims {
  L: number;
  B: number;
  /** demi-largeur maximale d'une coque */
  hullHalf: number;
  /** hauteur du pont des coques : étrave, milieu, tableau (m au-dessus de la flottaison) */
  deck: readonly [number, number, number];
  /** creux des coques sous la flottaison au milieu (m) */
  keel: number;
  /** traverses avant et arrière (x) et leur hauteur */
  frontBeam: number;
  rearBeam: number;
  beamZ: number;
  mastTop: number;
  rake: number;
  /** hauteur des capelages (haubans, étai, trapèzes) */
  hounds: number;
  boomZ: number;
  boomLen: number;
  boomDeg: number;
  headZ: number;
  roach: number;
  camber: number;
  twist: number;
  battens: number;
  rudder: { tip: number; chord: number };
  stick: number;
  /** point de jonction des pattes d'oie et de l'étai */
  bridle: { x: number; z: number };
  /** nombre de trapèzes de chaque bord */
  trapezes: number;
}

export interface CatFrame {
  d: CatDims;
  /** y de l'étrave (et de l'axe) de la coque tribord */
  hullY: number;
  deckAt(x: number): number;
  mastAt(z: number): number;
  mastFoot: P3;
  goose: P3;
  boomEnd: P3;
  boomAt(t: number): P3;
  hounds: P3;
  bridleApex: P3;
  main: Sail;
  /** chariot d'écoute sur la traverse arrière */
  car: P3;
  tillerBar: { y: number; x: number; z: number };
}

export interface CatParts {
  frame: CatFrame;
  geo: Record<
    | 'hull'
    | 'bow'
    | 'transom'
    | 'deck'
    | 'trampoline'
    | 'beams'
    | 'rudder'
    | 'tiller'
    | 'tiller-crossbar'
    | 'tiller-extension'
    | 'mast'
    | 'boom'
    | 'forestay'
    | 'bridle'
    | 'shrouds'
    | 'trapeze'
    | 'mainsheet'
    | 'outhaul'
    | 'main-halyard'
    | 'cunningham'
    | 'mainsail'
    | 'head'
    | 'luff'
    | 'leech'
    | 'foot'
    | 'head-corner'
    | 'tack'
    | 'clew'
    | 'battens'
    | 'telltales'
    | 'mast-step'
    | 'rudder-fittings'
    | 'traveller-car',
    Geometry
  >;
}

/** Profil de largeur d'une coque, de l'étrave (x = L/2) au tableau, maximum ramené à 1. */
function widthProfile(L: number): Point[] {
  const l = L / 2;
  const raw = cubic([l, 0], [0.45 * l, 0.95], [-0.25 * l, 1.05], [-l, 0.62], 28);
  const max = Math.max(...raw.map((p) => p[1]));
  return raw.map(([x, w]) => [x, w / max]);
}

export function catamaran(d: CatDims): CatParts {
  const l = d.L / 2;
  const hh = d.hullHalf;
  // coque asymétrique : bord extérieur bombé, bord intérieur presque droit
  const yi = d.B / 2 - 1.7 * hh;
  const w = widthProfile(d.L);
  const outer = w.map(([x, k]): Point => [x, yi + 1.7 * hh * k]);
  const innerEdge = w.map(([x, k]): Point => [x, yi - 0.3 * hh * k]);
  const stbHull: Point[] = [...outer, ...[...innerEdge].reverse().slice(1)];
  const portHull = mirror(stbHull);
  const hullCentre = (x: number) => {
    const k = interpW(w, x);
    return yi + 0.7 * hh * k;
  };
  const sternY = hullCentre(-l);

  const [db, dm, ds] = d.deck;
  const deckAt = (x: number) => {
    const t = x / l;
    return dm + ((db - ds) / 2) * t + ((db + ds) / 2 - dm) * t * t;
  };
  const deckLine: Point[] = Array.from({ length: 21 }, (_, i) => {
    const x = l - (i / 20) * d.L;
    return [x, deckAt(x)];
  });
  const stemFoot: Point = [l - 0.3, 0.12];
  const sternFoot: Point = [-l, -0.04];
  const stem = quad([l, db], [l - 0.02, 0.3], stemFoot, 8);
  const bottom = quad(sternFoot, [-0.05 * l, -d.keel * 2], stemFoot, 18);
  const profile: Point[] = [...deckLine, sternFoot, ...bottom.slice(1), ...[...stem].reverse().slice(1)];

  // ---------- plateforme ----------
  const fb = d.frontBeam;
  const rb = d.rearBeam;
  const beamHalf = hullCentre(fb);
  const tramp: Point[] = [
    [fb - 0.06, -(yi - 0.02)],
    [fb - 0.06, yi - 0.02],
    [rb + 0.06, yi - 0.02],
    [rb + 0.06, -(yi - 0.02)],
  ];

  // ---------- mât, bôme, voile ----------
  const mastFoot: P3 = [fb, 0, d.beamZ + 0.06];
  const mastAt = (z: number) => fb - (d.rake * (z - mastFoot[2])) / (d.mastTop - mastFoot[2]);
  const a = (d.boomDeg * Math.PI) / 180;
  const goose: P3 = [mastAt(d.boomZ) - 0.08, 0, d.boomZ];
  const boomEnd: P3 = [goose[0] - d.boomLen * Math.cos(a), d.boomLen * Math.sin(a), d.boomZ - 0.02];
  const boomAt = (t: number) => lerp3(goose, boomEnd, t);
  const main = sail({
    tack: [mastAt(d.boomZ + 0.05) - 0.08, 0, d.boomZ + 0.05],
    head: [mastAt(d.headZ) - 0.06, 0, d.headZ],
    clew: [boomEnd[0] + 0.06, boomEnd[1] - 0.01, d.boomZ + 0.05],
    roach: d.roach,
    camber: d.camber,
    twist: d.twist,
  });
  const hounds: P3 = [mastAt(d.hounds) + 0.03, 0, d.hounds];
  const bridleApex: P3 = [d.bridle.x, 0, d.bridle.z];
  const bowY = yi;
  const bowFitting = (s: number): P3 => [l - 0.1, s * bowY, db - 0.02];
  const chainplate = (s: number): P3 => [fb - 0.12, s * (d.B / 2 - 0.02), deckAt(fb - 0.12) - 0.04];
  const car: P3 = [rb, 0.12, d.beamZ + 0.05];

  // mât profilé : section en goutte d'eau tournée vers la bôme
  const rot = (d.boomDeg + 22) * (Math.PI / 180);
  const mastSection: Point[] = Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    // goutte : nez arrondi vers l'avant, bord de fuite vers l'arrière
    const cx = Math.cos(t) >= 0 ? 0.045 * Math.cos(t) : 0.11 * Math.cos(t);
    const cy = 0.042 * Math.sin(t);
    return [fb + cx * Math.cos(rot) + cy * Math.sin(rot), -cx * Math.sin(rot) + cy * Math.cos(rot)];
  });

  // ---------- safrans, barres ----------
  const rudX = -l - 0.04;
  const rudTop = ds + 0.08;
  const armEnd = (s: number): P3 => [-l + 0.42, s * (sternY - 0.32), ds + 0.1];
  const barX = -l + 0.42;
  const barZ = ds + 0.1;
  const stickEnd: P3 = [barX + d.stick * 0.62, -d.stick * 0.72, barZ + d.stick * 0.3];

  const halyardZ0 = d.beamZ + 0.6;
  const trapEnds = (s: number) =>
    Array.from({ length: d.trapezes }, (_, i): P3 => [fb - 0.45 - i * 0.18, s * (d.B / 2 - 0.12), d.beamZ + 0.85]);

  // ---------- volumes 3D ----------
  const keelZ = (x: number) => (x >= stemFoot[0] ? interp(stem, x) : interp([...bottom].reverse(), x));
  const stations = [...Array.from({ length: 33 }, (_, i) => -l + (i / 32) * d.L), stemFoot[0]]
    .filter((x, i, a) => a.indexOf(x) === i)
    .sort((p, q) => p - q);
  /** section de la coque tribord (side = 1) ou bâbord (side = -1), du bord intérieur au bord extérieur */
  const hullRing = (x: number, side: number): Vec3[] => {
    const k = interpW(w, x);
    const yin = yi - 0.3 * hh * k;
    const yout = yi + 1.7 * hh * k;
    return hullSection(x, yin, yout, deckAt(x), Math.min(keelZ(x), deckAt(x) - 0.01), 2.6).map(([px, py, pz]): Vec3 => [
      px,
      side * py,
      pz,
    ]);
  };
  const hullShell = (side: number) => loft(stations.map((x) => hullRing(x, side)));
  const deckStrip = (side: number) =>
    loft(
      stations
        .filter((x) => x < l - 0.12)
        .map((x): Vec3[] => {
          const k = interpW(w, x);
          const z = deckAt(x) + 0.004;
          return [
            [x, side * (yi - 0.3 * hh * k * 0.6), z],
            [x, side * (yi + 1.7 * hh * k * 0.85), z],
          ];
        }),
      { flat: true },
    );
  const rudderProfile: Point[] = [
    [-l - 0.03, ds + 0.08],
    [-l - 0.18, ds + 0.08],
    [-l - 0.2, 0.05],
    [-l - 0.04 - d.rudder.chord * 1.1, -0.05],
    [-l - 0.04 - d.rudder.chord * 1.05, d.rudder.tip],
    [-l - 0.04 - d.rudder.chord * 0.55, d.rudder.tip + 0.03],
    [-l - 0.06, 0.0],
  ];

  const geo: CatParts['geo'] = {
    hull: views(
      { shapes: [area(stbHull), area(portHull)] },
      { shapes: [area(profile)] },
      model([hullShell(1), hullShell(-1)], [0, -(yi + 1.7 * hh) - 0.01, deckAt(0) * 0.45]),
    ),
    bow: views(
      {
        shapes: [stbHull, portHull].map((h) => line(h.filter((p) => p[0] > l - 0.3))),
      },
      { shapes: [line(stem)] },
      model(
        [1, -1].map((side) =>
          tube(
            stem.map(([x, z]): Vec3 => [x + 0.01, side * yi, z]),
            0.022,
          ),
        ),
        [l + 0.01, -yi, db],
      ),
    ),
    transom: views(
      {
        shapes: [1, -1].map((s) =>
          line([
            [-l, s * (yi - 0.3 * hh * 0.62)],
            [-l, s * (yi + 1.7 * hh * 0.62)],
          ]),
        ),
      },
      { shapes: [line([sternFoot, [-l, ds]])] },
      model([1, -1].map((side) => patch(hullRing(-l, side).map(([, y, z]): Vec3 => [-l - 0.004, y, z])))),
    ),
    deck: views(
      {
        shapes: [1, -1].map((s) =>
          area(
            w
              .filter(([x]) => x < l - 0.12)
              .map(([x, k]): Point => [x, s * (yi + 1.7 * hh * k * 0.85)])
              .concat(
                [...w]
                  .reverse()
                  .filter(([x]) => x < l - 0.12)
                  .map(([x, k]): Point => [x, s * (yi - 0.3 * hh * k * 0.6)]),
              ),
          ),
        ),
      },
      {
        shapes: [area([...deckLine, ...[...deckLine].reverse().map(([x, z]): Point => [x, z - 0.045])])],
      },
      model([deckStrip(1), deckStrip(-1)], [l * 0.45, -yi, deckAt(l * 0.45)]),
    ),
    trampoline: views(
      { shapes: [area(tramp)] },
      { shapes: [area(rect(rb + 0.06, fb - 0.06, d.beamZ - 0.015, d.beamZ + 0.015))], hidden: true },
      model([patch(tramp.map(([x, y]): Vec3 => [x, y, d.beamZ]))]),
    ),
    beams: views(
      {
        shapes: [fb, rb].map((x) => area(rect(x - 0.05, x + 0.05, -beamHalf - 0.08, beamHalf + 0.08))),
      },
      {
        shapes: [fb, rb].map((x) => area(rect(x - 0.05, x + 0.05, d.beamZ - 0.05, d.beamZ + 0.05))),
      },
      model(
        [fb, rb].map((x) =>
          tube(
            [
              [x, -beamHalf - 0.08, d.beamZ],
              [x, beamHalf + 0.08, d.beamZ],
            ],
            0.05,
          ),
        ),
      ),
    ),
    rudder: merge(
      ...[1, -1].map((s) =>
        views(
          {
            shapes: [
              area([
                [rudX + 0.02, s * sternY - 0.025],
                [rudX - d.rudder.chord, s * sternY - 0.012],
                [rudX - d.rudder.chord, s * sternY + 0.012],
                [rudX + 0.02, s * sternY + 0.025],
              ]),
            ],
          },
          { shapes: [area(rudderProfile)] },
          model([extrudeY(rudderProfile, s * sternY - 0.015, s * sternY + 0.015)]),
        ),
      ),
    ),
    tiller: merge(...[1, -1].map((s) => line3([[rudX - 0.06, s * sternY, rudTop - 0.02], armEnd(s)]))),
    'tiller-crossbar': line3([armEnd(-1), armEnd(1)], { hiddenSide: false }),
    'tiller-extension': line3([[barX, 0, barZ], stickEnd]),
    mast: views(
      { shapes: [area(mastSection)] },
      {
        shapes: [
          area([
            [fb + 0.05, mastFoot[2]],
            [fb - d.rake + 0.03, d.mastTop],
            [fb - d.rake - 0.05, d.mastTop],
            [fb - 0.09, mastFoot[2]],
          ]),
        ],
        anchor: [mastAt(d.mastTop * 0.6), d.mastTop * 0.6],
      },
      model(
        [prism(mastSection, ([x, y], t) => [x - d.rake * t, y, mastFoot[2] + (d.mastTop - mastFoot[2]) * t])],
        [mastAt(d.mastTop * 0.6), 0, d.mastTop * 0.6],
      ),
    ),
    boom: line3([goose, boomEnd]),
    forestay: line3([bridleApex, hounds], { hiddenTop: true }),
    bridle: merge(...[1, -1].map((s) => line3([bowFitting(s), bridleApex]))),
    shrouds: merge(...[1, -1].map((s) => line3([chainplate(s), hounds]))),
    // chaque fil se termine par un mousqueton, qu'on accroche au crochet du harnais (un hauban, lui, finit sur une
    // cadène) : il pend dans le prolongement du fil
    trapeze: merge(
      ...[1, -1].flatMap((s) =>
        trapEnds(s).flatMap((e) => {
          const top: P3 = [hounds[0], 0, hounds[2] - 0.05];
          return [line3([top, e]), clip3(e, [e[0] - top[0], e[1] - top[1], e[2] - top[2]])];
        }),
      ),
    ),
    mainsheet: line3([
      boomAt(0.97),
      [car[0], car[1], car[2] + 0.08],
      boomAt(0.9),
      [car[0] + 0.02, car[1] - 0.04, car[2] + 0.1],
      [rb + 0.55, -0.55, d.beamZ + 0.25],
    ]),
    outhaul: line3(
      [
        [main.spec.clew[0] + 0.02, main.spec.clew[1], d.boomZ - 0.05],
        [goose[0] - 0.25, 0, d.boomZ - 0.05],
      ],
      { hiddenTop: true },
    ),
    'main-halyard': line3(
      [
        [mastAt(d.headZ) + 0.07, 0, d.headZ + 0.03],
        [mastAt(halyardZ0) + 0.07, 0, halyardZ0],
      ],
      { hiddenTop: true },
    ),
    cunningham: line3(
      [
        [mastAt(d.boomZ + 0.3) - 0.07, 0, d.boomZ + 0.3],
        [mastAt(d.boomZ - 0.1) + 0.06, 0.02, d.boomZ - 0.1],
        [fb + 0.08, 0.04, d.beamZ + 0.12],
      ],
      { hiddenTop: true },
    ),
    ...mainsailParts(main, { battens: d.battens, fullBattens: true }),
    'mast-step': views(
      { shapes: [dot([fb, 0], 0.07)], hidden: true },
      { shapes: [dot([fb, d.beamZ + 0.04], 0.05)] },
      model([ball([fb, 0, d.beamZ + 0.04], 0.06)]),
    ),
    'rudder-fittings': merge(
      ...[1, -1].map((s) =>
        views(
          { shapes: [dot([-l - 0.01, s * sternY], 0.035)] },
          { shapes: [dot([-l - 0.01, ds - 0.04], 0.03), dot([-l - 0.01, 0.06], 0.03)] },
          model([ball([-l - 0.01, s * sternY, ds - 0.04], 0.03), ball([-l - 0.01, s * sternY, 0.06], 0.03)]),
        ),
      ),
    ),
    'traveller-car': views(
      {
        shapes: [
          line([
            [rb, -beamHalf + 0.15],
            [rb, beamHalf - 0.15],
          ]),
          area(rect(rb - 0.05, rb + 0.05, car[1] - 0.07, car[1] + 0.07)),
        ],
      },
      { shapes: [area(rect(rb - 0.07, rb + 0.07, d.beamZ + 0.04, d.beamZ + 0.1))] },
      model([
        tube(
          [
            [rb, -beamHalf + 0.15, d.beamZ + 0.06],
            [rb, beamHalf - 0.15, d.beamZ + 0.06],
          ],
          0.015,
        ),
        box(rb - 0.05, rb + 0.05, car[1] - 0.07, car[1] + 0.07, d.beamZ + 0.04, d.beamZ + 0.1),
      ]),
    ),
  };

  return {
    frame: {
      d,
      hullY: bowY,
      deckAt,
      mastAt,
      mastFoot,
      goose,
      boomEnd,
      boomAt,
      hounds,
      bridleApex,
      main,
      car,
      tillerBar: { x: barX, y: sternY - 0.32, z: barZ },
    },
    geo,
  };
}

function interpW(w: readonly Point[], x: number): number {
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1]!;
    const b = w[i]!;
    if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * ((a[0] - x) / (a[0] - b[0] || 1));
  }
  return w[w.length - 1]?.[1] ?? 0;
}

/** Interpolation linéaire d'une ligne de points (x, z) triés par x décroissant. */
function interp(pts: readonly Point[], x: number): number {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (x <= a[0] && x >= b[0]) return a[0] === b[0] ? a[1] : a[1] + (b[1] - a[1]) * ((a[0] - x) / (a[0] - b[0]));
  }
  return x > (pts[0]?.[0] ?? 0) ? (pts[0]?.[1] ?? 0) : (pts[pts.length - 1]?.[1] ?? 0);
}
