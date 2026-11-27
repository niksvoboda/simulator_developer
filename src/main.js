import './styles.css';
import { state, flush, addRun, lessonRuns, exportAll, importAll, clearRuns } from './store.js';
import { loadLessons, normaliseLesson } from './content.js';
import { shuffle, buildQuestion, scoreSelection } from './quiz.js';
import { now as clockNow, fmtDur } from './clock.js';

const root = document.getElementById('app');
const view = { lessons: [], warnings: [], error: '', loadedAt: 0 };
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
  const closeList = () => {
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
  };
  for (const raw of String(src).split(/\r?\n/)) {
    const line = esc(raw);
    if (!line.trim()) { closeList(); continue; }
    const li = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (li) { (list ||= []).push(`<li>${inline(li[1])}</li>`); continue; }
    closeList();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { out.push(`<h4>${inline(h[2])}</h4>`); continue; }
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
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

/** Вопрос годится для теста, если из его пула собирается хотя бы 4 варианта. */
const poolOk = (q) => q.correct.length + q.incorrect.length >= 4;
/** Сколько вопросов урока реально дадут тест. */
const readyCount = (l) => l.cards.reduce((n, c) => n + c.questions.filter(poolOk).length, 0);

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
  const q = readyCount(l);
  return `
    <li><a class="lesson" href="#/lesson/${encodeURIComponent(l.id)}">
      <div class="l-title"><b>${esc(l.title)}</b>${l.source === 'local' ? '<span class="badge">локальный</span>' : ''}</div>
      <div class="l-meta">${l.cards.length} карточек · ${q} тестов</div>
      ${last ? `<div class="l-meta">был: ${modeName(last.mode)}${last.scorePct != null ? ` · ${last.scorePct}%` : ''} · ${fmtDate(last.endedAt)}</div>` : ''}
      ${runs.length > 1 ? `<div class="l-meta dim">прохождений: ${runs.length}</div>` : ''}
    </a></li>`;
}

/* --------------------------------- lesson -------------------------------- */

function lessonView(l) {
  const runs = lessonRuns(l.id).slice().reverse();
  const withQ = l.cards.filter((c) => c.questions.length).length;
  const ready = readyCount(l);
  const noTests = ready === 0;
  const base = `#/lesson/${encodeURIComponent(l.id)}`;

  const modeBlock = (mode, title, sub) =>
    noTests && mode !== 'read'
      ? `<div class="mode disabled"><b>${title}</b><span>у карточек нет тестов</span></div>`
      : `<a class="mode" href="${base}/${mode}"><b>${title}</b><span>${sub}</span></a>`;

  root.innerHTML = `
    ${topbar('← все уроки', '#/')}
    <h2 class="lesson-title">${esc(l.title)}</h2>
    <div class="l-meta">${l.cards.length} карточек · ${ready} тестов · с тестами: ${withQ}</div>
    ${l.sourceUrl ? `<a class="src" href="${esc(l.sourceUrl)}" target="_blank" rel="noopener">источник ↗</a>` : ''}
    ${l.description ? `<p class="dim small">${esc(l.description)}</p>` : ''}

    <div class="modes">
      ${modeBlock('read', 'Чтение', 'прочитать материал подряд')}
      ${modeBlock('rt', 'Читать → тест', 'карточка, затем случайный вопрос по ней')}
      ${modeBlock('test', 'Только тесты', 'вопросы вперемешку, без чтения')}
    </div>

    ${runs.length ? `<h3>история</h3><ul class="runs">${runs.slice(0, 12).map((r) => runRow(r)).join('')}</ul>` : ''}
  `;
}

/* -------------------------------- session -------------------------------- */

function runSession(lesson, mode) {
  let order;

  if (mode === 'test') {
    const per = Number(state.config.perCard);
    const take = per > 0 ? per : Infinity;
    const items = [];
    for (const card of lesson.cards) {
      const usable = card.questions.filter(poolOk);
      if (!usable.length) continue;
      for (const q of shuffle(usable).slice(0, take)) items.push({ card, question: q });
    }
    order = shuffle(items);
  } else {
    order = lesson.cards.map((card) => ({ card, question: null }));
  }

  if (!order.length) return lessonView(lesson);

  const s = {
    lesson, mode, order, i: 0,
    startedAt: new Date().toISOString(),
    t0: clockNow(), cardT0: clockNow(),
    results: [], phase: 'read', q: null, picked: [], answered: false,
  };
  step(s);
}

