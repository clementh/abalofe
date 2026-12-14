// ILCA (Laser) : mât autoporteur en deux parties, sans gréement dormant ; voile à fourreau ; palan d'écoute sur
// « traveller » ; cunningham.
import { BOATS } from '../../boats/boats';
import type { BoatSource } from '../anatomy';
import { dinghy } from '../dinghy';
import { area, dots3, line3, type P3, views } from '../geometry';
import { model, prism } from '../solids';
import type { Point } from '../types';

export function ilca(): BoatSource {
  const { L, B } = BOATS.ilca;
  const l = L / 2;
  const { frame: f, geo } = dinghy({
    L,
    B,
    pram: false,
    sheer: [0.34, 0.31, 0.27],
    keel: 0.13,
    mastX: 1.12,
    mastTop: 6.1,
    rake: 0.18,
    boomZ: 1.05,
    boomLen: 2.75,
    boomDeg: 10,
    headZ: 6.0,
    roach: 0.18,
    camber: 0.12,
    twist: 0.35,
    battens: 3,
    board: { x: 0.42, chord: 0.32, tip: -1.0 },
    rudder: { tip: -0.85, chord: 0.24 },
    tiller: 1.05,
    stick: 1.1,
    cockpit: { fore: 0.2, aft: -1.55, half: 0.38 },
    straps: { y: [0], fore: 0.1, aft: -1.4 },
  });
  const sheer = f.sheerAt;
  const floor = f.floorZ;
  const travBlock: P3 = [-l + 0.24, 0, sheer(-l + 0.24) + 0.1];
  const ratchet: P3 = [-0.55, 0, floor + 0.12];
  const hand: P3 = [-0.95, -0.38, 0.62];
  const vangFoot: P3 = [f.mastAt(0.45) - 0.03, 0, 0.45];
  const vangTop = f.boomAt(0.28);
  const deckCleats: P3[] = [
    [f.d.mastX - 0.5, -0.12, sheer(f.d.mastX - 0.5) + 0.02],
    [f.d.mastX - 0.5, 0.12, sheer(f.d.mastX - 0.5) + 0.02],
  ];
  const { clew } = f.main.spec;
  const hb = f.halfBeamAt;

  // réserve de flottabilité : le volume fermé sous le pont avant (et autour du cockpit)
  const bowBox: Point[] = Array.from({ length: 12 }, (_, i): Point => {
    const x = 0.35 + (i / 11) * (l - 0.55);
    return [x, hb(x) * 0.8];
  });
  const buoyTop: Point[] = [...bowBox, ...bowBox.map(([x, y]): Point => [x, -y]).reverse()];

  return {
    items: [
      {
        id: 'hull',
        geo: geo.hull,
        specific: 'Coque légère et fermée : seul le petit cockpit est ouvert. Elle plane dès que le vent forcit.',
      },
      { id: 'bow', geo: geo.bow },
      { id: 'transom', geo: geo.transom },
      {
        id: 'deck',
        geo: geo.deck,
        specific: 'Pont plat et large : le barreur s’assoit sur son bord pour faire le rappel.',
      },
      {
        id: 'cockpit',
        geo: geo.cockpit,
        specific: 'Petit cockpit étroit, autovideur : on y met les pieds, sous la sangle de rappel.',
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
      { id: 'hiking-straps', geo: geo['hiking-straps'], specific: 'Une seule sangle, dans l’axe du cockpit.' },
      {
        id: 'buoyancy',
        geo: views(
          { shapes: [area(buoyTop)], hidden: true },
          {
            shapes: [
              area([
                [0.35, 0.05],
                [l - 0.25, 0.08],
                [l - 0.25, sheer(l - 0.25) - 0.05],
                [0.35, sheer(0.35) - 0.05],
              ]),
            ],
            hidden: true,
          },
          model([prism(buoyTop, ([x, y], t) => [x, y, t ? sheer(x) - 0.05 : 0.05 + (0.03 * (x - 0.35)) / (l - 0.6)])]),
        ),
        specific: 'La coque est fermée : tout son volume intérieur forme la réserve.',
      },
      {
        id: 'mast',
        geo: geo.mast,
        specific:
          'Mât en deux parties emboîtées, autoporteur : aucun hauban ni étai, il tient seul dans l’emplanture. Il se cintre sous la tension du hale-bas et de l’écoute, ce qui aplatit la voile.',
      },
      { id: 'boom', geo: geo.boom },
      {
        id: 'mainsheet',
        geo: line3([f.boomAt(0.98), travBlock, f.boomAt(0.93), f.boomAt(0.45), ratchet, hand]),
        specific:
          'Palan d’écoute : de la bôme au « traveller » tendu sur l’arrière du pont, puis à une poulie à cliquet au fond du cockpit.',
      },
      {
        id: 'traveller',
        geo: line3([[-l + 0.16, -0.5, sheer(-l + 0.16)], travBlock, [-l + 0.16, 0.5, sheer(-l + 0.16)]]),
      },
      {
        id: 'vang',
        geo: line3([vangFoot, vangTop], { hiddenTop: true }),
        specific: 'Palan très démultiplié : bien tendu, il cintre le mât et aplatit la voile.',
      },
      {
        id: 'cunningham',
        geo: line3(
          [
            [f.mastAt(f.d.boomZ + 0.3) - 0.05, 0, f.d.boomZ + 0.3],
            [f.d.mastX + 0.07, 0.02, sheer(f.d.mastX) + 0.06],
            deckCleats[0]!,
          ],
          { hiddenTop: false },
        ),
      },
      {
        id: 'outhaul',
        geo: line3(
          [
            [clew[0] + 0.03, clew[1], f.d.boomZ - 0.05],
            [f.goose[0] - 0.1, 0.02, f.d.boomZ - 0.05],
            [f.d.mastX + 0.05, 0.05, sheer(f.d.mastX) + 0.06],
            deckCleats[1]!,
          ],
          { hiddenTop: false },
        ),
      },
      {
        id: 'mainsail',
        geo: geo.mainsail,
        specific: 'Voile à fourreau : son guindant forme une gaine enfilée sur le mât. Pas de drisse.',
      },
      { id: 'luff', geo: geo.luff, specific: 'Il forme un fourreau enfilé sur le mât, du pied jusqu’en tête.' },
      { id: 'leech', geo: geo.leech },
      { id: 'foot', geo: geo.foot },
      {
        id: 'head-corner',
        geo: geo['head-corner'],
        role: 'Le coin supérieur de la voile, en tête de mât.',
        specific: 'Pas de drisse : le haut du fourreau coiffe le sommet du mât.',
      },
      { id: 'tack', geo: geo.tack },
      { id: 'clew', geo: geo.clew },
      { id: 'battens', geo: geo.battens },
      { id: 'window', geo: geo.window },
      { id: 'telltales', geo: geo.telltales },
      { id: 'blocks', geo: dots3([f.boomAt(0.98), travBlock, f.boomAt(0.45), ratchet, f.boomAt(0.93)], 0.05) },
      { id: 'cam-cleats', geo: dots3(deckCleats, 0.04) },
      { id: 'shackles', geo: dots3([vangFoot, vangTop], 0.03, { hiddenTop: true }) },
      {
        id: 'mast-step',
        geo: geo['mast-step'],
        specific: 'Un tube dans le pont où s’enfonce le pied du mât : il ne se règle pas.',
      },
      { id: 'rudder-fittings', geo: geo['rudder-fittings'] },
    ],
    emptyFamilies: {
      standing: 'Pas de gréement dormant : le mât de l’ILCA tient seul dans l’emplanture, sans étai ni haubans.',
    },
  };
}
