// Montage d'une prise face caméra selon le skill montage-reel.
// Usage : node outils/build.mjs <dossier-prise> [--no-ffmpeg] [--no-filmcraft] [--ecraser-filmcraft]
// Un montage.fcproj retouché à la main est gardé en montage.<date UTC>.fcproj.bak avant d'être recréé (sauf --ecraser-filmcraft).
// Entrées : <prise>/config.json, <prise>/projet/transcript.json, <prise>/projet/<rush>.mp4
// Sorties : projet/montage.mp4 (coupes + voix traitée), projet/index.html (cadrages, étalonnage,
// sous-titres), projet/segments.json, livrable/sous-titres.srt, livrable/timeline.xml, livrable/coupes.md,
// projet/habillage.html + habillage.mov et projet/montage.fcproj (projet FilmCraft, voir fcproj.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import * as ILL from './illus.mjs';
import * as FC from './fcproj.mjs';

const dir = path.resolve(process.argv[2]);
const noFfmpeg = process.argv.includes('--no-ffmpeg');
const noFilmcraft = process.argv.includes('--no-filmcraft');
const ecraserFilmcraft = process.argv.includes('--ecraser-filmcraft');
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
// Champs facultatifs de config.json (aussi lus par fcproj.mjs)
cfg.cuts ??= [];
cfg.fixes ??= {};
cfg.keywords ??= [];
cfg.origin ??= '50% 50%';
const proj = path.join(dir, 'projet');
const liv = path.join(dir, 'livrable');
const words = JSON.parse(fs.readFileSync(path.join(proj, 'transcript.json'), 'utf8'));
const rush = path.join(proj, cfg.rush);
// ffmpeg et ffprobe doivent être dans le PATH : message clair s'ils manquent
const requis = (r, nom) => {
  if (r.error?.code === 'ENOENT') { console.error(`${nom} introuvable : ffmpeg est requis (ffmpeg et ffprobe dans le PATH).`); process.exit(1); }
  if (r.error) throw r.error;
  return r;
};
const probe = requis(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', rush], { encoding: 'utf8' }), 'ffprobe');
if (probe.status !== 0) throw new Error(`ffprobe ${rush} : ${probe.stderr.trim()}`);
const rushDur = parseFloat(probe.stdout);

// ---------- 0. Fins de mots : Parakeet colle le silence suivant au dernier mot d'une phrase ----------
// On cherche les silences réels (silencedetect) et on arrête le mot au début du silence qu'il contient.
// Cache : silences.json (tableau, lu aussi par atelier-video) + silences.rush.json (empreinte du rush qui l'a produit).
// Rush changé ou cache sans empreinte : on recalcule.
const silFile = path.join(proj, 'silences.json');
const silRush = path.join(proj, 'silences.rush.json');
const stRush = fs.statSync(rush);
const empreinte = JSON.stringify({ nom: cfg.rush, taille: stRush.size, mtimeMs: Math.round(stRush.mtimeMs) });
const cacheValide = (() => { try { return fs.existsSync(silFile) && JSON.stringify(JSON.parse(fs.readFileSync(silRush, 'utf8'))) === empreinte; } catch { return false; } })();
if (!cacheValide) {
  const r = requis(spawnSync('ffmpeg', ['-hide_banner', '-i', rush, '-vn', '-af', 'highpass=f=80,silencedetect=noise=-55dB:d=0.3', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }), 'ffmpeg');
  const sil = [];
  let st = null;
  for (const line of r.stderr.split('\n')) {
    const a = line.match(/silence_start: ([\d.]+)/); if (a) st = +a[1];
    const b = line.match(/silence_end: ([\d.]+)/); if (b && st !== null) { sil.push([st, +b[1]]); st = null; }
  }
  if (st !== null) sil.push([st, rushDur]);
  fs.writeFileSync(silFile, JSON.stringify(sil));
  fs.writeFileSync(silRush, empreinte);
}
const silences = JSON.parse(fs.readFileSync(silFile, 'utf8'));
let clipped = 0;
for (const w of words) {
  if (w.end - w.start < 0.6) continue;
  const s = silences.find(([a]) => a > w.start + 0.15 && a < w.end);
  if (s) { w.end = s[0]; clipped++; }
}

// ---------- 1. Mots gardés ----------
const removed = new Set();
for (const [a, b] of cfg.cuts) for (let i = a; i <= b; i++) removed.add(i);
const kept = words.map((w, i) => ({ ...w, i })).filter((w) => !removed.has(w.i));
if (!kept.length) {
  console.error(`Montage vide : aucun mot conservé (les coupes de config.json couvrent les ${words.length} mots du transcript). Rien n'est généré.`);
  process.exit(1);
}
fs.mkdirSync(liv, { recursive: true });

// ---------- 2. Segments ----------
const PAUSE = 0.5;      // au-delà : silence raccourci
const KEEP_LEAD = cfg.lead ?? 0.2; // silence gardé avant la reprise
const KEEP_TAIL = cfg.tail ?? 0.2; // silence gardé après le dernier mot (retour dooc : couper dès la fin du mot, il regarde son texte)
const CUT_MARGIN = 0.1; // marge autour d'un mot au bord d'une coupe (~80 ms mini)
// Rognage (config.rognes : [{ from, to, debut, fin }]) : from/to = premier et dernier mot gardés d'un passage,
// debut/fin = secondes ajoutées (+) ou retirées (−) à ce bord. Même calcul dans atelier-video/ui/plans.js.
const rogneDebut = new Map(), rogneFin = new Map();
for (const r of cfg.rognes || []) { if (r.debut) rogneDebut.set(r.from, r.debut); if (r.fin) rogneFin.set(r.to, r.fin); }
const segs = [];
let cur = null;
kept.forEach((w, k) => {
  const prevKept = kept[k - 1];
  const prevWord = words[w.i - 1];
  const afterCut = prevKept && prevKept.i !== w.i - 1;
  const bigGap = prevKept && w.start - prevKept.end > PAUSE;
  const colle = !!prevKept && !afterCut && !bigGap && (rogneDebut.has(w.i) || rogneFin.has(prevKept.i)); // plan séparé seulement pour être rogné
  if (!cur || afterCut || bigGap || colle) {
    if (cur) segs.push(cur);
    let lead;
    if (!prevWord) lead = Math.min(0.15, w.start);
    else {
      const g = Math.max(0, w.start - prevWord.end);
      lead = colle ? g / 2 : afterCut ? Math.min(CUT_MARGIN, g / 2) : Math.min(KEEP_LEAD, g / 2);
    }
    cur = { first: w.i, last: w.i, srcStart: w.start - lead, afterCut: !!afterCut, ...(colle && { colle }) };
  }
  cur.last = w.i;
});
segs.push(cur);
segs.forEach((s, n) => {
  const lastW = words[s.last];
  const nextW = words[s.last + 1];
  const nextSeg = segs[n + 1];
  let tail;
  if (!nextW) tail = Math.min(0.6, rushDur - lastW.end);
  else {
    const g = Math.max(0, nextW.start - lastW.end);
    const cutAfter = nextSeg && nextSeg.afterCut;
    tail = nextSeg?.colle ? g / 2 : cutAfter ? Math.min(CUT_MARGIN, g / 2) : Math.min(KEEP_TAIL, g / 2);
  }
  s.srcEnd = lastW.end + tail;
});
// Un bord rallongé ne déborde jamais sur le plan voisin (sinon on entend deux fois le même son)
segs.forEach((s, n) => {
  const d = rogneDebut.get(s.first) || 0, f = rogneFin.get(s.last) || 0;
  if (d) s.srcStart = Math.max(0, d > 0 && n ? Math.min(s.srcStart, Math.max(s.srcStart - d, segs[n - 1].srcEnd)) : s.srcStart - d);
  if (f) s.srcEnd = f > 0 && segs[n + 1] ? Math.max(s.srcEnd, Math.min(s.srcEnd + f, segs[n + 1].srcStart)) : s.srcEnd + f;
  if (d || f) s.srcEnd = Math.max(s.srcEnd, s.srcStart + 2 / 30);
  // durée calée sur un nombre entier d'images (30 i/s) : pas de dérive image/son au fil des plans
  s.srcEnd = Math.min(rushDur, s.srcStart + Math.round((s.srcEnd - s.srcStart) * 30) / 30);
});
let t = 0;
segs.forEach((s, n) => {
  s.outStart = +t.toFixed(3);
  s.dur = +(s.srcEnd - s.srcStart).toFixed(3);
  s.scale = n % 2 ? 1.15 : 1; // alternance plan large 100 % / serré 115 %
  t += s.dur;
});
const total = +t.toFixed(3);
const toOut = (src) => {
  for (const s of segs) if (src >= s.srcStart - 1e-6 && src <= s.srcEnd + 1e-6) return s.outStart + (src - s.srcStart);
  return null;
};
// Date de segments.json avant de le réécrire : sert à repérer un montage.fcproj retouché (fcproj.mjs)
const segAvantMs = (() => { try { return fs.statSync(path.join(proj, 'segments.json')).mtimeMs; } catch { return null; } })();
fs.writeFileSync(path.join(proj, 'segments.json'), JSON.stringify({ total, segs }, null, 1));

// ---------- 3. ffmpeg : coupes + voix ----------
if (!noFfmpeg) {
  // Un fichier par plan (seek précis + réencodage), puis concaténation : pas de split géant en mémoire
  const tmp = path.join(proj, '.plans');
  fs.mkdirSync(tmp, { recursive: true });
  const list = [];
  segs.forEach((s, n) => {
    const f = path.join(tmp, `plan${String(n).padStart(3, '0')}.mkv`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', s.srcStart.toFixed(3), '-i', rush, '-t', s.dur.toFixed(3),
      '-vf', 'fps=30', '-af', `aresample=48000,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, s.dur - 0.012).toFixed(3)}:d=0.012`,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', f], { stdio: 'inherit' });
    list.push(`file '${f.replace(/\\/g, '/')}'`);
  });
  fs.writeFileSync(path.join(tmp, 'liste.txt'), list.join('\n'));
  // Voix : passe-haut 120 Hz et -4 dB sous 200 Hz (graves que le haut-parleur d'un téléphone ne joue pas), creux 320 Hz (effet pièce),
  // +4 dB à 3 kHz et +1,5 dB au-dessus de 7 kHz (présence), de-esser, compresseur doux (voix chuchotée plus régulière), -13 LUFS / -1 dBTP.
  // Retour du 10/12 : à -14 LUFS avec les anciens réglages (passe-haut 80, clarté 2,5), la voix paraissait trop basse sur téléphone ;
  // ces réglages la rendent 3 dB plus forte une fois les graves inaudibles retirés (mesure tests-son de prise-173349).
  // config.son change ces valeurs (souffle : débruitage en dB, 0 = aucun) ; mêmes valeurs d'origine dans atelier-video/ui/reglages.js
  const son = { graves: 120, piece: 2.5, clarte: 4, siffle: 0.4, souffle: 0, ...cfg.son };
  const voice = [`highpass=f=${son.graves}`, 'lowshelf=f=200:g=-4', son.souffle > 0 && `afftdn=nr=${son.souffle}:nf=-50:tn=1`, `equalizer=f=320:t=q:w=1:g=${-son.piece}`, `equalizer=f=3000:t=q:w=0.8:g=${son.clarte}`, 'highshelf=f=7000:g=1.5', son.siffle > 0 && `deesser=i=${son.siffle}`, 'acompressor=threshold=-24dB:ratio=3:attack=5:release=80:makeup=4', 'loudnorm=I=-13:TP=-1:LRA=7', 'aresample=48000'].filter(Boolean).join(',');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'liste.txt'), '-af', voice,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-g', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(proj, 'montage.mp4')], { stdio: 'inherit' });
}

// ---------- 4. Mots affichés ----------
const disp = [];
for (const w of kept) {
  const fix = cfg.fixes[String(w.i)];
  const text = fix !== undefined ? fix : w.text;
  const s = toOut(w.start), e = toOut(w.end);
  if (s === null) continue;
  if (text === '') { if (disp.length) disp[disp.length - 1].end = e ?? disp[disp.length - 1].end; continue; }
  disp.push({ text, start: s, end: e ?? s + 0.2, i: w.i });
}

// ---------- 5. Blocs de sous-titres ----------
const SMALL = new Set(['de', 'la', 'le', 'les', 'et', 'ou', 'que', 'qui', 'un', 'une', 'des', 'du', 'à', 'au', 'aux', 'en', 'pour', 'je', 'tu', 'il', 'elle', 'on', 'ce', 'ma', 'ta', 'sa', 'mon', 'ton', 'son', 'mes', 'tes', 'ses', 'ces', 'cette', 'se', 'me', 'te', 'ne', 'dans', 'sur', 'par', 'avec', 'nous', 'vous', 'si', 'parce', 'mais', 'car', 'donc', 'puis', "j'en", "j'ai", "c'est", "qu'un", "qu'une", "d'un", "d'une", 'y', 'a', 'est', 'sont', 'doit', 'autre', 'très', 'plus', 'tout', 'tous', 'lors', 'alors', 'où', 'comme']);
const bare = (x) => x.toLowerCase().replace(/[.,!?;:]/g, '');
const endsSentence = (x) => /[.!?]$/.test(x);
const endsComma = (x) => /,$/.test(x);
const MAXW = 3, MAXC = 20;
const groups = [];
let g = [];
const close = () => { if (g.length) groups.push(g); g = []; };
for (let k = 0; k < disp.length; k++) {
  const w = disp[k];
  g.push(w);
  const next = disp[k + 1];
  if (!next) { close(); break; }
  // mots restants jusqu'à la fin de phrase
  let rest = 0;
  for (let j = k + 1; j < disp.length; j++) { rest++; if (endsSentence(disp[j].text)) break; }
  const chars = g.map((x) => x.text).join(' ').length;
  const pause = next.start - w.end >= 0.5;
  if (endsSentence(w.text)) { close(); continue; }
  if (rest === 1) continue; // ne jamais laisser un mot seul en fin de phrase : on l'embarque
  if (endsComma(w.text) && rest >= 2) {
    // ne laisse jamais un mot seul après une virgule : couper seulement si le morceau suivant fait ≥ 2 mots
    let seg = 0; for (let j = k + 1; j < disp.length; j++) { seg++; if (endsComma(disp[j].text) || endsSentence(disp[j].text)) break; }
    if (seg >= 2 && g.length >= 2) { close(); continue; }
  }
  if (g.length >= MAXW || chars >= MAXC || pause) {
    // ne termine jamais un bloc sur un petit mot : reporter les petits mots de fin au bloc suivant ;
    // un bloc fait seulement de petits mots ne se ferme pas, il continue (au pire 5 mots)
    let cut = g.length;
    while (cut > 0 && SMALL.has(bare(g[cut - 1].text))) cut--;
    if (cut === 0) { if (g.length < 5) continue; cut = g.length; }
    const carry = g.splice(cut); close(); g.push(...carry);
  }
}
// Garde-fou : bloc final d'un seul petit mot → fusion avec le précédent (même phrase)
for (let n = groups.length - 1; n > 0; n--) {
  const gg = groups[n];
  if (gg.length === 1 && SMALL.has(bare(gg[0].text)) && !endsSentence(groups[n - 1].at(-1).text)) { groups[n - 1].push(...gg); groups.splice(n, 1); }
}
groups.forEach((gg, n) => {
  gg.start = Math.max(0.1, gg[0].start - 0.05);
  const nextStart = groups[n + 1] ? Math.max(0.1, groups[n + 1][0].start - 0.05) : total;
  gg.end = Math.min(nextStart, Math.max(gg.at(-1).end + 0.35, gg.at(-1).start + 0.3));
  gg.end = Math.min(gg.end, total);
});

// ---------- 6. Composition HyperFrames ----------
const KW = new Set(cfg.keywords.map((x) => x.toUpperCase()));
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const grade = JSON.parse(fs.readFileSync(path.join(proj, 'grades.json'), 'utf8')).find((x) => x.label === 'moyen').grading;
// config.image : { exposure, contrast, temperature, vibrance } à la place de ceux de « moyen »
if (cfg.image) grade.adjust = { ...grade.adjust, ...cfg.image };
const capHtml = groups.map((gg, n) => `        <div class="cap" id="g${n}" data-layout-allow-safe-zone>${gg.map((w, j) => `<span class="w${KW.has(w.text.toUpperCase()) || KW.has(bare(w.text).toUpperCase()) ? ' kw' : ''}" id="g${n}w${j}">${esc(w.text)}</span>`).join(' ')}</div>`).join('\n');
// Illustrations (config.illus : { from, to, kind, src?, steps? } en index de mots)
// Un mot rogné n'est plus dans un plan : on prend le début du plan suivant
const versOut = (src) => toOut(src) ?? segs.find((s) => s.srcStart > src)?.outStart ?? total;
const outOfWord = (i) => versOut(words[i].start);
// Clips de la banque (kind "clip", champ `clip` = nom de fichier) : proxy muet 1080x1920 dans projet/assets/clips
const banque = path.resolve(dir, cfg.banque ?? '../../banque/clips');
// Durée d'une vidéo, ou null si elle est illisible (proxy coupé en cours d'encodage)
const dureeVideo = (f) => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }); const d = parseFloat(r.stdout); return r.status === 0 && d > 0 ? d : null; };
for (const x of cfg.illus || []) {
  if (x.kind !== 'clip') continue;
  // Nom complet du clip, extension comprise : a.mov et a.mp4 ont chacun leur proxy (a.mov.mp4, a.mp4.mp4)
  const rel = `assets/clips/${x.clip.replace(/[\\/]/g, '__')}.mp4`;
  const out = path.join(proj, rel);
  let clipDur = fs.existsSync(out) ? dureeVideo(out) : null;
  if (clipDur === null) {
    // Encodé dans un fichier temporaire puis renommé : un encodage interrompu ne laisse pas de proxy cassé
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmpOut = out.replace(/\.mp4$/, '.partiel.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(banque, x.clip), '-an', '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', tmpOut], { stdio: 'inherit' });
    fs.renameSync(tmpOut, out);
    clipDur = dureeVideo(out);
  }
  x.src = rel;
  x.clipDur = clipDur;
}
// Champs `debut` / `fin` d'une illustration : secondes en plus (+) ou en moins (−) à l'apparition et à la fermeture
const spans = (cfg.illus || []).map((x) => {
  const t0 = Math.max(0, versOut(words[x.from].start) - 0.1 - (x.debut || 0));
  return { t0, t1: Math.min(total, Math.max(t0 + 0.4, versOut(words[x.to].end) + 0.15 + (x.fin || 0))) };
});
// Deux inserts à moins de 0,5 s : le premier dure jusqu'au fondu du second (pas de visage qui clignote entre deux)
spans.forEach((s, k) => { const n = spans[k + 1]; if (n && n.t0 - s.t1 < 0.5) s.t1 = Math.min(total, n.t0 + 0.3); });
const illus = (cfg.illus || []).map((x, k) => ILL.render({ ...x, id: `il${k}`, ...spans[k], at: outOfWord }));
// Clips de la banque tels que posés (pour FilmCraft) : même ralenti que illus.mjs
const bankClips = (cfg.illus || []).map((x, k) => ({ x, k })).filter(({ x }) => x.kind === 'clip').map(({ x, k }) => {
  const { t0, t1 } = spans[k], start = x.start ?? 0;
  return { src: x.src, t0, t1, start, rate: Math.max(0.5, Math.min(1, (x.clipDur - start) / (t1 - t0))) };
});
let js = illus.map((x) => x.js).join('');
segs.forEach((s) => {
  if (s.dur > 4) js += `      tl.fromTo("#cam", { scale: ${s.scale} }, { scale: ${+(s.scale * 1.04).toFixed(3)}, duration: ${s.dur}, ease: "none", immediateRender: false }, ${s.outStart});\n`;
  else js += `      tl.set("#cam", { scale: ${s.scale} }, ${s.outStart});\n`;
});
groups.forEach((gg, n) => {
  js += `      tl.set("#g${n}", { opacity: 1, visibility: "visible" }, ${gg.start.toFixed(3)});\n`;
  gg.forEach((w, j) => { js += `      tl.fromTo("#g${n}w${j}", { opacity: 0, y: 14, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.12, ease: "back.out(2)", immediateRender: false }, ${Math.max(gg.start, w.start - 0.03).toFixed(3)});\n`; });
  js += `      tl.set("#g${n}", { opacity: 0, visibility: "hidden" }, ${gg.end.toFixed(3)});\n`;
});
// Recadrage de base (config.recentre = position x du visage dans le rush, en %) : on décale l'image pour
// ramener le visage au centre, avec le zoom juste nécessaire pour ne pas montrer de bord noir.
const cadre = cfg.recentre ? (() => { const dx = Math.round((50 - cfg.recentre) / 100 * 1080); return { dx, s: +(1 + Math.abs(dx) / 540).toFixed(3) }; })() : null;
const html = `<!doctype html>
<html lang="fr" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <!-- Généré par test-pitch/outils/build.mjs depuis config.json (coupes) et transcript.json. Modifiable à la main. -->
    <!-- integrity : empreinte de gsap 3.15.0 (à recalculer si la version change, voir data.jsdelivr.com) -->
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js" integrity="sha384-XmJ9SoHtVOHoQUcKvFAzVXwdkKo1Ie3bhmSoIAkcdsHGaIrVJIkmozyq0FJeb/Ly" crossorigin="anonymous"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: #000; }
      body { font-family: "Montserrat", sans-serif; }
      #cam { position: absolute; inset: 0; transform-origin: ${cfg.origin}; overflow: hidden; }
      #captions { position: absolute; inset: 0; pointer-events: none; }
      /* Sous-titres : très gras, majuscules, contour ; zone sûre 9:16 (bas 20 %, haut 12 %, droite 15 %) */
      .cap { position: absolute; left: 60px; right: 162px; bottom: 400px; text-align: center; opacity: 0; visibility: hidden;
             font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 78px; line-height: 1.08; text-transform: uppercase;
             color: #ffffff; -webkit-text-stroke: 14px #0b0b0b; paint-order: stroke fill; letter-spacing: 0.5px; overflow: visible; }
      .cap .w { display: inline-block; }
      /* Charte vide : accent neutre jaune */
      .cap .kw { color: #ffd43b; }
${ILL.CSS}    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920" data-fps="30">
      <div id="cam">${cadre ? `
        <div id="cadre" style="position: absolute; inset: 0; transform: translateX(${cadre.dx}px) scale(${cadre.s})">` : ''}
        <video id="a-roll" class="clip" src="montage.mp4" playsinline data-start="0" data-duration="${total}" data-track-index="0" data-has-audio="true"
          data-color-grading='${JSON.stringify(grade)}'
          style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover"></video>${cadre ? `
        </div>` : ''}
      </div>
      <div id="illus">
${illus.map((x) => x.html).join('\n')}
      </div>
      <div id="captions" class="clip" data-start="0" data-duration="${total}" data-track-index="1" data-track-kind="captions">
${capHtml}
      </div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
${js}      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(proj, 'index.html'), html);

// Habillage seul (photos, cartes ; ni caméra, ni clips de la banque, ni sous-titres) sur fond transparent,
// rendu en .mov avec alpha pour la piste V4 du projet FilmCraft. Réécrit seulement s'il change (le rendu est en cache).
const habIllus = illus.filter((_, k) => cfg.illus[k].kind !== 'clip');
const habHtml = habIllus.length ? html
  .replace('background: #000;', 'background: transparent;')
  .replace(/<div id="cam">[\s\S]*?\n      <\/div>\n      <div id="illus">/, '<div id="illus">')
  // Remplacements par fonction : le texte des cartes est recopié tel quel (une chaîne interpréterait « $$ », « $& »…)
  .replace(/<div id="illus">[\s\S]*?\n      <\/div>\n      <div id="captions"[\s\S]*?\n      <\/div>\n/, () => `<div id="illus">\n${habIllus.map((x) => x.html).join('\n')}\n      </div>\n`)
  .replace(/const tl = gsap\.timeline\(\{ paused: true \}\);\n[\s\S]*?      window\.__timelines/, () => `const tl = gsap.timeline({ paused: true });\n${habIllus.map((x) => x.js).join('')}      window.__timelines`) : null;
const habFile = path.join(proj, 'habillage.html');
if (habHtml && (!fs.existsSync(habFile) || fs.readFileSync(habFile, 'utf8') !== habHtml)) fs.writeFileSync(habFile, habHtml);

// ---------- 7. SRT ----------
const ts = (x) => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync(path.join(liv, 'sous-titres.srt'), groups.map((gg, n) => `${n + 1}\n${ts(gg.start)} --> ${ts(gg.end)}\n${gg.map((w) => w.text).join(' ')}\n`).join('\n'));

// ---------- 8. Timeline FCP7 XML (xmeml) vers le rush d'origine ----------
const FPS = 30;
const fr = (x) => Math.round(x * FPS);
const rushUrl = 'file://localhost/' + rush.replace(/\\/g, '/').replace(/ /g, '%20');
const rate = `<rate><timebase>${FPS}</timebase><ntsc>FALSE</ntsc></rate>`;
const fileDef = `<file id="rush"><name>${cfg.rush}</name><pathurl>${rushUrl}</pathurl>${rate}<duration>${fr(rushDur)}</duration><media><video><samplecharacteristics><width>1080</width><height>1920</height></samplecharacteristics></video><audio><channelcount>1</channelcount></audio></media></file>`;
// Bornes en images entières : chaque plan finit où le suivant commence (sinon un arrondi les fait chevaucher d'une image)
const bnd = segs.map((s) => fr(s.outStart)).concat(fr(total));
const clip = (s, n, kind) => `<clipitem id="${kind}${n}"><name>${cfg.rush}</name><duration>${fr(rushDur)}</duration>${rate}<start>${bnd[n]}</start><end>${bnd[n + 1]}</end><in>${fr(s.srcStart)}</in><out>${fr(s.srcStart) + bnd[n + 1] - bnd[n]}</out>${n === 0 && kind === 'v' ? fileDef : '<file id="rush"/>'}${kind === 'a' ? '<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>' : ''}</clipitem>`;
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
<sequence id="seq"><name>${esc(cfg.titre)}</name><duration>${fr(total)}</duration>${rate}
<media>
<video><format><samplecharacteristics>${rate}<width>1080</width><height>1920</height></samplecharacteristics></format>
<track>${segs.map((s, n) => clip(s, n, 'v')).join('\n')}</track></video>
<audio><track>${segs.map((s, n) => clip(s, n, 'a')).join('\n')}</track></audio>
</media></sequence>
</xmeml>
`;
fs.writeFileSync(path.join(liv, 'timeline.xml'), xml);

// ---------- 9. Liste des coupes pour le rapport ----------
const f2 = (x) => { const m = Math.floor(x / 60); return `${m}:${(x - m * 60).toFixed(2).padStart(5, '0')}`; };
let md = `| Rush (début–fin) | Texte retiré | Raison |\n|---|---|---|\n`;
for (const [a, b, why] of cfg.cuts) md += `| ${f2(words[a].start)}–${f2(words[b].end)} | « ${words.slice(a, b + 1).map((w) => w.text).join(' ')} » | ${why} |\n`;
// silences raccourcis
let sil = 0, silCount = 0;
for (let n = 1; n < segs.length; n++) if (!segs[n].afterCut) { silCount++; sil += segs[n].srcStart - segs[n - 1].srcEnd; }
const lead = segs[0].srcStart, tail = rushDur - segs.at(-1).srcEnd;
md += `\nSilences : ${silCount} pauses de plus de ${PAUSE} s ramenées à ~${(KEEP_LEAD + KEEP_TAIL).toFixed(2)} s (${sil.toFixed(1)} s retirées) ; début ${lead.toFixed(1)} s et fin ${tail.toFixed(1)} s de rush muet retirés.\n`;
md += `\nDurée : rush ${rushDur.toFixed(1)} s → montage ${total.toFixed(1)} s, ${segs.length} plans, ${groups.length} blocs de sous-titres.\n`;
fs.writeFileSync(path.join(liv, 'coupes.md'), md);
fs.writeFileSync(path.join(proj, 'captions.json'), JSON.stringify(groups.map((gg) => ({ start: gg.start, end: gg.end, text: gg.map((w) => w.text).join(' ') })), null, 1));

// ---------- 10. Projet FilmCraft (projet/montage.fcproj) ----------
let fcproj = null;
if (!noFilmcraft && !fs.existsSync(FC.CLI)) console.warn(`FilmCraft absent (${FC.CLI}) : pas de montage.fcproj`);
else if (!noFilmcraft) {
  const habMov = path.join(proj, 'habillage.mov');
  if (habHtml && (!fs.existsSync(habMov) || fs.statSync(habMov).mtimeMs < fs.statSync(habFile).mtimeMs)) {
    execFileSync('npx', ['--yes', 'hyperframes@0.10.4', 'render', proj, '-c', 'habillage.html', '--format', 'mov', '-o', habMov], { stdio: 'inherit', shell: true });
  }
  const bak = FC.sauverRetouches(proj, segAvantMs, { ecraser: ecraserFilmcraft });
  if (bak) console.log(`Projet FilmCraft retouché : copie gardée dans ${bak}`);
  fcproj = FC.build({ proj, cfg, segs, total, groups, clips: bankClips, habillage: habHtml ? habMov : null, grading: grade, cadre });
}
console.log(JSON.stringify({ clipped, total, segs: segs.length, groups: groups.length, rushDur, fcproj }));
