// Tests de la page de relecture : lance serveur.mjs sur une prise factice dans un dossier temporaire.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TAILLE = 10000;
let root, port, srv, journal = '';

const portLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'relecture-'));
  const prise = path.join(root, 'prise-test');
  fs.mkdirSync(path.join(prise, 'projet'), { recursive: true });
  fs.writeFileSync(path.join(prise, 'config.json'), JSON.stringify({ titre: 'Test', rush: 'rush.mp4' }));
  fs.writeFileSync(path.join(prise, 'projet', 'rush.mp4'), Buffer.alloc(TAILLE, 1));
  // Rendu lourd : le client coupe avant la fin, le serveur ne peut pas tout mettre en tampon.
  fs.mkdirSync(path.join(prise, 'livrable'));
  fs.writeFileSync(path.join(prise, 'livrable', 'video.mp4'), Buffer.alloc(64 * 1024 * 1024, 2));
  // Prise cassée : config.json sans transcript, l'analyse échoue sur un fichier absent.
  fs.mkdirSync(path.join(root, 'prise-casse', 'projet'), { recursive: true });
  fs.writeFileSync(path.join(root, 'prise-casse', 'config.json'), JSON.stringify({ titre: 'Cassée' }));
  port = await portLibre();
  srv = spawn(process.execPath, [path.join(here, 'serveur.mjs')], { env: { ...process.env, ROOT: root, PORT: String(port), HOST: '127.0.0.1' } });
  srv.stdout.on('data', (d) => { journal += d; });
  srv.stderr.on('data', (d) => { journal += d; });
  for (let i = 0; i < 50 && !journal.includes('relecture'); i++) await new Promise((r) => setTimeout(r, 100));
});

after(() => { srv.kill(); fs.rmSync(root, { recursive: true, force: true }); });

const rush = (range) => fetch(`http://127.0.0.1:${port}/media/prise/prise-test/rush`, { headers: range ? { Range: range } : {} });

test('plage hors fichier : 416 avec la taille', async () => {
  const r = await rush('bytes=9999999999-');
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('content-range'), `bytes */${TAILLE}`);
  await r.arrayBuffer();
});

test('début supérieur à la fin : 416 avec la taille', async () => {
  const r = await rush('bytes=5000-100');
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('content-range'), `bytes */${TAILLE}`);
  await r.arrayBuffer();
});

test('suffixe nul : 416', async () => {
  const r = await rush('bytes=-0');
  assert.equal(r.status, 416);
  await r.arrayBuffer();
});

test('plage valide après une plage invalide : le serveur répond', async () => {
  await (await rush('bytes=9999999999-')).arrayBuffer();
  const r = await rush('bytes=0-99');
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('content-range'), `bytes 0-99/${TAILLE}`);
  assert.equal((await r.arrayBuffer()).byteLength, 100);
});

test('plage de fin (suffixe) et sans plage', async () => {
  const r = await rush('bytes=-100');
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('content-range'), `bytes ${TAILLE - 100}-${TAILLE - 1}/${TAILLE}`);
  assert.equal((await r.arrayBuffer()).byteLength, 100);
  const t = await rush();
  assert.equal(t.status, 200);
  assert.equal((await t.arrayBuffer()).byteLength, TAILLE);
});

test('client qui coupe la lecture : flux du fichier fermé, serveur toujours là', async () => {
  // Serveur dans ce processus pour espionner le flux de lecture ouvert par sendFile.
  process.env.ROOT = root;
  const { traiter } = await import('./serveur.mjs');
  const flux = [];
  const origine = fs.createReadStream;
  fs.createReadStream = (...a) => { const f = origine(...a); flux.push(f); return f; };
  const local = http.createServer(traiter);
  await new Promise((ok) => local.listen(0, '127.0.0.1', ok));
  try {
    await new Promise((ok, ko) => {
      const req = http.get(`http://127.0.0.1:${local.address().port}/media/prise/prise-test/rendu`, (res) => {
        res.once('data', () => { req.destroy(); ok(); });
      });
      req.on('error', (e) => { if (!req.destroyed) ko(e); });
    });
    for (let i = 0; i < 30 && !flux[0]?.destroyed; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(flux.length, 1);
    assert.ok(flux[0].destroyed, 'le flux du fichier est resté ouvert');
    const r = await fetch(`http://127.0.0.1:${local.address().port}/media/prise/prise-test/rush`, { headers: { Range: 'bytes=0-9' } });
    assert.equal(r.status, 206);
    await r.arrayBuffer();
  } finally {
    fs.createReadStream = origine;
    local.closeAllConnections();
    await new Promise((ok) => local.close(ok));
  }
});

test('erreur 500 : pas de chemin dans la réponse, détail dans le journal', async () => {
  const r = await fetch(`http://127.0.0.1:${port}/api/prise/prise-casse`);
  assert.equal(r.status, 500);
  const corps = await r.text();
  assert.ok(!corps.includes('transcript.json'), corps);
  assert.ok(!corps.includes(root) && !corps.includes(root.replaceAll('\\', '\\\\')), corps);
  for (let i = 0; i < 20 && !journal.includes('transcript.json'); i++) await new Promise((ok) => setTimeout(ok, 50));
  assert.match(journal, /transcript\.json/);
});
