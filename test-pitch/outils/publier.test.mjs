// Tests de publier.mjs sans NAS ni Immich : NAS = dossier temporaire, Immich injoignable, dossier personnel vide.
// Lancer depuis la racine : node --test "test-pitch/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const OUTIL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'publier.mjs');

// Prise avec un livrable, NAS vide et environnement isolé (aucune vraie clé, aucun vrai serveur).
function contexte() {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-prise-')), 'prise-test');
  fs.mkdirSync(path.join(dir, 'livrable'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ titre: 'Test', rush: 'rush.mp4' }));
  fs.writeFileSync(path.join(dir, 'livrable', 'video.mp4'), 'video');
  const nas = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-nas-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-home-'));
  // VIDEO_IA_CONFIG vers un fichier absent : le vrai config.local.json (vrai NAS, vrai Immich) n'est jamais lu.
  const env = { ...process.env, VIDEO_IA_CONFIG: path.join(home, 'absent.json'), VIDEO_IA: nas, IMMICH_URL: 'http://127.0.0.1:9', HOME: home, USERPROFILE: home };
  return { dir, nas, home, env, publier: (...args) => spawnSync(process.execPath, [OUTIL, dir, ...args, '--forcer'], { env, encoding: 'utf8' }) };
}
const contenu = (d) => fs.readdirSync(d, { recursive: true });

test('nom avec /, \\ ou .. : refusé avant toute copie', () => {
  for (const nom of ['a/b', 'a\\b', '..', '../livrables-x', 'x..y/..']) {
    const c = contexte();
    const r = c.publier(nom);
    assert.notEqual(r.status, 0, nom);
    assert.match(r.stderr, /nom invalide/i, nom);
    assert.deepEqual(contenu(c.nas), [], `${nom} : copie faite`);
  }
});

test('nom invalide pour un dossier direct : refusé sans toucher aux autres dossiers', () => {
  for (const nom of ['.', 'bad.', 'bad ', ' leading', 'a:b', 'a*b', 'a?b', 'a"b', 'a<b', 'a>b', 'a|b', 'a\nb', 'VOISIN~1', 'NUL', 'com1.txt', '.cache']) {
    const c = contexte();
    fs.mkdirSync(path.join(c.nas, 'livrables', 'voisin'), { recursive: true });
    fs.writeFileSync(path.join(c.nas, 'livrables', 'voisin', 'garde.txt'), 'garde');
    const r = c.publier(nom);
    assert.notEqual(r.status, 0, JSON.stringify(nom));
    assert.match(r.stderr, /nom invalide/i, JSON.stringify(nom));
    assert.equal(fs.readFileSync(path.join(c.nas, 'livrables', 'voisin', 'garde.txt'), 'utf8'), 'garde');
  }
});

test('publication remplace le livrable : fichiers exacts, types mis à jour, autres dossiers gardés', () => {
  const c = contexte();
  c.env.IMMICH_URL = '';
  const dest = path.join(c.nas, 'livrables', 'essai');
  fs.mkdirSync(path.join(dest, 'en-trop'), { recursive: true });
  fs.writeFileSync(path.join(dest, 'ancien.txt'), 'ancien');
  fs.writeFileSync(path.join(dest, 'type-fichier'), 'ancien');
  fs.mkdirSync(path.join(dest, 'type-dossier'));
  fs.mkdirSync(path.join(c.nas, 'livrables', 'voisin'));
  fs.writeFileSync(path.join(c.nas, 'livrables', 'voisin', 'garde.txt'), 'garde');
  fs.mkdirSync(path.join(c.dir, 'livrable', 'type-fichier'));
  fs.writeFileSync(path.join(c.dir, 'livrable', 'type-fichier', 'nouveau.txt'), 'nouveau');
  fs.writeFileSync(path.join(c.dir, 'livrable', 'type-dossier'), 'fichier');
  const r = c.publier('essai');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(contenu(dest).sort(), ['type-dossier', 'type-fichier', path.join('type-fichier', 'nouveau.txt'), 'video.mp4'].sort());
  assert.equal(fs.readFileSync(path.join(dest, 'type-dossier'), 'utf8'), 'fichier');
  assert.equal(fs.readFileSync(path.join(c.nas, 'livrables', 'voisin', 'garde.txt'), 'utf8'), 'garde');
});

