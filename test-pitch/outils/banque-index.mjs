// Index de la banque : chaque fichier lu UNE fois (ffprobe + planche contact), puis cherché par grep dans index.md.
// Idée reprise du skill /broll de Melvynx/video-agent-skills (MIT).
// Usage (depuis ~/git/video-ia) :
//   node test-pitch/outils/banque-index.mjs            scanne les nouveaux fichiers, refait index.md
//   node test-pitch/outils/banque-index.mjs --fusion   fusionne les étiquettes de .etiquettes/*.json, refait index.md
//   node test-pitch/outils/banque-index.mjs --md       refait seulement index.md (après une retouche de index.json)
// Racine : le dossier de travail (dossierTravail de config.local.json, sinon VIDEO_IA, voir config.mjs). Dossiers lus : banque/clips, banque/musique, banque/sons, ecrans.
// Écrit dans banque/ : index.json (une entrée par fichier), index.md (une ligne par fichier, à grep),
// .planches/<id>.jpg (6 images du clip en 3x2), .etiquettes/ (ce que les sous-agents écrivent).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { config } from './config.mjs';

const RACINE = config.dossierTravail.replace(/\\/g, '/');
const B = RACINE + '/banque', L = B + '/index.json', PL = B + '/.planches', ET = B + '/.etiquettes';
const DOSSIERS = { 'banque/clips': 'clip', 'banque/musique': 'musique', 'banque/sons': 'son', 'ecrans': 'ecran' };
const VID = /\.(mp4|mov|m4v|mkv|webm)$/i, IMG = /\.(jpe?g|png|webp|heic)$/i, AUD = /\.(mp3|wav|m4a|ogg|flac|aac)$/i;
const mode = process.argv[2] || '--scan';
const lib = fs.existsSync(L) ? JSON.parse(fs.readFileSync(L, 'utf8')) : [];
const ecrire = () => fs.writeFileSync(L, JSON.stringify(lib, null, 1));

if (mode === '--scan') {
  fs.mkdirSync(PL, { recursive: true });
  const vus = new Set();
  let n = 0;
  for (const [dossier, type] of Object.entries(DOSSIERS)) {
    const d = RACINE + '/' + dossier;
    if (!fs.existsSync(d)) continue;
    for (const nom of fs.readdirSync(d)) {
      if (nom.startsWith('.') || !(VID.test(nom) || IMG.test(nom) || AUD.test(nom))) continue;
      const rel = dossier + '/' + nom, f = d + '/' + nom;
      vus.add(rel);
      const deja = lib.find((c) => c.fichier === rel);
      if (deja) { if (deja.statut === 'absent') deja.statut = 'actif'; continue; }
      try {
        const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', f]).toString());
        const v = p.streams.find((s) => s.codec_type === 'video') || {}, t = p.format.tags || {};
        const photo = IMG.test(nom), audio = AUD.test(nom) || (!photo && !v.codec_type);
        const rot = Math.abs(+(v.tags?.rotate || (v.side_data_list || []).find((s) => s.rotation != null)?.rotation || 0)) % 180 === 90;
        const w = rot ? v.height : v.width, h = rot ? v.width : v.height, dur = photo ? 0 : +p.format.duration || 0;
        let id = nom.replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fichier';
        while (lib.some((c) => c.id === id)) id += '-2';
        let planche = null;
        if (!audio) {
          planche = '.planches/' + id + '.jpg';
          execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', photo ? 'scale=720:-2' : `fps=6/${Math.max(dur, 1)},scale=360:-2,tile=3x2`, '-frames:v', '1', B + '/' + planche]);
        }
        const g = (t['com.apple.quicktime.location.ISO6709'] || t.location || '').match(/([+-][\d.]+)([+-][\d.]+)/);
        lib.push({
          id, fichier: rel, type: photo && type === 'clip' ? 'photo' : type, planche,
          duree: Math.round(dur * 10) / 10, largeur: w || null, hauteur: h || null,
          orientation: !w ? null : w < h ? 'vertical' : w > h ? 'horizontal' : 'carre',
          son: p.streams.some((s) => s.codec_type === 'audio'),
          date: t['com.apple.quicktime.creationdate'] || t.creation_time || null, lat: g ? +g[1] : null, lon: g ? +g[2] : null,
          etiquettes: null, utilise: [], statut: 'actif',
        });
        n++;
      } catch (e) { console.log('ignoré ' + rel + ' : ' + e.message.split('\n')[0]); }
    }
  }
  for (const c of lib) if (!vus.has(c.fichier) && c.statut === 'actif') c.statut = 'absent';
  ecrire();
  console.log(`${n} nouveau(x), ${lib.length} dans l'index, ${lib.filter((c) => !c.etiquettes && c.statut === 'actif').length} à étiqueter`);
}

if (mode === '--fusion') {
  const E = fs.existsSync(ET) ? Object.assign({}, ...fs.readdirSync(ET).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(ET + '/' + f, 'utf8')))) : {};
  let n = 0;
  for (const c of lib) if (E[c.id]) { c.etiquettes = { ...(c.etiquettes || {}), ...E[c.id] }; n++; }
  ecrire();
  console.log(n + ' étiquette(s) fusionnée(s)');
}

// index.md : ce que les agents greppent. Toujours refait.
const e = (c) => c.etiquettes || {};
const ligne = (c) => [c.id, c.type, c.duree ? c.duree + 's' : '-', c.orientation || '-', c.son ? 'son' : 'muet', (c.date || '').slice(0, 10),
  e(c).titre || '(non étiqueté)', e(c).ambiance || '', [...(e(c).mots || []), e(c).lieu || ''].join(' ').trim(),
  e(c).moi ? 'moi' : '', (e(c).defauts || []).join(' '), e(c).debut_propre ? 'dès ' + e(c).debut_propre + 's' : '',
  c.utilise.length ? 'utilisé ' + c.utilise.length : '', c.fichier].join(' | ');
const actifs = lib.filter((c) => c.statut === 'actif').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
fs.writeFileSync(B + '/index.md', `# Index de la banque\n\nRefait par \`banque-index.mjs\`. Chercher : \`grep -i -E "mot|synonyme" index.md\`. Planche d'un clip : \`.planches/<id>.jpg\`.\n\nid | type | durée | orientation | son | date | titre | ambiance | mots-clés | moi | défauts | partie propre | utilisé | fichier\n` + actifs.map(ligne).join('\n') + '\n');
console.log(`index.md : ${actifs.length} fichier(s), ${actifs.filter((c) => !c.etiquettes).length} non étiqueté(s)`);
