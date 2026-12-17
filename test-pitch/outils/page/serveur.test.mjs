// node --test test-pitch/outils/page/serveur.test.mjs
// Ticket #1 : un en-tête Range invalide ne doit plus faire tomber la page de relecture.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'relecture-'));
fs.mkdirSync(path.join(racine, 'prise-x', 'projet'), { recursive: true });
fs.writeFileSync(path.join(racine, 'prise-x', 'config.json'), JSON.stringify({ rush: 'r.mp4', cuts: [] }));
fs.writeFileSync(path.join(racine, 'prise-x', 'projet', 'transcript.json'), '[]');
fs.writeFileSync(path.join(racine, 'prise-x', 'projet', 'r.mp4'), Buffer.alloc(1000, 7));
process.env.ROOT = racine;
const { plage, serveur } = await import('./serveur.mjs');

let base;
before(() => new Promise((ok) => serveur.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${serveur.address().port}`; ok(); })));
after(() => { serveur.close(); fs.rmSync(racine, { recursive: true, force: true }); });
const rush = (range) => fetch(`${base}/media/prise/prise-x/rush`, { headers: range ? { Range: range } : {} });

test('plage : formes valides', () => {
  assert.equal(plage(undefined, 1000), null);
  assert.deepEqual(plage('bytes=0-99', 1000), { s: 0, e: 99 });
  assert.deepEqual(plage('bytes=900-', 1000), { s: 900, e: 999 });
  assert.deepEqual(plage('bytes=-100', 1000), { s: 900, e: 999 });
  assert.deepEqual(plage('bytes=-5000', 1000), { s: 0, e: 999 });
  assert.deepEqual(plage('bytes=990-5000', 1000), { s: 990, e: 999 });
});

test('plage : formes impossibles', () => {
  for (const r of ['bytes=9999999999-', 'bytes=5000-100', 'bytes=1000-', 'bytes=-0', 'bytes=-', 'bytes=0-1,5-9', 'octets=0-1', 'bytes=99999999999999999999-'])
    assert.equal(plage(r, 1000), false, r);
  assert.equal(plage('bytes=0-', 0), false);
});

test('Range invalide : 416, et le serveur répond encore', async () => {
  for (const r of ['bytes=9999999999-', 'bytes=5000-100', 'bytes=-']) {
    const rep = await rush(r);
    assert.equal(rep.status, 416, r);
    assert.equal(rep.headers.get('content-range'), 'bytes */1000');
  }
  const rep = await rush('bytes=0-99');
  assert.equal(rep.status, 206);
  assert.equal((await rep.arrayBuffer()).byteLength, 100);
  assert.equal((await rush()).status, 200);
});

test('erreur 500 sans chemin de fichier', async () => {
  fs.mkdirSync(path.join(racine, 'prise-y'));
  fs.writeFileSync(path.join(racine, 'prise-y', 'config.json'), '{ cassé');
  const rep = await fetch(`${base}/media/prise/prise-y/rush`);
  assert.equal(rep.status, 500);
  assert.deepEqual(await rep.json(), { erreur: 'erreur interne' });
});
