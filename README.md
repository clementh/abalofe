# Abalofe

**Apprendre à barrer avec son poids.** Un jeu web pour comprendre et s'entraîner sur l'influence de la position de
l'équipage (gîte, assiette) sur la trajectoire d'un Optimist, d'un RS Feva, d'un ILCA, d'un Hobie Cat 14 et d'un
Hobie Cat 16.

👉 Jouer : https://clementh.github.io/abalofe/

## Ce qu'on y apprend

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

## Version hors ligne en un seul fichier

`abalofe.html` contient tout le jeu (code, styles, polices) dans un seul fichier de 200 Ko : il s'ouvre dans
n'importe quel navigateur sans connexion, depuis le disque, une clé USB ou une pièce jointe. On le récupère :

- sur le site : https://clementh.github.io/abalofe/abalofe.html (clic droit → enregistrer) ;
- ou dans les artefacts de la dernière exécution de la CI (« abalofe-hors-ligne ») ;
- ou en local avec `npm run build:fichier` (résultat dans `dist-fichier/`).

## Développement

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typage + lint + tests + build
npm run build:fichier  # version hors ligne : dist-fichier/abalofe.html
npm run test:e2e   # test navigateur
```

Le modèle physique est décrit dans [docs/modele.md](docs/modele.md). Les conventions de contribution (humaines et IA)
sont dans [CLAUDE.md](CLAUDE.md).

Les caractéristiques des bateaux sont approximatives : les retours de moniteurs sont les bienvenus (ouvrir une issue en
décrivant le comportement attendu sur l'eau).
