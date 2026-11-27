
---

# Часть 2. Промпт для агента, который соберёт проект

```
Собери готовый SPA-проект на Vite без TypeScript по спецификации ниже.
Ничего не уточняй, не задавай вопросов — сделай и покажи дерево файлов.
Стиль: vanilla JS + ES-модули, без фреймворков, без зависимостей кроме vite.

## ФАЙЛЫ
package.json, vite.config.js, index.html, .gitignore,
src/main.js, src/store.js, src/content.js, src/quiz.js, src/clock.js,
src/styles.css, public/content/manifest.json, public/content/lessons/*.json

## ЗАПУСК
npm i && npm run dev (host: true, port 5173), npm run build → dist.
vite.config: base './' — приложение должно работать и локально, и на
GitHub Pages в подпапке /repo/. Роутинг только на location.hash.

## КОНТЕНТ
Приложение при старте загружает контент в таком порядке:
1. ./content/manifest.json (относительно base — попадает из public/)
2. если в настройках задан repo — 
   https://raw.githubusercontent.com/{repo}/{branch}/{path}/manifest.json
3. если сеть упала — последний удачный ответ из localStorage
manifest.json: { "lessons": ["lessons/foo.json", ...] }
Пути внутри manifest относительны папке контента. Всё скачанное кэшировать
в localStorage, чтобы работало офлайн.
fetch — с { cache: 'no-store' }.

## МОДЕЛЬ ДАННЫХ
{ version:1, config:{repo,branch,path,useLocal,quizSize}, runs:[], 
  localLessons:[], lessonCache:{at,lessons} }
Один ключ localStorage: "sa-trainer:v1", запись через debounce 300мс.
При переполнении квоты — обрезать runs (оставить последние) и повторить.
Вызывать navigator.storage.persist() при старте.

## НОРМАЛИЗАЦИЯ УРОКА (принимать алиасы)
front ← front | question | prompt
points ← points | mustHavePoints
answer ← answer | modelAnswer
quiz отсутствует, но есть options:[{text,correct}] → собрать quiz из них
невалидную карточку не ронять приложение, а писать в warnings

## ЭКРАНЫ (хеш-роутер)
#/                     список уроков: название, кол-во карточек, сколько
                       с тестом, когда проходил в последний раз и с каким %,
                       число заходов. Кнопки: результаты, настройки.
#/lesson/{id}          карточка урока: заголовок, источник (ссылка),
                       три кнопки режимов + история заходов (раскрывающиеся
                       детали: режим, %, время, дата, разбор по карточкам)
#/lesson/{id}/read     режим «чтение»
#/lesson/{id}/rt       режим «читать → тест»
#/lesson/{id}/test     режим «только тесты»
#/results              сводка: всего заходов, суммарное время, средний %,
                       блок «слабые места» (карточки с провалами, сортировка
                       по доле провалов), список заходов с раскрытием
#/settings             repo/branch/path, чекбокс «сначала ./content»,
                       quizSize (4–10), экспорт JSON, импорт прогресса,
                       импорт урока файлом (в localStorage), очистка истории

## СЕССИЯ
Экран сессии: верхняя панель (выход с confirm, если что-то уже сделано;
название режима; таймер), полоса прогресса, «N из M».
Таймер — суммарное время захода, ставится на паузу, когда вкладка
скрыта (document.hidden).

режим read:  экран с front → кнопка «Вспомнил и проверил» (всегда
             доступна, но после неё открываются points + answer +
             ссылка на таймкод YouTube ?t=Ns) → «Дальше». Карточки в
             порядке файла. Результаты сохраняются с ok:null (время
             показа карточки + факт просмотра).
режим rt:    то же, но после раскрытия ответа кнопка «К тесту» — тест
             по ТОЛЬКО этой карточке, затем сразу следующая карточка.
режим test:  карточки в случайном порядке (Fisher–Yates), без чтения.
             Карточки без вариантов ответа пропускаются.
Тест: вопрос + 4–8 вариантов, множественный выбор (checkbox-поведение),
кнопка «Ответить» disabled пока ничего не выбрано. После ответа:
правильные выбранные → зелёные с ✓, правильные пропущенные → жёлтые
с ○, неверные выбранные → красные с ✗, остальные приглушены;
показывать why. Сводка «всё верно» / «верно X из Y · пропустил N ·
лишних M».

## СБОРКА ТЕСТА (buildQuestion) — критично
Если у карточки есть quiz:
  correct = quiz.correct (5 штук), incorrect = quiz.incorrect (5 штук).
Иначе авто-режим: correct = points (до 4), incorrect = случайные points
других карточек этого урока (не меньше 2, иначе тест не строится).
Размер выборки: total = show (по умолчанию 6) плюс случайно +1,
но не больше пула. Число верных:
  nc = clamp(round(total * correct.length/(correct.length+incorrect.length)
      + случайный сдвиг ±0.3), 1, min(correct.length, total-1))
Показывать суммарно 6–7 вариантов, из них 3–4 верных — это должно
выполняться на пуле 5+5 при show=6.
Варианты перемешивать заново на каждый показ. Если пул меньше 4 или
верных нет — вернуть null (тест пропускается, не падать).
Правила скоринга: ok = (пропущенных верных == 0) && (выбранных
неверных == 0). hits/max суммируются по уроку → scorePct округлённый.
В режиме read scorePct = null.

## СОХРАНЕНИЕ ЗАХОДА
{ id, lessonId, lessonTitle, mode, startedAt, endedAt, durationMs,
  totalCards, answered, correctCards, hits, max, scorePct,
  cards:[{cardId, front(обрезанный 180), ms, ok, hits, max,
          picked:[тексты неверно выбранных], missed:[тексты пропущенных]}] }
Хранить последние 400 заходов.

## UI
Тёмная тема, мобильный-first, один экран — одна задача.
Кнопки минимум 46px, отступы env(safe-area-inset-bottom),
-webkit-tap-highlight-color: transparent, overscroll-behavior: none.
user-select не отключать (текст должен выделяться). Никаких hover-зависимостей.
Экранировать ВСЁ, что приходит из JSON (XSS). Мини-markdown для answer:
**жирный**, `код`, списки через "- ".

## ПРИЁМКА
- npm run dev открывается, показывает 2 демо-урока из public/content.
- Все три режима проходятся до конца, процент считается верно.
- После перезагрузки страницы история на месте.
- Экспорт → очистка → импорт восстанавливает историю.
- При выключенном интернете и заполненном кэше приложение открывается.
- Один битый JSON в папке не ломает остальные уроки (warnings).
Без TypeScript, без React/Vue, без внешних UI-библиотек.
```

Дальше — готовые файлы. Если агент соберёт так же — приложение запустится с первого раза.

