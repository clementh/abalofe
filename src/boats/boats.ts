// Catalogue des supports : les caractéristiques vivent dans boats.json et sont validées au chargement.
// Valeurs approximatives, à faire valider par des moniteurs (voir docs/modele.md).
import raw from './boats.json';

export interface CrewMember {
  nom: string;
  /** masse en kg */
  masse: number;
  /** position longitudinale (m), > 0 vers l'avant, depuis le centre du bateau */
  x: number;
  /** position latérale (m), > 0 vers tribord */
  y: number;
}

export interface BoatSpec {
  nom: string;
  type: 'deriveur' | 'cata';
  /** longueur et largeur (m) */
  L: number;
  B: number;
  /** masse de la coque gréée (kg) */
  masse: number;
  /** surface de voile (m²) */
  voile: number;
  /** bras de levier de gîte : hauteur du centre vélique + profondeur du centre de dérive (m) */
  hCE: number;
  /** dériveur : hauteur métacentrique de forme (m) */
  GM?: number;
  /** catamaran : hauteur du centre de gravité de la plateforme (m) */
  hCG?: number;
  /** portée supplémentaire du rappel et du trapèze au-delà du bord (m), 0 si absent */
  rappel: number;
  trapeze: number;
  foc: boolean;
  /** gain de la tendance de route due à la gîte et à l'assiette */
  kGite: number;
  kAssiette: number;
  /** vitesse de référence au travers par 10 nœuds, à plat (nœuds) — sert à étalonner la traînée */
  vRefKn: number;
  /** angle de chavirage (degrés) */
  cap: number;
  equipage: CrewMember[];
}

export type BoatId = 'optimist' | 'feva' | 'ilca' | 'hobie14' | 'hobie16';

const num = (v: unknown, nom: string, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new Error(`${nom} doit être un nombre entre ${min} et ${max} (reçu : ${String(v)})`);
  }
  return v;
};

/** Vérifie qu'une fiche bateau est complète et physiquement plausible ; lève une erreur explicite sinon. */
export function validateBoat(id: string, v: unknown): BoatSpec {
  if (typeof v !== 'object' || v === null) throw new Error(`${id} : fiche absente`);
  const o = v as Record<string, unknown>;
  const p = (k: string) => `${id}.${k}`;
  if (typeof o.nom !== 'string' || !o.nom) throw new Error(`${p('nom')} manquant`);
  if (o.type !== 'deriveur' && o.type !== 'cata') throw new Error(`${p('type')} doit être "deriveur" ou "cata"`);
  const spec: BoatSpec = {
    nom: o.nom,
    type: o.type,
    L: num(o.L, p('L'), 1.5, 10),
    B: num(o.B, p('B'), 0.8, 6),
    masse: num(o.masse, p('masse'), 10, 1000),
    voile: num(o.voile, p('voile'), 1, 60),
    hCE: num(o.hCE, p('hCE'), 0.5, 8),
    rappel: num(o.rappel, p('rappel'), 0, 1.5),
    trapeze: num(o.trapeze, p('trapeze'), 0, 1.5),
    foc: o.foc === true,
    kGite: num(o.kGite, p('kGite'), 0, 3),
    kAssiette: num(o.kAssiette, p('kAssiette'), 0, 3),
    vRefKn: num(o.vRefKn, p('vRefKn'), 1, 30),
    cap: num(o.cap, p('cap'), 20, 90),
    equipage: [],
  };
  if (spec.type === 'deriveur') spec.GM = num(o.GM, p('GM'), 0.05, 1);
  else spec.hCG = num(o.hCG, p('hCG'), 0.1, 2);
  if (!Array.isArray(o.equipage) || o.equipage.length < 1 || o.equipage.length > 2) {
    throw new Error(`${p('equipage')} doit contenir 1 ou 2 équipiers`);
  }
  spec.equipage = o.equipage.map((c: unknown, i: number) => {
    const m = (c ?? {}) as Record<string, unknown>;
    const q = `${p('equipage')}[${i}]`;
    if (typeof m.nom !== 'string' || !m.nom) throw new Error(`${q}.nom manquant`);
    return {
      nom: m.nom,
      masse: num(m.masse, `${q}.masse`, 20, 150),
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
