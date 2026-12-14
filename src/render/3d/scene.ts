// Construction de la scène 3D (three.js) à partir de l'anatomie : un objet par élément, coloré par famille, avec ses
// zones de clic (plus larges que les cordages, pour le doigt) ; plan d'eau légèrement transparent ; flèche du vent.
// Aucun accès au DOM : la scène se construit aussi dans les tests unitaires.
import {
  BackSide,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { modelAnchor, solidPoints } from '../../anatomy/solids';
import type { BoatAnatomy, FamilyId, P3, Solid } from '../../anatomy/types';
import { BOATS } from '../../boats/boats';
import { clipOutline } from '../clip';
import type { BoatFrame } from './camera';

export interface SceneColors {
  families: Record<FamilyId, string>;
  sel: string;
  sea: string;
  sky: string;
  muted: string;
  /** contour de l'élément survolé par le Pointeur (par défaut : couleur de sélection) */
  hover?: string;
}

/** Brin d'un élément fin (tube, petite pièce, mousqueton) : ligne brisée et rayon, pour viser à l'écran. */
export interface Strand {
  points: P3[];
  r: number;
  closed: boolean;
}

/** Un élément du bateau dans la scène. */
export interface ElementObject {
  id: string;
  family: FamilyId;
  group: Group;
  /** objets touchés par un clic (zones élargies pour les cordages et les petites pièces) */
  pickables: Mesh[];
  /** volumes réellement dessinés : un clic sur eux l'emporte sur une zone élargie voisine */
  visuals: Mesh[];
  /** surfaces (coque, voiles, appendices) : visées au rayon */
  surfaces: Mesh[];
  /** éléments fins (cordages, espars, petites pièces, mousquetons) : visés à l'écran, avec une marge */
  strands: Strand[];
  /** surfaces qui cachent ce qui est derrière elles (coque, pont, voiles) */
  occluders: Mesh[];
  /** surbrillance visible à travers tout le reste, quand l'élément est choisi */
  xray: Group;
  anchor: P3;
  /** points du volume, pour trouver un point cliquable à l'écran */
  samples: P3[];
  setSelected(on: boolean): void;
  /** contour de l'élément visé par le Pointeur */
  setHovered(on: boolean): void;
}

export interface BoatScene {
  root: Group;
  elements: Map<string, ElementObject>;
  frame: BoatFrame;
  /** direction d'où vient le vent réel (repère du bateau, horizontale, unitaire) */
  windFrom: P3;
  /** point de la flèche du vent où poser le mot « Vent » */
  windLabel: P3;
  dispose(): void;
}

/** Repère du bateau (y vers tribord, repère indirect) → repère de three.js (direct) : on retourne l'axe y. */
export const toThree = (p: P3): Vector3 => new Vector3(p[0], -p[1], p[2]);

/** Rayon des tubes selon la famille, quand les données ne le précisent pas (m). */
const TUBE_R: Record<FamilyId, number> = {
  hull: 0.018,
  spars: 0.03,
  standing: 0.007,
  running: 0.009,
  sails: 0.012,
  fittings: 0.015,
};
/** zone de clic minimale autour d'un tube ou d'une petite pièce (m) */
const PICK_R = 0.06;
/** rayon du fil d'un mousqueton (m) */
const CLIP_R = 0.008;

/** Contour fermé d'un mousqueton en 3D : dans le plan qui contient le fil et l'horizontale qui lui est perpendiculaire. */
export function clipLoop(s: Extract<Solid, { kind: 'clip' }>): P3[] {
  const d = s.dir;
  let side: P3 = [-d[1], d[0], 0];
  const n = Math.hypot(side[0], side[1]);
  side = n > 1e-6 ? [side[0] / n, side[1] / n, 0] : [0, 1, 0];
  const a = s.at;
  const pts = clipOutline(s.len).loop.map(([u, v]): P3 => [
    a[0] + d[0] * u + side[0] * v,
    a[1] + d[1] * u + side[1] * v,
    a[2] + d[2] * u + side[2] * v,
  ]);
  return [...pts, pts[0]!];
}

/**
 * Tube le long d'une ligne brisée, fermé à ses deux bouts : un anneau de sommets par point, orienté par transport
 * parallèle (le tube ne vrille pas), élargi aux coudes pour garder son épaisseur.
 */
export function tubeGeometry(points: readonly P3[], r: number, radial: number): BufferGeometry {
  const pts = points.map(toThree).filter((p, i, a) => i === 0 || p.distanceToSquared(a[i - 1]!) > 1e-10);
  if (pts.length < 2) pts.push(pts[0]!.clone().add(new Vector3(0, 0, 1e-3)));
  const n = pts.length;
  const dirs = pts.slice(1).map((p, i) => p.clone().sub(pts[i]!).normalize());
  const tangents = pts.map((_, i) => {
    const a = dirs[Math.max(0, i - 1)]!;
    const b = dirs[Math.min(dirs.length - 1, i)]!;
    return a.clone().add(b).normalize();
  });
  const t0 = tangents[0]!;
  let normal = Math.abs(t0.z) < 0.9 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
  normal = normal.sub(t0.clone().multiplyScalar(normal.dot(t0))).normalize();
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = tangents[i]!;
    normal = normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize();
    const bi = new Vector3().crossVectors(t, normal);
    // au coude, l'anneau est oblique : on l'élargit pour que le tube garde son épaisseur
    const a = dirs[Math.max(0, i - 1)]!;
    const scale = Math.min(2, 1 / Math.max(0.5, a.dot(t)));
    for (let k = 0; k < radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      const off = normal
        .clone()
        .multiplyScalar(Math.cos(ang) * r * scale)
        .add(bi.clone().multiplyScalar(Math.sin(ang) * r));
      const p = pts[i]!;
      pos.push(p.x + off.x, p.y + off.y, p.z + off.z);
    }
  }
  const first = pts[0]!;
  const last = pts[n - 1]!;
  pos.push(first.x, first.y, first.z, last.x, last.y, last.z);
  const c0 = n * radial;
  const c1 = c0 + 1;
  const index: number[] = [];
  for (let i = 0; i + 1 < n; i++)
    for (let k = 0; k < radial; k++) {
      const a = i * radial + k;
      const b = i * radial + ((k + 1) % radial);
      index.push(a, b, b + radial, a, b + radial, a + radial);
    }
  for (let k = 0; k < radial; k++) {
    index.push(c0, (k + 1) % radial, k);
    index.push(c1, (n - 1) * radial + k, (n - 1) * radial + ((k + 1) % radial));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function meshGeometry(s: Extract<Solid, { kind: 'mesh' }>): BufferGeometry {
  const g = new BufferGeometry();
  const pos: number[] = [];
  for (const p of s.vertices) pos.push(p[0], -p[1], p[2]);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(s.faces.flatMap((f) => [f[0], f[1], f[2]]));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Points sur l'axe d'un tube, en évitant ses extrémités (ouvertes). */
function alongTube(points: readonly P3[]): P3[] {
  const out: P3[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    for (const t of [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.94])
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

/** Centres de faces d'un maillage (au plus une quarantaine) : des points qui sont vraiment sur la surface. */
function faceCentres(s: Extract<Solid, { kind: 'mesh' }>): P3[] {
  const step = Math.max(1, Math.floor(s.faces.length / 40));
  const out: P3[] = [];
  for (let i = 0; i < s.faces.length; i += step) {
    const [a, b, c] = s.faces[i]!.map((k) => s.vertices[k]!) as [P3, P3, P3];
    out.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]);
  }
  return out;
}

/** Couleur de la famille éclaircie, pour les grandes surfaces (coque, voiles) : le bateau reste lisible. */
function tint(hex: string, k: number): Color {
  return new Color(hex).lerp(new Color('#ffffff'), k);
}

export function buildBoatScene(anatomy: BoatAnatomy, colors: SceneColors): BoatScene {
  const root = new Group();
  root.name = `boat-${anatomy.boatId}`;
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const keep = <T extends BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const mat = <T extends Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const pickMaterial = mat(new MeshBasicMaterial({ visible: false }));
  const selColor = new Color(colors.sel);
  const xrayMaterial = mat(
    new MeshBasicMaterial({
      color: selColor,
      transparent: true,
      opacity: 0.35,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
    }),
  );

  const hoverColor = new Color(colors.hover ?? colors.sel);
  const hoverSheath = mat(
    new MeshBasicMaterial({ color: hoverColor, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  const hoverEdge = mat(new LineBasicMaterial({ color: hoverColor, transparent: true, opacity: 0.95 }));

  const elements = new Map<string, ElementObject>();
  for (const e of anatomy.elements) {
    const group = new Group();
    group.name = e.id;
    group.userData.id = e.id;
    const famHex = colors.families[e.family];
    const lineColor = new Color(famHex);
    const surfaceColor = tint(famHex, e.family === 'sails' ? 0.7 : e.family === 'hull' ? 0.35 : 0.2);
    const lineMat = mat(new MeshLambertMaterial({ color: lineColor }));
    const surfMat = mat(new MeshLambertMaterial({ color: surfaceColor, side: DoubleSide }));
    // petites surfaces posées sur une grande (fenêtre, têtière, foc devant la grand-voile) : dessinées devant
    const overlayMat = mat(
      new MeshLambertMaterial({
        color: surfaceColor,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const edgeMat = mat(new LineBasicMaterial({ color: new Color(famHex).multiplyScalar(0.75) }));
    const pickables: Mesh[] = [];
    const occluders: Mesh[] = [];
    const xray = new Group();
    xray.visible = false;
    xray.renderOrder = 20;
    const visuals: Mesh[] = [];
    const surfaces: Mesh[] = [];
    const strands: Strand[] = [];
    // contour de survol : gaine autour des éléments fins, arêtes et bords des surfaces
    const hover = new Group();
    hover.visible = false;
    hover.renderOrder = 15;

    for (const s of e.model.solids) {
      if (s.kind === 'clip') {
        const loop = clipLoop(s);
        const g = keep(tubeGeometry(loop, CLIP_R, 6));
        const m = new Mesh(g, lineMat);
        m.userData.id = e.id;
        m.userData.clip = true;
        m.name = 'clip';
        visuals.push(m);
        group.add(m);
        const pick = new Mesh(keep(tubeGeometry(loop, PICK_R, 5)), pickMaterial);
        pick.userData.id = e.id;
        pickables.push(pick);
        group.add(pick);
        xray.add(new Mesh(g, xrayMaterial));
        hover.add(new Mesh(keep(tubeGeometry(loop, CLIP_R * 2.5, 6)), hoverSheath));
        strands.push({ points: loop, r: CLIP_R, closed: true });
      } else if (s.kind === 'tube') {
        const r = s.r ?? TUBE_R[e.family];
        const g = keep(tubeGeometry(s.points, r, e.family === 'spars' ? 10 : 6));
        const m = new Mesh(g, lineMat);
        m.userData.id = e.id;
        visuals.push(m);
        group.add(m);
        const pick = new Mesh(r >= PICK_R ? g : keep(tubeGeometry(s.points, PICK_R, 5)), pickMaterial);
        pick.userData.id = e.id;
        pickables.push(pick);
        group.add(pick);
        xray.add(new Mesh(g, xrayMaterial));
        hover.add(new Mesh(keep(tubeGeometry(s.points, Math.max(r * 2.2, r + 0.012), 6)), hoverSheath));
        strands.push({ points: [...s.points], r, closed: false });
      } else if (s.kind === 'ball') {
        const g = keep(new SphereGeometry(s.r, 14, 10));
        const m = new Mesh(g, lineMat);
        m.userData.id = e.id;
        m.position.copy(toThree(s.at));
        visuals.push(m);
        group.add(m);
        const pg = keep(new SphereGeometry(Math.max(s.r * 1.6, PICK_R), 8, 6));
        const pick = new Mesh(pg, pickMaterial);
        pick.position.copy(m.position);
        pick.userData.id = e.id;
        pickables.push(pick);
        group.add(pick);
        const x = new Mesh(g, xrayMaterial);
        x.position.copy(m.position);
        xray.add(x);
        const hs = new Mesh(keep(new SphereGeometry(s.r * 1.7, 12, 8)), hoverSheath);
        hs.position.copy(m.position);
        hover.add(hs);
        strands.push({ points: [s.at], r: s.r, closed: false });
      } else {
        const g = keep(meshGeometry(s));
        const small = s.flat && (g.boundingSphere?.radius ?? 0) < 0.9;
        const m = new Mesh(g, small || (s.flat && e.id === 'jib') ? overlayMat : surfMat);
        m.userData.id = e.id;
        visuals.push(m);
        group.add(m);
        // arêtes vives soulignées (bouchains, tableau, bords de dérive) : formes lisibles comme sur un schéma
        const edges = keep(new EdgesGeometry(g, 28));
        if (!s.flat) group.add(new LineSegments(edges, edgeMat));
        pickables.push(m);
        occluders.push(m);
        surfaces.push(m);
        xray.add(new Mesh(g, xrayMaterial));
        hover.add(new LineSegments(edges, hoverEdge));
      }
    }
    group.add(xray, hover);
    const base = new Map<MeshLambertMaterial, Color>([
      [lineMat, lineColor],
      [surfMat, surfaceColor],
      [overlayMat, surfaceColor],
    ]);
    let selected = false;
    let hovered = false;
    const paint = () => {
      for (const [m, c] of base) {
        m.color.copy(selected ? selColor : c);
        if (selected) m.emissive.copy(selColor).multiplyScalar(0.35);
        else if (hovered) m.emissive.copy(hoverColor).multiplyScalar(0.25);
        else m.emissive.setRGB(0, 0, 0);
      }
    };
    elements.set(e.id, {
      id: e.id,
      family: e.family,
      group,
      pickables,
      visuals,
      surfaces,
      strands,
      occluders,
      xray,
      anchor: modelAnchor(e.model),
      samples: e.model.solids.flatMap((s) =>
        s.kind === 'ball'
          ? [s.at]
          : s.kind === 'tube'
            ? alongTube(s.points)
            : s.kind === 'clip'
              ? alongTube(clipLoop(s)).filter((_, i) => i % 3 === 0)
              : faceCentres(s),
      ),
      setSelected(on) {
        selected = on;
        paint();
        xray.visible = on;
      },
      setHovered(on) {
        hovered = on;
        paint();
        hover.visible = on;
      },
    });
    root.add(group);
  }

  // ---------- repère du bateau pour la caméra ----------
  const all = anatomy.elements.flatMap((e) => e.model.solids.flatMap(solidPoints));
  const extent = (f: (...v: number[]) => number, k: 0 | 1 | 2) => f(...all.map((p) => p[k]));
  const lo: P3 = [extent(Math.min, 0), extent(Math.min, 1), extent(Math.min, 2)];
  const hi: P3 = [extent(Math.max, 0), extent(Math.max, 1), extent(Math.max, 2)];
  const spec = BOATS[anatomy.boatId];
  const hull = anatomy.elements.find((e) => e.id === 'hull');
  const hullTop = hull ? Math.max(...hull.model.solids.flatMap(solidPoints).map((p) => p[2])) : 0.4;
  const cat = spec.type === 'catamaran';
  const helmX = spec.crew[0]?.x ?? -0.5;
  const mast = anatomy.elements.find((e) => e.id === 'mast');
  const mastX = mast ? Math.min(...mast.model.solids.flatMap(solidPoints).map((p) => p[0])) + 0.1 : spec.L / 4;
  // barreur assis au vent (bâbord), sur le bord du pont ou sur la coque au vent du catamaran : la caméra est à
  // hauteur de ses yeux, juste derrière lui, et regarde le guindant de la grand-voile, en avant du mât
  const helmEye: P3 = [Math.min(helmX, -spec.L * 0.18) - 0.35, -(spec.B / 2 + 0.05), hullTop + (cat ? 0.95 : 0.85)];
  const helmLook: P3 = [mastX + 0.6, 0.3, hullTop + 0.55];

  // ---------- plan d'eau, ciel, vent ----------
  const water = new Mesh(
    keep(new CircleGeometry(90, 72)),
    mat(
      new MeshLambertMaterial({
        color: new Color(colors.sea),
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  water.name = 'water';
  water.renderOrder = 10;
  root.add(water);
  // dôme du ciel : ferme l'horizon quand on regarde par-dessous
  const sky = new Mesh(
    keep(new SphereGeometry(95, 24, 12)),
    mat(new MeshBasicMaterial({ color: new Color(colors.sky), side: BackSide })),
  );
  sky.name = 'sky';
  root.add(sky);

  // vent réel : de bâbord avant, à 45° de l'axe du bateau (au près bâbord amures). La flèche flotte au vent de la
  // tête de mât, comme une girouette : elle reste dans le champ quelle que soit la vue
  const windFrom: P3 = [Math.SQRT1_2, -Math.SQRT1_2, 0];
  const len = Math.max(1.0, hi[2] * 0.2);
  const mastTop = mast
    ? mast.model.solids.flatMap(solidPoints).reduce((a, b) => (b[2] > a[2] ? b : a))
    : ([0, 0, hi[2]] as P3);
  const head: P3 = [mastTop[0] + windFrom[0] * 0.5, mastTop[1] + windFrom[1] * 0.5, mastTop[2] + 0.35];
  const tail: P3 = [head[0] + windFrom[0] * len, head[1] + windFrom[1] * len, head[2]];
  // la caméra cadre le bateau et sa flèche de vent
  const frame: BoatFrame = {
    lo: [lo[0], Math.min(lo[1], tail[1]), lo[2]],
    hi: [Math.max(hi[0], tail[0]), hi[1], Math.max(hi[2], tail[2] + 0.2)],
    helmEye,
    helmLook,
  };
  const windMat = mat(new MeshLambertMaterial({ color: new Color(colors.muted) }));
  const wind = new Group();
  wind.name = 'wind';
  const dir = toThree(head).sub(toThree(tail)).normalize();
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
  const shaft = new Mesh(keep(new CylinderGeometry(0.035, 0.035, len * 0.75, 10)), windMat);
  shaft.position.copy(toThree(tail).add(dir.clone().multiplyScalar(len * 0.375)));
  shaft.quaternion.copy(q);
  const tip = new Mesh(keep(new ConeGeometry(0.12, len * 0.25, 14)), windMat);
  tip.position.copy(toThree(tail).add(dir.clone().multiplyScalar(len * 0.875)));
  tip.quaternion.copy(q);
  wind.add(shaft, tip);
  root.add(wind);

  return {
    root,
    elements,
    frame,
    windFrom,
    windLabel: [tail[0], tail[1], tail[2] + 0.3],
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