---

# Часть 3. Код

## `package.json`

```json
{
  "name": "sa-trainer",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview --host"
  },
  "devDependencies": {
    "vite": "^7.1.0"
  }
}
```

## `vite.config.js`

```js
import { defineConfig } from 'vite';

// base: './' — работает и на GitHub Pages в подпапке /repo/, и локально.
// Роутинг на хеше, поэтому относительные пути безопасны.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'es2020' },
});
```

## `index.html`

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0e1013" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <title>СА-тренажёр</title>
  </head>
  <body>
    <div id="app"><div class="splash">загружаю…</div></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

## `src/quiz.js` — сборка теста и скоринг

```js
/** Сборка теста из пула и подсчёт результата. Чистые функции. */

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const sample = (arr, n) => shuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length)));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Возвращает { question, options:[{text, correct, why}], auto, correctCount } или null.
 * Пул 5 верных + 5 неверных, показываем 6–7, из них 3–4 верных.
 */
export function buildQuestion(card, allCards = [], defaultSize = 6) {
  let correct = [];
  let incorrect = [];
  const question = (card.quiz && card.quiz.question) || card.front;
  let auto = false;

  if (card.quiz) {
    correct = card.quiz.correct.map((o) => ({ text: o.text, why: o.why || '', correct: true }));
    incorrect = card.quiz.incorrect.map((o) => ({ text: o.text, why: o.why || '', correct: false }));
  } else {
    const pts = (card.points || []).slice(0, 4);
    if (pts.length < 2) return null;
    const pool = [];
    for (const c of allCards) {
      if (c.id === card.id) continue;
      for (const p of c.points || []) if (!pts.includes(p)) pool.push(p);
    }
    const uniq = [...new Set(pool)];
    if (uniq.length < 2) return null;
    correct = pts.map((text) => ({ text, why: '', correct: true }));
    incorrect = sample(uniq, 4).map((text) => ({ text, why: '', correct: false }));
    auto = true;
  }

  if (!correct.length || !incorrect.length) return null;

  const size = (card.quiz && card.quiz.show) || defaultSize || 6;
  const total = Math.min(size + (Math.random() < 0.5 ? 1 : 0), correct.length + incorrect.length);
  const ratio = correct.length / (correct.length + incorrect.length);

  // jitter, чтобы иногда было 3 верных, иногда 4 — защита от заучивания набора
  const nc = clamp(Math.round(total * ratio + (Math.random() * 0.6 - 0.3)), 1, Math.min(correct.length, total - 1));
  const nw = Math.min(total - nc, incorrect.length);

  if (nc + nw < 4) return null;

  return {
    question,
    options: shuffle([...sample(correct, nc), ...sample(incorrect, nw)]),
    auto,
    correctCount: nc,
  };
}

/** picked — массив индексов выбранных вариантов. */
export function scoreSelection(options, picked) {
  const set = new Set(picked);
  let hits = 0;
  let missedN = 0;
  let wrongN = 0;
  options.forEach((o, i) => {
    const on = set.has(i);
    if (o.correct && on) hits++;
    else if (o.correct) missedN++;
    else if (on) wrongN++;
  });
  const max = options.filter((o) => o.correct).length;
  return { hits, max, missedN, wrongN, ok: missedN === 0 && wrongN === 0 };
}
```

## `src/clock.js` — время с паузой при скрытой вкладке

```js
let hiddenSince = null;
let hiddenTotal = 0;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenSince = performance.now();
  } else if (hiddenSince !== null) {
    hiddenTotal += performance.now() - hiddenSince;
    hiddenSince = null;
  }
});

/** Миллисекунды «видимой» работы с момента загрузки страницы. */
export function now() {
  const t = performance.now();
  const paused = hiddenSince !== null ? t - hiddenSince : 0;
  return Math.round(t - hiddenTotal - paused);
}

export function fmtDur(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  if (s < 60) return `${s} с`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r ? `${m}:${String(r).padStart(2, '0')}` : `${m} мин`;
  return `${Math.floor(m / 60)} ч ${m % 60} мин`;
}
```

## `src/store.js` — localStorage

```js
const KEY = 'sa-trainer:v1';

const DEFAULT_CONFIG = {
  repo: '',           // "nickname/repo-с-контентом"
  branch: 'main',
  path: 'content',
  useLocal: true,     // сначала пробовать ./content рядом с приложением
  quizSize: 6,
};

function blank() {
  return {
    version: 1,
    config: { ...DEFAULT_CONFIG },
    runs: [],
    localLessons: [],
    lessonCache: null,   // последняя удачная загрузка — для офлайна
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const p = JSON.parse(raw);
    return {
      ...blank(),
      ...p,
      config: { ...DEFAULT_CONFIG, ...(p.config || {}) },
      runs: Array.isArray(p.runs) ? p.runs : [],
      localLessons: Array.isArray(p.localLessons) ? p.localLessons : [],
    };
  } catch (e) {
    console.warn('store: сброс состояния', e);
    return blank();
  }
}

export const state = load();

let t = 0;

export function commit() {
  clearTimeout(t);
  t = setTimeout(flush, 300);
}

export function flush() {
  clearTimeout(t);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    // квота кончилась — режем историю и пробуем снова
    state.runs = state.runs.slice(-Math.max(20, Math.floor(state.runs.length / 2)));
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e2) {
      console.warn('store: сохранить не удалось', e2);
    }
  }
}

export function addRun(run) {
  state.runs.push(run);
  if (state.runs.length > 400) state.runs = state.runs.slice(-400);
  flush();
}

export const lessonRuns = (lessonId) => state.runs.filter((r) => r.lessonId === lessonId);

export function exportAll() {
  return JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2);
}

export function importAll(text) {
  const p = JSON.parse(text);
  if (!p || typeof p !== 'object') throw new Error('это не JSON-объект');
  if (Array.isArray(p.runs)) state.runs = p.runs;
  if (p.config) state.config = { ...DEFAULT_CONFIG, ...p.config };
  if (Array.isArray(p.localLessons)) state.localLessons = p.localLessons;
  flush();
}

export function clearRuns() {
  state.runs = [];
  flush();
}

export { DEFAULT_CONFIG, KEY };
```

## `src/content.js` — загрузка с GitHub + локально + кэш

