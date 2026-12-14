// Anatomie des cinq bateaux : assemblage des fiches communes (catalogue.ts) et des particularités de chaque bateau
// (boats/*.ts), puis validation au chargement, sur le modèle de validateBoat.
import { BOAT_IDS, type BoatId } from '../boats/boats';
import { CATALOGUE, type ElementId } from './catalogue';
import { FAMILY_IDS, isFamilyId } from './families';
import type { Geometry } from './geometry';
import type { AnatomyElement, BoatAnatomy, FamilyId, Setting, Shape } from './types';
import { feva } from './boats/feva';
import { hobie14, hobie16 } from './boats/hobie';
import { ilca } from './boats/ilca';
import { optimist } from './boats/optimist';

/** Un élément d'un bateau : fiche commune, géométrie, et ce qui change sur ce bateau. */
export interface ItemSpec {
  id: ElementId;
  geo: Geometry;
  name?: string;
  role?: string;
  /** null : ne se règle pas sur ce bateau */
  setting?: Setting | null;
  specific?: string;
}

export interface BoatSource {
  items: ItemSpec[];
  emptyFamilies: Partial<Record<FamilyId, string>>;
}

/** Fusionne fiches communes et particularités ; ordre : par famille, puis dans l'ordre donné. */
export function assemble(boatId: BoatId, src: BoatSource): BoatAnatomy {
  const elements = src.items.map((it): AnatomyElement => {
    const def = CATALOGUE[it.id];
    const setting = it.setting === null ? undefined : (it.setting ?? ('setting' in def ? def.setting : undefined));
    const e: AnatomyElement = {
      id: it.id,
      name: it.name ?? def.name,
      family: def.family,
      role: it.role ?? def.role,
      views: { top: it.geo.top, side: it.geo.side },
      model: it.geo.model,
      toValidate: true,
    };
    if (setting) e.setting = setting;
    if (it.specific) e.specific = it.specific;
    return e;
  });
  const order = (f: FamilyId) => FAMILY_IDS.indexOf(f);
  elements.sort((a, b) => order(a.family) - order(b.family));
  return { boatId, elements, emptyFamilies: src.emptyFamilies };
}

const fail = (msg: string): never => {
  throw new Error(msg);
};

function validateShape(s: unknown, where: string): void {
  if (typeof s !== 'object' || s === null) fail(`${where} : forme absente`);
  const o = s as Record<string, unknown>;
  const pt = (p: unknown, w: string) => {
    if (!Array.isArray(p) || p.length !== 2 || !p.every((v) => typeof v === 'number' && Number.isFinite(v)))
      fail(`${w} : point invalide`);
  };
  if (o.kind === 'clip') {
    pt(o.at, where);
    pt(o.dir, where);
    const d = o.dir as [number, number];
    if (Math.abs(Math.hypot(d[0], d[1]) - 1) > 1e-6) fail(`${where} : direction du mousqueton non unitaire`);
    if (typeof o.len !== 'number' || !(o.len > 0)) fail(`${where} : longueur du mousqueton invalide`);
  } else if (o.kind === 'dot') {
    pt(o.at, where);
    if (typeof o.r !== 'number' || !(o.r > 0)) fail(`${where} : rayon invalide`);
  } else if (o.kind === 'line' || o.kind === 'area') {
    const min = o.kind === 'line' ? 2 : 3;
    if (!Array.isArray(o.points) || o.points.length < min) fail(`${where} : au moins ${min} points`);
    (o.points as unknown[]).forEach((p) => pt(p, where));
    if (o.kind === 'area' && o.holes !== undefined) {
      if (!Array.isArray(o.holes)) fail(`${where} : trous invalides`);
      for (const h of o.holes as unknown[]) {
        if (!Array.isArray(h) || h.length < 3) fail(`${where} : trou invalide`);
        (h as unknown[]).forEach((p) => pt(p, where));
      }
    }
  } else fail(`${where} : type de forme inconnu (${String(o.kind)})`);
}

function validateSolid(s: unknown, where: string): void {
  if (typeof s !== 'object' || s === null) fail(`${where} : volume 3D absent`);
  const o = s as Record<string, unknown>;
  const p3 = (p: unknown) => {
    if (!Array.isArray(p) || p.length !== 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v)))
      fail(`${where} : point 3D invalide`);
  };
  if (o.kind === 'clip') {
    p3(o.at);
    p3(o.dir);
    const d = o.dir as [number, number, number];
    if (Math.abs(Math.hypot(d[0], d[1], d[2]) - 1) > 1e-6) fail(`${where} : direction 3D du mousqueton non unitaire`);
    if (typeof o.len !== 'number' || !(o.len > 0)) fail(`${where} : longueur 3D du mousqueton invalide`);
  } else if (o.kind === 'ball') {
    p3(o.at);
    if (typeof o.r !== 'number' || !(o.r > 0)) fail(`${where} : rayon 3D invalide`);
  } else if (o.kind === 'tube') {
    if (!Array.isArray(o.points) || o.points.length < 2) fail(`${where} : tube 3D d'au moins 2 points`);
    (o.points as unknown[]).forEach(p3);
    if (o.r !== undefined && (typeof o.r !== 'number' || !(o.r > 0))) fail(`${where} : rayon 3D invalide`);
  } else if (o.kind === 'mesh') {
    if (!Array.isArray(o.vertices) || o.vertices.length < 3) fail(`${where} : maillage 3D sans sommets`);
    (o.vertices as unknown[]).forEach(p3);
    const n = (o.vertices as unknown[]).length;
    if (!Array.isArray(o.faces) || o.faces.length === 0) fail(`${where} : maillage 3D sans faces`);
    for (const f of o.faces as unknown[])
      if (!Array.isArray(f) || f.length !== 3 || !f.every((i) => Number.isInteger(i) && i >= 0 && i < n))
        fail(`${where} : face 3D invalide`);
  } else fail(`${where} : type de volume 3D inconnu (${String(o.kind)})`);
}

