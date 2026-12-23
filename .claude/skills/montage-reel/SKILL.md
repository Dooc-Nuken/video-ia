---
name: montage-reel
description: Monter d'une traite une vidéo face caméra (rush brut) en reel 9:16 ou en vidéo 16:9 - coupes des ratés, rythme, étalonnage, sous-titres mot à mot, habillage sobre selon la charte, musique, bruitages et voix mixés, auto-contrôle - puis livrer la vidéo ET un projet modifiable à la main. Utiliser quand dooc dit « monte ce rush », « prémontage », « /montage-reel », ou donne une vidéo brute à monter.
---

# Montage reel

**Une seule validation, pas de questions en route.** dooc donne le rush (et éventuellement une consigne). Tout s'enchaîne jusqu'au livrable sans s'arrêter. Doutes (mot mal compris, coupe hésitante, choix d'étalonnage) : trancher seul, les noter, les lister dans `livrable/rapport.md`. dooc relit à la fin.

Les blocs cités (>) sont les règles de Pierre Money, mot pour mot (vidéo « Comment Claude peut monter vos vidéos comme un pro », 2026-11-15, transcript auto) : les appliquer à la lettre. Les lignes « Comment » sont les outils de ce repo. Adaptations à l'enchaînement sans arrêt : marquées *[adapté]*.

Outils : HyperFrames (skills `hyperframes`, `hyperframes-cli`, `media-use`, `hyperframes-registry` de ce repo) + `ffmpeg`, en local. Préfixer les commandes par `HYPERFRAMES_NO_TELEMETRY=1`.

## But

> Transformer une vidéo brute filmée face caméra en reel vertical 9/16 prêt à publier.

16:9 si dooc le dit. Comment : `npx hyperframes init <nom> --video <rush> --resolution portrait --skip-skills --skip-transcribe --non-interactive` (`landscape` pour du 16:9 ; `--skip-skills`, sinon les skills sont réinstallés en global). Lire `charte.md` (DA « points » : elle prévaut sur les sections 4, 5 et 6). « style <nom> » dans la consigne → appliquer aussi `styles/<nom>/STYLE.md` (skill `style-reel`), section « Pour montage-reel ».

## 1. Transcription

> Commence par transcrire la vidéo en horodatant chaque mot. Si tu as un doute sur un mot, un nom propre ou un terme technique, demande-moi avant de continuer.

*[adapté]* Pas de question : meilleure hypothèse, mot marqué dans le rapport. Sous-titres fournis par dooc → les utiliser.
Comment : `npx hyperframes transcribe <rush> --model small --language fr --json` (le modèle par défaut `small.en` **traduit** en anglais ; parole sur musique : `--model medium`).

## 2. Coupes

> Coupe les blancs, les hésitations, les faux départs et les répétitions. Quand je refais une phrase ou un passage entier, garde la dernière prise. Il m'arrive aussi de reprendre juste un début de phrase sans pause. Vérifie que le montage reste cohérent. Ne coupe jamais une phrase propre pour gagner du temps et ne recolle jamais des morceaux de prises différentes pour fabriquer une phrase que je n'ai pas dite. Ne coupe jamais au ras d'un mot. Liste-moi tout ce que tu as retiré et justifie chaque coupe douteuse.

Comment : `node .claude/skills/media-use/scripts/transcript-cut.mjs --plan …` (voir `--help`) ; marge ~80 ms autour des mots. La liste des coupes va dans le rapport.

Retour de dooc (2026-12-01) : couper chaque plan plus court, dès la fin du dernier mot. Quand dooc lit son texte, il regarde à droite en fin de ligne : ce regard ne doit jamais rester à l'écran. Une phrase sans sens à l'écoute se retire ou se signale « à retourner » dans le rapport.

Retour de dooc (2026-12-02, vidéo de présentation) : quand dooc demande une durée (« ~2 min »), garder seulement les points forts, et là seulement couper des phrases propres. Couper d'abord les explications (« ce qu'est tel truc », le fonctionnement d'une épreuve) et la plupart du passé ; garder l'accroche et mettre en avant « ce que je fais / ce que vous allez voir ici ». Finir sur un appel à la suite (« partie 2 ») s'il l'a dit ; sinon finir sur la phrase la plus forte et écrire en tête du rapport qu'il faut tourner une phrase de fin. Lire le rush en phrases numérotées (`node test-pitch/outils/phrases.mjs projet/transcript.json` → `phrases.txt`), jamais le JSON brut.

Retour de dooc (2026-12-01) : une phrase laissée en plan est un raté, pas une phrase propre. Quand dooc se plante ou sent une erreur, il s'arrête en pleine phrase puis redit la phrase ou passe à autre chose : couper le bout inachevé, garder la reprise.

