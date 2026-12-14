// Outils du module « Comprendre » : Pointeur (viser et sélectionner) et Main (déplacer la vue). Ce que fait un
// glissé selon l'outil, le nombre de doigts et la vue ; raccourcis clavier. Fonctions pures, sans DOM.

export type ToolId = 'pointer' | 'hand';
export const TOOL_IDS: readonly ToolId[] = ['pointer', 'hand'];

export const isToolId = (v: unknown): v is ToolId => v === 'pointer' || v === 'hand';

/** Effet d'un glissé : rien, déplacer la vue (panoramique) ou tourner autour du bateau (3D). */
export type DragAction = 'none' | 'pan' | 'orbit';

export interface DragInput {
  /** nombre de doigts posés (1 pour la souris) */
  fingers: number;
  /** touche Maj enfoncée */
  shift: boolean;
  is3d: boolean;
}

/**
 * Pointeur : un doigt (ou la souris) vise et sélectionne, sans bouger la vue ; deux doigts font ce que fait la Main
 * (déplacer le schéma, tourner autour du bateau en 3D) en plus du pincement.
 * Main : glisser déplace le schéma, ou tourne autour du bateau en 3D (Maj + glisser ou deux doigts : déplacer).
 */
export function dragAction(tool: ToolId, i: DragInput): DragAction {
  if (i.fingers >= 2) {
    if (!i.is3d) return 'pan';
    return tool === 'pointer' ? 'orbit' : 'pan';
  }
  if (tool === 'pointer') return 'none';
  if (!i.is3d) return 'pan';
  return i.shift ? 'pan' : 'orbit';
}

/** Raccourcis : V pour le Pointeur, H pour la Main (comme dans les logiciels de dessin). */
export function toolForKey(key: string): ToolId | null {
  const k = key.toLowerCase();
  if (k === 'v') return 'pointer';
  if (k === 'h') return 'hand';
  return null;
}

/**
 * La barre d'espace maintenue passe-t-elle en Main ? Jamais dans un champ de saisie ; sur un bouton ou une case
 * (qu'Espace actionne au clavier), seulement si la souris est au-dessus de la vue.
 */
export function spaceGrabs(focus: 'text' | 'control' | 'other', pointerOverView: boolean): boolean {
  if (focus === 'text') return false;
  if (focus === 'control') return pointerOverView;
  return true;
}

/** Zone élargie autour des éléments fins (px) : plus large au doigt qu'à la souris ou au stylet. */
export function pickTolerance(pointerType: string): number {
  return pointerType === 'touch' ? 16 : 8;
}

/** Au-delà de ce déplacement (px), un appui est un glissé et non un clic. */
export const TAP_SLOP = 6;
