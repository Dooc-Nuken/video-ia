// Page de relecture d'un montage. Sur le NAS : service systemd `relecture` (LXC 104, http://192.168.1.252:8765, ROOT=/mnt/nas/video-ia/projets). En local : node test-pitch/outils/page/serveur.mjs puis http://localhost:8765
// Lecture seule : ne modifie ni config.json ni les livrables. Les notes restent dans le navigateur (localStorage).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream';

const here = path.dirname(fileURLToPath(import.meta.url));
// ROOT : dossier qui contient des prise-* (défaut test-pitch/ du dépôt) ou des séries qui en contiennent (NAS : /mnt/nas/video-ia/projets).
const root = path.resolve(process.env.ROOT || path.join(here, '..', '..'));
// LIVRABLES : si <prise>/livrable/video.mp4 manque, cherche <LIVRABLES>/<série>-<prise>/video.mp4 (rangement de publier.mjs).
const LIVRABLES = process.env.LIVRABLES || '';
const BANQUE = process.env.BANQUE || '//192.168.1.252/video-ia/banque/clips';
const ECRANS = process.env.ECRANS || '//192.168.1.252/video-ia/ecrans';
const PORT = +(process.env.PORT || 8765);
const MIME = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };
// Identifiant d'une prise : « prise-X » à la racine, « série~prise-X » dans une série.
const isPrise = (d) => /^prise-/.test(path.basename(d)) && exists(path.join(d, 'config.json'));
const prises = () => {
  const out = [];
  for (const d of fs.readdirSync(root)) {
    const full = path.join(root, d);
    if (isPrise(full)) out.push(d);
    else if (!d.startsWith('.') && fs.statSync(full).isDirectory()) for (const e of fs.readdirSync(full)) if (isPrise(path.join(full, e))) out.push(`${d}~${e}`);
  }
  return out.sort();
};
const safeName = (n) => /^([\w-]+~)?prise-[\w-]+$/.test(n) ? n : null;
const priseDir = (n) => path.join(root, ...n.split('~'));
const rendu = (n) => {
  const local = path.join(priseDir(n), 'livrable', 'video.mp4');
  if (exists(local) || !LIVRABLES) return local;
  const [serie, prise] = n.includes('~') ? n.split('~') : [path.basename(root), n];
  return path.join(LIVRABLES, `${serie}-${prise}`, 'video.mp4');
};

// Regroupe les mots en phrases (pause > 0,6 s, comme outils/phrases.mjs) et croise avec config.cuts / segments.json.
function analyse(name) {
  const dir = priseDir(name);
  const cfg = readJson(path.join(dir, 'config.json'));
  const words = readJson(path.join(dir, 'projet', 'transcript.json'));
  const segFile = path.join(dir, 'projet', 'segments.json');
  const segs = exists(segFile) ? readJson(segFile).segs : [];
  const removed = new Set();
  for (const [a, b] of cfg.cuts || []) for (let i = a; i <= b; i++) removed.add(i);
  const fixes = cfg.fixes || {};
  const toOut = (i) => { const s = segs.find((x) => i >= x.first && i <= x.last); return s ? +(s.outStart + Math.max(0, words[i].start - s.srcStart)).toFixed(2) : null; };
  const why = (i) => (cfg.cuts || []).find(([a, b]) => i >= a && i <= b)?.[2] || '';
  const illus = (cfg.illus || []).map((x) => ({ from: x.from, to: x.to, kind: x.kind, src: x.src || '' }));
  const phrases = [];
  let cur = null;
  words.forEach((w, i) => {
    if (!cur || w.start - words[i - 1].end > 0.6 || /[.?!…]$/.test(fixes[i - 1] ?? words[i - 1].text)) { cur = { a: i, b: i, rush: +w.start.toFixed(2), words: [] }; phrases.push(cur); }
    cur.b = i;
    cur.words.push({ i, t: fixes[i] ?? w.text, cut: removed.has(i) });
  });
  for (const p of phrases) {
    const n = p.words.filter((w) => w.cut).length;
    p.etat = n === 0 ? 'gardée' : n === p.words.length ? 'coupée' : 'partielle';
    const firstKept = p.words.find((w) => !w.cut);
    p.out = firstKept ? toOut(firstKept.i) : null;
    p.raison = p.etat === 'gardée' ? '' : why(p.words.find((w) => w.cut).i);
    p.illus = illus.filter((x) => x.from <= p.b && x.to >= p.a).map((x) => x.kind + (x.src ? ' ' + path.basename(x.src) : ''));
    p.texte = p.words.map((w) => w.t).join(' ');
  }
  const dur = segs.length ? +(segs.at(-1).outStart + segs.at(-1).dur).toFixed(1) : null;
  return {
    name, titre: cfg.titre || name, rush: cfg.rush, dureeMontee: dur,
    hasRendu: exists(rendu(name)),
    hasRush: exists(path.join(dir, 'projet', cfg.rush || '')),
    phrases,
  };
}

