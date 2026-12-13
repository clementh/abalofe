// Zoom et déplacement d'un schéma : passage du repère du dessin (mètres, y vers le bas) aux pixels. Fonctions pures.

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Viewport {
  /** taille du cadre (px) */
  W: number;
  H: number;
  /** boîte englobante du dessin (m) */
  bounds: Bounds;
  /** échelle (px/m) qui fait tenir le dessin dans le cadre, au zoom 1 */
  s0: number;
}

/** Zoom (1 = tout le schéma) et décalage du centre du dessin par rapport au centre du cadre (px). */
export interface Pan {
  zoom: number;
  px: number;
  py: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 10;

/** Échelle qui fait tenir la boîte dans le cadre, avec des marges horizontale mx et verticale my (px). */
export function fitScale(b: Bounds, W: number, H: number, mx: number, my: number): number {
  const w = Math.max(1e-6, b.x1 - b.x0);
  const h = Math.max(1e-6, b.y1 - b.y0);
  return Math.max(1e-6, Math.min((W - 2 * mx) / w, (H - 2 * my) / h));
}

const centre = (b: Bounds): [number, number] => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

export function project(vp: Viewport, pan: Pan, p: readonly [number, number]): [number, number] {
  const [cx, cy] = centre(vp.bounds);
  const s = vp.s0 * pan.zoom;
  return [(p[0] - cx) * s + vp.W / 2 + pan.px, (p[1] - cy) * s + vp.H / 2 + pan.py];
}

export function unproject(vp: Viewport, pan: Pan, q: readonly [number, number]): [number, number] {
  const [cx, cy] = centre(vp.bounds);
  const s = vp.s0 * pan.zoom;
  return [(q[0] - vp.W / 2 - pan.px) / s + cx, (q[1] - vp.H / 2 - pan.py) / s + cy];
}

/** Le dessin ne peut pas quitter le cadre : une partie du dessin reste toujours sous le centre du cadre. */
export function clampPan(vp: Viewport, pan: Pan): Pan {
  const s = vp.s0 * pan.zoom;
  const hw = ((vp.bounds.x1 - vp.bounds.x0) * s) / 2;
  const hh = ((vp.bounds.y1 - vp.bounds.y0) * s) / 2;
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return { zoom: pan.zoom, px: lim(pan.px, hw), py: lim(pan.py, hh) };
}

/** Zoome d'un facteur en gardant fixe le point (fx, fy) du cadre. */
export function zoomAt(vp: Viewport, pan: Pan, fx: number, fy: number, factor: number): Pan {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pan.zoom * factor));
  const k = zoom / pan.zoom;
  const ox = fx - vp.W / 2;
  const oy = fy - vp.H / 2;
  return clampPan(vp, { zoom, px: ox - (ox - pan.px) * k, py: oy - (oy - pan.py) * k });
}