test('nom de fichier dont la casse ou les accents changent : une seule version, la locale', () => {
  const c = contexte();
  c.env.IMMICH_URL = '';
  const dest = path.join(c.nas, 'livrables', 'essai');
  fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(path.join(dest, 'Video.mp4'), 'ancienne casse');
  fs.writeFileSync(path.join(c.dir, 'livrable', 'video.mp4'), 'video');
  fs.writeFileSync(path.join(dest, 'café.txt'), 'ancienne forme');
  fs.writeFileSync(path.join(c.dir, 'livrable', 'cafe\u0301.txt'), 'nouvelle forme');
  const r = c.publier('essai');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(dest).sort(), ['cafe\u0301.txt', 'video.mp4']);
  assert.equal(fs.readFileSync(path.join(dest, 'video.mp4'), 'utf8'), 'video');
});

test('un lien dans la destination est retiré, sa cible reste', () => {
  const c = contexte();
  c.env.IMMICH_URL = '';
  const dest = path.join(c.nas, 'livrables', 'essai'), ailleurs = path.join(c.home, 'ailleurs');
  fs.mkdirSync(dest, { recursive: true });
  for (const n of ['en-trop', 'sous']) {
    fs.mkdirSync(path.join(ailleurs, n), { recursive: true });
    fs.writeFileSync(path.join(ailleurs, n, 'garde.txt'), 'garde');
    fs.symlinkSync(path.join(ailleurs, n), path.join(dest, n), 'junction');
  }
  fs.mkdirSync(path.join(c.dir, 'livrable', 'sous'));
  fs.writeFileSync(path.join(c.dir, 'livrable', 'sous', 'a.txt'), 'a');
  const r = c.publier('essai');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(contenu(dest).sort(), ['sous', path.join('sous', 'a.txt'), 'video.mp4'].sort());
  for (const n of ['en-trop', 'sous']) assert.deepEqual(fs.readdirSync(path.join(ailleurs, n)), ['garde.txt'], n);
});

// Lance publier.mjs avec `fs.<fonction>` remplacée : simule un NAS coupé en route.
const avecPanne = (c, code) => {
  const panne = path.join(c.home, 'panne.mjs');
  fs.writeFileSync(panne, `import fs from 'node:fs';\n${code}`);
  return spawnSync(process.execPath, ['--import', pathToFileURL(panne).href, OUTIL, c.dir, 'essai', '--forcer'], { env: { ...c.env, IMMICH_URL: '' }, encoding: 'utf8' });
};
const PANNES = {
  'copie coupée au milieu': "import path from 'node:path'; fs.cpSync = (a, b) => { fs.mkdirSync(b); fs.writeFileSync(path.join(b, 'video.mp4'), 'moitié'); throw new Error('NAS coupé'); };",
  'échange refusé': "const r = fs.renameSync; fs.renameSync = (a, b) => { if (a.endsWith('.nouveau')) throw new Error('NAS coupé'); r(a, b); };",
};
test('panne pendant la publication : ancien livrable intact, relance complète', () => {
  for (const [nom, code] of Object.entries(PANNES)) {
    const c = contexte(), dest = path.join(c.nas, 'livrables', 'essai');
    fs.mkdirSync(path.join(dest, 'aa'), { recursive: true });
    fs.writeFileSync(path.join(dest, 'aa', 'vieux.txt'), 'vieux');
    fs.writeFileSync(path.join(dest, 'video.mp4'), 'ancienne');
    const r = avecPanne(c, code);
    assert.notEqual(r.status, 0, nom);
    assert.match(r.stderr, /NAS coupé/, nom);
    assert.deepEqual(contenu(dest).sort(), ['aa', path.join('aa', 'vieux.txt'), 'video.mp4'], nom);
    assert.equal(fs.readFileSync(path.join(dest, 'video.mp4'), 'utf8'), 'ancienne', nom);
    c.env.IMMICH_URL = '';
    assert.equal(c.publier('essai').status, 0, nom);
    assert.deepEqual(contenu(path.join(c.nas, 'livrables')).sort(), ['essai', path.join('essai', 'video.mp4')], nom);
  }
});

