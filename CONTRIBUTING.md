# Contribuer à Abalofe

Abalofe est un jeu web pédagogique : apprendre l'influence du poids de l'équipage (gîte, assiette) sur la trajectoire
d'un Optimist, d'un RS Feva, d'un ILCA, d'un Hobie Cat 14 et d'un Hobie Cat 16. Public : moniteurs et stagiaires de
club de voile.

**Langues** : le code (fichiers, fonctions, variables, identifiants HTML) est en **anglais** ; l'interface, les textes
affichés, les commentaires et la documentation sont en **français**.

## Commandes

- `npm run dev` : serveur de développement Vite
- `npm run check` : typage + lint + tests unitaires + build — **doit passer avant tout commit**
- `npm test` : tests unitaires (Vitest)
- `npm run test:e2e` : tests navigateur (Playwright) sur le build normal, construit puis servi par `vite preview` ;
  en local, `CHROME_PATH=/chemin/vers/chrome` si besoin
- `npm run format` : formatage Prettier

## Branches et publication

- `main` : version stable, publiée à la racine du site (https://clementh.github.io/abalofe/).
- `beta` : nouveautés à faire tester, publiée dans `/beta/` (https://clementh.github.io/abalofe/beta/).

GitHub Pages n'accepte qu'un site par dépôt : à chaque push sur `main` ou `beta`, la CI reconstruit les deux branches
et publie l'ensemble. La bêta est construite avec `ABALOFE_CHANNEL=beta` (titre et nom d'appli « Abalofe bêta »,
installable à côté de la version stable). Pour essayer ce build en local : `ABALOFE_CHANNEL=beta npm run build`.

Les nouveautés de la bêta (modules « Mettre en application » et « Comprendre », 3D, étapes) sont décrites dans le
[document de cadrage](docs/beta/cadrage.md) : une branche par étape, une PR vers `beta`.

## Architecture

```
src/
  boats/     boats.json (fiches bateaux) + boats.ts (types et validation)
  physics/   model.ts : modèle pur, sans DOM, entièrement testable en Node
  game/      modes et défis (modes.ts), explications (explain.ts), position conseillée (advice.ts),
             vecteurs de forces (vectors.ts) — sans DOM
  anatomy/   module « Comprendre », données pures sans DOM : familles (families.ts), fiches communes
             (catalogue.ts), gabarits de dessin (dinghy.ts, catamaran.ts, sail.ts, geometry.ts), volumes 3D
             (solids.ts : tubes, maillages, petites pièces), particularités de chaque bateau (boats/*.ts),
             assemblage et validation (anatomy.ts), noms masqués (mask.ts)
  render/    dessin canevas : sea.ts (plan d'eau), plan.ts (plan du bateau), instruments.ts, shapes.ts,
             view.ts (repère cap en haut), scene.ts (types partagés) ;
             schémas SVG de « Comprendre » : diagram.ts, diagram-geometry.ts, labels.ts (étiquettes),
             viewport.ts (zoom et déplacement), tools.ts (outils Pointeur et Main : glisser, raccourcis), pick.ts
             (élément visé, commun aux schémas et à la 3D), clip.ts (dessin du mousqueton des trapèzes) ;
             vue 3D de « Comprendre », chargée à la demande : 3d/camera.ts (orbite, vues prédéfinies, projection,
             sans three.js), 3d/labels3d.ts (noms flottants, sans three.js), 3d/scene.ts (objets three.js tirés de
             l'anatomie), 3d/view3d.ts (rendu, clics, glisser, noms)
  ui/        shell.ts (accueil, bouton Accueil, bateau partagé, adresse #appliquer / #comprendre),
             app.ts (jeu : état, commandes, boucle), understand.ts (module Comprendre), trackpad.ts,
             storage.ts (records, préférences et navigation locaux), dom.ts
tests/
  unit/      règles de voile, défis, fiches bateaux, anatomie, volumes 3D, caméra et scène 3D, schémas,
             explications, conseil, vecteurs, vue, trackpad, navigation et préférences mémorisées, outils et
             élément visé
  e2e/       navigateur : jeu, module Comprendre (schémas, 3D, outils Pointeur et Main), PWA hors ligne, aucune
             ressource externe
  helpers/   « marins » automatiques utilisés par les tests
docs/model.md   équations, conventions de signe, hypothèses, limites
docs/beta/      cadrage de la bêta et fiches validées de chaque étape
```

Le sens des dépendances est à sens unique : `ui → render → game → physics → boats`, et pour le module « Comprendre »
`ui → render → anatomy → boats` (la vue 3D est sous `render/3d/`). Rien sous `physics/`, `game/`, `anatomy/` ou
`boats/` n'accède au DOM (ESLint le vérifie).

**three.js est chargé à la demande** : seul `render/3d/` l'importe, et `ui/understand.ts` ne charge ce dossier que par
un `import()` dynamique, à la première ouverture de la vue 3D (ailleurs, `import type` uniquement). Le jeu et les
schémas ne le téléchargent donc jamais ; le morceau 3D est quand même dans le précache de la PWA (la 3D marche hors
ligne). `tests/e2e/view3d.spec.ts` vérifie les deux. Aucun modèle 3D n'est téléchargé : tout est construit par le
code à partir des données d'anatomie.

Un élément d'anatomie a un identifiant anglais, un nom français unique sur le bateau, une famille, un rôle, un réglage
éventuel (`static` ou `dynamic`), une particularité éventuelle et un dessin dans chaque vue (`hidden` : dessiné en
pointillé), ainsi qu'un volume 3D (`model`) tiré des mêmes cotes : un seul jeu de données pour les schémas et la 3D.
`line3`, `area3` et `dots3` (`geometry.ts`) produisent les trois à la fois ; un élément décrit vue par vue (`views`)
donne son volume explicitement. `validateAnatomy` le vérifie au chargement ; les textes portent `toValidate: true` tant qu'un moniteur ne
les a pas relus.

## Règles

1. **Toute modification du modèle physique s'accompagne d'un test** qui exprime la règle de voile visée
   (« poids devant = lofe »), pas une valeur magique. Mets aussi `docs/model.md` à jour.
2. **Écris le test d'abord**, vérifie qu'il échoue, puis implémente.
3. Les tests de **symétrie bâbord/tribord** et de **faisabilité des défis** ne doivent jamais être affaiblis pour faire
   passer un changement. Si l'un échoue, c'est le changement qui est en cause.
4. Respecte les conventions de signe de `docs/model.md` (phi > 0 = tribord dans l'eau, y > 0 = tribord, etc.).
5. Un nouveau bateau = une entrée dans `boats.json` (validée par `validateBoat`), sans code spécifique sauf le dessin
   de coque si nécessaire. Les valeurs sont approximatives : signale-les comme « à valider par un moniteur ».
6. TypeScript strict, pas de `any`, pas de `!` non justifié hors accès tableau. Les textes affichés venant de données
   passent par `textContent`, jamais par `innerHTML`.
7. Pas de nouvelle dépendance d'exécution sans raison écrite dans la PR. Le jeu doit rester léger et hors ligne :
   aucune ressource chargée depuis Internet (polices embarquées via `@fontsource`, voir `src/fonts.css`) ;
   `tests/e2e/no-external.spec.ts` le vérifie. Le site est une PWA (`vite.config.ts`, icônes dans `public/`, sources
   dans `assets-src/`) : tout fichier ajouté au build doit rester dans le précache, `tests/e2e/pwa.spec.ts` vérifie
   le fonctionnement hors ligne.
8. Finis toujours par `npm run check` ; pour un changement visible, lance aussi `npm run test:e2e`.

## Définition de « terminé »

- `npm run check` et `npm run test:e2e` passent ;
- la règle de voile concernée est testée ;
- `docs/model.md` est à jour si le modèle a changé ;
- la PR explique le comportement attendu sur l'eau, pour qu'un moniteur puisse le valider.
