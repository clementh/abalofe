// Modèle physique pédagogique : influence du poids de l'équipage sur la gîte, l'assiette et la route.
// Module pur, sans DOM : tout ce qui est ici se teste en Node. Équations et hypothèses : docs/model.md.
//
// Conventions :
// - repère monde : x vers l'est, y vers le nord (m) ; vent réel venant du nord ;
// - cap psi en radians, sens horaire depuis le nord ;
// - gîte phi > 0 : tribord dans l'eau ;
// - équipier : x > 0 vers l'avant, y > 0 vers tribord (m, depuis le centre du bateau) ;
// - tendances de route n* : sans dimension, > 0 = rotation horaire (vers tribord).
import { BOATS, type BoatId, type BoatSpec, type CrewMember } from '../boats/boats';

export const G = 9.81;
export const RHO_AIR = 1.2;
export const KN = 0.514444;
export const DEG = Math.PI / 180;

export interface Limits {
  xMin: number;
  xMax: number;
  /** |y| maximal assis dans le bateau */
  ySeated: number;
  /** |y| maximal au rappel */
  yHiking: number;
  /** |y| maximal (trapèze compris) */
  yMax: number;
}

export interface Boat extends BoatSpec {
  id: BoatId;
  /** centre de gravité longitudinal de référence (équipage à sa place par défaut) */
  xNeutral: number;
  lim: Limits;
  /** coefficients de traînée étalonnés */
  kH: number;
  kLin: number;
}

export interface Forces {
  mT: number;
  mC: number;
  xg: number;
  /** déplacement du centre de gravité par rapport à la position neutre (m) */
  xr: number;
  /** déplacement optimal pour ce vent et cette allure (m) */
  xo: number;
  aws: number;
  /** angle du vent apparent (rad), > 0 = vent venant de tribord */
  awa: number;
  /** angle du vent réel (rad) */
  twa: number;
  /** +1 : vent de tribord ; -1 : vent de bâbord */
  sgn: 1 | -1;
  /** fraction de voile choquée automatiquement (0 à 0,75) */
  eased: number;
  Fdrive: number;
  Fside: number;
  Mheel: number;
  Mcrew: number;
  Mhull: number;
  Klin: number;
  /** catamaran : une coque est sortie de l'eau */
  flying: boolean;
  nHelm: number;
  nHeel: number;
  nTrim: number;
  nIrons: number;
  R: number;
  trimF: number;
  heelF: number;
  /** risque d'enfournement (catamaran) ; > 1 : enfournement */
  risk: number;
}

/** capsize : dessalage (dériveur) ou chavirage (catamaran) ; pitchpole : enfournement */
export type Capsize = 'capsize' | 'pitchpole';

export interface State {
  x: number;
  y: number;
  psi: number;
  /** vitesse (m/s) */
  v: number;
  /** vitesse de lacet (rad/s) */
  r: number;
  phi: number;
  /** vitesse de roulis (rad/s) */
  p: number;
  t: number;
  capsized: Capsize | null;
  f: Forces | null;
}

export interface Env {
  /** vent réel (m/s) */
  tws: number;
}

// Coefficients de voile (réglage automatique) selon |AWA| en degrés.
const AWA_T = [0, 15, 25, 35, 45, 60, 90, 120, 150, 180];
const DRV_T = [-0.3, -0.2, 0.2, 0.55, 0.75, 0.85, 1.0, 1.05, 1.2, 1.25];
const SIDE_T = [0, 0.3, 0.9, 1.2, 1.15, 0.95, 0.6, 0.35, 0.15, 0];

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function interp(xs: readonly number[], ys: readonly number[], x: number): number {
  const n = xs.length;
  if (x <= xs[0]!) return ys[0]!;
  for (let i = 1; i < n; i++) {
    if (x <= xs[i]!) return lerp(ys[i - 1]!, ys[i]!, (x - xs[i - 1]!) / (xs[i]! - xs[i - 1]!));
  }
  return ys[n - 1]!;
}

/** Ramène un angle dans ]-π, π]. */
export function wrap(a: number): number {
  let r = (a + Math.PI) % (2 * Math.PI);
  if (r < 0) r += 2 * Math.PI;
  return r - Math.PI;
}

