// Records locaux (un navigateur, un joueur). Le stockage peut être indisponible : on ne plante jamais.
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
