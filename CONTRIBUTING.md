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
  render/    dessin canevas : sea.ts (plan d'eau), plan.ts (plan du bateau), instruments.ts, shapes.ts,
             view.ts (repère cap en haut), scene.ts (types partagés)
  ui/        app.ts (état, commandes, boucle), trackpad.ts, storage.ts (records et préférences locaux)
tests/
  unit/      règles de voile, défis, fiches bateaux, explications, conseil, vecteurs, vue, trackpad
  e2e/       navigateur : jeu, PWA hors ligne, aucune ressource externe
  helpers/   « marins » automatiques utilisés par les tests
docs/model.md   équations, conventions de signe, hypothèses, limites
docs/beta/      cadrage de la bêta
```

Le sens des dépendances est à sens unique : `ui → render → game → physics → boats`. Rien sous `physics/`, `game/` ou
`boats/` n'accède au DOM (ESLint le vérifie).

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