export function limits(b: BoatSpec): Limits {
  const seated = b.type === 'catamaran' ? b.B / 2 : b.B / 2 - 0.1;
  return {
    xMin: -0.42 * b.L,
    xMax: 0.22 * b.L,
    ySeated: seated,
    yHiking: seated + b.hiking,
    yMax: seated + Math.max(b.hiking, b.trapeze),
  };
}

/** Prépare un bateau : limites de l'équipage et étalonnage de la traînée (vRef au travers par 10 nœuds). */
export function prepare(id: BoatId): Boat {
  const spec = BOATS[id];
  const crew = spec.crew.map((c) => ({ ...c }));
  const mC = crew.reduce((s, c) => s + c.mass, 0);
  const xNeutral = crew.reduce((s, c) => s + c.mass * c.x, 0) / (spec.hullMass + mC);
  const v = spec.vRefKn * KN;
  const tws = 10 * KN;
  const aws = Math.hypot(v, tws);
  const awa = Math.atan2(v, tws) - Math.PI / 2;
  const fd = 0.5 * RHO_AIR * spec.sailArea * aws * aws * interp(AWA_T, DRV_T, Math.abs(awa) / DEG);
  const kLin = 2;
  return { ...spec, id, crew, xNeutral, lim: limits(spec), kLin, kH: (fd - kLin * v) / (v * v) };
}

export function newState(psiDeg = 90): State {
  return { x: 0, y: 0, psi: psiDeg * DEG, v: 1.0, r: 0, phi: 0, p: 0, t: 0, capsized: null, f: null };
}

/** Déplacement optimal du centre de gravité (m) : devant par petit temps, derrière dans la brise au portant. */
export function xOpt(b: BoatSpec, tws: number, awaDeg: number): number {
  let x: number;
  if (tws <= 3) x = 0.05;
  else if (tws <= 5) x = lerp(0.05, 0, (tws - 3) / 2);
  else x = 0;
  if (tws > 6) x = lerp(0, -0.07, clamp((tws - 6) / 2, 0, 1) * clamp((awaDeg - 70) / 40, 0, 1));
  return x * b.L;
}

