// Familles d'éléments (voir docs/beta/cadrage.md) : une couleur par famille, définie dans styles.css
// (variables --fam-hull, --fam-spars…).
import type { FamilyId } from './types';

export const FAMILY_IDS: readonly FamilyId[] = ['hull', 'spars', 'standing', 'running', 'sails', 'fittings'];

export const FAMILIES: Record<FamilyId, { name: string }> = {
  hull: { name: 'Coque et appendices' },
  spars: { name: 'Mâture (espars)' },
  standing: { name: 'Gréement dormant' },
  running: { name: 'Gréement courant' },
  sails: { name: 'Voilure' },
  fittings: { name: 'Accastillage' },
};

export function isFamilyId(v: unknown): v is FamilyId {
  return typeof v === 'string' && (FAMILY_IDS as readonly string[]).includes(v);
}
