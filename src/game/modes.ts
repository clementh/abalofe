// Modes de jeu et défis. Les parcours sont exprimés en longueurs de bateau,
// pour que chaque support ait la même difficulté relative.
import { DEG } from '../physics/model';

export type ModeId = 'libre' | 'slalom' | 'pres' | 'parcours';
export type Barre = 'libre' | 'bloquee' | 'penalisee';

export interface Mode {
  nom: string;
  /** cap de départ (degrés) */
  psi: number;
  /** vent proposé (nœuds) */
  tws: number;
  barre: Barre;
}

export interface Buoy {
  x: number;
  y: number;
  /** rayon de validation (m) */
  r: number;
}

export const MODES: Record<ModeId, Mode> = {
  libre: { nom: 'Navigation libre', psi: 90, tws: 10, barre: 'libre' },
  slalom: { nom: 'Défi 1 · Slalom au travers sans safran', psi: 90, tws: 8, barre: 'bloquee' },
  pres: { nom: 'Défi 2 · Tenir le près sans safran', psi: -45, tws: 9, barre: 'bloquee' },
  parcours: { nom: 'Défi 3 · Parcours, barre pénalisée', psi: -45, tws: 11, barre: 'penalisee' },
};

export const MODE_IDS = Object.keys(MODES) as ModeId[];

/** Secondes de pénalité par degré·seconde de barre (défi 3). */
export const PENALITE_BARRE = 0.05;

export function makeBuoys(mode: ModeId, L: number): Buoy[] {
  switch (mode) {
    case 'slalom':
      return [1, 2, 3, 4, 5, 6].map((i) => ({ x: 14 * i * L, y: (i % 2 ? 2.5 : -2.5) * L, r: 2.5 * L }));
    case 'pres':
      return [12, 24, 36, 48].map((d) => ({
        x: d * L * Math.sin(-42 * DEG),
        y: d * L * Math.cos(-42 * DEG),
        r: 3 * L,
      }));
    case 'parcours':
      return [
        { x: 0, y: 30 * L },
        { x: 22 * L, y: 14 * L },
        { x: 0, y: -2 * L },
      ].map((p) => ({ ...p, r: 2.5 * L }));
    case 'libre':
      return [];
  }
}

/** Score d'un défi (s) : temps, plus la pénalité de barre si le mode l'impose. rudUse en degrés·secondes. */
export function score(mode: ModeId, temps: number, rudUse: number): number {
  return temps + (MODES[mode].barre === 'penalisee' ? rudUse * PENALITE_BARRE : 0);
}
