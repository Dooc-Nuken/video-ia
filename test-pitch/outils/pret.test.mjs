// Tests de pret.mjs sur de vrais petits livrables fabriqués par ffmpeg (image noire, son sinusoïdal).
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ecarts } from './pret.mjs';

const OUTIL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pret.mjs');
const ff = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

// Prise avec un livrable. Le sinus de ffmpeg sort à 1/8 de la pleine échelle (≈ -21 LUFS) : +8 dB ≈ -13 LUFS.
function prise({ l = 1080, h = 1920, duree = 2, gain = 8, cover = [1080, 1920], legende = 'Une légende' } = {}) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-pret-')), 'prise-test');
  const liv = path.join(dir, 'livrable');
  fs.mkdirSync(liv, { recursive: true });
  ff('-f', 'lavfi', '-i', `color=c=black:s=${l}x${h}:r=1:d=${duree}`, '-f', 'lavfi', '-i', `sine=f=997:d=${duree},volume=${gain}dB`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(liv, 'video.mp4'));
  if (cover) ff('-f', 'lavfi', '-i', `color=c=black:s=${cover[0]}x${cover[1]}`, '-frames:v', '1', path.join(liv, 'cover.png'));
  if (legende !== null) fs.writeFileSync(path.join(liv, 'legende.txt'), legende);
  return dir;
}
const pret = (dir) => spawnSync(process.execPath, [OUTIL, dir], { encoding: 'utf8' });

test('livrable conforme : « Prêt à poster », code 0', () => {
  const r = pret(prise());
  assert.equal(r.stdout.trim(), 'Prêt à poster', r.stdout);
  assert.equal(r.status, 0);
});

test('vidéo en 1920 × 1080 : format signalé, code non nul', () => {
  const r = pret(prise({ l: 1920, h: 1080 }));
  assert.match(r.stdout, /Format : 1920 × 1080, attendu 1080 × 1920/);
  assert.notEqual(r.status, 0);
});

test('vidéo de 185 s : durée signalée', () => {
  const r = pret(prise({ duree: 185 }));
  assert.match(r.stdout, /Durée : 3 min 05, au-delà de 3 min$/m);
  assert.notEqual(r.status, 0);
});

test('vidéo à -16 LUFS : volume signalé avec la valeur mesurée', () => {
  const r = pret(prise({ gain: 5 }));
  assert.match(r.stdout, /Volume : -16\.\d LUFS, attendu entre -14 et -12 LUFS/);
  assert.notEqual(r.status, 0);
});

test('sans legende.txt, ou légende vide : signalé', () => {
  assert.match(pret(prise({ legende: null })).stdout, /legende\.txt manquant/);
  assert.match(pret(prise({ legende: ' \n' })).stdout, /legende\.txt vide/);
});

test('cover absente ou au mauvais format : signalé', () => {
  assert.match(pret(prise({ cover: null })).stdout, /cover\.png manquant/);
  assert.match(pret(prise({ cover: [720, 1280] })).stdout, /cover\.png : 720 × 1280, attendu 1080 × 1920/);
});

test('écarts : codecs, crête, vidéo manquante ou illisible', () => {
  const base = { largeur: 1080, hauteur: 1920, codecVideo: 'h264', codecAudio: 'aac', duree: 60, lufs: -13, crete: -1.5 };
  const autour = { cover: { largeur: 1080, hauteur: 1920 }, legende: 'x' };
  assert.deepEqual(ecarts({ video: base, ...autour }), []);
  assert.deepEqual(ecarts({ video: { ...base, codecVideo: 'hevc', codecAudio: 'mp3' }, ...autour }), ['Codec vidéo : hevc, attendu H.264', 'Codec audio : mp3, attendu AAC']);
  assert.deepEqual(ecarts({ video: { ...base, crete: -0.2 }, ...autour }), ['Crête : -0.2 dBTP, au-delà de -1 dBTP']);
  assert.deepEqual(ecarts({ video: { ...base, duree: 180.04 }, ...autour }), []);
  assert.deepEqual(ecarts({ video: { ...base, codecAudio: null, lufs: null, crete: null }, ...autour }), ['Pas de piste audio']);
  assert.deepEqual(ecarts({ video: null, ...autour }), ['video.mp4 manquant']);
  assert.deepEqual(ecarts({ video: { illisible: true }, ...autour }), ['video.mp4 illisible (ffprobe)']);
});
