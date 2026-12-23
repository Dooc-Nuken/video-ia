// Tests des fonctions de la page de relecture (index.html), extraites du script de la page.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
// Récupère les définitions d'une ligne « const nom=… » de la page et les renvoie comme fonctions.
export function extraire(...noms) {
  const src = noms.map((n) => {
    const m = html.match(new RegExp(`^const ${n}=.*$`, 'm'));
    assert.ok(m, `définition de ${n} introuvable dans index.html`);
    return m[0];
  }).join('\n');
  return new Function(`${src}\nreturn {${noms.join(',')}};`)();
}

test('liste des prises : nom de série échappé dans le texte et la valeur', () => {
  const { optionsPrises } = extraire('esc', 'optionsPrises');
  const out = optionsPrises([{ name: '"><img src=x onerror=alert(1)>~prise-1' }, { name: 'A & B~prise-2' }]);
  assert.ok(!out.includes('<img'), out);
  assert.equal(out.match(/<option/g).length, 2);
  assert.ok(out.includes('value="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;~prise-1"'), out);
  assert.ok(out.includes('>A &amp; B / prise-2</option>'), out);
});

test('durées proches d\'une minute : 1:00.0', () => {
  const { fmt } = extraire('fmt');
  assert.equal(fmt(59.96), '1:00.0');
  assert.equal(fmt(60), '1:00.0');
  assert.equal(fmt(59.94), '0:59.9');
  assert.equal(fmt(0), '0:00.0');
  assert.equal(fmt(61.3), '1:01.3');
  assert.equal(fmt(119.97), '2:00.0');
});
