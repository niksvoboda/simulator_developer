import { state, commit } from './store.js';

const RAW = 'https://raw.githubusercontent.com';
const join = (base, path) => `${base.replace(/\/+$/, '')}/${String(path).replace(/^\/+/, '')}`;

function asOption(o) {
  if (typeof o === 'string') return { text: o.trim(), why: '' };
  if (o && typeof o === 'object') {
    return {
      text: String(o.text ?? o.value ?? o.label ?? '').trim(),
      why: String(o.why ?? o.explanation ?? o.comment ?? '').trim(),
    };
  }
  return { text: '', why: '' };
}

function normQuestion(raw, i) {
  const q = raw || {};
  const text = String(q.question ?? q.text ?? q.prompt ?? q.title ?? '').trim();
  const correct = (q.correct ?? q.right ?? q.answers ?? []).map(asOption).filter((o) => o.text);
  const incorrect = (q.incorrect ?? q.wrong ?? q.distractors ?? []).map(asOption).filter((o) => o.text);
  if (!text || !correct.length || !incorrect.length) return null;
  return {
    id: String(q.id || `q${i + 1}`),
    text,
    correct,
    incorrect,
    show: Number(q.show) || 0,
  };
}

function normCard(raw, i) {
  const c = raw || {};

  // Новое поле: тело карточки — то, что читаешь и запоминаешь.
  const explicitBody = String(c.body ?? c.text ?? c.content ?? c.info ?? c.material ?? '').trim();

  // Старый формат: answer был эталоном, front — вопросом. Оставляем читаемым.
  const legacyAnswer = String(c.answer ?? c.modelAnswer ?? '').trim();
  const legacyFront = String(c.front ?? c.question ?? c.prompt ?? '').trim();

  const body = explicitBody || legacyAnswer || legacyFront;
  if (!body) throw new Error(`карточка #${i + 1}: пустое поле body`);

  const points = (c.points ?? c.mustHavePoints ?? []).map((s) => String(s).trim()).filter(Boolean);

  // Пул вопросов: массив, одиночный объект, старый quiz или legacy options[]
  let rawQ = c.questions ?? c.quizzes ?? c.tests ?? c.quiz;
  if (!rawQ && Array.isArray(c.options)) {
    rawQ = [{
      question: legacyFront,
      correct: c.options.filter((o) => o && o.correct),
      incorrect: c.options.filter((o) => o && !o.correct),
    }];
  }
  const list = rawQ ? (Array.isArray(rawQ) ? rawQ : [rawQ]) : [];
  const questions = list.map(normQuestion).filter(Boolean);

  return {
    id: String(c.id || `c${i + 1}`).trim(),
    title: String(c.title || legacyFront || body.split('\n')[0]).slice(0, 90).trim(),
    body,
    points,
    sourceTimestamp: Number(c.sourceTimestamp) || 0,
    questions,
    legacy: !explicitBody,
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

async function fetchJson(url, cacheBust) {
  const u = cacheBust ? `${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}` : url;
  const res = await fetch(u, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadFromBase(base, warnings) {
  const manifest = await fetchJson(join(base, 'manifest.json'), true);
  const files = manifest.lessons || manifest.files || [];
  if (!Array.isArray(files) || !files.length) throw new Error('manifest.json пуст');

  const lessons = [];
  for (const f of files) {
    try {
      lessons.push(normaliseLesson(await fetchJson(join(base, f), true), join(base, f)));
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
