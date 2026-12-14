// RS Feva : dériveur double, mât haubané (étai, haubans, cadènes et ridoirs), foc, gennaker sur bout-dehors
// rétractable rangé dans sa chaussette au près, cunningham.
import { BOATS } from '../../boats/boats';
import type { BoatSource } from '../anatomy';
import { dinghy } from '../dinghy';
import { area, area3, dots3, lerp3, line3, merge, type P3, rect, views } from '../geometry';
import { sail } from '../sail';
import { box, model, prism, tube } from '../solids';
import type { Point } from '../types';

export function feva(): BoatSource {
  const { L, B } = BOATS.feva;
  const l = L / 2;
  const { frame: f, geo } = dinghy({
    L,
    B,
    pram: false,
    sheer: [0.5, 0.42, 0.38],
    keel: 0.13,
    mastX: 0.6,
    mastTop: 5.2,
    rake: 0.15,
    boomZ: 1.12,
    boomLen: 2.25,
    boomDeg: 10,
    headZ: 5.05,
    roach: 0.16,
    camber: 0.1,
    twist: 0.3,
    battens: 3,
    board: { x: 0.08, chord: 0.3, tip: -0.95 },
    rudder: { tip: -0.8, chord: 0.24 },
    tiller: 0.95,
    stick: 1.0,
    cockpit: { fore: 0.35, aft: -1.62, half: 0.5 },
    straps: { y: [-0.3, 0.3], fore: 0.15, aft: -1.3 },
  });
  const sheer = f.sheerAt;
  const hb = f.halfBeamAt;
  const floor = f.floorZ;
  const mx = f.d.mastX;

  // gréement dormant
  const hounds: P3 = [f.mastAt(3.9) + 0.03, 0, 3.9];
  const stemHead: P3 = [l - 0.06, 0, sheer(l - 0.06) + 0.02];
  const cpX = mx - 0.32;
  const chainplate = (s: number): P3 => [cpX, s * (hb(cpX) - 0.05), sheer(cpX) + 0.01];

  // foc : amuré juste en arrière de l'étai, écoute sous le vent vers le taquet à l'intérieur des haubans
  const jibTack: P3 = [l - 0.16, 0, sheer(l - 0.16) + 0.06];
  const jibHead: P3 = lerp3(stemHead, hounds, 0.93);
  const jib = sail({
    tack: jibTack,
    head: [jibHead[0] - 0.04, 0, jibHead[2]],
    clew: [0.02, 0.4, 0.82],
    roach: 0,
    camber: 0.08,
    twist: 0.08,
  });
  const jibCleat = (s: number): P3 => [cpX + 0.12, s * (hb(cpX) - 0.2), sheer(cpX) + 0.03];
  const crew: P3 = [-0.25, -0.45, 0.75];

  // grand-voile : écoute centrale, patte d'oie sur le tableau
  const centreBlock: P3 = [-0.3, 0, floor + 0.12];
  const bridleBlock: P3 = [-l + 0.12, 0, sheer(-l + 0.12) + 0.14];
  const helm: P3 = [-0.75, -0.42, 0.72];
  const vangFoot: P3 = [f.mastAt(0.62) - 0.03, 0, 0.62];
  const vangTop = f.boomAt(0.28);
  const cunCleat: P3 = [f.mastAt(0.85) - 0.02, 0.05, 0.85];

  // gennaker : rangé dans la chaussette au près, bout-dehors rentré
  const chuteMouth: Point = [l - 0.62, 0];
  const genHalyardBlock: P3 = [f.mastAt(4.45) + 0.04, 0, 4.45];
  const sheetBlock = (s: number): P3 => [cpX - 0.05, s * (hb(cpX) - 0.1), sheer(cpX) + 0.04];
  const genSheet = (s: number): P3[] => [
    [chuteMouth[0], 0, sheer(chuteMouth[0]) + 0.02],
    [l - 0.3, s * 0.22, sheer(l - 0.3) + 0.03],
    [cpX + 0.3, s * (hb(cpX + 0.3) - 0.06), sheer(cpX + 0.3) + 0.03],
    sheetBlock(s),
    [-0.1, s * 0.4, 0.5],
  ];
  const sock: Point[] = [
    [chuteMouth[0] + 0.1, 0.03],
    [chuteMouth[0] + 0.05, sheer(chuteMouth[0]) - 0.03],
    [chuteMouth[0] - 0.12, sheer(chuteMouth[0]) - 0.03],
    [mx + 0.08, 0.08],
  ];
  const sockTop: Point[] = rect(mx + 0.08, chuteMouth[0] + 0.1, -0.09, 0.09);
  // en 3D, la chaussette est un tube de l'ouverture (sur le pont avant) jusqu'au fond de la coque, vers le mât
  const sockLine: P3[] = [
    [chuteMouth[0] + 0.02, 0, sheer(chuteMouth[0]) - 0.02],
    [chuteMouth[0] - 0.1, 0, sheer(chuteMouth[0]) * 0.55],
    [mx + 0.14, 0, 0.12],
  ];

  // réserves : caissons sous le pont avant et sur les côtés du cockpit
  const bowBox = Array.from({ length: 10 }, (_, i): Point => {
    const x = 0.45 + (i / 9) * (l - 0.7);
    return [x, hb(x) * 0.78];
  });

  return {
    items: [
      { id: 'hull', geo: geo.hull },
      { id: 'bow', geo: geo.bow },
      { id: 'transom', geo: geo.transom },
      { id: 'deck', geo: geo.deck },
      { id: 'cockpit', geo: geo.cockpit, specific: 'Cockpit large, pour le barreur et l’équipier.' },
      { id: 'centreboard-case', geo: geo['centreboard-case'] },
      {
        id: 'centreboard',
        geo: geo.centreboard,
        specific: 'Dérive sabre : elle se lève et se baisse verticalement dans son puits.',
      },
      { id: 'rudder', geo: geo.rudder },
      { id: 'tiller', geo: geo.tiller },
      { id: 'tiller-extension', geo: geo['tiller-extension'] },
      {
        id: 'hiking-straps',
        geo: geo['hiking-straps'],
        specific: 'Deux sangles, une pour le barreur et une pour l’équipier.',
      },
      {
        id: 'buoyancy',
        geo: views(
          { shapes: [area([...bowBox, ...bowBox.map(([x, y]): Point => [x, -y]).reverse()])], hidden: true },
          {
            shapes: [
              area([
                [0.45, 0.06],
                [l - 0.35, 0.1],
                [l - 0.35, sheer(l - 0.35) - 0.05],
                [0.45, sheer(0.45) - 0.05],
              ]),
            ],
            hidden: true,
          },
          model([
            prism([...bowBox, ...bowBox.map(([x, y]): Point => [x, -y]).reverse()], ([x, y], t) => [
              x,
              y,
              t ? sheer(x) - 0.05 : 0.06 + (0.04 * (x - 0.45)) / (l - 0.8),
            ]),
          ]),
        ),
        specific: 'Caissons étanches intégrés à la coque.',
      },
      {
        id: 'mast',
        geo: geo.mast,
        specific: 'Mât en deux parties, tenu par l’étai et deux haubans.',
        setting: {
          type: 'static',
          text: 'Quête et cintre réglés à terre, par la longueur des haubans (trou choisi sur les ridoirs).',
        },
      },
      { id: 'boom', geo: geo.boom },
      {
        id: 'bowsprit',
        geo: line3(
          [
            [l + 0.05, 0, sheer(l) - 0.07],
            [l - 1.05, 0, sheer(l - 1.05) - 0.12],
          ],
          { hiddenTop: true, hiddenSide: true },
        ),
        specific: 'Rétractable : rentré dans la coque au près, il sort tout seul quand on hisse le gennaker.',
      },
      { id: 'forestay', geo: line3([stemHead, hounds], { hiddenTop: true }) },
      {
        id: 'shrouds',
        geo: merge(line3([chainplate(1), hounds]), line3([chainplate(-1), hounds])),
        specific: 'Chaque hauban est crocheté à un ridoir percé de trous, fixé sur le pont.',
      },
      {
        id: 'mainsheet',
        geo: line3([helm, centreBlock, f.boomAt(0.5), f.boomAt(0.96), bridleBlock, f.boomAt(0.99)]),
        specific:
          'Écoute centrale : poulie au milieu du cockpit, puis par la bôme jusqu’à une patte d’oie en travers du tableau arrière.',
      },
      { id: 'vang', geo: line3([vangFoot, vangTop], { hiddenTop: true }) },
      {
        id: 'cunningham',
        geo: line3(
          [[f.mastAt(f.d.boomZ + 0.28) - 0.05, 0, f.d.boomZ + 0.28], [f.mastAt(1.0) + 0.02, 0.04, 1.0], cunCleat],
          {
            hiddenTop: true,
          },
        ),
      },
      {
        id: 'outhaul',
        geo: line3(
          [
            [f.main.spec.clew[0] + 0.03, f.main.spec.clew[1], f.d.boomZ - 0.05],
            [f.goose[0] - 0.15, 0.02, f.d.boomZ - 0.05],
          ],
          { hiddenTop: true },
        ),
      },
      {
        id: 'main-halyard',
        geo: line3(
          [
            [f.mastAt(f.d.headZ) + 0.06, 0, f.d.headZ + 0.05],
            [f.mastAt(0.9) + 0.06, 0, 0.9],
          ],
          { hiddenTop: true },
        ),
      },
      {
        id: 'jib-sheet',
        geo: merge(line3([jib.spec.clew, jibCleat(1), crew]), line3([jib.spec.clew, jibCleat(-1), crew])),
        specific: 'Chaque écoute passe dans un taquet coinceur placé juste à l’intérieur des haubans.',
      },
      {
        id: 'gennaker-halyard',
        geo: line3([
          [chuteMouth[0] - 0.05, 0.02, sheer(chuteMouth[0]) + 0.02],
          genHalyardBlock,
          [f.mastAt(0.8) + 0.06, 0.02, 0.8],
        ]),
        specific: 'En hissant, elle sort aussi le bout-dehors : une seule manœuvre.',
      },
      {
        id: 'gennaker-sheet',
        geo: merge(line3(genSheet(1)), line3(genSheet(-1))),
        specific: 'Elles passent devant le foc et reviennent vers le cockpit par des poulies près des haubans.',
      },
      { id: 'mainsail', geo: geo.mainsail },
      { id: 'head', geo: geo.head },
      { id: 'luff', geo: geo.luff },
      { id: 'leech', geo: geo.leech },
      { id: 'foot', geo: geo.foot },
      { id: 'head-corner', geo: geo['head-corner'] },
      { id: 'tack', geo: geo.tack },
      { id: 'clew', geo: geo.clew },
      { id: 'battens', geo: geo.battens },
      { id: 'telltales', geo: geo.telltales },
      {
        id: 'jib',
        geo: area3(jib.outline, { bulge: [0, jib.spec.camber * 0.8, 0] }),
        specific: 'Hissé par sa propre drisse, bloquée au pied du mât.',
      },
      {
        id: 'gennaker',
        geo: views(
          { shapes: [area(sockTop.map(([x, y]): Point => [x - 0.02, y * 0.6]))], hidden: true },
          { shapes: [area(sock.map(([x, z]): Point => [x - 0.03, z + 0.02]))], hidden: true },
          model([
            tube(
              sockLine.map(([x, y, z]): P3 => [x - 0.03, y, z + 0.02]),
              0.055,
            ),
          ]),
        ),
        specific: 'Au près, il reste rangé dans la chaussette : on ne le hisse qu’aux allures portantes.',
      },
      {
        id: 'blocks',
        geo: dots3(
          [centreBlock, f.boomAt(0.5), f.boomAt(0.96), bridleBlock, sheetBlock(1), sheetBlock(-1), genHalyardBlock],
          0.045,
        ),
      },
      { id: 'cam-cleats', geo: dots3([jibCleat(1), jibCleat(-1), cunCleat], 0.04) },
      { id: 'shackles', geo: dots3([stemHead, jibTack, vangFoot, vangTop], 0.03) },
      {
        id: 'shroud-adjusters',
        geo: views(
          {
            shapes: [1, -1].map((s) => area(rect(cpX - 0.05, cpX + 0.05, s * (hb(cpX) - 0.09), s * (hb(cpX) - 0.02)))),
          },
          { shapes: [area(rect(cpX - 0.03, cpX + 0.03, sheer(cpX) - 0.02, sheer(cpX) + 0.12))] },
          model(
            [1, -1].map((s) =>
              box(
                cpX - 0.03,
                cpX + 0.03,
                s * (hb(cpX) - 0.08),
                s * (hb(cpX) - 0.03),
                sheer(cpX) - 0.02,
                sheer(cpX) + 0.12,
              ),
            ),
          ),
        ),
        specific: 'Ridoirs à trous : on change de trou pour raccourcir ou allonger le hauban.',
      },
      {
        id: 'gennaker-chute',
        geo: views(
          {
            shapes: [
              area(
                Array.from({ length: 12 }, (_, i): Point => {
                  const t = (i / 12) * Math.PI * 2;
                  return [chuteMouth[0] + 0.09 * Math.cos(t), 0.12 * Math.sin(t)];
                }),
              ),
            ],
          },
          { shapes: [area(sock)], hidden: true },
          model([tube(sockLine, 0.09)], [chuteMouth[0], 0, sheer(chuteMouth[0])]),
        ),
        specific: 'Son ouverture est sur le pont avant ; la poche descend sous le pont.',
      },
      { id: 'mast-step', geo: geo['mast-step'] },
      { id: 'rudder-fittings', geo: geo['rudder-fittings'] },
    ],
    emptyFamilies: {},
  };
}
