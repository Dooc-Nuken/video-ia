# video-ia

Monter une vidéo face caméra avec Claude Code, sans logiciel de montage.

On filme un rush au téléphone, ratés compris. Claude le monte d'une traite et livre une vidéo prête à poster (reel 9:16 ou vidéo 16:9), plus de quoi la retoucher à la main. Tout tourne en local : pas d'IA payante en dehors de l'abonnement Claude.

## La chaîne, du téléphone à la publication

1. **Tourner** : face caméra au téléphone, sans se soucier des ratés. Une phrase ratée se redit, le montage garde la dernière prise.
2. **Ranger** : le rush arrive dans Immich (le serveur photo de la maison), dans un album « Montage - X », puis sur le NAS.
3. **Monter** : Claude Code applique le skill `montage-reel` d'une traite, sans poser de questions. Voir la section suivante.
4. **Relire** : une page de relecture montre chaque phrase du rush (gardée ou coupée, avec ses timecodes) à côté de la vidéo montée. On y écrit ses notes, puis un bouton les transforme en consignes à coller dans une nouvelle conversation Claude.
5. **Corriger** : Claude corrige la vidéo **et** le skill. La même erreur ne revient pas au montage suivant.
6. **Retoucher à la main**, si besoin : FilmCraft, ou la timeline XML dans Premiere, DaVinci Resolve ou Kdenlive.
7. **Publier** : `publier.mjs` copie le livrable sur le NAS et envoie la vidéo dans l'album Immich « Montages finis ». On la partage ensuite par un lien public depuis le téléphone, même PC éteint. La mise en ligne sur les réseaux se fait encore à la main.

Le montage et le rendu tournent sur le PC. Le NAS garde tout le reste : banque, projets, livrables.

### Où on en est

