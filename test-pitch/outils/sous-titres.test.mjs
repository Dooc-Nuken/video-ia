// Tests de sous-titres.mjs : blocs et typographie française.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { former, typo, texte, garder, afficher, FINE } from './sous-titres.mjs';

// Mots espacés de 0,3 s, sans pause.
const mots = (...textes) => textes.map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.25, i }));
const blocs = (...textes) => former(mots(...textes)).map(texte);

test('« C’est », « vrai », « ? » : « C’est vrai ? » avec fine insécable, aucun bloc ne commence par « ? »', () => {
  const b = blocs('C’est', 'vrai', '?', 'Oui.');
  assert.ok(b.includes(`C’est vrai${FINE}?`), JSON.stringify(b));
  for (const x of b) assert.doesNotMatch(x, /^[?!:;.,]/);
});

test('guillemets droits : « super » avec fines insécables à l’intérieur', () => {
  assert.equal(typo('"super"'), `«${FINE}super${FINE}»`);
  assert.equal(typo('"super".'), `«${FINE}super${FINE}».`);
  assert.equal(typo('"vraiment?"'), `«${FINE}vraiment${FINE}?${FINE}»`);
  assert.deepEqual(blocs('"super"'), [`«${FINE}super${FINE}»`]);
});

test('apostrophe droite : l’outil, dans le texte du SRT comme dans captions.json', () => {
  const b = former(mots("l'outil", 'marche.'));
  assert.equal(texte(b[0]), 'l’outil marche.');
  assert.equal(b[0][0].text, 'l’outil'); // mot affiché un par un dans l'habillage
});

test('fine insécable avant ! : et ; en fin de mot seulement', () => {
  assert.equal(typo('Attention!'), `Attention${FINE}!`);
  assert.equal(typo('voici:'), `voici${FINE}:`);
  assert.equal(typo('bon ;'), `bon${FINE};`);
  assert.equal(typo('10:30'), '10:30');
  assert.equal(typo('https://exemple.fr'), 'https://exemple.fr');
  assert.equal(typo(typo('vrai?')), `vrai${FINE}?`); // deux passages : même résultat
});

test('fin de phrase à 2 mots de la limite : le bloc se termine sur elle', () => {
  assert.deepEqual(blocs('Voici', 'trois', 'mots', 'puis', 'fin.'), ['Voici trois mots puis fin.']);
});

test('fin de phrase trop loin ou bloc trop long : coupe habituelle à 3 mots', () => {
  assert.deepEqual(blocs('Voici', 'trois', 'mots', 'puis', 'encore', 'fin.'), ['Voici trois mots', 'puis encore fin.']);
  assert.equal(blocs('Anticonstitutionnel', 'extraordinairement', 'long', 'vraiment', 'fin.').length > 1, true);
});

test('« euh » coupé : absent de tous les blocs', () => {
  const w = mots('Alors', 'euh', 'on', 'commence.');
  const disp = afficher(garder(w, [[1, 1, 'hésitation']]), {}, (t) => t);
  const b = former(disp).map(texte);
  assert.ok(b.every((x) => !/euh/.test(x)), JSON.stringify(b));
  assert.equal(b.join(' '), 'Alors on commence.');
});

test('correction vide (fixes) : le mot disparaît, son temps va au mot d’avant', () => {
  const disp = afficher(garder(mots('Bon', 'ben', 'voilà.'), []), { 1: '' }, (t) => t);
  assert.deepEqual(disp.map((d) => d.text), ['Bon', 'voilà.']);
  assert.equal(disp[0].end, 0.3 + 0.25);
});
