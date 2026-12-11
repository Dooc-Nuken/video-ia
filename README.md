# video-ia

Monter une vidéo face caméra avec Claude Code, sans logiciel de montage.

On filme un rush au téléphone, ratés compris. Claude le monte d'une traite et livre une vidéo prête à poster (reel 9:16 ou vidéo 16:9), plus de quoi la retoucher à la main. Tout tourne en local : pas d'IA payante en dehors de l'abonnement Claude.

## Ce que fait le montage

1. Transcription mot à mot, avec l'heure de chaque mot.
2. Coupes : blancs, hésitations, faux départs. Quand une phrase est refaite, la dernière prise reste.
3. Rythme : cadrage large puis serré (115 %) à chaque coupe, zoom lent sur les plans longs.
4. Étalonnage : contraste soutenu, ombres un peu bleues, peau protégée. Trois intensités sont rendues pour comparer.
5. Sous-titres animés mot à mot, mots-clés en couleur.
6. Habillage : cartes texte, photos libres de droits (CC0), clips de la banque.
7. Son : voix nettoyée, musique sous la voix, volume final à −13 LUFS pour les réseaux.
8. Contrôle : la vidéo finie est retranscrite et comparée au rush, pour vérifier qu'aucun mot n'a sauté.

Les règles viennent de la vidéo de Pierre Money « Comment Claude peut monter vos vidéos comme un pro » (15/11/2026). Elles sont recopiées mot pour mot dans le skill. Chaque correction faite sur un montage met aussi le skill à jour, donc il s'améliore d'une vidéo à l'autre.

## Ce qu'on obtient

Dans `<prise>/livrable/` :

| Fichier | Contenu |
|---|---|
| `video.mp4` | la vidéo montée |
| `cover.png`, `legende.txt` | miniature, texte du post avec hashtags |
| `sous-titres.srt` | sous-titres |
| `timeline.xml` | timeline FCP7 XML : s'ouvre dans Premiere, DaVinci Resolve ou Kdenlive |
| `etalonnage-3-intensites.png` | les trois intensités d'étalonnage côte à côte |
| `rapport.md` | chaque coupe avec sa raison, les mots incertains, les choix faits sans demander |

Le projet HyperFrames de la prise reste modifiable (`projet/index.html`).

## Installer

À faire une fois. Le plus simple : donner cette liste à Claude Code et lui demander de tout installer.

Obligatoire :
- **Node.js**, version récente.
- **ffmpeg** (ffprobe est fourni avec), accessible dans le `PATH`.
- **Les skills HyperFrames** de HeyGen (rendu HTML vers MP4, sous-titres, mixage). Ils sont déjà dans `.claude/skills/` de ce dépôt, aux versions de `skills-lock.json`. Pour les mettre à jour : `npx skills add heygen-com/hyperframes --all`.
- **Un modèle de transcription local** : `npx hyperframes models install parakeet` (multilingue). Avec whisper, passer `--model small --language fr` : le modèle par défaut `small.en` traduit en anglais.

En option :
- **FilmCraft** (suite ArtCraft, [github.com/storytold](https://github.com/storytold), open source) pour retoucher à la main. `build.mjs` crée le projet `projet/montage.fcproj` avec `filmcraft-cli`. Sans FilmCraft, lancer `build.mjs` avec `--no-filmcraft` et ouvrir `timeline.xml` dans DaVinci Resolve.
- **yt-dlp**, pour récupérer un reel qui sert de modèle (skill `style-reel`).

Deux réglages à connaître :
- `npx hyperframes init` réinstalle les skills en global à chaque projet. Ajouter `--skip-skills`.
- Préfixer les commandes HyperFrames par `HYPERFRAMES_NO_TELEMETRY=1` pour couper l'envoi de statistiques.

## Premier montage

Ouvrir Claude Code à la racine du dépôt, puis lui dire :

```text
/montage-reel monte ce rush : C:/chemin/vers/mon-rush.mp4
```

Il enchaîne tout sans poser de questions et liste ses doutes dans `rapport.md`. On relit à la fin, on donne ses retours, il corrige la vidéo et le skill.

Pour rejouer un montage déjà fait : `test-pitch/prise-180136/` contient la configuration et la transcription du pitch « Voix IA » (1 min 37). Il manque seulement le rush (572 Mo, hors git) : le demander à dooc, le poser dans `test-pitch/prise-180136/projet/`, puis lancer :

```bash
node test-pitch/outils/build.mjs test-pitch/prise-180136 --no-filmcraft
```

Ensuite, demander à Claude de finir la prise : rendu, contrôle et livrable (sections 10 et 11 de `montage-reel`).

## Les skills

Dans `.claude/skills/` :

| Skill | Rôle |
|---|---|
| `montage-reel` | le montage complet, de la transcription au livrable |
| `style-reel` | mesure le style d'un reel qu'on aime (coupes par seconde, cadrages, volume) et l'écrit dans `styles/<nom>/STYLE.md` |
| `banque` | indexe les clips, la musique et les sons, pour trouver une illustration par simple recherche texte |
| `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use` | outils HeyGen : rendu, sous-titres, médias, mixage |
| `reverse-any-video`, `style-sampling` | outils HeyGen : refaire une vidéo existante, faire un épisode dans un style connu |

`style-reel` et `banque` reprennent les idées de `/steal` et `/broll` de Melvynx ([video-agent-skills](https://github.com/Melvynx/video-agent-skills), MIT).

## Le dépôt

```text
.claude/skills/    les skills
charte.md          direction artistique de la chaîne (silhouette en points)
GLOSSARY.md        vocabulaire : rush, prise, montage, livrable, phrase…
styles/            styles mesurés (melvynx, tekiyo)
banque/            clips, musique, sons (fichiers lourds hors git)
test-pitch/
  outils/          scripts du montage (build, contrôle, points, rapport…)
  prise-*/         une prise par dossier : config.json, projet, livrable
demo/              premier essai HyperFrames (npm run render)
```

Principaux scripts de `test-pitch/outils/` :
- `build.mjs` : monte une prise à partir de `config.json` et de la transcription.
- `phrases.mjs` : découpe la transcription en phrases numérotées, plus faciles à lire que le JSON.
- `controle.mjs` : contrôle final. Livre `video.mp4`, retranscrit la vidéo, la compare au texte attendu et mesure le volume.
- `illus.mjs` : gabarits d'habillage (photo, carte texte, clip).
- `points.mjs` : silhouette en nuage de points, la direction artistique de `charte.md`. Pas encore branché dans `build.mjs`.

## Propre à l'installation de dooc

Ces parties ne marcheront pas telles quelles ailleurs. Demander à Claude de les adapter à ses propres dossiers :
- les chemins du NAS (`//192.168.1.252/video-ia`) dans `montage-reel`, `banque`, `style-reel` et `banque-index.mjs` ;
- `publier.mjs`, qui copie le livrable sur le NAS et l'envoie dans Immich ;
- `outils/page/`, la page de relecture servie par le NAS ;
- le chemin de `filmcraft-cli` (variable `FILMCRAFT_CLI` pour le changer).
