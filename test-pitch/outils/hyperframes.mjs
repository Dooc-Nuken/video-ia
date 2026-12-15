// HyperFrames installé par le dépôt (version fixée dans package.json, `npm install` une fois), télémétrie coupée.
// Pas de `npx --yes` : rien n'est téléchargé pendant un montage, il tourne hors ligne.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ENV_HF = { HYPERFRAMES_NO_TELEMETRY: '1' };

// Script d'entrée de la version installée (node_modules/hyperframes), ou null.
export function binaire(racine = RACINE) {
  const pj = path.join(racine, 'node_modules', 'hyperframes', 'package.json');
  if (!fs.existsSync(pj)) return null;
  const { bin } = JSON.parse(fs.readFileSync(pj, 'utf8'));
  const rel = typeof bin === 'string' ? bin : bin?.hyperframes;
  return rel ? path.join(path.dirname(pj), rel) : null;
}

// Commande complète : node <bin> <args>, environnement avec HYPERFRAMES_NO_TELEMETRY=1. Pas de shell : chemins passés tels quels.
export function commande(args, { env = process.env, bin = binaire() } = {}) {
  if (!bin) throw new Error("HyperFrames n'est pas installé : lancer `npm install` à la racine du dépôt (version fixée dans package.json).");
  return { cmd: process.execPath, args: [bin, ...args], env: { ...env, ...ENV_HF } };
}

// Lance HyperFrames (options d'execFileSync : stdio, encoding…).
export function hyperframes(args, opts = {}) {
  const c = commande(args, { env: opts.env });
  return execFileSync(c.cmd, c.args, { maxBuffer: 1 << 26, ...opts, env: c.env });
}