const listDir = (d) => { try { return fs.readdirSync(d).filter((f) => MIME[path.extname(f).toLowerCase()] && !/^(desktop\.ini|thumbs\.db)$/i.test(f)).sort(); } catch { return null; } };

// En-tête Range « bytes=début-fin », « bytes=début- » ou « bytes=-n » (n derniers octets).
// Renvoie { s, e } dans le fichier, null sans en-tête, false si la plage est impossible (réponse 416).
export function plage(range, taille) {
  if (!range) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (!m[1] && !m[2]) || taille === 0) return false;
  let s, e;
  if (!m[1]) { const n = +m[2]; if (n === 0) return false; s = Math.max(0, taille - n); e = taille - 1; }
  else { s = +m[1]; e = m[2] ? Math.min(+m[2], taille - 1) : taille - 1; }
  if (!Number.isSafeInteger(s) || !Number.isSafeInteger(e) || s > e || s >= taille) return false;
  return { s, e };
}

// Le fichier se ferme aussi quand le client coupe (saut dans la vidéo) : pipeline, pas pipe.
const envoie = (file, res, opt) => pipeline(fs.createReadStream(file, opt), res, () => {});

function sendFile(req, res, file) {
  let st;
  try { st = fs.statSync(file); if (!st.isFile()) throw 0; } catch { res.writeHead(404); return res.end('introuvable'); }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const r = plage(req.headers.range, st.size);
  if (r === false) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
  if (r) {
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${r.s}-${r.e}/${st.size}`, 'Content-Length': r.e - r.s + 1 });
    envoie(file, res, { start: r.s, end: r.e });
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
    envoie(file, res);
  }
}

const json = (res, o, code = 200) => { res.writeHead(code, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

export const serveur = http.createServer((req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
    let m;
    if (p === '/') return sendFile(req, res, path.join(here, 'index.html'));
    if (p === '/api/prises') return json(res, prises().map((n) => { const a = analyse(n); return { name: n, titre: a.titre, dureeMontee: a.dureeMontee, phrases: a.phrases.length }; }));
    if ((m = p.match(/^\/api\/prise\/([^/]+)$/))) { const n = safeName(m[1]); return n && prises().includes(n) ? json(res, analyse(n)) : json(res, { erreur: 'prise inconnue' }, 404); }
    if (p === '/api/banque') return json(res, { clips: listDir(BANQUE), ecrans: listDir(ECRANS) });
    if ((m = p.match(/^\/media\/prise\/([^/]+)\/(rush|rendu)$/))) {
      const n = safeName(m[1]); if (!n) return json(res, {}, 404);
      const dir = priseDir(n);
      return sendFile(req, res, m[2] === 'rendu' ? rendu(n) : path.join(dir, 'projet', readJson(path.join(dir, 'config.json')).rush));
    }
    if ((m = p.match(/^\/media\/(clips|ecrans)\/([^/]+)$/))) return sendFile(req, res, path.join(m[1] === 'clips' ? BANQUE : ECRANS, path.basename(m[2])));
    res.writeHead(404); res.end('introuvable');
  } catch (e) {
    // Détail (avec chemins du NAS) dans le journal seulement ; en-têtes déjà partis : on coupe la connexion.
    console.error(new Date().toISOString(), req.url, e);
    if (res.headersSent) return res.destroy();
    json(res, { erreur: 'erreur interne' }, 500);
  }
});
// Lancé directement (pas importé par un test) : on écoute.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) serveur.listen(PORT, process.env.HOST || '127.0.0.1', () => console.log(`Page de relecture : http://localhost:${PORT}`));
