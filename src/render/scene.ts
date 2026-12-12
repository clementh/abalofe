// Types partagés par les fonctions de dessin, et préparation des canevas (HiDPI, redimensionnement).
import type { CrewMember } from '../boats/boats';
import type { Advice } from '../game/advice';
import type { Buoy } from '../game/modes';
import type { Boat, Forces, State } from '../physics/model';

export interface Palette {
  sea: string;
  sea2: string;
  ink: string;
  muted: string;
  panel: string;
  line: string;
  bg: string;
  luff: string;
  bear: string;
}

/** Tout ce qu'il faut pour dessiner une image : les fonctions de rendu ne lisent rien d'autre. */
export interface Scene {
  b: Boat;
  st: State;
  f: Forces;
  crew: readonly CrewMember[];
  sel: number;
  css: Palette;
  buoys: readonly Buoy[];
  idx: number;
  trail: readonly [number, number][];
  /** vent réel (nœuds) */
  tws: number;
  paused: boolean;
  /** horloge d'animation (s) */
  clock: number;
  reduceMotion: boolean;
  /** positions conseillées (lissées) à afficher, ou null si l'aide est désactivée */
  advice: Advice['positions'] | null;
  /** afficher les vecteurs de forces sur le plan du bateau */
  forceVectors: boolean;
}

export interface Surface {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
}

export const CREW_COL = ['#ffc928', '#ff5c8a'] as const;
export const BUOY_COL = '#ff6a1f';
export const crewColor = (i: number): string => CREW_COL[i % CREW_COL.length]!;

export function setupSurface(cv: HTMLCanvasElement): Surface {
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  const s: Surface = { cv, ctx, W: 0, H: 0 };
  const resize = new ResizeObserver(() => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    s.W = r.width;
    s.H = r.height;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  });
  resize.observe(cv);
  return s;
}

/** Résout les variables CSS (y compris light-dark()) en couleurs lisibles par le canevas. */
export function readPalette(probe: HTMLElement): Palette {
  const keys: (keyof Palette)[] = ['sea', 'sea2', 'ink', 'muted', 'panel', 'line', 'bg', 'luff', 'bear'];
  const out = {} as Palette;
  for (const k of keys) {
    probe.style.color = `var(--${k})`;
    out[k] = getComputedStyle(probe).color;
  }
  return out;
}
