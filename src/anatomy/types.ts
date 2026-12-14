// Types de l'anatomie des bateaux (module « Comprendre ») : données pures, sans DOM.
//
// Repères (mètres) :
// - vue de dessus : [x, y], x > 0 vers l'avant depuis le milieu de la coque, y > 0 vers tribord ;
// - vue de côté (le bateau vu depuis tribord, étrave à droite) : [x, z], z > 0 vers le haut depuis la flottaison ;
// - vue 3D : [x, y, z], mêmes axes.
import type { BoatId } from '../boats/boats';

export type FamilyId = 'hull' | 'spars' | 'standing' | 'running' | 'sails' | 'fittings';
export type ViewId = 'top' | 'side';
export type Point = readonly [number, number];
export type P3 = readonly [number, number, number];
/** triangle : indices de trois sommets d'un maillage */
export type Tri = readonly [number, number, number];

/** Forme élémentaire d'un schéma, en mètres dans le repère de la vue. */
export type Shape =
  /** ligne brisée (cordage, câble, bord de voile…) */
  | { kind: 'line'; points: readonly Point[] }
  /** surface fermée, éventuellement percée (pont autour du cockpit) */
  | { kind: 'area'; points: readonly Point[]; holes?: readonly (readonly Point[])[] }
  /** petite pièce ponctuelle (poulie, manille, coin de voile) */
  | { kind: 'dot'; at: Point; r: number }
  /**
   * mousqueton au bout d'un fil (trapèze) : accroché en at, pendant dans la direction dir (vecteur unitaire), de
   * longueur len ; dessiné assez grand pour rester visible quel que soit le zoom
   */
  | { kind: 'clip'; at: Point; dir: Point; len: number };

export interface ElementView {
  shapes: readonly Shape[];
  /** invisible dans cette vue (caché par la coque, sous l'eau, sous la bôme…) : dessiné en pointillé */
  hidden?: boolean;
  /** point d'attache de l'étiquette ; par défaut, calculé à partir des formes */
  anchor?: Point;
}

/** Volume élémentaire de la vue 3D, en mètres dans le repère du bateau. */
export type Solid =
  /** tube le long d'une ligne brisée (cordage, câble, espar, latte) ; rayon par défaut selon la famille */
  | { kind: 'tube'; points: readonly P3[]; r?: number }
  /** maillage de triangles (coque, voile, safran…) ; flat : surface mince, comme une voile ou un trampoline */
  | { kind: 'mesh'; vertices: readonly P3[]; faces: readonly Tri[]; flat?: boolean }
  /** petite pièce ponctuelle (poulie, manille, coin de voile) */
  | { kind: 'ball'; at: P3; r: number }
  /** mousqueton au bout d'un fil (trapèze) : accroché en at, dans la direction dir (unitaire), de longueur len */
  | { kind: 'clip'; at: P3; dir: P3; len: number };

export interface ElementModel {
  solids: readonly Solid[];
  /** point d'attache du nom flottant ; par défaut, le point du volume le plus proche de son centre */
  anchor?: P3;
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
  /** volume de la vue 3D, issu des mêmes cotes que les schémas */
  model: ElementModel;
  /** textes et dessins pas encore relus par un moniteur */
  toValidate: boolean;
}

export interface BoatAnatomy {
  boatId: BoatId;
  elements: readonly AnatomyElement[];
  /** phrase explicative pour chaque famille sans élément sur ce bateau */
  emptyFamilies: Partial<Record<FamilyId, string>>;
}
