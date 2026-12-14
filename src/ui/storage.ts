// Records locaux (un navigateur, un joueur). Le stockage peut être indisponible : on ne plante jamais.
import { isFamilyId } from '../anatomy/families';
import type { FamilyId } from '../anatomy/types';
import { BOAT_IDS, type BoatId } from '../boats/boats';
import { isToolId, type ToolId } from '../render/tools';

const KEY = 'abalofe-records';

export function loadBest(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof v !== 'object' || v === null) return {};
    return Object.fromEntries(
      Object.entries(v).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])),
    );
  } catch {
    return {};
  }
}

export function saveBest(best: Record<string, number>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(best));
  } catch {
    // stockage refusé (navigation privée, cadre isolé) : le record vaut pour la session
  }
}

const PREF = 'abalofe-prefs';

export interface Prefs {
  advice: boolean;
  /** vecteurs de forces sur le plan du bateau */
  forceVectors: boolean;
}

export function loadPrefs(): Prefs {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PREF) ?? '{}');
    const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
    return { advice: o.advice === true, forceVectors: o.forceVectors === true };
  } catch {
    return { advice: false, forceVectors: false };
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(PREF, JSON.stringify(p));
  } catch {
    // préférence non mémorisée : sans conséquence
  }
}

// Navigation : dernier module ouvert, bateau choisi (partagé par les deux modules) et vue (schémas ou 3D).
const NAV = 'abalofe-nav';

export type ModuleId = 'play' | 'understand';
/** vue du module Comprendre : schéma de dessus, de côté, ou vue 3D */
export type DiagramView = 'top' | 'side' | '3d';

export interface Nav {
  module: ModuleId | null;
  boat: BoatId;
  view: DiagramView;
}

/** Lit une navigation mémorisée ; toute valeur inattendue est remplacée par la valeur par défaut. */
export function parseNav(v: unknown): Nav {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  return {
    module: o.module === 'play' || o.module === 'understand' ? o.module : null,
    boat: typeof o.boat === 'string' && (BOAT_IDS as string[]).includes(o.boat) ? (o.boat as BoatId) : 'optimist',
    view: o.view === 'side' || o.view === '3d' ? o.view : 'top',
  };
}

export function loadNav(): Nav {
  try {
    return parseNav(JSON.parse(localStorage.getItem(NAV) ?? '{}'));
  } catch {
    return parseNav({});
  }
}

export function saveNav(n: Nav): void {
  try {
    localStorage.setItem(NAV, JSON.stringify(n));
  } catch {
    // navigation non mémorisée : sans conséquence
  }
}

// Préférences du module Comprendre : familles masquées et mode « Schéma seul ».
const UNDERSTAND = 'abalofe-understand';

export interface UnderstandPrefs {
  hiddenFamilies: FamilyId[];
  /** dessin seul : ni étiquettes, ni traits de rappel, ni pastilles */
  schemaOnly: boolean;
}

/** Lit les préférences mémorisées ; sans préférence, l'accastillage est masqué (petites pièces, à voir ensuite). */
export function parseUnderstandPrefs(v: unknown): UnderstandPrefs {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  const hiddenFamilies = Array.isArray(o.hiddenFamilies)
    ? [...new Set(o.hiddenFamilies.filter(isFamilyId))]
    : (['fittings'] as FamilyId[]);
  return { hiddenFamilies, schemaOnly: o.schemaOnly === true };
}

export function loadUnderstandPrefs(): UnderstandPrefs {
  try {
    return parseUnderstandPrefs(JSON.parse(localStorage.getItem(UNDERSTAND) ?? 'null'));
  } catch {
    return parseUnderstandPrefs(null);
  }
}

export function saveUnderstandPrefs(p: UnderstandPrefs): void {
  try {
    localStorage.setItem(UNDERSTAND, JSON.stringify(p));
  } catch {
    // préférence non mémorisée : sans conséquence
  }
}

// Outil du module Comprendre (Pointeur ou Main), mémorisé à part : Pointeur par défaut.
const TOOL = 'abalofe-tool';

export function parseTool(v: unknown): ToolId {
  return isToolId(v) ? v : 'pointer';
}

export function loadTool(): ToolId {
  try {
    return parseTool(localStorage.getItem(TOOL));
  } catch {
    return 'pointer';
  }
}

export function saveTool(t: ToolId): void {
  try {
    localStorage.setItem(TOOL, t);
  } catch {
    // préférence non mémorisée : sans conséquence
  }
}
