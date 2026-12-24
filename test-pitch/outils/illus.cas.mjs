// Une illustration de chaque type, avec ses variantes. Référence : illus.attendu.json.
const at = (i) => i * 0.5;
export const CAS = {
  photo: { kind: 'photo', src: 'assets/a.jpg', t0: 1, t1: 3.25 },
  vocal: { kind: 'vocal', src: 'assets/a.jpg', t0: 1, t1: 4 },
  'vocal court': { kind: 'vocal', src: 'assets/a.jpg', t0: 0, t1: 0.4 },
  clip: { kind: 'clip', src: 'assets/clips/a.mp4', clipDur: 10, t0: 1, t1: 3 },
  'clip ralenti, départ et cadrage': { kind: 'clip', src: 'assets/clips/a.mp4', clipDur: 3, start: 1.5, pos: '30% 50%', t0: 1.2345, t1: 4 },
  texte: { kind: 'texte', big: 'Titre', t0: 1, t1: 3 },
  'texte complet, échappé': { kind: 'texte', kicker: 'A & B', big: '<i>Un</i><br>deux\ntrois', mid: 'L\'"essai"', steps: [4], t0: 1, t1: 3 },
  'texte, mid sans steps': { kind: 'texte', big: 'Titre', mid: 'Suite', t0: 1, t1: 3 },
  'texte, step avant le début': { kind: 'texte', big: 'Titre', mid: 'Suite', steps: [0], t0: 1, t1: 3 },
  voix: { kind: 'voix', t0: 1, t1: 3 },
  noms: { kind: 'noms', steps: [1, 4, 5], t0: 1, t1: 3 },
  virement: { kind: 'virement', t0: 1, t1: 3 },
  regle: { kind: 'regle', steps: [4], t0: 1, t1: 3 },
  appel: { kind: 'appel', steps: [1, 4, 5], t0: 1, t1: 3 },
};
export const rendus = (render) => Object.fromEntries(Object.entries(CAS).map(([nom, x]) => [nom, render({ id: 'il0', at, ...x })]));
