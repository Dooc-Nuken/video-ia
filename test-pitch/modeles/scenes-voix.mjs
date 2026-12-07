import { spawnSync } from 'node:child_process';
// la vraie onde de la voix de dooc (2,88 → 4,2 s)
const b = spawnSync('ffmpeg', ['-v', 'error', '-ss', '2.88', '-t', '1.32', '-i', 'source.mkv', '-ac', '1', '-ar', '8000', '-f', 's16le', '-']).stdout;
const n = 54, pas = Math.floor(b.length / 2 / n), am = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = 0; j < pas; j++) m = Math.max(m, Math.abs(b.readInt16LE((i * pas + j) * 2))); return m; }), mx = Math.max(...am);
const onde = am.map((a, i) => { const x = 110 + i * 860 / (n - 1), y = 20 + 300 * a / mx; return [[x, 860 - y], [x, 860 + y]]; });
const cercle = (x, y, r, a = 0, z = 360) => Array.from({ length: 73 }, (_, i) => { const t = (a + (z - a) * i / 72 - 90) * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const ray = (x, y, r, R, d) => { const t = (d - 90) * Math.PI / 180; return [[x + r * Math.cos(t), y + r * Math.sin(t)], [x + R * Math.cos(t), y + R * Math.sin(t)]]; };
const horloge = [cercle(540, 820, 330), ...Array.from({ length: 12 }, (_, i) => ray(540, 820, i % 3 ? 295 : 270, 315, i * 30)), ray(540, 820, 0, 235, 0), ray(540, 820, 0, 235, 30), cercle(540, 820, 235, 0, 30), cercle(540, 820, 180, 0, 30), cercle(540, 820, 125, 0, 30)];
const fl = y => [[[540, y], [540, y + 170]], [[515, y + 140], [540, y + 170], [565, y + 140]]];
const schema = [cercle(540, 430, 130), ...[-60, -30, 0, 30, 60].map((x, i) => [[540 + x, 430 - [25, 55, 75, 45, 20][i]], [540 + x, 430 + [25, 55, 75, 45, 20][i]]]), ...fl(580),
  ...(() => { const p = [[430, 800], [430, 900], [430, 1000], [540, 850], [540, 950], [650, 900]]; return [[0, 3], [0, 4], [1, 3], [1, 4], [2, 3], [2, 4], [3, 5], [4, 5]].map(([a, b]) => [p[a], p[b]]).concat(p.map(q => cercle(...q, 16))); })(), ...fl(1040),
  [[460, 1240], [620, 1240], [620, 1500], [460, 1500], [460, 1240]], [[515, 1470], [565, 1470]], cercle(540, 1350, 34), cercle(540, 1350, 58, 40, 140), cercle(540, 1350, 58, 220, 320)];
export default { duree: 9.2, reseau: [1.0, 2.7], etats: [{ t: 2.8, origine: [530, 640], traits: onde }, { t: 4.2, traits: horloge }, { t: 5.7, traits: schema }, { t: 7.8 }] };
