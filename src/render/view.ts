// Repère de la vue principale : « cap en haut ». Le bateau reste fixe et pointe vers le haut de l'écran ;
// le plan d'eau, les bouées et le vent tournent autour de lui. On garde ainsi ses repères à bord :
// haut = avant, droite = tribord, comme sur le plan du bateau et le trackpad.

/**
 * Convertit un écart monde (dx vers l'est, dy vers le nord, en m) en écart écran (px),
 * pour un bateau au cap psi (rad, horaire depuis le nord) et une échelle sc (px/m).
 */
export function worldToView(dx: number, dy: number, psi: number, sc: number): [number, number] {
  const avant = dx * Math.sin(psi) + dy * Math.cos(psi);
  const tribord = dx * Math.cos(psi) - dy * Math.sin(psi);
  return [tribord * sc, -avant * sc];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Emplacement des instruments incrustés : vue arrière en bas à gauche, vue latérale en bas à droite. */
export function instrumentRects(W: number, H: number): { arriere: Rect; cote: Rect } {
  const m = 12;
  const w = Math.max(140, Math.min(280, W * 0.3, (W - 3 * m) / 2));
  const h = Math.max(100, Math.min(170, w * 0.62, H * 0.3));
  return {
    arriere: { x: m, y: H - h - m, w, h },
    cote: { x: W - w - m, y: H - h - m, w, h },
  };
}
