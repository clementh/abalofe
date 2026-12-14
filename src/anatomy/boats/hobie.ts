// Hobie Cat 14 et 16 : coques asymétriques sans dérive, trampoline, traverses, safrans relevables reliés par une
// barre de liaison, étai sur pattes d'oie, haubans, mât rotatif, trapèze(s), chariot d'écoute. Le 16 ajoute le foc,
// les chariots de foc, un second trapèze de chaque bord et le limiteur de rotation du mât.
import { BOATS } from '../../boats/boats';
import type { BoatSource, ItemSpec } from '../anatomy';
import { catamaran, type CatDims } from '../catamaran';
import { area, area3, dot, dots3, lerp3, line, line3, merge, type P3, rect, views } from '../geometry';
import { sail } from '../sail';
import { ball, box, model, tube } from '../solids';
import type { Point } from '../types';

/** Le mousqueton du trapèze, qui le distingue d'un hauban (fiche « Trapèze »). */
const clipText = (who: string) =>
  `Le fil se termine par un mousqueton qui s’accroche au crochet du harnais ${who}, ce qui le distingue d’un hauban fixé à une cadène.`;

function common(dims: CatDims, two: boolean): { items: ItemSpec[]; parts: ReturnType<typeof catamaran> } {
  const CLIP = clipText(two ? 'de l’équipier' : 'du barreur');
  const parts = catamaran(dims);
  const { frame: f, geo } = parts;
  const fb = dims.frontBeam;
  const cunBlock: P3 = [fb + 0.08, 0.04, dims.beamZ + 0.12];
  const cunCleat: P3 = [fb - 0.12, 0.08, dims.beamZ + 0.1];
  const bow = (s: number): P3 => [dims.L / 2 - 0.1, s * f.hullY, dims.deck[0] - 0.02];
  const chain = (s: number): P3 => [fb - 0.12, s * (dims.B / 2 - 0.02), f.deckAt(fb - 0.12) - 0.04];
  const items: ItemSpec[] = [
    {
      id: 'hull',
      geo: geo.hull,
      name: 'Coques',
      role: 'Les deux corps flottants du catamaran, longs et fins. Leur écartement donne la stabilité ; leur finesse, la vitesse.',
      specific:
        'Coques asymétriques : leur face intérieure, presque plate, empêche le bateau de dériver. C’est pourquoi il n’y a pas de dérive.',
    },
    {
      id: 'bow',
      geo: geo.bow,
      name: 'Étraves',
      specific:
        'Une étrave par coque. Si elles plongent au portant dans la brise, le cata enfourne : l’équipage recule.',
    },
    {
      id: 'transom',
      geo: geo.transom,
      name: 'Tableaux arrière',
      specific: 'Chaque coque porte son safran sur son tableau.',
    },
    {
      id: 'deck',
      geo: geo.deck,
      name: 'Ponts',
      specific: 'Chaque coque est pontée et étanche ; en navigation, on se tient sur le trampoline ou au trapèze.',
    },
    { id: 'trampoline', geo: geo.trampoline },
    { id: 'beams', geo: geo.beams },
    {
      id: 'rudder',
      geo: geo.rudder,
      name: 'Safrans',
      specific:
        'Deux safrans relevables : ils se relèvent pour aborder la plage et se verrouillent en position basse pour naviguer.',
    },
    {
      id: 'tiller',
      geo: geo.tiller,
      name: 'Barres',
      specific: 'Une barre par safran, reliées par la barre de liaison.',
    },
    { id: 'tiller-crossbar', geo: geo['tiller-crossbar'] },
    {
      id: 'tiller-extension',
      geo: geo['tiller-extension'],
      specific: 'Long stick : le barreur peut barrer depuis le trapèze.',
    },
    {
      id: 'mast',
      geo: geo.mast,
      specific: two
        ? 'Mât profilé rotatif : il pivote sur sa rotule pour prolonger le profil de la grand-voile ; le limiteur fixe sa rotation maximale.'
        : 'Mât profilé rotatif : il pivote sur sa rotule pour prolonger le profil de la grand-voile.',
    },
    { id: 'boom', geo: geo.boom, specific: 'Bôme basse au-dessus du trampoline : on se baisse à chaque virement.' },
    { id: 'forestay', geo: geo.forestay, specific: 'En bas, l’étai est relié aux deux étraves par les pattes d’oie.' },
    { id: 'bridle', geo: geo.bridle },
    {
      id: 'shrouds',
      geo: geo.shrouds,
      specific:
        'Fixés sur le côté de chaque coque, à hauteur de la traverse avant, par des plaquettes de réglage percées.',
    },
    {
      id: 'trapeze',
      geo: geo.trapeze,
      name: two ? 'Trapèzes' : 'Trapèze',
      specific: two
        ? 'Deux trapèzes de chaque côté : barreur et équipier peuvent sortir ensemble. ' + CLIP
        : 'Un trapèze de chaque côté, pour le barreur, qui navigue seul. ' + CLIP,
    },
    {
      id: 'mainsheet',
      geo: geo.mainsheet,
      specific:
        'Gros palan entre le bout de bôme et le chariot de la traverse arrière, très démultiplié car la voile est grande.',
    },
    { id: 'outhaul', geo: geo.outhaul },
    {
      id: 'main-halyard',
      geo: geo['main-halyard'],
      specific: 'En haut, la têtière s’accroche à un crochet : la drisse ne reste pas tendue en navigation.',
    },
    {
      id: 'cunningham',
      geo: merge(geo.cunningham, line3([cunBlock, cunCleat], { hiddenTop: true })),
      specific: 'Très démultiplié : on le tend fort dans la brise pour ouvrir le haut de la voile.',
    },
    {
      id: 'mainsail',
      geo: geo.mainsail,
      specific: 'Grand-voile entièrement lattée, avec un grand rond de chute.',
    },
    { id: 'head', geo: geo.head },
    { id: 'luff', geo: geo.luff, specific: 'Une ralingue cousue dans le guindant glisse dans la gorge du mât.' },
    { id: 'leech', geo: geo.leech },
    { id: 'foot', geo: geo.foot },
    { id: 'head-corner', geo: geo['head-corner'] },
    { id: 'tack', geo: geo.tack },
    { id: 'clew', geo: geo.clew },
    {
      id: 'battens',
      geo: geo.battens,
      specific: 'Grand-voile entièrement lattée : les lattes vont du guindant à la chute.',
      setting: {
        type: 'static',
        text: 'Tension réglée à terre : des lattes plus tendues donnent plus de creux à la voile.',
      },
    },
    { id: 'telltales', geo: geo.telltales },
    {
      id: 'blocks',
      geo: dots3([f.boomAt(0.97), f.boomAt(0.9), [f.car[0], f.car[1], f.car[2] + 0.1], cunBlock], 0.05),
    },
    { id: 'cam-cleats', geo: dots3([[f.car[0] + 0.04, f.car[1] - 0.06, f.car[2] + 0.12], cunCleat], 0.04) },
    { id: 'shackles', geo: dots3([bow(1), bow(-1), f.bridleApex, chain(1), chain(-1)], 0.035) },
    { id: 'mast-step', geo: geo['mast-step'], specific: 'Une rotule sur la traverse avant : le mât pivote dessus.' },
    {
      id: 'rudder-fittings',
      geo: geo['rudder-fittings'],
      specific: 'Chaque safran pivote dans une ferrure qui le laisse se relever s’il touche le fond.',
    },
    { id: 'traveller-car', geo: geo['traveller-car'] },
  ];
  return { items, parts };
}

