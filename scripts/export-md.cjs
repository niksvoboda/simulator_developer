// Выгрузка всего проекта в один Markdown-файл: дерево каталогов + содержимое файлов
// Запуск: node scripts/export-md.cjs [--out=project-content.md] [--root=.] [--ignore=tmp,build] [--max-bytes=524288]
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '_pormpts']);
const SKIP_FILES = new Set(['project-content.md', 'package-lock.json', ]);
const BINARY_EXT = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'bmp', 'svgz',
  'pdf', 'zip', 'gz', 'tar', '7z', 'rar',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'mp3', 'mp4', 'webm', 'mov', 'wav', 'ogg',
  'xlsx', 'xls', 'docx', 'doc', 'pptx', 'sqlite', 'db', 'exe', 'dll',
]);
const LANG_BY_EXT = {
  js: 'js', mjs: 'js', cjs: 'js', jsx: 'jsx', ts: 'ts', tsx: 'tsx',
  json: 'json', jsonc: 'jsonc', css: 'css', scss: 'scss', html: 'html', htm: 'html',
  md: 'md', yml: 'yml', yaml: 'yaml', toml: 'toml', xml: 'xml',
  sh: 'bash', ps1: 'powershell', bat: 'bat', cmd: 'bat',
  txt: 'text', env: 'text', sql: 'sql', py: 'py', go: 'go', rs: 'rust',
};
const LANG_BY_NAME = {
  dockerfile: 'dockerfile', makefile: 'makefile', '.gitignore': 'gitignore',
  '.gitattributes': 'gitattributes', '.editorconfig': 'ini', '.npmrc': 'ini',
};

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const hit = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const eq = hit.indexOf('=');
  if (eq === -1) return fallback;
  const value = hit.slice(eq + 1).trim();
  return value === '' ? fallback : value;
}

const root = path.resolve(process.cwd(), argValue('root', '.'));
const outPath = path.resolve(root, argValue('out', 'project-content.md'));
const maxBytes = Number(argValue('max-bytes', String(512 * 1024))) || 512 * 1024;
argValue('ignore', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .forEach((dir) => SKIP_DIRS.add(dir));

const toPosix = (p) => p.split(path.sep).join('/');
const humanSize = (bytes) =>
  bytes < 1024 ? `${bytes} Б` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} КБ` : `${(bytes / 1024 / 1024).toFixed(1)} МБ`;

// Обход каталога: каталоги выше файлов, внутри — по алфавиту; симлинки и выходной файл пропускаем
function readTree(dir, rel = '') {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => !e.isSymbolicLink())
    .filter((e) => !(e.isDirectory() && SKIP_DIRS.has(e.name)))
    .filter((e) => !(e.isFile() && SKIP_FILES.has(e.name)))
    .filter((e) => path.resolve(dir, e.name) !== outPath)
    .sort((a, b) =>
      a.isDirectory() === b.isDirectory()
        ? a.name.localeCompare(b.name, 'ru')
        : a.isDirectory()
          ? -1
          : 1,
    );

  return entries.map((e) => {
    const abs = path.join(dir, e.name);
    const relPath = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory()
      ? { type: 'dir', name: e.name, rel: relPath, children: readTree(abs, relPath) }
      : { type: 'file', name: e.name, rel: relPath, abs };
  });
}

function renderTree(nodes, prefix = '') {
  const lines = [];
  nodes.forEach((node, i) => {
    const last = i === nodes.length - 1;
    const suffix = node.type === 'dir' ? '/' : '';
    lines.push(prefix + (last ? '└── ' : '├── ') + node.name + suffix);
    if (node.type === 'dir' && node.children.length) {
      lines.push(...renderTree(node.children, prefix + (last ? '    ' : '│   ')));
    }
  });
  return lines;
}

function flatten(nodes, acc = []) {
  for (const node of nodes) {
    if (node.type === 'dir') flatten(node.children, acc);
    else acc.push(node);
  }
  return acc;
}

function langOf(fileName) {
  const lower = fileName.toLowerCase();
  if (LANG_BY_NAME[lower]) return LANG_BY_NAME[lower];
  const ext = path.extname(lower).slice(1);
  return LANG_BY_EXT[ext] || 'text';
}

// Бэктиков в тексте должно быть меньше, чем в ограждении блока
function fenceFor(text) {
  let size = 3;
  const runs = text.match(/`+/g) || [];
  for (const run of runs) size = Math.max(size, run.length + 1);
  return '`'.repeat(size);
}

function isBinaryBuffer(buf) {
  const len = Math.min(buf.length, 8000);
  for (let i = 0; i < len; i += 1) if (buf[i] === 0) return true;
  return false;
}

if (!fs.existsSync(root)) {
  console.error(`Каталог не найден: ${root}`);
  process.exit(1);
}

const tree = readTree(root);
const files = flatten(tree);
const projectName = path.basename(root);
const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

const out = [];
const skipped = [];

out.push(`# Выгрузка проекта ${projectName}`, '');
out.push(`- Корень: \`${toPosix(root)}\``);
out.push(`- Файлов: ${files.length}`);
out.push(`- Исключённые каталоги: ${[...SKIP_DIRS].map((d) => `\`${d}\``).join(', ')}`);
out.push(`- Сгенерировано: ${stamp}`);
out.push('');
out.push('## Дерево файлов', '');
out.push('```text');
out.push(`${projectName}/`);
out.push(...renderTree(tree));
out.push('```', '');
out.push('## Содержимое файлов', '');

for (const file of files) {
  const ext = path.extname(file.name).toLowerCase().slice(1);
  const stat = fs.statSync(file.abs);
  out.push(`### \`${file.rel}\``, '');

  if (BINARY_EXT.has(ext)) {
    out.push(`> Пропущен: бинарный файл (${humanSize(stat.size)}).`, '');
    skipped.push(`${file.rel} — бинарный`);
    continue;
  }
  if (stat.size > maxBytes) {
    out.push(`> Пропущен: размер ${humanSize(stat.size)} больше лимита ${humanSize(maxBytes)}.`, '');
    skipped.push(`${file.rel} — слишком большой`);
    continue;
  }

  const buf = fs.readFileSync(file.abs);
  if (isBinaryBuffer(buf)) {
    out.push(`> Пропущен: бинарный файл (${humanSize(stat.size)}).`, '');
    skipped.push(`${file.rel} — бинарный`);
    continue;
  }

  const text = buf.toString('utf8').replace(/\r\n/g, '\n');
  const fence = fenceFor(text);
  out.push(`${fence}${langOf(file.name)}`);
  out.push(text.replace(/\n$/, ''));
  out.push(fence, '');
}

fs.writeFileSync(outPath, out.join('\n'), 'utf8');

console.log(`Готово: ${toPosix(path.relative(process.cwd(), outPath)) || outPath}`);
console.log(
  `Файлов в выгрузке: ${files.length - skipped.length} из ${files.length}, ${humanSize(fs.statSync(outPath).size)}`,
);
if (skipped.length) console.log(`Пропущено:\n  ${skipped.join('\n  ')}`);