function step(s) {
  if (s.i >= s.order.length) return finish(s);
  const item = s.order[s.i];

  s.cardT0 = clockNow();
  s.picked = [];
  s.answered = false;
  s.q = null;
  s.phase = s.mode === 'test' ? 'quiz' : 'read';

  if (s.phase === 'quiz') {
    s.q = buildQuestion(item.question, state.config.quizSize);
    if (!s.q) {       // у вопроса слишком маленький пул — пропускаем
      s.i += 1;
      return step(s);
    }
  }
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

  const dirty = () => s.i > 0 || s.results.length > 0 || s.answered;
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
  const item = s.order[s.i];
  const body = document.getElementById('body');
  if (!body) return;
  body.innerHTML = s.phase === 'quiz' ? quizMarkup(s) : readMarkup(s, item);
  if (s.phase === 'quiz') wireQuiz(s, item);
  else wireRead(s, item);
}

/* --- чтение: карточка = информационный блок --- */

function readMarkup(s, item) {
  const card = item.card;
  const src = ytLink(s.lesson.sourceUrl, card.sourceTimestamp);
  const last = s.i === s.order.length - 1;
  const hasQ = card.questions.some(poolOk);
  const nextLabel = s.mode === 'rt' && hasQ ? 'К тесту' : last ? 'Завершить' : 'Дальше';

  return `
    <div class="card-body">
      ${card.title ? `<div class="kicker">${esc(card.title)}</div>` : ''}
      ${card.points.length
        ? `<ul class="points">${card.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
        : ''}
      <div class="md">${md(card.body)}</div>
      ${src ? `<a class="src" href="${esc(src)}" target="_blank" rel="noopener">смотреть момент ↗</a>` : ''}
    </div>

    <div class="actions">
      <button class="btn primary" id="next">${nextLabel}</button>
    </div>`;
}

function wireRead(s, item) {
  const card = item.card;
  const next = document.getElementById('next');
  if (!next) return;

  next.addEventListener('click', () => {
    if (s.mode === 'rt' && card.questions.length) {
      // берём случайный вопрос, из пула которого реально собирается тест
      const pool = shuffle(card.questions.filter(poolOk));
      const q = pool.length ? buildQuestion(pool[0], state.config.quizSize) : null;
      if (q) {
        s.q = q;
        s.phase = 'quiz';
        s.picked = [];
        s.answered = false;
        return drawBody(s);
      }
    }
    if (s.mode === 'read') {
      s.results.push({ cardId: card.id, title: card.title, ms: clockNow() - s.cardT0, ok: null });
    }
    s.i += 1;
    step(s);
  });
}

/* --- тест --- */

function quizMarkup(s) {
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
      <div class="kicker">тест</div>
      <div class="front">${esc(q.text)}</div>
    </div>
    <ul class="opts">${items}</ul>
    ${summary}
    <div class="actions">
      ${s.answered
        ? `<button class="btn primary" id="next">${last ? 'Завершить' : 'Дальше'}</button>`
        : `<button class="btn primary" id="submit" ${s.picked.length ? '' : 'disabled'}>Ответить</button>`}
    </div>`;
}

function wireQuiz(s, item) {
  const card = item.card;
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
        questionId: s.q.id,
        title: card.title,
        question: s.q.text,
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
      <div class="dim">${fmtDur(dur)} · ${s.results.length} ${scored ? 'вопросов' : 'карточек'}${max ? ` · ${hits} из ${max} попаданий` : ''}</div>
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

/* --------------------------------- results ------------------------------- */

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
        <div class="run-meta">${esc(r.lessonTitle)} · ${scored ? `верно: ${r.correctCards}/${r.answered}` : `карточек: ${r.answered}`}</div>
        <ol class="cards">${(r.cards || []).map(cardResult).join('')}</ol>
      </div>
    </details>`;
}

const runRow = (r) => `<li class="run">${runRowInner(r)}</li>`;

function cardResult(c) {
  const icon = c.ok == null ? '·' : c.ok ? '✓' : '✗';
  const cls = c.ok == null ? '' : c.ok ? 'ok' : 'bad';
  const head = c.question || c.title || c.front || '—';
  return `
    <li class="${cls}">
      <div class="cr-head"><b>${icon}</b> ${esc(head)}</div>
      ${c.title && c.question ? `<div class="run-meta">${esc(c.title)}</div>` : ''}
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
      const key = `${r.lessonId}/${c.questionId || c.cardId}`;
      const e = map.get(key) || { label: c.question || c.title || c.front || '—', n: 0, bad: 0 };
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
          <ul class="cards">${weak.map((w) => `<li class="bad"><div class="cr-head">${esc(w.label)}</div>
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
      <div class="row2">
        <label>вариантов в тесте<input name="quizSize" type="number" min="4" max="10" value="${esc(c.quizSize)}"></label>
        <label>вопросов на карточку (0 = все)<input name="perCard" type="number" min="0" max="10" value="${esc(c.perCard)}"></label>
      </div>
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
      perCard: Math.min(10, Math.max(0, Number(f.get('perCard')) || 0)),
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





