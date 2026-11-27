// Сравнение файлов проекта с код-блоками из _pormpts/init.md
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const md = fs.readFileSync(path.join(root, '_pormpts/init.md'), 'utf8').replace(/\r\n/g, '\n');
const lines = md.split('\n');

const blocks = [];
let currentHeading = null;
let inBlock = false;
let buf = [];
let lang = '';

lines.forEach((line, idx) => {
  const h = /^## `([^`]+)`/.exec(line);
  const det = /<summary><b><code>([^<]+)<\/code>/.exec(line);
  if (h) currentHeading = h[1];
  else if (det) currentHeading = det[1].trim();
  else if (/^#{1,6}\s/.test(line) || /^<\/details>/.test(line)) currentHeading = null;
  if (!inBlock && line.startsWith('```')) {
    inBlock = true;
    lang = line.slice(3).trim();
    buf = [];
    return;
  }
  if (inBlock && line.startsWith('```')) {
    inBlock = false;
    const last = blocks[blocks.length - 1];
    if (currentHeading && last && last.heading === currentHeading && last.endLine === idx) {
      // несколько подряд блоков под одним заголовком — склеиваем
      last.code += '\n\n' + buf.join('\n');
    } else {
      blocks.push({ heading: currentHeading, lang, code: buf.join('\n'), line: idx + 1, endLine: idx + 2 });
    }
    return;
  }
  if (inBlock) buf.push(line);
});

const norm = (s) => s.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trim();
const squash = (s) => norm(s).split('\n').filter((l) => l.trim() !== '');

for (const b of blocks) {
  if (!b.heading) { console.log(`— блок без заголовка (строка ${b.line}, lang=${b.lang})`); continue; }
  const p = path.join(root, b.heading);
  if (!fs.existsSync(p)) { console.log(`ОТСУТСТВУЕТ: ${b.heading} (строка ${b.line})`); continue; }
  const rawMine = fs.readFileSync(p, 'utf8');
  const mine = norm(rawMine);
  const ref = norm(b.code);
  if (mine === ref) { console.log(`OK  ${b.heading} (точное совпадение)`); continue; }
  const refSplit = ref.split('\n');
  const mineSplit = norm(rawMine).split('\n');
  const a = squash(b.code), c = squash(rawMine);
  const same = a.length === c.length && a.every((l, i) => l === c[i]);
  if (same) { console.log(`OK~ ${b.heading} (совпадает без учёта пустых строк: md ${ref.split('\n').length} / файл ${mine.split('\n').length} строк)`); continue; }
  const diffs = [];
  let pi = 0, ri = 0;
  const extra = [];
  while (pi < refSplit.length || ri < mineSplit.length) {
    const a = refSplit[pi], c = mineSplit[ri];
    if (a === c) { pi++; ri++; continue; }
    if (a === undefined || (c !== undefined && a !== undefined && a.trim() === '' )) { extra.push(`файл стр${ri + 1}: лишняя пустая`); ri++; continue; }
    if (c === undefined || (a !== undefined && c !== undefined && c.trim() === '')) { extra.push(`md стр${pi + 1}: нет пустой строки в файле`); pi++; continue; }
    diffs.push(`  md стр${pi + 1}: ${JSON.stringify(a)}\n  файл стр${ri + 1}: ${JSON.stringify(c)}`);
    pi++; ri++;
    if (diffs.length >= 5) break;
  }
  console.log(`DIFF ${b.heading}\n${diffs.join('\n')}`);
  if (extra.length) console.log(`  пустые строки: ${extra.join('; ')}`);
}
