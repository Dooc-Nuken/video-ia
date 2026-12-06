// Mesure le style de montage d'une vidéo de référence (reel, short) avec ffmpeg, sans la regarder image par image.
// Idée reprise du skill /steal de Melvynx/video-agent-skills (MIT) : mesurer au lieu d'estimer à l'œil.
// Usage : node test-pitch/outils/mesure-style.mjs <video> <dossier-sortie> [seuil-coupe=12]
// Sortie : planche-NN.jpg (2 images/s, 24 par planche), spectre.png, coupes.txt, mesures.json, mesures.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [src, out, seuilArg] = process.argv.slice(2);
if (!src || !out) { console.log('usage : node mesure-style.mjs <video> <dossier-sortie> [seuil-coupe=12]'); process.exit(1); }
const SEUIL = +seuilArg || 12;
fs.mkdirSync(out, { recursive: true });
const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const o = (f) => path.join(out, f);
const r2 = (x) => Math.round(x * 100) / 100;

// 1. Format
const p = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', src], { encoding: 'utf8' }).stdout);
const v = p.streams.find((s) => s.codec_type === 'video') || {};
const rot = Math.abs(+(v.tags?.rotate || (v.side_data_list || []).find((s) => s.rotation != null)?.rotation || 0)) % 180 === 90;
const W = rot ? v.height : v.width, H = rot ? v.width : v.height;
const dur = +p.format.duration;
const [fn, fd] = (v.avg_frame_rate || '0/1').split('/').map(Number);
const portrait = H > W;

// 2. Planches contact : 2 images/s, 8x3 = 12 s par planche
const tw = portrait ? 270 : 480, th = portrait ? 480 : 270;
ff(['-v', 'error', '-y', '-i', src, '-vf', `fps=2,scale=${tw}:${th},tile=8x3:padding=4:color=black`, o('planche-%02d.jpg')]);
const planches = fs.readdirSync(out).filter((f) => /^planche-\d+\.jpg$/.test(f)).length;

// 3. Coupes : score de scène image par image (0 à 1). Un face caméra qui garde le visage d'un plan à l'autre
// donne des scores faibles (0,04 à 0,15) : seuil bas, pics fusionnés à moins de 0,3 s. Les animations
// d'habillage font aussi des pics : ces chiffres guident, les planches tranchent.
spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', path.resolve(src), '-vf',
  "select='gte(scene,0)',metadata=mode=print:key=lavfi.scene_score:file=scores.txt", '-an', '-f', 'null', '-'], { cwd: out });
const sTxt = fs.readFileSync(o('scores.txt'), 'utf8');
const temps = [...sTxt.matchAll(/pts_time:([\d.]+)/g)].map((x) => +x[1]);
const scores = [...sTxt.matchAll(/scene_score=([\d.]+)/g)].map((x) => +x[1]);
fs.unlinkSync(o('scores.txt'));
const S = SEUIL / 100 / 3;   // seuil 12 → 0,04
const coupes = [];
temps.forEach((t, i) => { if (scores[i] >= S && t > 0.1 && !(coupes.length && t - coupes.at(-1) < 0.3)) coupes.push(t); });
const nettes = temps.filter((t, i) => scores[i] >= 0.3).length;
fs.writeFileSync(o('coupes.txt'), coupes.map((t) => t.toFixed(2)).join('\n') + '\n');
const bornes = [0, ...coupes, dur];
const plans = bornes.slice(1).map((t, i) => t - bornes[i]).sort((a, b) => a - b);
const med = plans[Math.floor(plans.length / 2)];

// 4. Son : spectrogramme (3000 px de large : x = 3000 × t / durée), volume, silences
ff(['-v', 'error', '-y', '-i', src, '-lavfi', 'showspectrumpic=s=3000x500:legend=0:scale=log:stop=11000', o('spectre.png')]);
const ln = ff(['-i', src, '-af', 'loudnorm=print_format=json', '-vn', '-f', 'null', '-']).stderr;
const lj = JSON.parse(ln.slice(ln.lastIndexOf('{'), ln.lastIndexOf('}') + 1) || '{}');
const sd = ff(['-i', src, '-af', 'silencedetect=noise=-35dB:d=0.25', '-vn', '-f', 'null', '-']).stderr;
const silences = [...sd.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => +m[1]);

const m = {
  source: path.resolve(src), mesure_le: new Date().toISOString().slice(0, 10),
  duree_s: r2(dur), largeur: W, hauteur: H, ips: fd ? r2(fn / fd) : null,
  coupes: coupes.length, seuil_coupe: SEUIL, coupes_plein_cadre: nettes,
  plan_moyen_s: r2(dur / (coupes.length + 1)), plan_median_s: r2(med), plan_min_s: r2(plans[0]), plan_max_s: r2(plans.at(-1)),
  coupes_par_10s: r2(coupes.length / dur * 10),
  volume_lufs: lj.input_i ? +lj.input_i : null, crete_dbtp: lj.input_tp ? +lj.input_tp : null, plage_lra: lj.input_lra ? +lj.input_lra : null,
  silences_025s: silences.length, silence_total_s: r2(silences.reduce((a, b) => a + b, 0)), silence_max_s: r2(Math.max(0, ...silences)),
  planches,
};
fs.writeFileSync(o('mesures.json'), JSON.stringify(m, null, 1));

const md = `# Mesures : ${path.basename(src)}

Mesuré le ${m.mesure_le} (ffmpeg, \`mesure-style.mjs\`).

- Format : ${W}×${H}, ${m.ips} i/s, ${m.duree_s} s
- Changements d'image : ${m.coupes} (score de scène ≥ ${r2(S)}), soit ${m.coupes_par_10s} par 10 s, dont ${nettes} changements de tout le cadre (≥ 0,3). Coupes et animations d'habillage mêlées : vérifier sur les planches.
- Plan : moyen ${m.plan_moyen_s} s, médian ${m.plan_median_s} s, de ${m.plan_min_s} à ${m.plan_max_s} s
- Volume : ${m.volume_lufs} LUFS intégré, crête ${m.crete_dbtp} dBTP, plage ${m.plage_lra} LU
- Silences de plus de 0,25 s sous −35 dB : ${m.silences_025s} (total ${m.silence_total_s} s, le plus long ${m.silence_max_s} s). Peu de silences = montage serré ; musique continue = aucun silence détecté.

Planches : \`planche-NN.jpg\`, 2 images/s, la case i (depuis 0) de la planche N montre la seconde 12 × (N − 1) + i / 2.
Spectre : \`spectre.png\`, 3000 px pour ${m.duree_s} s, une coupe à t secondes est à x = ${r2(3000 / dur)} × t. Trait fin vertical en haut = clic ; large en bas = boum ; traînée qui monte = whoosh ; trou dans la bande de musique = la musique se coupe.
`;
fs.writeFileSync(o('mesures.md'), md);
console.log(md);
