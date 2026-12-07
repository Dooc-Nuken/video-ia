# Charte : les points

Version 0, 07/12/2026. Direction choisie par dooc (« la DA totale de ce qu'on fait »), née du style `tekiyo`, poussée plus loin. Prévaut sur les sections 4 (étalonnage), 5 (sous-titres) et 6 (habillage) de `montage-reel`.

## Principe
Tout est fait des mêmes points. Ils forment dooc quand il parle, puis quittent la silhouette pour dessiner ce qu'il explique, puis reviennent. Jamais de coupe franche entre lui et un schéma : ce sont les points qui voyagent.

## Visage
- Vidéos publiques (reels, shorts) : silhouette en points, jamais le visage net.
- Page de vente seulement : vidéo de dooc à visage découvert, qui présente l'offre.
- La silhouette n'anonymise pas : voix et allure restent reconnaissables.

## Trois états
1. **Silhouette** : il parle.
2. **Réseau** : des points de son corps se relient par des traits fins, sur un mot fort.
3. **Schéma** : les points partent d'un endroit qui a du sens (bouche pour la voix, main pour un geste), se rangent, puis le trait se trace. Une idée par schéma, dessin simple, 1 à 3 mots par étiquette, rien d'inventé.

## Couleurs et texte
- Fond `#0E0F12`, points et texte `#E8EAF0`. Version claire possible : `#F7FEF9` / `#4A504C`. Pas de couleur d'accent pour l'instant (à choisir avec dooc).
- Sous-titres : 1 à 3 mots, casse normale, police fine (Segoe UI en attendant le choix), sans bandeau.

## Rythme (mesuré sur l'essai)
Transformation ~0,6 à 1 s, schéma lisible au moins 0,8 s, départ calé sur le mot.

## Outils
`npx hyperframes remove-background <clip> -o detoure.mov`, puis `node test-pitch/outils/points.mjs detoure.mov sortie.mp4 --scenes <scenes.mjs> --ass <sous-titres>`. Exemple de scènes : `test-pitch/modeles/scenes-voix.mjs` (à lancer à côté d'un `source.mkv`). Pas encore branché dans `build.mjs`.

## À faire
- Suivi des mains (piste : MediaPipe Hands) pour que les schémas partent des doigts. Il faut une prise de 10 à 15 s, mains visibles, mur vide.
- Photos, captures et clips de la banque : les passer en points ou les garder tels quels, à tester.
