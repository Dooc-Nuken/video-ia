// Tests de rapport.mjs. Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { creerPrise, lancer, lire } from './aide-tests.mjs';

// Prise factice déjà montée et contrôlée : il ne manque que le rapport.
function priseMontee(config) {
  const dir = creerPrise(config);
  fs.mkdirSync(path.join(dir, 'projet', '.controle'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'livrable'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'projet', '.controle', 'controle.json'), JSON.stringify({ dur: 2.5, I: -13.1, TP: -1.4, attendus: 6, retrouves: 6, communs: 6, taux: 100, manquants: [], enTrop: [] }));
  fs.writeFileSync(path.join(dir, 'projet', 'segments.json'), JSON.stringify({ total: 2.5, segs: [] }));
  fs.writeFileSync(path.join(dir, 'livrable', 'coupes.md'), '| Rush | Texte | Raison |\n|---|---|---|\n');
  return dir;
}
const rapport = (dir) => { const r = lancer('rapport.mjs', [dir]); assert.equal(r.status, 0, r.stderr); return lire(dir, 'livrable', 'rapport.md'); };

test('rapport : titre, rush et réglages de voix de la prise', () => {
  const md = rapport(priseMontee({ titre: 'Ma vidéo du jour', rush: 'rush.mp4', son: { graves: 95, clarte: 3, souffle: 12 } }));
  assert.match(md, /# Rapport de montage : Ma vidéo du jour/);
  assert.match(md, /`rush\.mp4`/);
  assert.match(md, /passe-haut 95 Hz/);
  assert.match(md, /\+3 dB à 3 kHz/);
  assert.match(md, /creux −2,5 dB à 320 Hz/); // valeur par défaut de build.mjs gardée
  assert.match(md, /débruitage 12 dB/);
});

test('rapport : réglages par défaut de build.mjs sans config.son', () => {
  const md = rapport(priseMontee({}));
  assert.match(md, /passe-haut 120 Hz/);
  assert.match(md, /\+4 dB à 3 kHz/);
  assert.doesNotMatch(md, /80 Hz|\+2,5 dB à 3 kHz/);
});

test('rapport : config.json sans uncertain', () => {
  const md = rapport(priseMontee({ uncertain: undefined }));
  assert.match(md, /Mots incertains/);
});

test('rapport : plus de phrases figées d\'une ancienne prise', () => {
  const md = rapport(priseMontee({ uncertain: [[1, 'mot1 → mot un']] }));
  for (const fige of ['Test de la chaîne', 'album Rush', '01/12/2026', 'whisper-cpp absent', 'retour « jamais que ma tête »']) assert.ok(!md.includes(fige), fige);
  assert.match(md, /mot1 → mot un/);
});
