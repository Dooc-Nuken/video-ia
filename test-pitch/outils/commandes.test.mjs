// Tests des chemins passés aux commandes externes. Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { npx, ligneConcat, urlFichier, valeurFiltre } from './commandes.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-chemins-'));

test('npx : un chemin avec espace et & reste un seul argument, sans shell', () => {
  // Paquet local qui affiche ses arguments
  const d = tmp();
  fs.mkdirSync(path.join(d, 'pkg'));
  fs.writeFileSync(path.join(d, 'pkg', 'package.json'), JSON.stringify({ name: 'echo-args', version: '1.0.0', bin: { 'echo-args': 'e.js' } }));
  fs.writeFileSync(path.join(d, 'pkg', 'e.js'), '#!/usr/bin/env node\nconsole.log(JSON.stringify(process.argv.slice(2)));\n');
  const temoin = path.join(d, 'pwned');
  const chemin = path.join(d, `mon projet & echo x> "${temoin}"`.replace(/"/g, ''));
  const out = npx(['--yes', '--package', path.join(d, 'pkg'), '--', 'echo-args', chemin, '50%'], { encoding: 'utf8', cwd: d });
  assert.deepEqual(JSON.parse(out.trim().split('\n').at(-1)), [chemin, '50%']);
  assert.ok(!fs.existsSync(temoin), 'le & a été exécuté par un shell');
});

test('liste de concaténation : apostrophe échappée, ffmpeg trouve le fichier', () => {
  const d = path.join(tmp(), "D'Artagnan à l'écran");
  fs.mkdirSync(d);
  const plan = path.join(d, "plan'000.mkv");
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=s=64x64:d=0.5', '-c:v', 'libx264', '-preset', 'ultrafast', plan]);
  const liste = path.join(d, 'liste.txt');
  fs.writeFileSync(liste, ligneConcat(plan));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', liste, '-f', 'null', '-'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('URL de la timeline : espace, #, % et accents encodés, chemin d\'origine retrouvé', () => {
  const f = path.resolve(os.tmpdir(), 'Prise #2 à 100% été', 'rush é.mp4');
  const url = urlFichier(f);
  assert.match(url, /^file:\/\/localhost\//);
  assert.doesNotMatch(url.slice('file://localhost'.length), /[ #é]|%(?![0-9A-F]{2})/);
  const retour = decodeURIComponent(new URL(url).pathname);
  assert.equal(path.normalize(process.platform === 'win32' ? retour.slice(1) : retour), f);
});

test('filtre ass : chemin Windows avec lecteur, antislashs, espaces gardé en entier', () => {
  const d = path.join(tmp(), "sous titres, [v1]; D'Art");
  fs.mkdirSync(d);
  const ass = path.join(d, 's.ass');
  fs.writeFileSync(ass, '[Script Info]\nScriptType: v4.00+\nPlayResX: 64\nPlayResY: 64\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,20,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,1,0,2,10,10,10,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:00.00,0:00:00.50,Default,,0,0,0,,Bonjour\n');
  if (process.platform === 'win32') assert.match(ass, /^[A-Z]:\\/);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=0.5', '-vf', `ass=${valeurFiltre(ass)}`, '-f', 'null', '-'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
