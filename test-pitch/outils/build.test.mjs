// Tests de build.mjs sur une prise factice (rush de 4 s fait par ffmpeg). Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import { creerPrise, lancer, lire } from './aide-tests.mjs';

const build = (dir, ...args) => {
  const options = typeof args.at(-1) === 'object' ? args.pop() : {};
  return lancer('build.mjs', [dir, '--no-ffmpeg', '--no-filmcraft', ...args], options);
};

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

test('silences.json d\'un autre rush : recalculé pour le rush courant', () => {
  // Faux silence au milieu du mot 1 : s'il était repris, le mot serait raccourci. Le rush factice n'a aucun silence.
  const dir = creerPrise({}, { silences: [[0.7, 0.9]] });
  fs.writeFileSync(path.join(dir, 'projet', 'silences.rush.json'), JSON.stringify({ nom: 'rush.mp4', taille: 1, mtimeMs: 0 }));
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(lire(dir, 'projet', 'silences.json')), []);
  // Relancé sur le même rush : cache gardé (un silence ajouté à la main reste)
  fs.writeFileSync(path.join(dir, 'projet', 'silences.json'), JSON.stringify([[3.9, 4]]));
  assert.equal(build(dir).status, 0);
  assert.deepEqual(JSON.parse(lire(dir, 'projet', 'silences.json')), [[3.9, 4]]);
});

test('silences.json sans empreinte du rush (ancien cache) : recalculé', () => {
  const dir = creerPrise({}, { silences: [[0.7, 0.9]] });
  assert.equal(build(dir).status, 0);
  assert.deepEqual(JSON.parse(lire(dir, 'projet', 'silences.json')), []);
});

test('ffmpeg absent : arrêt avec un message clair', () => {
  const dir = creerPrise();
  const r = build(dir, { env: { ...process.env, PATH: path.dirname(process.execPath), Path: path.dirname(process.execPath) } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ffmpeg est requis/);
});

// Banque factice : clips d'une seconde, mêmes noms avec des extensions différentes.
function banqueFactice(...noms) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-banque-'));
  for (const n of noms) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=320x240:r=30:d=1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path.join(d, n)]);
  return d;
}
const videoValide = (f) => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }); return r.status === 0 && parseFloat(r.stdout) > 0; };
const sources = (dir) => [...lire(dir, 'projet', 'index.html').matchAll(/<video class="clip ph"[^>]* src="([^"]+)"/g)].map((m) => m[1]);

test('clips a.mov et a.mp4 : deux proxies distincts', () => {
  const banque = banqueFactice('a.mov', 'a.mp4');
  const dir = creerPrise({ banque, illus: [{ from: 0, to: 1, kind: 'clip', clip: 'a.mov' }, { from: 4, to: 5, kind: 'clip', clip: 'a.mp4' }] });
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  const src = sources(dir);
  assert.equal(src.length, 2);
  assert.notEqual(src[0], src[1]);
  for (const s of src) { assert.match(s, /^assets\/clips\//); assert.ok(videoValide(path.join(dir, 'projet', s)), s); }
});

test('proxy interrompu (illisible) : régénéré', () => {
  const banque = banqueFactice('b.mov');
  const dir = creerPrise({ banque, illus: [{ from: 0, to: 1, kind: 'clip', clip: 'b.mov' }] });
  assert.equal(build(dir).status, 0);
  const proxy = path.join(dir, 'projet', sources(dir)[0]);
  fs.writeFileSync(proxy, Buffer.alloc(1000, 7)); // proxy coupé en cours d'encodage
  const r = build(dir);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(videoValide(proxy));
});

test('chemin avec apostrophe, espace, #, % et accents : montage complet et timeline juste', () => {
  const dir = creerPrise({}, { dossier: "D'Artagnan #2 à 100% été" });
  const r = lancer('build.mjs', [dir, '--no-filmcraft']); // avec ffmpeg : plans, liste de concaténation, montage.mp4
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.statSync(path.join(dir, 'projet', 'montage.mp4')).size > 0);
  const url = lire(dir, 'livrable', 'timeline.xml').match(/<pathurl>(.*?)<\/pathurl>/)[1];
  const retour = decodeURIComponent(new URL(url).pathname);
  assert.equal(path.normalize(process.platform === 'win32' ? retour.slice(1) : retour), path.join(dir, 'projet', 'rush.mp4'));
});
