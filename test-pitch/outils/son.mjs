// Réglages de la voix : valeurs d'origine, remplacées par config.son. Lus par build.mjs (filtres ffmpeg) et rapport.mjs.
// Mêmes valeurs d'origine dans atelier-video/ui/reglages.js.
// graves : passe-haut (Hz) ; piece : creux à 320 Hz (dB) ; clarte : bosse à 3 kHz (dB) ; siffle : de-esser (0 = aucun) ;
// souffle : débruitage (dB, 0 = aucun).
export const SON_DEFAUT = { graves: 120, piece: 2.5, clarte: 4, siffle: 0.4, souffle: 0 };
export const reglagesSon = (cfg = {}) => ({ ...SON_DEFAUT, ...cfg.son });