```js
import { state, commit } from './store.js';

const RAW = 'https://raw.githubusercontent.com';
const join = (base, path) => `${base.replace(/\/+$/, '')}/${String(path).replace(/^\/+/, '')}`;

function asOption(o) {
  if (typeof o === 'string') return { text: o.trim(), why: '' };
  if (o && typeof o === 'object') {
    return { text: String(o.text ?? o.value ?? '').trim(), why: String(o.why ?? o.explanation ?? '').trim() };
  }
  return { text: '', why: '' };
}

function normCard(raw, i) {
  const c = raw || {};
  const front = String(c.front ?? c.question ?? c.prompt ?? '').trim();
  if (!front) throw new Error(`карточка #${i + 1}: пустое поле front`);

  const points = (c.points ?? c.mustHavePoints ?? []).map((s) => String(s).trim()).filter(Boolean);
  const answer = String(c.answer ?? c.modelAnswer ?? '').trim();

  let q = c.quiz ?? null;
  if (!q && Array.isArray(c.options)) {
    q = {
      correct: c.options.filter((o) => o && o.correct).map(asOption),
      incorrect: c.options.filter((o) => o && !o.correct).map(asOption),
    };
  }

  let quiz = null;
  if (q) {
    const correct = (q.correct ?? []).map(asOption).filter((o) => o.text);
    const incorrect = (q.incorrect ?? []).map(asOption).filter((o) => o.text);
    if (correct.length && incorrect.length) {
      quiz = {
        question: String(q.question ?? '').trim(),
        correct,
        incorrect,
        show: Number(q.show) || 0,
      };
    }
  }

  return {
    id: String(c.id || `c${i + 1}`).trim(),
    title: String(c.title || '').trim(),
    front,
    points,
    answer,
    sourceTimestamp: Number(c.sourceTimestamp) || 0,
    quiz,
  };
}

export function normaliseLesson(raw, sourceLabel = '') {
  if (!raw || typeof raw !== 'object') throw new Error('урок — не объект');
  const id = String(raw.id || raw.slug || '').trim();
  if (!id) throw new Error('у урока нет id');

  const cards = (Array.isArray(raw.cards) ? raw.cards : []).map(normCard);
  if (!cards.length) throw new Error(`урок ${id}: нет карточек`);

  const seen = new Set();
  for (const c of cards) {
    if (seen.has(c.id)) c.id = `${c.id}-${seen.size}`;
    seen.add(c.id);
  }

  return {
    id,
    title: String(raw.title || id).trim(),
    sourceUrl: String(raw.sourceUrl || '').trim(),
    topic: String(raw.topic || '').trim(),
    tags: (raw.tags || []).map(String),
    description: String(raw.description || '').trim(),
    cards,
    source: sourceLabel,
  };
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadFromBase(base, warnings) {
  const manifest = await fetchJson(join(base, 'manifest.json'));
  const files = manifest.lessons || manifest.files || [];
  if (!Array.isArray(files) || !files.length) throw new Error('manifest.json пуст');

  const lessons = [];
  for (const f of files) {
    try {
      lessons.push(normaliseLesson(await fetchJson(join(base, f)), join(base, f)));
    } catch (e) {
      warnings.push(`${f}: ${e.message}`);
    }
  }
  return lessons;
}

/** Порядок: ./content → GitHub raw → офлайн-кэш. Удачное скачивание кэшируем. */
export async function loadLessons(config) {
  const warnings = [];
  const bases = [];
  if (config.useLocal) bases.push('./content');
  if (config.repo) bases.push(`${RAW}/${config.repo}/${config.branch}/${config.path}`);

  let lessons = null;
  for (const base of bases) {
    try {
      const got = await loadFromBase(base, warnings);
      if (got.length) {
        lessons = got;
        break;
      }
    } catch (e) {
      warnings.push(`${base}: ${e.message}`);
    }
  }

  if (!lessons) {
    if (state.lessonCache && state.lessonCache.lessons && state.lessonCache.lessons.length) {
      warnings.push('взят офлайн-кэш от ' + new Date(state.lessonCache.at).toLocaleString('ru-RU'));
      lessons = state.lessonCache.lessons;
    } else {
      throw new Error(warnings.join(' · ') || 'контент не найден: укажи repo в настройках');
    }
  } else {
    state.lessonCache = { at: Date.now(), lessons };
    commit();
  }

  for (const raw of state.localLessons) {
    try {
      const l = normaliseLesson(raw, 'local');
      lessons = lessons.filter((x) => x.id !== l.id).concat([l]);
    } catch (e) {
      warnings.push(`local: ${e.message}`);
    }
  }

  lessons.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  return { lessons, warnings };
}
```

<details>
<summary><b><code>src/main.js</code> — роутер, три режима, результаты (633 строки)</b></summary>

```js
import './styles.css';
import { state, flush, addRun, lessonRuns, exportAll, importAll, clearRuns } from './store.js';
import { loadLessons, normaliseLesson } from './content.js';
import { shuffle, buildQuestion, scoreSelection } from './quiz.js';
import { now as clockNow, fmtDur } from './clock.js';

const root = document.getElementById('app');
const view = { lessons: [], warnings: [], error: '', loading: true, loadedAt: 0 };
let booted = false;
let ticker = 0;

/* -------------------------------- helpers -------------------------------- */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function md(src) {
  if (!src) return '';
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+?)`/g, '<code>$1</code>');
  const out = [];
  let list = null;
  for (const raw of String(src).split(/\r?\n/)) {
    const line = esc(raw);
    const li = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (li) {
      (list ||= []).push(`<li>${inline(li[1])}</li>`);
      continue;
    }
    if (list) {
      out.push(`<ul>${list.join('')}</ul>`);
      list = null;
    }
    if (!line.trim()) continue;
    out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('');
}

const fmtDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const MODE_NAMES = { read: 'чтение', rt: 'читать → тест', test: 'только тесты' };
const modeName = (m) => MODE_NAMES[m] || m;

const ytLink = (url, ts) => {
  if (!url) return '';
  if (!ts) return url;
  return `${url}${url.includes('?') ? '&' : '?'}t=${Math.floor(ts)}s`;
};

const topbar = (label, href) => `<div class="topbar"><a class="btn ghost sm" href="${href}">${label}</a></div>`;

/* --------------------------------- router -------------------------------- */

function segs() {
  const raw = (location.hash || '#/').replace(/^#/, '');
  return raw.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
}

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

function route() {
  if (!booted) return;
  clearInterval(ticker);
  const [a, b, c] = segs();
  window.scrollTo(0, 0);

  if (!a) return homeView();
  if (a === 'results') return resultsView();
  if (a === 'settings') return settingsView();
  if (a === 'lesson' && b) {
    const lesson = view.lessons.find((l) => l.id === b);
    if (!lesson) return homeView();
    if (!c) return lessonView(lesson);
    if (c === 'read') return runSession(lesson, 'read');
    if (c === 'rt') return runSession(lesson, 'rt');
    if (c === 'test') return runSession(lesson, 'test');
  }
  homeView();
}

/* ---------------------------------- home --------------------------------- */

const splash = (msg) => { root.innerHTML = `<div class="splash">${esc(msg)}</div>`; };

function homeView() {
  const totalCards = view.lessons.reduce((n, l) => n + l.cards.length, 0);
  root.innerHTML = `
    <header class="hdr">
      <h1>СА-тренажёр</h1>
      <div class="hdr-actions">
        <a class="btn ghost sm" href="#/results">результаты</a>
        <a class="btn ghost sm" href="#/settings">⚙</a>
      </div>
    </header>

    <div class="summary">
      <span>${view.lessons.length} уроков</span>
      <span>${totalCards} карточек</span>
      <span>${state.runs.length} прохождений</span>
    </div>

    ${view.error ? `<div class="alert bad">Контент не загружен: ${esc(view.error)}</div>` : ''}
    ${view.warnings.length
      ? `<details class="warnbox"><summary>предупреждений: ${view.warnings.length}</summary><ul>${view.warnings
          .map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>`
      : ''}

    ${view.lessons.length
      ? `<ul class="lessons">${view.lessons.map(lessonRow).join('')}</ul>`
      : `<div class="empty">Нет уроков.<br>Положи <code>content/manifest.json</code> в <code>public/</code> или укажи репозиторий в настройках.</div>`}
  `;
}

function lessonRow(l) {
  const runs = lessonRuns(l.id);
  const last = runs[runs.length - 1];
  const quizCount = l.cards.filter((c) => c.quiz).length;
  return `
    <li><a class="lesson" href="#/lesson/${encodeURIComponent(l.id)}">
      <div class="l-title"><b>${esc(l.title)}</b>${l.source === 'local' ? '<span class="badge">локальный</span>' : ''}</div>
      <div class="l-meta">${l.cards.length} карточек · с тестом: ${quizCount}</div>
      ${last ? `<div class="l-meta">был: ${modeName(last.mode)}${last.scorePct != null ? ` · ${last.scorePct}%` : ''} · ${fmtDate(last.endedAt)}</div>` : ''}
      ${runs.length > 1 ? `<div class="l-meta dim">прохождений: ${runs.length}</div>` : ''}
    </a></li>`;
}

/* --------------------------------- lesson -------------------------------- */

function lessonView(l) {
  const runs = lessonRuns(l.id).slice().reverse();
  const hasQuiz = l.cards.some((c) => c.quiz || c.points.length >= 2);
  const base = `#/lesson/${encodeURIComponent(l.id)}`;

  const modeBlock = (mode, title, sub) =>
    hasQuiz
      ? `<a class="mode" href="${base}/${mode}"><b>${title}</b><span>${sub}</span></a>`
      : `<div class="mode disabled"><b>${title}</b><span>нужны варианты ответов в JSON</span></div>`;

  root.innerHTML = `
    ${topbar('← все уроки', '#/')}
    <h2 class="lesson-title">${esc(l.title)}</h2>
    <div class="l-meta">${l.cards.length} карточек${l.topic ? ` · ${esc(l.topic)}` : ''}</div>
    ${l.sourceUrl ? `<a class="src" href="${esc(l.sourceUrl)}" target="_blank" rel="noopener">источник ↗</a>` : ''}
    ${l.description ? `<p class="dim small">${esc(l.description)}</p>` : ''}

    <div class="modes">
      ${modeBlock('read', 'Чтение', 'пролистать карточки, ничего не отвечая')}
      ${modeBlock('rt', 'Читать → тест', 'карточка, потом вопросы по ней')}
      ${modeBlock('test', 'Только тесты', 'без чтения, карточки вперемешку')}
    </div>

    ${runs.length ? `<h3>история</h3><ul class="runs">${runs.slice(0, 12).map((r) => runRow(r)).join('')}</ul>` : ''}
  `;
}

