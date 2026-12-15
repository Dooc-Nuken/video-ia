// Chemins passés aux commandes externes (npx, ffmpeg, timeline XML), quels que soient les caractères du chemin :
// espaces, apostrophes, accents, &, %, #, deux-points d'un lecteur Windows.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// npx sans shell. Sous Windows, npx est un .cmd que Node refuse de lancer sans shell :
// on lance npx-cli.js avec node, chaque argument reste un argument (pas de guillemets à ajouter).
export function commandeNpx(args) {
  const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');
  if (process.platform === 'win32' && fs.existsSync(cli)) return { cmd: process.execPath, args: [cli, ...args] };
  return { cmd: 'npx', args };
}
export const npx = (args, opts = {}) => { const c = commandeNpx(args); return execFileSync(c.cmd, c.args, { ...opts, shell: false }); };

// Ligne d'une liste de concaténation ffmpeg (-f concat) : l'apostrophe se ferme, s'échappe, se rouvre.
export const ligneConcat = (f) => `file '${f.replace(/\\/g, '/').replace(/'/g, `'\\''`)}'`;

// URL de fichier pour <pathurl> (FCP7 XML) : chaque caractère spécial encodé (espace, #, %, accents).
export const urlFichier = (f) => 'file://localhost' + pathToFileURL(path.resolve(f)).pathname;

// Valeur d'option dans un filtre ffmpeg (ex. ass=<chemin>) : deux niveaux d'échappement,
// celui de l'option (\ ' :) puis celui du graphe de filtres (\ ' [ ] , ;).
export const valeurFiltre = (v) => v.replace(/[\\':]/g, '\\$&').replace(/[\\'[\],;]/g, '\\$&');
