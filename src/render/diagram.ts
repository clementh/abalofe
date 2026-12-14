// Schéma SVG d'un bateau (module « Comprendre ») : éléments cliquables colorés par famille, étiquettes (noms ou
// pastilles numérotées, ou aucune en « Schéma seul »), élément sélectionné en surbrillance, zoom et déplacement. Le dessin est recalculé en pixels à
// chaque changement de zoom : traits et pastilles gardent la même épaisseur quel que soit le zoom.
// Deux outils : Pointeur (viser : l'élément sous le pointeur est entouré ; cliquer ouvre sa fiche ; glisser ne bouge
// rien) et Main (glisser déplace le schéma). Molette et pincement zooment toujours. L'élément visé est choisi par la
// géométrie (pick.ts) : un câble fin se vise à quelques pixels près, même posé sur une voile.
import { FAMILIES } from '../anatomy/families';
import type { AnatomyElement, BoatAnatomy, FamilyId, Point, Shape, ViewId } from '../anatomy/types';
import { clipOutline } from './clip';
import { anchorOf, drawOrder, toDrawing, viewBounds } from './diagram-geometry';
import { placeColumns, type Box, type LabelItem } from './labels';
import { choosePick, polygonGap, polylineDistance, type PickCandidate } from './pick';
import { dragAction, pickTolerance, TAP_SLOP, type ToolId } from './tools';
import { clampPan, fitScale, project, zoomAt, type Pan, type Viewport } from './viewport';

const NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

export interface DiagramState {
  anatomy: BoatAnatomy;
  boatName: string;
  view: ViewId;
  selected: string | null;
  hiddenFamilies: ReadonlySet<FamilyId>;
  /** mode révision : pastilles numérotées à la place des noms */
  masked: boolean;
  /** dessin seul : ni étiquettes, ni traits de rappel, ni pastilles */
  schemaOnly: boolean;
}

export interface Diagram {
  set(next: Partial<DiagramState>): void;
  zoomBy(factor: number, fx?: number, fy?: number): void;
  panBy(dx: number, dy: number): void;
  resetZoom(): void;
  readonly zoom: number;
  /** numéro de chaque élément (ordre de la légende) */
  number(id: string): number;
  /** outil actif : Pointeur ou Main */
  setTool(tool: ToolId): void;
  /** élément visé au point (x, y) du cadre (px), avec une marge de tolerance px autour des éléments fins */
  pickAt(x: number, y: number, tolerance: number): string | null;
}

export interface DiagramCallbacks {
  /** un élément a été cliqué ou touché (dessin ou étiquette) */
  onSelect(id: string): void;
  /** Pointeur : élément survolé (null : plus rien), position du pointeur dans la page */
  onHover?(id: string | null, clientX: number, clientY: number): void;
}

/** Géométrie d'une forme en pixels, pour viser. */
type ShapePx =
  | { kind: 'line'; pts: Point[] }
  | { kind: 'area'; ring: Point[]; holes: Point[][] }
  | { kind: 'dot'; c: Point; r: number }
  | { kind: 'clip'; loop: Point[] };

interface ShapeNode {
  shape: Shape;
  node: SVGPathElement | SVGCircleElement;
  hit: SVGPathElement | SVGCircleElement;
  px: ShapePx | null;
}

interface ElNode {
  e: AnatomyElement;
  g: SVGGElement;
  shapes: ShapeNode[];
  label: SVGGElement;
  lead: SVGGElement;
  leader: SVGLineElement;
  dot: SVGCircleElement;
  box: SVGRectElement;
  text: SVGTextElement;
}

/** taille minimale d'un mousqueton à l'écran (px) : il reste visible au zoom 1 */
const CLIP_MIN_PX = 18;
/** épaisseur des traits (px), comme dans la feuille de style : à égalité, le plus fin est visé */
const STROKE: Record<FamilyId, number> = {
  hull: 2.2,
  spars: 5,
  standing: 1.6,
  running: 2.2,
  sails: 2.2,
  fittings: 2.2,
};