## 3. Rythme

> Alterne le cadrage à chaque coupe. Plan large à 100 %, plan serré à 115 %. Deux plans qui se suivent n'ont jamais le même cadrage. Si un plan dure longtemps, ajoute un zoom progressif lent. Garde une pause de 0,3 à 0,5 seconde avant une révélation et raccourcis les autres silences.

## 4. Étalonnage

> Applique un étalonnage cinéma naturel mais punchy. Contraste soutenu. Ombres légèrement bleutées. Lumière légèrement chaude. Peau protégée. Avant de décider, montre-moi trois intensités sur une même image. Lisse légèrement la peau en gardant sa texture visible, jamais d'effet de cire.

*[adapté]* Les trois intensités sont rendues sur une même image et mises dans le livrable ; appliquer l'intensité moyenne, sauf si une autre est nettement meilleure (le dire dans le rapport).
Comment : `npx hyperframes grade-compare --for frame.png --grades grades.json` (JSON dans un fichier sous Windows), puis `media-treatment`. Lissage de peau impossible sans effet cire → ne pas lisser, le noter.

## 5. Sous-titres

> Affiche des sous-titres animés mot à mot, en police très grasse, majuscule, avec contour. Les mots-clés ressortent en couleur d'accent, découpés en blocs d'une ou deux lignes, jamais à cheval sur deux phrases. Coupe de préférence avec une virgule. Ne laisse jamais un mot seul après une virgule et ne termine jamais un bloc sur un petit mot comme de, la, et, ou, que.

Comment : skill `hyperframes` (`references/captions.md`). Hors des zones de l'interface des réseaux (9:16 : haut ~12 %, bas ~20 %, bord droit ~15 %).

## 6. Habillage

> Habille la vidéo en suivant ces règles. Utilise un élément on-screen quand l'information complète ce que je dis et un full-screen seulement quand le visuel est l'information. Une seule idée par écran, des textes courts, compréhensibles en un coup d'œil, qui reprennent ce que je dis sans rien inventer. Ne couvre jamais mon visage, pas de full-screen dans les deux premières secondes ni pendant un moment d'émotion. Laisse toujours un peu de vidéo nue entre deux éléments et n'affiche jamais un élément sous les sous-titres. Respecte strictement la charte graphique ci-jointe.

Retour de dooc (2026-12-02) : quand dooc imite une autre voix (deepfake, faux patron…), cette phrase passe son seul sous une image plein écran (gabarit `vocal` ou `photo`), même dans les 2 premières secondes : exception voulue à la règle ci-dessus. Le plein écran couvre aussi le regard détourné qui suit ; le plan suivant démarre sur son regard caméra.

Pierre Money ajoute : sans règles claires, l'IA en met trop ; écran de fin avec logo si la charte en prévoit un. Comment : blocs `hyperframes-registry`, restylés à la charte.

## 7. Musique et clips d'illustration

> Tu peux utiliser de la musique et des vidéos pour habiller le montage. Si tu le fais, récupère ce contenu uniquement dans mon dossier musique et vidéo d'illustration. Utilise les clips d'illustration uniquement quand ma phrase évoque une image concrète que mon visage n'apporte pas. Pas plus de trois par vidéo. Jamais pendant l'accroche, et choisis-les d'après leur nom de fichier. Si aucun clip ne convient, n'en utilise pas.

Retour de dooc (2026-12-01) : jamais seulement sa tête avec un texte. Il faut toujours des images, photos, vidéos d'illustration ou des démos pour remplir. Banque vide → le dire en tête du rapport comme un manque bloquant, pas comme un détail. Ensuite, illustrer quand même :
- photos **CC0** via Openverse (`https://api.openverse.org/v1/images/?q=…&license=cc0&aspect_ratio=tall`, téléchargement par `…/images/<id>/thumb/?full_size=true`, sources notées dans `assets/cc0/credits.md`) ;
- maquettes « démo » faites en HTML (message vocal, appel, écran de virement, règle à retenir), qui reprennent les mots dits sans rien inventer.
Viser au moins un tiers du temps illustré, jamais pendant l'accroche, avec de la vidéo nue entre deux éléments. Gabarits : `test-pitch/outils/illus.mjs` (`photo`, `texte` = carte kicker/gros titre/ligne, `clip` = clip de la banque muet plein écran ; `build.mjs` en fait un proxy 1080×1920 dans `projet/assets/clips`, ralenti si le clip est plus court que le plan). Photos CC0 Wikimedia : si `thumb/?full_size=true` renvoie 400, télécharger `https://commons.wikimedia.org/wiki/Special:FilePath/<fichier>?width=1600` (User-Agent générique ; convertit aussi les .tif).