/** Calcule toutes les grandeurs pour l'état courant ; utilisé aussi pour l'affichage pédagogique. */
export function forces(st: State, b: Boat, crew: readonly CrewMember[], env: Env, delta: number): Forces {
  const mC = crew.reduce((s, c) => s + c.mass, 0);
  const mT = b.hullMass + mC;
  const xg = crew.reduce((s, c) => s + c.mass * c.x, 0) / mT;
  const xr = xg - b.xNeutral;
  const my = crew.reduce((s, c) => s + c.mass * c.y, 0);
  const tws = env.tws;

  // Vent apparent
  const awx = -st.v * Math.sin(st.psi);
  const awy = -tws - st.v * Math.cos(st.psi);
  const aws = Math.hypot(awx, awy);
  const awa = wrap(Math.atan2(-awx, -awy) - st.psi);
  const a = Math.abs(awa) / DEG;
  const sgn: 1 | -1 = awa >= 0 ? 1 : -1;
  const twa = wrap(-st.psi);

  // Voile : choque automatiquement si le bateau gîte trop sous le vent
  const cphi = Math.cos(st.phi);
  const leewardHeel = -sgn * st.phi;
  const easeStart = (b.type === 'catamaran' ? 12 : 18) * DEG;
  const eased = clamp((leewardHeel - easeStart) / (15 * DEG), 0, 0.75);
  const q = 0.5 * RHO_AIR * b.sailArea * aws * aws * (1 - eased) * cphi * cphi;
  const cS = interp(AWA_T, SIDE_T, a);
  const Fdrive = q * interp(AWA_T, DRV_T, a);
  const Fside = q * cS;

  // Moments de roulis (N·m)
  const Mheel = -sgn * Fside * b.hCE * cphi;
  const Mcrew = G * my * cphi;
  let Mhull: number;
  let Klin: number;
  let flying = false;
  if (b.type === 'catamaran') {
    const ap = Math.abs(st.phi);
    const hCG = b.hCG ?? 0.5;
    const Mmax = G * (b.hullMass * ((b.B / 2) * Math.cos(ap) - hCG * Math.sin(ap)) + ((mC * b.B) / 2) * Math.cos(ap));
    Klin = (G * mT * b.B) / 2 / (1.5 * DEG);
    Mhull = -Math.sign(st.phi) * Math.min(Klin * ap, Mmax);
    flying = Klin * ap > Mmax;
  } else {
    const GM = b.GM ?? 0.3;
    Klin = mT * G * GM;
    Mhull = (-mT * G * GM * Math.sin(2 * st.phi)) / 2;
  }

  // Tendances de route
  const nHelm = 1.6 * delta;
  const nHeel = -b.kHeel * st.phi;
  const cSn = (cS / 1.2) * (1 - eased) * clamp(aws / 5, 0, 1.3);
  const nTrim = sgn * b.kTrim * cSn * (0.04 + (3 * xr) / b.L);
  // face au vent et presque arrêté, l'avant finit par abattre ; sans effet dès que le bateau avance
  const stalled = clamp(1 - st.v / 1.0, 0, 1);
  const nIrons = a < 40 ? -sgn * 0.25 * (1 - a / 40) * clamp(tws / 5, 0, 1.5) * stalled : 0;

  // Résistance à l'avancement
  const xo = xOpt(b, tws, a);
  const trimF = 1 + 0.3 * ((xr - xo) / (0.1 * b.L)) ** 2;
  const s2 = Math.sin(st.phi) ** 2;
  const heelF =
    b.type === 'catamaran' ? 1 - 0.12 * clamp((Math.abs(st.phi) / DEG - 0.5) / 4, 0, 1) + 2 * s2 : 1 + 3 * s2;
  // sous la vitesse de référence, la traînée de vague chute vite : moitié frottement (∝ v²), moitié vague (∝ v⁶)
  const regime = 0.5 + 0.5 * Math.min(1, st.v / (b.vRefKn * KN)) ** 4;
  const R = b.kH * st.v * st.v * regime * trimF * heelF * (1 + 0.8 * delta * delta) + b.kLin * st.v;

  // Risque d'enfournement (catamarans au portant, évalué sur le vent réel)
  let risk = 0;
  const tA = Math.abs(twa) / DEG;
  if (b.type === 'catamaran' && tA > 100) {
    const vr = st.v / (1.4 * b.vRefKn * KN);
    risk = clamp((tA - 100) / 40, 0, 1) * vr * vr * clamp(0.5 + (5 * xr) / b.L, 0, 3);
  }

  return {
    mT,
    mC,
    xg,
    xr,
    xo,
    aws,
    awa,
    twa,
    sgn,
    eased,
    Fdrive,
    Fside,
    Mheel,
    Mcrew,
    Mhull,
    Klin,
    flying,
    nHelm,
    nHeel,
    nTrim,
    nIrons,
    R,
    trimF,
    heelF,
    risk,
  };
}

/** Avance la simulation de dt secondes (4 sous-pas). delta : angle de barre (rad), > 0 = virer vers tribord. */
export function step(st: State, b: Boat, crew: readonly CrewMember[], env: Env, delta: number, dt: number): State {
  if (st.capsized) return st;
  const n = 4;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const f = forces(st, b, crew, env, delta);
    st.f = f;
    // Roulis
    const I = f.mT * (0.35 * b.B) ** 2 + b.hullMass * (0.4 * b.hCE) ** 2;
    let c = 2 * 0.5 * Math.sqrt(f.Klin * I);
    if (f.flying) c *= 0.15;
    const M = f.Mheel + f.Mcrew + f.Mhull - c * st.p;
    st.p += (M / I) * h;
    st.phi += st.p * h;
    // Lacet
    const vEff = Math.max(st.v, 0.15);
    const rT = (vEff / b.L) * (f.nHelm + f.nHeel + f.nTrim) + f.nIrons;
    st.r += ((rT - st.r) * h) / 0.35;
    st.psi = wrap(st.psi + st.r * h);
    // Vitesse et position
    st.v = Math.max(0, st.v + ((f.Fdrive - f.R) / (f.mT * 1.1)) * h);
    st.x += st.v * Math.sin(st.psi) * h;
    st.y += st.v * Math.cos(st.psi) * h;
    st.t += h;
    if (Math.abs(st.phi) > b.capsizeAngle * DEG) {
      st.capsized = 'capsize';
      break;
    }
    if (f.risk > 1) {
      st.capsized = 'pitchpole';
      break;
    }
  }
  return st;
}
