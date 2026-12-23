// Réglages propres à une installation : dossier de travail, Immich, FilmCraft.
// Ordre : config.local.json (racine du dépôt, hors git), puis variables d'environnement, puis valeurs par défaut neutres.
// Sans rien de tout ça, le dépôt marche seul : dossier de travail local (travail/, hors git), pas d'Immich.
// Exemple commenté dans le README (section « Configurer ») : config.local.example.json.
// VIDEO_IA_CONFIG : autre fichier de config (les tests s'en servent pour ne jamais lire le vrai).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE_DEPOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Valeurs par défaut : rien sur le réseau.
const DEFAUTS = {
  dossierTravail: 'travail',
  immich: { url: '', album: 'Montages finis' },
  filmcraftCli: 'C:/Program Files/ArtCraft/FilmCraft/filmcraft-cli.exe',
  relecture: '',
  rushes: [],
};

// Lit la configuration. `fichier` et `env` sont paramétrables pour les tests.
export function chargerConfig({ fichier = process.env.VIDEO_IA_CONFIG || path.join(RACINE_DEPOT, 'config.local.json'), env = process.env } = {}) {
  let local = {};
  if (fs.existsSync(fichier)) {
    try { local = JSON.parse(fs.readFileSync(fichier, 'utf8')); }
    catch (e) { throw new Error(`${fichier} : JSON invalide (${e.message})`); }
  }
  const choisir = (...vals) => vals.find((v) => v !== undefined && v !== null && v !== '');
  const dossier = choisir(local.dossierTravail, env.VIDEO_IA, env.VIDEO_IA_NAS, DEFAUTS.dossierTravail);
  return {
    // Chemin relatif : relatif à la racine du dépôt. Chemin réseau (//serveur/partage) ou absolu : gardé tel quel.
    dossierTravail: path.isAbsolute(dossier) || /^[\\/]{2}/.test(dossier) ? dossier : path.join(RACINE_DEPOT, dossier),
    immich: {
      url: (choisir(local.immich?.url, env.IMMICH_URL) || DEFAUTS.immich.url).replace(/\/+$/, ''),
      album: choisir(local.immich?.album, env.IMMICH_ALBUM, DEFAUTS.immich.album),
    },
    filmcraftCli: choisir(local.filmcraftCli, env.FILMCRAFT_CLI, DEFAUTS.filmcraftCli),
    relecture: choisir(local.relecture, DEFAUTS.relecture),
    rushes: local.rushes || DEFAUTS.rushes,
  };
}

export const config = chargerConfig();
