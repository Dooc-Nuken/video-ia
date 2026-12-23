// Tests de la sauvegarde des retouches FilmCraft (sans filmcraft-cli). Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sauverRetouches, noterGeneration } from './fcproj.mjs';

const projet = () => fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-fc-'));
const ecrire = (f, contenu, mtime) => { fs.writeFileSync(f, contenu); fs.utimesSync(f, mtime / 1000, mtime / 1000); };
const T = Date.UTC(2026, 11, 1, 10, 0, 0);
const baks = (proj) => fs.readdirSync(proj).filter((f) => f.endsWith('.fcproj.bak'));

test('montage.fcproj plus récent que segments.json : renommé en .bak, contenu gardé', () => {
  const proj = projet();
  ecrire(path.join(proj, 'montage.fcproj'), 'retouches', T + 60000);
  const bak = sauverRetouches(proj, T, { maintenant: new Date(Date.UTC(2026, 11, 15, 8, 5, 9)) });
  assert.equal(bak, path.join(proj, 'montage.20261215T080509Z.fcproj.bak'));
  assert.equal(fs.readFileSync(bak, 'utf8'), 'retouches');
  assert.ok(!fs.existsSync(path.join(proj, 'montage.fcproj')));
});

test('montage.fcproj pas plus récent que segments.json : pas de sauvegarde', () => {
  const proj = projet();
  ecrire(path.join(proj, 'montage.fcproj'), 'genere', T - 1000);
  assert.equal(sauverRetouches(proj, T), null);
  assert.deepEqual(baks(proj), []);
});

test('--ecraser-filmcraft : pas de sauvegarde', () => {
  const proj = projet();
  ecrire(path.join(proj, 'montage.fcproj'), 'retouches', T + 60000);
  assert.equal(sauverRetouches(proj, T, { ecraser: true }), null);
  assert.deepEqual(baks(proj), []);
});

test('pas de montage.fcproj : pas de sauvegarde', () => {
  const proj = projet();
  assert.equal(sauverRetouches(proj, T), null);
  assert.deepEqual(baks(proj), []);
});

test('projet généré par build.mjs puis non touché : pas de sauvegarde, même s\'il est plus récent que segments.json', () => {
  // build.mjs écrit segments.json avant le projet FilmCraft : sans témoin, il paraîtrait toujours retouché.
  const proj = projet();
  ecrire(path.join(proj, 'montage.fcproj'), 'genere', T + 60000);
  noterGeneration(proj);
  assert.equal(sauverRetouches(proj, T), null);
});

test('projet retouché après sa génération : sauvegardé, même si segments.json est plus récent', () => {
  const proj = projet();
  ecrire(path.join(proj, 'montage.fcproj'), 'genere', T);
  noterGeneration(proj);
  ecrire(path.join(proj, 'montage.fcproj'), 'genere + retouches', T + 60000);
  const bak = sauverRetouches(proj, T + 120000); // build --no-filmcraft entre-temps
  assert.ok(bak);
  assert.equal(fs.readFileSync(bak, 'utf8'), 'genere + retouches');
});
