// Vue 3D du module « Comprendre » (three.js), chargée à la demande : le bateau au près bâbord amures, temps figé.
// Tourner autour en glissant, zoomer en pinçant ou à la molette ; vues prédéfinies ; éléments cliquables et noms
// flottants (texte posé par textContent) ; rendu seulement quand quelque chose change (rien ne tourne à vide).
import {
  Color,
  Fog,
  HemisphereLight,
  DirectionalLight,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
  type Mesh,
} from 'three';
import { FAMILY_IDS } from '../../anatomy/families';
import type { BoatAnatomy, FamilyId, P3 } from '../../anatomy/types';
import type { Box } from '../labels';
import {
  candidateOrbits,
  centre,
  clampOrbit,
  FOV,
  fitDistance,
  interpolateOrbit,
  orbitPosition,
  presetOrbit,
  projectPoint,
  type Orbit,
  type PresetId,
} from './camera';
import { layoutLabels3d, type Label3dItem } from './labels3d';
import { buildBoatScene, toThree, type BoatScene, type SceneColors } from './scene';

export interface View3dState {
  anatomy: BoatAnatomy;
  boatName: string;
  selected: string | null;
  hiddenFamilies: ReadonlySet<FamilyId>;
  /** mode révision : numéros à la place des noms */
  masked: boolean;
  /** dessin seul : ni noms, ni traits, ni numéros */
  schemaOnly: boolean;
}

export interface View3d {
  set(next: Partial<View3dState>): void;
  preset(id: PresetId): void;
  zoomBy(factor: number): void;
  setActive(on: boolean): void;
  dispose(): void;
}

/** L'appareil ou le navigateur ne sait pas afficher de 3D (WebGL absent ou refusé). */
export class WebGLUnavailableError extends Error {
  constructor() {
    super('WebGL indisponible');
    this.name = 'WebGLUnavailableError';
  }
}

/** Le navigateur sait-il créer un contexte WebGL ? */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

const NS = 'http://www.w3.org/2000/svg';
const LABEL = { h: 22, badge: 24, font: 13 };
const LABEL_COMPACT = { h: 20, badge: 22, font: 12 };
const TRANSITION_MS = 650;

let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(s: string, size: number): number {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return s.length * size * 0.55;
  measureCtx.font = `600 ${size}px Barlow, system-ui, sans-serif`;
  return measureCtx.measureText(s).width;
}

/** Couleurs de la page (variables CSS, thème clair ou sombre), résolues en couleurs utilisables par three.js. */
function readColors(host: HTMLElement): SceneColors {
  const probe = document.createElement('span');
  probe.style.display = 'none';
  host.append(probe);
  const read = (v: string) => {
    probe.style.color = `var(${v})`;
    return getComputedStyle(probe).color || '#888888';
  };
  const families = Object.fromEntries(FAMILY_IDS.map((f) => [f, read(`--fam-${f}`)])) as Record<FamilyId, string>;
  const out = { families, sel: read('--sel'), sea: read('--sea'), sky: read('--dia-bg'), muted: read('--muted') };
  probe.remove();
  // three.js lit « rgb(r, g, b) » ; on écarte une éventuelle transparence
  const solid = (c: string) => c.replace(/^rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)$/, 'rgb($1,$2,$3)');
  return {
    families: Object.fromEntries(FAMILY_IDS.map((f) => [f, solid(out.families[f])])) as Record<FamilyId, string>,
    sel: solid(out.sel),
    sea: solid(out.sea),
    sky: solid(out.sky),
    muted: solid(out.muted),
  };
}

interface LabelNode {
  id: string;
  family: FamilyId;
  el: HTMLSpanElement;
  line: SVGLineElement;
  dot: SVGCircleElement;
}

export interface View3dCallbacks {
  /** un élément a été touché (pièce du bateau ou nom flottant) */
  onSelect(id: string): void;
  /** la caméra a quitté ou rejoint une vue prédéfinie */
  onPreset?(id: PresetId | null): void;
}

