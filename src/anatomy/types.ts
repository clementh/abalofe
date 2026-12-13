// Types de l'anatomie des bateaux (module « Comprendre ») : données pures, sans DOM.
//
// Repères (mètres) :
// - vue de dessus : [x, y], x > 0 vers l'avant depuis le milieu de la coque, y > 0 vers tribord ;
// - vue de côté (le bateau vu depuis tribord, étrave à droite) : [x, z], z > 0 vers le haut depuis la flottaison.
import type { BoatId } from '../boats/boats';

export type FamilyId = 'hull' | 'spars' | 'standing' | 'running' | 'sails' | 'fittings';
export type ViewId = 'top' | 'side';
export type Point = readonly [number, number];

/** Forme élémentaire d'un schéma, en mètres dans le repère de la vue. */
export type Shape =
  /** ligne brisée (cordage, câble, bord de voile…) */
  | { kind: 'line'; points: readonly Point[] }
  /** surface fermée, éventuellement percée (pont autour du cockpit) */
  | { kind: 'area'; points: readonly Point[]; holes?: readonly (readonly Point[])[] }
  /** petite pièce ponctuelle (poulie, manille, coin de voile) */
  | { kind: 'dot'; at: Point; r: number };

export interface ElementView {
  shapes: readonly Shape[];
  /** invisible dans cette vue (caché par la coque, sous l'eau, sous la bôme…) : dessiné en pointillé */
  hidden?: boolean;
  /** point d'attache de l'étiquette ; par défaut, calculé à partir des formes */
  anchor?: Point;
}

export type SettingType = 'static' | 'dynamic';

export interface Setting {
  /** statique : à terre ; dynamique : en navigation (voir docs/beta/cadrage.md) */
  type: SettingType;
  text: string;
}

export interface AnatomyElement {
  /** identifiant (anglais), unique sur un bateau */
  id: string;
  /** nom affiché (français), unique sur un bateau */
  name: string;
  family: FamilyId;
  /** à quoi ça sert */
  role: string;
  /** comment on le règle, s'il se règle */
  setting?: Setting;
  /** particularité sur ce bateau */
  specific?: string;
  views: Record<ViewId, ElementView>;
  /** textes et dessins pas encore relus par un moniteur */
  toValidate: boolean;
}

export interface BoatAnatomy {
  boatId: BoatId;
  elements: readonly AnatomyElement[];
  /** phrase explicative pour chaque famille sans élément sur ce bateau */
  emptyFamilies: Partial<Record<FamilyId, string>>;
}
