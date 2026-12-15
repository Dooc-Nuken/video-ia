// Tests de build.mjs sur une prise factice (rush de 4 s fait par ffmpeg). Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
