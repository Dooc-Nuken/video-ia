// Tests de publier.mjs sans NAS ni Immich : NAS = dossier temporaire, Immich injoignable, dossier personnel vide.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const OUTIL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'publier.mjs');

// Prise avec un livrable, NAS vide et environnement isolé (aucune vraie clé, aucun vrai serveur).
function contexte() {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-prise-')), 'prise-test');
  fs.mkdirSync(path.join(dir, 'livrable'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ titre: 'Test', rush: 'rush.mp4' }));
  fs.writeFileSync(path.join(dir, 'livrable', 'video.mp4'), 'video');
  const nas = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-nas-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-home-'));
  const env = { ...process.env, VIDEO_IA_NAS: nas, IMMICH_URL: 'http://127.0.0.1:9', HOME: home, USERPROFILE: home };
  return { dir, nas, home, env, publier: (...args) => spawnSync(process.execPath, [OUTIL, dir, ...args], { env, encoding: 'utf8' }) };
}
const contenu = (d) => fs.readdirSync(d, { recursive: true });

test('nom avec /, \\ ou .. : refusé avant toute copie', () => {
  for (const nom of ['a/b', 'a\\b', '..', '../livrables-x', 'x..y/..']) {
    const c = contexte();
    const r = c.publier(nom);
    assert.notEqual(r.status, 0, nom);
    assert.match(r.stderr, /nom invalide/i, nom);
    assert.deepEqual(contenu(c.nas), [], `${nom} : copie faite`);
  }
});

test('nom sans séparateur ni .. : la publication suit son cours', () => {
  const c = contexte();
  c.publier('ma-video.v2');
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'ma-video.v2', 'video.mp4')));
});
