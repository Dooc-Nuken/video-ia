// Chemins passés aux commandes externes (ffmpeg, timeline XML), quels que soient les caractères du chemin :
// espaces, apostrophes, accents, &, %, #, deux-points d'un lecteur Windows.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Ligne d'une liste de concaténation ffmpeg (-f concat) : l'apostrophe se ferme, s'échappe, se rouvre.
export const ligneConcat = (f) => `file '${f.replace(/\\/g, '/').replace(/'/g, `'\\''`)}'`;

// URL de fichier pour <pathurl> (FCP7 XML) : chaque caractère spécial encodé (espace, #, %, accents).
export const urlFichier = (f) => 'file://localhost' + pathToFileURL(path.resolve(f)).pathname;

// Valeur d'option dans un filtre ffmpeg (ex. ass=<chemin>) : deux niveaux d'échappement,
// celui de l'option (\ ' :) puis celui du graphe de filtres (\ ' [ ] , ;).
export const valeurFiltre = (v) => v.replace(/[\\':]/g, '\\$&').replace(/[\\'[\],;]/g, '\\$&');