/* -------------------------------- session -------------------------------- */

function runSession(lesson, mode) {
  const pool = lesson.cards.filter((c) => c.quiz || c.points.length >= 2);
  const order = mode === 'test' ? shuffle(pool) : lesson.cards;
  if (!order.length) return lessonView(lesson);

  const s = {
    lesson, mode, order, i: 0,
    startedAt: new Date().toISOString(),
    t0: clockNow(), cardT0: clockNow(),
    results: [], phase: 'read', revealed: false, q: null, picked: [], answered: false,
  };
  step(s);
}

function step(s) {
  if (s.i >= s.order.length) return finish(s);
  s.cardT0 = clockNow();
  s.picked = [];
  s.answered = false;
  s.revealed = false;
  s.q = null;
  s.phase = s.mode === 'test' ? 'quiz' : 'read';
  if (s.phase === 'quiz') s.q = buildQuestion(s.order[s.i], s.lesson.cards, state.config.quizSize);
  if (s.phase === 'quiz' && !s.q) s.phase = 'read';
  draw(s);
}

function draw(s) {
  clearInterval(ticker);
  const base = `#/lesson/${encodeURIComponent(s.lesson.id)}`;

  root.innerHTML = `
    <div class="topbar">
      <a class="btn ghost sm" href="${base}" data-exit>← выйти</a>
      <span class="grow"></span>
      <span class="pill">${modeName(s.mode)}</span>
      <span class="timer" id="timer">0:00</span>
    </div>
    <div class="bar"><i style="width:${Math.round((s.i / s.order.length) * 100)}%"></i></div>
    <div class="progress-line">${s.i + 1} из ${s.order.length}</div>
    <div id="body"></div>
  `;

  const dirty = () => s.i > 0 || s.results.length > 0 || s.revealed || s.answered;
  root.querySelector('[data-exit]').addEventListener('click', (e) => {
    if (dirty() && !confirm('Выйти? Текущий заход не сохранится.')) e.preventDefault();
  });

  const paint = () => {
    const el = document.getElementById('timer');
    if (el) el.textContent = fmtDur(clockNow() - s.t0);
  };
  paint();
  ticker = setInterval(paint, 1000);

  drawBody(s);
}

function drawBody(s) {
  const card = s.order[s.i];
  const body = document.getElementById('body');
  if (!body) return;
  body.innerHTML = s.phase === 'quiz' ? quizMarkup(s, card) : readMarkup(s, card);
  if (s.phase === 'quiz') wireQuiz(s, card);
  else wireRead(s, card);
}

