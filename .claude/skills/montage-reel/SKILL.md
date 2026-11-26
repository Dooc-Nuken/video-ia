---
name: montage-reel
description: Prémonter une vidéo face caméra (rush brut) en reel 9:16 ou en vidéo 16:9 prête à retoucher - coupes des ratés, rythme, étalonnage, sous-titres mot à mot, habillage sobre selon la charte, musique et voix mixées - puis livrer la vidéo ET un projet modifiable à la main. Utiliser quand dooc dit « monte ce rush », « prémontage », « /montage-reel », ou donne une vidéo brute à monter.
---

# Montage reel

Prémontage, pas montage final : l'IA fait le travail mécanique, dooc garde le goût. Chaque étape ci-dessous finit par une **validation de dooc** avant la suivante, sauf s'il dit « enchaîne ».

Outils : HyperFrames (skills `hyperframes`, `hyperframes-cli`, `media-use` de ce repo) + `ffmpeg`. Tout en local, gratuit. Lancer les commandes avec `HYPERFRAMES_NO_TELEMETRY=1`.
Règles d'origine : méthode de Pierre Money (vidéo « Comment Claude peut monter vos vidéos comme un pro », 2026-11-15), adaptées.

## 0. Préparer

- Nouveau projet : `npx hyperframes init <nom> --video <rush> --resolution portrait --skip-skills --skip-transcribe --non-interactive` (16:9 : `--resolution landscape`). `--skip-skills` sinon il réinstalle les skills en global.
- Lire `charte.md` (à côté de ce fichier). Vide → la construire d'abord avec dooc (section Charte).
- Banque de médias : `~/git/video-ia/banque/musique/` et `banque/clips/`, fichiers nommés par ce qu'ils contiennent (`musique-calme-piano.mp3`, `clip-ville-nuit.mp4`). Libres de droits ou sous licence uniquement (Pexels, Pixabay, YouTube Audio Library). Rien qui convient → rien.

## 1. Transcrire

- `npx hyperframes transcribe <rush> --model small --language fr --json` (le modèle par défaut `small.en` **traduit** le français en anglais). Parole sur musique : `--model medium`.
- Horodatage au mot. Doute sur un mot, un nom propre, un terme technique → demander avant de continuer.
- Sous-titres déjà fournis par dooc → les utiliser.

## 2. Couper

- Couper les blancs, hésitations, faux départs, répétitions.
- Passage refait → garder **la dernière prise**. Reprise d'un début de phrase sans pause → la détecter.
- Jamais couper une phrase propre pour gagner du temps. Jamais recoller des morceaux de prises pour fabriquer une phrase non dite. Jamais couper au ras d'un mot (marge ~80 ms).
- Pause de 0,3 à 0,5 s avant une révélation ; raccourcir les autres silences.
- Outil : `node .claude/skills/media-use/scripts/transcript-cut.mjs --plan …` (voir `--help`) pour voir le plan avant de couper.
- **Livrer à dooc la liste des coupes** (horodatage, texte retiré, raison ; coupes douteuses justifiées). Valider.

## 3. Rythme

- Alterner le cadrage à chaque coupe : plan large 100 %, plan serré 115 %. Deux plans consécutifs jamais au même cadrage.
- Plan long → zoom progressif lent.

## 4. Image

- Étalonnage cinéma naturel mais punchy : contraste soutenu, ombres légèrement bleutées, lumière légèrement chaude, peau protégée.
- Montrer **3 intensités sur une même image** avant de choisir : `npx hyperframes grade-compare --for frame.png --grades grades.json` (sous Windows, JSON dans un fichier).
- Lissage de peau léger, texture visible, jamais d'effet cire (sinon : ne pas lisser, le laisser à dooc).

## 5. Sous-titres