/** tailles des étiquettes : normales, et compactes sur un cadre étroit (téléphone) */
const LABEL = { h: 22, badge: 24, font: 13 };
const LABEL_COMPACT = { h: 19, badge: 22, font: 11.5 };

let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(s: string, size: number): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return s.length * size * 0.55;
  measureCtx.font = `600 ${size}px Barlow, system-ui, sans-serif`;
  return measureCtx.measureText(s).width;
}

export function createDiagram(svg: SVGSVGElement, cb: DiagramCallbacks): Diagram {
  const onSelect = (id: string) => cb.onSelect(id);
  let st: DiagramState | null = null;
  let pan: Pan = { zoom: 1, px: 0, py: 0 };
  let vp: Viewport = { W: 1, H: 1, bounds: { x0: 0, y0: 0, x1: 1, y1: 1 }, s0: 1 };
  let nodes: ElNode[] = [];
  const numbers = new Map<string, number>();
  let raf = 0;
  /** zone de la flèche du vent, laissée libre par les étiquettes */
  let windBox: Box | null = null;

  const deco = svgEl('g', { class: 'deco', 'aria-hidden': 'true' });
  const silhouette = svgEl('g', { class: 'silhouette', 'aria-hidden': 'true' });
  const layer = svgEl('g', { class: 'els' });
  const halo = svgEl('g', { class: 'halo', 'aria-hidden': 'true' });
  // contour de l'élément visé par le Pointeur
  const hoverLayer = svgEl('g', { class: 'hover-halo', 'aria-hidden': 'true' });
  // traits d'étiquettes sous toutes les étiquettes : un trait ne barre jamais le nom d'un autre élément
  const leaders = svgEl('g', { class: 'leaders', 'aria-hidden': 'true' });
  const labels = svgEl('g', { class: 'labels', 'aria-hidden': 'true' });
  const overlay = svgEl('g', { class: 'overlay', 'aria-hidden': 'true' });
  svg.replaceChildren(deco, silhouette, layer, halo, hoverLayer, leaders, labels, overlay);
  let tool: ToolId = 'pointer';
  let hovered: string | null = null;

  // au clavier : Tab jusqu'à l'élément, Entrée ou Espace
  svg.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const id = (ev.target as Element).closest('.el')?.getAttribute('data-id');
    if (!id) return;
    ev.preventDefault();
    onSelect(id);
  });

  // ---------- construction (changement de bateau ou de vue) ----------
  function build(): void {
    if (!st) return;
    const s = st;
    numbers.clear();
    s.anatomy.elements.forEach((e, i) => numbers.set(e.id, i + 1));
    vp = { ...vp, bounds: viewBounds(s.anatomy, s.view) };
    nodes = drawOrder(s.anatomy, s.view).map((e) => {
      const v = e.views[s.view];
      const g = svgEl('g', {
        class: `el fam-${e.family}${v.hidden ? ' view-hidden' : ''}`,
        'data-id': e.id,
        'data-family': e.family,
        role: 'button',
        tabindex: '0',
      });
      const shapes = v.shapes.map((shape): ShapeNode => {
        const isDot = shape.kind === 'dot';
        const hit = isDot ? svgEl('circle', { class: 'hit' }) : svgEl('path', { class: `hit hit-${shape.kind}` });
        const node = isDot
          ? svgEl('circle', { class: 'shape shape-dot' })
          : svgEl('path', { class: `shape shape-${shape.kind}` });
        g.append(hit, node);
        return { shape, node, hit, px: null };
      });
      const clips = v.shapes.filter((x) => x.kind === 'clip').length;
      if (clips) g.dataset.clips = String(clips);
      const label = svgEl('g', { class: `lab fam-${e.family}`, 'data-id': e.id });
      const lead = svgEl('g', { class: `lead fam-${e.family}` });
      const leader = svgEl('line', { class: 'leader' });
      const dot = svgEl('circle', { class: 'anchor', r: '2.5' });
      const box = svgEl('rect', { class: 'lab-box' });
      const text = svgEl('text', { class: 'lab-text' });
      lead.append(leader, dot);
      label.append(box, text);
      return { e, g, shapes, label, lead, leader, dot, box, text };
    });
    layer.replaceChildren(...nodes.map((n) => n.g));
    labels.replaceChildren(...nodes.map((n) => n.label));
    leaders.replaceChildren(...nodes.map((n) => n.lead));
    hovered = null;
    restyle();
  }

  // ---------- styles (sélection, familles masquées, noms masqués) ----------
  function restyle(): void {
    if (!st) return;
    const s = st;
    svg.classList.toggle('has-sel', s.selected !== null);
    svg.classList.toggle('masked', s.masked);
    svg.classList.toggle('schema-only', s.schemaOnly);
    svg.setAttribute('aria-label', `Schéma : ${s.boatName}, vue ${s.view === 'top' ? 'de dessus' : 'de côté'}`);
    for (const n of nodes) {
      const off = s.hiddenFamilies.has(n.e.family);
      const sel = n.e.id === s.selected;
      n.g.style.display = off ? 'none' : '';
      n.label.style.display = off ? 'none' : '';
      n.lead.style.display = off ? 'none' : '';
      n.g.classList.toggle('sel', sel);
      n.label.classList.toggle('sel', sel);
      n.lead.classList.toggle('sel', sel);
      n.g.setAttribute('aria-pressed', String(sel));
      const num = numbers.get(n.e.id) ?? 0;
      const name = s.masked ? `Élément ${num}` : n.e.name;
      n.g.setAttribute('aria-label', `${name} (${FAMILIES[n.e.family].name})`);
      n.text.textContent = s.masked ? String(num) : n.e.name;
    }
    layout();
  }

  // ---------- mise en page en pixels ----------
  const ring2 = (pts: readonly Point[]): Point[] => {
    const view = st?.view ?? 'top';
    return pts.map((p) => project(vp, pan, toDrawing(view, p)));
  };
  const dPath = (pts: readonly Point[], close: boolean) =>
    pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + (close ? 'Z' : '');

  /** Mousqueton en pixels : accroché au bout du fil, dans son prolongement, jamais plus petit que CLIP_MIN_PX. */
  function clipPx(shape: Extract<Shape, { kind: 'clip' }>, scale: number) {
    const view = st?.view ?? 'top';
    const [ax, ay] = project(vp, pan, toDrawing(view, shape.at));
    const [dx, dy] = toDrawing(view, shape.dir);
    const o = clipOutline(Math.max(CLIP_MIN_PX, shape.len * scale));
    const place = ([u, v]: readonly [number, number]): Point => [ax + dx * u - dy * v, ay + dy * u + dx * v];
    return { body: o.body.map(place), gate: o.gate.map(place), loop: o.loop.map(place) };
  }

  function pathD(shape: Shape): string {
    if (!st || shape.kind === 'dot' || shape.kind === 'clip') return '';
    const view = st.view;
    const ring = (pts: readonly (readonly [number, number])[], close: boolean) =>
      pts
        .map((p, i) => {
          const [x, y] = project(vp, pan, toDrawing(view, p));
          return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join('') + (close ? 'Z' : '');
    if (shape.kind === 'line') return ring(shape.points, false);
    return ring(shape.points, true) + (shape.holes ?? []).map((hole) => ring(hole, true)).join('');
  }

  function layout(): void {
    if (!st) return;
    const s = st;
    const r = svg.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const W = r.width;
    const H = r.height;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const mx = Math.min(150, W * 0.16);
    const my = Math.min(40, H * 0.06);
    vp = { W, H, bounds: vp.bounds, s0: fitScale(vp.bounds, W, H, mx, my) };
    pan = clampPan(vp, pan);
    const scale = vp.s0 * pan.zoom;

    for (const n of nodes) {
      for (const sn of n.shapes) {
        if (sn.shape.kind === 'dot') {
          const [cx, cy] = project(vp, pan, toDrawing(s.view, sn.shape.at));
          const rad = Math.max(3.5, sn.shape.r * scale);
          for (const c of [sn.node, sn.hit]) {
            c.setAttribute('cx', cx.toFixed(1));
            c.setAttribute('cy', cy.toFixed(1));
          }
          sn.node.setAttribute('r', rad.toFixed(1));
          sn.hit.setAttribute('r', Math.max(11, rad + 4).toFixed(1));
          sn.px = { kind: 'dot', c: [cx, cy], r: rad };
        } else if (sn.shape.kind === 'clip') {
          const c = clipPx(sn.shape, scale);
          sn.node.setAttribute('d', dPath(c.body, false) + dPath(c.gate, false));
          sn.hit.setAttribute('d', dPath(c.loop, true));
          sn.px = { kind: 'clip', loop: c.loop };
        } else {
          const d = pathD(sn.shape);
          sn.node.setAttribute('d', d);
          sn.hit.setAttribute('d', d);
          sn.px =
            sn.shape.kind === 'line'
              ? { kind: 'line', pts: ring2(sn.shape.points) }
              : { kind: 'area', ring: ring2(sn.shape.points), holes: (sn.shape.holes ?? []).map(ring2) };
        }
      }
    }
    drawHalo();
    drawHover();
    drawDeco(scale);
    placeAllLabels();
  }

  function drawHalo(): void {
    const n = st?.selected ? nodes.find((x) => x.e.id === st?.selected) : undefined;
    if (!n || n.g.style.display === 'none') {
      halo.replaceChildren();
      return;
    }
    halo.replaceChildren(
      ...n.shapes.map((sn) => {
        const c = sn.node.cloneNode() as SVGElement;
        c.setAttribute('class', `halo-${sn.shape.kind}`);
        return c;
      }),
    );
  }

  function drawHover(): void {
    const n = hovered ? nodes.find((x) => x.e.id === hovered) : undefined;
    for (const x of nodes) x.g.classList.toggle('hover', x === n);
    svg.dataset.hover = n ? n.e.id : '';
    if (!n || n.g.style.display === 'none') {
      hoverLayer.replaceChildren();
      return;
    }
    hoverLayer.replaceChildren(
      ...n.shapes.map((sn) => {
        const c = sn.node.cloneNode() as SVGElement;
        c.setAttribute('class', `hover-${sn.shape.kind}`);
        return c;
      }),
    );
  }

  // ---------- viser ----------
  function pickAt(x: number, y: number, tolerance: number): string | null {
    if (!st) return null;
    const s = st;
    const p: Point = [x, y];
    const cands: PickCandidate[] = [];
    nodes.forEach((n, layer) => {
      if (s.hiddenFamilies.has(n.e.family)) return;
      const hiddenView = n.e.views[s.view].hidden === true;
      for (const sn of n.shapes) {
        const g = sn.px;
        if (!g) continue;
        const base = { id: n.e.id, depth: 0, layer };
        if (g.kind === 'line') {
          const w = hiddenView ? 1.6 : STROKE[n.e.family];
          cands.push({ ...base, thin: true, gap: Math.max(0, polylineDistance(p, g.pts) - w / 2), width: w });
        } else if (g.kind === 'dot')
          cands.push({
            ...base,
            thin: true,
            gap: Math.max(0, Math.hypot(x - g.c[0], y - g.c[1]) - g.r),
            width: g.r * 2,
          });
        else if (g.kind === 'clip') cands.push({ ...base, thin: true, gap: polygonGap(p, g.loop), width: 2 });
        // un élément caché dans cette vue (pointillé) se vise par son contour : dedans, on vise ce qu'on voit
        else if (hiddenView) cands.push({ ...base, thin: false, gap: polylineDistance(p, g.ring, true), width: 0 });
        // un espar dessiné en surface (mât vu de côté) se vise comme un élément fin
        else
          cands.push({
            ...base,
            thin: n.e.family === 'spars',
            gap: polygonGap(p, g.ring, g.holes),
            width: STROKE.spars,
          });
      }
    });
    return choosePick(cands, { tolerance });
  }

  function setHover(id: string | null, clientX = 0, clientY = 0): void {
    if (id !== hovered) {
      hovered = id;
      drawHover();
    }
    cb.onHover?.(id, clientX, clientY);
  }

  function drawDeco(scale: number): void {
    if (!st) return;
    const b = vp.bounds;
    const parts: SVGElement[] = [];
    windBox = null;
    if (st.view === 'side') {
      // plan d'eau sous la flottaison
      const [x0, y0] = project(vp, pan, [b.x0 - 50, 0]);
      const [x1, y1] = project(vp, pan, [b.x1 + 50, b.y1 + 50]);
      parts.push(
        svgEl('rect', {
          class: 'water',
          x: String(x0),
          y: String(y0),
          width: String(x1 - x0),
          height: String(Math.max(0, y1 - y0)),
        }),
      );
      parts.push(svgEl('line', { class: 'waterline', x1: String(x0), y1: String(y0), x2: String(x1), y2: String(y0) }));
    } else {
      // vent réel, venant de bâbord avant (au près bâbord amures)
      const [ax, ay] = project(vp, pan, [b.x0, b.y0]);
      const x = Math.max(14, ax - 40);
      const y = Math.max(30, ay + 10);
      const len = 46;
      const ex = x + len * 0.71;
      const ey = y + len * 0.71;
      parts.push(svgEl('line', { class: 'wind', x1: String(x), y1: String(y), x2: String(ex), y2: String(ey) }));
      parts.push(
        svgEl('path', {
          class: 'wind-head',
          d: `M${ex} ${ey}l-12 -2l10 -10z`,
        }),
      );
      windBox = { x: x - 8, y: y - 26, w: len + 20, h: len + 34 };
      const t = svgEl('text', { class: 'wind-text', x: String(x - 4), y: String(y - 8) });
      t.textContent = 'Vent';
      parts.push(t);
    }
    deco.replaceChildren(...parts);

    // silhouette de la coque, toujours visible (repère quand des familles sont masquées)
    const hull = st.anatomy.elements.find((e) => e.id === 'hull');
    silhouette.replaceChildren(
      ...(hull?.views[st.view].shapes ?? []).map((shape) => svgEl('path', { class: 'sil', d: pathD(shape) })),
    );

    // échelle : 0,5, 1, 2 ou 5 m selon le zoom
    const meters = [0.5, 1, 2, 5].find((m) => m * scale >= 50) ?? 5;
    const px = meters * scale;
    const x0 = 14;
    const y0 = vp.H - 18;
    const label = svgEl('text', { class: 'scale-text', x: String(x0), y: String(y0 - 7) });
    label.textContent = `${String(meters).replace('.', ',')} m`;
    overlay.replaceChildren(svgEl('path', { class: 'scale-bar', d: `M${x0} ${y0 - 4}v4h${px.toFixed(1)}v-4` }), label);
  }

  function placeAllLabels(): void {
    if (!st) return;
    const s = st;
    if (s.schemaOnly) {
      for (const n of nodes) {
        n.label.style.display = 'none';
        n.lead.style.display = 'none';
      }
      return;
    }
    const visible = nodes.filter((n) => !s.hiddenFamilies.has(n.e.family));
    const ordered = [...visible].sort((a, b) => {
      if (a.e.id === s.selected) return -1;
      if (b.e.id === s.selected) return 1;
      return (numbers.get(a.e.id) ?? 0) - (numbers.get(b.e.id) ?? 0);
    });
    const compact = vp.W < 560;
    const size = compact ? LABEL_COMPACT : LABEL;
    svg.classList.toggle('compact', compact);
    const items: LabelItem[] = ordered.map((n) => {
      const [ax, ay] = project(vp, pan, anchorOf(n.e, s.view));
      const w = s.masked ? size.badge : Math.ceil(textWidth(n.e.name, size.font)) + (compact ? 14 : 16);
      return { id: n.e.id, ax, ay, w, h: s.masked ? size.badge : size.h };
    });
    const avoid: Box[] = [
      // boutons de zoom (en bas à droite) et échelle (en bas à gauche)
      { x: vp.W - 168, y: vp.H - 62, w: 168, h: 62 },
      { x: 0, y: vp.H - 40, w: 90, h: 40 },
    ];
    if (windBox) avoid.push(windBox);
    // le dessin lui-même : les étiquettes se rangent autour tant qu'il y a de la place
    const [bx0, by0] = project(vp, pan, [vp.bounds.x0, vp.bounds.y0]);
    const [bx1, by1] = project(vp, pan, [vp.bounds.x1, vp.bounds.y1]);
    const drawing: Box = { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 };
    const placed = placeColumns(items, { W: vp.W, H: vp.H }, { drawing, avoid, gap: compact ? 3 : 4 });
    for (const n of nodes) {
      const p = placed.get(n.e.id);
      if (!p || s.hiddenFamilies.has(n.e.family)) {
        n.label.style.display = 'none';
        n.lead.style.display = 'none';
        continue;
      }
      n.label.style.display = '';
      n.lead.style.display = '';
      // le trait part du point d'attache vers le point le plus proche de l'étiquette
      const lx = Math.max(p.x, Math.min(p.ax, p.x + p.w));
      const ly = Math.max(p.y, Math.min(p.ay, p.y + p.h));
      n.leader.setAttribute('x1', p.ax.toFixed(1));
      n.leader.setAttribute('y1', p.ay.toFixed(1));
      n.leader.setAttribute('x2', lx.toFixed(1));
      n.leader.setAttribute('y2', ly.toFixed(1));
      n.dot.setAttribute('cx', p.ax.toFixed(1));
      n.dot.setAttribute('cy', p.ay.toFixed(1));
      n.box.setAttribute('x', p.x.toFixed(1));
      n.box.setAttribute('y', p.y.toFixed(1));
      n.box.setAttribute('width', String(p.w));
      n.box.setAttribute('height', String(p.h));
      n.box.setAttribute('rx', String(s.masked ? p.h / 2 : 6));
      n.text.setAttribute('x', (p.x + p.w / 2).toFixed(1));
      n.text.setAttribute('y', (p.y + p.h / 2 + size.font * 0.35).toFixed(1));
    }
  }

  // ---------- outils, clic, glisser, pincer, molette ----------
  const showZoom = () => {
    svg.dataset.zoom = pan.zoom.toFixed(2).replace(/\.?0+$/, '');
  };
  const zoomAround = (f: number, fx = vp.W / 2, fy = vp.H / 2) => {
    pan = zoomAt(vp, pan, fx, fy, f);
    showZoom();
    schedule();
  };
  const panBy = (dx: number, dy: number) => {
    pan = clampPan(vp, { ...pan, px: pan.px + dx, py: pan.py + dy });
    schedule();
  };
  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const [x, y] = local(e);
      zoomAround(Math.exp(-e.deltaY * 0.0015), x, y);
    },
    { passive: false },
  );
  // un clic ne donne pas le focus à un élément du dessin : la barre d'espace reste libre pour la Main
  svg.addEventListener('mousedown', (e) => e.preventDefault());

  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  let dragged = false;
  let shift = false;
  let lastType = 'mouse';
  let hoverRaf = 0;
  let hoverAt: { x: number; y: number } | null = null;

  svg.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    lastType = e.pointerType;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      travel = 0;
      dragged = false;
      shift = e.shiftKey;
    }
    if (e.pointerType === 'touch') setHover(null);
  });
  svg.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      // Pointeur à la souris ou au stylet : l'élément visé est entouré, son nom suit le pointeur
      if (tool !== 'pointer' || e.pointerType === 'touch' || pointers.size) return;
      hoverAt = { x: e.clientX, y: e.clientY };
      hoverRaf ||= requestAnimationFrame(() => {
        hoverRaf = 0;
        if (!hoverAt || tool !== 'pointer') return;
        const [x, y] = local({ clientX: hoverAt.x, clientY: hoverAt.y });
        const under = document.elementFromPoint(hoverAt.x, hoverAt.y);
        // sur une étiquette ou un bouton de zoom, rien n'est visé sur le dessin
        const onDrawing = under === svg || (!!under && svg.contains(under) && !under.closest('.lab'));
        setHover(onDrawing ? pickAt(x, y, pickTolerance('mouse')) : null, hoverAt.x, hoverAt.y);
      });
      return;
    }
    if (pointers.size >= 2) {
      const q = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (q) {
        const r = svg.getBoundingClientRect();
        const before = Math.hypot(p.x - q.x, p.y - q.y);
        const after = Math.hypot(e.clientX - q.x, e.clientY - q.y);
        if (before > 10) zoomAround(after / before, (e.clientX + q.x) / 2 - r.left, (e.clientY + q.y) / 2 - r.top);
        if (dragAction(tool, { fingers: pointers.size, shift, is3d: false }) === 'pan')
          panBy((e.clientX - p.x) / 2, (e.clientY - p.y) / 2);
      }
      dragged = true;
    } else {
      travel += Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (travel > TAP_SLOP) {
        dragged = true;
        if (dragAction(tool, { fingers: 1, shift, is3d: false }) === 'pan') {
          if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
          svg.classList.add('grabbing');
          panBy(e.clientX - p.x, e.clientY - p.y);
        }
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  const end = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (!pointers.size) svg.classList.remove('grabbing');
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') {
      hoverAt = null;
      setHover(null);
    }
  });
  // clic ou toucher sans glisser : l'étiquette touchée, sinon l'élément visé (Pointeur comme Main)
  svg.addEventListener('click', (e) => {
    if (dragged) {
      dragged = false;
      return;
    }
    const lab = (e.target as Element).closest('.lab')?.getAttribute('data-id');
    if (lab) {
      onSelect(lab);
      return;
    }
    const [x, y] = local(e);
    const id = pickAt(x, y, pickTolerance(lastType));
    if (id) onSelect(id);
  });

  // crochet de test, invisible : l'élément qu'un clic (ou un toucher) désignerait en ce point de la page
  Object.defineProperty(svg, 'abalofePick', {
    configurable: true,
    value: (clientX: number, clientY: number, pointerType = 'mouse'): string | null => {
      const [x, y] = local({ clientX, clientY });
      return pickAt(x, y, pickTolerance(pointerType));
    },
  });

  function setTool(t: ToolId): void {
    tool = t;
    svg.classList.toggle('tool-pointer', t === 'pointer');
    svg.classList.toggle('tool-hand', t === 'hand');
    svg.dataset.tool = t;
    if (t !== 'pointer') {
      hoverAt = null;
      setHover(null);
    }
  }
  setTool('pointer');

  function schedule(): void {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      layout();
    });
  }

  new ResizeObserver(schedule).observe(svg);
  // les polices embarquées changent la largeur des étiquettes une fois chargées
  void document.fonts?.ready.then(schedule);
  document.fonts?.addEventListener('loadingdone', schedule);

  return {
    set(next) {
      const prev = st;
      st = { ...(prev ?? (next as DiagramState)), ...next };
      if (!prev || next.anatomy !== undefined || next.view !== undefined) {
        if (!prev || next.anatomy !== prev.anatomy || next.view !== prev.view) {
          pan = { zoom: 1, px: 0, py: 0 };
          showZoom();
          build();
          return;
        }
      }
      restyle();
    },
    zoomBy(factor, fx = vp.W / 2, fy = vp.H / 2) {
      zoomAround(factor, fx, fy);
    },
    panBy,
    resetZoom() {
      pan = { zoom: 1, px: 0, py: 0 };
      showZoom();
      schedule();
    },
    get zoom() {
      return pan.zoom;
    },
    number: (id) => numbers.get(id) ?? 0,
    setTool,
    pickAt,
  };
}
