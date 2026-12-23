// Page de relecture d'un montage. Sur un serveur : service systemd `relecture` (adresse : `relecture` de config.local.json, ROOT=<dossier de travail>/projets). En local : node test-pitch/outils/page/serveur.mjs puis http://localhost:8765
// Lecture seule : ne modifie ni config.json ni les livrables. Les notes restent dans le navigateur (localStorage).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { config } from '../config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// ROOT : dossier qui contient des prise-* (défaut test-pitch/ du dépôt) ou des séries qui en contiennent (serveur : <dossier de travail>/projets).
const root = path.resolve(process.env.ROOT || path.join(here, '..', '..'));
// LIVRABLES : si <prise>/livrable/video.mp4 manque, cherche <LIVRABLES>/<série>-<prise>/video.mp4 (rangement de publier.mjs).
const LIVRABLES = process.env.LIVRABLES || '';
// BANQUE, ECRANS : par défaut, dans le dossier de travail (config.mjs).
const BANQUE = process.env.BANQUE || path.join(config.dossierTravail, 'banque', 'clips');
const ECRANS = process.env.ECRANS || path.join(config.dossierTravail, 'ecrans');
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
// Seuls les noms listés par prises() sont servis (accents et espaces des séries compris, rien d'autre).
const safeName = (n) => prises().includes(n) ? n : null;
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

// Entrée légère de la liste : nom et titre. Une prise incomplète (juste créée, config illisible) reste listée.
const resume = (n) => {
  let titre = n;
  try { titre = readJson(path.join(priseDir(n), 'config.json')).titre || n; } catch {}
  return { name: n, titre };
};

const listDir = (d) => { try { return fs.readdirSync(d).filter((f) => MIME[path.extname(f).toLowerCase()] && !/^(desktop\.ini|thumbs\.db)$/i.test(f)).sort(); } catch { return null; } };

// Plage d'octets d'un en-tête Range : null (pas de plage lisible, on envoie tout), 'invalide' (réponse 416) ou { s, e } bornes incluses.
function plage(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  let s, e;
  if (!m[1]) { const n = +m[2]; if (n === 0) return 'invalide'; s = Math.max(0, size - n); e = size - 1; }
  else { s = +m[1]; e = m[2] ? +m[2] : size - 1; if (e < s) return 'invalide'; e = Math.min(e, size - 1); }
  return s >= size ? 'invalide' : { s, e };
}

// pipeline ferme le fichier si le client coupe ou si la lecture échoue (un simple pipe le laisse ouvert).
const envoyer = (flux, res) => pipeline(flux, res, (err) => { if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('envoi interrompu :', err.message); });

function sendFile(req, res, file) {
  let st;
  try { st = fs.statSync(file); if (!st.isFile()) throw 0; } catch { res.writeHead(404); return res.end('introuvable'); }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const r = plage(req.headers.range, st.size);
  if (r === 'invalide') { res.writeHead(416, { 'Content-Range': `bytes */${st.size}`, 'Accept-Ranges': 'bytes' }); return res.end(); }
  if (r) {
    const { s, e } = r;
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${s}-${e}/${st.size}`, 'Content-Length': e - s + 1 });
    envoyer(fs.createReadStream(file, { start: s, end: e }), res);
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
    envoyer(fs.createReadStream(file), res);
  }
}

const json = (res, o, code = 200) => { res.writeHead(code, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

export function traiter(req, res) {
  try {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
    let m;
    if (p === '/') return sendFile(req, res, path.join(here, 'index.html'));
    if (p === '/api/prises') return json(res, prises().map(resume));
    if ((m = p.match(/^\/api\/prise\/([^/]+)$/))) { const n = safeName(m[1]); return n ? json(res, analyse(n)) : json(res, { erreur: 'prise inconnue' }, 404); }
    if (p === '/api/banque') return json(res, { clips: listDir(BANQUE), ecrans: listDir(ECRANS) });
    if ((m = p.match(/^\/media\/prise\/([^/]+)\/(rush|rendu)$/))) {
      const n = safeName(m[1]); if (!n) return json(res, {}, 404);
      const dir = priseDir(n);
      return sendFile(req, res, m[2] === 'rendu' ? rendu(n) : path.join(dir, 'projet', readJson(path.join(dir, 'config.json')).rush));
    }
    if ((m = p.match(/^\/media\/(clips|ecrans)\/([^/]+)$/))) return sendFile(req, res, path.join(m[1] === 'clips' ? BANQUE : ECRANS, path.basename(m[2])));
    res.writeHead(404); res.end('introuvable');
  } catch (e) {
    // Le détail (chemins locaux ou du NAS) reste dans le journal du serveur ; le client reçoit un message générique.
    console.error(`${req.method} ${req.url} :`, e);
    if (res.headersSent) return res.destroy();
    json(res, { erreur: 'erreur serveur' }, 500);
  }
}

// Lancé directement (node serveur.mjs) : écoute. Importé (tests) : n'écoute pas.
const principal = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (principal) http.createServer(traiter).listen(PORT, process.env.HOST || '127.0.0.1', () => console.log(`Page de relecture : http://localhost:${PORT}`));
