// Range un montage fini : copie livrable/ sur le NAS et envoie video.mp4 dans l'album Immich « Montages finis ».
// Usage : node outils/publier.mjs <dossier-prise> [nom]
//   nom : nom du dossier sur le NAS et du fichier dans Immich (défaut : <dossier parent>-<prise>, ex. test-pitch-prise-180136)
// Clé API : ~/.config/immich/api-key. NAS : \\192.168.1.252\video-ia (compte dooc, enregistré par cmdkey).
// Sans risque à relancer : Immich reconnaît un doublon par sa somme de contrôle, la copie écrase le dossier du même nom.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const IMMICH = process.env.IMMICH_URL || 'http://192.168.1.111:2283';
const NAS = process.env.VIDEO_IA_NAS || '//192.168.1.252/video-ia';
const ALBUM = 'Montages finis';

const dir = path.resolve(process.argv[2] || '.');
const nom = process.argv[3] || `${path.basename(path.dirname(dir))}-${path.basename(dir)}`;
const liv = path.join(dir, 'livrable');
const video = path.join(liv, 'video.mp4');
if (!fs.existsSync(video)) throw new Error(`pas de ${video}`);

// 1. Copie du livrable sur le NAS
const dest = path.join(NAS, 'livrables', nom);
fs.cpSync(liv, dest, { recursive: true });
console.log(`NAS : ${dest}`);

// 2. Envoi dans Immich
const key = fs.readFileSync(path.join(os.homedir(), '.config/immich/api-key'), 'utf8').trim();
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
if (!album) album = await api('/albums', { method: 'POST', json: { albumName: ALBUM, description: 'Vidéos montées, prêtes à partager (lien public via photos.example.com)' } });
await api(`/albums/${album.id}/assets`, { method: 'PUT', json: { ids: [up.id] } });
console.log(`Album « ${ALBUM} » : ${album.id}`);
