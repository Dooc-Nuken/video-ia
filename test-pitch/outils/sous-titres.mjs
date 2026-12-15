// Blocs de sous-titres et typographie française. Utilisé par build.mjs (captions.json, sous-titres.srt, habillage HyperFrames).
// Entrée : mots affichés { text, start, end, i } (mots coupés déjà retirés). Sortie : blocs = tableaux de mots.
export const FINE = ' '; // espace insécable fine

export const SMALL = new Set(['de', 'la', 'le', 'les', 'et', 'ou', 'que', 'qui', 'un', 'une', 'des', 'du', 'à', 'au', 'aux', 'en', 'pour', 'je', 'tu', 'il', 'elle', 'on', 'ce', 'ma', 'ta', 'sa', 'mon', 'ton', 'son', 'mes', 'tes', 'ses', 'ces', 'cette', 'se', 'me', 'te', 'ne', 'dans', 'sur', 'par', 'avec', 'nous', 'vous', 'si', 'parce', 'mais', 'car', 'donc', 'puis', "j'en", "j'ai", "c'est", "qu'un", "qu'une", "d'un", "d'une", 'y', 'a', 'est', 'sont', 'doit', 'autre', 'très', 'plus', 'tout', 'tous', 'lors', 'alors', 'où', 'comme']);
// Mot nu : minuscules, apostrophe droite, sans ponctuation ni guillemets (comparaisons, mots-clés).
export const bare = (x) => x.toLowerCase().replace(/’/g, "'").replace(new RegExp(`[${FINE}«»"]`, 'g'), '').replace(/[.,!?;:…]/g, '');
export const endsSentence = (x) => /[.!?…][»"]?$/.test(x);
const endsComma = (x) => /,$/.test(x);
const PONCT = /^[.,!?;:…»"]+$/;

// Typographie d'un mot : apostrophe courbe, guillemets « » avec fine insécable, fine insécable avant ? ! : ;
export function typo(mot) {
  let t = mot.replace(/'/g, '’');
  t = t.replace(/^"+/, `«${FINE}`).replace(/"+([.,!?;:…]*)$/, `${FINE}»$1`);
  t = t.replace(/^«\s*/, `«${FINE}`).replace(/\s*»/, `${FINE}»`);
  // seulement en fin de mot (avant un » éventuel) : « https://… » ou « 10:30 » restent intacts
  t = t.replace(new RegExp(`([^\\s${FINE}])\\s*([?!:;]+)(${FINE}»)?$`), `$1${FINE}$2$3`);
  return t;
}

// Une ponctuation transcrite comme mot à part (« ? ») rejoint le mot d'avant : aucun bloc ne commence par elle.
export function collerPonctuation(mots) {
  const out = [];
  for (const w of mots) {
    if (PONCT.test(w.text) && out.length) { const p = out.at(-1); out[out.length - 1] = { ...p, text: p.text + w.text, end: Math.max(p.end, w.end) }; }
    else out.push({ ...w });
  }
  return out;
}

// Mots gardés : sans les mots coupés (config.cuts : [début, fin, raison], index de mots inclus).
export function garder(words, cuts = []) {
  const removed = new Set();
  for (const [a, b] of cuts) for (let i = a; i <= b; i++) removed.add(i);
  return words.map((w, i) => ({ ...w, i })).filter((w) => !removed.has(w.i));
}

// Mots affichés, en temps du montage. fixes : { index: texte } ; texte vide = mot retiré, son temps va au mot d'avant.
// toOut(t) : temps du rush → temps du montage (null si hors montage).
export function afficher(kept, fixes = {}, toOut) {
  const disp = [];
  for (const w of kept) {
    const fix = fixes[String(w.i)];
    const text = fix !== undefined ? fix : w.text;
    const s = toOut(w.start), e = toOut(w.end);
    if (s === null) continue;
    if (text === '') { if (disp.length) disp[disp.length - 1].end = e ?? disp[disp.length - 1].end; continue; }
    disp.push({ text, start: s, end: e ?? s + 0.2, i: w.i });
  }
  return disp;
}

export const MAXW = 3, MAXC = 20;
// Fin de phrase proche : un bloc plein s'étend jusqu'à elle (2 mots au plus, MAXC_FIN caractères au plus).
const FIN_PROCHE = 2, MAXC_FIN = 30;

// Forme les blocs (règles de montage-reel : 3 mots, 20 caractères, jamais un petit mot en fin de bloc,
// jamais un mot seul en fin de phrase), puis applique la typographie à chaque mot.
export function former(mots) {
  const disp = collerPonctuation(mots);
  const groups = [];
  let g = [];
  const close = () => { if (g.length) groups.push(g); g = []; };
  for (let k = 0; k < disp.length; k++) {
    const w = disp[k];
    g.push(w);
    const next = disp[k + 1];
    if (!next) { close(); break; }
    // mots restants jusqu'à la fin de phrase
    let rest = 0, restChars = 0;
    for (let j = k + 1; j < disp.length; j++) { rest++; restChars += disp[j].text.length + 1; if (endsSentence(disp[j].text)) break; }
    const chars = g.map((x) => x.text).join(' ').length;
    const pause = next.start - w.end >= 0.5;
    if (endsSentence(w.text)) { close(); continue; }
    if (rest === 1) continue; // ne jamais laisser un mot seul en fin de phrase : on l'embarque
    // fin de phrase à 2 mots : le bloc va jusqu'à elle plutôt que de couper au milieu, s'il reste court
    if (rest <= FIN_PROCHE && !pause && endsSentence(disp[k + rest].text) && chars + restChars <= MAXC_FIN) continue;
    if (endsComma(w.text) && rest >= 2) {
      // ne laisse jamais un mot seul après une virgule : couper seulement si le morceau suivant fait ≥ 2 mots
      let seg = 0; for (let j = k + 1; j < disp.length; j++) { seg++; if (endsComma(disp[j].text) || endsSentence(disp[j].text)) break; }
      if (seg >= 2 && g.length >= 2) { close(); continue; }
    }
    if (g.length >= MAXW || chars >= MAXC || pause) {
      // ne termine jamais un bloc sur un petit mot : reporter les petits mots de fin au bloc suivant ;
      // un bloc fait seulement de petits mots ne se ferme pas, il continue (au pire 5 mots)
      let cut = g.length;
      while (cut > 0 && SMALL.has(bare(g[cut - 1].text))) cut--;
      if (cut === 0) { if (g.length < 5) continue; cut = g.length; }
      const carry = g.splice(cut); close(); g.push(...carry);
    }
  }
  // Garde-fou : bloc final d'un seul petit mot → fusion avec le précédent (même phrase)
  for (let n = groups.length - 1; n > 0; n--) {
    const gg = groups[n];
    if (gg.length === 1 && SMALL.has(bare(gg[0].text)) && !endsSentence(groups[n - 1].at(-1).text)) { groups[n - 1].push(...gg); groups.splice(n, 1); }
  }
  for (const gg of groups) for (const w of gg) w.text = typo(w.text);
  return groups;
}

// Texte d'un bloc (SRT, captions.json).
export const texte = (bloc) => bloc.map((w) => w.text).join(' ');