test('fichiers en lecture seule : une deuxième publication marche', () => {
  const c = contexte();
  c.env.IMMICH_URL = '';
  fs.chmodSync(path.join(c.dir, 'livrable', 'video.mp4'), 0o444);
  for (let i = 0; i < 2; i++) { const r = c.publier('essai'); assert.equal(r.status, 0, r.stderr); }
  assert.deepEqual(contenu(path.join(c.nas, 'livrables')).sort(), ['essai', path.join('essai', 'video.mp4')]);
});

test('destination qui est un lien : le lien est remplacé, sa cible reste', () => {
  const c = contexte(), cible = path.join(c.home, 'cible');
  c.env.IMMICH_URL = '';
  fs.mkdirSync(cible); fs.writeFileSync(path.join(cible, 'garde.txt'), 'garde');
  fs.mkdirSync(path.join(c.nas, 'livrables'));
  fs.symlinkSync(cible, path.join(c.nas, 'livrables', 'essai'), 'junction');
  const r = c.publier('essai');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(cible), ['garde.txt']);
  assert.deepEqual(contenu(path.join(c.nas, 'livrables', 'essai')), ['video.mp4']);
});

test('nom sans séparateur ni .. : la publication suit son cours', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  await publierAsync(c, { IMMICH_URL: f.url }, 'ma-video.v2');
  f.close();
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'ma-video.v2', 'video.mp4')));
});

// Lancement asynchrone : le faux Immich de ce processus doit pouvoir répondre pendant la publication.
// Le livrable de test n'est pas une vraie vidéo : --forcer par défaut, le contrôle pret.mjs a ses propres tests.
const publierAsync = (c, env, nom = 'essai', forcer = true) => new Promise((ok) => {
  const p = spawn(process.execPath, [OUTIL, c.dir, nom, ...(forcer ? ['--forcer'] : [])], { env: { ...c.env, ...env } });
  let stderr = '', stdout = '';
  p.stderr.on('data', (d) => { stderr += d; });
  p.stdout.on('data', (d) => { stdout += d; });
  p.on('close', (status) => ok({ status, stderr, stdout }));
});
// Faux Immich en mémoire : `ping` = code de réponse de /api/server/ping ; un album, recherche partielle rendue une vidéo par page.
async function fauxImmich(ping) {
  let n = 0, seq = 0, failAdd = false, globalDeletes = 0;
  const assets = new Map(), album = new Set();
  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  const s = http.createServer(async (req, res) => {
    n++;
    if (req.url === '/api/server/ping') return json(res, ping, { res: 'pong' });
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString();
    if (req.method === 'POST' && req.url === '/api/assets') {
      const originalFileName = /filename="([^"]+)"/.exec(raw)?.[1];
      const start = raw.indexOf('name="assetData"'), contenuVideo = raw.slice(raw.indexOf('\r\n\r\n', start) + 4).split('\r\n--')[0];
      const same = [...assets.values()].find((a) => a.contenu === contenuVideo);
      if (same) return json(res, 201, { status: 'duplicate', id: same.id });
      const id = `asset-${++seq}`; assets.set(id, { id, originalFileName, contenu: contenuVideo });
      return json(res, 201, { status: 'created', id });
    }
    if (req.method === 'GET' && req.url === '/api/albums') return json(res, 200, [{ id: 'album-1', albumName: 'Montages finis' }]);
    if (req.method === 'PUT' && req.url === '/api/albums/album-1/assets') {
      const ids = JSON.parse(raw).ids;
      if (failAdd) return json(res, 200, ids.map((id) => ({ id, success: false, error: 'failed' })));
      return json(res, 200, ids.map((id) => { const duplicate = album.has(id); album.add(id); return { id, success: !duplicate, error: duplicate ? 'duplicate' : null }; }));
    }
    if (req.method === 'POST' && req.url === '/api/search/metadata') {
      const q = JSON.parse(raw), matches = [...(q.albumIds?.[0] === 'album-1' ? album : assets.keys())].map((id) => assets.get(id)).filter((a) => a?.originalFileName.includes(q.originalFileName));
      const page = q.page || 1, items = matches.slice(page - 1, page);
      return json(res, 200, { assets: { items, nextPage: page < matches.length ? String(page + 1) : null } });
    }
    if (req.method === 'DELETE' && req.url === '/api/albums/album-1/assets') {
      const ids = JSON.parse(raw).ids;
      return json(res, 200, ids.map((id) => album.delete(id) ? { id, success: true } : { id, success: false, error: 'not_found' }));
    }
    const un = assets.get(req.url.replace('/api/assets/', ''));
    if (un && req.method === 'GET') return json(res, 200, un);
    if (un && req.method === 'PUT') { Object.assign(un, JSON.parse(raw)); return json(res, 200, un); }
    if (req.method === 'DELETE' && req.url === '/api/assets') globalDeletes++;
    return json(res, 500, {});
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, requetes: () => n, album: () => [...album].map((id) => assets.get(id)), video: (texte) => [...assets.values()].find((a) => a.contenu === texte), echouerAjout: (v) => { failAdd = v; }, suppressionsGlobales: () => globalDeletes, close: () => { s.closeAllConnections(); s.close(); } };
}
const cle = (c, valeur) => { fs.mkdirSync(path.join(c.home, '.config', 'immich'), { recursive: true }); fs.writeFileSync(path.join(c.home, '.config', 'immich', 'api-key'), valeur); };

