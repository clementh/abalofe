// Dessin d'un mousqueton (bout des fils de trapèze), commun aux schémas et à la vue 3D. Fonctions pures, sans DOM.
// Repère local : u le long du mousqueton (0 = point d'accroche au fil, len = bout bas), v en travers.

type UV = [number, number];

export interface ClipOutline {
  /** corps du mousqueton, du haut du doigt (ouverture) jusqu'au bas du doigt, en passant par le dos */
  body: UV[];
  /** doigt (la partie qui s'ouvre), légèrement rentré vers l'intérieur */
  gate: UV[];
  /** contour fermé complet (zone de clic, 3D) */
  loop: UV[];
}

/** Contour d'un mousqueton de longueur len : un anneau allongé en D, largeur un peu plus de la moitié de la longueur. */
export function clipOutline(len: number): ClipOutline {
  const r = len * 0.28;
  const top: UV[] = [];
  const bottom: UV[] = [];
  const n = 8;
  // arrondi du haut (où passe le fil) puis du bas
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    top.push([r - r * Math.sin(a), r * Math.cos(a)]);
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    bottom.push([len - r - r * Math.sin(a), r * Math.cos(a)]);
  }
  // dos (côté v < 0) : du haut vers le bas ; le doigt (côté v > 0) remonte du bas vers le haut
  const loop = [...top, ...bottom];
  const body = [...top.slice(0, n + 1), ...bottom];
  const gateFrom = bottom[bottom.length - 1]!;
  const gate: UV[] = [gateFrom, [r * 1.15, r * 0.62]];
  return { body: body.slice(1), gate, loop };
}