export function hobie14(): BoatSource {
  const { L, B } = BOATS.hobie14;
  const { items } = common(
    {
      L,
      B,
      hullHalf: 0.2,
      deck: [0.62, 0.5, 0.44],
      keel: 0.24,
      frontBeam: 0.35,
      rearBeam: -1.85,
      beamZ: 0.52,
      mastTop: 7.0,
      rake: 0.25,
      hounds: 5.3,
      boomZ: 1.0,
      boomLen: 2.35,
      boomDeg: 5,
      headZ: 6.85,
      roach: 0.45,
      camber: 0.12,
      twist: 0.35,
      battens: 6,
      rudder: { tip: -0.62, chord: 0.26 },
      stick: 1.2,
      bridle: { x: 1.15, z: 0.72 },
      trapezes: 1,
    },
    false,
  );
  return { items, emptyFamilies: {} };
}

export function hobie16(): BoatSource {
  const { L, B } = BOATS.hobie16;
  const dims: CatDims = {
    L,
    B,
    hullHalf: 0.21,
    deck: [0.7, 0.56, 0.48],
    keel: 0.27,
    frontBeam: 0.45,
    rearBeam: -2.2,
    beamZ: 0.58,
    mastTop: 8.3,
    rake: 0.32,
    hounds: 6.1,
    boomZ: 1.08,
    boomLen: 2.7,
    boomDeg: 5,
    headZ: 8.15,
    roach: 0.55,
    camber: 0.13,
    twist: 0.4,
    battens: 7,
    rudder: { tip: -0.7, chord: 0.28 },
    stick: 1.3,
    bridle: { x: 1.55, z: 0.78 },
    trapezes: 2,
  };
  const { items, parts } = common(dims, true);
  const f = parts.frame;
  const fb = dims.frontBeam;
  // foc : amuré au pied de l'étai, écoute vers le chariot sous le vent sur la traverse avant
  const jibHead = lerp3(f.bridleApex, f.hounds, 0.9);
  const jib = sail({
    tack: [f.bridleApex[0] - 0.08, 0, f.bridleApex[2] + 0.12],
    head: [jibHead[0] - 0.05, 0, jibHead[2]],
    clew: [fb - 0.05, 0.38, dims.beamZ + 0.5],
    roach: 0.05,
    camber: 0.1,
    twist: 0.12,
  });
  const carY = 0.62;
  const jibCar = (s: number): P3 => [fb + 0.02, s * carY, dims.beamZ + 0.07];
  const crew: P3 = [fb - 0.7, -0.75, dims.beamZ + 0.3];
  const beamHalf = dims.B / 2 - 0.3;
  const limiterArc: Point[] = Array.from({ length: 9 }, (_, i): Point => {
    const t = ((i / 8) * 120 - 60) * (Math.PI / 180);
    return [fb + 0.16 * Math.cos(t), 0.16 * Math.sin(t)];
  });

  const extra: ItemSpec[] = [
    {
      id: 'jib',
      geo: area3(jib.outline, { bulge: [0, jib.spec.camber * 0.8, 0] }),
      specific: 'Foc latté, amuré au pied de l’étai ; ses écoutes passent par les chariots de foc.',
    },
    {
      id: 'jib-sheet',
      geo: merge(line3([jib.spec.clew, jibCar(1), crew]), line3([jib.spec.clew, jibCar(-1), crew])),
    },
    {
      id: 'jib-cars',
      geo: views(
        {
          shapes: [
            line([
              [fb + 0.02, -beamHalf],
              [fb + 0.02, beamHalf],
            ]),
            ...[1, -1].map((s) => area(rect(fb - 0.03, fb + 0.07, s * carY - 0.06, s * carY + 0.06))),
          ],
        },
        { shapes: [area(rect(fb - 0.05, fb + 0.09, dims.beamZ + 0.04, dims.beamZ + 0.1))] },
        model([
          tube(
            [
              [fb + 0.02, -beamHalf, dims.beamZ + 0.055],
              [fb + 0.02, beamHalf, dims.beamZ + 0.055],
            ],
            0.015,
          ),
          ...[1, -1].map((s) =>
            box(fb - 0.03, fb + 0.07, s * carY - 0.06, s * carY + 0.06, dims.beamZ + 0.04, dims.beamZ + 0.1),
          ),
        ]),
      ),
    },
    {
      id: 'rotation-limiter',
      geo: views(
        { shapes: [line(limiterArc), dot([fb + 0.16, 0], 0.03)] },
        {
          shapes: [area(rect(fb + 0.05, fb + 0.2, dims.beamZ + 0.08, dims.beamZ + 0.14))],
        },
        model([
          tube(
            limiterArc.map(([x, y]): P3 => [x, y, dims.beamZ + 0.11]),
            0.012,
          ),
          ball([fb + 0.16, 0, dims.beamZ + 0.11], 0.03),
        ]),
      ),
    },
  ];
  const all = [...items, ...extra];
  // les poulies de l'écoute de foc s'ajoutent aux autres
  const blocks = all.find((it) => it.id === 'blocks');
  if (blocks) blocks.geo = merge(blocks.geo, dots3([jibCar(1), jibCar(-1)], 0.045));
  return { items: all, emptyFamilies: {} };
}
