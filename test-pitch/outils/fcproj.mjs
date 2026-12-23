// Projet FilmCraft d'une prise (projet/montage.fcproj), pour les dernières retouches à la main.
// Appelé par build.mjs ; construit le projet avec filmcraft-cli (sans fenêtre), en trois passes :
// A. séquence + médias importés, B. plans posés, C. effets (cadrage, étalonnage, voix, sous-titres).
//
// Pistes : V1 rush coupé (cadrage + zoom lent par plan), V2 calque d'effets « Étalonnage » (tout le rush),
// V3 clips de la banque, V4 habillage (photos, cartes : rendu HyperFrames transparent), C1 sous-titres
// (texte éditable, sans l'animation mot à mot), A1 voix (passe-haut, égaliseur, de-esser en effets de piste).
// Le projet vit dans projet/ : chemins relatifs, il s'ouvre aussi depuis la copie du NAS.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from './config.mjs';

const TPS = 254016000000; // ticks FilmCraft par seconde
const FPS = 30;
const tk = (sec) => Math.round(sec * TPS);
const frame = (sec) => Math.round(sec * FPS);
const fk = (f) => f * (TPS / FPS); // image → ticks (exact)

// Exécutable : filmcraftCli de config.local.json, sinon FILMCRAFT_CLI, sinon l'installation par défaut d'ArtCraft (config.mjs).
export const CLI = config.filmcraftCli;

