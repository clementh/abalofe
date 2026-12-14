// Gabarit de dériveur : coque, appendices, espars et grand-voile calculés à partir de quelques cotes.
// Le bateau est au près bâbord amures : vent venant de bâbord, bôme et voile sous le vent, à tribord (y > 0).
import {
  area,
  cubic,
  dot,
  type Geometry,
  lerp,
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

export interface DinghyDims {
  /** longueur et largeur hors tout (m), reprises de boats.json */
  L: number;
  B: number;
  /** avant tronqué (prame de l'Optimist) */
  pram: boolean;
  /** hauteur du livet au-dessus de la flottaison : avant, milieu, arrière (m) */
  sheer: readonly [number, number, number];
  /** creux de la coque sous la flottaison (m) */
  keel: number;
  /** position du mât (m, depuis le milieu de la coque, > 0 vers l'avant), hauteur de sa tête, quête (recul de la tête) */
  mastX: number;
  mastTop: number;
  rake: number;
  /** hauteur de la bôme, longueur, angle d'ouverture au près (degrés) */
  boomZ: number;
  boomLen: number;
  boomDeg: number;
  /** hauteur du point de drisse de la grand-voile */
  headZ: number;
  /** rond de chute et creux de la bordure (m), vrillage du haut de la voile vers tribord en vue de dessus (m) */
  roach: number;
  camber: number;
  twist: number;
  battens: number;
  /** dérive : position, corde, profondeur de son extrémité (z < 0) */
  board: { x: number; chord: number; tip: number };
  /** safran : profondeur de l'extrémité (z < 0) et corde */
  rudder: { tip: number; chord: number };
  /** longueurs de barre et de stick */
  tiller: number;
  stick: number;
  /** cockpit (vue de dessus) ; null : coque ouverte, sans pont */
  cockpit: { fore: number; aft: number; half: number } | null;
  /** sangles de rappel : positions latérales, et étendue de l'avant vers l'arrière */
  straps: { y: readonly number[]; fore: number; aft: number };
}

/** Repères calculés, réutilisés par les fiches de chaque bateau pour placer cordages et accastillage. */
export interface DinghyFrame {
  d: DinghyDims;
  sheerAt(x: number): number;
  bottomAt(x: number): number;
  halfBeamAt(x: number): number;
  /** x de l'axe du mât à la hauteur z */
  mastAt(z: number): number;
  /** z du pont (ou du banc de mât) au pied du mât */
  deckAtMast: number;
  /** vit-de-mulet, bout de bôme, point de la bôme à la fraction t de sa longueur */
  goose: P3;
  boomEnd: P3;
  boomAt(t: number): P3;
  /** grand-voile : coins, bords, points de la toile */
  main: Sail;
  /** extrémité avant de la barre (là où s'articule le stick) */
  tillerEnd: P3;
  /** fond du cockpit */
  floorZ: number;
}

export interface DinghyParts {
  frame: DinghyFrame;
  geo: Record<
    | 'hull'
    | 'bow'
    | 'transom'
    | 'deck'
    | 'cockpit'
    | 'centreboard-case'
    | 'centreboard'
    | 'rudder'
    | 'tiller'
    | 'tiller-extension'
    | 'hiking-straps'
    | 'mast'
    | 'boom'
    | 'mainsail'
    | 'head'
    | 'luff'
    | 'leech'
    | 'foot'
    | 'head-corner'
    | 'tack'
    | 'clew'
    | 'battens'
    | 'window'
    | 'telltales'
    | 'mast-step'
    | 'rudder-fittings',
    Geometry
  >;
}

/** Contour tribord de la coque en vue de dessus, de l'étrave au tableau, largeur maximale ramenée à B/2. */
function starboardOutline(d: DinghyDims): Point[] {
  const l = d.L / 2;
  const raw = d.pram
    ? quad([l, 0.55], [0.2 * l, 1.05], [-l, 0.92], 24)
    : cubic([l, 0], [0.55 * l, 0.95], [0, 1.08], [-l, 0.84], 28);
  const max = Math.max(...raw.map((p) => p[1]));
  return raw.map(([x, y]) => [x, (y / max) * (d.B / 2)]);
}

/** Interpolation linéaire d'une ligne de points triés par x décroissant. */
function interp(pts: readonly Point[], x: number): number {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (x <= a[0] && x >= b[0]) return a[0] === b[0] ? a[1] : lerp(a[1], b[1], (a[0] - x) / (a[0] - b[0]));
  }
  return x > (pts[0]?.[0] ?? 0) ? (pts[0]?.[1] ?? 0) : (pts[pts.length - 1]?.[1] ?? 0);
}

