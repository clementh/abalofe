// Placement des étiquettes d'un schéma : chaque étiquette cherche une place libre autour de son élément, de plus en
// plus loin, en commençant par le côté opposé au centre du dessin. Pas de chevauchement, rien hors du cadre ;
// une étiquette qui ne trouve pas de place n'est pas affichée (zoomer en libère). Fonction pure.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelItem {
  id: string;
  /** point d'attache (px) */
  ax: number;
  ay: number;
  /** taille de l'étiquette (px) */
  w: number;
  h: number;
}

export interface PlacedLabel extends Box {
  id: string;
  ax: number;
  ay: number;
}

export interface PlaceOptions {
  /** centre du dessin : les étiquettes s'en écartent de préférence */
  center?: readonly [number, number];
  /** zones à laisser libres (boutons posés sur le schéma) */
  avoid?: readonly Box[];
  /** zones à éviter si possible (le dessin lui-même) : on n'y pose une étiquette que faute de place ailleurs */
  soft?: readonly Box[];
  /** marge au bord du cadre et entre étiquettes (px) */
  pad?: number;
  /** distance maximale entre l'étiquette et son point d'attache (px) : au-delà, l'étiquette n'est pas affichée */
  maxRadius?: number;
}

const RADII = [6, 16, 30, 48, 70, 96, 126, 160, 200, 250, 310, 380];
const ANGLES = 16;

const hit = (a: Box, b: Box, gap: number) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Place les étiquettes dans l'ordre donné (la plus importante d'abord). */
export function placeLabels(
  items: readonly LabelItem[],
  area: { W: number; H: number },
  o: PlaceOptions = {},
): Map<string, PlacedLabel> {
  const pad = o.pad ?? 3;
  const [cx, cy] = o.center ?? [area.W / 2, area.H / 2];
  const taken: Box[] = [...(o.avoid ?? [])];
  const out = new Map<string, PlacedLabel>();
  for (const it of items) {
    if (it.ax < 0 || it.ay < 0 || it.ax > area.W || it.ay > area.H) continue;
    // de préférence à l'horizontale, du côté de l'élément : les étiquettes forment deux colonnes, gauche et droite,
    // et leurs traits se croisent moins
    const away = Math.atan2((it.ay - cy) * 0.35, it.ax - cx);
    // directions triées : d'abord à l'opposé du centre, puis en s'en rapprochant de part et d'autre
    const dirs = Array.from({ length: ANGLES }, (_, k) => {
      const step = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      return away + (step * 2 * Math.PI) / ANGLES;
    });
    const tryPlace = (soft: readonly Box[]): Box | null => {
      for (const r of RADII) {
        if (o.maxRadius !== undefined && r > o.maxRadius) break;
        for (const t of dirs) {
          const c = Math.cos(t);
          const s = Math.sin(t);
          const px = it.ax + r * c;
          const py = it.ay + r * s;
          const x = c > 0.38 ? px : c < -0.38 ? px - it.w : px - it.w / 2;
          const y = s > 0.38 ? py : s < -0.38 ? py - it.h : py - it.h / 2;
          const box = { x, y, w: it.w, h: it.h };
          if (x < pad || y < pad || x + it.w > area.W - pad || y + it.h > area.H - pad) continue;
          if (taken.some((b) => hit(box, b, pad))) continue;
          if (soft.some((b) => hit(box, b, 0))) continue;
          return box;
        }
      }
      return null;
    };
    const found = (o.soft?.length ? tryPlace(o.soft) : null) ?? tryPlace([]);
    if (!found) continue;
    taken.push(found);
    out.set(it.id, { id: it.id, ax: it.ax, ay: it.ay, ...found });
  }
  return out;
}

export interface ColumnOptions {
  /** boîte du dessin (px) : les colonnes se rangent de part et d'autre */
  drawing: Box;
  avoid?: readonly Box[];
  pad?: number;
  /** écart vertical entre deux étiquettes d'une colonne (px) */
  gap?: number;
  /** écart entre le dessin et les colonnes (px) */
  margin?: number;
}

/**
 * Étiquettes en deux colonnes, à gauche et à droite du dessin, rangées de haut en bas dans l'ordre de leurs éléments :
 * les traits ne se croisent pas. Une colonne pleine cède ses dernières étiquettes à l'autre colonne, puis au placement
 * libre (placeLabels). La première étiquette de la liste est prioritaire.
 */
