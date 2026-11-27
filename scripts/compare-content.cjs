// Сверка контента с код-блоками из _pormpts/init.md
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const md = fs.readFileSync(path.join(root, '_pormpts/init.md'), 'utf8').replace(/\r\n/g, '\n');
const blocks = [...md.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
const [, manifestRef, lessonRef] = blocks;

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/content/manifest.json'), 'utf8'));
const lesson = JSON.parse(fs.readFileSync(path.join(root, 'public/content/lessons/demo-nfr.json'), 'utf8'));

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
console.log('manifest.json:', eq(manifestRef, manifest) ? 'совпадает с init.md' : 'ОТЛИЧАЕТСЯ');
console.log('demo-nfr.json:', eq(lessonRef, lesson) ? 'совпадает с init.md' : 'ОТЛИЧАЕТСЯ');

for (const key of new Set([...Object.keys(lessonRef), ...Object.keys(lesson)])) {
  if (!eq(lessonRef[key], lesson[key])) console.log('  поле', key, 'отличается');
}
