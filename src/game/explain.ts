// Explications pédagogiques : traduit l'état du bateau en une règle de voile lisible.
import type { Boat, Forces, State } from '../physics/model';
import { DEG } from '../physics/model';

export interface Explication {
  titre: string;
  texte: string;
}

export function explain(st: State, f: Forces, b: Boat): Explication {
  const heel = (-f.sgn * st.phi) / DEG; // > 0 : gîte sous le vent
  const a = Math.abs(f.awa) / DEG;
  if (a < 30 && st.v < 0.6)
    return {
      titre: 'Bout au vent',
      texte:
        "Le bateau est arrêté face au vent. Pour repartir sans safran : gîte-le au vent et recule le poids, l'avant va abattre.",
    };
  if (f.choque > 0.2)
    return {
      titre: 'Trop de gîte',
      texte:
        'La voile se choque toute seule pour ne pas dessaler : tu perds de la puissance. Fais du rappel pour remettre le bateau à plat.',
    };
  if (b.type === 'cata' && f.risque > 0.5)
    return {
      titre: 'Attention, ça enfourne',
      texte: "L'étrave sous le vent plonge. Recule tout l'équipage vers l'arrière.",
    };
  if (b.type === 'cata' && f.vole)
    return {
      titre: 'Une coque vole',
      texte:
        "C'est l'allure la plus rapide en catamaran, à condition de garder la coque au ras de l'eau en dosant le rappel ou le trapèze.",
    };
  const g = Math.abs(f.nGite);
  const as = Math.abs(f.nAssiette);
  if (heel > 6 && g >= as)
    return {
      titre: 'Gîte sous le vent : le bateau lofe',
      texte:
        "La voile, déportée sous le vent, tire l'avant vers le vent. Pour aller tout droit, remets à plat ; pour lofer sans barre, laisse gîter.",
    };
  if (heel < -4 && g >= as)
    return {
      titre: 'Gîte au vent : le bateau abat',
      texte:
        'En faisant gîter au vent, tu fais tourner le bateau loin du vent. Très utile au portant ou pour abattre sans safran.',
    };
  if (f.xr > 0.03 * b.L)
    return {
      titre: 'Poids devant : le bateau lofe',
      texte:
        "Le centre de dérive (CD) avance devant le centre vélique (CV) : l'avant remonte vers le vent. Bien par petit temps, pénalisant dans la brise.",
    };
  if (f.xr < -0.03 * b.L)
    return {
      titre: 'Poids derrière : le bateau abat',
      texte:
        "Le centre de dérive recule derrière le centre vélique : l'avant s'écarte du vent. Au portant dans la brise, ça libère l'étrave.",
    };
  if (f.trimF > 1.08)
    return {
      titre: 'Assiette à corriger',
      texte:
        f.xo > f.xr
          ? "Par ce petit temps, avance le poids pour sortir le tableau arrière de l'eau."
          : "Dans cette brise au portant, recule le poids pour aider l'étrave à déjauger.",
    };
  return {
    titre: 'Bateau équilibré',
    texte: "Ni ardent ni mou : le bateau tient sa route presque sans barre. C'est l'objectif.",
  };
}

/** Pourquoi le bateau a chaviré, en une phrase. */
export function explainCapsize(st: State, f: Forces): string {
  if (st.chavire === 'Enfournement')
    return "L'étrave a plongé : au portant dans la brise, recule tout l'équipage vers l'arrière.";
  const sousLeVent = -f.sgn * st.phi > 0;
  return sousLeVent
    ? 'Trop de gîte sous le vent : fais du rappel plus tôt, ou abats/lofe pour soulager.'
    : "Chavirage au vent : l'équipage était trop au vent pour la force du vent. Rentre quand le bateau se redresse.";
}
