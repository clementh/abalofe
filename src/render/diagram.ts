// Schéma SVG d'un bateau (module « Comprendre ») : éléments cliquables colorés par famille, étiquettes (noms ou
// pastilles numérotées, ou aucune en « Schéma seul »), élément sélectionné en surbrillance, zoom et déplacement. Le dessin est recalculé en pixels à
// chaque changement de zoom : traits et pastilles gardent la même épaisseur quel que soit le zoom.
import { FAMILIES } from '../anatomy/families';
import type { AnatomyElement, BoatAnatomy, FamilyId, Shape, ViewId } from '../anatomy/types';
import { anchorOf, drawOrder, toDrawing, viewBounds } from './diagram-geometry';
import { placeColumns, type Box, type LabelItem } from './labels';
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
}

interface ShapeNode {
  shape: Shape;
  node: SVGPathElement | SVGCircleElement;
  hit: SVGPathElement | SVGCircleElement;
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

export function createDiagram(svg: SVGSVGElement, onSelect: (id: string) => void): Diagram {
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
  // traits d'étiquettes sous toutes les étiquettes : un trait ne barre jamais le nom d'un autre élément
  const leaders = svgEl('g', { class: 'leaders', 'aria-hidden': 'true' });
  const labels = svgEl('g', { class: 'labels', 'aria-hidden': 'true' });
  const overlay = svgEl('g', { class: 'overlay', 'aria-hidden': 'true' });
  svg.replaceChildren(deco, silhouette, layer, halo, leaders, labels, overlay);

  const activate = (ev: Event) => {
    const t = (ev.target as Element).closest('[data-id]');
    const id = t?.getAttribute('data-id');
    if (id) onSelect(id);
  };
  svg.addEventListener('click', activate);
  svg.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const t = (ev.target as Element).closest('.el');
    if (!t) return;
    ev.preventDefault();
    activate(ev);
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
        return { shape, node, hit };
      });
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
  function pathD(shape: Shape): string {
    if (!st || shape.kind === 'dot') return '';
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
        } else {
          const d = pathD(sn.shape);
          sn.node.setAttribute('d', d);
          sn.hit.setAttribute('d', d);
        }
      }
    }
    drawHalo();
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
          build();
          return;
        }
      }
      restyle();
    },
    zoomBy(factor, fx = vp.W / 2, fy = vp.H / 2) {
      pan = zoomAt(vp, pan, fx, fy, factor);
      schedule();
    },
    panBy(dx, dy) {
      pan = clampPan(vp, { ...pan, px: pan.px + dx, py: pan.py + dy });
      schedule();
    },
    resetZoom() {
      pan = { zoom: 1, px: 0, py: 0 };
      schedule();
    },
    get zoom() {
      return pan.zoom;
    },
    number: (id) => numbers.get(id) ?? 0,
  };
}