test('clé API absente ou vide : message clair, aucune copie', async () => {
  for (const valeur of [null, '', '  \n']) {
    const c = contexte();
    if (valeur !== null) cle(c, valeur);
    const r = await publierAsync(c);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /clé API Immich/i);
    assert.doesNotMatch(r.stderr, /ENOENT|at file:/);
    assert.deepEqual(contenu(c.nas), []);
  }
});

test('Immich en erreur ou injoignable : message clair, aucune copie', async () => {
  const f = await fauxImmich(503);
  for (const url of [f.url, 'http://127.0.0.1:9']) {
    const c = contexte();
    cle(c, 'abc');
    const r = await publierAsync(c, { IMMICH_URL: url });
    assert.notEqual(r.status, 0, url);
    assert.match(r.stderr, /Immich/, url);
    assert.doesNotMatch(r.stderr, /at file:|TypeError/, url);
    assert.deepEqual(contenu(c.nas), [], url);
  }
  f.close();
});

test('Immich répond au ping : les copies commencent', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  await publierAsync(c, { IMMICH_URL: f.url });
  f.close();
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'essai', 'video.mp4')));
});

test('copie du projet : caches et rendus ignorés par Git restent hors du NAS', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  const ecrire = (rel) => { const p = path.join(c.dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x'); };
  const ignores = ['.hyperframes/cache.json', 'renders/essai.mp4', '.thumbnails/0001.jpg', 'habillage.mov', 'projet/habillage.mov', 'projet/.montage.fcproj.lock'];
  const gardes = ['config.json', 'notes.md', 'projet/montage.fcproj', 'rush.mp4'];
  [...ignores, ...gardes].forEach(ecrire);
  await publierAsync(c, { IMMICH_URL: f.url });
  f.close();
  const projet = path.join(c.nas, 'projets', path.basename(path.dirname(c.dir)), path.basename(c.dir));
  for (const rel of ignores) assert.ok(!fs.existsSync(path.join(projet, rel)), `${rel} copié`);
  for (const rel of gardes) assert.ok(fs.existsSync(path.join(projet, rel)), `${rel} absent`);
});

test('Immich non configuré : copie faite, publication Immich ignorée, sans clé ni connexion', async () => {
  const c = contexte();
  const r = await publierAsync(c, { IMMICH_URL: '' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /publication Immich ignorée/);
  assert.doesNotMatch(r.stderr, /Immich|clé/i);
  assert.ok(fs.existsSync(path.join(c.nas, 'livrables', 'essai', 'video.mp4')));
});

test('config.local.json : dossier de travail et Immich lus dans le fichier', async () => {
  const c = contexte();
  const autre = fs.mkdtempSync(path.join(os.tmpdir(), 'video-ia-travail-'));
  const cfg = path.join(c.home, 'config.local.json');
  fs.writeFileSync(cfg, JSON.stringify({ dossierTravail: autre }));
  const r = await publierAsync(c, { VIDEO_IA_CONFIG: cfg, IMMICH_URL: '' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(autre, 'livrables', 'essai', 'video.mp4')));
  assert.deepEqual(contenu(c.nas), []);
});

test('livrable pas prêt à poster, sans --forcer : écarts affichés, rien copié ni envoyé', async () => {
  const f = await fauxImmich(200);
  const c = contexte();
  cle(c, 'abc');
  const r = await publierAsync(c, { IMMICH_URL: f.url }, 'essai', false);
  f.close();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pas prêt à poster/);
  assert.match(r.stderr, /video\.mp4 illisible|cover\.png manquant/);
  assert.deepEqual(contenu(c.nas), []);
  assert.equal(f.requetes(), 0, 'Immich contacté');
});

// Publie `contenu` sous `nom` dans un faux Immich ; rend aussi l'album, « nom:contenu ».
async function album(t) {
  const f = await fauxImmich(200), c = contexte();
  t.after(() => f.close());
  cle(c, 'abc');
  const publie = async (nom, texte, legende = '') => {
    fs.writeFileSync(path.join(c.dir, 'livrable', 'video.mp4'), texte);
    fs.writeFileSync(path.join(c.dir, 'livrable', 'legende.txt'), legende);
    return publierAsync(c, { IMMICH_URL: f.url }, nom);
  };
  return { f, publie, contenu: () => f.album().map((a) => `${a.originalFileName}:${a.contenu}`) };
}

test('réexport sous le même nom : la nouvelle version remplace l’ancienne dans l’album, rien d’autre ne bouge', async (t) => {
  const { f, publie, contenu } = await album(t);
  await publie('aa', 'autre nom'); // trouvé par la recherche partielle, en première page
  await publie('a', 'premier');
  const r = await publie('a', 'second');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /retirées de l'album : 1 /);
  assert.deepEqual(contenu(), ['aa.mp4:autre nom', 'a.mp4:second']);
  assert.equal(f.suppressionsGlobales(), 0);
});

test('même contenu republié, puis retour à une ancienne version : un seul élément, le bon', async (t) => {
  const { f, publie, contenu } = await album(t);
  for (const v of ['un', 'deux', 'deux', 'un']) {
    const r = await publie('essai', v);
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /Pas retirées/);
    assert.deepEqual(contenu(), [`essai.mp4:${v}`]);
  }
  assert.equal(f.suppressionsGlobales(), 0);
});

