# Abalofe bêta — cadrage

Document de référence pour les nouveautés publiées sur la branche `beta` (https://clementh.github.io/abalofe/beta/).
Décisions prises avec Clément le 13 décembre 2026.

## Objectif

L'application comporte deux modules :

- **Mettre en application** : le jeu actuel (poids de l'équipage, gîte, assiette, défis) ;
- **Comprendre** : l'anatomie et le fonctionnement de chacun des 5 bateaux (Optimist, RS Feva, ILCA, Hobie Cat 14,
  Hobie Cat 16).

**Principe du module Comprendre : on ne joue pas, on comprend ce qui fait quoi, comment et pourquoi.** Pas de
score ni de chrono. Le temps y est toujours figé ; un bouton « Laisser filer le temps », actif tant qu'on le maintient
appuyé, permet d'observer l'évolution (rotation du bateau, dessalage…) ; dès qu'on le lâche, le temps se fige de
nouveau.

## Décisions

1. **Réglages statiques et dynamiques**, au sens des clubs de voile :
   - statiques (à terre) : quête du mât, tension du gréement, position du pied de mât, tension de livarde
     (Optimist), rotation maximale du mât (catamaran)… ;
   - dynamiques (en navigation) : écoute, hale-bas, cunningham, bordure, chariot, dérive, barre, poids et position
     de l'équipage, gîte.
   Partout où un effet est affiché, l'application indique s'il vient d'un réglage statique ou dynamique.
2. **Familles d'éléments** : coque et appendices, mâture (espars), gréement dormant, gréement courant, voilure,
   accastillage. Une couleur par famille. Les fiches de chaque bateau sont rédigées par l'agent et seront **validées par des
   moniteurs** que Clément consultera ; tant qu'elles ne le sont pas, elles portent la mention « à valider par un
   moniteur ». On avance sans attendre cette validation ; les points en suspens sont listés dans `a-valider.md`.
   Respecter les particularités : livarde et mât non haubané sur l'Optimist, mât autoporteur de l'ILCA (pas de
   gréement dormant), pas de dérive sur les Hobie Cat 14 et 16 (coques asymétriques), gennaker et bout-dehors du
   RS Feva, foc et deux trapèzes du Hobie Cat 16.
3. **3D** : three.js est autorisé (dépendance d'exécution, embarquée dans le build : le jeu reste hors ligne).
   **La version « fichier unique » (`abalofe.html`) est retirée.** La PWA installable reste le moyen de jouer hors
   ligne.
4. **Limite du modèle** : en mode « temps arrêté », l'effet de l'écoute, de la dérive, de la barre, du poids et de
   la gîte est **calculé** par le modèle physique (à étendre : aujourd'hui la voile se règle seule). Les autres
   réglages (cunningham, bordure, hale-bas, quête, tension du gréement, rotation de mât…) sont **expliqués
   qualitativement** : flèche de tendance et texte, sans calcul.
5. **Méthode** : une branche par étape, une PR vers `beta`, fusionnée par Clément. Avant que le code commence, une
   fiche décrit le comportement attendu de l'étape et Clément la valide.

## Étapes

| # | Étape | Contenu |
|---|-------|---------|
| 0 | Préparation | Retrait du fichier unique ; tests navigateur sur le build normal ; ce cadrage dans `docs/beta/` |
| 1 | Deux modules + schémas | Accueil à deux modules ; Comprendre : vues de dessus et de côté, éléments cliquables par famille, fiches, case « masquer les noms » |
| 2 | Vue 3D | Vue à la 3ᵉ personne de chaque bateau (three.js), mêmes éléments cliquables et mêmes fiches |
| 3 | Temps arrêté | Direction et force du vent, angle au vent, vitesse (plafonnée par le modèle, marche arrière comprise), angle de barre, **gîte**, écoute, dérive, poids ; affichage de toutes les forces et du comportement qui en résulte (avancer, reculer, lofer, abattre, gîter, redresser), origine statique ou dynamique de chaque effet ; bouton à maintenir « Laisser filer le temps » pour voir le bateau tourner, accélérer, gîter ou dessaler, figé de nouveau au relâchement |
| 4 | Virer et empanner | Défi : virer de bord et empanner sans safran, par le seul déplacement de l'équipage |
| 5 | Mode moniteur | À préciser : projection sur grand écran, bateau et défi imposés, commentaire |

## Règles inchangées

`CONTRIBUTING.md` s'applique : code en anglais, interface et documentation en français, test d'abord, modèle
physique documenté dans `docs/model.md`, aucune ressource chargée depuis Internet, `npm run check` et
`npm run test:e2e` avant tout commit. Aucune mention de Claude dans les commits ni dans les PR.
