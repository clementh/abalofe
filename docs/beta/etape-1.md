# Étape 1 — Deux modules et module « Comprendre » (schémas)

Fiche de comportement attendu, à valider par Clément avant le code.

## Accueil

- À l'ouverture : deux grandes tuiles, **Mettre en application** (le jeu actuel) et **Comprendre**.
- Le bateau choisi est partagé entre les deux modules : passer de l'un à l'autre garde le même bateau.
- Un bouton « Accueil » est toujours visible ; le dernier module ouvert est mémorisé sur l'appareil.

## Module Comprendre

**Écran**
- En haut : choix du bateau (les 5) et choix de la vue : **Dessus** / **Côté** (la vue 3D arrive à l'étape 2).
- Au centre : le schéma du bateau, gréé, voiles établies, au près bâbord amures (même position pour tous les
  bateaux, pour comparer).
- À côté (en dessous sur téléphone) : la **légende par famille**, une couleur par famille, chaque nom cliquable.
- Une case à cocher **« Masquer les noms »** et une case par famille pour n'afficher que certaines familles.
  **L'accastillage est masqué par défaut** (case décochée à l'ouverture).
- Un bouton **« Schéma seul »** masque tout ce qui n'est pas le dessin : étiquettes, traits de rappel, pastilles
  numérotées. Le dessin reste cliquable et ouvre la fiche.
- Zoom (pincer, molette, boutons + / −) et déplacement du schéma, pour atteindre les petits éléments (manilles,
  taquets).

**Outils : Pointeur et Main** (ajoutés après l'étape 2, communs aux schémas et à la vue 3D)
- Au-dessus de la vue, deux boutons exclusifs avec icône et libellé : **Pointeur** (par défaut) et **Main**. Le choix
  est mémorisé sur l'appareil. Raccourcis : **V** pour le Pointeur, **H** pour la Main, indiqués dans l'infobulle des
  boutons ; **maintenir la barre d'espace** passe en Main le temps d'un glissé, comme dans les logiciels de dessin
  (sauf dans un champ de saisie, ou quand un bouton a le focus et que la souris n'est pas sur la vue : Espace
  actionne alors le bouton).
- **Pointeur** : curseur en viseur au-dessus du dessin. Un clic (ou un toucher) ouvre la fiche de l'élément visé ;
  glisser ne déplace pas la vue. Au survol (souris), l'élément visé est entouré et son nom s'affiche discrètement à côté
  du curseur ; en mode « Masquer les noms », il est entouré mais son nom n'est pas affiché.
- **Viser juste** : les éléments fins (câbles, écoutes, drisses, espars, petites pièces) se visent à quelques pixels
  près (8 px à la souris, 16 px au doigt) et passent devant la voile, la coque ou le pont sous le pointeur. Entre deux
  éléments fins, celui qui est exactement sous le pointeur l'emporte, sinon le plus proche ; à égalité, celui dessiné
  par-dessus, puis le plus fin.
- **Main** : curseur en main ouverte, fermée pendant le glissé. Glisser déplace le schéma. Un clic sans glisser ouvre
  quand même la fiche de l'élément visé : c'était le comportement d'avant, et un clic qui ne fait rien passerait pour
  une panne.
- Dans les deux outils, la molette et le pincement zooment. Au doigt : en Pointeur, un doigt touche et sélectionne,
  deux doigts pincent et déplacent le schéma ; en Main, un doigt déplace le schéma.
- **Mousquetons** : sur les Hobie Cat 14 et 16, chaque fil de trapèze se termine par un mousqueton dessiné à son bout
  bas (assez grand pour se voir sans zoomer), ce qui le distingue des haubans ; il fait partie de l'élément « Trapèze »
  (un clic dessus ouvre sa fiche), dont la fiche le mentionne.

**Cliquer**
- Cliquer sur un élément du schéma ou sur son nom dans la légende le met en surbrillance (sur le schéma et dans la
  légende) et ouvre sa **fiche**.
- La fiche contient : nom, famille, rôle (« à quoi ça sert »), comment on le règle s'il se règle, avec la mention
  **réglage statique** ou **réglage dynamique**, et la particularité sur ce bateau s'il y en a une.
- Un élément absent d'un bateau n'apparaît pas (ex. pas d'étai sur l'ILCA). Une famille vide l'indique avec une
  phrase explicative : « Pas de gréement dormant : le mât de l'ILCA tient seul dans l'emplanture ».
- Un élément invisible dans une vue (ex. dérive en vue de dessus) est dessiné en pointillé.

**Masquer les noms** (révision)
- Les étiquettes du schéma et les noms de la légende sont remplacés par des pastilles numérotées de la couleur de
  la famille.
- Cliquer sur un élément ouvre la fiche avec le nom caché derrière un bouton « Voir le nom », pour pouvoir se
  tester avant de lire la réponse.

## Éléments par bateau (liste à valider)

**Familles et éléments communs à tous les dériveurs**
- Coque et appendices : coque, étrave, tableau arrière, pont, cockpit, puits de dérive, dérive, safran, barre,
  stick, sangles de rappel, réserves de flottabilité.
- Mâture : mât, bôme.
- Gréement courant : écoute de grand-voile, hale-bas, bordure, drisse de grand-voile.
- Voilure (grand-voile) : têtière, guindant, chute, bordure, point de drisse, point d'amure, point d'écoute,
  lattes, fenêtre, penons.
- Accastillage : poulies, taquets coinceurs, manilles, emplanture (pied de mât), ferrures de safran (aiguillots et
  fémelots).

**Particularités**
- **Optimist** : livarde (mâture) et étarqueur de livarde ; voile lacée au mât par des garcettes ; banc de mât ; mât
  non haubané ; pas de foc.
- **RS Feva** : mât haubané (étai, haubans, cadènes et ridoirs), foc et écoute de foc, gennaker, bout-dehors
  rétractable, drisse et écoutes de gennaker, chaussette ; cunningham.
- **ILCA / Laser** : mât en deux parties autoporteur (pas de gréement dormant) ; cunningham, palan d'écoute sur
  « traveller » ; voile à fourreau.
- **Hobie Cat 14** : deux coques asymétriques sans dérive, trampoline, traverses avant et arrière, deux safrans
  relevables et barre de liaison, étai et pattes d'oie, haubans, mât rotatif, trapèze (barreur seul), chariot
  d'écoute et rail, cunningham, bordure ; grand-voile entièrement lattée, pas de foc.
- **Hobie Cat 16** : comme le 14, plus foc et écoute de foc, chariots de foc, deux trapèzes, limiteur de rotation de
  mât.

Les textes des fiches sont rédigés par l'agent et marqués « à valider par un moniteur » ; la validation par des
moniteurs viendra plus tard (voir `a-valider.md`).

## Ce qui sera vérifié

- Chaque bateau a une fiche par élément, chaque élément appartient à une famille connue, a une position dans chaque
  vue (ou est déclaré invisible), et un nom unique.
- Navigateur : cliquer sur un nom ou sur un élément ouvre la bonne fiche ; « Masquer les noms » masque tous les
  noms ; le choix de bateau est partagé entre les deux modules ; tout fonctionne hors ligne et au doigt sur
  téléphone et tablette.
- Le jeu « Mettre en application » fonctionne comme avant.

## Hors de cette étape

Vue 3D (étape 2), réglages et forces en temps arrêté (étape 3), quiz chronométré ou noté (à discuter plus tard).
