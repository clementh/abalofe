// Optimist : prame à fond plat, voile à livarde lacée au mât et à la bôme, mât non haubané, pas de foc.
import { BOATS } from '../../boats/boats';
import type { BoatSource } from '../anatomy';
import { dinghy } from '../dinghy';
import { area, area3, dot, dots3, line, line3, type P3, rect, views } from '../geometry';
import { battens, mainsailParts, sail } from '../sail';
import { box, model, tube } from '../solids';

export function optimist(): BoatSource {
  const { L, B } = BOATS.optimist;
  const l = L / 2;
  const { frame: f, geo } = dinghy({
    L,
    B,
    pram: true,
    sheer: [0.42, 0.33, 0.36],
    keel: 0.1,
    mastX: 0.72,
    mastTop: 2.25,
    rake: 0.1,
    boomZ: 0.62,
    boomLen: 2.0,
    boomDeg: 12,
    headZ: 2.15,
    roach: 0.08,
    camber: 0.12,
    twist: 0.25,
    battens: 2,
    board: { x: 0.1, chord: 0.3, tip: -0.82 },
    rudder: { tip: -0.62, chord: 0.24 },
    tiller: 0.72,
    stick: 0.75,
    cockpit: null,
    straps: { y: [-0.16, 0.16], fore: -0.12, aft: -0.95 },
  });

  // voile à livarde : quatre côtés (guindant, têtière, chute, bordure), le pic poussé par la livarde
  const tack = f.main.spec.tack;
  const throat = f.main.spec.head;
  const clew = f.main.spec.clew;
  const peak: P3 = [-0.95, 0.3, 2.62];
  const s = sail({ tack, head: peak, clew, roach: 0.06, camber: 0.12, twist: 0.12 });
  const parts = mainsailParts(s, { battens: 2, shortBatten: 0.3 });
  const outline: P3[] = [tack, throat, ...s.leech, ...[...s.foot].reverse().slice(1, -1)];
  const spritFoot: P3 = [f.mastAt(1.0) - 0.04, 0.02, 1.0];
  const sprit = line3([spritFoot, [peak[0] + 0.05, peak[1] - 0.01, peak[2] - 0.05]]);

  const hb = f.halfBeamAt;
  const goose = f.goose;
  const floor = f.floorZ;
  const sheetBlock: P3 = [-0.55, 0, floor + 0.1];
  const hand: P3 = [-0.25, -0.3, 0.55];
  const vangTop = f.boomAt(0.17);
  const vangFoot: P3 = [f.mastAt(0.45) - 0.03, 0, 0.45];
  const halyardCleat: P3 = [f.mastAt(0.95) + 0.05, 0, 0.95];
  const snotterCleat: P3 = [f.mastAt(0.78) + 0.05, 0, 0.78];

  // garcettes : le long du guindant et de la bordure
  const ties = (n: number, a: P3, b: P3) =>
    Array.from({ length: n }, (_, i): P3 => {
      const t = (i + 0.5) / n;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    });
  const luffTies = ties(6, tack, throat);
  const footTies = ties(6, goose, f.boomAt(0.92));

  return {
    items: [
      {
        id: 'hull',
        geo: geo.hull,
        specific: 'Prame à fond plat et à bouchains vifs : très stable, idéale pour débuter.',
      },
      {
        id: 'bow',
        geo: geo.bow,
        specific: 'L’avant est tronqué : c’est un petit tableau plat, pas une pointe.',
      },
      { id: 'transom', geo: geo.transom },
      {
        id: 'cockpit',
        geo: geo.cockpit,
        specific:
          'Pas de pont : tout l’intérieur de la coque ouverte sert de cockpit. L’eau embarquée se vide à l’écope.',
      },
      {
        id: 'mast-thwart',
        geo: views(
          { shapes: [area(rect(f.d.mastX - 0.09, f.d.mastX + 0.09, -hb(f.d.mastX) * 0.95, hb(f.d.mastX) * 0.95))] },
          { shapes: [area(rect(f.d.mastX - 0.09, f.d.mastX + 0.09, f.deckAtMast - 0.06, f.deckAtMast))], hidden: true },
          model([
            box(
              f.d.mastX - 0.09,
              f.d.mastX + 0.09,
              -hb(f.d.mastX) * 0.95,
              hb(f.d.mastX) * 0.95,
              f.deckAtMast - 0.06,
              f.deckAtMast,
            ),
          ]),
        ),
      },
      { id: 'centreboard-case', geo: geo['centreboard-case'] },
      {
        id: 'centreboard',
        geo: geo.centreboard,
        specific: 'Dérive sabre : elle se lève et se baisse verticalement dans son puits.',
      },
      { id: 'rudder', geo: geo.rudder },
      { id: 'tiller', geo: geo.tiller },
      { id: 'tiller-extension', geo: geo['tiller-extension'] },
      { id: 'hiking-straps', geo: geo['hiking-straps'] },
      {
        id: 'buoyancy',
        geo: views(
          {
            shapes: [
              area(rect(0.0, 0.7, hb(0.35) - 0.24, hb(0.35) - 0.06)),
              area(rect(0.0, 0.7, -hb(0.35) + 0.06, -hb(0.35) + 0.24)),
              area(rect(-l + 0.1, -l + 0.38, -0.34, 0.34)),
            ],
          },
          {
            shapes: [area(rect(0.0, 0.7, 0.05, 0.3)), area(rect(-l + 0.1, -l + 0.38, 0.05, 0.3))],
            hidden: true,
          },
          model([
            box(0.0, 0.7, hb(0.35) - 0.24, hb(0.35) - 0.06, 0.05, 0.3),
            box(0.0, 0.7, -hb(0.35) + 0.06, -hb(0.35) + 0.24, 0.05, 0.3),
            box(-l + 0.1, -l + 0.38, -0.34, 0.34, 0.05, 0.3),
          ]),
        ),
        specific:
          'Des sacs gonflables attachés à l’intérieur de la coque, sur les côtés et à l’arrière : on vérifie qu’ils sont gonflés et bien fixés avant chaque sortie.',
      },
      {
        id: 'mast',
        geo: geo.mast,
        specific:
          'Mât non haubané : il tient seul, coincé dans le banc de mât et posé dans l’emplanture. Il se démonte avec la voile, la bôme et la livarde.',
      },
      { id: 'boom', geo: geo.boom },
      { id: 'sprit', geo: sprit },
      {
        id: 'mainsheet',
        geo: line3([f.boomAt(0.93), sheetBlock, f.boomAt(0.55), hand]),
      },
      { id: 'vang', geo: line3([vangFoot, vangTop], { hiddenTop: true }) },
      {
        id: 'outhaul',
        geo: line3(
          [
            [clew[0] + 0.03, clew[1], f.d.boomZ - 0.05],
            [goose[0] - 0.2, goose[1] + 0.02, f.d.boomZ - 0.05],
          ],
          { hiddenTop: true },
        ),
      },
      {
        id: 'main-halyard',
        geo: line3([[throat[0] + 0.07, 0, throat[2] + 0.05], halyardCleat], { hiddenTop: true }),
      },
      {
        id: 'sprit-snotter',
        geo: line3([spritFoot, [f.mastAt(0.9) + 0.03, 0, 0.9], snotterCleat], { hiddenTop: true }),
      },
      {
        id: 'mainsail',
        geo: area3(outline, { bulge: [0, 0.1, 0] }),
        specific: 'Voile à livarde, à quatre côtés : la livarde tend sa diagonale, du pic au point d’amure.',
      },
      {
        id: 'head',
        geo: line3([throat, peak]),
        role: 'Sur une voile à livarde, le bord supérieur de la voile, du haut du mât jusqu’au pic.',
      },
      {
        id: 'luff',
        geo: line3([tack, throat], { hiddenTop: true }),
        specific: 'Lacé au mât par des garcettes.',
      },
      {
        id: 'leech',
        geo: parts.leech,
        role: 'Le bord arrière de la voile, du pic au point d’écoute, par où l’air s’échappe. Ses penons montrent si la voile est trop bordée.',
      },
      { id: 'foot', geo: parts.foot, specific: 'Lacée à la bôme par des garcettes.' },
      {
        id: 'head-corner',
        geo: dots3([throat], 0.05),
        role: 'Le coin supérieur avant de la voile, en haut du mât, où l’on frappe la drisse.',
      },
      { id: 'peak', geo: dots3([peak], 0.05) },
      { id: 'tack', geo: parts.tack },
      { id: 'clew', geo: parts.clew },
      { id: 'battens', geo: battens(s, 2, false, 0.3) },
      { id: 'telltales', geo: parts.telltales },
      {
        id: 'sail-ties',
        geo: views(
          { shapes: footTies.map((p) => dot([p[0], p[1]], 0.02)), hidden: false },
          {
            shapes: [
              ...luffTies.map((p) =>
                line([
                  [p[0] + 0.06, p[2]],
                  [p[0] - 0.01, p[2]],
                ]),
              ),
              ...footTies.map((p) =>
                line([
                  [p[0], p[2] - 0.04],
                  [p[0], p[2] + 0.06],
                ]),
              ),
            ],
          },
          model([
            ...luffTies.map((p) =>
              tube([
                [p[0] + 0.06, p[1], p[2]],
                [p[0] - 0.01, p[1], p[2]],
              ]),
            ),
            ...footTies.map((p) =>
              tube([
                [p[0], p[1], p[2] - 0.04],
                [p[0], p[1], p[2] + 0.06],
              ]),
            ),
          ]),
        ),
      },
      {
        id: 'blocks',
        geo: dots3([f.boomAt(0.93), sheetBlock, f.boomAt(0.55)], 0.045),
      },
      {
        id: 'cam-cleats',
        geo: dots3([halyardCleat, snotterCleat], 0.035, { hiddenTop: true }),
      },
      { id: 'shackles', geo: dots3([vangFoot, vangTop], 0.03, { hiddenTop: true }) },
      {
        id: 'mast-step',
        geo: geo['mast-step'],
        setting: {
          type: 'static',
          text: 'Position réglable à terre : avancer ou reculer le pied du mât change la quête (l’inclinaison du mât).',
        },
      },
      { id: 'rudder-fittings', geo: geo['rudder-fittings'] },
    ],
    emptyFamilies: {
      standing:
        'Pas de gréement dormant : le mât de l’Optimist n’est pas haubané, il tient seul dans le banc de mât et l’emplanture.',
    },
  };
}
