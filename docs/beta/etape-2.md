# Étape 2 — Vue 3D à la 3ᵉ personne (module « Comprendre »)

Fiche de comportement attendu, à valider par Clément avant le code.

## Accès

- Dans Comprendre, le choix de vue devient : **Dessus** / **Côté** / **3D**.
- La vue 3D reprend le bateau choisi, au près bâbord amures, voiles établies, sur un plan d'eau calme, avec une
  flèche ou une girouette qui indique le vent réel.
- Le temps est figé : le bateau ne bouge pas. Dans Comprendre, on ne joue pas, on observe et on comprend. La gîte,
  les réglages et le bouton à maintenir « Laisser filer le temps » arrivent à l'étape 3 : il faut les forces et les
  réglages pour que le mouvement ait un sens.

## Caméra

- Vue par défaut : 3ᵉ personne, trois quarts arrière au vent, un peu au-dessus du bateau (comme dans un jeu vidéo).
- Tourner autour du bateau en glissant (doigt ou souris), zoomer en pinçant ou à la molette, boutons + / −.
- Boutons de vues prédéfinies : **Arrière**, **Avant**, **Travers**, **Dessus**, **Place du barreur**.
- Un bouton « Recentrer » ramène à la vue par défaut.
- **Outils Pointeur et Main** (ajoutés après coup, voir `etape-1.md`), mêmes boutons et mêmes raccourcis que pour les
  schémas :
  - **Pointeur** (par défaut) : glisser ne fait pas tourner la caméra ; l'élément visé est entouré (gaine colorée
    autour d'un cordage, contour d'une surface) et son nom suit le curseur ; un clic ouvre sa fiche. Les éléments fins
    se visent à l'écran avec une marge, sauf s'ils sont derrière une voile ou la coque ; un espar ou une petite pièce
    collé à une surface (mât dans le fourreau, latte) reste visable. Au doigt, deux doigts tournent autour du bateau et
    pincent pour zoomer.
  - **Main** : glisser tourne autour du bateau ; **Maj + glisser** (ou deux doigts) déplace la vue, sans perdre le
    bateau (le point regardé reste dans sa boîte) ; « Recentrer » et les vues prédéfinies le ramènent au centre. Un clic
    sans glisser ouvre la fiche, comme sur les schémas.
  - La barre d'espace maintenue passe en Main ; la molette et le pincement zooment toujours.
- **Mousquetons** : en 3D aussi, chaque fil de trapèze des Hobie se termine par un mousqueton (anneau en D), visible en
  zoomant.

## Éléments

- Mêmes éléments, mêmes familles, mêmes couleurs et mêmes fiches que les schémas de l'étape 1 : un seul jeu de
  données pour les trois vues.
- Cliquer sur un élément du bateau ou sur son nom ouvre sa fiche et le met en surbrillance ; la caméra pivote
  doucement pour le montrer s'il est caché.
- Les noms flottent à côté des éléments et restent lisibles quand on tourne ; ceux qui sont derrière la coque ou la
  voile s'estompent.
- « Masquer les noms », « Schéma seul » et les filtres de familles (accastillage masqué par défaut) fonctionnent
  comme sur les schémas.
- Les éléments sous l'eau (dérive, safrans, bas de coque) sont visibles à travers une eau légèrement transparente.

## Allure et légèreté

- Bateaux dessinés par le code, en formes simplifiées mais justes (proportions, nombre de coques, position du mât,
  forme des voiles) ; aucun modèle téléchargé.
- La 3D n'est chargée qu'à l'ouverture de cette vue : le jeu et les schémas restent aussi rapides qu'avant ; elle
  reste disponible hors ligne.
- Tablette et téléphone récents : fluide. Si l'appareil ne sait pas afficher de 3D, un message le dit et propose les
  schémas.

## Ce qui sera vérifié

- La vue 3D s'ouvre pour les 5 bateaux, sans erreur, en ligne et hors ligne.
- Cliquer sur un élément (ou son nom) ouvre la bonne fiche ; « Masquer les noms » et les filtres fonctionnent.
- Les vues prédéfinies et « Recentrer » placent la caméra au bon endroit.
- Le jeu « Mettre en application » et les schémas fonctionnent comme avant, et ne chargent pas three.js.

## Hors de cette étape

Gîte, réglages et forces (étape 3), navigation en 3D dans le jeu (pas prévu).

## Écarts à la réalisation

- **Travers** montre le bateau depuis tribord (sous le vent), comme le schéma de côté, pour comparer les deux vues.
- **Recentrer** est rangé avec les vues prédéfinies, au-dessus de la vue ; seuls les boutons + / − sont posés sur la
  3D (moins de place prise sur le bateau).
- **Flèche du vent** : elle flotte au vent de la tête de mât, comme une girouette, au lieu d'être posée sur l'eau : sur
  téléphone, une flèche sur l'eau sortait du champ.
- **Place du barreur** : l'angle de vue est plus large que dans les autres vues (comme le regard humain) ; sinon on ne
  voyait que le mât de près.
- **Élément caché** : si aucune position de caméra ne le montre (emplanture ou réserves sous le pont), il est dessiné en
  surbrillance à travers la coque, comme les pointillés des schémas.
- **Noms flottants** : un nom qui ne trouve pas de place près de son élément n'est pas affiché (zoomer ou tourner en
  libère) ; l'élément reste dans la légende.
