// Caméra de la vue 3D, sans DOM ni three.js : orbite autour d'un point (azimut, hauteur, distance), vues
// prédéfinies, transitions, projection d'un point à l'écran. Repère du bateau : x vers l'avant, y vers tribord,
// z vers le haut (voir src/anatomy/types.ts).
import type { P3 } from '../../anatomy/types';

export interface Orbit {
  /** point regardé */
  target: P3;
  /** direction de la caméra vue du point regardé, en degrés : 0 = devant, 90 = tribord, 180 = derrière, 270 = bâbord */
  azimuth: number;
  /** hauteur de la caméra au-dessus de l'horizon du point regardé, en degrés (90 = à la verticale) */
  elevation: number;
  /** distance au point regardé (m) */
  distance: number;
  /** champ vertical (degrés) ; par défaut FOV. Plus large à la place du barreur, comme le regard humain */
  fov?: number;
}

export type PresetId = 'default' | 'stern' | 'bow' | 'abeam' | 'top' | 'helm';

/** Ce que la caméra doit savoir du bateau pour se placer. */
export interface BoatFrame {
  /** boîte englobante du bateau gréé (m) */
  lo: P3;
  hi: P3;
  /** œil du barreur à son poste (assis au vent) et point qu'il regarde */
  helmEye: P3;
  helmLook: P3;
}

export const FOV = 40;
export const HELM_FOV = 68;
export const MIN_ELEVATION = 2;
export const MAX_ELEVATION = 89.5;
export const MIN_DISTANCE = 0.8;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const norm360 = (a: number) => ((a % 360) + 360) % 360;

/** Position de la caméra dans le repère du bateau. */
export function orbitPosition(o: Orbit): P3 {
  const a = rad(o.azimuth);
  const e = rad(o.elevation);
  return [
    o.target[0] + o.distance * Math.cos(e) * Math.cos(a),
    o.target[1] + o.distance * Math.cos(e) * Math.sin(a),
    o.target[2] + o.distance * Math.sin(e),
  ];
}

/** Orbite qui place la caméra en eye en regardant target. */
export function orbitFromEye(eye: P3, target: P3): Orbit {
  const dx = eye[0] - target[0];
  const dy = eye[1] - target[1];
  const dz = eye[2] - target[2];
  const distance = Math.hypot(dx, dy, dz);
  return {
    target,
    azimuth: norm360(deg(Math.atan2(dy, dx))),
    elevation: deg(Math.asin(distance > 0 ? dz / distance : 0)),
    distance,
  };
}

/**
 * Distance qui fait tenir le bateau entier à l'écran, vu de n'importe où : la sphère centrée sur le point regardé et
 * contenant toute la boîte du bateau tient dans le champ (vertical FOV, horizontal selon le rapport d'aspect).
 */
export function fitDistance(f: BoatFrame, aspect: number): number {
  const c = centre(f);
  let r = 0;
  for (const x of [f.lo[0], f.hi[0]])
    for (const y of [f.lo[1], f.hi[1]])
      for (const z of [f.lo[2], f.hi[2]]) r = Math.max(r, Math.hypot(x - c[0], y - c[1], z - c[2]));
  const half = rad(FOV / 2);
  const halfH = Math.atan(Math.tan(half) * Math.max(0.2, aspect));
  return r / Math.sin(Math.min(half, halfH));
}

export const centre = (f: BoatFrame): P3 => [
  (f.lo[0] + f.hi[0]) / 2,
  (f.lo[1] + f.hi[1]) / 2,
  // un peu sous le milieu du mât : la coque reste bien dans le champ
  f.lo[2] + (f.hi[2] - f.lo[2]) * 0.42,
];

/** Azimut et hauteur des vues prédéfinies (degrés). */
export const PRESETS: Record<Exclude<PresetId, 'helm'>, { azimuth: number; elevation: number }> = {
  // trois quarts arrière, du côté au vent (bâbord : vent de bâbord, au près bâbord amures), un peu au-dessus
  default: { azimuth: 215, elevation: 20 },
  stern: { azimuth: 180, elevation: 10 },
  bow: { azimuth: 0, elevation: 10 },
  // par le travers tribord, comme le schéma de côté
  abeam: { azimuth: 90, elevation: 6 },
  // presque à la verticale, l'étrave en haut de l'écran, comme le schéma de dessus
  top: { azimuth: 180, elevation: MAX_ELEVATION },
};

/**
 * Distance la plus courte, dans la direction de l'orbite, à laquelle les huit coins de la boîte du bateau tiennent à
 * l'écran avec une marge (fraction de la hauteur de l'écran).
 */
