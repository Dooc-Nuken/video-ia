// Tests des gabarits d'illustration. Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render } from './illus.mjs';

const carte = (champs) => render({ id: 'i1', kind: 'texte', t0: 1, t1: 3, at: () => 2, ...champs }).html;

test('carte texte : une balise script reste du texte', () => {
  for (const champ of ['kicker', 'big', 'mid']) {
    const html = carte({ big: 'Titre', [champ]: '<script>alert(1)</script>' });
    assert.ok(!/<script/i.test(html), `${champ} : ${html}`);
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), `${champ} : ${html}`);
  }
});

test('carte texte : esperluette échappée', () => {
  const html = carte({ kicker: 'A & B', big: 'A & B', mid: 'A & B' });
  assert.equal(html.match(/A &amp; B/g).length, 3);
  assert.ok(!html.includes('A & B'));
});

test('carte texte : le saut de ligne <br> des configs existantes est gardé', () => {
  assert.ok(carte({ big: 'Master<br>RNCP niveau 7' }).includes('<div class="big">Master<br>RNCP niveau 7</div>'));
  assert.ok(carte({ big: 'Master\nRNCP' }).includes('<div class="big">Master<br>RNCP</div>'));
});
