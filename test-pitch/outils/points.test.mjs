// Tests de points.mjs sur de courtes vidéos unies. Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { lancer } from './aide-tests.mjs';

const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-points-'));
// Vidéo détourée factice (rgba opaque gris), `n` images
const source = (n) => {
  const f = path.join(d, `src${n}.mov`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x404040:s=1080x1920:r=30', '-frames:v', String(n), '-vf', 'format=rgba', '-c:v', 'png', f]);
  return f;
};
const images = (f) => +spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
// Scènes : 0,5 s de vidéo (15 images), plus long que la source : aller-retour dans ses images
const scenes = path.join(d, 'scenes.mjs');
fs.writeFileSync(scenes, 'export default { duree: 0.5, etats: [] };\n');

test('vidéo d\'une seule image : pas de NaN ni d\'erreur', () => {
  const out = path.join(d, 'une.mp4');
  const r = lancer('points.mjs', [source(1), out, '--n', '2000']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(images(out), 1);
  const r2 = lancer('points.mjs', [source(1), path.join(d, 'une-long.mp4'), '--n', '2000', '--scenes', scenes]);
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(images(path.join(d, 'une-long.mp4')), 15);
});

test('vidéo de plusieurs images plus courte que la scène : aller-retour sans sortir des images', () => {
  const out = path.join(d, 'trois.mp4');
  const r = lancer('points.mjs', [source(3), out, '--n', '2000', '--scenes', scenes]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(images(out), 15);
});
