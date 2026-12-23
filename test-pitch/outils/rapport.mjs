// Assemble livrable/rapport.md à partir de config.json, coupes.md, controle.json et des notes de la prise.
// Usage : node outils/rapport.mjs <dossier-prise>
import fs from 'node:fs';
import path from 'node:path';
import { reglagesSon } from './son.mjs';

const dir = path.resolve(process.argv[2]);
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const words = JSON.parse(fs.readFileSync(path.join(dir, 'projet', 'transcript.json'), 'utf8'));
const c = JSON.parse(fs.readFileSync(path.join(dir, 'projet', '.controle', 'controle.json'), 'utf8'));
const coupes = fs.readFileSync(path.join(dir, 'livrable', 'coupes.md'), 'utf8');
const notes = fs.existsSync(path.join(dir, 'notes.md')) ? fs.readFileSync(path.join(dir, 'notes.md'), 'utf8') : '';
const segsJ = JSON.parse(fs.readFileSync(path.join(dir, 'projet', 'segments.json'), 'utf8'));
const ill = (cfg.illus || []).reduce((a, x) => a + (words[x.to].end - words[x.from].start), 0);
const son = reglagesSon(cfg);
const nb = (x) => String(+(+x).toFixed(2)).replace('.', ','); // 2.5 → « 2,5 »
const signe = (x) => (x < 0 ? '−' : '+') + nb(Math.abs(x));
// Étalonnage appliqué par build.mjs : « moyen » de projet/grades.json, corrigé par config.image
const grade = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'projet', 'grades.json'), 'utf8')).find((x) => x.label === 'moyen')?.grading; } catch { return null; } })();
const reglageImage = grade ? Object.entries({ ...grade.adjust, ...cfg.image }).map(([k, v]) => `${k} ${signe(v)}`).join(', ') : 'grades.json absent';
const incertains = cfg.uncertain || [];
const kinds = Object.entries((cfg.illus || []).reduce((a, x) => ({ ...a, [x.kind]: (a[x.kind] || 0) + 1 }), {})).map(([k, n]) => `${k} ×${n}`).join(', ');
const f2 = (x) => { const m = Math.floor(x / 60); return `${m}:${(x - m * 60).toFixed(1).padStart(4, '0')}`; };

const md = `# Rapport de montage : ${cfg.titre || path.basename(dir)}

Rush : \`${cfg.rush}\`. Monté avec le skill \`montage-reel\` (\`test-pitch/outils/build.mjs\`).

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

${incertains.length ? `| Rush | Entendu → retenu |
|---|---|
${incertains.map(([i, t]) => `| ${f2(words[i].start)} | ${t} |`).join('\n')}` : 'Aucun signalé.'}

## Réglages appliqués

- **Illustrations** : ${cfg.illus?.length ? `${cfg.illus.length} plan${cfg.illus.length > 1 ? 's' : ''} plein écran (${kinds}), environ ${ill.toFixed(0)} s sur ${c.dur.toFixed(0)}.` : 'aucune.'}
- **Étalonnage** : intensité **moyenne** de \`projet/grades.json\`${cfg.image ? ', corrigée par `config.image`' : ''} : ${reglageImage}.
- **Rythme** : chaque plan alterne 100 % / 115 % ; plans de plus de 4 s : zoom lent +4 %. Silences de plus de 0,5 s ramenés à ~${nb((cfg.lead ?? 0.2) + (cfg.tail ?? 0.2))} s.
- **Sous-titres** : blocs de 1 à 3 mots (5 au plus pour ne pas finir sur un petit mot), jamais à cheval sur deux phrases, coupés de préférence à la virgule, mot à mot. Bas du bloc à 400 px du bas.
- **Voix** (ffmpeg${cfg.son ? ', réglages de `config.son`' : ', réglages par défaut'}) : passe-haut ${nb(son.graves)} Hz, creux −${nb(son.piece)} dB à 320 Hz (effet pièce), ${signe(son.clarte)} dB à 3 kHz (clarté), ${son.siffle > 0 ? `de-esser ${nb(son.siffle)}` : 'sans de-esser'}, ${son.souffle > 0 ? `débruitage ${nb(son.souffle)} dB` : 'sans débruitage'}, compresseur doux, −13 LUFS.
${notes}
## Contrôle final

- **Retranscription du rendu** comparée au texte gardé : ${c.communs}/${c.attendus} mots retrouvés (${c.taux} %). Écarts : ${c.manquants.map((x) => x.mot).join(', ') || 'aucun'} → ${c.enTrop.map((x) => x.mot).join(', ') || 'aucun'}.
- **Volume** : ${c.I} LUFS intégré, crête ${c.TP} dBFS (cible −13 LUFS, ≤ −1 dBTP).
`;
fs.writeFileSync(path.join(dir, 'livrable', 'rapport.md'), md);
console.log('ok');
