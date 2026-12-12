// Position conseillée de l'équipage : celle qui fait aller le bateau vite et droit dans les conditions du moment.
//
// - Latéralement : on cherche l'équilibre des moments de roulis à la gîte visée. Un dériveur se mène à plat. Un
//   catamaran se mène à plat tant que la voile ne suffit pas à soulever une coque ; au-delà, on vise une coque qui
//   vole juste au ras de l'eau (4° de gîte), l'allure la plus rapide.
// - Longitudinalement : on place le centre de gravité à l'assiette optimale du modèle (devant par petit temps,
//   derrière dans la brise au portant).
// Le conseil répartit le moment nécessaire à parts égales entre les équipiers (même position latérale).
import type { CrewMember } from '../boats/boats';
import { clamp, DEG, forces, G, type Boat, type Env, type State } from '../physics/model';

export interface Advice {
  /** position conseillée de chaque équipier (même ordre que l'équipage) */
  positions: { x: number; y: number }[];
  /** gîte visée (rad, signe du modèle) */
  heel: number;
  /** vrai si même au maximum du rappel ou du trapèze le poids ne suffit pas */
  saturated: boolean;
  /** résumé en français, pour le panneau d'explication */
  summary: string;
}

const FLYING_HEEL = 4 * DEG;

export function advise(st: State, b: Boat, crew: readonly CrewMember[], env: Env): Advice {
  const mC = crew.reduce((s, c) => s + c.mass, 0);
  const mT = b.hullMass + mC;
  const centred = crew.map((c) => ({ ...c, y: 0 }));
  const at = (phi: number) => forces({ ...st, phi, p: 0, f: null }, b, centred, env, 0);

  // Gîte visée
  const f0 = at(0);
  let heel = 0;
  if (b.type === 'catamaran') {
    const mMax0 = G * (b.hullMass * (b.B / 2) + (mC * b.B) / 2);
    if (Math.abs(f0.Mheel) > 0.75 * mMax0) heel = -f0.sgn * FLYING_HEEL; // la coque au vent vole
  }
  const f = heel === 0 ? f0 : at(heel);
  // Mhull à gîte nulle vaut 0 : l'équipage compense seul la voile.
  const requiredMoment = -(f.Mheel + (heel === 0 ? 0 : f.Mhull)) / (G * Math.cos(heel));
  const yWanted = requiredMoment / mC;
  const y = clamp(yWanted, -b.lim.yMax, b.lim.yMax);
  const saturated = Math.abs(yWanted) > b.lim.yMax + 1e-9;

  // Assiette : décaler le centre de gravité de xo demande de déplacer l'équipage de xo · mT / mC
  const dx = (f.xo * mT) / mC;
  const positions = crew.map((c, i) => ({
    x: clamp((b.crew[i]?.x ?? c.x) + dx, b.lim.xMin, b.lim.xMax),
    y,
  }));

  return { positions, heel, saturated, summary: summarise(b, y, f.sgn, f.xo, heel, saturated) };
}

function summarise(b: Boat, y: number, sgn: 1 | -1, xo: number, heel: number, saturated: boolean): string {
  const ay = Math.abs(y);
  const sideWord = y * sgn > 0 ? 'au vent' : 'sous le vent';
  const lateral =
    ay < 0.12
      ? 'au centre'
      : ay <= b.lim.ySeated
        ? `assis ${sideWord}`
        : ay <= b.lim.yHiking + 1e-9
          ? `au rappel ${sideWord}`
          : `au trapèze ${sideWord}`;
  const trim = Math.abs(xo) < 0.02 * b.L ? 'assiette neutre' : xo > 0 ? 'poids un peu devant' : 'poids derrière';
  const who = b.crew.length > 1 ? 'Équipage' : 'Barreur';
  let txt = `${who} ${lateral}, ${trim}`;
  if (heel !== 0) txt += ', une coque qui vole au ras de l’eau';
  if (saturated) txt += '. Même à fond, le poids ne suffit plus : choque ou lofe pour soulager.';
  return txt + (saturated ? '' : '.');
}
