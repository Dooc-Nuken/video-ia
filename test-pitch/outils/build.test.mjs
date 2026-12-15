// Tests de build.mjs sur une prise factice (rush de 4 s fait par ffmpeg). Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { creerPrise, lancer, lire } from './aide-tests.mjs';

const build = (dir, ...args) => lancer('build.mjs', [dir, '--no-ffmpeg', '--no-filmcraft', ...args]);

test('habillage : les signes dollar des cartes restent tels quels', () => {
  const big = 'Prix $$ et $& et $1 et $` et $<';
  const dir = creerPrise({ illus: [{ from: 1, to: 3, kind: 'texte', big }] });
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  const attendu = big.replace('<', '&lt;'); // HTML échappé (#31) ou non : seul le « < » final change
  // Une seule carte, au texte intact (un « $& » mal remplacé recopie tout le bloc remplacé).
  const cartes = (html) => html.match(/<div class="big">[\s\S]*?<\/div>/g);
  const attendus = [`<div class="big">${attendu}</div>`, `<div class="big">${big}</div>`];
  for (const f of ['index.html', 'habillage.html']) {
    const c = cartes(lire(dir, 'projet', f));
    assert.equal(c.length, 1, `${f} : ${c}`);
    assert.ok(attendus.includes(c[0]), `${f} : ${c[0]}`);
  }
});

test('GSAP chargé depuis jsDelivr avec integrity et crossorigin', () => {
  const dir = creerPrise();
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  const balise = lire(dir, 'projet', 'index.html').match(/<script[^>]*cdn\.jsdelivr\.net\/npm\/gsap[^>]*>/)?.[0];
  assert.ok(balise, 'balise GSAP absente');
  assert.match(balise, /\bintegrity="sha(256|384|512)-[A-Za-z0-9+/=]+"/);
  assert.match(balise, /\bcrossorigin="anonymous"/);
});

test('config.json sans cuts, fixes, keywords ni origin : valeurs par défaut', () => {
  const dir = creerPrise({ cuts: undefined, fixes: undefined, keywords: undefined, origin: undefined });
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(lire(dir, 'projet', 'index.html'), /transform-origin: 50% 50%;/);
  assert.match(lire(dir, 'livrable', 'sous-titres.srt'), /mot0/);
});

test('tous les mots coupés : arrêt clair avant les livrables', () => {
  const dir = creerPrise({ cuts: [[0, 5, 'tout']] });
  const r = build(dir);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /aucun mot conservé/i);
  assert.doesNotMatch(r.stderr, /TypeError/);
  for (const f of [['livrable', 'sous-titres.srt'], ['livrable', 'timeline.xml'], ['projet', 'index.html'], ['projet', 'segments.json']]) assert.ok(!fs.existsSync(path.join(dir, ...f)), f.join('/'));
});