function readMarkup(s, card) {
  const src = ytLink(s.lesson.sourceUrl, card.sourceTimestamp);
  const last = s.i === s.order.length - 1;
  return `
    <div class="card-front">
      ${card.title ? `<div class="kicker">${esc(card.title)}</div>` : ''}
      <div class="front">${esc(card.front)}</div>
    </div>

    ${s.revealed
      ? `<div class="card-answer">
          ${card.points.length ? `<ol class="points">${card.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
          ${card.answer ? `<div class="md">${md(card.answer)}</div>` : ''}
          ${src ? `<a class="src" href="${esc(src)}" target="_blank" rel="noopener">смотреть момент ↗</a>` : ''}
        </div>`
      : ''}

    <div class="actions">
      ${s.revealed
        ? `<button class="btn primary" id="next">${s.mode === 'rt' && card.quiz ? 'К тесту' : last ? 'Завершить' : 'Дальше'}</button>`
        : `<button class="btn primary" id="reveal">Вспомнил и проверил</button>`}
    </div>`;
}

function wireRead(s, card) {
  const reveal = document.getElementById('reveal');
  if (reveal) {
    reveal.addEventListener('click', () => { s.revealed = true; drawBody(s); });
    return;
  }
  const next = document.getElementById('next');
  if (!next) return;
  next.addEventListener('click', () => {
    if (s.mode === 'rt' && card.quiz) {
      const q = buildQuestion(card, s.lesson.cards, state.config.quizSize);
      if (q) {
        s.q = q;
        s.phase = 'quiz';
        s.picked = [];
        s.answered = false;
        return drawBody(s);
      }
    }
    if (s.mode === 'read') {
      s.results.push({ cardId: card.id, front: card.front.slice(0, 180), ms: clockNow() - s.cardT0, ok: null });
    }
    s.i += 1;
    step(s);
  });
}

function quizMarkup(s, card) {
  const q = s.q;
  const picked = new Set(s.picked);
  const items = q.options.map((o, idx) => {
    let cls = 'opt';
    let mark = '';
    if (s.answered) {
      if (o.correct && picked.has(idx)) { cls += ' ok'; mark = '✓'; }
      else if (o.correct) { cls += ' missed'; mark = '○'; }
      else if (picked.has(idx)) { cls += ' bad'; mark = '✗'; }
      else cls += ' dim';
    } else if (picked.has(idx)) cls += ' sel';
    const why = s.answered && o.why ? `<span class="why">${esc(o.why)}</span>` : '';
    return `<li><button class="${cls}" data-opt="${idx}" ${s.answered ? 'disabled' : ''}>
      <span class="mk">${mark}</span><span class="tx">${esc(o.text)}</span>${why}</button></li>`;
  }).join('');

  let summary = '<div class="hint">отметь все верные утверждения</div>';
  if (s.answered) {
    const r = scoreSelection(q.options, s.picked);
    const det = [r.missedN ? `пропустил ${r.missedN}` : '', r.wrongN ? `лишних ${r.wrongN}` : '']
      .filter(Boolean).join(' · ');
    summary = `<div class="alert ${r.ok ? 'good' : 'warn'}">${r.ok ? 'всё верно' : `верно ${r.hits} из ${r.max}${det ? ` · ${det}` : ''}`}</div>`;
  }

  const last = s.i === s.order.length - 1;
  return `
    <div class="card-front">
      ${q.auto ? '<div class="badge warn">варианты собраны автоматически</div>' : ''}
      <div class="front">${esc(q.question)}</div>
    </div>
    <ul class="opts">${items}</ul>
    ${summary}
    <div class="actions">
      ${s.answered
        ? `<button class="btn primary" id="next">${last ? 'Завершить' : 'Дальше'}</button>`
        : `<button class="btn primary" id="submit" ${s.picked.length ? '' : 'disabled'}>Ответить</button>`}
    </div>`;
}

function wireQuiz(s, card) {
  root.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.opt);
      const at = s.picked.indexOf(i);
      if (at >= 0) s.picked.splice(at, 1);
      else s.picked.push(i);
      drawBody(s);
    });
  });

  const submit = document.getElementById('submit');
  if (submit) {
    submit.addEventListener('click', () => {
      const r = scoreSelection(s.q.options, s.picked);
      s.answered = true;
      s.results.push({
        cardId: card.id,
        front: card.front.slice(0, 180),
        ms: clockNow() - s.cardT0,
        ok: r.ok,
        hits: r.hits,
        max: r.max,
        picked: s.q.options.filter((o, i) => s.picked.includes(i) && !o.correct).map((o) => o.text).slice(0, 6),
        missed: s.q.options.filter((o, i) => !s.picked.includes(i) && o.correct).map((o) => o.text).slice(0, 6),
      });
      drawBody(s);
    });
    return;
  }

  const next = document.getElementById('next');
  if (next) next.addEventListener('click', () => { s.i += 1; step(s); });
}

/* --------------------------------- finish -------------------------------- */

function finish(s) {
  clearInterval(ticker);
  const dur = clockNow() - s.t0;
  const scored = s.mode !== 'read';
  const hits = s.results.reduce((n, r) => n + (r.hits || 0), 0);
  const max = s.results.reduce((n, r) => n + (r.max || 0), 0);
  const scorePct = scored && max ? Math.round((hits / max) * 100) : null;

  const run = {
    id: `r${Date.now()}`,
    lessonId: s.lesson.id,
    lessonTitle: s.lesson.title,
    mode: s.mode,
    startedAt: s.startedAt,
    endedAt: new Date().toISOString(),
    durationMs: dur,
    totalCards: s.order.length,
    answered: s.results.length,
    correctCards: s.results.filter((r) => r.ok).length,
    hits, max, scorePct,
    cards: s.results,
  };
  addRun(run);

  const base = `#/lesson/${encodeURIComponent(s.lesson.id)}`;
  root.innerHTML = `
    ${topbar('← к уроку', base)}
    <div class="finish">
      <div class="big">${scorePct != null ? scorePct + '%' : '✓'}</div>
      <div class="dim">${fmtDur(dur)} · ${s.results.length} карточек${max ? ` · ${hits} из ${max} попаданий` : ''}</div>
    </div>
    <div class="actions row">
      <button class="btn" id="again">ещё раз</button>
      <a class="btn primary" href="${base}">к уроку</a>
    </div>
    <ul class="runs"><li class="run">${runRowInner(run)}</li></ul>
  `;
  document.getElementById('again').addEventListener('click', () => runSession(s.lesson, s.mode));
  window.scrollTo(0, 0);
}

/* -------------------------------- results -------------------------------- */

function runRowInner(r) {
  const scored = r.scorePct != null;
  const tone = !scored ? 'none' : r.scorePct >= 75 ? 'ok' : r.scorePct >= 50 ? 'warn' : 'bad';
  return `
    <details>
      <summary>
        <span class="dot ${tone}"></span>
        <span class="run-main">${modeName(r.mode)}${scored ? ` · ${r.scorePct}%` : ''}</span>
        <span class="run-meta">${fmtDate(r.endedAt)} · ${fmtDur(r.durationMs)}</span>
      </summary>
      <div class="run-body">
        <div class="run-meta">${esc(r.lessonTitle)} · карточек верно: ${r.correctCards}/${r.answered}</div>
        <ol class="cards">${(r.cards || []).map(cardResult).join('')}</ol>
      </div>
    </details>`;
}

