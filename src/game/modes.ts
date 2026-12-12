// Modes de jeu et défis. Les parcours sont exprimés en longueurs de bateau,
// pour que chaque support ait la même difficulté relative.
import { DEG } from '../physics/model';

export type ModeId = 'free' | 'slalom' | 'upwind' | 'course';
export type HelmRule = 'free' | 'locked' | 'penalised';

export interface Mode {
  name: string;
  /** cap de départ (degrés) */
  psi: number;
  /** vent proposé (nœuds) */
  tws: number;
  helm: HelmRule;
}

export interface Buoy {
  x: number;
  y: number;
  /** rayon de validation (m) */
  r: number;
}

export const MODES: Record<ModeId, Mode> = {
  free: { name: 'Navigation libre', psi: 90, tws: 10, helm: 'free' },
  slalom: { name: 'Défi 1 · Slalom au travers sans safran', psi: 90, tws: 8, helm: 'locked' },
  upwind: { name: 'Défi 2 · Tenir le près sans safran', psi: -45, tws: 9, helm: 'locked' },
  course: { name: 'Défi 3 · Parcours, barre pénalisée', psi: -45, tws: 11, helm: 'penalised' },
};

export const MODE_IDS = Object.keys(MODES) as ModeId[];

/** Secondes de pénalité par degré·seconde de barre (défi 3). */
export const HELM_PENALTY = 0.05;

export function makeBuoys(mode: ModeId, L: number): Buoy[] {
  switch (mode) {
    case 'slalom':
      return [1, 2, 3, 4, 5, 6].map((i) => ({ x: 14 * i * L, y: (i % 2 ? 2.5 : -2.5) * L, r: 2.5 * L }));
    case 'upwind':
      return [12, 24, 36, 48].map((d) => ({
        x: d * L * Math.sin(-42 * DEG),
        y: d * L * Math.cos(-42 * DEG),
        r: 3 * L,
      }));
    case 'course':
      return [
        { x: 0, y: 30 * L },
        { x: 22 * L, y: 14 * L },
        { x: 0, y: -2 * L },
      ].map((p) => ({ ...p, r: 2.5 * L }));
    case 'free':
      return [];
  }
}

/** Score d'un défi (s) : temps, plus la pénalité de barre si le mode l'impose. rudUse en degrés·secondes. */
export function score(mode: ModeId, time: number, rudUse: number): number {
  return time + (MODES[mode].helm === 'penalised' ? rudUse * HELM_PENALTY : 0);
}
