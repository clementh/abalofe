// Records locaux (un navigateur, un joueur). Le stockage peut être indisponible : on ne plante jamais.
import { BOAT_IDS, type BoatId } from '../boats/boats';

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

// Navigation : dernier module ouvert, bateau choisi (partagé par les deux modules) et vue du schéma.
const NAV = 'abalofe-nav';

export type ModuleId = 'play' | 'understand';
export type DiagramView = 'top' | 'side';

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
    view: o.view === 'side' ? 'side' : 'top',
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