const runRow = (r) => `<li class="run">${runRowInner(r)}</li>`;

function cardResult(c) {
  const icon = c.ok == null ? '·' : c.ok ? '✓' : '✗';
  const cls = c.ok == null ? '' : c.ok ? 'ok' : 'bad';
  return `
    <li class="${cls}">
      <div class="cr-head"><b>${icon}</b> ${esc(c.front)}</div>
      <div class="run-meta">${c.max != null ? `попаданий ${c.hits}/${c.max} · ` : ''}${fmtDur(c.ms)}</div>
      ${(c.missed || []).length ? `<div class="small"><span class="tag warn">пропустил</span> ${c.missed.map(esc).join('; ')}</div>` : ''}
      ${(c.picked || []).length ? `<div class="small"><span class="tag bad">выбрал зря</span> ${c.picked.map(esc).join('; ')}</div>` : ''}
    </li>`;
}

function weakCards() {
  const map = new Map();
  for (const r of state.runs) {
    for (const c of r.cards || []) {
      if (c.max == null) continue;
      const key = `${r.lessonId}/${c.cardId}`;
      const e = map.get(key) || { front: c.front, n: 0, bad: 0 };
      e.n += 1;
      if (!c.ok) e.bad += 1;
      map.set(key, e);
    }
  }
  return [...map.values()]
    .filter((e) => e.bad > 0)
    .sort((a, b) => b.bad / b.n - a.bad / a.n || b.bad - a.bad)
    .slice(0, 12);
}

function resultsView() {
  const runs = state.runs.slice().reverse();
  const totalMs = runs.reduce((n, r) => n + (r.durationMs || 0), 0);
  const scored = runs.filter((r) => r.scorePct != null);
  const avg = scored.length ? Math.round(scored.reduce((n, r) => n + r.scorePct, 0) / scored.length) : null;
  const weak = weakCards();

  root.innerHTML = `
    ${topbar('← на главную', '#/')}
    <h2>Результаты</h2>
    <div class="summary">
      <span>${runs.length} заходов</span>
      <span>${fmtDur(totalMs)} всего</span>
      ${avg != null ? `<span>средний тест: ${avg}%</span>` : ''}
    </div>

    ${weak.length
      ? `<details class="warnbox" open>
          <summary>слабые места</summary>
          <ul class="cards">${weak.map((w) => `<li class="bad"><div class="cr-head">${esc(w.front)}</div>
            <div class="run-meta">провалено ${w.bad} из ${w.n}</div></li>`).join('')}</ul>
        </details>`
      : ''}

    ${runs.length
      ? `<h3>заходы</h3><ul class="runs">${runs.map(runRow).join('')}</ul>`
      : `<div class="empty">Пока пусто — пройди любой урок.</div>`}
  `;
}

/* -------------------------------- settings ------------------------------- */

