---
name: style-reel
description: Mesurer le style de montage de reels que dooc aime (coupes par seconde, cadrages, sous-titres, sons, volume) avec ffmpeg au lieu de l'estimer à l'œil, l'écrire dans styles/<nom>/STYLE.md, puis en tirer la charte de la chaîne (charte.md) que montage-reel applique. Utiliser quand dooc dit « prends le style de », « monte comme @x », « mesure ce reel », « fais la charte », ou donne un reel comme modèle.
---

# Style d'un reel

Idée reprise du skill `/steal` de Melvynx (`github.com/Melvynx/video-agent-skills`, MIT) : on mesure, on n'estime pas. Différence voulue : **on s'inspire, on ne copie pas**. Le but est la charte propre à dooc, nourrie de 3 à 5 reels qu'il aime.

Sorties :
- `styles/<nom>/STYLE.md` : ce qui a été mesuré et la règle qu'on en tire, chaque ligne avec son chiffre.
- `styles/<nom>/images/` : 6 à 10 images clés du reel.
- `styles/<nom>/mesures/` (hors git) : planches, spectre, `mesures.md`.
- Puis `charte.md` à la racine du repo, quand au moins 3 styles existent ou que dooc le demande.

`<nom>` : le compte en minuscules avec tirets (`melvynx`), sauf si dooc nomme le style.

## 1. Récupérer le reel

- `yt-dlp -o "<travail>/references/<nom>/<id>.%(ext)s" "<url>"` (marche sur Instagram sans compte pour un reel public). Bloqué : demander le fichier à dooc.
- Un fichier local : le copier dans `references/<nom>/` du dossier de travail.

`<travail>` : le dossier de travail (voir config.local.json, `dossierTravail`).
- Un seul reel peut être l'exception : 2 ou 3 du même compte si dooc en donne.

## 2. Mesurer

```bash
node test-pitch/outils/mesure-style.mjs "<travail>/references/<nom>/<id>.mp4" styles/<nom>/mesures
```

Le script écrit `mesures.md` : format, changements d'image par 10 s, longueur des plans, volume (LUFS), silences restants. Il fait aussi les planches (2 images/s) et le spectre. Les chiffres de coupes guident, **les planches tranchent** : un face caméra qui garde le visage d'un plan à l'autre et des animations d'habillage brouillent la détection.

Lire chaque planche et noter :
- **Mises en page** : plein cadre, écran partagé (où passe la jointure), carte sur fond uni, plein écran d'illustration, captures.
- **Sous-titres** : police (condensée, ronde, mono), casse, graisse, taille, place sur le corps, apparition du mot, mot mis en valeur et comment.
- **Habillage** : type d'élément, bord, taille, moment d'arrivée (sur le mot qui le nomme ?), empilement.
- **Accroche** (2 premières s), **appel à l'action** (3 dernières s), **étalonnage** (clair et plat, ou contrasté et sombre).
- **Cadrage** : hauteur du visage en part du cadre sur une dizaine de cases ; sauts de taille à une coupe (changement de plan), dans un plan (zoom sec) ou lents (zoom progressif). Ces chiffres sont le plafond.

Son, sur `spectre.png` (x = 3000 × t / durée, à lire à côté de `coupes.txt`) : trait fin vertical en haut = clic ; large en bas = boum ; traînée qui monte = whoosh ; trou dans la bande de musique = la musique se coupe. Tempo : traits graves réguliers sur 10 s × 6 = BPM. Volume de la musique sous la voix : à l'œil sur le spectre (pas d'outil payant).

Images clés : `ffmpeg -v error -y -ss <s> -i <reel> -frames:v 1 styles/<nom>/images/t<s>.jpg`.

## 3. Écrire STYLE.md

En français, sections : Coupes, Cadrage, Sous-titres, Habillage, Son, Étalonnage, Écarté, Pour montage-reel. Chaque ligne = une valeur + la mesure derrière (« un plan toutes les 1,5 s en médiane, 25 changements en 98 s »). « Pour montage-reel » dit ce qu'on reprend dans nos règles et ce qui reste à faire à la main.

Leçons de Melvynx (copies refusées chez lui), à appliquer avant de proposer quoi que ce soit :
- Le son et le rythme font la moitié d'un style : ne jamais décrire que les images.
- Zooms : jamais plus de sauts ni un visage plus grand que l'original ; un zoom sec au plus toutes les ~4 s, tenu jusqu'à la coupe suivante.
- Ne jamais reprendre les clics d'entrée, tics, whooshes et montées (risers) : bruit de mouvement. Garder seulement le son sur un vrai temps fort, 2 ou 3 par vidéo.
- Étalonnage : comparer la couleur de peau à l'original ; éclaircir, ne jamais retirer le rouge ou l'orange de la peau.
- Plans générés par IA chez l'autre → les vrais clips de dooc (banque) ou un élément d'habillage, jamais un clip au hasard.
- Les couleurs peuvent changer (« même style, ma couleur ») : on garde les règles, pas la palette.

## 4. La charte

Avec 3 à 5 styles mesurés, écrire ou mettre à jour `charte.md` (prompt « directeur artistique » de `montage-reel`, section Charte) : prendre ce qui revient dans plusieurs styles et ce que dooc a dit aimer, jamais un style entier. Chaque choix de la charte cite le ou les styles d'où il vient. Puis montrer 2 ou 3 exemples d'habillage (`npx hyperframes snapshot`).

## 5. Vérifier sur une prise

Remonter une prise déjà montée avec `montage-reel` en appliquant le style, puis comparer original et montage côte à côte :

```bash
ffmpeg -v error -y -i <reel> -i <montage.mp4> -filter_complex "[0:v]fps=1,scale=216:384,trim=end_frame=15,tile=15x1[a];[1:v]fps=1,scale=216:384,trim=end_frame=15,tile=15x1[b];[a][b]vstack" -frames:v 1 styles/<nom>/mesures/comparaison.jpg
```

Case par case : taille et graisse du texte, taille des éléments, étalonnage, coupes franches là où l'original coupe franc, sous-titres hors de la bouche. Relancer `mesure-style.mjs` sur le montage : mêmes ordres de grandeur pour les coupes et le volume. Corriger avant de montrer.

Chaque refus de dooc → une ligne dans `STYLE.md` ; une leçon générale → dans la liste ci-dessus.
