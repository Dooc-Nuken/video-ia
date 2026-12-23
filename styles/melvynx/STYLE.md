# Style : melvynx

Reel « setup de montage IA » (@melvynxdev, 02/11/2026, https://www.instagram.com/reels/DfOvPAZDk4V/), mesuré le 06/12/2026 avec `mesure-style.mjs` + lecture des 9 planches et du spectre. Fichier : `references/melvynx/DfOvPAZDk4V.mp4` dans le dossier de travail (voir config.local.json). Un seul reel mesuré : à confirmer sur 1 ou 2 autres.

## Structure
- 98 s, 1080×1920, 30 i/s. Tutoriel en 4 étapes, une étape toutes les 15 à 25 s.
- Accroche 0 à 12 s en plein cadre caméra, avec des cartes posées par-dessus : 3 reels d'autres créateurs (preuve que « tout le monde le fait »), puis une carte « Formation montage IA 497 € » verrouillée qui passe à « Gratuit, accès gratuit » sur « gratuitement » (images t1, t6).
- De 12 s à 96 s : **écran partagé**. Papier clair en haut (~60 % de la hauteur), caméra en bas (~40 %), jointure fixe vers y = 1160. Elle ne bouge pas de toute la vidéo (t14, t28, t73).
- Fin (96 à 98 s) : fausse interface Instagram plein cadre, feuille de commentaires « MONTEUR », puis notification de DM « Voilà ta ressource MONTEUR » (t97).

## Coupes
- Aucun changement de tout le cadre (score de scène max 0,15) : le visage reste au même endroit d'un plan à l'autre, les coupes dans la prise ne se voient pas.
- 25 changements d'image détectés en 98 s (2,5 par 10 s), surtout des éléments d'habillage. Sur les planches : un nouvel élément sur le papier toutes les 1 à 2 s.
- Aucun silence de plus de 0,25 s : montage très serré.

## Cadrage
- Accroche : visage ~25 % de la hauteur, micro dans le champ. Partagé : tête et épaules dans la carte du bas, visage ~12 % de la hauteur totale.
- Pas de zoom sec ni de zoom progressif visibles sur les planches : cadrage fixe.

## Sous-titres
- 2 ou 3 mots, capitales, police mono grasse (type JetBrains Mono), blanc sur un bandeau noir, posés sur la jointure.
- Le mot clé passe en bleu (« CLAUDE », « ORIGINAL », « IPHONE »). Pendant l'accroche : pas de bandeau, une pastille fixe en haut « Monter avec Claude ».

## Habillage
- Titre fixe en haut à gauche pendant toute l'étape : « Étape 1. » en orange (#D97757), titre en noir gras.
- Le papier montre une **interface refaite** (Claude Desktop, menus, arborescence de dossiers, prompt), jamais une capture collée. Chaque élément arrive sur le mot qui le nomme (« Video Studio » au moment où il le dit), avec curseur animé.
- Palette mesurée sur la carte « Guide de montage » : #FFFFFF, #14161B, #D97757. Police des titres : SF Pro très grasse.
- Gros éléments (cartes de 60 à 80 % de la largeur), coins arrondis, ombre douce.

## Son
- Musique continue et basse sous la voix (bande grave stable sur tout le spectre), aucune coupure de musique.
- Pas de whoosh ni de clic visibles aux changements ; 2 ou 3 sons courts à la fin (notifications).
- −14,2 LUFS intégré, crête −0,6 dBTP (au-dessus de notre plafond −1), plage 2,6 LU : voix très compressée.

## Étalonnage
- Naturel, chaud, peau orangée, fond bois clair. Lumière de face, pas de vignettage.

## Écarté
- Faux commentaires et faux compteurs (likes, « lucas.dev MONTEUR ») : preuve sociale inventée, contraire à « ne rien inventer ».
- L'appel « commente MONTEUR » pour une ressource déjà publique.
- La crête à −0,6 dBTP : on garde −1 dBTP.

## Pour montage-reel
- **Écran partagé pour les vidéos tuto ou démo** : répond à « jamais seulement sa tête » sans plein écran qui cache le visage. Papier en haut, caméra en bas, jointure fixe. À essayer en gabarit HyperFrames.
- Titre d'étape fixe en haut pendant une partie (repère pour le spectateur).
- Interfaces refaites en HTML et montées sur le mot : déjà notre règle des maquettes « démo » ; ici, un élément toutes les 1 à 2 s.
- Accroche en 2 temps avec retournement (497 € → gratuit) : un objet qui change d'état sur le mot fort.
- Sous-titres courts sur bandeau : différent de nos sous-titres gras à contour. À trancher dans la charte.
