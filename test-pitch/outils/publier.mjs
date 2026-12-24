// Range un montage fini : copie livrable/ dans le dossier de travail (NAS) et envoie video.mp4 dans l'album Immich.
// Usage : node outils/publier.mjs <dossier-prise> [nom] [--forcer]
//   Avant tout : contrôle « prêt à poster » (pret.mjs). Un écart arrête tout, sauf avec --forcer.
//   nom : nom du dossier de destination et du fichier dans Immich (défaut : <dossier parent>-<prise>, ex. test-pitch-prise-180136)
// Réglages (config.mjs) : dossierTravail, immich.url, immich.album. Sans immich.url : copie seule, envoi Immich ignoré.
// Clé API Immich : ~/.config/immich/api-key.
// Sans risque à relancer : le dossier du même nom est remplacé, et l'album ne garde que la dernière version de ce nom.
// Les versions d'avant sortent de l'album mais restent dans Immich : rien n'y est supprimé.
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
// Le nom devient un dossier du NAS, remplacé en entier, et un nom de fichier Immich : il doit désigner un sous-dossier
// direct de livrables/. « . » n'en est pas un ; Windows retire les points et espaces de la fin, et « LONGNO~1 » vise un autre dossier.
if (!nom || nom.includes('..') || /[\\/:*?"<>|\x00-\x1f\x7f]|^[.\s]|[.\s]$|~\d/.test(nom) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(nom)) {
  console.error(`nom invalide : « ${nom} ». Sans / \\ : * ? " < > | ni « .. » ni « ~1 », sans point ni espace au début ou à la fin, et pas un nom réservé par Windows (CON, NUL…).`);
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
// Copie complète à côté, puis échange : si la copie échoue, l'ancien livrable est intact. Aucun fichier d'avant ne reste.
const neuf = path.join(NAS, 'livrables', `.${nom}.nouveau`), ancien = path.join(NAS, 'livrables', `.${nom}.ancien`);
const jette = (d) => fs.rmSync(d, { recursive: true, force: true }); // un lien est retiré, sa cible reste
jette(neuf);
try { fs.cpSync(liv, neuf, { recursive: true }); } catch (e) { try { jette(neuf); } catch { /* NAS coupé : effacé la prochaine fois */ } throw e; }
const deja = !!fs.lstatSync(dest, { throwIfNoEntry: false });
if (deja) { jette(ancien); fs.renameSync(dest, ancien); }
try { fs.renameSync(neuf, dest); } catch (e) { if (deja) fs.renameSync(ancien, dest); throw e; }
try { jette(ancien); } catch (e) { console.warn(`Ancien livrable à effacer à la main : ${ancien} (${e.message})`); }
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
// Même contenu déjà envoyé sous un autre nom, ou jeté à la corbeille : Immich n'a pas créé d'élément pour `nom`.
// On s'arrête là : ni la légende ni l'album de l'autre vidéo ne doivent changer.
const connu = up.status === 'duplicate' ? await api(`/assets/${up.id}`) : null;
if (connu?.isTrashed) throw new Error('Copie sur le NAS faite, mais Immich a déjà cette vidéo dans sa corbeille : album inchangé. La restaurer ou vider la corbeille, puis relancer.');
if (connu && connu.originalFileName !== `${nom}.mp4`) throw new Error(`Copie sur le NAS faite, mais Immich a déjà cette vidéo sous le nom « ${connu.originalFileName} » : album inchangé.`);
if (legende) await api(`/assets/${up.id}`, { method: 'PUT', json: { description: legende } });

let album = (await api('/albums')).find((a) => a.albumName === ALBUM);
if (!album) album = await api('/albums', { method: 'POST', json: { albumName: ALBUM, description: 'Vidéos montées, prêtes à partager par lien public' } });
const ajout = await api(`/albums/${album.id}/assets`, { method: 'PUT', json: { ids: [up.id] } });
const refus = ajout.find((r) => !r.success && r.error !== 'duplicate'); // « duplicate » : déjà dans l'album
if (refus) throw new Error(`Immich n'a pas ajouté la vidéo à l'album « ${ALBUM} » : ${refus.error}`);
console.log(`Album « ${ALBUM} » : ${album.id}`);

// 3. Versions d'avant du même nom : retirées de l'album, une fois la nouvelle en place. La recherche d'Immich est partielle
// (« a.mp4 » trouve « aa.mp4 ») : on compare le nom entier.
const avant = [];
for (let page = 1; page;) {
  const { assets } = await api('/search/metadata', { method: 'POST', json: { albumIds: [album.id], originalFileName: `${nom}.mp4`, size: 1000, page } });
  avant.push(...assets.items.filter((a) => a.originalFileName === `${nom}.mp4` && a.id !== up.id).map((a) => a.id));
  page = +assets.nextPage || 0;
}
if (avant.length) {
  const rates = (await api(`/albums/${album.id}/assets`, { method: 'DELETE', json: { ids: avant } })).filter((r) => !r.success);
  console.log(`Versions d'avant retirées de l'album : ${avant.length - rates.length} (elles restent dans Immich)`);
  if (rates.length) console.warn(`Pas retirées de l'album : ${rates.map((r) => `${r.id} (${r.error})`).join(', ')}`);
}
