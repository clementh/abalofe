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

export interface Conseil {
  /** position conseillée de chaque équipier (même ordre que l'équipage) */
  positions: { x: number; y: number }[];
  /** gîte visée (rad, signe du modèle) */
  gite: number;
  /** vrai si même au maximum du rappel ou du trapèze le poids ne suffit pas */
  limite: boolean;
  /** résumé en français, pour le panneau d'explication */
  resume: string;
}

const GITE_VOL = 4 * DEG;

export function advise(st: State, b: Boat, crew: readonly CrewMember[], env: Env): Conseil {
  const mC = crew.reduce((s, c) => s + c.masse, 0);
  const mT = b.masse + mC;
  const centre = crew.map((c) => ({ ...c, y: 0 }));
  const at = (phi: number) => forces({ ...st, phi, p: 0, f: null }, b, centre, env, 0);

  // Gîte visée
  const f0 = at(0);
  let gite = 0;
  if (b.type === 'cata') {
    const mMax0 = G * (b.masse * (b.B / 2) + (mC * b.B) / 2);
    if (Math.abs(f0.Mheel) > 0.75 * mMax0) gite = -f0.sgn * GITE_VOL; // la coque au vent vole
  }
  const f = gite === 0 ? f0 : at(gite);
  // Mhull à gîte nulle vaut 0 : l'équipage compense seul la voile.
  const momentRequis = -(f.Mheel + (gite === 0 ? 0 : f.Mhull)) / (G * Math.cos(gite));
  const yVoulu = momentRequis / mC;
  const y = clamp(yVoulu, -b.lim.yMax, b.lim.yMax);
  const limite = Math.abs(yVoulu) > b.lim.yMax + 1e-9;

  // Assiette : décaler le centre de gravité de xo demande de déplacer l'équipage de xo · mT / mC
  const dx = (f.xo * mT) / mC;
  const positions = crew.map((c, i) => ({
    x: clamp((b.equipage[i]?.x ?? c.x) + dx, b.lim.xMin, b.lim.xMax),
    y,
  }));

  return { positions, gite, limite, resume: resume(b, y, f.sgn, f.xo, gite, limite) };
}

function resume(b: Boat, y: number, sgn: 1 | -1, xo: number, gite: number, limite: boolean): string {
  const ay = Math.abs(y);
  const cote = y * sgn > 0 ? 'au vent' : 'sous le vent';
  const lateral =
    ay < 0.12
      ? 'au centre'
      : ay <= b.lim.yAssis
        ? `assis ${cote}`
        : ay <= b.lim.yRappel + 1e-9
          ? `au rappel ${cote}`
          : `au trapèze ${cote}`;
  const assiette = Math.abs(xo) < 0.02 * b.L ? 'assiette neutre' : xo > 0 ? 'poids un peu devant' : 'poids derrière';
  const qui = b.equipage.length > 1 ? 'Équipage' : 'Barreur';
  let txt = `${qui} ${lateral}, ${assiette}`;
  if (gite !== 0) txt += ', une coque qui vole au ras de l’eau';
  if (limite) txt += '. Même à fond, le poids ne suffit plus : choque ou lofe pour soulager.';
  return txt + (limite ? '' : '.');
}