function settingsView() {
  const c = state.config;
  root.innerHTML = `
    ${topbar('← на главную', '#/')}
    <h2>Настройки</h2>

    <form id="cfg" class="form">
      <label>Репозиторий с контентом (owner/repo)
        <input name="repo" value="${esc(c.repo)}" placeholder="nickname/sa-content" autocapitalize="off" spellcheck="false">
      </label>
      <div class="row2">
        <label>ветка<input name="branch" value="${esc(c.branch)}"></label>
        <label>папка<input name="path" value="${esc(c.path)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="useLocal" ${c.useLocal ? 'checked' : ''}> сначала искать ./content рядом с приложением</label>
      <label>вариантов в тесте<input name="quizSize" type="number" min="4" max="10" value="${esc(c.quizSize)}"></label>
      <button class="btn primary" type="submit">Сохранить и перезагрузить</button>
    </form>

    <h3>данные</h3>
    <div class="actions row wrap">
      <button class="btn" id="export">Экспорт JSON</button>
      <label class="btn">Импорт прогресса<input type="file" id="import" accept="application/json" hidden></label>
      <label class="btn">Добавить урок файлом<input type="file" id="lessonFile" accept="application/json" hidden></label>
      <button class="btn danger" id="clear">Очистить историю</button>
    </div>

    <h3>контент</h3>
    <div class="small dim">загружено: ${view.loadedAt ? fmtDate(new Date(view.loadedAt).toISOString()) : '—'}</div>
    ${view.warnings.length ? `<ul class="small dim">${view.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <div class="small dim">${state.runs.length} заходов · ${state.localLessons.length} локальных уроков</div>
  `;

  document.getElementById('cfg').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.config = {
      repo: String(f.get('repo') || '').trim(),
      branch: String(f.get('branch') || 'main').trim() || 'main',
      path: String(f.get('path') || 'content').trim() || 'content',
      useLocal: f.get('useLocal') === 'on',
      quizSize: Math.min(10, Math.max(4, Number(f.get('quizSize')) || 6)),
    };
    flush();
    await refreshContent();
    go('#/');
  });

  document.getElementById('export').addEventListener('click', () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sa-trainer-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  const onFile = (id, handler) =>
    document.getElementById(id).addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        await handler(await file.text());
      } catch (err) {
        alert('Не получилось: ' + err.message);
      }
    });

  onFile('import', async (text) => {
    importAll(text);
    await refreshContent();
    alert('Импортировано. Заходов: ' + state.runs.length);
    go('#/');
  });

  onFile('lessonFile', async (text) => {
    const raw = JSON.parse(text);
    const list = Array.isArray(raw) ? raw : [raw];
    for (const item of list) normaliseLesson(item, 'local');
    state.localLessons = state.localLessons.filter((l) => !list.some((o) => o.id === l.id)).concat(list);
    flush();
    await refreshContent();
    alert('Урок добавлен и сохранён в браузере.');
    go('#/');
  });

  document.getElementById('clear').addEventListener('click', () => {
    if (confirm('Удалить всю историю прохождений? Настройки и контент останутся.')) {
      clearRuns();
      route();
    }
  });
}

/* ---------------------------------- boot --------------------------------- */

async function refreshContent() {
  view.loading = true;
  try {
    const { lessons, warnings } = await loadLessons(state.config);
    view.lessons = lessons;
    view.warnings = warnings;
    view.error = '';
    view.loadedAt = Date.now();
  } catch (e) {
    view.lessons = view.lessons || [];
    view.error = e.message || String(e);
  }
  view.loading = false;
}

(async function boot() {
  splash('загружаю контент…');
  await refreshContent();
  booted = true;
  if (!location.hash) location.hash = '#/';
  window.addEventListener('hashchange', route);
  route();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
```

</details>

<details>
<summary><b><code>src/styles.css</code></b></summary>

```css
:root {
  --bg: #0e1013; --panel: #171a1f; --panel2: #1f2329; --line: #2a2f37;
  --text: #e8eaed; --muted: #9aa2ad; --acc: #5b9dff;
  --ok: #3ecf8e; --bad: #ff6b6b; --warn: #f5a524; --r: 14px;
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body { margin: 0; min-height: 100%; }
body {
  background: var(--bg); color: var(--text);
  font: 16px/1.55 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  -webkit-text-size-adjust: 100%; overscroll-behavior-y: none;
}
#app { max-width: 720px; margin: 0 auto; padding: 10px 14px calc(32px + env(safe-area-inset-bottom)); }

h1 { font-size: 20px; margin: 8px 0; }
h2 { font-size: 19px; margin: 14px 0 6px; }
h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin: 26px 0 8px; font-weight: 600; }
p { margin: 8px 0; }
a { color: var(--acc); text-decoration: none; }
code { background: var(--panel2); padding: 1px 5px; border-radius: 5px; font-size: .9em; }

.splash, .empty { color: var(--muted); text-align: center; padding: 60px 20px; }
.dim { color: var(--muted); }
.small { font-size: 13px; }
.grow { flex: 1; }

.hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.hdr-actions { display: flex; gap: 6px; }
.topbar { display: flex; align-items: center; gap: 8px; padding: 4px 0 10px; }
.summary { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 18px; }
.summary span { background: var(--panel); border: 1px solid var(--line); border-radius: 999px; padding: 4px 11px; font-size: 13px; color: var(--muted); }

.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 46px; padding: 0 16px; border-radius: 12px;
  border: 1px solid var(--line); background: var(--panel); color: var(--text);
  font: inherit; font-size: 15px; cursor: pointer;
}
.btn.sm { min-height: 34px; padding: 0 11px; font-size: 13px; border-radius: 9px; background: transparent; color: var(--muted); }
.btn.primary { background: var(--acc); border-color: var(--acc); color: #06111f; font-weight: 600; }
.btn.danger { color: var(--bad); border-color: #4a2a2a; }
.btn:disabled { opacity: .4; }
.btn:active { transform: scale(.985); }

.lessons { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
.lesson { display: block; padding: 14px; border-radius: var(--r); background: var(--panel); border: 1px solid var(--line); color: var(--text); }
.lesson:active { background: var(--panel2); }
.l-title { display: flex; align-items: center; gap: 8px; font-size: 16px; }
.l-meta { color: var(--muted); font-size: 13px; margin-top: 3px; }

.badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: var(--panel2); color: var(--muted); border: 1px solid var(--line); }
.badge.warn { color: var(--warn); border-color: #4a3a1c; }

.modes { display: grid; gap: 8px; margin: 16px 0; }
.mode { display: block; padding: 14px 16px; border-radius: var(--r); background: var(--panel); border: 1px solid var(--line); color: var(--text); }
.mode b { display: block; font-size: 16px; }
.mode span { color: var(--muted); font-size: 13px; }
.mode.disabled { opacity: .45; }

.card-front { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); padding: 18px; margin: 14px 0; }
.kicker { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin-bottom: 8px; }
.front { font-size: 19px; line-height: 1.45; font-weight: 500; }
.card-answer { background: var(--panel2); border: 1px solid var(--line); border-radius: var(--r); padding: 16px; margin: 12px 0; }
.points { margin: 0 0 10px; padding-left: 22px; }
.points li { margin: 6px 0; }
.md p:first-child { margin-top: 0; }
.md ul { padding-left: 20px; }
.src { display: inline-block; font-size: 13px; margin-top: 10px; }

.opts { list-style: none; padding: 0; margin: 14px 0; display: grid; gap: 8px; }
.opt {
  display: flex; align-items: flex-start; gap: 10px; width: 100%; text-align: left;
  padding: 13px 14px; border-radius: 12px; font: inherit; font-size: 15px;
  background: var(--panel); border: 1px solid var(--line); color: var(--text); cursor: pointer;
}
.opt .mk { width: 16px; flex: none; color: var(--muted); font-weight: 700; }
.opt .tx { flex: 1; }
.opt .why { display: block; margin-top: 6px; font-size: 13px; color: var(--muted); }
.opt.sel { border-color: var(--acc); background: #16233a; }
.opt.ok { border-color: var(--ok); background: #10261d; }
.opt.ok .mk { color: var(--ok); }
.opt.missed { border-color: var(--warn); background: #2a2110; }
.opt.missed .mk { color: var(--warn); }
.opt.bad { border-color: var(--bad); background: #2a1414; }
.opt.bad .mk { color: var(--bad); }
.opt.dim { opacity: .5; }

.alert { padding: 12px 14px; border-radius: 12px; margin: 12px 0; font-size: 14px; }
.alert.good { background: #10261d; border: 1px solid #1e5c42; color: #a5f0cd; }
.alert.warn { background: #2a2110; border: 1px solid #5c4a1e; color: #ffd894; }
.alert.bad { background: #2a1414; border: 1px solid #5c2020; color: #ffb3b3; }
.hint { color: var(--muted); font-size: 13px; margin: 10px 0; }

.actions { display: flex; gap: 10px; margin: 18px 0 8px; }
.actions.row { flex-direction: row; }
.actions.wrap { flex-wrap: wrap; }
.actions .btn { flex: 1; }
.actions .btn.primary { flex: 2; }

.bar { height: 4px; background: var(--panel2); border-radius: 999px; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--acc); transition: width .2s; }
.progress-line { font-size: 12px; color: var(--muted); margin: 6px 0 0; }
.pill { font-size: 12px; padding: 3px 9px; border-radius: 999px; background: var(--panel2); border: 1px solid var(--line); color: var(--muted); }
.timer { font-variant-numeric: tabular-nums; font-size: 13px; color: var(--muted); min-width: 46px; text-align: right; }

.finish { text-align: center; padding: 36px 0 12px; }
.finish .big { font-size: 56px; font-weight: 700; line-height: 1; margin-bottom: 8px; }

.runs { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
.run { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; }
.run summary { display: flex; align-items: center; gap: 8px; padding: 11px 13px; cursor: pointer; list-style: none; font-size: 14px; }
.run summary::-webkit-details-marker { display: none; }
.run-main { font-weight: 500; }
.run-meta { color: var(--muted); font-size: 12px; margin-left: auto; }
.run-body { padding: 0 13px 13px; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--muted); }
.dot.ok { background: var(--ok); }
.dot.warn { background: var(--warn); }
.dot.bad { background: var(--bad); }
.dot.none { background: var(--line); }

.cards { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 8px; }
.cards li { padding: 10px 0; border-top: 1px solid var(--line); font-size: 14px; }
.cards li.ok .cr-head b { color: var(--ok); }
.cards li.bad .cr-head b { color: var(--bad); }
.cr-head { margin-bottom: 3px; }
.tag { font-size: 11px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--line); }
.tag.warn { color: var(--warn); border-color: #4a3a1c; }
.tag.bad { color: var(--bad); border-color: #4a2a2a; }

.form { display: grid; gap: 14px; margin: 14px 0 8px; }
.form label { display: block; font-size: 13px; color: var(--muted); }
.form input:not([type='checkbox']) {
  display: block; width: 100%; margin-top: 6px; min-height: 44px;
  padding: 10px 12px; border-radius: 10px; font: inherit; font-size: 15px;
  background: var(--panel); border: 1px solid var(--line); color: var(--text);
}
.form .check { display: flex; align-items: center; gap: 9px; font-size: 14px; color: var(--text); }
.row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.warnbox { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 10px 13px; margin: 12px 0; font-size: 13px; }
.warnbox summary { cursor: pointer; color: var(--muted); }
.warnbox ul { padding-left: 18px; color: var(--muted); }
```

</details>

## Контент: `public/content/manifest.json`

```json
{
  "lessons": [
    "lessons/demo-nfr.json",
    "lessons/demo-integrations.json"
  ]
}
```

<details>
<summary><b>Пример урока с тестами (сокращённый)</b></summary>

```json
{
  "id": "demo-nfr",
  "title": "Демо: нефункциональные требования",
  "topic": "system-analysis/nfr",
  "sourceUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  "description": "Демонстрационный урок — замени своими карточками.",
  "tags": ["демо", "nfr"],
  "cards": [
    {
      "id": "nfr-1",
      "title": "FR vs NFR",
      "front": "Чем нефункциональные требования отличаются от функциональных?",
      "points": [
        "FR описывает ЧТО система делает, NFR — КАК (качество выполнения)",
        "NFR проверяются измерением, а не демонстрацией",
        "NFR влияют на архитектуру сильнее, чем FR",
        "К NFR нужен измеримый критерий приёмки"
      ],
      "answer": "**FR** — поведение системы: «пользователь может оформить заказ».\n**NFR** — ограничения на это поведение: скорость, надёжность, безопасность.\n\nНа практике: FR можно продемонстрировать, NFR — только **измерить**.",
      "sourceTimestamp": 754,
      "quiz": {
        "question": "Отметь все верные утверждения про FR и NFR",
        "correct": [
          "NFR проверяется измерением метрики, а не демонстрацией функции",
          "NFR влияет на архитектуру сильнее, чем функциональные требования",
          "У каждого NFR должен быть измеримый критерий приёмки",
          "«Система должна работать быстро» — это не NFR, пока нет числа",
          "NFR и FR требуется описывать в разных разделах документа"
        ],
        "incorrect": [
          { "text": "FR и NFR — одно и то же, просто разный уровень детализации", "why": "Это разные категории требований, а не уровни детализации" },
          { "text": "NFR достаточно согласовать устно, в документе они не нужны", "why": "Устные NFR невозможно проверить и защитить" },
          { "text": "NFR добавляют после того, как система заработала", "why": "Поздние NFR ломают архитектуру" },
          { "text": "Производительность — это функциональное требование", "why": "Это классический NFR" },
          { "text": "Любое пожелание заказчика можно считать NFR", "why": "Пожелание без метрики требованием не является" }
        ],
        "show": 6
      }
    }
  ]
}
```

Карточка без блока `quiz` тоже работает: тест соберётся автоматически из её `points` (версия верных) и `points` соседних карточек (дистракторы). В интерфейсе такая карточка помечается плашкой «варианты собраны автоматически» — сразу видно, что пул надо дописать руками.

</details>

---

# Запуск и публикация

```bash
npm i
npm run dev        # http://localhost:5173 — открывается и с телефона по локальной сети
npm run build      # dist/
```

**Вариант A (быстро, без репо контента):** кидаешь новые уроки в `public/content/lessons/`, добавляешь путь в `manifest.json`, `npm run build`. Контент вшит в сборку.

**Вариант B (то, что ты хотел — без пересборки):**
1. Отдельный **публичный** репо, например `nickname/sa-content`, структура `content/manifest.json` + `content/lessons/*.json`.
2. Приложение ставишь на GitHub Pages (`Settings → Pages → GitHub Actions` или папка `dist`).
3. Один раз в приложении: `⚙ → Репозиторий с контентом: nickname/sa-content`, ветку и папку. Сохраняется в localStorage.
4. Дальше добавляешь урок = коммит JSON + строка в `manifest.json`. На телефоне **перезагрузил страницу** — новый урок на месте.

Нюансы, которые сэкономят тебе вечер:
- `raw.githubusercontent.com` отдаёт `Access-Control-Allow-Origin: *`, поэтому fetch из браузера работает без прокси. Но у него CDN-кэш ~5 минут — если только что закоммитил и «не видно», подожди или добавь `?v=2` вручную.
- Если перевесишь на **приватный** репо — сырой URL потребует токен, CORS сломается. Для приватности делай публичный репо с безобидным контентом, либо вариант A.
- На iPhone: Safari → «Поделиться» → «На экран Домой». В режиме с домашнего экрана localStorage не чистится семидневным ITP-таймером (в отличие от вкладки), и приложение открывается офлайн.
- Раз в неделю: `⚙ → Экспорт JSON`. Это твоя единственная страховка от «браузер почистил данные».

---

# Что проверить агенту в первую очередь

1. **Рандомизация не схлопнулась.** Открой одну карточку в режиме «только тесты» раз 10: количество вариантов должно плавать 6–7, верных 3–4, порядок каждый раз новый.
2. **Скоринг строгий.** Пропустил один верный пункт → карточка `✗`, не «частично верно». Это ровно та честность, за которой ты шёл.
3. **`read` не даёт процента.** В истории режим «чтение» должен быть с точкой `none` и без `%` — иначе ты начнёшь мерить себя за просмотр.
4. **Битый JSON не убивает приложение.** Удали в одном уроке запятую — остальные должны грузиться, а в настройках появиться warning.

Следующий шаг после недели использования — не новые режимы, а дашборд «какие карточки проваливаю чаще всего» (он уже есть в `#/results`, блок «слабые места») → именно по нему дописываешь дистракторы в JSON.