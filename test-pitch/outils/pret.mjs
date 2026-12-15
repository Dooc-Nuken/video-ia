// Contrôle « prêt à poster » du livrable : format, codecs, durée, volume, cover et légende.
// Usage : node outils/pret.mjs <dossier-prise>
// Sortie : une ligne par écart, code 1 ; sinon « Prêt à poster », code 0. publier.mjs le lance avant toute copie.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REGLES = { largeur: 1080, hauteur: 1920, dureeMax: 180, lufsMin: -14, lufsMax: -12, creteMax: -1 };

const sonde = (f) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
};
// Volume intégré (LUFS) et crête vraie (dBTP), comme controle.mjs.
const volume = (f) => {
  const eb = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr || '';
  const s = eb.slice(eb.lastIndexOf('Summary:'));
  const I = s.match(/I:\s+(-?[\d.]+|-inf) LUFS/)?.[1], TP = s.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/)?.[1];
  return { lufs: I === undefined ? null : +I.replace('-inf', '-Infinity'), crete: TP === undefined ? null : +TP.replace('-inf', '-Infinity') };
};

// Mesure le livrable. Chaque champ manquant vaut null ; aucune exception.
export function mesurer(liv) {
  const m = { video: null, cover: null, legende: null };
  const video = path.join(liv, 'video.mp4');
  if (fs.existsSync(video)) {
    const p = sonde(video);
    const v = p?.streams?.find((s) => s.codec_type === 'video'), a = p?.streams?.find((s) => s.codec_type === 'audio');
    m.video = p && v ? { largeur: v.width, hauteur: v.height, codecVideo: v.codec_name, codecAudio: a?.codec_name ?? null, duree: +p.format?.duration, ...(a ? volume(video) : { lufs: null, crete: null }) } : { illisible: true };
  }
  const cover = path.join(liv, 'cover.png');
  if (fs.existsSync(cover)) {
    const v = sonde(cover)?.streams?.[0];
    m.cover = v ? { largeur: v.width, hauteur: v.height } : { illisible: true };
  }
  const legende = path.join(liv, 'legende.txt');
  if (fs.existsSync(legende)) m.legende = fs.readFileSync(legende, 'utf8');
  return m;
}

const minutes = (d) => { const s = Math.round(d); return s % 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s / 60} min`; };
const un = (x) => (Math.round(x * 10) / 10).toFixed(1);

// Écarts aux règles, en clair. Liste vide = prêt à poster.
export function ecarts(m, R = REGLES) {
  const e = [];
  const v = m.video;
  if (!v) e.push('video.mp4 manquant');
  else if (v.illisible) e.push('video.mp4 illisible (ffprobe)');
  else {
    if (v.largeur !== R.largeur || v.hauteur !== R.hauteur) e.push(`Format : ${v.largeur} × ${v.hauteur}, attendu ${R.largeur} × ${R.hauteur} (9:16)`);
    if (v.codecVideo !== 'h264') e.push(`Codec vidéo : ${v.codecVideo}, attendu H.264`);
    if (!v.codecAudio) e.push('Pas de piste audio');
    else if (v.codecAudio !== 'aac') e.push(`Codec audio : ${v.codecAudio}, attendu AAC`);
    if (Math.round(v.duree * 10) / 10 > R.dureeMax) e.push(`Durée : ${minutes(v.duree)}, au-delà de ${minutes(R.dureeMax)}`);
    if (v.codecAudio) {
      if (!Number.isFinite(v.lufs)) e.push('Volume : non mesurable (son muet ?)');
      else if (+un(v.lufs) < R.lufsMin || +un(v.lufs) > R.lufsMax) e.push(`Volume : ${un(v.lufs)} LUFS, attendu entre ${R.lufsMin} et ${R.lufsMax} LUFS`);
      if (Number.isFinite(v.crete) && +un(v.crete) > R.creteMax) e.push(`Crête : ${un(v.crete)} dBTP, au-delà de ${R.creteMax} dBTP`);
    }
  }
  if (!m.cover) e.push('cover.png manquant');
  else if (m.cover.illisible) e.push('cover.png illisible');
  else if (m.cover.largeur !== R.largeur || m.cover.hauteur !== R.hauteur) e.push(`cover.png : ${m.cover.largeur} × ${m.cover.hauteur}, attendu ${R.largeur} × ${R.hauteur}`);
  if (m.legende === null) e.push('legende.txt manquant');
  else if (!m.legende.trim()) e.push('legende.txt vide');
  return e;
}

// Contrôle d'une prise : écarts de <prise>/livrable/.
export const controler = (dirPrise) => ecarts(mesurer(path.join(dirPrise, 'livrable')));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const e = controler(path.resolve(process.argv[2] || '.'));
  if (e.length) { for (const l of e) console.log(l); process.exit(1); }
  console.log('Prêt à poster');
}