- Mot à mot, police très grasse, majuscules, contour ; mots-clés en couleur d'accent (charte).
- Blocs d'1 ou 2 lignes, jamais à cheval sur deux phrases ; couper de préférence à une virgule.
- Jamais un mot seul après une virgule ; jamais finir un bloc sur un petit mot (de, la, et, ou, que, le, à…).
- Hors des zones masquées par l'interface des réseaux (haut ~12 %, bas ~20 %, bord droit ~15 % en 9:16).

## 6. Habillage (anti-slop)

- On-screen quand l'info complète ce que dooc dit ; full-screen seulement quand le visuel EST l'info.
- Une idée par écran, texte court lisible d'un coup d'œil, qui reprend ce qui est dit **sans rien inventer**.
- Jamais sur le visage, jamais sous les sous-titres. Pas de full-screen dans les 2 premières secondes ni pendant un moment d'émotion. Toujours un peu de vidéo nue entre deux éléments.
- Clips d'illustration : seulement quand la phrase évoque une image concrète que le visage n'apporte pas ; 3 max ; jamais pendant l'accroche ; choisis par nom de fichier.
- Pas d'emoji, pas de dégradé violet, pas d'effets gratuits. Dans le doute, moins.
- Blocs prêts : skill `hyperframes-registry` (vérifier qu'ils respectent la charte).
- Fin : écran logo si la charte en prévoit un.

## 7. Son

- Voix : retirer les basses parasites (passe-haut ~80 Hz), réduire l'effet pièce fermée, la rendre claire sur téléphone (+2 à 3 dB vers 3 kHz), adoucir les sibilantes. Débruiter seulement si un souffle est vraiment audible.
- Musique de fond nettement sous la voix (compréhensible sur un téléphone à bas volume), remontée légèrement dans les pauses, fin en fondu. Ducking : skill `media-use` (`references/mixing.md`).
- Bruitages très discrets sur les éléments d'habillage, pas plus.
- Volume final réseaux sociaux : ~ -14 LUFS intégré, crête ≤ -1 dBTP.

## 8. Contrôle avant livraison

- Re-transcrire la vidéo finale, comparer à l'originale : aucune coupe oubliée, aucun mot mangé, aucune phrase propre raccourcie, pauses naturelles.
- `npx hyperframes snapshot` sur quelques instants : rien sur le visage ni les sous-titres. `npx hyperframes check` doit passer.
- Mesurer le volume (`npx hyperframes audio` ou `ffmpeg -af ebur128`).
- Corriger avant de livrer.

## 9. Livrer (pour retoucher à la main)

Dans `<projet>/livrable/` :
- `video.mp4` (rendu final) et `cover.png`.
- `legende.txt` : légende du post + 3 à 5 hashtags.
- `coupes.srt` et `sous-titres.srt`.
- `timeline.xml` : timeline des coupes au format **FCP7 XML** (xmeml), importable dans DaVinci Resolve (gratuit), Premiere et Kdenlive, pointant vers le rush d'origine, pour refaire les coupes à la main.
- Le projet HyperFrames lui-même reste modifiable à la main : `npx hyperframes preview` (studio) pour bouger sous-titres, habillage, timing.

## Charte (à faire une fois, conversation à part)

Rôle : directeur artistique de vidéos verticales. Produire `charte.md` : couleur principale, complémentaire, accent (hex + rôle de chacune) ; police titres, police texte, police sous-titres très lisible ; formes ; éléments on-screen (petits, transparents, ne cachent pas le visage) et full-screen ; vibe originale et reconnaissable ; lisible sur téléphone ; zones d'interface respectées ; pas d'emoji. Montrer des exemples d'habillage rendus (`hyperframes snapshot`) et itérer jusqu'à accord de dooc.

## Améliorer le skill

- Retour de dooc (« sous-titres trop petits ») → corriger la vidéo **et** mettre à jour ce fichier ou `charte.md` pour tous les montages suivants.
- De temps en temps : relire tout le skill, supprimer l'obsolète et le redondant, regrouper, vérifier en remontant la même vidéo.
- Ce repo est versionné : commit après chaque changement de règle.
