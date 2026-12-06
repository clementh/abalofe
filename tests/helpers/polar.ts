// Navigation établie à une allure donnée : un marin fait du rappel pour rester à plat et barre pour tenir le cap.
import type { BoatId } from '../../src/boats/boats';
import { clamp, DEG, KN, newState, prepare, step, wrap } from '../../src/physics/model';

export interface PointPolaire {
  /** vitesse (nœuds) */
  v: number;
  /** gîte (degrés, signe du modèle) */
  phi: number;
  /** rappel utilisé : position latérale / position maximale (côté au vent > 0) */
  rappel: number;
  /** barre nécessaire pour tenir le cap (degrés) ; > 0 = vers le vent (lofer), < 0 = abattre */
  barreVersLeVent: number;
  chavire: string | null;
}

/** Tribord amure (vent de tribord) : cap = -twa. */
export function sail(id: BoatId, tws: number, twa: number, secs = 60): PointPolaire {
  const b = prepare(id);
  const crew = b.equipage.map((c) => ({ ...c }));
  const psi = -twa;
  const st = newState(psi);
  st.v = 1;
  let yI = 0;
  let delta = 0;
  for (let t = 0; t < secs; t += 1 / 60) {
    yI = clamp(yI - (1.5 * st.phi) / 60, -b.lim.yMax, b.lim.yMax);
    for (const m of crew) m.y = clamp(yI - 4 * st.phi - 1.2 * st.p, -b.lim.yMax, b.lim.yMax);
    delta = clamp(wrap(psi * DEG - st.psi) * 2 - st.r * 0.5, -0.6, 0.6);
    step(st, b, crew, { tws: tws * KN }, delta, 1 / 60);
    if (st.chavire) break;
  }
  return {
    v: st.v / KN,
    phi: st.phi / DEG,
    rappel: (crew[0]?.y ?? 0) / b.lim.yMax,
    barreVersLeVent: delta / DEG, // tribord amure : lofer = tourner vers tribord = delta > 0
    chavire: st.chavire,
  };
}
