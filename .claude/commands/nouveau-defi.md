---
description: Ajoute un défi (parcours de bouées) à Abalofe
argument-hint: <description du défi>
---

Ajoute le défi suivant : « $ARGUMENTS ».

1. Décris en une phrase la compétence de voile travaillée et la règle de barre (libre, bloquée, pénalisée).
2. Fais écrire par l'agent `testeur` un test de faisabilité dans `tests/unit/defis.test.ts` : un bot (voir
   `tests/helpers/sailors.ts`) doit réussir le défi sur **chaque** support. Enrichis le bot si la manœuvre l'exige.
3. Ajoute le mode dans `src/game/modes.ts` (parcours exprimé en longueurs de bateau `L`).
4. Lance `npm run check` et `npm run test:e2e`, fais relire par `relecteur`, puis ouvre une PR.
