// Fiches communes des éléments : nom, famille, rôle et réglage. Les particularités de chaque bateau sont dans
// src/anatomy/boats/. Textes rédigés pour le club, à valider par un moniteur.
import type { FamilyId, Setting } from './types';

export interface ElementDef {
  name: string;
  family: FamilyId;
  role: string;
  setting?: Setting;
}

const S = (text: string): Setting => ({ type: 'static', text });
const D = (text: string): Setting => ({ type: 'dynamic', text });

export const CATALOGUE = {
  // ---------- coque et appendices ----------
  hull: {
    name: 'Coque',
    family: 'hull',
    role: 'Le corps flottant du bateau : il porte l’équipage et tout le gréement. Sa forme décide de la stabilité et de la façon dont le bateau glisse sur l’eau.',
  },
  bow: {
    name: 'Étrave',
    family: 'hull',
    role: 'L’avant de la coque, qui fend l’eau. Elle s’enfonce ou se soulève selon la position de l’équipage : c’est l’assiette.',
  },
  transom: {
    name: 'Tableau arrière',
    family: 'hull',
    role: 'La paroi qui ferme la coque à l’arrière ; le safran y est accroché. Par petit temps, on avance son poids pour qu’il ne traîne pas dans l’eau.',
  },
  deck: {
    name: 'Pont',
    family: 'hull',
    role: 'Le dessus de la coque, qui la ferme et empêche l’eau d’entrer. On y fixe l’accastillage et on s’assoit sur son bord pour faire contrepoids.',
  },
  cockpit: {
    name: 'Cockpit',
    family: 'hull',
    role: 'Le creux où se tiennent les marins. C’est là qu’arrivent l’écoute et les bouts de réglage, à portée de main.',
  },
  'centreboard-case': {
    name: 'Puits de dérive',
    family: 'hull',
    role: 'Le caisson étanche qui traverse la coque et dans lequel coulisse la dérive. Il laisse monter et descendre la dérive sans laisser entrer l’eau.',
  },
  centreboard: {
    name: 'Dérive',
    family: 'hull',
    role: 'Le plan vertical sous la coque qui empêche le bateau de glisser de côté sous la poussée du vent. Sans elle, impossible de remonter au vent.',
    setting: D(
      'Basse au près, à moitié relevée au travers, presque haute au vent arrière (jamais entièrement sortie : il faut garder un peu de plan antidérive).',
    ),
  },
  rudder: {
    name: 'Safran',
    family: 'hull',
    role: 'Le plan mobile à l’arrière, sous l’eau, qui oriente le bateau. Plus on le braque, plus il freine : un bateau bien équilibré se barre avec très peu d’angle.',
  },
  tiller: {
    name: 'Barre',
    family: 'hull',
    role: 'Le levier fixé sur la tête du safran pour diriger. On la pousse vers le côté sous le vent pour lofer, on la tire vers soi pour abattre.',
    setting: D('En permanence, par petits mouvements : chaque coup de barre freine le bateau.'),
  },
  'tiller-extension': {
    name: 'Stick',
    family: 'hull',
    role: 'Le prolongateur articulé au bout de la barre. Il permet de barrer assis au rappel sur le bord au vent, loin de l’axe du bateau.',
  },
  'hiking-straps': {
    name: 'Sangles de rappel',
    family: 'hull',
    role: 'Les sangles tendues au fond du cockpit, sous lesquelles on glisse les pieds pour sortir le buste du bateau et faire contrepoids à la gîte.',
    setting: S(
      'Longueur réglée à terre, à la taille du marin : genoux un peu fléchis, hanches juste à l’extérieur du bord.',
    ),
  },
  buoyancy: {
    name: 'Réserves de flottabilité',
    family: 'hull',
    role: 'Des volumes d’air fermés qui empêchent le bateau de couler s’il se remplit d’eau ou chavire, et l’aident à se redresser vite.',
  },
  'mast-thwart': {
    name: 'Banc de mât',
    family: 'hull',
    role: 'La traverse à l’avant de la coque, percée d’un trou où passe le mât. Elle tient le mât à hauteur du bord ; en bas, il repose dans l’emplanture.',
  },
  trampoline: {
    name: 'Trampoline',
    family: 'hull',
    role: 'La toile tendue entre les deux coques et les traverses. L’équipage s’y tient et s’y déplace pour passer d’une coque à l’autre.',
    setting: S('Tension réglée à terre par le laçage : une toile détendue fatigue l’équipage et la structure.'),
  },
  beams: {
    name: 'Traverses',
    family: 'hull',
    role: 'Les deux tubes, avant et arrière, qui relient les coques et forment la plateforme. Le mât repose sur la traverse avant ; le rail d’écoute est sur la traverse arrière.',
  },
  'tiller-crossbar': {
    name: 'Barre de liaison',
    family: 'hull',
    role: 'La barre transversale qui relie les barres des deux safrans pour qu’ils tournent ensemble. Le stick est articulé en son milieu.',
  },

  // ---------- mâture (espars) ----------
  mast: {
    name: 'Mât',
    family: 'spars',
    role: 'L’espar vertical qui porte la grand-voile, et le foc quand il y en a un. En se cintrant, il aplatit la voile quand le vent monte.',
  },
  boom: {
    name: 'Bôme',
    family: 'spars',
    role: 'L’espar horizontal articulé au mât, le long duquel est tenu le bas de la grand-voile. Elle passe d’un bord à l’autre aux virements et aux empannages : attention à la tête !',
  },
  sprit: {
    name: 'Livarde',
    family: 'spars',
    role: 'La perche en diagonale qui part du bas du mât et pousse le coin supérieur arrière de la voile (le pic). Elle donne sa forme à tout le haut de la voile.',
  },
  bowsprit: {
    name: 'Bout-dehors',
    family: 'spars',
    role: 'L’espar qui sort à l’avant de l’étrave pour amurer le gennaker loin devant le foc.',
  },

  // ---------- gréement dormant ----------
  forestay: {
    name: 'Étai',
    family: 'standing',
    role: 'Le câble qui retient le mât vers l’avant, du haut du mât jusqu’à l’avant du bateau. Avec les haubans, il fixe la position du mât.',
    setting: S(
      'Sa longueur, avec celle des haubans, fixe la quête du mât (son inclinaison vers l’arrière) : réglage à terre.',
    ),
  },
  shrouds: {
    name: 'Haubans',
    family: 'standing',
    role: 'Les câbles qui tiennent le mât sur les côtés, du haut du mât jusqu’aux bords du bateau. Ils l’empêchent de tomber sous la poussée de la voile.',
    setting: S('Longueur réglée à terre : elle fixe la quête du mât et la tension du gréement.'),
  },
  bridle: {
    name: 'Pattes d’oie',
    family: 'standing',
    role: 'Les deux câbles en V qui relient le bas de l’étai aux étraves des deux coques.',
    setting: S('Leur longueur participe à la quête du mât : réglage à terre.'),
  },
  trapeze: {
    name: 'Trapèze',
    family: 'standing',
    role: 'Un câble accroché en haut du mât, terminé par un anneau qu’on accroche au harnais. Debout sur le bord de la coque, le marin sort tout le corps pour faire contrepoids.',
  },

  // ---------- gréement courant ----------
  mainsheet: {
    name: 'Écoute de grand-voile',
    family: 'running',
    role: 'Le cordage qui borde (rapproche de l’axe) ou choque (relâche) la grand-voile. C’est le premier réglage du barreur : bordée au près, choquée au portant.',
    setting: D(
      'En permanence : on borde tant que la voile faseye, on choque dans les risées pour garder le bateau à plat.',
    ),
  },
  vang: {
    name: 'Hale-bas',
    family: 'running',
    role: 'Le palan entre le bas du mât et la bôme, qui empêche la bôme de remonter. Il tend la chute de la grand-voile et tient sa forme, surtout au portant.',
    setting: D(
      'Bien tendu dans la brise pour cintrer le mât et aplatir la voile ; relâché par petit temps pour lui garder du creux.',
    ),
  },
  outhaul: {
    name: 'Étarqueur de bordure',
    family: 'running',
    role: 'Le cordage qui tire le point d’écoute vers le bout de la bôme. Il règle le creux du bas de la voile.',
    setting: D(
      'Tendu au près dans la brise pour aplatir la voile ; relâché par petit temps et au portant pour plus de puissance.',
    ),
  },
  'main-halyard': {
    name: 'Drisse de grand-voile',
    family: 'running',
    role: 'Le cordage qui hisse la grand-voile en haut du mât.',
    setting: S('On hisse à terre jusqu’en haut et on bloque : on n’y touche plus en navigation.'),
  },
  cunningham: {
    name: 'Cunningham',
    family: 'running',
    role: 'Le palan qui tire le guindant vers le bas, juste au-dessus du point d’amure. Il ramène le creux vers l’avant et ouvre le haut de la voile.',
    setting: D('Tendu dans la brise pour aplatir et déventer le haut de la voile ; relâché par petit temps.'),
  },
  'sprit-snotter': {
    name: 'Étarqueur de livarde',
    family: 'running',
    role: 'Le petit palan, le long du mât, qui pousse le bas de la livarde vers le haut et tend la diagonale de la voile, du pic au point d’amure.',
    setting: S('Réglé à terre : juste assez tendu pour effacer les plis qui partent du pic, sans en créer d’autres.'),
  },
  traveller: {
    name: 'Traveller',
    family: 'running',
    role: 'Le bout tendu en travers de l’arrière du pont, sur lequel coulisse la poulie basse de l’écoute. Il laisse le palan d’écoute suivre la bôme d’un bord à l’autre.',
    setting: S('Tension réglée avant de partir, en général bien tendu pour que la poulie reste basse.'),
  },
  'jib-sheet': {
    name: 'Écoute de foc',
    family: 'running',
    role: 'Le cordage qui borde ou choque le foc, une écoute de chaque bord : on règle celle sous le vent.',
    setting: D(
      'En permanence : bordée au près jusqu’à ce que les penons du foc filent ensemble, choquée dès qu’on abat.',
    ),
  },
  'gennaker-halyard': {
    name: 'Drisse de gennaker',
    family: 'running',
    role: 'Le cordage qui hisse le gennaker hors de sa chaussette jusqu’en haut du mât.',
  },
  'gennaker-sheet': {
    name: 'Écoutes de gennaker',
    family: 'running',
    role: 'Les deux cordages qui règlent le gennaker, un de chaque bord. On travaille celle sous le vent ; l’autre reste molle.',
    setting: D('En permanence au portant : on choque jusqu’à voir le guindant friser, puis on reborde un peu.'),
  },

  // ---------- voilure ----------
  mainsail: {
    name: 'Grand-voile',
    family: 'sails',
    role: 'La voile principale, tenue par le mât et la bôme. C’est elle qui transforme la force du vent en force propulsive.',
  },
  head: {
    name: 'Têtière',
    family: 'sails',
    role: 'La plaque rigide cousue dans le coin supérieur de la voile, qui répartit l’effort de la drisse.',
  },
  luff: {
    name: 'Guindant',
    family: 'sails',
    role: 'Le bord avant de la voile, le long du mât. C’est par là que le vent attaque la voile.',
  },
  leech: {
    name: 'Chute',
    family: 'sails',
    role: 'Le bord arrière de la voile, libre, par où l’air s’échappe. Ses penons montrent si la voile est trop bordée.',
  },
  foot: {
    name: 'Bordure',
    family: 'sails',
    role: 'Le bord inférieur de la voile, le long de la bôme.',
  },
  'head-corner': {
    name: 'Point de drisse',
    family: 'sails',
    role: 'Le coin supérieur de la voile, celui qu’on hisse en haut du mât.',
  },
  tack: {
    name: 'Point d’amure',
    family: 'sails',
    role: 'Le coin inférieur avant de la voile, fixé au pied du mât.',
  },
  clew: {
    name: 'Point d’écoute',
    family: 'sails',
    role: 'Le coin inférieur arrière de la voile, au bout de la bôme ; c’est sur lui que tire l’étarqueur de bordure.',
  },
  peak: {
    name: 'Point de pic',
    family: 'sails',
    role: 'Le coin supérieur arrière de la voile, où s’appuie le haut de la livarde.',
  },
  battens: {
    name: 'Lattes',
    family: 'sails',
    role: 'Des baguettes souples glissées dans des goussets, qui soutiennent l’arrière de la voile et lui gardent un profil régulier.',
  },
  window: {
    name: 'Fenêtre',
    family: 'sails',
    role: 'Le panneau transparent dans la voile, pour voir les bateaux cachés sous le vent et éviter les collisions.',
  },
  telltales: {
    name: 'Penons',
    family: 'sails',
    role: 'Des brins de laine ou de ruban fixés sur la voile, qui montrent l’écoulement de l’air. Voile bien réglée : ils filent à l’horizontale des deux côtés.',
  },
  'sail-ties': {
    name: 'Garcettes',
    family: 'sails',
    role: 'Les petits liens qui attachent le guindant au mât et la bordure à la bôme, à intervalles réguliers.',
    setting: S(
      'Nouées à terre, toutes avec le même petit écart entre la voile et l’espar : trop serrées, elles déforment la voile.',
    ),
  },
  jib: {
    name: 'Foc',
    family: 'sails',
    role: 'La voile d’avant, établie entre l’avant du bateau et le mât. Elle accélère l’air le long de la grand-voile et aide le bateau à abattre.',
  },
  gennaker: {
    name: 'Gennaker',
    family: 'sails',
    role: 'Une grande voile d’avant asymétrique, en tissu léger, pour les allures portantes. Elle est amurée au bout du bout-dehors.',
  },

  // ---------- accastillage ----------
  blocks: {
    name: 'Poulies',
    family: 'fittings',
    role: 'Des réas montés dans une chape, qui guident les cordages et démultiplient l’effort dans les palans.',
  },
  'cam-cleats': {
    name: 'Taquets coinceurs',
    family: 'fittings',
    role: 'Des mâchoires crantées qui bloquent un cordage sans nœud : on le coince en tirant vers le bas, on le libère en tirant vers le haut.',
  },
  shackles: {
    name: 'Manilles',
    family: 'fittings',
    role: 'Des pièces métalliques en U fermées par un axe vissé, pour relier un câble, une poulie ou une voile à une ferrure. On vérifie qu’elles sont serrées avant de partir.',
  },
  'mast-step': {
    name: 'Emplanture',
    family: 'fittings',
    role: 'Le logement où repose le pied du mât.',
  },
  'rudder-fittings': {
    name: 'Ferrures de safran',
    family: 'fittings',
    role: 'Les aiguillots (axes) et les fémelots (anneaux) qui articulent le safran sur le tableau arrière. Un clip empêche le safran de se décrocher au chavirage.',
  },
  'shroud-adjusters': {
    name: 'Cadènes et ridoirs',
    family: 'fittings',
    role: 'Les cadènes sont les ferrures du bord où s’accrochent les haubans ; les ridoirs permettent d’ajuster la longueur des haubans.',
    setting: S('Réglage à terre : on change de trou ou de longueur pour régler la quête et la tension du gréement.'),
  },
  'traveller-car': {
    name: 'Chariot d’écoute et rail',
    family: 'fittings',
    role: 'Le rail sur la traverse arrière et le chariot qui y coulisse, où est fixée la poulie basse de l’écoute. Il règle l’angle de la bôme sans changer la tension de la chute.',
    setting: D(
      'Au près, chariot au centre ou presque ; on le laisse filer sous le vent dans la brise et aux allures portantes.',
    ),
  },
  'jib-cars': {
    name: 'Chariots de foc',
    family: 'fittings',
    role: 'Les petits chariots sur la traverse avant qui guident l’écoute de foc : leur position règle l’ouverture du foc.',
    setting: D('Rapprochés de l’axe au près, écartés vers l’extérieur dès qu’on abat.'),
  },
  'rotation-limiter': {
    name: 'Limiteur de rotation',
    family: 'fittings',
    role: 'La butée au pied du mât qui limite l’angle dont le mât peut pivoter.',
    setting: S('Réglé à terre selon la force du vent : il fixe la rotation maximale du mât.'),
  },
  'gennaker-chute': {
    name: 'Chaussette',
    family: 'fittings',
    role: 'La poche en toile où l’on range le gennaker affalé. Un bout de rappel qui la traverse y ramène la voile.',
  },
} satisfies Record<string, ElementDef>;

export type ElementId = keyof typeof CATALOGUE;