export function snugDistance(o: Orbit, f: BoatFrame, aspect: number, margin = 0.05): number {
  const H = 1000;
  const W = H * aspect;
  const m = margin * H;
  const fits = (d: number) => {
    for (const x of [f.lo[0], f.hi[0]])
      for (const y of [f.lo[1], f.hi[1]])
        for (const z of [f.lo[2], f.hi[2]]) {
          const p = projectPoint({ ...o, distance: d }, [x, y, z], W, H);
          if (p.depth <= 0.05 || p.x < m || p.x > W - m || p.y < m || p.y > H - m) return false;
        }
    return true;
  };
  let hi = fitDistance(f, aspect) * 1.5;
  let lo = MIN_DISTANCE;
  if (!fits(hi)) return hi;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function presetOrbit(id: PresetId, f: BoatFrame, aspect: number): Orbit {
  if (id === 'helm') return { ...orbitFromEye(f.helmEye, f.helmLook), fov: HELM_FOV };
  const p = PRESETS[id];
  const o: Orbit = { target: centre(f), azimuth: p.azimuth, elevation: p.elevation, distance: 1 };
  return { ...o, distance: snugDistance(o, f, aspect) };
}

export function clampOrbit(o: Orbit, maxDistance: number): Orbit {
  const out: Orbit = {
    target: o.target,
    azimuth: norm360(o.azimuth),
    elevation: Math.min(MAX_ELEVATION, Math.max(MIN_ELEVATION, o.elevation)),
    distance: Math.min(maxDistance, Math.max(MIN_DISTANCE, o.distance)),
  };
  if (o.fov !== undefined) out.fov = o.fov;
  return out;
}

/** Écart d'azimut le plus court de a vers b (degrés, entre -180 et 180). */
export function azimuthDelta(a: number, b: number): number {
  return ((((b - a) % 360) + 540) % 360) - 180;
}

/** Orbite intermédiaire (t de 0 à 1), par le plus court chemin autour du bateau. */
export function interpolateOrbit(a: Orbit, b: Orbit, t: number): Orbit {
  const k = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const lerp = (p: number, q: number) => p + (q - p) * k;
  const out: Orbit = {
    target: [lerp(a.target[0], b.target[0]), lerp(a.target[1], b.target[1]), lerp(a.target[2], b.target[2])],
    azimuth: norm360(a.azimuth + azimuthDelta(a.azimuth, b.azimuth) * k),
    elevation: lerp(a.elevation, b.elevation),
    distance: Math.exp(lerp(Math.log(a.distance), Math.log(b.distance))),
  };
  if (a.fov !== undefined || b.fov !== undefined) out.fov = lerp(a.fov ?? FOV, b.fov ?? FOV);
  return out;
}

/**
 * Orbites à essayer pour montrer un élément caché, de la plus proche à la plus éloignée de l'orbite actuelle :
 * on tourne autour du bateau par pas de 30°, et on monte au besoin.
 */
export function candidateOrbits(o: Orbit): Orbit[] {
  const out: Orbit[] = [];
  for (const el of [o.elevation, 30, 55, 80])
    for (let k = 0; k <= 6; k++)
      for (const s of k === 0 || k === 6 ? [1] : [1, -1]) {
        if (k === 0 && el === o.elevation) continue;
        out.push({ ...o, azimuth: norm360(o.azimuth + s * k * 30), elevation: el });
      }
  const cost = (c: Orbit) => Math.abs(azimuthDelta(o.azimuth, c.azimuth)) + Math.abs(c.elevation - o.elevation) * 1.5;
  return out.sort((p, q) => cost(p) - cost(q));
}

/** Point projeté à l'écran : x, y en pixels depuis le coin haut gauche, depth = distance devant la caméra (m). */
export interface Projected {
  x: number;
  y: number;
  depth: number;
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
// le repère du bateau est indirect (x avant, y tribord, z haut) : la droite de l'écran est haut × avant (et non
// avant × haut comme dans un repère direct)
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Projection en perspective (champ vertical FOV) d'un point du bateau sur un écran W × H. */
export function projectPoint(o: Orbit, p: P3, W: number, H: number): Projected {
  const eye = orbitPosition(o);
  const fwd = unit(sub(o.target, eye));
  // à la verticale, la « haut » de l'image est l'avant du bateau (azimut 180 : caméra derrière)
  const up: P3 =
    Math.abs(fwd[2]) > 0.999999 ? unit([-Math.cos(rad(o.azimuth)), -Math.sin(rad(o.azimuth)), 0]) : [0, 0, 1];
  const right = unit(cross(up, fwd));
  const camUp = cross(fwd, right);
  const v = sub(p, eye);
  const depth = dot(v, fwd);
  const focal = H / 2 / Math.tan(rad((o.fov ?? FOV) / 2));
  return { x: W / 2 + (dot(v, right) / depth) * focal, y: H / 2 - (dot(v, camUp) / depth) * focal, depth };
}

/**
 * Déplace la vue (panoramique) de dx, dy pixels sur un écran de hauteur H : le point regardé glisse sous le pointeur,
 * la caméra garde son orientation et sa distance. Avec frame, le point regardé reste dans la boîte du bateau.
 */
export function panOrbit(o: Orbit, dx: number, dy: number, H: number, frame?: BoatFrame): Orbit {
  const eye = orbitPosition(o);
  const fwd = unit(sub(o.target, eye));
  const up: P3 =
    Math.abs(fwd[2]) > 0.999999 ? unit([-Math.cos(rad(o.azimuth)), -Math.sin(rad(o.azimuth)), 0]) : [0, 0, 1];
  const right = unit(cross(up, fwd));
  const camUp = cross(fwd, right);
  // mètres par pixel à la distance du point regardé
  const k = (2 * o.distance * Math.tan(rad((o.fov ?? FOV) / 2))) / H;
  let target: P3 = [
    o.target[0] - (right[0] * dx - camUp[0] * dy) * k,
    o.target[1] - (right[1] * dx - camUp[1] * dy) * k,
    o.target[2] - (right[2] * dx - camUp[2] * dy) * k,
  ];
  if (frame) {
    const lim = (v: number, i: 0 | 1 | 2) => Math.min(frame.hi[i], Math.max(frame.lo[i], v));
    target = [lim(target[0], 0), lim(target[1], 1), lim(target[2], 2)];
  }
  return { ...o, target };
}