export function dinghy(d: DinghyDims): DinghyParts {
  const l = d.L / 2;
  const [sb, sm, ss] = d.sheer;
  // livet : parabole passant par l'avant, le milieu et l'arrière
  const sheerAt = (x: number): number => {
    const t = x / l;
    return sm + ((sb - ss) / 2) * t + ((sb + ss) / 2 - sm) * t * t;
  };
  const stb = starboardOutline(d);
  const halfBeamAt = (x: number) => interp(stb, x);
  const outline: Point[] = [...stb, ...mirror(stb).reverse()];

  // ---------- profil (vue de côté) ----------
  const sheerLine: Point[] = Array.from({ length: 21 }, (_, i) => {
    const x = l - (i / 20) * d.L;
    return [x, sheerAt(x)];
  });
  const stemFoot: Point = d.pram ? [l - 0.28, 0.02] : [l - 0.55, -d.keel * 0.85];
  const sternFoot: Point = [-l, -d.keel * 0.25];
  const stem: Point[] = d.pram ? [[l, sb], stemFoot] : quad([l, sb], [l - 0.06, -d.keel * 0.4], stemFoot, 10);
  const bottom: Point[] = quad(sternFoot, [-0.1 * l, -d.keel * 1.2], stemFoot, 16);
  const bottomAt = (x: number) => interp([...bottom].reverse(), x);
  const profile: Point[] = [...sheerLine, sternFoot, ...bottom.slice(1), ...[...stem].reverse().slice(1)];

  // ---------- mât, bôme, voile ----------
  const deckAtMast = sheerAt(d.mastX);
  const mastAt = (z: number) => d.mastX - (d.rake * (z - deckAtMast)) / (d.mastTop - deckAtMast);
  const a = (d.boomDeg * Math.PI) / 180;
  const goose: P3 = [mastAt(d.boomZ) - 0.04, 0, d.boomZ];
  const boomEnd: P3 = [goose[0] - d.boomLen * Math.cos(a), d.boomLen * Math.sin(a), d.boomZ - 0.02];
  const boomAt = (t: number) => lerp3(goose, boomEnd, t);
  const main = sail({
    tack: [mastAt(d.boomZ + 0.05) - 0.04, 0, d.boomZ + 0.05],
    head: [mastAt(d.headZ) - 0.04, 0, d.headZ],
    clew: [boomEnd[0] + 0.06 * Math.cos(a), boomEnd[1] - 0.06 * Math.sin(a), d.boomZ + 0.05],
    roach: d.roach,
    camber: d.camber,
    twist: d.twist,
  });

  // ---------- cockpit, appendices ----------
  const floorZ = Math.max(-d.keel * 0.5, 0.04);
  const cp = d.cockpit;
  const inner: Point[] = outline.map(([x, y]) => [x * 0.95, y * 0.86]);
  const cockpitTop: Point[] = cp
    ? [
        [cp.fore, -cp.half * 0.8],
        [cp.fore, cp.half * 0.8],
        [cp.fore - 0.12, cp.half],
        [cp.aft + 0.08, cp.half],
        [cp.aft, cp.half * 0.85],
        [cp.aft, -cp.half * 0.85],
        [cp.aft + 0.08, -cp.half],
        [cp.fore - 0.12, -cp.half],
      ]
    : inner;
  const cpFore = cp ? cp.fore : l - 0.3;
  const cpAft = cp ? cp.aft : -l + 0.06;
  const cockpitSide: Point[] = [
    [cpFore, sheerAt(cpFore) - 0.03],
    [cpAft, sheerAt(cpAft) - 0.03],
    [cpAft, floorZ],
    [cpFore, floorZ],
  ];
  const bx = d.board.x;
  const bc = d.board.chord;
  const rudX = -l - 0.03;
  const rudTop = ss + 0.1;
  const tillerEnd: P3 = [rudX + d.tiller, 0, ss + 0.16];
  const stickEnd: P3 = [tillerEnd[0] + d.stick * 0.5, -d.stick * 0.8, tillerEnd[2] + d.stick * 0.3];

  // ---------- volumes 3D ----------
  // fond de la coque : la courbe du fond, puis l'étrave jusqu'au livet
  const keelZ = (x: number) => (x >= stemFoot[0] ? interp(stem, x) : bottomAt(x));
  const stations = [
    ...Array.from({ length: 29 }, (_, i) => -l + (i / 28) * d.L),
    stemFoot[0],
    ...(cp ? [cp.fore, cp.aft] : []),
  ]
    .filter((x, i, a) => a.indexOf(x) === i)
    .sort((p, q) => p - q);
  const sectionAt = (x: number) =>
    hullSection(x, -halfBeamAt(x), halfBeamAt(x), sheerAt(x), Math.min(keelZ(x), sheerAt(x) - 0.01), d.pram ? 6 : 3);
  const hullShell = loft(stations.map(sectionAt));
  const sternRing = sectionAt(-l);
  // pont : bandes de part et d'autre du cockpit, pleine largeur ailleurs
  const inCockpit = (x: number) => x <= cpFore + 1e-6 && x >= cpAft - 1e-6;
  const deckHalf = (x: number) => (cp ? Math.min(cp.half, halfBeamAt(x) * 0.9) : halfBeamAt(x) * 0.86);
  const deckRows = stations.map((x): Vec3[] => {
    const hb = halfBeamAt(x);
    const c = deckHalf(x);
    const z = sheerAt(x) + 0.004;
    return [
      [x, -hb, z],
      [x, -c, z],
      [x, c, z],
      [x, hb, z],
    ];
  });
  const deckSolid = (() => {
    const vertices = deckRows.flat();
    const faces: (readonly [number, number, number])[] = [];
    for (let i = 0; i + 1 < deckRows.length; i++) {
      const full = !inCockpit(stations[i]!) || !inCockpit(stations[i + 1]!);
      for (let k = 0; k < 3; k++) {
        if (k === 1 && !full) continue;
        const a = i * 4 + k;
        const b = (i + 1) * 4 + k;
        faces.push([a, b, b + 1], [a, b + 1, a + 1]);
      }
    }
    return { kind: 'mesh' as const, vertices, faces, flat: true };
  })();

  // ---------- éléments ----------
  const bowTop: Point[] = d.pram
    ? [
        [l, -halfBeamAt(l)],
        [l, halfBeamAt(l)],
      ]
    : [...mirror(stb.filter((p) => p[0] > l - 0.35)).reverse(), ...stb.filter((p) => p[0] > l - 0.35)];
  const sternHalf = halfBeamAt(-l);
  const boardProfile: Point[] = [
    [bx + bc / 2, bottomAt(bx) + 0.02],
    [bx + bc / 2 - 0.02, d.board.tip + 0.06],
    [bx + bc / 2 - 0.08, d.board.tip],
    [bx - bc / 2, d.board.tip + 0.02],
    [bx - bc / 2, bottomAt(bx) + 0.02],
  ];
  const rudderProfile: Point[] = [
    [rudX + 0.01, rudTop],
    [rudX - 0.11, rudTop],
    [rudX - 0.11, 0.02],
    [rudX - d.rudder.chord, -0.02],
    [rudX - d.rudder.chord * 0.85, d.rudder.tip],
    [rudX - 0.04, d.rudder.tip + 0.06],
    [rudX + 0.01, -0.02],
  ];

  const geo: DinghyParts['geo'] = {
    hull: views(
      { shapes: [area(outline)] },
      { shapes: [area(profile)] },
      model([hullShell], [0.1 * l, -halfBeamAt(0.1 * l) - 0.01, sheerAt(0.1 * l) * 0.45]),
    ),
    bow: views(
      { shapes: [line(bowTop)] },
      { shapes: [line(stem)], anchor: d.pram ? [l - 0.14, sb * 0.55] : [l - 0.1, sb * 0.4] },
      d.pram
        ? model([
            patch([
              [l + 0.005, -halfBeamAt(l), sb],
              [l + 0.005, halfBeamAt(l), sb],
              [stemFoot[0] + 0.005, halfBeamAt(stemFoot[0]) * 0.97, stemFoot[1]],
              [stemFoot[0] + 0.005, -halfBeamAt(stemFoot[0]) * 0.97, stemFoot[1]],
            ]),
          ])
        : model(
            [
              tube(
                stem.map(([x, z]): Vec3 => [x + 0.01, 0, z]),
                0.022,
              ),
              ...[1, -1].map((side) =>
                tube(
                  stb.filter((p) => p[0] > l - 0.35).map(([x, y]): Vec3 => [x, side * y, sheerAt(x) + 0.01]),
                  0.018,
                ),
              ),
            ],
            [l + 0.01, 0, sb],
          ),
    ),
    transom: views(
      {
        shapes: [
          line([
            [-l, -sternHalf],
            [-l, sternHalf],
          ]),
        ],
      },
      { shapes: [line([sternFoot, [-l, ss]])] },
      model([patch(sternRing.map(([, y, z]): Vec3 => [-l - 0.004, y, z]))]),
    ),
    deck: views(
      { shapes: [area(outline, [cockpitTop])], anchor: [cpFore + (l - cpFore) * 0.45, 0] },
      {
        shapes: [area([...sheerLine, ...[...sheerLine].reverse().map(([x, z]): Point => [x, z - 0.045])])],
      },
      model([deckSolid], [cpFore + (l - cpFore) * 0.45, 0, sheerAt(cpFore + (l - cpFore) * 0.45)]),
    ),
    cockpit: views(
      { shapes: [area(cockpitTop)] },
      { shapes: [area(cockpitSide)], hidden: true },
      model(
        [prism(cockpitTop, ([x, y], t) => [x, y, lerp(floorZ, sheerAt(x) - 0.03, t)], 'bottom')],
        [(cpFore + cpAft) / 2, 0, floorZ],
      ),
    ),
    'centreboard-case': views(
      { shapes: [area(rect(bx - bc / 2 - 0.03, bx + bc / 2 + 0.03, -0.04, 0.04))] },
      {
        shapes: [area(rect(bx - bc / 2 - 0.03, bx + bc / 2 + 0.03, bottomAt(bx), Math.max(floorZ + 0.18, 0.2)))],
        hidden: true,
      },
      model([box(bx - bc / 2 - 0.03, bx + bc / 2 + 0.03, -0.04, 0.04, bottomAt(bx), Math.max(floorZ + 0.18, 0.2))]),
    ),
    centreboard: views(
      { shapes: [area(rect(bx - bc / 2, bx + bc / 2, -0.012, 0.012))], hidden: true },
      { shapes: [area(boardProfile)] },
      model([extrudeY(boardProfile, -0.012, 0.012)]),
    ),
    rudder: views(
      {
        shapes: [
          area([
            [rudX + 0.02, -0.025],
            [rudX - d.rudder.chord, -0.012],
            [rudX - d.rudder.chord, 0.012],
            [rudX + 0.02, 0.025],
          ]),
        ],
      },
      { shapes: [area(rudderProfile)] },
      model([extrudeY(rudderProfile, -0.015, 0.015)]),
    ),
    tiller: line3([[rudX - 0.05, 0, rudTop - 0.02], tillerEnd]),
    'tiller-extension': line3([tillerEnd, stickEnd]),
    'hiking-straps': merge(
      ...d.straps.y.map((y) =>
        line3(
          [
            [d.straps.fore, y, floorZ + 0.03],
            [d.straps.aft, y, floorZ + 0.03],
          ],
          { hiddenSide: true },
        ),
      ),
    ),
    mast: views(
      { shapes: [dot([d.mastX, 0], 0.045)] },
      {
        shapes: [
          area([
            [d.mastX + 0.03, deckAtMast],
            [d.mastX - d.rake + 0.02, d.mastTop],
            [d.mastX - d.rake - 0.03, d.mastTop],
            [d.mastX - 0.04, deckAtMast],
          ]),
        ],
        anchor: [mastAt((deckAtMast + d.mastTop) * 0.62), (deckAtMast + d.mastTop) * 0.62],
      },
      model(
        [
          tube(
            [
              [d.mastX, 0, deckAtMast],
              [d.mastX - d.rake, 0, d.mastTop],
            ],
            0.034,
          ),
        ],
        [mastAt((deckAtMast + d.mastTop) * 0.62), 0, (deckAtMast + d.mastTop) * 0.62],
      ),
    ),
    boom: line3([goose, boomEnd]),
    ...mainsailParts(main, { battens: d.battens, shortBatten: 0.25 + 0.08 * d.L }),
    'mast-step': views(
      { shapes: [dot([d.mastX, 0], 0.08)], hidden: true },
      {
        shapes: [area(rect(d.mastX - 0.08, d.mastX + 0.07, bottomAt(d.mastX), bottomAt(d.mastX) + 0.07))],
        hidden: true,
      },
      model([box(d.mastX - 0.08, d.mastX + 0.07, -0.07, 0.07, bottomAt(d.mastX), bottomAt(d.mastX) + 0.07)]),
    ),
    'rudder-fittings': views(
      {
        shapes: [dot([-l - 0.005, 0], 0.03)],
      },
      {
        shapes: [dot([-l - 0.01, ss - 0.06], 0.028), dot([-l - 0.01, Math.max(0.03, ss * 0.3)], 0.028)],
      },
      model([ball([-l - 0.01, 0, ss - 0.06], 0.028), ball([-l - 0.01, 0, Math.max(0.03, ss * 0.3)], 0.028)]),
    ),
  };

  return {
    frame: {
      d,
      sheerAt,
      bottomAt,
      halfBeamAt,
      mastAt,
      deckAtMast,
      goose,
      boomEnd,
      boomAt,
      main,
      tillerEnd,
      floorZ,
    },
    geo,
  };
}

/** Cordage le long de l'avant du mât, entre deux hauteurs (drisse, étarqueur…). */
export function alongMast(f: DinghyFrame | { mastAt(z: number): number }, z0: number, z1: number, off = 0.05): P3[] {
  return [
    [f.mastAt(z0) + off, 0, z0],
    [f.mastAt(z1) + off, 0, z1],
  ];
}
