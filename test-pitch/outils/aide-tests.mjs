// Aide aux tests des outils : prise factice dans un dossier temporaire, puis lancement d'un script.
// Pas un fichier de test (ne finit pas par .test.mjs) : importé par les tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const OUTILS = path.dirname(fileURLToPath(import.meta.url));

// Rush factice : vidéo noire 1080x1920 avec un son, `duree` secondes. Fait une fois par processus de test.
let rushCache = null;
export function rushFactice(duree = 4) {
  if (rushCache) return rushCache;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-rush-'));
  rushCache = path.join(d, 'rush.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=1080x1920:r=30:d=${duree}`, '-f', 'lavfi', '-i', `sine=f=440:d=${duree}`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', rushCache]);
  return rushCache;
}

// Transcript factice : `n` mots de 0,3 s séparés de 0,1 s, le dernier finit la phrase.
export const transcriptFactice = (n = 6) => Array.from({ length: n }, (_, i) => ({ text: i === n - 1 ? `mot${i}.` : `mot${i}`, start: 0.2 + i * 0.4, end: 0.5 + i * 0.4 }));

// Crée <tmp>/prise-test avec config.json, projet/transcript.json, projet/grades.json et projet/rush.mp4.
// Sans silences.json : build.mjs le calcule (rush factice sans silence). options.silences : contenu à écrire.
// options.dossier : sous-dossier où placer la prise (pour tester des chemins à caractères spéciaux).
export function creerPrise(config = {}, { transcript = transcriptFactice(), silences = null, dossier = '' } = {}) {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-prise-')), dossier);
  const dir = path.join(root, 'prise-test');
  const proj = path.join(dir, 'projet');
  fs.mkdirSync(proj, { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ titre: 'Test', rush: 'rush.mp4', cuts: [], fixes: {}, keywords: [], origin: '50% 50%', ...config }));
  fs.writeFileSync(path.join(proj, 'transcript.json'), JSON.stringify(transcript));
  fs.copyFileSync(path.join(OUTILS, '..', 'grades.json'), path.join(proj, 'grades.json'));
  fs.copyFileSync(rushFactice(), path.join(proj, 'rush.mp4'));
  if (silences) fs.writeFileSync(path.join(proj, 'silences.json'), JSON.stringify(silences));
  return dir;
}

// Lance un outil (build.mjs, rapport.mjs…) ; renvoie { status, stdout, stderr }.
export function lancer(outil, args = [], options = {}) {
  return spawnSync(process.execPath, [path.join(OUTILS, outil), ...args], { encoding: 'utf8', ...options });
}

export const lire = (dir, ...p) => fs.readFileSync(path.join(dir, ...p), 'utf8');