/**
 * Vérifie l'anatomie d'un bateau : identifiants et noms uniques, familles connues, une géométrie dans chaque vue
 * et un volume 3D, réglages statiques ou dynamiques, phrase explicative pour chaque famille vide. Lève une erreur explicite sinon.
 */
export function validateAnatomy(id: string, v: unknown): BoatAnatomy {
  if (typeof v !== 'object' || v === null) fail(`${id} : anatomie absente`);
  const a = v as Record<string, unknown>;
  if (!Array.isArray(a.elements) || a.elements.length === 0) fail(`${id}.elements : liste vide`);
  const ids = new Set<string>();
  const names = new Set<string>();
  const present = new Set<FamilyId>();
  for (const [i, raw] of (a.elements as unknown[]).entries()) {
    const e = (raw ?? {}) as Record<string, unknown>;
    const w = `${id}.elements[${i}]`;
    if (typeof e.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(e.id)) fail(`${w}.id invalide`);
    const eid = e.id as string;
    if (ids.has(eid)) fail(`${id} : identifiant en double (${eid})`);
    ids.add(eid);
    if (typeof e.name !== 'string' || !e.name.trim()) fail(`${id}.${eid}.name manquant`);
    const name = (e.name as string).toLocaleLowerCase('fr');
    if (names.has(name)) fail(`${id} : nom en double (${String(e.name)})`);
    names.add(name);
    if (!isFamilyId(e.family)) fail(`${id}.${eid}.family inconnue (${String(e.family)})`);
    present.add(e.family as FamilyId);
    if (typeof e.role !== 'string' || !e.role.trim()) fail(`${id}.${eid}.role manquant`);
    if (e.setting !== undefined) {
      const s = (e.setting ?? {}) as Record<string, unknown>;
      if (s.type !== 'static' && s.type !== 'dynamic')
        fail(`${id}.${eid}.setting.type doit être "static" ou "dynamic"`);
      if (typeof s.text !== 'string' || !s.text.trim()) fail(`${id}.${eid}.setting.text manquant`);
    }
    if (e.specific !== undefined && (typeof e.specific !== 'string' || !e.specific.trim()))
      fail(`${id}.${eid}.specific vide`);
    if (e.toValidate !== true && e.toValidate !== false) fail(`${id}.${eid}.toValidate manquant`);
    const views = (e.views ?? {}) as Record<string, unknown>;
    for (const view of ['top', 'side']) {
      const ev = views[view] as Record<string, unknown> | undefined;
      if (!ev || !Array.isArray(ev.shapes) || ev.shapes.length === 0)
        fail(`${id}.${eid}.views.${view} : géométrie absente`);
      (ev!.shapes as Shape[]).forEach((s, k) => validateShape(s, `${id}.${eid}.views.${view}.shapes[${k}]`));
    }
    const m = (e.model ?? {}) as Record<string, unknown>;
    if (!Array.isArray(m.solids) || m.solids.length === 0) fail(`${id}.${eid}.model : volume 3D absent`);
    (m.solids as unknown[]).forEach((s, k) => validateSolid(s, `${id}.${eid}.model.solids[${k}]`));
  }
  const empty = (a.emptyFamilies ?? {}) as Record<string, unknown>;
  for (const f of FAMILY_IDS) {
    const text = empty[f];
    if (present.has(f) && text !== undefined) fail(`${id}.emptyFamilies.${f} : la famille n'est pas vide`);
    if (!present.has(f) && (typeof text !== 'string' || !text.trim()))
      fail(`${id}.emptyFamilies.${f} : phrase explicative manquante pour une famille vide`);
  }
  return v as BoatAnatomy;
}

const SOURCES: Record<BoatId, () => BoatSource> = { optimist, feva, ilca, hobie14, hobie16 };

export const ANATOMY: Record<BoatId, BoatAnatomy> = Object.fromEntries(
  BOAT_IDS.map((id) => [id, validateAnatomy(id, assemble(id, SOURCES[id]()))]),
) as Record<BoatId, BoatAnatomy>;