Retour de dooc (2026-12-02) : la limite de trois clips saute quand dooc le dit (« partout où ça colle ») ; les autres règles restent (jamais pendant l'accroche, choisis d'après le nom de fichier, vidéo nue entre deux éléments, clips toujours muets). Les clips de la banque sont filmés au téléphone en vertical (métadonnée de rotation : ffprobe annonce 3840×2160). *[adapté]* « Choisis-les d'après leur nom de fichier » → d'après l'**index de la banque** (skill `banque`) : `node test-pitch/outils/banque-index.mjs` d'abord (nouveaux fichiers, à étiqueter), puis `grep` dans `banque/index.md` avec les mots de la phrase ; lire la planche `banque/.planches/<id>.jpg` des 2 ou 3 meilleurs seulement. Respecter `debut_propre` et `defauts` (son parasite : clip muet de toute façon). Après livraison, ajouter la prise dans `utilise` puis `--md`. Économie : au plus 2 planches lues par montage hors index, pas d'image par image.

Dossier : `banque/musique` et `banque/clips` du dossier de travail (voir config.local.json ; au lieu de son Drive ; voir « Où vivent les fichiers »). Bruitages : `banque\sons`, sinon Openverse en CC0/CC BY via `npx hyperframes media-use resolve --type sfx` (crédits CC BY → rapport). Ne jamais générer de musique sans que dooc l'ait demandé.

## 8. Mixage

> Mixe la musique en fond. Elle doit toujours rester nettement sous ma voix, au point que je sois compris sans effort, même sur un téléphone à faible volume. Remonte-la légèrement dans les pauses et fais-la finir en fondu. Ajoute aussi des bruitages très discrets sur les éléments d'habillage. N'utilise que de la musique libre de droits que je te fournis ou qui se trouve dans mon dossier.

Comment : ducking et « carve » du skill `media-use` (`references/mixing.md`) : musique ~0,3–0,4 sous la voix, remontée dans les pauses. Volume final -13 LUFS intégré (deux passes dans `controle.mjs`), crête ≤ -1 dBTP. Voix : graves sous 120–200 Hz retirés, présence +4 dB à 3 kHz, compresseur doux (retour du 10/12 : à -14 avec trop de graves, la voix chuchotée paraissait basse sur téléphone).

## 9. Voix

> Améliore la qualité de ma voix, retire les basses parasites, réduis le côté enfermé dans une pièce, rends-la claire sur téléphone et adoucis les sifflantes. Ne débruite que si un souffle est vraiment audible.

