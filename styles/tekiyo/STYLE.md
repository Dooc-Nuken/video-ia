# Style : tekiyo

Reel « on redesign des identités en premium » (Tekiyo, @tekiyo_, 01/12/2026, https://www.instagram.com/reel/DgadnDEpnTp/), mesuré le 06/12/2026 avec `mesure-style.mjs` + lecture des 10 planches et du spectre. Fichier : `references/tekiyo/DgadnDEpnTp.mp4` dans le dossier de travail (voir config.local.json). Un seul reel mesuré : à confirmer sur 1 ou 2 autres du compte.

Genre : avant / après de sites et de logos de petites entreprises, voix off de l'auteur, aucun visage réel.

## Structure
- 112 s, 1080×1920, 30 i/s. 3 parties : accroche + annonce de la règle (0 à 9,7 s), 2 refontes complètes (AT Bike 9,7 à 50,6 s, Carglow 50,6 à 87,5 s), morale sur la confiance et l'IA (87,5 à 109 s), logo de fin (110 à 112 s).
- Chaque refonte suit le même ordre : site d'origine en petit → zoom sur le menu → on retire, un élément à la fois → image de remplacement → titre et bouton → logo construit à la règle → version mobile. Le spectateur apprend la grille dès la 1re refonte, la 2e va plus vite (37 s contre 41 s).
- Fin : écran blanc ~1 s, puis logo de l'agence + `tekiyo.eu` en petit, 2 s. Pas d'appel à commenter.

## Coupes
- 38 changements d'image en 112 s (3,4 par 10 s), dont 14 changements de tout le cadre. Plan médian 2,5 s, de 0,3 à 13 s.
- Les coupes franches tombent entre les blocs (narrateur → capture → logo). Dans un bloc, tout est mouvement continu : la capture glisse, zoome, se recadre, jamais de coupe sèche.
- 4 silences de plus de 0,25 s (1,5 s au total) : montage serré.

## Cadrage
- **Le narrateur n'est jamais filmé tel quel** : silhouette buste en nuage de points gris (stippling / particules) sur fond blanc, qui bouge avec lui (bras croisés, main levée). Le visage est illisible : on garde la présence et le geste, pas la personne (t2, t32).
- Ouverture (0 à 1,5 s) : les points arrivent et forment la silhouette ; fin (108,5 s) : elle se dissout.
- Silhouette centrée, de la tête aux hanches, ~85 % de la hauteur. Pas de zoom.

## Sous-titres
- 1 à 3 mots, casse normale (majuscule en début de phrase), grotesque fine (type Inter / Helvetica Now, graisse 400), noir, ~40 px sur 1080. Pas de bandeau, pas de couleur, pas de mot mis en valeur.
- Place : milieu du cadre sur le narrateur jusqu'à ~62 s (y ≈ 960), plus bas sur les photos, les logos et la morale (y ≈ 1400). Toujours centrés en largeur. Aucun sous-titre sur les captures de sites.
- Apparition du mot (animée ou non) : non mesurée, 2 images/s ne suffisent pas.

## Habillage
- **Captures de sites** avec calques de maquette par-dessus : colonnes de grille en pointillés rouges, trait rouge plein sur la marge, cote « 149px » en pastille rouge. Elles disent « on mesure », sans phrase (t13).
- La capture vit dans le cadre : petite et centrée (largeur ~60 %), puis plein cadre sur le détail dont on parle (menu, bouton), puis retour. Les éléments retirés s'effacent un par un sur le mot qui les nomme (« on vire accueil »).
- **Logo construit** sur papier gris chaud (#F5F3EF) : grille fine, cercles et angles cotés en bleu (45°, rayons, mesures), traits qui se tracent, puis aplat noir et nom à côté (t42, t47, t78).
- **Schéma explicatif** pour une notion : carte grise avec un arrondi bleu et sa cote « Rayon d'angle 40 / 20 / 8 px » face à « Enfants / Grand public / Pro » (t67).
- **Métaphore visuelle** pour la morale : mur de cartes grises avec une icône robot (« 1000 sites générés par IA »), une seule carte en couleur avec le logo de l'agence, zoom dessus (t98).
- **Version mobile** : capture d'écran de téléphone, coins arrondis, ombre très douce, centrée (t50).
- Photos d'illustration en noir et blanc sur fond noir quand le propos sort de l'écran (« un truc que tout le monde connaît », vers 38 s).
- Fond : blanc à peine vert (#F7FEF9 mesuré). Palette du reel = noir, blanc, gris ; la couleur vient seulement des sites montrés et des cotes (rouge, bleu).

## Son
- Voix au premier plan. Musique discrète : genre et tempo non établis (spectre seul, pas d'écoute).
- Voix posée, phrases courtes et sèches (« on vire », « on dégage », « ça sert à rien de réinventer la roue »).
- −14,2 LUFS intégré, crête +0,6 dBTP (au-dessus de notre plafond −1), plage 3,9 LU.
- Pas de whoosh ni de clic marqués aux coupes. Deux silences complets entre deux blocs, à 9,3 s (avant le 1er site) et 45,5 s (fin du logo atbike), ~0,4 s chacun : ils servent de respiration.

## Étalonnage
- Sans objet pour le narrateur (points gris). Les captures et photos gardent leurs couleurs d'origine ; les photos d'ambiance de la refonte sont désaturées ou noir et blanc.

## Écarté
- Rien à refuser : pas de fausse preuve sociale ni d'appât en commentaire. La phrase « 1000 sites IA et un fait par Tekiyo » est de l'autopromotion, à ne pas reprendre telle quelle.

## Pour montage-reel
À reprendre (format « avant / après » d'un site ou d'une interface, et plus largement quand dooc ne veut pas être à l'image) :
- **Silhouette en points** à la place du face caméra : détourage du buste (`npx hyperframes remove-background`, puis `test-pitch/outils/points.mjs`, testé le 07/12 sur 5,3 s du pitch) → tirage de points pondéré par la luminance, rendu canvas dans HyperFrames. Limite : un objet sombre collé au cou reste un peu dans le masque → filmer devant un mur vide. Règle le problème du regard détourné noté dans le CONTEXT.
- Sous-titres 1 à 3 mots, grotesque fine, noir, sans bandeau : l'opposé du style Melvynx. À mettre en concurrence dans la charte.
- Calques de maquette (grille rouge en pointillés, cotes) sur les captures : faisable en HTML par-dessus une capture Playwright.
- Construction de logo cotée : faisable en SVG animé (stroke-dashoffset), mais coûteux à la main ; seulement si un sujet le demande.
- Structure fixe répétée (même ordre de refonte deux fois) : bonne règle de script pour toute série « avant / après ».
- Ne pas reprendre : crête au-dessus de −1 dBTP.
