// Catalogue des supports : les caractéristiques vivent dans boats.json et sont validées au chargement.
// Valeurs approximatives, à faire valider par des moniteurs (voir docs/model.md).
import raw from './boats.json';

export interface CrewMember {
  name: string;
  /** masse en kg */
  mass: number;
  /** position longitudinale (m), > 0 vers l'avant, depuis le centre du bateau */
  x: number;
  /** position latérale (m), > 0 vers tribord */
  y: number;
}

export interface BoatSpec {
  name: string;
  type: 'dinghy' | 'catamaran';
  /** longueur et largeur (m) */
  L: number;
  B: number;
  /** masse de la coque gréée (kg) */
  hullMass: number;
  /** surface de voile (m²) */
  sailArea: number;
  /** bras de levier de gîte : hauteur du centre vélique + profondeur du centre de dérive (m) */
  hCE: number;
  /** dériveur : hauteur métacentrique de forme (m) */
  GM?: number;
  /** catamaran : hauteur du centre de gravité de la plateforme (m) */
  hCG?: number;
  /** portée supplémentaire du rappel et du trapèze au-delà du bord (m), 0 si absent */
  hiking: number;
  trapeze: number;
  jib: boolean;
  /** gain de la tendance de route due à la gîte et à l'assiette */
  kHeel: number;
  kTrim: number;
  /** vitesse de référence au travers par 10 nœuds, à plat (nœuds) — sert à étalonner la traînée */
  vRefKn: number;
  /** angle de chavirage (degrés) */
  capsizeAngle: number;
  crew: CrewMember[];
}

export type BoatId = 'optimist' | 'feva' | 'ilca' | 'hobie14' | 'hobie16';

const num = (v: unknown, name: string, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new Error(`${name} doit être un nombre entre ${min} et ${max} (reçu : ${String(v)})`);
  }
  return v;
};

/** Vérifie qu'une fiche bateau est complète et physiquement plausible ; lève une erreur explicite sinon. */
export function validateBoat(id: string, v: unknown): BoatSpec {
  if (typeof v !== 'object' || v === null) throw new Error(`${id} : fiche absente`);
  const o = v as Record<string, unknown>;
  const p = (k: string) => `${id}.${k}`;
  if (typeof o.name !== 'string' || !o.name) throw new Error(`${p('name')} manquant`);
  if (o.type !== 'dinghy' && o.type !== 'catamaran') throw new Error(`${p('type')} doit être "dinghy" ou "catamaran"`);
  const spec: BoatSpec = {
    name: o.name,
    type: o.type,
    L: num(o.L, p('L'), 1.5, 10),
    B: num(o.B, p('B'), 0.8, 6),
    hullMass: num(o.hullMass, p('hullMass'), 10, 1000),
    sailArea: num(o.sailArea, p('sailArea'), 1, 60),
    hCE: num(o.hCE, p('hCE'), 0.5, 8),
    hiking: num(o.hiking, p('hiking'), 0, 1.5),
    trapeze: num(o.trapeze, p('trapeze'), 0, 1.5),
    jib: o.jib === true,
    kHeel: num(o.kHeel, p('kHeel'), 0, 3),
    kTrim: num(o.kTrim, p('kTrim'), 0, 3),
    vRefKn: num(o.vRefKn, p('vRefKn'), 1, 30),
    capsizeAngle: num(o.capsizeAngle, p('capsizeAngle'), 20, 90),
    crew: [],
  };
  if (spec.type === 'dinghy') spec.GM = num(o.GM, p('GM'), 0.05, 1);
  else spec.hCG = num(o.hCG, p('hCG'), 0.1, 2);
  if (!Array.isArray(o.crew) || o.crew.length < 1 || o.crew.length > 2) {
    throw new Error(`${p('crew')} doit contenir 1 ou 2 équipiers`);
  }
  spec.crew = o.crew.map((c: unknown, i: number) => {
    const m = (c ?? {}) as Record<string, unknown>;
    const q = `${p('crew')}[${i}]`;
    if (typeof m.name !== 'string' || !m.name) throw new Error(`${q}.name manquant`);
    return {
      name: m.name,
      mass: num(m.mass, `${q}.mass`, 20, 150),
      x: num(m.x, `${q}.x`, -spec.L / 2, spec.L / 2),
      y: num(m.y, `${q}.y`, -spec.B, spec.B),
    };
  });
  return spec;
}

export const BOATS: Record<BoatId, BoatSpec> = Object.fromEntries(
  Object.entries(raw).map(([id, v]) => [id, validateBoat(id, v)]),
) as Record<BoatId, BoatSpec>;

export const BOAT_IDS = Object.keys(BOATS) as BoatId[];
