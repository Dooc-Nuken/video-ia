// Tests du montage hors ligne : composition sans ressource réseau, HyperFrames installé et sans télémétrie.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { commande, ENV_HF } from './hyperframes.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));

// Prise minimale : rush de 3 s (image noire, sinus), 4 mots, aucune illustration.
function prise() {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-horsligne-')), 'prise-test');
  const proj = path.join(dir, 'projet');
  fs.mkdirSync(proj, { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=108x192:r=10:d=3', '-f', 'lavfi', '-i', 'sine=f=440:d=3',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(proj, 'rush.mp4')]);
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ titre: 'Test', rush: 'rush.mp4', cuts: [], fixes: {}, keywords: [], illus: [] }));
  const mots = ['Bonjour', 'à', 'tous', 'ici.'].map((text, i) => ({ text, start: 0.3 + i * 0.5, end: 0.7 + i * 0.5 }));
  fs.writeFileSync(path.join(proj, 'transcript.json'), JSON.stringify(mots));
  fs.writeFileSync(path.join(proj, 'grades.json'), JSON.stringify([{ label: 'moyen', grading: { adjust: {} } }]));
  return dir;
}

test('composition générée : aucun src ni href en http(s), GSAP copié dans le projet', () => {
  const dir = prise();
  const r = spawnSync(process.execPath, [path.join(ICI, 'build.mjs'), dir, '--no-ffmpeg', '--no-filmcraft'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const html = fs.readFileSync(path.join(dir, 'projet', 'index.html'), 'utf8');
  const liens = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1]);
  assert.ok(liens.includes('assets/gsap.min.js'), JSON.stringify(liens));
  assert.deepEqual(liens.filter((l) => /^(https?:)?\/\//i.test(l)), []);
  const copie = fs.readFileSync(path.join(dir, 'projet', 'assets', 'gsap.min.js'));
  assert.ok(copie.equals(fs.readFileSync(path.join(ICI, 'vendor', 'gsap.min.js'))));
});

test('commande HyperFrames : node + version installée, HYPERFRAMES_NO_TELEMETRY=1', () => {
  const c = commande(['render', 'C:/un dossier/projet'], { env: { PATH: 'x', HYPERFRAMES_NO_TELEMETRY: '0' }, bin: '/depot/node_modules/hyperframes/bin/hyperframes.mjs' });
  assert.equal(c.cmd, process.execPath);
  assert.deepEqual(c.args, ['/depot/node_modules/hyperframes/bin/hyperframes.mjs', 'render', 'C:/un dossier/projet']);
  assert.equal(c.env.HYPERFRAMES_NO_TELEMETRY, '1');
  assert.equal(c.env.PATH, 'x');
  assert.deepEqual(ENV_HF, { HYPERFRAMES_NO_TELEMETRY: '1' });
});

test('HyperFrames pas installé : message qui dit de lancer npm install', () => {
  assert.throws(() => commande(['render'], { bin: null }), /npm install/);
});

test('scripts de test-pitch/outils : HyperFrames lancé seulement via hyperframes.mjs, jamais par npx', () => {
  const scripts = fs.readdirSync(ICI, { recursive: true }).filter((f) => /\.mjs$/.test(f) && !/\.test\.mjs$/.test(f) && !/^vendor/.test(f));
  for (const f of scripts) {
    const code = fs.readFileSync(path.join(ICI, f), 'utf8');
    assert.doesNotMatch(code, /['"]npx['"]|['"]--yes['"]/, `${f} lance npx`);
    if (f !== 'hyperframes.mjs') assert.doesNotMatch(code, /(execFileSync|spawnSync|spawn|execSync)\(\s*['"]hyperframes/, `${f} lance hyperframes sans hyperframes.mjs`);
  }
});

test('package.json : version de HyperFrames fixée (sans ^ ni ~)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ICI, '..', '..', 'package.json'), 'utf8'));
  assert.match(pkg.dependencies.hyperframes, /^\d+\.\d+\.\d+$/);
});
