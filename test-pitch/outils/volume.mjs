// Lecture de la mesure de volume de ffmpeg (filtre ebur128=peak=true, sortie d'erreur).
// Renvoie { I (LUFS intégrés), TP (crête vraie, dBFS) } ; lève une erreur si la mesure est absente ou illisible.
export function lireEbur128(sortie) {
  const k = (sortie || '').lastIndexOf('Summary:');
  if (k < 0) throw new Error('mesure audio invalide : pas de ligne « Summary: » dans la sortie de ffmpeg (piste son absente ou illisible ?)');
  const summary = sortie.slice(k);
  const I = +(summary.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1];
  const TP = +(summary.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1];
  if (!Number.isFinite(I) || !Number.isFinite(TP)) throw new Error(`mesure audio invalide : I=${I}, TP=${TP}`);
  return { I, TP };
}
