// Imprime une transcription mot à mot en phrases (coupure sur pause > 0,6 s), avec index de mot.
import fs from 'node:fs';
const p = process.argv[2];
const w = JSON.parse(fs.readFileSync(p, 'utf8'));
let out = '', line = '', ls = w[0].start;
w.forEach((x, i) => {
  const gap = i ? x.start - w[i - 1].end : 0;
  if (gap > 0.6 && line) { out += ls.toFixed(2) + ' | ' + line.trim() + '\n'; line = ''; ls = x.start; }
  line += '[' + i + ']' + x.text + ' ';
});
out += ls.toFixed(2) + ' | ' + line.trim() + '\n';
fs.writeFileSync(p.replace('transcript.json', 'phrases.txt'), out);