test('contenu déjà dans Immich sous un autre nom : échec clair, album et légende inchangés', async (t) => {
  const { f, publie, contenu } = await album(t);
  await publie('b', 'vieux');
  await publie('a', 'x', 'légende de a');
  await publie('a', 'y'); // « x » n'est plus dans l'album, mais reste dans Immich
  const r = await publie('b', 'x', 'légende de b');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /déjà cette vidéo sous le nom « a\.mp4 »/);
  assert.deepEqual(contenu(), ['b.mp4:vieux', 'a.mp4:y']);
  assert.equal(f.video('x').description, 'légende de a');
});

test('même vidéo dans la corbeille d’Immich : échec clair, album inchangé', async (t) => {
  const { f, publie, contenu } = await album(t);
  await publie('essai', 'un');
  await publie('essai', 'deux');
  f.video('un').isTrashed = true;
  const r = await publie('essai', 'un');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /corbeille/);
  assert.deepEqual(contenu(), ['essai.mp4:deux']);
});

test('ajout à l’album refusé : l’ancienne version reste', async (t) => {
  const { f, publie, contenu } = await album(t);
  await publie('essai', 'ancien');
  f.echouerAjout(true);
  const r = await publie('essai', 'nouveau');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pas ajouté la vidéo à l'album/);
  assert.deepEqual(contenu(), ['essai.mp4:ancien']);
});