// Lance une passe : renvoie le résultat de chaque ligne, s'arrête à la première erreur.
function run(args, lines, tmp, label) {
  const f = path.join(tmp, `${label}.jsonl`);
  fs.writeFileSync(f, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const r = spawnSync(CLI, [...args, '--compact', 'run', f], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = r.stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const bad = out.find((o) => o.ok === false);
  if (r.status !== 0 || bad) throw new Error(`filmcraft-cli (${label}) : ${bad ? JSON.stringify(bad) : r.stderr || r.status}`);
  return out.map((o) => o.result);
}
const inspect = (fcproj, what) => JSON.parse(spawnSync(CLI, ['--project', fcproj, '--compact', 'inspect', what], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout);

// Étalonnage HyperFrames (grades.json) → paramètres du Color Grading FilmCraft (même échelle que Premiere).
function lumetri(grading) {
  const k = grading.intensity ?? 1, a = grading.adjust || {}, w = grading.wheels || {};
  const p = {};
  if (a.exposure) p.exposure = a.exposure * k;
  for (const n of ['contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temperature', 'tint', 'vibrance']) if (a[n]) p[n] = a[n] * 100 * k;
  if (a.saturation) p.saturation = 100 * (1 + a.saturation * k);
  const wheel = (x) => [x.amount * k * Math.cos((x.hue * Math.PI) / 180), x.amount * k * Math.sin((x.hue * Math.PI) / 180)];
  for (const n of ['shadows', 'midtones', 'highlights']) if (w[n]?.amount) { p[`wheel_${n}`] = wheel(w[n]); if (w[n].level) p[`wheel_${n}_l`] = w[n].level * 100 * k; }
  if (grading.details?.vignette) p.vignette_amount = -grading.details.vignette * 3 * k;
  return p;
}

// Cadrage d'un plan (build.mjs : #cam scale k autour de l'origine o, #cadre décalé de dx et zoomé de s autour du centre)
// → Motion FilmCraft : échelle K = k·s, position du centre P = o + k·(centre + dx − o).
function motion(k, cadre, origin = '50% 50%') {
  const [ox, oy] = origin.split(/\s+/).map((v, i) => (parseFloat(v) / 100) * (i ? 1920 : 1080));
  const dx = cadre?.dx ?? 0, s = cadre?.s ?? 1;
  return { scale: +(k * s * 100).toFixed(3), position: [+(ox + k * (540 + dx - ox)).toFixed(2), +(oy + k * (960 - oy)).toFixed(2)] };
}

// Réglage d'un effet ; avec `time` : image clé.
const regler = (C, clip, effect, param, value, time) => C.push({ id: 'effects.setParam', params: { clip, effect, param, value, ...(time !== undefined ? { keyframe: true, time } : {}) } });

// Passe B : pose le rush coupé (V1), le calque d'étalonnage (V2), les clips de la banque (V3) et l'habillage (V4).
function poserPlans({ proj, segs, total, clips, habillage }, { rush, item, adj, bounds }) {
  const B = [];
  segs.forEach((s, n) => B.push({ id: 'timeline.place', params: { item: item(rush), track: 'V1', audioTrack: 'A1', time: fk(bounds[n]), sourceIn: tk(s.srcStart), duration: fk(bounds[n + 1] - bounds[n]) } }));
  B.push({ id: 'timeline.place', params: { item: adj.item, track: 'V2', time: 0, duration: fk(frame(total)), audio: false } });
  for (const c of clips) {
    const f0 = frame(c.t0), f1 = frame(c.t1);
    // clip trop court : posé sur sa durée source puis ralenti (même règle que illus.mjs)
    B.push({ id: 'timeline.place', params: { item: item(path.join(proj, c.src)), track: 'V3', time: fk(f0), sourceIn: tk(c.start), duration: fk(Math.round((f1 - f0) * c.rate)), audio: false } });
  }
  if (habillage) B.push({ id: 'timeline.place', params: { item: item(habillage), track: 'V4', time: 0, duration: fk(frame(total)), audio: false } });
  return B;
}

function cadrer(C, { segs, cfg, cadre }, rushClips, bounds) {
  // Cadrage : alternance large/serré, recentrage ; plan de plus de 4 s : zoom lent de 4 % (comme le composition HyperFrames)
  segs.forEach((s, n) => {
    const clip = rushClips[n];
    const a = motion(s.scale, cadre, cfg.origin);
    if (s.dur > 4) {
      const b = motion(s.scale * 1.04, cadre, cfg.origin);
      const t0 = fk(bounds[n]), t1 = fk(bounds[n + 1]);
      regler(C, clip, 'motion', 'scale', a.scale, t0); regler(C, clip, 'motion', 'position', a.position, t0);
      regler(C, clip, 'motion', 'scale', b.scale, t1); regler(C, clip, 'motion', 'position', b.position, t1);
    } else { regler(C, clip, 'motion', 'scale', a.scale); regler(C, clip, 'motion', 'position', a.position); }
  });
}

function etalonner(C, grading, adjClip) {
  // Étalonnage : un seul calque d'effets au-dessus du rush (les clips de la banque, au-dessus, n'en ont pas)
  C.push({ id: 'effects.apply', params: { clips: [adjClip], effect: 'lumetri' } });
  for (const [param, value] of Object.entries(lumetri(grading))) regler(C, adjClip, 'lumetri', param, value);
}

function animerBanque(C, clips, bankClips) {
  // Clips de la banque : ralenti si besoin, zoom lent de 6 %
  clips.forEach((c, k) => {
    const clip = bankClips[k];
    if (c.rate < 1) C.push({ id: 'clip.speedDuration', params: { clips: [clip], speed: +(c.rate * 100).toFixed(2), ripple: false } });
    regler(C, clip, 'motion', 'scale', 100, fk(frame(c.t0))); regler(C, clip, 'motion', 'scale', 106, fk(frame(c.t1)));
  });
}

// Police de la charte (Montserrat Black) si elle est installée sur le PC, sinon Inter Bold (fournie avec FilmCraft)
function police() {
  const fonts = JSON.parse(spawnSync(CLI, ['--compact', 'exec', 'fonts.list'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout || '[]');
  const mont = (Array.isArray(fonts) ? fonts : []).find((f) => f.family === 'Montserrat');
  return mont ? { font: 'Montserrat', fontStyle: mont.styles.includes('Black') ? 'Black' : 'Bold' } : { font: 'Inter', fontStyle: 'Bold' };
}

function sousTitrer(C, groups) {
  // Sous-titres : un bloc = une légende, en majuscules comme la charte ; style = celui de index.html à l'échelle 1080 lignes
  C.push({ id: 'captions.newTrack', params: { format: 'Subtitle', name: 'Sous-titres', language: 'fr' } });
  // bornes en images entières, chaque légende finit au plus tard où la suivante commence (FilmCraft refuse le chevauchement)
  const cf = groups.map((g) => frame(g.start));
  groups.forEach((g, n) => {
    const f1 = Math.min(frame(g.end), cf[n + 1] ?? Infinity);
    if (f1 > cf[n]) C.push({ id: 'captions.add', params: { track: 'C1', text: g.map((w) => w.text).join(' ').toUpperCase(), time: fk(cf[n]), durationSeconds: (f1 - cf[n]) / FPS } });
  });
  const px = (v) => +((v * 1080) / 1920).toFixed(1);
  C.push({ id: 'captions.setStyle', params: { track: 'C1', ...police(), size: px(78), color: '#ffffff', background: false, outline: px(7), outlineColor: '#0b0b0b', align: 'center', anchor: 'bottom', margin: +(400 / 1920).toFixed(3) } });
}

function traiterVoix(C) {
  // Voix (mêmes réglages que la chaîne ffmpeg de build.mjs) : effets de piste sur A1, modifiables dans le mixeur
  C.push({ id: 'mixer.addInsert', params: { strip: 'A1', effect: 'highpass', slot: 0 } });
  C.push({ id: 'mixer.setInsert', params: { strip: 'A1', slot: 0, params: { cutoff: 120 } } });
  C.push({ id: 'mixer.addInsert', params: { strip: 'A1', effect: 'parametric_eq', slot: 1 } });
  C.push({ id: 'mixer.setInsert', params: { strip: 'A1', slot: 1, params: { low_freq: 200, low_gain: -4, b1_freq: 320, b1_gain: -2.5, b1_q: 1, b4_freq: 3000, b4_gain: 4, b4_q: 0.8, high_freq: 7000, high_gain: 1.5 } } });
  C.push({ id: 'mixer.addInsert', params: { strip: 'A1', effect: 'deesser', slot: 2 } });
  C.push({ id: 'mixer.addInsert', params: { strip: 'A1', effect: 'dynamics_rack', slot: 3 } });
  C.push({ id: 'mixer.setInsert', params: { strip: 'A1', slot: 3, params: { comp_threshold: -24, comp_ratio: 3, comp_attack: 5, comp_release: 80, comp_makeup: 4 } } });
}
// ---------- Retouches à la main ----------
// projet/montage.fcproj.genere.json garde la taille et la date du projet tel que build.mjs l'a écrit.
// Projet différent de ce témoin = retouché dans FilmCraft. Sans témoin (prise antérieure) : retouché
// s'il est plus récent que le segments.json d'avant ce build.
const temoin = (proj) => path.join(proj, 'montage.fcproj.genere.json');
const signature = (f) => { const st = fs.statSync(f); return JSON.stringify({ taille: st.size, mtimeMs: Math.round(st.mtimeMs) }); };
export const noterGeneration = (proj) => fs.writeFileSync(temoin(proj), signature(path.join(proj, 'montage.fcproj')));

// Avant de recréer montage.fcproj : s'il a été retouché, le renommer en montage.<date UTC>.fcproj.bak.
// segAvantMs : date de segments.json avant ce build (null s'il n'existait pas). Renvoie le chemin de la copie, ou null.
export function sauverRetouches(proj, segAvantMs, { ecraser = false, maintenant = new Date() } = {}) {
  const fcproj = path.join(proj, 'montage.fcproj');
  if (ecraser || !fs.existsSync(fcproj)) return null;
  let retouche;
  try { retouche = fs.readFileSync(temoin(proj), 'utf8') !== signature(fcproj); }
  catch { retouche = segAvantMs == null || fs.statSync(fcproj).mtimeMs > segAvantMs; }
  if (!retouche) return null;
  const date = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); // YYYYMMDDTHHmmssZ
  const bak = path.join(proj, `montage.${date}.fcproj.bak`);
  fs.renameSync(fcproj, bak);
  return bak;
}

/**
 * @param o.proj dossier projet/ de la prise   @param o.segs plans (srcStart, dur, outStart, scale)
 * @param o.total durée du montage (s)          @param o.groups blocs de sous-titres (start, end, mots)
 * @param o.clips clips de la banque [{src, t0, t1, start, rate}]   @param o.habillage chemin du .mov transparent ou null
 */
export function build(o) {
  const { proj, cfg, segs, total, groups, clips, habillage, grading } = o;
  const fcproj = path.join(proj, 'montage.fcproj');
  const tmp = path.join(proj, '.filmcraft');
  fs.mkdirSync(tmp, { recursive: true });
  for (const f of [fcproj, path.join(proj, '.montage.fcproj.lock')]) if (fs.existsSync(f)) fs.rmSync(f);
  const rush = path.join(proj, cfg.rush);
  const clipFiles = [...new Set(clips.map((c) => path.join(proj, c.src)))];

  // ---------- A. séquence, calque d'étalonnage, médias ----------
  run(['--save-as', fcproj], [
    { id: 'file.newSequence', params: { name: cfg.titre, width: 1080, height: 1920, fps: FPS, sampleRate: 48000, video: 4, audio: 1 } },
    { id: 'file.newAdjustmentLayer', params: { seconds: total } },
    { id: 'file.import', params: { paths: [rush, ...clipFiles, ...(habillage ? [habillage] : [])] } },
  ], tmp, 'a-medias');
  const items = inspect(fcproj, 'project').root.children;
  const item = (file) => {
    const it = items.find((x) => x.name === path.basename(file));
    if (!it) throw new Error(`FilmCraft : ${path.basename(file)} pas importé`);
    return it.item;
  };
  const adj = items.find((x) => /adjust/i.test(x.type) || /adjust|effets/i.test(x.name));
  if (!adj) throw new Error('FilmCraft : calque d\'effets introuvable');

  // ---------- B. plans ----------
  // Bornes en images entières, chaque plan finit où le suivant commence (pas de chevauchement).
  const bounds = segs.map((s) => frame(s.outStart)).concat(frame(total));
  const B = poserPlans(o, { rush, item, adj, bounds });
  const placed = run(['--project', fcproj, '--save'], B, tmp, 'b-plans').map((r) => r.clips);
  const rushClips = placed.slice(0, segs.length).map((ids) => ids[0]); // [vidéo, son] : la vidéo d'abord
  const adjClip = placed[segs.length][0];
  const bankClips = placed.slice(segs.length + 1, segs.length + 1 + clips.length).map((ids) => ids[0]);

  // ---------- C. effets ----------
  const C = [];
  cadrer(C, o, rushClips, bounds);
  etalonner(C, grading, adjClip);
  animerBanque(C, clips, bankClips);
  sousTitrer(C, groups);
  traiterVoix(C);
  run(['--project', fcproj, '--save'], C, tmp, 'c-effets');
  fs.rmSync(tmp, { recursive: true, force: true });
  noterGeneration(proj);
  return fcproj;
}
