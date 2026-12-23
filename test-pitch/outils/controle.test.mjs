// Tests de controle.mjs (mesure du volume). Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { creerPrise, lancer } from './aide-tests.mjs';
import { lireEbur128 } from './volume.mjs';

test('sortie ebur128 sans ligne Summary : mesure invalide', () => {
  assert.throws(() => lireEbur128('[Parsed_ebur128_0] t: 0.1 M: -120.7\nError while filtering\n'), /mesure audio invalide/i);
});

test('sortie ebur128 complète : I et TP lus', () => {
  const sortie = '[Parsed_ebur128_0 @ 0] Summary:\n\n  Integrated loudness:\n    I:         -14.2 LUFS\n    Threshold: -24.5 LUFS\n\n  True peak:\n    Peak:       -1.3 dBFS\n';
  assert.deepEqual(lireEbur128(sortie), { I: -14.2, TP: -1.3 });
});

test('rendu sans piste son : controle.mjs s\'arrête, aucune correction de volume', () => {
  const dir = creerPrise();
  // Rendu muet : ebur128 n'a rien à mesurer
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=s=64x64:d=1', '-c:v', 'libx264', '-preset', 'ultrafast', path.join(dir, 'projet', 'rendu.mp4')]);
  fs.mkdirSync(path.join(dir, 'livrable'), { recursive: true });
  const r = lancer('controle.mjs', [dir]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /mesure audio invalide/i);
  assert.ok(!fs.existsSync(path.join(dir, 'livrable', 'video.mp4')), 'volume corrigé malgré une mesure invalide');
});
