// Silhouette en nuage de points à partir d'une vidéo détourée (hyperframes remove-background, .mov avec alpha).
// node points.mjs <detoure.mov> <sortie.mp4> [--fond F7FEF9] [--point 4A504C] [--n 24000] [--cadre x,y,l,h] [--audio fichier] [--ass fichier]
import { spawn, spawnSync } from 'node:child_process';
const [src, out, ...o] = process.argv.slice(2);
const opt = (k, d) => { const i = o.indexOf('--' + k); return i < 0 ? d : o[i + 1]; };
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const fond = hex(opt('fond', 'F7FEF9')), encre = hex(opt('point', '4A504C')), N = +opt('n', 24000);
const [cx, cy, cw, ch] = opt('cadre', '0,200,608,1080').split(',').map(Number);
const W = 1080, H = 1920, w = 270, h = 480, K = W / w, FPS = 30;
let g = 12345; const rnd = () => ((g = (g * 1664525 + 1013904223) >>> 0) / 4294967296);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());

// 1. Lecture en petit (270×480), alpha compris
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', src, '-vf', `crop=${cw}:${ch}:${cx}:${cy},scale=${w}:${h},format=rgba`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 - 1 }).stdout;
const P = w * h, F = Math.floor(raw.length / 4 / P);
if (!F) throw new Error('aucune image lue');
const A = [], Y = [];
for (let f = 0; f < F; f++) {
  const a = new Uint8Array(P), y = new Uint8Array(P);
  for (let i = 0, j = f * P * 4; i < P; i++, j += 4) { a[i] = raw[j + 3]; y[i] = .3 * raw[j] + .59 * raw[j + 1] + .11 * raw[j + 2]; }
  A.push(a); Y.push(y);
}
// 2. Masque stabilisé : un objet du décor qui clignote dans le masque (moins de 75 % du temps sur ±0,8 s) est retiré
const M = A.map((_, f) => {
  const m = new Float32Array(P), lo = Math.max(0, f - 24), hi = Math.min(F - 1, f + 24);
  for (let i = 0; i < P; i++) { let c = 0, n = 0; for (let t = lo; t <= hi; t += 3) { n++; if (A[t][i] > 128) c++; } m[i] = c / n >= .75 ? A[f][i] / 255 : 0; }
  return m;
});
// 3. Densité : plus c'est sombre, plus il y a de points ; les contours sont renforcés ; le bas s'efface
const D = M.map((m, f) => {
  const d = new Float32Array(P), y = Y[f];
  for (let r = 2; r < h - 2; r++) for (let c = 2; c < w - 2; c++) {
    const i = r * w + c; if (!m[i]) continue;
    const bord = Math.abs(y[i + 2] - y[i - 2]) + Math.abs(y[i + 2 * w] - y[i - 2 * w]);
    const sombre = Math.max(0, 1 - y[i] / 190);
    const contour = m[i - 2] * m[i + 2] * m[i - 2 * w] < .5 ? .35 : 0;
    const bas = Math.min(1, Math.max(.06, (h * .98 - r) / (h * .38)));
    d[i] = Math.min(1, m[i] * (.10 + .55 * sombre ** 1.5 + Math.min(.5, bord / 110) + contour)) * bas;
  }
  return d;
});
// 4. Mouvement par blocs de 10 px : les points suivent la tête et les épaules
const B = 10, bw = w / B, bh = h / B;
const ecart = Y.map((y, f) => { if (!f) return 0; let s = 0; for (let i = 0; i < P; i += 3) s += Math.abs(y[i] - Y[f - 1][i]); return s * 3 / P; });
const median = [...ecart].sort((a, b) => a - b)[F >> 1];
const coupe = ecart.map((e, f) => e > 1.5 && e > 1.8 * Math.max(ecart[f - 1] || 0, ecart[f + 1] || 0)); // saut d'une prise à l'autre : pas de suivi, les points se replacent
if (process.env.DEBUG) console.log(ecart.map((e, f) => f + ':' + e.toFixed(1)).join(' '));
console.log('coupes vues aux images', coupe.flatMap((c, f) => c ? [f] : []).join(', ') || 'aucune', '· écart médian', median.toFixed(2), 'max', Math.max(...ecart).toFixed(2));
const flux = f => {
  const v = new Float32Array(bw * bh * 2); if (!f || coupe[f]) return v;
  const p = Y[f - 1], q = Y[f];
  for (let b = 0; b < bw * bh; b++) {
    const x0 = (b % bw) * B, y0 = Math.floor(b / bw) * B; let best = 1e9, zero = 0, bx = 0, by = 0;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      let s = 0;
      for (let r = 0; r < B; r += 2) for (let c = 0; c < B; c += 2) {
        const X = x0 + c + dx, Z = y0 + r + dy; if (X < 0 || Z < 0 || X >= w || Z >= h) { s += 60; continue; }
        s += Math.abs(p[(y0 + r) * w + x0 + c] - q[Z * w + X]);
      }
      if (!dx && !dy) zero = s;
      if (s < best) { best = s; bx = dx; by = dy; }
    }
    if (zero - best > 60) { v[b * 2] = bx; v[b * 2 + 1] = by; }
  }
  return v;
};
// 5. Points persistants
const tirer = d => { for (let k = 0; k < 400; k++) { const x = rnd() * w, y = rnd() * h; if (d[(y | 0) * w + (x | 0)] > rnd()) return [x, y]; } return [-99, -99]; };
const pts = Array.from({ length: N }, () => {
  const [x, y] = tirer(D[0]), loin = rnd() < .07 ? 6 : .7;
  return { x, y, ox: gauss() * loin, oy: gauss() * loin, vie: rnd() * 40, age: 9, ph: rnd() * 6.28, sx: gauss() * 70, sy: gauss() * 70, t: 1.9 + rnd() * 1.7, r: .7 + rnd() * .6 };
});
const ass = opt('ass'), audio = opt('audio');
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', ...(audio ? ['-i', audio] : []),
  ...(ass ? ['-vf', `ass=${ass}`] : []), '-map', '0:v', ...(audio ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const vide = Buffer.alloc(W * H * 3); for (let i = 0; i < vide.length; i++) vide[i] = fond[i % 3];
const lisse = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
for (let f = 0; f < F; f++) {
  const img = Buffer.from(vide), d = D[f], v = flux(f);
  const entree = 1 - lisse(f / 16 + .2), sortie = lisse((f - (F - 9)) / 9), ecl = Math.max(entree, sortie * 1.2);
  for (const p of pts) {
    if (p.x >= 0 && p.x < w && p.y >= 0 && p.y < h) { // mouvement lissé entre les 4 blocs voisins, sinon la trame se voit
      const u = Math.max(0, Math.min(bw - 1.001, p.x / B - .5)), q = Math.max(0, Math.min(bh - 1.001, p.y / B - .5)), i = u | 0, j = q | 0, a = u - i, b = q - j, k = (j * bw + i) * 2;
      const m = c => (v[k + c] * (1 - a) + v[k + 2 + c] * a) * (1 - b) + (v[k + 2 * bw + c] * (1 - a) + v[k + 2 * bw + 2 + c] * a) * b;
      p.x += m(0); p.y += m(1);
    }
    if (coupe[f]) p.vie = Math.min(p.vie, rnd() * 7);
    const dans = p.x >= 0 && p.x < w && p.y >= 0 && p.y < h && d[(p.y | 0) * w + (p.x | 0)] > .02;
    p.age++; if (--p.vie < 0 || !dans) { [p.x, p.y] = tirer(d); p.vie = 18 + rnd() * 40; p.age = 0; }
    const X = (p.x + p.ox + Math.sin(f * .12 + p.ph) * .35 + p.sx * ecl * p.r) * K, Z = (p.y + p.oy + Math.cos(f * .1 + p.ph) * .35 + p.sy * ecl * p.r) * K;
    const al = Math.min(1, p.age / 5, (p.vie + 1) / 5) * (1 - .75 * Math.min(1, ecl)) * .9;
    for (let y = Math.floor(Z); y < Z + p.t; y++) for (let x = Math.floor(X); x < X + p.t; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const c = al * Math.max(0, Math.min(x + 1, X + p.t) - Math.max(x, X)) * Math.max(0, Math.min(y + 1, Z + p.t) - Math.max(y, Z)), i = (y * W + x) * 3;
      for (let k = 0; k < 3; k++) img[i + k] += (encre[k] - img[i + k]) * c;
    }
  }
  if (!enc.stdin.write(img)) await new Promise(r => enc.stdin.once('drain', r));
}
enc.stdin.end(); await new Promise((r, j) => enc.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
console.log(`${out} : ${F} images, ${N} points`);
