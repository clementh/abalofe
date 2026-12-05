// « Marins » automatiques utilisés par les tests : ils jouent comme un bon équipier.
import type { CrewMember } from '../../src/boats/boats';
import { clamp, DEG, KN, newState, prepare, step, wrap, type Boat, type State } from '../../src/physics/model';
import type { BoatId } from '../../src/boats/boats';
import { makeBuoys, MODES, type ModeId } from '../../src/game/modes';

export type Controller = (st: State, crew: CrewMember[], b: Boat) => void;

/** Fait du rappel pour garder le bateau à plat (régulateur PID sur la gîte). */
export function hiker(): Controller {
  let yI = 0;
  return (st, crew, b) => {
    yI = clamp(yI - (1.5 * st.phi) / 60, -b.lim.yMax, b.lim.yMax);
    for (const m of crew) m.y = clamp(yI - 4 * st.phi - 1.2 * st.p, -b.lim.yMax, b.lim.yMax);
  };
}

export interface RunOptions {
  psi?: number;
  tws?: number;
  secs?: number;
  delta?: number;
  ctrl?: Controller;
  /** barre automatique pour tenir le cap de départ */
  holdCourse?: boolean;
}

export function run(id: BoatId, o: RunOptions = {}) {
  const b = prepare(id);
  const crew = b.equipage.map((c) => ({ ...c }));
  const psi = o.psi ?? 90;
  const st = newState(psi);
  st.v = b.vRefKn * KN * 0.8;
  for (let t = 0; t < (o.secs ?? 20); t += 1 / 60) {
    o.ctrl?.(st, crew, b);
    const delta = o.holdCourse ? clamp(wrap(psi * DEG - st.psi) * 2 - st.r * 0.5, -0.6, 0.6) : (o.delta ?? 0);
    step(st, b, crew, { tws: (o.tws ?? 10) * KN }, delta, 1 / 60);
    if (st.chavire) break;
  }
  return { st, b, crew };
}

/** Joue un défi sans safran : ne dirige qu'avec la gîte et l'assiette. */
export function weightOnlyBot(id: BoatId, mode: ModeId, maxSecs = 400) {
  const b = prepare(id);
  const crew = b.equipage.map((c) => ({ ...c }));
  const st = newState(MODES[mode].psi);
  st.v = b.vRefKn * KN * 0.6;
  const buoys = makeBuoys(mode, b.L);
  let i = 0;
  let yI = 0;
  for (let t = 0; t < maxSecs && i < buoys.length; t += 1 / 60) {
    const bu = buoys[i]!;
    let tgt = Math.atan2(bu.x - st.x, bu.y - st.y);
    if (mode === 'pres') tgt = Math.min(tgt, -42 * DEG); // ne pas pincer au-dessus du près
    const err = wrap(tgt - st.psi);
    const phiT = clamp(-(err * 2.5 - st.r) / b.kGite, -18 * DEG, 18 * DEG);
    const e = st.phi - phiT;
    yI = clamp(yI - (1.5 * e) / 60, -b.lim.yMax, b.lim.yMax);
    const sgn = st.f ? st.f.sgn : 1;
    const dx = clamp(sgn * err * 0.6 * b.L, -0.25 * b.L, 0.2 * b.L); // lofer = poids devant
    crew.forEach((m, k) => {
      m.y = clamp(yI - 4 * e - 1.2 * st.p, -b.lim.yMax, b.lim.yMax);
      m.x = clamp((b.equipage[k]?.x ?? 0) + dx, b.lim.xMin, b.lim.xMax);
    });
    step(st, b, crew, { tws: MODES[mode].tws * KN }, 0, 1 / 60);
    if (st.chavire) return { ok: false, passed: i, chavire: st.chavire };
    if (Math.hypot(st.x - bu.x, st.y - bu.y) < bu.r) i++;
  }
  return { ok: i === buoys.length, passed: i, temps: st.t };
}
