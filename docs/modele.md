# Modèle physique d'Abalofe

Le modèle est **pédagogique** : il cherche à reproduire les tendances qu'on enseigne sur l'eau, pas à prédire des
vitesses exactes. Code : `src/physics/model.ts`. Caractéristiques des bateaux : `src/boats/boats.json` (valeurs
approximatives, à faire valider par des moniteurs).

## Conventions

| Grandeur       | Convention                                                             |
| -------------- | ---------------------------------------------------------------------- |
| Repère monde   | x vers l'est, y vers le nord (m) ; le vent réel vient du nord          |
| Cap `psi`      | radians, sens horaire depuis le nord                                   |
| Gîte `phi`     | > 0 : tribord dans l'eau                                               |
| Équipier       | `x` > 0 vers l'avant, `y` > 0 vers tribord (m, depuis le centre)       |
| `awa`          | angle du vent apparent, > 0 si le vent vient de tribord                |
| `sgn`          | +1 vent de tribord, -1 vent de bâbord                                  |
| Tendances `n*` | sans dimension, > 0 = rotation horaire ; lofer = tourner du côté `sgn` |
| Barre `delta`  | radians, > 0 = virer vers tribord                                      |

## Forces de la voile

La voile est réglée automatiquement. Pression dynamique :
`q = ½ ρ S AWS² (1 − choque) cos²φ`, avec des coefficients de propulsion et de force latérale tabulés selon |AWA|.
Si le bateau gîte trop sous le vent (au-delà de 18° pour un dériveur, 12° pour un catamaran), la voile **choque
d'elle-même** (jusqu'à 75 %), comme le ferait un barreur.

## Roulis (gîte)

`I φ̈ = M_voile + M_équipage + M_coque − c φ̇`

- `M_voile = −sgn · F_latérale · hCE · cos φ` (pousse sous le vent ; `hCE` inclut la profondeur du centre de dérive) ;
- `M_équipage = g Σ mᵢ yᵢ cos φ` ;
- dériveur : `M_coque = −m g GM sin(2φ)/2` (stabilité de forme) ;
- catamaran : ressort très raide tant que les deux coques sont dans l'eau, plafonné au moment de redressement de la
  plateforme autour de la coque sous le vent (`m_coque (B/2 cos φ − hCG sin φ) + m_équipage B/2 cos φ`).
  Au-delà, une coque **vole**.

Chavirage si |φ| dépasse l'angle `cap` du bateau.

## Lacet (route)

Vitesse de lacet visée : `r* = (v/L)(n_barre + n_gîte + n_assiette) + n_vent_debout`, atteinte avec un temps de
réponse de 0,35 s.

- `n_barre = 1,6 δ` ;
- `n_gîte = −kGite φ` → **gîte sous le vent = lofe, gîte au vent = abat** ;
- `n_assiette = sgn · kAssiette · Cs (0,04 + 3 xr/L)` → **poids devant = lofe, poids derrière = abat**
  (`xr` : déplacement du centre de gravité par rapport à la position neutre ; 0,04 donne un léger ardent naturel) ;
- `n_vent_debout` : face au vent **et presque arrêté** (v < 1 m/s), l'avant finit par abattre d'un côté. Il s'annule
  dès que le bateau avance : au près établi, un dériveur à plat reste légèrement ardent (test `feva-ilca.test.ts`).

## Vitesse

`m · 1,1 · v̇ = F_propulsion − R`, avec `R = kH v² · régime · trimF · heelF · (1 + 0,8 δ²) + kLin v` (kLin = 2).

- `régime = 0,5 + 0,5 · min(1, v/vRef)⁴` : sous la vitesse de référence, la moitié « vague » de la traînée chute
  très vite (∝ v⁶), seule reste la traînée de frottement (∝ v²). Sans ce terme, le portant et le petit temps étaient
  trop lents (ILCA à 36 % du vent au vent arrière par 10 nœuds, contre 40 à 48 % en réalité) ;

- coefficients de propulsion au portant : 1,2 à 150°, 1,25 à 180° (traînée d'une voile choquée en grand) ;
- `kH` est **étalonné** pour que chaque bateau atteigne `vRefKn` au travers par 10 nœuds, à plat, assiette neutre ;
- `trimF` pénalise l'écart à l'assiette optimale : poids devant par petit temps, derrière dans la brise au portant ;
- `heelF` pénalise la gîte (un catamaran gagne un peu quand une coque vole juste) ;
- chaque degré de barre freine.

## Enfournement (catamarans)

Risque calculé au portant sur le **vent réel** (au portant, un cata rapide ramène le vent apparent vers le travers) :
il croît avec la vitesse et le poids vers l'avant. Au-delà de 1 : enfournement.

## Vecteurs de forces (plan du bateau)

Le bouton **Forces** (touche F) dessine sur le plan du bateau les forces horizontales, calculées par
`src/game/vecteurs.ts` à partir des grandeurs du modèle. Elles **illustrent** les tendances de route ; le lacet reste
calculé par les termes `n*` ci-dessus.

- Au **centre vélique** (violet) : propulsion `Fdrive` vers l'avant, force latérale `Fside` sous le vent, et leur
  somme, la force vélique (tirets).
- Au **centre de dérive** (vert) : résistance `R` vers l'arrière, et anti-dérive `−Fside` au vent (pas de dérive
  latérale modélisée : elle équilibre exactement la force latérale).
- Points d'application : `x_CV = x_mât − 0,16 L` ; `y_CV = hCE sin φ` (la gîte décale la voile sous le vent) ;
  `x_CD = x_CV + 0,5 (0,04 L + 3 xr)` (le CD suit le centre de gravité, même forme que `n_assiette`).
- Conséquence, vérifiée par `tests/unit/vecteurs.test.ts` : le couple force latérale / anti-dérive a toujours le signe
  de `n_assiette` (**poids devant : le CD passe devant le CV, le bateau lofe**), et le couple propulsion /
  résistance celui de `n_gite` (**gîte sous le vent : la propulsion tire sous le vent de l'axe, le bateau lofe**).
- Longueur des flèches proportionnelle à la force (échelle fixe par bateau, plafonnée), valeur en newtons affichée.

## Limites connues

Pas de vagues, de courant ni de dérive latérale ; voile réglée automatiquement ; pas de virement ni d'empannage
modélisés spécifiquement ; coefficients approximatifs. Toute amélioration passe par un test qui exprime la règle visée.
