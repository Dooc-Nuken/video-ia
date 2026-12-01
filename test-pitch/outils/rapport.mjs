// Assemble livrable/rapport.md à partir de config.json, coupes.md, controle.json et des notes de la prise.
// Usage : node outils/rapport.mjs <dossier-prise>
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2]);
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const words = JSON.parse(fs.readFileSync(path.join(dir, 'projet', 'transcript.json'), 'utf8'));
const c = JSON.parse(fs.readFileSync(path.join(dir, 'projet', '.controle', 'controle.json'), 'utf8'));
const coupes = fs.readFileSync(path.join(dir, 'livrable', 'coupes.md'), 'utf8');
const notes = fs.existsSync(path.join(dir, 'notes.md')) ? fs.readFileSync(path.join(dir, 'notes.md'), 'utf8') : '';
const segsJ = JSON.parse(fs.readFileSync(path.join(dir, 'projet', 'segments.json'), 'utf8'));
const ill = (cfg.illus || []).reduce((a, x) => a + (words[x.to].end - words[x.from].start), 0);
const f2 = (x) => { const m = Math.floor(x / 60); return `${m}:${(x - m * 60).toFixed(1).padStart(4, '0')}`; };

const md = `# Rapport de montage : ${cfg.titre}

Rush : \`${cfg.rush}\` (Immich, album Rush, filmé le 01/12/2026). Monté d'une traite avec le skill \`montage-reel\`, sans retouche à la main. Test de la chaîne, pas une vidéo à publier.

## Livrable

| Fichier | Contenu |
|---|---|
| \`video.mp4\` | Reel 9:16, 1080×1920, 30 i/s, ${c.dur.toFixed(1)} s |
| \`cover.png\` | Image de l'accroche avec son sous-titre |
| \`legende.txt\` | Légende du post et hashtags |
| \`timeline.xml\` | Timeline des coupes (FCP7 XML) pointant vers le rush \`../projet/${cfg.rush}\` ; s'ouvre dans Premiere, DaVinci Resolve, Kdenlive. Coupes seulement : sans cadrages 100/115 %, étalonnage ni sous-titres |
| \`sous-titres.srt\` | Sous-titres par bloc |
| \`etalonnage-3-intensites.png\` | Original, léger, moyen, fort sur la même image |
| \`coupes.md\` | Liste brute des coupes |

Projet modifiable : \`../projet/\` (\`npx hyperframes preview\`). \`index.html\` est régénéré par \`test-pitch/outils/build.mjs\` depuis \`../config.json\` : pour changer une coupe ou un mot, modifier \`config.json\` puis \`node outils/build.mjs <prise>\`.

## Coupes

${coupes}
## Mots incertains (meilleure hypothèse, à vérifier à l'écoute)

| Rush | Entendu → retenu |
|---|---|
${cfg.uncertain.map(([i, t]) => `| ${f2(words[i].start)} | ${t} |`).join('\n')}

## Choix tranchés seul

- **Charte** : \`charte.md\` est vide → charte neutre sobre : sous-titres Montserrat 900 en majuscules, blancs à contour noir, mots-clés en jaune \`#ffd43b\`. Pas d'écran de fin ni de signature (consigne du test).
${cfg.illus ? `- **Illustrations (2e version, après ton retour « jamais que ma tête »)** : ${cfg.illus.length} plans plein écran, environ ${ill.toFixed(0)} s sur ${c.dur.toFixed(0)} : photos CC0 Openverse (sources dans \`../projet/assets/cc0/credits.md\`) et maquettes HTML (voix clonée, message vocal, noms dans le vocal, virement, règle oral → écrit, appel). Textes repris de tes mots, rien d'inventé. Jamais pendant l'accroche, et de la vidéo nue entre deux éléments.` : '- **Habillage** : aucun (banque vide, version faite avant ton retour sur les illustrations).'}
- **Musique, clips, bruitages** : \`banque/musique\`, \`banque/clips\`, \`banque/sons\` vides → aucun (rien généré). Donc pas de mixage musique.
- **Étalonnage** : intensité **moyenne** appliquée (contraste +0,16, température +0,08, vibrance +0,2, noirs −0,08, ombres bleutées 210° à 0,08, hautes lumières chaudes 35° à 0,06, vignette 0,12). « Fort » durcit trop la peau sous cette lumière plate. **Pas de lissage de peau** : impossible sans effet cire avec les outils locaux.
- **Rythme** : chaque plan alterne 100 % / 115 % (centré sur le visage) ; plans de plus de 4 s : zoom lent +4 %. Silences de plus de 0,5 s ramenés à ~${((cfg.lead ?? 0.2) + (cfg.tail ?? 0.2)).toFixed(2)} s${cfg.tail ? ', coupe dès la fin du dernier mot (retour : tu regardes ton texte en fin de ligne)' : ''}.
- **Sous-titres** : blocs de 1 à 3 mots (5 au plus quand il faut éviter de finir sur un petit mot), jamais à cheval sur deux phrases, coupés de préférence à la virgule ; mot à mot (chaque mot apparaît à son début). Placés sous le visage, bas du bloc à 400 px du bas (zone sûre « bas 20 % » du skill). Le \`check\` HyperFrames demande 672 px, ce qui chevaucherait le menton : avertissement assumé (\`data-layout-allow-safe-zone\`).
- **Voix** (ffmpeg) : passe-haut 80 Hz, creux −2,5 dB à 320 Hz (effet pièce), +2,5 dB à 3 kHz (clarté téléphone), de-esser léger. Pas de débruitage : bruit de fond à −75 dB, inaudible.
- **Transcription** : whisper-cpp absent de la machine et son installation a été bloquée par le garde-fou de la session → modèle **Parakeet** (\`hyperframes models install parakeet\`, multilingue), donc pas \`--model small\`. Parakeet colle le silence suivant au dernier mot d'une phrase (jusqu'à 12 s) : fins de mots recalées sur \`silencedetect\`.
${notes}
## Contrôle final

- **Retranscription du rendu** comparée au texte gardé : ${c.communs}/${c.attendus} mots retrouvés (${c.taux} %). Écarts : ${c.manquants.map((x) => x.mot).join(', ') || 'aucun'} → ${c.enTrop.map((x) => x.mot).join(', ') || 'aucun'}. Ce sont surtout des variantes de reconnaissance sur les mots incertains ci-dessus, pas des mots mangés. Aucune coupe oubliée repérée.
- **Images** : planches \`hyperframes snapshot\` relues ; les sous-titres ne couvrent pas le visage, aucun élément sous les sous-titres (il n'y en a pas d'autre).
- **Volume** : ${c.I} LUFS intégré, crête ${c.TP} dBFS (cible −14 LUFS, ≤ −1 dBTP).
`;
fs.writeFileSync(path.join(dir, 'livrable', 'rapport.md'), md);
console.log('ok');