export function placeColumns(
  items: readonly LabelItem[],
  area: { W: number; H: number },
  o: ColumnOptions,
): Map<string, PlacedLabel> {
  const pad = o.pad ?? 3;
  const gap = o.gap ?? 4;
  const margin = o.margin ?? 14;
  const d = o.drawing;
  const cx = d.x + d.w / 2;
  const inside = items.filter((it) => it.ax >= 0 && it.ay >= 0 && it.ax <= area.W && it.ay <= area.H);
  const rank = new Map(inside.map((it, i) => [it.id, i]));
  const avoid = o.avoid ?? [];

  /** limites verticales d'une colonne, réduites par les zones réservées qui la touchent */
  const limits = (x0: number, x1: number): [number, number] => {
    let top = pad;
    let bottom = area.H - pad;
    for (const b of avoid) {
      if (b.x >= x1 || b.x + b.w <= x0) continue;
      if (b.y + b.h / 2 < area.H / 2) top = Math.max(top, b.y + b.h + pad);
      else bottom = Math.min(bottom, b.y - pad);
    }
    return [top, bottom];
  };
  const leftEdge = Math.max(pad, d.x - margin);
  const rightEdge = Math.min(area.W - pad, d.x + d.w + margin);
  const colX = (side: 'left' | 'right', w: number) =>
    side === 'left' ? Math.max(pad, leftEdge - w) : Math.min(area.W - pad - w, rightEdge);
  const span = (side: 'left' | 'right'): [number, number] =>
    side === 'left' ? [pad, leftEdge] : [rightEdge, area.W - pad];

  const sides: Record<'left' | 'right', LabelItem[]> = { left: [], right: [] };
  for (const it of inside) sides[it.ax < cx ? 'left' : 'right'].push(it);
  const capacity = (side: 'left' | 'right', list: readonly LabelItem[]) => {
    const [x0, x1] = span(side);
    const [top, bottom] = limits(x0, x1);
    let used = 0;
    let n = 0;
    for (const it of [...list].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0))) {
      if (used + it.h > bottom - top) break;
      used += it.h + gap;
      n++;
    }
    return n;
  };
  // équilibre : une colonne trop pleine passe à l'autre ses éléments les plus proches du centre
  for (const [from, to] of [
    ['left', 'right'],
    ['right', 'left'],
  ] as const) {
    while (
      sides[from].length > capacity(from, sides[from]) &&
      sides[to].length < capacity(to, [...sides[to], ...sides[from]])
    ) {
      sides[from].sort((a, b) => (from === 'left' ? b.ax - a.ax : a.ax - b.ax));
      const moved = sides[from].shift();
      if (!moved) break;
      sides[to].push(moved);
    }
  }

  const out = new Map<string, PlacedLabel>();
  const overflow: LabelItem[] = [];
  for (const side of ['left', 'right'] as const) {
    const [x0, x1] = span(side);
    const [top, bottom] = limits(x0, x1);
    // les plus prioritaires d'abord, dans la limite de la hauteur disponible
    const byRank = [...sides[side]].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    const kept: LabelItem[] = [];
    let used = 0;
    for (const it of byRank) {
      if (used + it.h > bottom - top) overflow.push(it);
      else {
        kept.push(it);
        used += it.h + gap;
      }
    }
    // de haut en bas : chaque étiquette au plus près de son élément, poussée vers le bas si besoin…
    kept.sort((a, b) => a.ay - b.ay || (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    const ys: number[] = [];
    kept.forEach((it, i) => {
      const want = Math.min(Math.max(it.ay - it.h / 2, top), bottom - it.h);
      ys.push(i ? Math.max(want, ys[i - 1]! + kept[i - 1]!.h + gap) : want);
    });
    // … puis remontée depuis le bas si la colonne déborde
    for (let i = kept.length - 1; i >= 0; i--) {
      const limit = i === kept.length - 1 ? bottom - kept[i]!.h : ys[i + 1]! - gap - kept[i]!.h;
      ys[i] = Math.min(ys[i]!, limit);
    }
    const placedSoFar = [...out.values()];
    kept.forEach((it, i) => {
      const p = { id: it.id, ax: it.ax, ay: it.ay, x: colX(side, it.w), y: ys[i]!, w: it.w, h: it.h };
      // cadre étroit : les deux colonnes peuvent se rejoindre ; une étiquette qui en touche une autre va ailleurs
      if (placedSoFar.some((b) => hit(p, b, pad))) overflow.push(it);
      else out.set(it.id, p);
    });
  }
  if (overflow.length) {
    const rest = placeLabels(overflow, area, { avoid: [...avoid, ...out.values()], soft: [d], pad });
    for (const [id, p] of rest) out.set(id, p);
  }
  return out;
}
