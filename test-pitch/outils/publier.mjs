// Range un montage fini : copie livrable/ dans le dossier de travail (NAS) et envoie video.mp4 dans l'album Immich.
// Usage : node outils/publier.mjs <dossier-prise> [nom] [--forcer]
//   Avant tout : contrôle « prêt à poster » (pret.mjs). Un écart arrête tout, sauf avec --forcer.
//   nom : nom du dossier de destination et du fichier dans Immich (défaut : <dossier parent>-<prise>, ex. test-pitch-prise-180136)
// Réglages (config.mjs) : dossierTravail, immich.url, immich.album. Sans immich.url : copie seule, envoi Immich ignoré.
// Clé API Immich : ~/.config/immich/api-key.
// Sans risque à relancer : Immich reconnaît un doublon par sa somme de contrôle, le dossier publié suit le livrable.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { config } from './config.mjs';
import { controler } from './pret.mjs';

const IMMICH = config.immich.url;
const NAS = config.dossierTravail;
const ALBUM = config.immich.album;

const args = process.argv.slice(2);
const forcer = args.includes('--forcer');
const [argDir, argNom] = args.filter((a) => a !== '--forcer');
const dir = path.resolve(argDir || '.');
const nom = argNom || `${path.basename(path.dirname(dir))}-${path.basename(dir)}`;
// Le nom devient un dossier du NAS, vidé de ses fichiers en trop, et un nom de fichier Immich : il doit désigner un
// sous-dossier direct de livrables/. « . » n'en est pas un ; Windows retire les points et les espaces de la fin.
if (!nom || nom.includes('..') || /[\\/:*?"<>|\x00-\x1f\x7f]|^\s|[.\s]$/.test(nom)) {
  console.error(`nom invalide : « ${nom} ». Sans / \\ : * ? " < > | ni « .. », sans espace au début, sans point ni espace à la fin.`);
  process.exit(1);
}
const liv = path.join(dir, 'livrable');
const video = path.join(liv, 'video.mp4');
if (!fs.existsSync(video)) throw new Error(`pas de ${video}`);

// Prêt à poster ? Sinon rien n'est copié ni envoyé (sauf --forcer).
const ecarts = controler(dir);
if (ecarts.length && !forcer) {
  console.error(`Livrable pas prêt à poster :\n- ${ecarts.join('\n- ')}\nRien n'a été copié. Corriger, ou relancer avec --forcer.`);
  process.exit(1);
}
if (ecarts.length) console.warn(`--forcer : publié malgré ${ecarts.length} écart(s) : ${ecarts.join(' ; ')}`);

// 0. Immich d'abord : clé lue et serveur joignable, sinon rien n'est copié (publication à moitié faite).
// Immich non configuré : on ne s'y connecte pas du tout, seule la copie est faite.
const cleFichier = path.join(os.homedir(), '.config/immich/api-key');
let key = '';
if (!IMMICH) console.log('Immich non configuré (immich.url de config.local.json ou IMMICH_URL) : publication Immich ignorée.');
else {
  key = (() => { try { return fs.readFileSync(cleFichier, 'utf8').trim(); } catch { return ''; } })();
  if (!key) { console.error(`Clé API Immich absente ou vide (${cleFichier}). Rien n'a été copié.`); process.exit(1); }
  try {
    const r = await fetch(IMMICH + '/api/server/ping', { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`réponse ${r.status}`);
  } catch (e) {
    console.error(`Immich injoignable (${IMMICH}/api/server/ping) : ${e.cause?.code || e.message}. Rien n'a été copié.`);
    process.exit(1);
  }
}

// 1. Copie du livrable sur le NAS
const dest = path.join(NAS, 'livrables', nom);
// Les fichiers en trop ne partent qu'après la copie : si elle échoue, rien n'est perdu.
// Windows et le NAS ignorent la casse : « Video.mp4 » et « video.mp4 » sont le même fichier.
const memeNom = (n) => n.normalize('NFC').toLowerCase();
const remplace = (src, dst) => {
  const dossier = fs.statSync(src).isDirectory(), avant = fs.lstatSync(dst, { throwIfNoEntry: false });
  // Un lien est retiré, jamais suivi : sa cible n'est pas à nous.
  if (avant && (avant.isSymbolicLink() || avant.isDirectory() !== dossier)) fs.rmSync(dst, { recursive: true });
  if (!dossier) { fs.copyFileSync(src, dst); return; }
  fs.mkdirSync(dst, { recursive: true });
  const anciens = fs.readdirSync(dst), deja = new Map(anciens.map((n) => [memeNom(n), n])), locaux = fs.readdirSync(src);
  for (const n of locaux) remplace(path.join(src, n), path.join(dst, deja.get(memeNom(n)) ?? n));
  const attendus = new Set(locaux.map(memeNom));
  for (const n of anciens) if (!attendus.has(memeNom(n)) || deja.get(memeNom(n)) !== n) fs.rmSync(path.join(dst, n), { recursive: true, force: true });
};
remplace(liv, dest);
console.log(`NAS : ${dest}`);

// 1 bis. Copie du projet (sans livrable ni fichiers temporaires) dans projets/<série>/<prise>, pour la page de relecture du NAS.
// Fichier déjà présent avec même taille et date : pas recopié (le rush fait plusieurs Go).
// projet/montage.fcproj (FilmCraft) part avec : ses chemins sont relatifs, il s'ouvre depuis le NAS avec le rush à côté.
// Exclusions : fichiers temporaires, plus les caches et rendus ignorés par .gitignore (régénérables, souvent lourds).
// Le rush (.mp4) reste copié, bien qu'ignoré par Git : la page de relecture du NAS en a besoin.
const SKIP = new Set(['.plans', '.morceaux', '.controle', '.filmcraft', 'livrable', 'cand', 'rendu.mp4', 'montage.mp4', 'node_modules',
  '.hyperframes', 'renders', '.thumbnails', 'habillage.mov']);
const ignore = (nom) => SKIP.has(nom) || /^\..*\.fcproj\.lock$/.test(nom);
const projDest = path.join(NAS, 'projets', path.basename(path.dirname(dir)), path.basename(dir));
let copies = 0;
const sync = (src, dst) => {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (ignore(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { sync(s, d); continue; }
    const a = fs.statSync(s), b = fs.existsSync(d) ? fs.statSync(d) : null;
    if (b && b.size === a.size && Math.abs(b.mtimeMs - a.mtimeMs) < 2000) continue;
    fs.copyFileSync(s, d); fs.utimesSync(d, a.atime, a.mtime); copies++;
  }
};
sync(dir, projDest);
console.log(`Projet : ${projDest} (${copies} fichier(s) copié(s))`);
if (fs.existsSync(path.join(dir, 'projet', 'montage.fcproj'))) console.log(`FilmCraft : ${path.join(projDest, 'projet', 'montage.fcproj')}`);

// 2. Envoi dans Immich
if (!IMMICH) process.exit(0);
const api = async (p, opt = {}) => {
  const r = await fetch(IMMICH + '/api' + p, { ...opt, headers: { 'x-api-key': key, ...(opt.json ? { 'content-type': 'application/json' } : {}), ...opt.headers }, body: opt.json ? JSON.stringify(opt.json) : opt.body });
  if (!r.ok) throw new Error(`${p} → ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
};

const st = fs.statSync(video);
const legende = fs.existsSync(path.join(liv, 'legende.txt')) ? fs.readFileSync(path.join(liv, 'legende.txt'), 'utf8').trim() : '';
const fd = new FormData();
fd.append('deviceAssetId', `video-ia-${nom}-${st.size}`);
fd.append('deviceId', 'video-ia');
fd.append('fileCreatedAt', st.mtime.toISOString());
fd.append('fileModifiedAt', st.mtime.toISOString());
fd.append('assetData', await fs.openAsBlob(video, { type: 'video/mp4' }), `${nom}.mp4`);
const up = await api('/assets', { method: 'POST', body: fd });
console.log(`Immich : ${up.status} (${up.id})`);
if (legende) await api(`/assets/${up.id}`, { method: 'PUT', json: { description: legende } });

let album = (await api('/albums')).find((a) => a.albumName === ALBUM);
if (!album) album = await api('/albums', { method: 'POST', json: { albumName: ALBUM, description: 'Vidéos montées, prêtes à partager par lien public' } });
await api(`/albums/${album.id}/assets`, { method: 'PUT', json: { ids: [up.id] } });
console.log(`Album « ${ALBUM} » : ${album.id}`);