Comment (ffmpeg, à doser à l'écoute du rush) : basses parasites → passe-haut ~80 Hz ; effet pièce → creux doux ~250–400 Hz ; clarté téléphone → +2 à 3 dB vers 3 kHz (`references/mixing.md`) ; sifflantes → `deesser` ; souffle audible seulement → `afftdn` léger.

## 10. Contrôle final

> Une fois le montage terminé, transcris à nouveau la vidéo finale et compare-la avec la vidéo d'origine. Vérifie qu'aucune coupe n'a été oubliée, qu'aucun mot n'a été mangé, qu'aucune phrase propre n'a été raccourcie et que les pauses entre les phrases restent naturelles. Contrôle ensuite quelques images : aucun élément ne doit couvrir mon visage ni les sous-titres. Vérifie enfin que le volume final est correct pour les réseaux sociaux. Corrige ce qui ne va pas avant de me livrer la vidéo.

Comment : `transcribe` sur le rendu, `npx hyperframes snapshot`, `npx hyperframes check`, `ffmpeg -af ebur128`.

## 11. Livrable

> Livre-moi la vidéo finale, une cover, une légende pour le post avec quelques hashtags et un projet Premiere avec la timeline complète pour que je puisse retoucher le montage.

Dans `<projet>/livrable/` :
- `video.mp4`, `cover.png`, `legende.txt`
- `timeline.xml` : timeline des coupes en **FCP7 XML** (xmeml) pointant vers le rush d'origine ; s'ouvre dans Premiere, DaVinci Resolve, Kdenlive (à la place du projet Premiere)
- `sous-titres.srt`, `etalonnage-3-intensites.png`
- `rapport.md` : coupes faites (horodatage, texte, raison), mots incertains, choix tranchés seul, crédits CC BY
- Le projet HyperFrames reste modifiable à la main : `npx hyperframes preview`

Dans `<projet>/projet/` : **`montage.fcproj`**, le projet **FilmCraft** pour les dernières retouches à la main (dooc l'ouvre dans FilmCraft, installé sur le PC). `build.mjs` le construit à chaque passage via `filmcraft-cli` (`test-pitch/outils/fcproj.mjs` ; `--no-filmcraft` pour s'en passer) : V1 rush coupé avec cadrage et zoom lent, V2 calque d'effets « Étalonnage » (intensité moyenne de `grades.json`), V3 clips de la banque, V4 `habillage.mov` (photos et cartes rendues par HyperFrames sur fond transparent depuis `habillage.html`, ~5 min, refait seulement si l'habillage change), C1 sous-titres éditables en majuscules (sans l'animation mot à mot ni les mots-clés en jaune), A1 voix avec passe-haut, égaliseur, de-esser et compresseur en effets de piste (mêmes réglages que build.mjs). Chemins relatifs : le projet s'ouvre aussi depuis la copie du NAS. Sous-titres en Montserrat Black si la police est installée sur le PC, sinon Inter Bold. Export depuis FilmCraft : Fichier ▸ Exporter ▸ Média, volume −13 LUFS (`file.exportMedia` avec `loudnessLufs: -13`). La vidéo livrée reste celle de HyperFrames ; si dooc retouche dans FilmCraft, c'est son export qui devient la vidéo finale.

## Où vivent les fichiers (dossier de travail)

Tout est rangé dans le dossier de travail (voir config.local.json, `dossierTravail` ; chez dooc, un partage du NAS déjà enregistré dans Windows, en lecture/écriture). Le montage et le rendu se font sur le PC (plus puissant) dans un dossier de travail local ; seul le résultat va sur le NAS.
- `banque/clips`, `banque/musique`, `banque/sons` : la banque (lire ici en priorité, la copie locale `~/git/video-ia/banque/` peut être en retard).
- `ecrans/` : enregistrements OBS de dooc (à lire comme démos).
- `projets/<série>/<prise>/` : projet HyperFrames + `config.json` + rush, sans fichiers temporaires (`.plans`, `.morceaux`, `rendu.mp4`).
- `livrables/<série>-<prise>/` : le livrable complet.
- Rushes du tel : les dossiers `rushes` de config.local.json (lecture seule, ne rien changer dans Immich).

Dernière étape, après le contrôle : `node test-pitch/outils/publier.mjs <prise>`. Il lance d'abord `pret.mjs` (1080 × 1920, H.264/AAC, 3 min au plus, −14 à −12 LUFS, crête ≤ −1 dBTP, `cover.png` 1080 × 1920, `legende.txt` non vide) et s'arrête au moindre écart ; corriger l'écart plutôt que de passer `--forcer`. Le script copie `livrable/` dans le dossier de travail et envoie `video.mp4` dans l'album Immich `immich.album` de config.local.json (**« Montages finis »** par défaut ; sans `immich.url`, envoi ignoré), avec la légende en description. dooc partage ensuite depuis l'appli Immich, PC éteint, par un lien public. Le script synchronise aussi le projet dans `projets/<série>/<prise>` (sans fichiers temporaires) : la page de relecture (adresse : `relecture` de config.local.json ; chez dooc, tuile Homepage « Relecture montage ») le lit pour montrer à dooc phrases, timecodes et vidéo montée. Si `serveur.mjs` ou `index.html` changent, les recopier dans `/opt/relecture/` du serveur de relecture et `systemctl restart relecture`. Chemins Git Bash : écrire `//serveur/partage/...` ; pas de `robocopy` avec `\\` (Git Bash le réécrit en `C:\serveur`).

## Charte (une fois, à part)

> Tu es directeur artistique spécialisé dans les vidéos verticales pour les réseaux sociaux. Crée la charte graphique complète de ma chaîne. Je veux une vibe originale et reconnaissable. Définis une couleur principale, une couleur complémentaire et une couleur d'accent, avec le code de chaque couleur et son rôle précis. Définis une typographie pour les titres, une pour les textes et une police très lisible pour les sous-titres. Ajoute des formes. Cette charte servira à habiller des reels en 9/16 avec deux types d'éléments : des éléments on-screen, de petits éléments transparents qui s'affichent par-dessus ma vidéo sans cacher mon visage, et des éléments full-screen, des écrans entiers pour les informations plus importantes. Tout doit être lisible sur un téléphone, avec des textes courts, et respecter les zones de l'écran masquées par l'interface des réseaux sociaux. Pas d'emoji.

Puis « Montre-moi des exemples d'habillage avec cette charte » (rendus `hyperframes snapshot`). Résultat → `charte.md`.

## Améliorer le skill

> Les sous-titres sont trop petits. Corrige la vidéo et mets à jour le skill pour que ce soit pris en compte dans tous mes prochains montages.

Chaque retour de dooc → corriger la vidéo **et** ce fichier (ou `charte.md`), puis commit. De temps en temps :

> Relis tout le skill, supprime ce qui est obsolète ou redondant, regroupe ce qui peut l'être et rends-le plus efficace sans changer la qualité du résultat. Vérifie ensuite en remontant la même vidéo.