export function createView3d(host: HTMLElement, cb: View3dCallbacks): View3d {
  const onSelect = (id: string) => cb.onSelect(id);
  if (!hasWebGL()) throw new WebGLUnavailableError();
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: 'default' });
  } catch {
    throw new WebGLUnavailableError();
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.className = 'v3-canvas';
  canvas.setAttribute('role', 'img');
  canvas.tabIndex = -1;

  const leaders = document.createElementNS(NS, 'svg');
  leaders.setAttribute('class', 'v3-leaders');
  leaders.setAttribute('aria-hidden', 'true');
  const labelLayer = document.createElement('div');
  labelLayer.className = 'v3-labels';
  labelLayer.setAttribute('aria-hidden', 'true');
  const windText = document.createElement('span');
  windText.className = 'v3-wind';
  windText.textContent = 'Vent';
  labelLayer.append(windText);
  host.prepend(canvas, leaders, labelLayer);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 400);
  camera.up.set(0, 0, 1);
  scene.add(new HemisphereLight(0xffffff, 0x6f97a3, 1.7));
  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(-5, 7, 10);
  // lumière d'appoint de l'autre bord : une voile vue sous le vent n'est pas noire
  const fill = new DirectionalLight(0xffffff, 1.2);
  fill.position.set(3, -6, 4);
  scene.add(sun, fill);
  const colors = readColors(host);
  scene.background = new Color(colors.sky);
  // l'horizon se fond dans le ciel
  scene.fog = new Fog(new Color(colors.sky), 30, 95);

  let st: View3dState | null = null;
  let boat: BoatScene | null = null;
  let labels: LabelNode[] = [];
  let numbers = new Map<string, number>();
  let orbit: Orbit = { target: [0, 0, 1], azimuth: 215, elevation: 20, distance: 10 };
  let presetId: PresetId | null = 'default';
  let anim: { from: Orbit; to: Orbit; start: number; dur: number } | null = null;
  let raf = 0;
  let active = true;
  let W = 1;
  let H = 1;
  /** dernier calcul des éléments cachés par la coque ou les voiles (coûteux : pas à chaque image d'un glissé) */
  let occludedAt = 0;
  let occluded = new Set<string>();
  const ray = new Raycaster();
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const visible = (id: string) => {
    const o = boat?.elements.get(id);
    return !!o && !!st && !st.hiddenFamilies.has(o.family);
  };
  const maxDistance = () => (boat ? fitDistance(boat.frame, W / H) * 3 : 60);

  // ---------- état ----------
  function rebuild(): void {
    if (!st) return;
    if (boat) {
      scene.remove(boat.root);
      boat.dispose();
    }
    boat = buildBoatScene(st.anatomy, colors);
    scene.add(boat.root);
    numbers = new Map(st.anatomy.elements.map((e, i) => [e.id, i + 1]));
    labels = st.anatomy.elements.map((e) => {
      const el = document.createElement('span');
      el.className = `lab3 fam-${e.family}`;
      el.dataset.id = e.id;
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('class', `v3-leader fam-${e.family}`);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('class', `v3-anchor fam-${e.family}`);
      dot.setAttribute('r', '2.5');
      return { id: e.id, family: e.family, el, line, dot };
    });
    labelLayer.replaceChildren(windText, ...labels.map((l) => l.el));
    leaders.replaceChildren(...labels.flatMap((l) => [l.line, l.dot]));
    occludedAt = 0;
    goTo(presetOrbit(presetId ?? 'default', boat.frame, W / H), false);
    restyle();
  }

  function restyle(): void {
    if (!st || !boat) return;
    const s = st;
    for (const [id, o] of boat.elements) {
      o.group.visible = !s.hiddenFamilies.has(o.family);
      o.setSelected(id === s.selected);
    }
    host.classList.toggle('masked', s.masked);
    host.classList.toggle('schema-only', s.schemaOnly);
    host.dataset.selected = s.selected ?? '';
    host.dataset.boat = s.anatomy.boatId;
    host.dataset.shown = String([...boat.elements.values()].filter((o) => !s.hiddenFamilies.has(o.family)).length);
    canvas.setAttribute('aria-label', `Vue 3D : ${s.boatName}, au près bâbord amures. Glisse pour tourner autour.`);
    for (const l of labels) {
      const n = numbers.get(l.id) ?? 0;
      l.el.textContent = s.masked ? String(n) : (s.anatomy.elements.find((e) => e.id === l.id)?.name ?? '');
      l.el.classList.toggle('sel', l.id === s.selected);
      l.line.classList.toggle('sel', l.id === s.selected);
    }
    occludedAt = 0;
    invalidate();
  }

  // ---------- caméra ----------
  function apply(o: Orbit): void {
    orbit = o;
    const fov = o.fov ?? FOV;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const eye = orbitPosition(o);
    camera.position.copy(toThree(eye));
    camera.lookAt(toThree(o.target));
    camera.updateMatrixWorld();
    host.dataset.azimuth = o.azimuth.toFixed(1);
    host.dataset.elevation = o.elevation.toFixed(1);
    host.dataset.distance = o.distance.toFixed(2);
    if (host.dataset.preset !== (presetId ?? '')) {
      host.dataset.preset = presetId ?? '';
      cb.onPreset?.(presetId);
    }
  }

  function goTo(o: Orbit, smooth = true): void {
    const target = clampOrbit(o, Math.max(maxDistance(), o.distance));
    if (!smooth || reduceMotion) {
      anim = null;
      apply(target);
      invalidate();
      return;
    }
    anim = { from: orbit, to: target, start: performance.now(), dur: TRANSITION_MS };
    host.dataset.moving = 'true';
    invalidate();
  }

  // ---------- rendu à la demande ----------
  function invalidate(): void {
    if (raf || !active) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    raf = 0;
    if (!active || !boat) return;
    if (anim) {
      const t = Math.min(1, (now - anim.start) / anim.dur);
      apply(interpolateOrbit(anim.from, anim.to, t));
      if (t >= 1) {
        apply(anim.to);
        anim = null;
        delete host.dataset.moving;
        occludedAt = 0;
      }
    }
    renderer.render(scene, camera);
    layoutLabels(now);
    host.dataset.ready = 'true';
    if (anim) invalidate();
  }

  /** Le point est-il caché par une surface (coque, pont, voile) d'un autre élément ? */
  function isHidden(p: P3, ownId: string, eye: P3): boolean {
    if (!boat) return false;
    const from = toThree(eye);
    const to = toThree(p);
    const dist = from.distanceTo(to);
    ray.set(from, to.sub(from).normalize());
    ray.far = dist - 0.03;
    ray.near = 0;
    const occluders: Mesh[] = [];
    for (const [id, o] of boat.elements) if (id !== ownId && visible(id)) occluders.push(...o.occluders);
    const hit = ray.intersectObjects(occluders, false).length > 0;
    ray.far = Infinity;
    return hit;
  }

  function layoutLabels(now: number): void {
    if (!st || !boat) return;
    const s = st;
    const eye = orbitPosition(orbit);
    if (!anim || now - occludedAt > 160) {
      occluded = new Set(
        [...boat.elements.values()].filter((o) => visible(o.id) && isHidden(o.anchor, o.id, eye)).map((o) => o.id),
      );
      occludedAt = now;
      host.dataset.occluded = [...occluded].join(' ');
    }
    const wind = projectPoint(orbit, boat.windLabel, W, H);
    windText.hidden = wind.depth <= 0 || wind.x < 0 || wind.x > W || wind.y < 0 || wind.y > H;
    windText.style.transform = `translate(${wind.x.toFixed(1)}px, ${wind.y.toFixed(1)}px) translate(-50%, -100%)`;

    if (s.schemaOnly) {
      for (const l of labels) {
        l.el.hidden = true;
        l.line.style.display = 'none';
        l.dot.style.display = 'none';
      }
      host.dataset.labels = '0';
      return;
    }
    const compact = W < 560;
    const size = compact ? LABEL_COMPACT : LABEL;
    const items: Label3dItem[] = [];
    for (const l of labels) {
      const o = boat.elements.get(l.id);
      if (!o || !visible(l.id)) continue;
      const text = l.el.textContent ?? '';
      const w = s.masked ? size.badge : Math.ceil(textWidth(text, size.font)) + (compact ? 12 : 16);
      items.push({ id: l.id, anchor: o.anchor, w, h: s.masked ? size.badge : size.h, occluded: occluded.has(l.id) });
    }
    const avoid: Box[] = [{ x: W - 172, y: H - 64, w: 172, h: 64 }];
    if (!windText.hidden) avoid.push({ x: wind.x - 30, y: wind.y - 26, w: 60, h: 26 });
    const placed = layoutLabels3d(orbit, items, {
      W,
      H,
      centre: centre(boat.frame),
      selected: s.selected,
      avoid,
      maxRadius: compact ? 90 : 130,
    });
    host.dataset.labels = String(placed.size);
    host.classList.toggle('compact', compact);
    for (const l of labels) {
      const p = placed.get(l.id);
      if (!p) {
        l.el.hidden = true;
        l.line.style.display = 'none';
        l.dot.style.display = 'none';
        continue;
      }
      l.el.hidden = false;
      l.el.classList.toggle('behind', p.occluded && l.id !== s.selected);
      l.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      l.el.style.width = `${p.w}px`;
      l.el.style.height = `${p.h}px`;
      l.el.style.lineHeight = `${p.h}px`;
      l.el.style.fontSize = `${size.font}px`;
      const lx = Math.max(p.x, Math.min(p.ax, p.x + p.w));
      const ly = Math.max(p.y, Math.min(p.ay, p.y + p.h));
      l.line.style.display = '';
      l.dot.style.display = '';
      l.line.setAttribute('x1', p.ax.toFixed(1));
      l.line.setAttribute('y1', p.ay.toFixed(1));
      l.line.setAttribute('x2', lx.toFixed(1));
      l.line.setAttribute('y2', ly.toFixed(1));
      l.line.classList.toggle('behind', p.occluded && l.id !== s.selected);
      l.dot.setAttribute('cx', p.ax.toFixed(1));
      l.dot.setAttribute('cy', p.ay.toFixed(1));
    }
  }

  // ---------- montrer un élément caché ----------
  function reveal(id: string): void {
    if (!boat) return;
    const o = boat.elements.get(id);
    if (!o) return;
    const seen = (orb: Orbit) => {
      const p = projectPoint(orb, o.anchor, W, H);
      const inside = p.depth > 0 && p.x > 20 && p.x < W - 20 && p.y > 20 && p.y < H - 20;
      return inside && !isHidden(o.anchor, id, orbitPosition(orb));
    };
    if (seen(orbit)) return;
    const found = candidateOrbits(orbit).find(seen);
    if (found) {
      presetId = null;
      goTo(found);
    }
  }

  // ---------- clic, glisser, pincer, molette ----------
  function pick(clientX: number, clientY: number): string | null {
    if (!boat) return null;
    const r = canvas.getBoundingClientRect();
    const ndc = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const shown = [...boat.elements.values()].filter((o) => visible(o.id));
    // ce qui est dessiné l'emporte, sauf si une zone élargie (cordage fin, petite pièce) est nettement devant
    const exact = ray.intersectObjects(
      shown.flatMap((o) => o.visuals),
      false,
    )[0];
    const near = ray.intersectObjects(
      shown.flatMap((o) => o.pickables),
      false,
    )[0];
    const hit = exact && (!near || near.distance > exact.distance - 0.08) ? exact : near;
    const id = hit?.object.userData.id;
    return typeof id === 'string' ? id : null;
  }

  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) travel = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (pointers.size >= 2) {
      const q = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (q) {
        const before = Math.hypot(p.x - q.x, p.y - q.y);
        const after = Math.hypot(e.clientX - q.x, e.clientY - q.y);
        if (before > 10 && after > 10) zoom(before / after);
      }
      travel = Infinity;
    } else {
      travel += Math.hypot(dx, dy);
      if (travel > 6) {
        if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId);
        presetId = null;
        anim = null;
        // le bateau suit le doigt : glisser vers la droite fait tourner la caméra vers bâbord
        apply(
          clampOrbit(
            { ...orbit, azimuth: orbit.azimuth + dx * 0.4, elevation: orbit.elevation + dy * 0.3 },
            maxDistance(),
          ),
        );
        invalidate();
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  const end = (e: PointerEvent) => {
    const wasTap = pointers.size === 1 && travel <= 6 && e.type === 'pointerup';
    pointers.delete(e.pointerId);
    if (wasTap) {
      const id = pick(e.clientX, e.clientY);
      if (id) onSelect(id);
    }
    if (!pointers.size) {
      occludedAt = 0;
      invalidate();
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  // molette sur la vue entière, noms flottants compris
  host.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.0015));
    },
    { passive: false },
  );
  labelLayer.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('.lab3')?.dataset.id;
    if (id) onSelect(id);
  });

  function zoom(factor: number): void {
    presetId = null;
    const base = anim ? anim.to : orbit;
    anim = null;
    apply(clampOrbit({ ...base, distance: base.distance * factor }, maxDistance()));
    occludedAt = 0;
    invalidate();
  }

  // ---------- taille ----------
  function resize(): void {
    const r = host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    W = r.width;
    H = r.height;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    leaders.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // une vue prédéfinie garde tout le bateau à l'écran quand le cadre change
    if (presetId && boat && !anim) apply(presetOrbit(presetId, boat.frame, W / H));
    occludedAt = 0;
    invalidate();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  void document.fonts?.ready.then(() => invalidate());

  // crochet de test, invisible : un point de l'écran où un clic désigne l'élément demandé
  Object.defineProperty(host, 'abalofeHitPoint', {
    configurable: true,
    value: (id: string): { x: number; y: number } | null => {
      const o = boat?.elements.get(id);
      if (!o) return null;
      const r = canvas.getBoundingClientRect();
      for (const p of o.samples) {
        const q = projectPoint(orbit, p, W, H);
        if (q.depth <= 0 || q.x < 4 || q.y < 4 || q.x > W - 4 || q.y > H - 4) continue;
        const x = r.left + q.x;
        const y = r.top + q.y;
        const under = document.elementFromPoint(x, y);
        if (under !== canvas) continue;
        if (pick(x, y) === id) return { x, y };
      }
      return null;
    },
  });

  return {
    set(next) {
      const prev = st;
      st = { ...(prev ?? (next as View3dState)), ...next };
      if (!prev || (next.anatomy && next.anatomy !== prev.anatomy)) {
        resize();
        rebuild();
        return;
      }
      const newlySelected = next.selected !== undefined && next.selected !== prev.selected ? next.selected : null;
      restyle();
      if (newlySelected && visible(newlySelected)) reveal(newlySelected);
    },
    preset(id) {
      if (!boat) return;
      presetId = id;
      goTo(presetOrbit(id, boat.frame, W / H));
    },
    zoomBy: zoom,
    setActive(on) {
      active = on;
      if (on) resize();
    },
    dispose() {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      boat?.dispose();
      renderer.dispose();
      canvas.remove();
      leaders.remove();
      labelLayer.remove();
    },
  };
}
