# Abalofe

**Apprendre à barrer avec son poids.** Un jeu web pour comprendre et s'entraîner sur l'influence de la position de
l'équipage (gîte, assiette) sur la trajectoire d'un Optimist, d'un RS Feva, d'un ILCA, d'un Hobie Cat 14 et d'un
Hobie Cat 16.

👉 Jouer : https://clementh.github.io/abalofe/

🧪 Version bêta (branche `beta`, nouveautés en test) : https://clementh.github.io/abalofe/beta/

## Ce qu'on y apprend

L'accueil propose deux modules ; le bateau choisi est le même dans les deux.

**Comprendre** (version bêta) : l'anatomie de chaque bateau, en vue de dessus, de côté et en 3D, au près bâbord
amures. On ne joue pas : le temps est figé, on observe et on comprend.

- Chaque élément (coque et appendices, mâture, gréement dormant et courant, voilure, accastillage) est cliquable et
  ouvre sa fiche : à quoi il sert, comment on le règle (**réglage statique** à terre ou **dynamique** en navigation),
  sa particularité sur ce bateau.
- « Masquer les noms » remplace les noms par des numéros pour se tester ; « Voir le nom » donne la réponse.
- « Schéma seul » ne montre que le dessin, sans noms ni traits ; les cases de familles filtrent ce qui est dessiné
  (l'accastillage, fait de petites pièces, est masqué au départ).
- Zoom au doigt, à la molette ou aux boutons pour atteindre les petites pièces.
- Vue 3D : tourner autour du bateau en glissant, zoomer en pinçant ; vues Arrière, Avant, Travers, Dessus et Place du
  barreur, « Recentrer ». Mêmes éléments, mêmes fiches. Elle se charge à sa première ouverture et marche hors ligne.

**Mettre en application** : barrer avec son poids.

- **Gîte sous le vent → le bateau lofe ; gîte au vent → il abat.**
- **Poids devant → le bateau lofe ; poids derrière → il abat.**
- Un dériveur va le plus vite à plat ; chaque coup de barre freine.
- En catamaran : faire voler la coque au ras de l'eau, reculer au portant dans la brise pour ne pas enfourner.

Trois défis : slalom au travers sans safran, tenir le près sans safran, parcours avec barre pénalisée.

## Installer sur l'écran d'accueil (hors ligne)

Le site est une application installable (PWA) :

- **iPad, iPhone** : ouvrir https://clementh.github.io/abalofe/ dans Safari, touche **Partager** → « Sur l'écran
  d'accueil » ;
- **Android** : dans Chrome, menu ⋮ → « Installer l'application » ;
- **ordinateur** : icône d'installation dans la barre d'adresse de Chrome ou Edge.

Ouvrir l'appli installée une première fois avec du réseau : tout le jeu est alors mis en cache et il fonctionne
ensuite en mode avion. Une nouvelle version se télécharge en arrière-plan et s'applique à l'ouverture suivante.

## Développement

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typage + lint + tests + build
npm run test:e2e   # tests navigateur (sur le build normal, servi par vite preview)
```

Le modèle physique est décrit dans [docs/model.md](docs/model.md). Les conventions de contribution
sont dans [CONTRIBUTING.md](CONTRIBUTING.md). Les nouveautés de la bêta suivent le
[document de cadrage](docs/beta/cadrage.md).

Les caractéristiques des bateaux sont approximatives : les retours de moniteurs sont les bienvenus (ouvrir une issue en
décrivant le comportement attendu sur l'eau).
