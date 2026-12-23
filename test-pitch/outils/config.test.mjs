// Tests de config.mjs : ordre fichier local > environnement > défauts, défauts sans réseau.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { chargerConfig, RACINE_DEPOT } from './config.mjs';

const absent = path.join(os.tmpdir(), 'video-ia-pas-de-config.json');
const fichier = (contenu) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-cfg-')), 'config.local.json'); fs.writeFileSync(f, JSON.stringify(contenu)); return f; };
const RESEAU = /\d+\.\d+\.\d+\.\d+|^[\\/]{2}|https?:/;

test('sans fichier ni variable : chemins locaux au dépôt, aucune adresse réseau, pas d\'Immich', () => {
  const c = chargerConfig({ fichier: absent, env: {} });
  assert.ok(c.dossierTravail.startsWith(RACINE_DEPOT), c.dossierTravail);
  assert.doesNotMatch(c.dossierTravail, RESEAU);
  assert.equal(c.immich.url, '');
  assert.doesNotMatch(JSON.stringify(c), /\d+\.\d+\.\d+\.\d+/);
});

test('fichier local et variables différents : le fichier gagne', () => {
  const f = fichier({ dossierTravail: '//nas/fichier', immich: { url: 'http://fichier:1', album: 'A' }, filmcraftCli: 'fichier.exe' });
  const c = chargerConfig({ fichier: f, env: { VIDEO_IA: '//nas/env', IMMICH_URL: 'http://env:2', IMMICH_ALBUM: 'B', FILMCRAFT_CLI: 'env.exe' } });
  assert.equal(c.dossierTravail, '//nas/fichier');
  assert.equal(c.immich.url, 'http://fichier:1');
  assert.equal(c.immich.album, 'A');
  assert.equal(c.filmcraftCli, 'fichier.exe');
});

test('valeur fournie seulement par une variable : elle remplace le défaut', () => {
  const env = { VIDEO_IA: '//nas/env', IMMICH_URL: 'http://env:2/', FILMCRAFT_CLI: 'env.exe' };
  const c = chargerConfig({ fichier: fichier({}), env });
  assert.equal(c.dossierTravail, '//nas/env');
  assert.equal(c.immich.url, 'http://env:2');
  assert.equal(c.filmcraftCli, 'env.exe');
  assert.equal(chargerConfig({ fichier: absent, env: { VIDEO_IA_NAS: '//ancien/nom' } }).dossierTravail, '//ancien/nom');
});

test('dossier de travail relatif : relatif à la racine du dépôt', () => {
  const c = chargerConfig({ fichier: fichier({ dossierTravail: 'mon-dossier' }), env: {} });
  assert.equal(c.dossierTravail, path.join(RACINE_DEPOT, 'mon-dossier'));
});

test('fichier JSON invalide : erreur qui nomme le fichier', () => {
  const f = fichier({}); fs.writeFileSync(f, '{ pas du json');
  assert.throws(() => chargerConfig({ fichier: f, env: {} }), /config\.local\.json : JSON invalide/);
});

test('fcproj.mjs prend FILMCRAFT_CLI configuré', () => {
  const lire = (env) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { CLI } from ${JSON.stringify(new URL('./fcproj.mjs', import.meta.url).href)}; console.log(CLI);`],
    { env: { ...process.env, ...env }, encoding: 'utf8' }).stdout.trim();
  assert.equal(lire({ VIDEO_IA_CONFIG: absent, FILMCRAFT_CLI: 'D:/outils/filmcraft-cli.exe' }), 'D:/outils/filmcraft-cli.exe');
  assert.equal(lire({ VIDEO_IA_CONFIG: fichier({ filmcraftCli: 'E:/fc.exe' }), FILMCRAFT_CLI: '' }), 'E:/fc.exe');
});

test('fichiers suivis : adresses IP du réseau local seulement dans config.local.example.json', () => {
  const suivis = execFileSync('git', ['grep', '-lE', '192\\.168\\.1\\.[0-9]+', '--', '.', ':!*.mp3'], { cwd: RACINE_DEPOT, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(suivis, ['config.local.example.json']);
});

test('config.local.example.json : JSON valide, toutes les clés connues', () => {
  const ex = JSON.parse(fs.readFileSync(path.join(RACINE_DEPOT, 'config.local.example.json'), 'utf8'));
  for (const cle of ['dossierTravail', 'immich', 'filmcraftCli', 'relecture', 'rushes']) assert.ok(cle in ex, cle);
  assert.ok(ex.immich.url && ex.immich.album);
  assert.ok(fs.readFileSync(path.join(RACINE_DEPOT, '.gitignore'), 'utf8').split(/\r?\n/).includes('config.local.json'));
});
