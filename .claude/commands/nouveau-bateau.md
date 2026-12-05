---
description: Ajoute un nouveau support (dériveur ou catamaran) à Abalofe
argument-hint: <nom du bateau>
---

Ajoute le support « $ARGUMENTS » à Abalofe :

1. Recherche ses caractéristiques (longueur, largeur, masse, surface de voile, nombre d'équipiers, rappel, trapèze, foc)
   et cite tes sources dans la PR. Les gains `kGite`, `kAssiette` et la vitesse de référence `vRefKn` (au travers par
   10 nœuds) sont à estimer par analogie avec les bateaux existants : indique-le.
2. Fais écrire par l'agent `testeur` les tests : fiche valide, symétrie, vitesse plausible, faisabilité des défis.
3. Ajoute l'entrée dans `src/boats/boats.json` et l'identifiant dans le type `BoatId`. Ajoute un dessin de coque dans
   `src/render/shapes.ts` seulement si la forme générique ne convient pas.
4. Lance `npm run check` et `npm run test:e2e`, puis fais relire par `physicien-voile`.
5. Ouvre une PR qui décrit le comportement attendu sur l'eau, avec la mention « valeurs à valider par un moniteur ».
