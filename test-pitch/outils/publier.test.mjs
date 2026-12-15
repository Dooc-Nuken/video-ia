// Tests de publier.mjs sans NAS ni Immich : NAS = dossier temporaire, Immich injoignable, dossier personnel vide.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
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
  // VIDEO_IA_CONFIG vers un fichier absent : le vrai config.local.json (vrai NAS, vrai Immich) n'est jamais lu.
  const env = { ...process.env, VIDEO_IA_CONFIG: path.join(home, 'absent.json'), VIDEO_IA: nas, IMMICH_URL: 'http://127.0.0.1:9', HOME: home, USERPROFILE: home };
  return { dir, nas, home, env, publier: (...args) => spawnSync(process.execPath, [OUTIL, dir, ...args, '--forcer'], { env, encoding: 'utf8' }) };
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

test('nom sans séparateur ni .. : la publication suit son cours', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  await publierAsync(c, { IMMICH_URL: f.url }, 'ma-video.v2');
  f.close();
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'ma-video.v2', 'video.mp4')));
});

// Lancement asynchrone : le faux Immich de ce processus doit pouvoir répondre pendant la publication.
// Le livrable de test n'est pas une vraie vidéo : --forcer par défaut, le contrôle pret.mjs a ses propres tests.
const publierAsync = (c, env, nom = 'essai', forcer = true) => new Promise((ok) => {
  const p = spawn(process.execPath, [OUTIL, c.dir, nom, ...(forcer ? ['--forcer'] : [])], { env: { ...c.env, ...env } });
  let stderr = '', stdout = '';
  p.stderr.on('data', (d) => { stderr += d; });
  p.stdout.on('data', (d) => { stdout += d; });
  p.on('close', (status) => ok({ status, stderr, stdout }));
});
// Faux Immich : `ping` = code de réponse de /api/server/ping ; le reste répond 500.
async function fauxImmich(ping) {
  let n = 0;
  const s = http.createServer((req, res) => { n++; res.writeHead(req.url === '/api/server/ping' ? ping : 500, { 'content-type': 'application/json' }); res.end(req.url === '/api/server/ping' && ping === 200 ? '{"res":"pong"}' : '{}'); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, requetes: () => n, close: () => { s.closeAllConnections(); s.close(); } };
}
const cle = (c, valeur) => { fs.mkdirSync(path.join(c.home, '.config', 'immich'), { recursive: true }); fs.writeFileSync(path.join(c.home, '.config', 'immich', 'api-key'), valeur); };

test('clé API absente ou vide : message clair, aucune copie', async () => {
  for (const valeur of [null, '', '  \n']) {
    const c = contexte();
    if (valeur !== null) cle(c, valeur);
    const r = await publierAsync(c);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /clé API Immich/i);
    assert.doesNotMatch(r.stderr, /ENOENT|at file:/);
    assert.deepEqual(contenu(c.nas), []);
  }
});

test('Immich en erreur ou injoignable : message clair, aucune copie', async () => {
  const f = await fauxImmich(503);
  for (const url of [f.url, 'http://127.0.0.1:9']) {
    const c = contexte();
    cle(c, 'abc');
    const r = await publierAsync(c, { IMMICH_URL: url });
    assert.notEqual(r.status, 0, url);
    assert.match(r.stderr, /Immich/, url);
    assert.doesNotMatch(r.stderr, /at file:|TypeError/, url);
    assert.deepEqual(contenu(c.nas), [], url);
  }
  f.close();
});

test('Immich répond au ping : les copies commencent', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  await publierAsync(c, { IMMICH_URL: f.url });
  f.close();
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'essai', 'video.mp4')));
});

test('copie du projet : caches et rendus ignorés par Git restent hors du NAS', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  const ecrire = (rel) => { const p = path.join(c.dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x'); };
  const ignores = ['.hyperframes/cache.json', 'renders/essai.mp4', '.thumbnails/0001.jpg', 'habillage.mov', 'projet/habillage.mov', 'projet/.montage.fcproj.lock'];
  const gardes = ['config.json', 'notes.md', 'projet/montage.fcproj', 'rush.mp4'];
  [...ignores, ...gardes].forEach(ecrire);
  await publierAsync(c, { IMMICH_URL: f.url });
  f.close();
  const projet = path.join(c.nas, 'projets', path.basename(path.dirname(c.dir)), path.basename(c.dir));
  for (const rel of ignores) assert.ok(!fs.existsSync(path.join(projet, rel)), `${rel} copié`);
  for (const rel of gardes) assert.ok(fs.existsSync(path.join(projet, rel)), `${rel} absent`);
});

test('Immich non configuré : copie faite, publication Immich ignorée, sans clé ni connexion', async () => {
  const c = contexte();
  const r = await publierAsync(c, { IMMICH_URL: '' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /publication Immich ignorée/);
  assert.doesNotMatch(r.stderr, /Immich|clé/i);
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'essai', 'video.mp4')));
});

test('config.local.json : dossier de travail et Immich lus dans le fichier', async () => {
  const c = contexte();
  const autre = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-travail-'));
  const cfg = path.join(c.home, 'config.local.json');
  fs.writeFileSync(cfg, JSON.stringify({ dossierTravail: autre }));
  const r = await publierAsync(c, { VIDEO_IA_CONFIG: cfg, IMMICH_URL: '' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(autre, 'livrables', 'essai', 'video.mp4')));
  assert.deepEqual(contenu(c.nas), []);
});

test('livrable pas prêt à poster, sans --forcer : écarts affichés, rien copié ni envoyé', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  const r = await publierAsync(c, { IMMICH_URL: f.url }, 'essai', false);
  f.close();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pas prêt à poster/);
  assert.match(r.stderr, /video\.mp4 illisible|cover\.png manquant/);
  assert.deepEqual(contenu(c.nas), []);
  assert.equal(f.requetes(), 0, 'Immich contacté');
});