- Deux vidéos montées de bout en bout : un pitch « Voix IA » (1 min 37) et une présentation de la chaîne (8 min 26 de rush, 1 min 50 montée).
- Coupes, étalonnage, sous-titres, son et contrôle marchent. Après le contrôle, 94 à 96 % des mots du rush se retrouvent dans la vidéo finie.
- Les illustrations (photos CC0, maquettes HTML de vocal, d'appel ou de virement) remplissent environ 40 % du pitch.

### Où on va

- **La direction artistique « points »** (`charte.md`) : la silhouette devient un nuage de points, qui se relie en réseau puis dessine des schémas. Le visage n'apparaît jamais sur les vidéos publiques. Un essai de 9 s marche (`points.mjs`), mais il n'est pas encore branché dans `build.mjs`.
- **Des schémas qui partent des mains** : suivre les doigts pour que le dessin naisse du geste. Il manque une prise de test, mains visibles devant un mur vide.
- **Une vraie appli Windows**, Atelier vidéo, à la place de la page de relecture : monter un rush, relire, rogner à l'image près, ouvrir FilmCraft. Elle existe en version 0.3, dans un dépôt à part.
- **Écrire le texte avant de tourner**, pour moins de reprises et un regard qui reste sur la caméra.
- **Publication automatique** sur YouTube, Instagram et TikTok : piste, rien de fait.
- **Plus loin** : des scènes 3D faites dans Blender par script, puis animées par un modèle vidéo (Seedance). Rien de branché pour l'instant.

## Le skill de montage : `montage-reel`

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
- **HyperFrames** à la version fixée par `package.json` : `npm install` à la racine du dépôt.
- **Les skills HyperFrames** de HeyGen (rendu HTML vers MP4, sous-titres, mixage). Ils sont déjà dans `.claude/skills/` de ce dépôt, aux versions de `skills-lock.json`. Pour les mettre à jour : `npx skills add heygen-com/hyperframes --all`.
- **Un modèle de transcription local** : `npx hyperframes models install parakeet` (multilingue). Avec whisper, passer `--model small --language fr` : le modèle par défaut `small.en` traduit en anglais.

En option :
- **FilmCraft** (suite ArtCraft, [github.com/storytold](https://github.com/storytold), open source) pour retoucher à la main. `build.mjs` crée le projet `projet/montage.fcproj` avec `filmcraft-cli`. Sans FilmCraft, lancer `build.mjs` avec `--no-filmcraft` et ouvrir `timeline.xml` dans DaVinci Resolve.
- **yt-dlp**, pour récupérer un reel qui sert de modèle (skill `style-reel`).

Deux réglages à connaître :
- `npx hyperframes init` réinstalle les skills en global à chaque projet. Ajouter `--skip-skills`.
- Préfixer les commandes HyperFrames tapées à la main par `HYPERFRAMES_NO_TELEMETRY=1` pour couper l'envoi de statistiques (les scripts le font déjà).

## Hors ligne

Une fois installé, un montage tourne sans réseau : pas de quota, pas d'envoi de la vidéo, pas de service en ligne.

Installé une fois (réseau nécessaire) :
- `npm install` : HyperFrames, à la version fixée dans `package.json` (versions exactes dans `package-lock.json`) ;
- le modèle de transcription (`npx hyperframes models install parakeet`) ;
- ffmpeg, et FilmCraft en option.

Ne sort jamais du PC : le rush, la transcription, le montage et le livrable. GSAP (animations) est copié dans le dépôt (`test-pitch/outils/vendor/`, voir `LISEZMOI.md`) et dans chaque projet, au lieu d'être chargé depuis un CDN. Les scripts lancent la version installée de HyperFrames, jamais `npx --yes`, toujours avec `HYPERFRAMES_NO_TELEMETRY=1`.

Seules étapes en réseau, toutes facultatives : `publier.mjs` (NAS, Immich), les photos CC0 et bruitages Openverse cherchés en ligne, et la finition IA payante si elle est un jour ajoutée (issue 38).

## Premier montage

Ouvrir Claude Code à la racine du dépôt, puis lui dire :

```text
/montage-reel monte ce rush : C:/chemin/vers/mon-rush.mp4
```

Il enchaîne tout sans poser de questions et liste ses doutes dans `rapport.md`. On relit à la fin, on donne ses retours, il corrige la vidéo et le skill.

Le dépôt ne contient pas de rush d'exemple : filmez-vous une minute au téléphone pour essayer.

## Copier un style de montage : `style-reel`

On montre à Claude un reel qu'on aime. Il **mesure** son style au lieu de l'estimer à l'œil, puis il l'écrit noir sur blanc.

1. **Récupérer le reel** : `yt-dlp` sur le lien (marche sur Instagram sans compte pour un reel public), ou un fichier local.
2. **Mesurer** : `node test-pitch/outils/mesure-style.mjs <reel.mp4> styles/<nom>/mesures`. Le script sort le nombre de coupes, la longueur des plans, le volume, les silences, des planches d'images (2 par seconde) et le spectre du son.
3. **Lire les planches** : mises en page, sous-titres (police, taille, place), habillage, accroche, fin, cadrage, étalonnage. Le spectre donne les bruitages, le tempo et le niveau de la musique.
4. **Écrire `styles/<nom>/STYLE.md`** : une valeur par ligne, avec la mesure derrière. Une section « Pour montage-reel » dit ce qu'on reprend.
5. **Appliquer** : dire « style `<nom>` » dans la consigne du montage. Le skill de montage suit alors ce `STYLE.md` en plus de ses règles.
6. **Faire la charte** : avec 3 à 5 styles mesurés, Claude écrit `charte.md`. Il prend ce qui revient d'un style à l'autre, jamais un style entier.

On s'inspire, on ne copie pas : on garde les règles, pas la palette ni les tics. Deux styles sont déjà mesurés dans `styles/` : `melvynx` (face caméra rapide) et `tekiyo` (narrateur en nuage de points, sans visage). Le second a donné la direction artistique « points ». Les captures des reels restent hors du dépôt : elles appartiennent à leurs auteurs.

Deux skills HeyGen vont plus loin dans la copie : `reverse-any-video` refait une vidéo image par image en projet modifiable, `style-sampling` fait un nouvel épisode dans un style connu (explainer collage, finance, science animée…).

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
  prise-*/         une prise par dossier : config.json, projet, livrable (hors git)
demo/              premier essai HyperFrames (npm run render)
```

Principaux scripts de `test-pitch/outils/` (tests : `npm test`, lancés par la CI à chaque PR) :
- `build.mjs` : monte une prise à partir de `config.json` et de la transcription.
- `phrases.mjs` : découpe la transcription en phrases numérotées, plus faciles à lire que le JSON.
- `controle.mjs` : contrôle final. Livre `video.mp4`, retranscrit la vidéo, la compare au texte attendu et mesure le volume.
- `pret.mjs` : contrôle « prêt à poster » du livrable (format 9:16, codecs, 3 min au plus, volume, cover, légende). `publier.mjs` le lance et s'arrête sur un écart, sauf `--forcer`.
- `illus.mjs` : gabarits d'habillage (photo, carte texte, clip).
- `points.mjs` : silhouette en nuage de points, la direction artistique de `charte.md`. Pas encore branché dans `build.mjs`.

## Configurer

Sans réglage, tout marche en local : le dossier de travail est `travail/` à la racine du dépôt (hors git) et la publication Immich est ignorée.

Pour un NAS, Immich ou FilmCraft installé ailleurs, copier `config.local.example.json` en `config.local.json` (hors git) et l'adapter :

| Clé | Rôle | Variable d'environnement |
|---|---|---|
| `dossierTravail` | banque, écrans, références de style, livrables et projets publiés (chemin local ou `//serveur/partage`) | `VIDEO_IA` |
| `immich.url` | serveur Immich ; vide = pas d'envoi | `IMMICH_URL` |
| `immich.album` | album des montages finis (défaut « Montages finis ») | `IMMICH_ALBUM` |
| `filmcraftCli` | chemin de `filmcraft-cli` | `FILMCRAFT_CLI` |
| `relecture` | adresse de la page de relecture, si elle tourne sur un serveur | |
| `rushes` | dossiers où lire les rushes du téléphone (lecture seule) | |

Ordre : `config.local.json`, puis la variable d'environnement, puis la valeur par défaut. `test-pitch/outils/config.mjs` lit ces réglages pour `publier.mjs`, `banque-index.mjs`, `page/serveur.mjs` et `fcproj.mjs`. La clé API Immich reste dans `~/.config/immich/api-key`.

`publier.mjs` copie le livrable et le projet dans le dossier de travail, puis l'envoie dans Immich si `immich.url` est réglé. `outils/page/` est la page de relecture : en local, `node test-pitch/outils/page/serveur.mjs`.

## Licence

Code et skills maison : licence MIT, voir `LICENSE`.

Les skills HyperFrames (`hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `reverse-any-video`, `style-sampling`) viennent de [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes), sous licence Apache 2.0 : voir `.claude/skills/LICENSE-hyperframes.txt`.

Les règles citées dans `montage-reel` sont celles de Pierre Money, tirées de sa vidéo « Comment Claude peut monter vos vidéos comme un pro » (15/11/2026). Elles restent à leur auteur.
