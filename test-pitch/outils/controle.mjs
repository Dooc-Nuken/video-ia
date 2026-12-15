// Contrôle final (skill montage-reel §10) : livre video.mp4, retranscrit, compare au texte attendu, mesure le volume.
// Usage : node outils/controle.mjs <dossier-prise> <seconde-cover>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { npx } from './commandes.mjs';
import { lireEbur128 } from './volume.mjs';

const dir = path.resolve(process.argv[2]);
const coverAt = process.argv[3] || '1.5';
const proj = path.join(dir, 'projet');
const liv = path.join(dir, 'livrable');
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' };
// Sans shell : chaque chemin est un argument entier, sans guillemets ajoutés (npx passe par commandes.mjs)
const sh = (cmd, args, opts = {}) => (cmd === 'npx' ? npx : (a, o) => execFileSync(cmd, a, o))(args, { encoding: 'utf8', env, maxBuffer: 1 << 26, ...opts });

// 1. Livrable vidéo : image du rendu HyperFrames, son = rendu remesuré (cible -13 LUFS, crête <= -1 dBTP)
// Deux passes : on mesure, on applique le gain manquant puis un limiteur ; le limiteur mange un peu de volume, donc on remesure
// et on corrige une fois. (Avant : loudnorm en une passe à -14, qui tombait à côté et sonnait bas sur téléphone, retour du 10/12.)
const CIBLE = -13;
const video = path.join(liv, 'video.mp4');
// Mesure invalide (pas de « Summary: ») : arrêt avant toute correction de volume
const mesure = (f) => {
  const eb = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  try { return lireEbur128(eb); } catch (e) { console.error(`${path.basename(f)} : ${e.message}`); process.exit(1); }
};
const livre = (gain) => sh('ffmpeg', ['-v', 'error', '-y', '-i', path.join(proj, 'rendu.mp4'), '-c:v', 'copy', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:level=false,aresample=48000`, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', video]);
let gain = CIBLE - mesure(path.join(proj, 'rendu.mp4')).I;
livre(gain);

// 2. Volume
let { I, TP } = mesure(video);
if (Math.abs(CIBLE - I) > 0.3) { gain += CIBLE - I; livre(gain); ({ I, TP } = mesure(video)); }

// 3. Retranscription du rendu
const ctl = path.join(proj, '.controle');
fs.mkdirSync(ctl, { recursive: true });
sh('npx', ['hyperframes', 'transcribe', video, '--dir', ctl, '--model', 'small', '--language', 'fr', '--json'], { stdio: ['ignore', 'pipe', 'ignore'] });
const got = JSON.parse(fs.readFileSync(path.join(ctl, 'transcript.json'), 'utf8'));

// 4. Comparaison mot à mot avec le texte attendu (mots gardés du rush, transcription brute)
const words = JSON.parse(fs.readFileSync(path.join(proj, 'transcript.json'), 'utf8'));
const removed = new Set();
for (const [a, b] of cfg.cuts) for (let i = a; i <= b; i++) removed.add(i);
const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9']/g, '');
const A = words.filter((_, i) => !removed.has(i)).map((w) => norm(w.text)).filter(Boolean);
const B = got.map((w) => ({ t: norm(w.text), s: w.start })).filter((w) => w.t);
// LCS
const n = A.length, m = B.length;
const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j].t ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
const missing = [], extra = [];
let i = 0, j = 0;
while (i < n && j < m) {
  if (A[i] === B[j].t) { i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { missing.push({ mot: A[i], vers: B[j].s }); i++; } else { extra.push({ mot: B[j].t, a: B[j].s }); j++; }
}
while (i < n) missing.push({ mot: A[i++], vers: B[m - 1]?.s });
while (j < m) { extra.push({ mot: B[j].t, a: B[j].s }); j++; }
const match = dp[0][0];

// 5. Cover : image du montage HyperFrames (accroche + sous-titre)
const snap = path.join(ctl, 'cover');
sh('npx', ['hyperframes', 'snapshot', proj, '--at', coverAt, '--no-end', '--output', snap], { stdio: 'ignore' });
const png = fs.readdirSync(snap).find((f) => f.endsWith('.png'));
fs.copyFileSync(path.join(snap, png), path.join(liv, 'cover.png'));
fs.copyFileSync(path.join(proj, 'etalonnage-3-intensites.png'), path.join(liv, 'etalonnage-3-intensites.png'));

const dur = +sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).trim();
const res = { dur, I, TP, attendus: n, retrouves: m, communs: match, taux: +(match / n * 100).toFixed(1), manquants: missing, enTrop: extra };
fs.writeFileSync(path.join(ctl, 'controle.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ dur, I, TP, attendus: n, retrouves: m, communs: match, taux: res.taux, manquants: missing.length, enTrop: extra.length }));
